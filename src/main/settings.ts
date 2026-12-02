import { requireAdmin, requireAuth } from './auth'
import { getDatabase } from './db'
import type { StoreSettings, UpdateStoreSettingsPayload } from '../shared/types'

interface StoreSettingsRow {
  id: number
  store_name: string
  address: string
  phone: string
  receipt_footer: string
  printer_name: string
  paper_width: '58mm' | '80mm'
  auto_print: number
}

function mapRow(row: StoreSettingsRow | undefined): StoreSettings {
  if (!row) {
    return {
      id: 1,
      storeName: 'KasirLokal POS',
      address: '',
      phone: '',
      receiptFooter: 'Terima kasih telah berbelanja!',
      printerName: '',
      paperWidth: '58mm',
      autoPrint: false
    }
  }
  return {
    id: row.id,
    storeName: row.store_name,
    address: row.address,
    phone: row.phone,
    receiptFooter: row.receipt_footer,
    printerName: row.printer_name,
    paperWidth: row.paper_width === '80mm' ? '80mm' : '58mm',
    autoPrint: row.auto_print === 1
  }
}

export function getStoreSettings(): StoreSettings {
  requireAuth()
  const db = getDatabase()
  const row = db
    .prepare(
      `SELECT id, store_name, address, phone, receipt_footer, printer_name, paper_width, auto_print
       FROM store_settings WHERE id = 1`
    )
    .get() as StoreSettingsRow | undefined

  return mapRow(row)
}

export function updateStoreSettings(payload: UpdateStoreSettingsPayload): StoreSettings {
  requireAdmin()

  const storeName = payload.storeName.trim()
  if (!storeName) {
    throw new Error('Nama toko wajib diisi.')
  }

  const address = payload.address.trim()
  const phone = payload.phone.trim()
  const receiptFooter = payload.receiptFooter.trim() || 'Terima kasih telah berbelanja!'
  const printerName = payload.printerName.trim()
  const paperWidth = payload.paperWidth === '80mm' ? '80mm' : '58mm'
  const autoPrint = payload.autoPrint ? 1 : 0

  const db = getDatabase()
  db.prepare(
    `INSERT INTO store_settings (
       id, store_name, address, phone, receipt_footer, printer_name, paper_width, auto_print
     ) VALUES (1, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       store_name = excluded.store_name,
       address = excluded.address,
       phone = excluded.phone,
       receipt_footer = excluded.receipt_footer,
       printer_name = excluded.printer_name,
       paper_width = excluded.paper_width,
       auto_print = excluded.auto_print,
       updated_at = datetime('now', 'localtime')`
  ).run(storeName, address, phone, receiptFooter, printerName, paperWidth, autoPrint)

  return getStoreSettings()
}
