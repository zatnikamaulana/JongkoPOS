import { requireAuth } from './auth'
import { getDatabase } from './db'
import type {
  ActiveShiftSummary,
  CloseShiftPayload,
  OpenShiftPayload,
  ShiftHistoryItem
} from '../shared/types'

interface ShiftRow {
  id: number
  user_id: number
  user_full_name: string
  username: string
  opened_at: string
  closed_at: string | null
  opening_cash: number
  closing_cash: number | null
  expected_cash: number | null
  notes: string
}

interface ShiftSalesAggregate {
  transaction_count: number
  cash_sales: number
  non_cash_sales: number
}

let shiftsSchemaChecked = false

/**
 * Memastikan kolom tambahan seperti `notes` tersedia pada tabel `shifts`
 * secara aman untuk database yang sudah dibuat sebelumnya.
 */
function ensureShiftsSchema(): void {
  if (shiftsSchemaChecked) {
    return
  }

  const db = getDatabase()
  const columns = db.prepare('PRAGMA table_info(shifts)').all() as Array<{ name: string }>
  const hasNotes = columns.some((col) => col.name === 'notes')

  if (!hasNotes) {
    db.exec("ALTER TABLE shifts ADD COLUMN notes TEXT NOT NULL DEFAULT ''")
  }

  shiftsSchemaChecked = true
}

function getShiftSalesAggregate(shiftId: number): ShiftSalesAggregate {
  const db = getDatabase()
  const row = db
    .prepare(
      `SELECT
         COUNT(*) AS transaction_count,
         COALESCE(SUM(CASE WHEN LOWER(payment_method) = 'tunai' THEN total ELSE 0 END), 0) AS cash_sales,
         COALESCE(SUM(CASE WHEN LOWER(payment_method) != 'tunai' THEN total ELSE 0 END), 0) AS non_cash_sales
       FROM transactions
       WHERE shift_id = ? AND status != 'VOID'`
    )
    .get(shiftId) as ShiftSalesAggregate | undefined

  return {
    transaction_count: Number(row?.transaction_count ?? 0),
    cash_sales: Number(row?.cash_sales ?? 0),
    non_cash_sales: Number(row?.non_cash_sales ?? 0)
  }
}

function getOpenShiftRow(): ShiftRow | undefined {
  ensureShiftsSchema()
  const db = getDatabase()
  return db
    .prepare(
      `SELECT s.id, s.user_id, u.full_name AS user_full_name, u.username,
              s.opened_at, s.closed_at, s.opening_cash, s.closing_cash,
              s.expected_cash, s.notes
       FROM shifts s
       JOIN users u ON u.id = s.user_id
       WHERE s.closed_at IS NULL
       ORDER BY s.id DESC
       LIMIT 1`
    )
    .get() as ShiftRow | undefined
}

function buildActiveSummary(row: ShiftRow, currentUserId: number): ActiveShiftSummary {
  const sales = getShiftSalesAggregate(row.id)
  const expectedCash = row.opening_cash + sales.cash_sales

  return {
    id: row.id,
    userId: row.user_id,
    userFullName: row.user_full_name,
    username: row.username,
    isOwnedByCurrentUser: row.user_id === currentUserId,
    openedAt: row.opened_at,
    openingCash: row.opening_cash,
    transactionCount: sales.transaction_count,
    cashSales: sales.cash_sales,
    nonCashSales: sales.non_cash_sales,
    expectedCash,
    notes: row.notes
  }
}

export function getActiveShiftSummary(): ActiveShiftSummary | null {
  const currentUser = requireAuth()
  const openRow = getOpenShiftRow()
  if (!openRow) {
    return null
  }
  return buildActiveSummary(openRow, currentUser.id)
}

export function openShift(payload: OpenShiftPayload): ActiveShiftSummary {
  const currentUser = requireAuth()
  ensureShiftsSchema()

  const openingCash = Number(payload.openingCash)
  if (!Number.isFinite(openingCash) || openingCash < 0) {
    throw new Error('Modal kas awal tidak boleh bernilai negatif.')
  }

  const notes = (payload.notes ?? '').trim()
  const db = getDatabase()

  const runOpen = db.transaction((): number => {
    const existing = getOpenShiftRow()
    if (existing) {
      if (existing.user_id === currentUser.id) {
        throw new Error('Anda masih memiliki shift yang aktif. Tutup shift aktif terlebih dahulu.')
      }
      throw new Error(
        `Masih ada shift aktif atas nama ${existing.user_full_name} (@${existing.username}) yang belum ditutup. Tutup shift tersebut terlebih dahulu agar kas laci tidak tumpang tindih.`
      )
    }

    const result = db
      .prepare(
        `INSERT INTO shifts (user_id, opening_cash, notes)
         VALUES (?, ?, ?)`
      )
      .run(currentUser.id, openingCash, notes)

    return Number(result.lastInsertRowid)
  })

  const shiftId = runOpen()
  const created = db
    .prepare(
      `SELECT s.id, s.user_id, u.full_name AS user_full_name, u.username,
              s.opened_at, s.closed_at, s.opening_cash, s.closing_cash,
              s.expected_cash, s.notes
       FROM shifts s
       JOIN users u ON u.id = s.user_id
       WHERE s.id = ?`
    )
    .get(shiftId) as ShiftRow

  return buildActiveSummary(created, currentUser.id)
}

export function closeShift(payload: CloseShiftPayload): ShiftHistoryItem {
  const currentUser = requireAuth()
  ensureShiftsSchema()

  const closingCash = Number(payload.closingCash)
  if (!Number.isFinite(closingCash) || closingCash < 0) {
    throw new Error('Jumlah uang fisik di laci tidak boleh bernilai negatif.')
  }

  const db = getDatabase()

  const runClose = db.transaction((): ShiftHistoryItem => {
    const shift = db
      .prepare(
        `SELECT s.id, s.user_id, u.full_name AS user_full_name, u.username,
                s.opened_at, s.closed_at, s.opening_cash, s.closing_cash,
                s.expected_cash, s.notes
         FROM shifts s
         JOIN users u ON u.id = s.user_id
         WHERE s.id = ?`
      )
      .get(payload.shiftId) as ShiftRow | undefined

    if (!shift) {
      throw new Error('Data shift tidak ditemukan.')
    }
    if (shift.closed_at !== null) {
      throw new Error('Shift ini sudah ditutup sebelumnya.')
    }
    if (shift.user_id !== currentUser.id && currentUser.role !== 'admin') {
      throw new Error(
        `Shift ini dibuka oleh ${shift.user_full_name} (@${shift.username}). Hanya pemilik shift atau Admin yang dapat menutupnya.`
      )
    }

    const sales = getShiftSalesAggregate(shift.id)
    const expectedCash = shift.opening_cash + sales.cash_sales
    const updatedNotes =
      payload.notes !== undefined && payload.notes.trim().length > 0
        ? payload.notes.trim()
        : shift.notes

    db.prepare(
      `UPDATE shifts
       SET closed_at = datetime('now', 'localtime'),
           closing_cash = ?,
           expected_cash = ?,
           notes = ?
       WHERE id = ? AND closed_at IS NULL`
    ).run(closingCash, expectedCash, updatedNotes, shift.id)

    const closed = db
      .prepare(
        `SELECT s.id, s.user_id, u.full_name AS user_full_name, u.username,
                s.opened_at, s.closed_at, s.opening_cash, s.closing_cash,
                s.expected_cash, s.notes
         FROM shifts s
         JOIN users u ON u.id = s.user_id
         WHERE s.id = ?`
      )
      .get(shift.id) as ShiftRow

    return {
      id: closed.id,
      userId: closed.user_id,
      userFullName: closed.user_full_name,
      username: closed.username,
      openedAt: closed.opened_at,
      closedAt: closed.closed_at,
      openingCash: closed.opening_cash,
      closingCash: closed.closing_cash,
      expectedCash: closed.expected_cash,
      difference:
        closed.closing_cash !== null && closed.expected_cash !== null
          ? closed.closing_cash - closed.expected_cash
          : null,
      cashSales: sales.cash_sales,
      nonCashSales: sales.non_cash_sales,
      transactionCount: sales.transaction_count,
      notes: closed.notes
    }
  })

  return runClose()
}

export function listShiftHistory(): ShiftHistoryItem[] {
  const currentUser = requireAuth()
  ensureShiftsSchema()

  const db = getDatabase()
  const isAdmin = currentUser.role === 'admin'

  const sql = `
    SELECT s.id, s.user_id, u.full_name AS user_full_name, u.username,
           s.opened_at, s.closed_at, s.opening_cash, s.closing_cash,
           s.expected_cash, s.notes
    FROM shifts s
    JOIN users u ON u.id = s.user_id
    ${isAdmin ? '' : 'WHERE s.user_id = ?'}
    ORDER BY s.id DESC
    LIMIT 100
  `

  const rows = (isAdmin ? db.prepare(sql).all() : db.prepare(sql).all(currentUser.id)) as ShiftRow[]

  return rows.map((row) => {
    const sales = getShiftSalesAggregate(row.id)
    const computedExpected =
      row.expected_cash !== null ? row.expected_cash : row.opening_cash + sales.cash_sales

    return {
      id: row.id,
      userId: row.user_id,
      userFullName: row.user_full_name,
      username: row.username,
      openedAt: row.opened_at,
      closedAt: row.closed_at,
      openingCash: row.opening_cash,
      closingCash: row.closing_cash,
      expectedCash: computedExpected,
      difference: row.closing_cash !== null ? row.closing_cash - computedExpected : null,
      cashSales: sales.cash_sales,
      nonCashSales: sales.non_cash_sales,
      transactionCount: sales.transaction_count,
      notes: row.notes
    }
  })
}
