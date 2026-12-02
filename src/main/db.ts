import { app } from 'electron'
import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'

let dbInstance: Database.Database | null = null
let resolvedDbPath: string | null = null

export interface DatabaseStatus {
  connected: boolean
  dbPath: string
  journalMode: string
  foreignKeys: boolean
  tables: string[]
}

/**
 * Mengembalikan path absolut file database kasir.db di direktori userData OS.
 */
export function getDatabasePath(): string {
  if (!resolvedDbPath) {
    const dataDir = path.join(app.getPath('userData'), 'data')
    fs.mkdirSync(dataDir, { recursive: true })
    resolvedDbPath = path.join(dataDir, 'kasir.db')
  }
  return resolvedDbPath
}

/**
 * Membuat seluruh tabel inti dan index jika belum tersedia.
 */
function initializeSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS store_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      store_name TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      receipt_footer TEXT NOT NULL DEFAULT 'Terima kasih telah berbelanja!',
      printer_name TEXT NOT NULL DEFAULT '',
      paper_width TEXT NOT NULL DEFAULT '58mm' CHECK (paper_width IN ('58mm', '80mm')),
      auto_print INTEGER NOT NULL DEFAULT 0 CHECK (auto_print IN (0, 1)),
      logo_data TEXT,
      show_logo_on_receipt INTEGER NOT NULL DEFAULT 1 CHECK (show_logo_on_receipt IN (0, 1)),
      last_manual_backup_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'kasir')),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS shifts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      opened_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      closed_at TEXT,
      opening_cash REAL NOT NULL DEFAULT 0,
      closing_cash REAL,
      expected_cash REAL,
      notes TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT NOT NULL UNIQUE,
      barcode TEXT,
      name TEXT NOT NULL,
      category_id INTEGER,
      unit TEXT NOT NULL DEFAULT 'pcs',
      cost_price REAL NOT NULL DEFAULT 0,
      sell_price REAL NOT NULL DEFAULT 0,
      stock INTEGER NOT NULL DEFAULT 0,
      min_stock INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);
    CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);
    CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_no TEXT NOT NULL UNIQUE,
      shift_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      subtotal REAL NOT NULL DEFAULT 0,
      discount REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL,
      paid_amount REAL NOT NULL DEFAULT 0,
      change_amount REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'COMPLETED' CHECK (status IN ('COMPLETED', 'VOID')),
      void_reason TEXT NOT NULL DEFAULT '',
      voided_by INTEGER,
      voided_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (shift_id) REFERENCES shifts(id) ON DELETE RESTRICT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
      FOREIGN KEY (voided_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_transactions_invoice_no ON transactions(invoice_no);
    CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at);

    CREATE TABLE IF NOT EXISTS held_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      customer_note TEXT NOT NULL,
      cart_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS transaction_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transaction_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      product_name_snapshot TEXT NOT NULL,
      cost_price_snapshot REAL NOT NULL,
      sell_price_snapshot REAL NOT NULL,
      qty INTEGER NOT NULL,
      discount REAL NOT NULL DEFAULT 0,
      subtotal REAL NOT NULL,
      FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS stock_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      user_id INTEGER,
      type TEXT NOT NULL CHECK (type IN ('IN', 'OUT', 'ADJUST', 'VOID')),
      qty_change INTEGER NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );
  `)

  // Migrasi aman untuk kolom audit Void pada database kasir.db yang sudah ada
  const txColumns = db.prepare('PRAGMA table_info(transactions)').all() as Array<{ name: string }>
  const txColNames = new Set(txColumns.map((col) => col.name))

  if (!txColNames.has('void_reason')) {
    db.exec("ALTER TABLE transactions ADD COLUMN void_reason TEXT NOT NULL DEFAULT ''")
  }
  if (!txColNames.has('voided_by')) {
    db.exec('ALTER TABLE transactions ADD COLUMN voided_by INTEGER REFERENCES users(id)')
  }
  if (!txColNames.has('voided_at')) {
    db.exec('ALTER TABLE transactions ADD COLUMN voided_at TEXT')
  }

  // Migrasi aman untuk kolom store_settings pada database kasir.db yang sudah ada
  const storeColumns = db.prepare('PRAGMA table_info(store_settings)').all() as Array<{
    name: string
  }>
  const storeColNames = new Set(storeColumns.map((col) => col.name))

  if (!storeColNames.has('paper_width')) {
    db.exec("ALTER TABLE store_settings ADD COLUMN paper_width TEXT NOT NULL DEFAULT '58mm'")
    if (storeColNames.has('paper_size')) {
      db.exec(
        "UPDATE store_settings SET paper_width = paper_size WHERE paper_size IN ('58mm', '80mm')"
      )
    }
  }
  if (!storeColNames.has('auto_print')) {
    db.exec('ALTER TABLE store_settings ADD COLUMN auto_print INTEGER NOT NULL DEFAULT 0')
  }
  if (!storeColNames.has('last_manual_backup_at')) {
    db.exec('ALTER TABLE store_settings ADD COLUMN last_manual_backup_at TEXT')
  }
  if (!storeColNames.has('logo_data')) {
    db.exec('ALTER TABLE store_settings ADD COLUMN logo_data TEXT')
  }
  if (!storeColNames.has('show_logo_on_receipt')) {
    db.exec('ALTER TABLE store_settings ADD COLUMN show_logo_on_receipt INTEGER NOT NULL DEFAULT 1')
  }
}

/**
 * Menginisialisasi dan mengembalikan instance koneksi SQLite singleton.
 */
export function initDatabase(): Database.Database {
  if (dbInstance) {
    return dbInstance
  }

  const dbPath = getDatabasePath()
  const db = new Database(dbPath)

  // Wajib sesuai RULES.md & PRD 6.3
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')

  initializeSchema(db)
  dbInstance = db
  return db
}

/**
 * Mengambil instance database yang aktif (menginisialisasi jika belum dibuka).
 */
export function getDatabase(): Database.Database {
  return initDatabase()
}

/**
 * Menutup koneksi database dengan aman saat aplikasi berhenti atau restore.
 */
export function closeDb(): void {
  if (dbInstance) {
    dbInstance.close()
    dbInstance = null
  }
}

export function closeDatabase(): void {
  closeDb()
}

/**
 * Mengecek status koneksi database, mode PRAGMA, dan daftar tabel yang tersedia.
 */
export function getDatabaseStatus(): DatabaseStatus {
  const db = getDatabase()
  const dbPath = getDatabasePath()

  const journalMode = String(db.pragma('journal_mode', { simple: true }) ?? '')
  const foreignKeys = Number(db.pragma('foreign_keys', { simple: true }) ?? 0) === 1

  const rows = db
    .prepare(
      `SELECT name FROM sqlite_master
       WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
       ORDER BY name ASC`
    )
    .all() as Array<{ name: string }>

  return {
    connected: db.open,
    dbPath,
    journalMode,
    foreignKeys,
    tables: rows.map((row) => row.name)
  }
}
