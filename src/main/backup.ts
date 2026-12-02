import { app, dialog, shell, type BrowserWindow } from 'electron'
import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'
import { requireAdmin, requireAuth } from './auth'
import { closeDb, getDatabase, getDatabasePath } from './db'
import type {
  AutoBackupFileInfo,
  BackupStatus,
  ExportFileResult,
  RestoreResult
} from '../shared/types'

const MAX_AUTO_BACKUPS = 14
const REMINDER_THRESHOLD_DAYS = 7
const REQUIRED_CORE_TABLES = [
  'store_settings',
  'users',
  'shifts',
  'categories',
  'products',
  'transactions',
  'transaction_items',
  'stock_movements'
]

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function formatTimestampForFilename(date: Date, includeSeconds = false): string {
  const y = date.getFullYear()
  const m = pad2(date.getMonth() + 1)
  const d = pad2(date.getDate())
  const hh = pad2(date.getHours())
  const mm = pad2(date.getMinutes())
  if (!includeSeconds) {
    return `${y}-${m}-${d}_${hh}${mm}`
  }
  const ss = pad2(date.getSeconds())
  return `${y}-${m}-${d}_${hh}${mm}${ss}`
}

export function getAutoBackupDir(): string {
  const dir = path.join(app.getPath('userData'), 'backups')
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

function rotateAutoBackups(backupDir: string): void {
  const entries = fs.readdirSync(backupDir, { withFileTypes: true })
  const autoFiles = entries
    .filter((entry) => entry.isFile() && /^autobackup_.*\.db$/i.test(entry.name))
    .map((entry) => {
      const fullPath = path.join(backupDir, entry.name)
      const stat = fs.statSync(fullPath)
      return {
        fullPath,
        mtimeMs: stat.mtimeMs,
        name: entry.name
      }
    })
    .sort((a, b) => {
      if (b.mtimeMs !== a.mtimeMs) return b.mtimeMs - a.mtimeMs
      return b.name.localeCompare(a.name)
    })

  const excess = autoFiles.slice(MAX_AUTO_BACKUPS)
  for (const file of excess) {
    try {
      fs.unlinkSync(file.fullPath)
    } catch (err) {
      console.error(`Gagal menghapus auto-backup lama (${file.name}):`, err)
    }
  }
}

export async function runAutoBackup(): Promise<string> {
  const db = getDatabase()
  const backupDir = getAutoBackupDir()
  const fileName = `autobackup_kasir_${formatTimestampForFilename(new Date(), true)}.db`
  const destinationPath = path.join(backupDir, fileName)

  await db.backup(destinationPath)
  rotateAutoBackups(backupDir)
  return destinationPath
}

export async function performManualBackup(
  parentWindow: BrowserWindow | null
): Promise<ExportFileResult> {
  requireAuth()
  const db = getDatabase()

  const defaultName = `backup_kasir_${formatTimestampForFilename(new Date(), false)}.db`
  const dialogOptions: Electron.SaveDialogOptions = {
    title: 'Cadangkan Database Kasir (Backup Manual)',
    defaultPath: defaultName,
    filters: [{ name: 'Database SQLite', extensions: ['db'] }]
  }

  const saveDialog = parentWindow
    ? await dialog.showSaveDialog(parentWindow, dialogOptions)
    : await dialog.showSaveDialog(dialogOptions)

  if (saveDialog.canceled || !saveDialog.filePath) {
    return { saved: false, filePath: null }
  }

  const activePath = path.resolve(getDatabasePath())
  if (path.resolve(saveDialog.filePath) === activePath) {
    throw new Error('Tidak dapat menyimpan file backup menimpa file database kasir.db yang aktif.')
  }

  await db.backup(saveDialog.filePath)

  db.prepare(
    `INSERT INTO store_settings (id, last_manual_backup_at)
     VALUES (1, datetime('now', 'localtime'))
     ON CONFLICT(id) DO UPDATE SET
       last_manual_backup_at = datetime('now', 'localtime'),
       updated_at = datetime('now', 'localtime')`
  ).run()

  return { saved: true, filePath: saveDialog.filePath }
}

function shouldRemindBackup(lastManualBackupAt: string | null): boolean {
  if (!lastManualBackupAt) {
    return true
  }
  const normalized = lastManualBackupAt.includes('T')
    ? lastManualBackupAt
    : lastManualBackupAt.replace(' ', 'T')
  const parsed = new Date(normalized)
  if (Number.isNaN(parsed.getTime())) {
    return true
  }
  const ageMs = Date.now() - parsed.getTime()
  return ageMs > REMINDER_THRESHOLD_DAYS * 24 * 60 * 60 * 1000
}

export function getBackupStatus(): BackupStatus {
  requireAuth()
  const db = getDatabase()
  const dbPath = getDatabasePath()
  const autoBackupDir = getAutoBackupDir()

  const row = db.prepare('SELECT last_manual_backup_at FROM store_settings WHERE id = 1').get() as
    { last_manual_backup_at: string | null } | undefined

  const lastManualBackupAt = row?.last_manual_backup_at ?? null
  const needsBackupReminder = shouldRemindBackup(lastManualBackupAt)

  const entries = fs.readdirSync(autoBackupDir, { withFileTypes: true })
  const autoBackups: AutoBackupFileInfo[] = entries
    .filter((entry) => entry.isFile() && /^autobackup_.*\.db$/i.test(entry.name))
    .map((entry) => {
      const fullPath = path.join(autoBackupDir, entry.name)
      const stat = fs.statSync(fullPath)
      return {
        fileName: entry.name,
        filePath: fullPath,
        sizeBytes: stat.size,
        createdAt: stat.mtime.toISOString(),
        mtimeMs: stat.mtimeMs
      }
    })
    .sort((a, b) => {
      if (b.mtimeMs !== a.mtimeMs) return b.mtimeMs - a.mtimeMs
      return b.fileName.localeCompare(a.fileName)
    })
    .map(({ fileName, filePath, sizeBytes, createdAt }) => ({
      fileName,
      filePath,
      sizeBytes,
      createdAt
    }))

  return {
    dbPath,
    autoBackupDir,
    lastManualBackupAt,
    needsBackupReminder,
    autoBackups
  }
}

export async function openAutoBackupFolder(): Promise<void> {
  requireAuth()
  const dir = getAutoBackupDir()
  const errMsg = await shell.openPath(dir)
  if (errMsg) {
    throw new Error(`Gagal membuka folder backup: ${errMsg}`)
  }
}

function validateBackupDatabaseFile(candidatePath: string): void {
  let testDb: Database.Database | null = null
  try {
    testDb = new Database(candidatePath, { readonly: true, fileMustExist: true })
    const integrity = String(testDb.pragma('integrity_check', { simple: true }) ?? '')
    if (integrity.toLowerCase() !== 'ok') {
      throw new Error(`Pemeriksaan integritas SQLite gagal (${integrity}).`)
    }

    const tableRows = testDb
      .prepare(
        `SELECT name FROM sqlite_master
         WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`
      )
      .all() as Array<{ name: string }>
    const existingTables = new Set(tableRows.map((t) => t.name))

    const missingTables = REQUIRED_CORE_TABLES.filter((tbl) => !existingTables.has(tbl))
    if (missingTables.length > 0) {
      throw new Error(
        `File cadangan tidak memiliki tabel inti KasirLokal (${missingTables.join(', ')}).`
      )
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('File cadangan')) {
      throw err
    }
    throw new Error(
      `File yang dipilih bukan database SQLite KasirLokal yang valid: ${
        err instanceof Error ? err.message : 'Format tidak dikenal'
      }`,
      { cause: err }
    )
  } finally {
    if (testDb) {
      try {
        testDb.close()
      } catch {
        // abaikan error saat menutup koneksi uji
      }
    }
  }
}

export async function restoreDatabase(parentWindow: BrowserWindow | null): Promise<RestoreResult> {
  requireAdmin()

  const dialogOptions: Electron.OpenDialogOptions = {
    title: 'Pilih File Cadangan Database (.db) untuk Restore',
    properties: ['openFile'],
    filters: [{ name: 'Database SQLite', extensions: ['db'] }]
  }

  const openDialog = parentWindow
    ? await dialog.showOpenDialog(parentWindow, dialogOptions)
    : await dialog.showOpenDialog(dialogOptions)

  if (openDialog.canceled || openDialog.filePaths.length === 0) {
    return { restored: false, canceled: true }
  }

  const selectedBackupPath = openDialog.filePaths[0]
  const activeDbPath = getDatabasePath()

  if (path.resolve(selectedBackupPath) === path.resolve(activeDbPath)) {
    throw new Error('Tidak dapat me-restore dari file database kasir.db yang sedang aktif.')
  }

  // 1. Validasi file cadangan sebelum menyentuh database aktif
  validateBackupDatabaseFile(selectedBackupPath)

  // 2. Buat salinan darurat dari kasir.db aktif memakai db.backup()
  const backupDir = getAutoBackupDir()
  const emergencyName = `emergency_before_restore_${formatTimestampForFilename(new Date(), true)}.db`
  const emergencyBackupPath = path.join(backupDir, emergencyName)

  const activeDb = getDatabase()
  await activeDb.backup(emergencyBackupPath)

  // 3. Tutup koneksi database aktif dengan bersih
  closeDb()

  // 4. Hapus file WAL/SHM lama agar tidak menimpa database hasil restore
  for (const suffix of ['-wal', '-shm']) {
    const companionPath = `${activeDbPath}${suffix}`
    if (fs.existsSync(companionPath)) {
      fs.rmSync(companionPath, { force: true })
    }
  }

  // 5. Timpa kasir.db dengan file cadangan yang sudah tervalidasi
  fs.copyFileSync(selectedBackupPath, activeDbPath)

  // 6. Restart aplikasi otomatis agar koneksi DB & state sesi dimuat ulang bersih
  app.relaunch()
  app.exit(0)

  return {
    restored: true,
    canceled: false,
    emergencyBackupPath
  }
}
