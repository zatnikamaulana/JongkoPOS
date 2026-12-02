import crypto from 'node:crypto'
import { getDatabase } from './db'
import type {
  AdminApprovalPayload,
  AdminVerifyResult,
  AuthSessionResult,
  BootstrapState,
  CreateUserPayload,
  LoginPayload,
  SafeUser,
  SetupInitialPayload,
  StoreSettings,
  ToggleUserActivePayload,
  UpdatePasswordPayload,
  UserRole
} from '../shared/types'

interface UserRow {
  id: number
  username: string
  full_name: string
  password_hash: string
  role: UserRole
  is_active: number
  created_at: string
}

interface StoreSettingsRow {
  id: number
  store_name: string
  address: string
  phone: string
  receipt_footer: string
  printer_name: string
  paper_width: '58mm' | '80mm'
  auto_print: number
  logo_data: string | null
  show_logo_on_receipt: number
}

let activeSessionUser: SafeUser | null = null

export function hashPassword(plainPassword: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(plainPassword, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

export function verifyPassword(plainPassword: string, storedHash: string): boolean {
  const parts = storedHash.split(':')
  if (parts.length !== 2) {
    return false
  }
  const [salt, hashHex] = parts
  if (!salt || !hashHex) {
    return false
  }

  try {
    const derived = crypto.scryptSync(plainPassword, salt, 64)
    const expected = Buffer.from(hashHex, 'hex')
    if (derived.length !== expected.length) {
      return false
    }
    return crypto.timingSafeEqual(derived, expected)
  } catch {
    return false
  }
}

function mapUserRow(row: UserRow): SafeUser {
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    role: row.role,
    isActive: row.is_active === 1,
    createdAt: row.created_at
  }
}

function mapStoreSettingsRow(row: StoreSettingsRow | undefined): StoreSettings | null {
  if (!row) {
    return null
  }
  return {
    id: row.id,
    storeName: row.store_name,
    address: row.address,
    phone: row.phone,
    receiptFooter: row.receipt_footer,
    printerName: row.printer_name,
    paperWidth: row.paper_width === '80mm' ? '80mm' : '58mm',
    autoPrint: row.auto_print === 1,
    logoData: row.logo_data ?? null,
    showLogoOnReceipt: row.show_logo_on_receipt !== 0
  }
}

function getStoreSettingsInternal(): StoreSettings | null {
  const db = getDatabase()
  const row = db
    .prepare(
      `SELECT id, store_name, address, phone, receipt_footer, printer_name, paper_width, auto_print, logo_data, show_logo_on_receipt
       FROM store_settings WHERE id = 1`
    )
    .get() as StoreSettingsRow | undefined

  return mapStoreSettingsRow(row)
}

function validateUsername(rawUsername: string): string {
  const username = rawUsername.trim()
  if (username.length < 3) {
    throw new Error('Username minimal 3 karakter.')
  }
  if (/\s/.test(username)) {
    throw new Error('Username tidak boleh mengandung spasi.')
  }
  return username
}

function validatePassword(password: string): string {
  if (!password || password.length < 6) {
    throw new Error('Password atau PIN minimal 6 karakter.')
  }
  return password
}

export function getSessionUser(): SafeUser | null {
  return activeSessionUser
}

export function requireAuth(): SafeUser {
  if (!activeSessionUser) {
    throw new Error('Sesi tidak ditemukan. Silakan login terlebih dahulu.')
  }

  const db = getDatabase()
  const row = db
    .prepare(
      `SELECT id, username, full_name, password_hash, role, is_active, created_at
       FROM users WHERE id = ?`
    )
    .get(activeSessionUser.id) as UserRow | undefined

  if (!row || row.is_active !== 1) {
    activeSessionUser = null
    throw new Error('Akun Anda tidak aktif atau tidak ditemukan. Silakan login ulang.')
  }

  activeSessionUser = mapUserRow(row)
  return activeSessionUser
}

export function requireAdmin(): SafeUser {
  const user = requireAuth()
  if (user.role !== 'admin') {
    throw new Error('Akses ditolak: hanya Admin yang diizinkan melakukan aksi ini.')
  }
  return user
}

export function getBootstrapState(): BootstrapState {
  const db = getDatabase()
  const countRow = db.prepare('SELECT COUNT(*) AS total FROM users').get() as { total: number }
  const needsSetup = countRow.total === 0

  if (activeSessionUser) {
    try {
      requireAuth()
    } catch {
      activeSessionUser = null
    }
  }

  return {
    needsSetup,
    currentUser: activeSessionUser,
    storeSettings: getStoreSettingsInternal()
  }
}

export function setupInitialStoreAndAdmin(payload: SetupInitialPayload): AuthSessionResult {
  const db = getDatabase()
  const countRow = db.prepare('SELECT COUNT(*) AS total FROM users').get() as { total: number }
  if (countRow.total > 0) {
    throw new Error('Pengaturan awal sudah pernah dilakukan. Silakan login.')
  }

  const storeName = payload.storeName.trim()
  const address = payload.address.trim()
  const phone = payload.phone.trim()
  const fullName = payload.fullName.trim()

  if (!storeName) {
    throw new Error('Nama toko wajib diisi.')
  }
  if (!fullName) {
    throw new Error('Nama lengkap Admin wajib diisi.')
  }

  const username = validateUsername(payload.username)
  const password = validatePassword(payload.password)
  if (password !== payload.confirmPassword) {
    throw new Error('Konfirmasi password/PIN tidak cocok.')
  }

  const passwordHash = hashPassword(password)

  const runSetup = db.transaction((): SafeUser => {
    db.prepare(
      `INSERT INTO store_settings (id, store_name, address, phone)
       VALUES (1, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         store_name = excluded.store_name,
         address = excluded.address,
         phone = excluded.phone,
         updated_at = datetime('now', 'localtime')`
    ).run(storeName, address, phone)

    const insertUser = db
      .prepare(
        `INSERT INTO users (username, full_name, password_hash, role, is_active)
         VALUES (?, ?, ?, 'admin', 1)`
      )
      .run(username, fullName, passwordHash)

    const createdRow = db
      .prepare(
        `SELECT id, username, full_name, password_hash, role, is_active, created_at
         FROM users WHERE id = ?`
      )
      .get(insertUser.lastInsertRowid) as UserRow

    return mapUserRow(createdRow)
  })

  const user = runSetup()
  activeSessionUser = user

  return {
    user,
    storeSettings: getStoreSettingsInternal()
  }
}

export function login(payload: LoginPayload): AuthSessionResult {
  const username = payload.username.trim()
  const password = payload.password

  if (!username || !password) {
    throw new Error('Username dan password/PIN wajib diisi.')
  }

  const db = getDatabase()
  const row = db
    .prepare(
      `SELECT id, username, full_name, password_hash, role, is_active, created_at
       FROM users WHERE LOWER(username) = LOWER(?)`
    )
    .get(username) as UserRow | undefined

  if (!row || !verifyPassword(password, row.password_hash)) {
    throw new Error('Username atau password/PIN salah.')
  }

  if (row.is_active !== 1) {
    throw new Error('Akun Anda sedang dinonaktifkan. Hubungi Admin.')
  }

  const user = mapUserRow(row)
  activeSessionUser = user

  return {
    user,
    storeSettings: getStoreSettingsInternal()
  }
}

export function logout(): void {
  activeSessionUser = null
}

export function verifyAdminAuthorization(payload: AdminApprovalPayload): AdminVerifyResult {
  requireAuth()

  const username = payload.username.trim()
  const password = payload.password
  if (!username || !password) {
    throw new Error('Username dan Password/PIN Admin wajib diisi.')
  }

  const db = getDatabase()
  const row = db
    .prepare(
      `SELECT id, username, full_name, password_hash, role, is_active, created_at
       FROM users
       WHERE LOWER(username) = LOWER(?) AND role = 'admin'`
    )
    .get(username) as UserRow | undefined

  if (!row || !verifyPassword(password, row.password_hash)) {
    throw new Error('Username atau Password/PIN Admin salah.')
  }
  if (row.is_active !== 1) {
    throw new Error('Akun Admin tersebut sedang dinonaktifkan.')
  }

  return {
    authorized: true,
    adminUser: mapUserRow(row)
  }
}

export function listUsers(): SafeUser[] {
  requireAdmin()
  const db = getDatabase()
  const rows = db
    .prepare(
      `SELECT id, username, full_name, password_hash, role, is_active, created_at
       FROM users
       ORDER BY CASE WHEN role = 'admin' THEN 0 ELSE 1 END, id ASC`
    )
    .all() as UserRow[]

  return rows.map(mapUserRow)
}

export function createUser(payload: CreateUserPayload): SafeUser {
  requireAdmin()

  const username = validateUsername(payload.username)
  const fullName = payload.fullName.trim()
  if (!fullName) {
    throw new Error('Nama lengkap wajib diisi.')
  }
  const password = validatePassword(payload.password)

  if (payload.role !== 'admin' && payload.role !== 'kasir') {
    throw new Error('Peran pengguna tidak valid.')
  }

  const db = getDatabase()
  const existing = db
    .prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?)')
    .get(username) as { id: number } | undefined

  if (existing) {
    throw new Error(`Username "${username}" sudah digunakan.`)
  }

  const passwordHash = hashPassword(password)
  const result = db
    .prepare(
      `INSERT INTO users (username, full_name, password_hash, role, is_active)
       VALUES (?, ?, ?, ?, 1)`
    )
    .run(username, fullName, passwordHash, payload.role)

  const createdRow = db
    .prepare(
      `SELECT id, username, full_name, password_hash, role, is_active, created_at
       FROM users WHERE id = ?`
    )
    .get(result.lastInsertRowid) as UserRow

  return mapUserRow(createdRow)
}

export function updateUserPassword(payload: UpdatePasswordPayload): void {
  requireAdmin()

  const password = validatePassword(payload.newPassword)
  const db = getDatabase()
  const existing = db.prepare('SELECT id FROM users WHERE id = ?').get(payload.userId) as
    { id: number } | undefined

  if (!existing) {
    throw new Error('Akun pengguna tidak ditemukan.')
  }

  const passwordHash = hashPassword(password)
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, payload.userId)
}

export function toggleUserActive(payload: ToggleUserActivePayload): SafeUser {
  const currentAdmin = requireAdmin()

  if (payload.userId === currentAdmin.id && !payload.isActive) {
    throw new Error('Anda tidak dapat menonaktifkan akun Anda sendiri yang sedang login.')
  }

  const db = getDatabase()
  const existing = db.prepare('SELECT id FROM users WHERE id = ?').get(payload.userId) as
    { id: number } | undefined

  if (!existing) {
    throw new Error('Akun pengguna tidak ditemukan.')
  }

  db.prepare('UPDATE users SET is_active = ? WHERE id = ?').run(
    payload.isActive ? 1 : 0,
    payload.userId
  )

  const updatedRow = db
    .prepare(
      `SELECT id, username, full_name, password_hash, role, is_active, created_at
       FROM users WHERE id = ?`
    )
    .get(payload.userId) as UserRow

  return mapUserRow(updatedRow)
}
