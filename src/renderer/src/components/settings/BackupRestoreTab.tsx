import { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  DatabaseBackup,
  FolderOpen,
  HardDriveDownload,
  History,
  RotateCcw,
  ShieldAlert,
  X
} from 'lucide-react'
import type { BackupStatus, SafeUser } from '../../../../shared/types'
import { formatDateTime } from '../../utils/format'
import { getErrorMessage } from '../../utils/ipcError'

interface BackupRestoreTabProps {
  currentUser: SafeUser
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function BackupRestoreTab({ currentUser }: BackupRestoreTabProps): React.JSX.Element {
  const isAdmin = currentUser.role === 'admin'

  const [status, setStatus] = useState<BackupStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [backingUp, setBackingUp] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [showRestoreConfirm, setShowRestoreConfirm] = useState(false)
  const [confirmChecked, setConfirmChecked] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const reloadStatus = useCallback(async (): Promise<void> => {
    const res = await window.api.backup.getStatus()
    setStatus(res)
  }, [])

  useEffect(() => {
    let active = true

    window.api.backup
      .getStatus()
      .then((res) => {
        if (!active) return
        setStatus(res)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(getErrorMessage(err, 'Gagal memuat status backup database.'))
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const handleManualBackup = async (): Promise<void> => {
    setError(null)
    setFeedback(null)
    setBackingUp(true)
    try {
      const res = await window.api.backup.manual()
      if (res.saved && res.filePath) {
        setFeedback(`Backup manual berhasil disimpan ke: ${res.filePath}`)
        await reloadStatus()
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal melakukan backup manual.'))
    } finally {
      setBackingUp(false)
    }
  }

  const handleOpenFolder = async (): Promise<void> => {
    setError(null)
    try {
      await window.api.backup.openAutoBackupFolder()
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal membuka folder auto-backup.'))
    }
  }

  const handleRestoreConfirm = async (): Promise<void> => {
    if (!isAdmin || !confirmChecked) return
    setError(null)
    setFeedback(null)
    setRestoring(true)
    try {
      const res = await window.api.backup.restore()
      if (res.canceled) {
        setShowRestoreConfirm(false)
        setConfirmChecked(false)
      }
    } catch (err) {
      setShowRestoreConfirm(false)
      setConfirmChecked(false)
      setError(getErrorMessage(err, 'Gagal me-restore database.'))
    } finally {
      setRestoring(false)
    }
  }

  if (loading || !status) {
    return (
      <div className="aurora-card rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
        Memuat status cadangan database...
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className="break-all">{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="cursor-pointer text-emerald-700 hover:text-emerald-900 dark:text-emerald-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="aurora-card space-y-4 rounded-2xl p-6 lg:col-span-6">
          <div className="flex items-center gap-2 border-b border-slate-200/80 pb-3 dark:border-slate-700/60">
            <HardDriveDownload className="h-5 w-5 text-teal-600 dark:text-cyan-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Backup Manual 1-Klik
            </h2>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300">
            Simpan salinan utuh database <code className="font-mono">kasir.db</code> ke flashdisk,
            drive lain, atau folder sinkronisasi cloud (Google Drive / OneDrive).
          </p>

          <div
            className={`rounded-xl border p-4 ${
              status.needsBackupReminder
                ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200'
            }`}
          >
            <p className="text-xs font-semibold uppercase">Terakhir Backup Manual</p>
            <p className="mt-1 text-base font-bold">
              {status.lastManualBackupAt
                ? formatDateTime(status.lastManualBackupAt)
                : 'Belum pernah dilakukan'}
            </p>
            {status.needsBackupReminder && (
              <p className="mt-1 text-xs">
                Disarankan mencadangkan data secara manual minimal setiap 7 hari ke penyimpanan
                eksternal.
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={backingUp}
            onClick={() => void handleManualBackup()}
            className="aurora-btn inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold disabled:opacity-60"
          >
            <DatabaseBackup className="h-4.5 w-4.5" />
            {backingUp ? 'Sedang Mencadangkan...' : 'Cadangkan Data Sekarang (Backup Manual)'}
          </button>

          <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs text-slate-600 dark:border-slate-700/60 dark:bg-slate-800/60 dark:text-slate-300">
            <div>
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Database Aktif:
              </span>
              <p className="mt-0.5 font-mono break-all text-slate-800 dark:text-slate-200">
                {status.dbPath}
              </p>
            </div>
            <div>
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Folder Auto-Backup:
              </span>
              <p className="mt-0.5 font-mono break-all text-slate-800 dark:text-slate-200">
                {status.autoBackupDir}
              </p>
            </div>
          </div>
        </section>

        <section className="aurora-card flex flex-col rounded-2xl p-6 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-slate-200/80 pb-3 dark:border-slate-700/60">
            <div className="flex items-center gap-2">
              <History className="h-5 w-5 text-sky-600 dark:text-cyan-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Auto-Backup Lokal ({status.autoBackups.length}/14)
              </h2>
            </div>

            <button
              type="button"
              onClick={() => void handleOpenFolder()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              Buka Folder Backup
            </button>
          </div>

          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Aplikasi otomatis mencadangkan database saat kasir menutup shift atau saat aplikasi
            ditutup (menyimpan maksimal 14 file terbaru).
          </p>

          <div className="mt-3 max-h-72 flex-1 overflow-y-auto rounded-xl border border-slate-200/80 dark:border-slate-700/70">
            {status.autoBackups.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                Belum ada file auto-backup. File akan dibuat otomatis saat tutup shift atau keluar
                aplikasi.
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-500 uppercase dark:bg-slate-900 dark:text-slate-400">
                  <tr className="border-b border-slate-200 dark:border-slate-700">
                    <th className="px-3.5 py-2.5 font-semibold">Nama File</th>
                    <th className="px-3.5 py-2.5 font-semibold">Ukuran</th>
                    <th className="px-3.5 py-2.5 font-semibold">Tanggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {status.autoBackups.map((file) => (
                    <tr
                      key={file.fileName}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <td className="px-3.5 py-2.5 font-mono text-[11px] font-medium text-slate-800 dark:text-slate-200">
                        {file.fileName}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap text-slate-600 dark:text-slate-400">
                        {formatFileSize(file.sizeBytes)}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap text-slate-600 dark:text-slate-400">
                        {formatDateTime(file.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>

      {isAdmin && (
        <section className="rounded-2xl border border-red-200 bg-red-50/70 p-6 shadow-sm backdrop-blur-sm dark:border-red-500/35 dark:bg-red-950/35">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-red-800 dark:text-red-300">
                <ShieldAlert className="h-5 w-5 text-red-600 dark:text-red-400" />
                <h2 className="text-base font-bold">Zona Hati-Hati: Pulihkan Data (Restore)</h2>
              </div>
              <p className="max-w-2xl text-sm text-red-900/90 dark:text-red-200/85">
                Memulihkan database dari file cadangan <code className="font-mono">.db</code> akan
                mengganti seluruh data penjualan, produk, dan akun saat ini. Sebelum menimpa, sistem
                memvalidasi integritas file dan membuat salinan darurat otomatis terlebih dahulu,
                lalu me-restart aplikasi.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setConfirmChecked(false)
                setShowRestoreConfirm(true)
              }}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-red-300 bg-red-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-red-700 dark:border-red-500/40"
            >
              <RotateCcw className="h-4 w-4" />
              Pulihkan Database (.db)
            </button>
          </div>
        </section>
      )}

      {showRestoreConfirm && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div className="aurora-modal w-full max-w-md rounded-2xl p-6">
            <div className="flex items-center gap-2.5 text-red-700 dark:text-red-400">
              <AlertTriangle className="h-6 w-6 shrink-0" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Konfirmasi Restore Database
              </h3>
            </div>

            <div className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
              <p>
                Database aktif saat ini akan ditimpa dengan isi file cadangan{' '}
                <code className="font-mono">.db</code> yang Anda pilih pada langkah berikutnya.
              </p>
              <p className="rounded-lg bg-slate-100 p-3 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <strong>Pengaman otomatis:</strong> Salinan darurat{' '}
                <code className="font-mono">emergency_before_restore_*.db</code> akan dibuat di
                folder backups sebelum penimpaan, dan aplikasi akan restart otomatis setelah
                selesai.
              </p>
            </div>

            <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-900 dark:border-red-500/40 dark:bg-red-950/50 dark:text-red-200">
              <input
                type="checkbox"
                checked={confirmChecked}
                onChange={(e) => setConfirmChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-red-600"
              />
              <span>
                Saya mengerti bahwa data transaksi setelah tanggal file backup tersebut akan diganti
                oleh isi file cadangan.
              </span>
            </label>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowRestoreConfirm(false)
                  setConfirmChecked(false)
                }}
                className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={!confirmChecked || restoring}
                onClick={() => void handleRestoreConfirm()}
                className="cursor-pointer rounded-xl bg-red-600 px-5 py-2 text-sm font-bold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {restoring ? 'Memproses...' : 'Pilih File .db & Restore'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
