import { requireAuth, verifyAdminAuthorization } from './auth'
import { getDatabase } from './db'
import type {
  CheckoutPayload,
  DiscountType,
  HeldTransaction,
  HoldTransactionPayload,
  PaymentMethod,
  Product,
  ResumedHeldCart,
  TransactionDetail,
  TransactionHistoryFilter,
  TransactionItemDetail,
  TransactionSummary,
  VoidTransactionPayload
} from '../shared/types'

const ALLOWED_PAYMENT_METHODS: PaymentMethod[] = ['Tunai', 'QRIS', 'Transfer Bank', 'Kartu Debit']

interface ShiftCheckRow {
  id: number
  user_id: number
  closed_at: string | null
}

interface ProductCheckRow {
  id: number
  sku: string
  barcode: string | null
  name: string
  category_id: number | null
  category_name: string | null
  unit: string
  cost_price: number
  sell_price: number
  stock: number
  min_stock: number
  is_active: number
  created_at: string
  updated_at: string
}

interface TransactionRow {
  id: number
  invoice_no: string
  shift_id: number
  user_id: number
  shift_user_id: number
  cashier_name: string
  subtotal: number
  discount: number
  total: number
  payment_method: PaymentMethod
  paid_amount: number
  change_amount: number
  status: 'COMPLETED' | 'VOID'
  void_reason: string
  voided_by: number | null
  voided_by_name: string | null
  voided_at: string | null
  created_at: string
}

interface TransactionSummaryRow {
  id: number
  invoice_no: string
  shift_id: number
  user_id: number
  cashier_name: string
  total: number
  payment_method: PaymentMethod
  status: 'COMPLETED' | 'VOID'
  item_count: number
  created_at: string
}

interface TransactionItemRow {
  id: number
  transaction_id: number
  product_id: number
  product_name_snapshot: string
  cost_price_snapshot: number
  sell_price_snapshot: number
  qty: number
  discount: number
  subtotal: number
}

interface HeldTransactionRow {
  id: number
  user_id: number
  cashier_name: string
  customer_note: string
  cart_json: string
  created_at: string
}

interface StoredHeldCart {
  items: Array<{
    productId: number
    productName: string
    sellPrice: number
    qty: number
  }>
  discountType: DiscountType
  discountValue: number
}

function calculateDiscount(
  baseAmount: number,
  discountType: DiscountType,
  rawValue: number,
  label: string
): number {
  const value = Number(rawValue) || 0
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} tidak boleh bernilai negatif.`)
  }
  if (value === 0) {
    return 0
  }

  let computed: number
  if (discountType === 'percent') {
    if (value > 100) {
      throw new Error(`${label} persentase tidak boleh melebihi 100%.`)
    }
    computed = Math.round((baseAmount * value) / 100)
  } else {
    computed = Math.round(value)
  }

  if (computed > baseAmount) {
    throw new Error(`${label} tidak boleh melebihi subtotal.`)
  }

  return computed
}

function generateDailyInvoiceNumber(): string {
  const db = getDatabase()
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  const prefix = `INV-${year}${month}${day}-`

  const lastRow = db
    .prepare(
      `SELECT invoice_no FROM transactions
       WHERE invoice_no LIKE ?
       ORDER BY id DESC
       LIMIT 1`
    )
    .get(`${prefix}%`) as { invoice_no: string } | undefined

  let nextNumber = 1
  if (lastRow) {
    const suffix = lastRow.invoice_no.slice(prefix.length)
    const parsed = Number.parseInt(suffix, 10)
    if (!Number.isNaN(parsed) && parsed >= 1) {
      nextNumber = parsed + 1
    }
  }

  return `${prefix}${String(nextNumber).padStart(4, '0')}`
}

function fetchTransactionRowById(transactionId: number): TransactionRow {
  const db = getDatabase()
  const header = db
    .prepare(
      `SELECT t.id, t.invoice_no, t.shift_id, t.user_id, s.user_id AS shift_user_id,
              u.full_name AS cashier_name, t.subtotal, t.discount, t.total,
              t.payment_method, t.paid_amount, t.change_amount, t.status,
              COALESCE(t.void_reason, '') AS void_reason,
              t.voided_by, vb.full_name AS voided_by_name, t.voided_at, t.created_at
       FROM transactions t
       JOIN users u ON u.id = t.user_id
       JOIN shifts s ON s.id = t.shift_id
       LEFT JOIN users vb ON vb.id = t.voided_by
       WHERE t.id = ?`
    )
    .get(transactionId) as TransactionRow | undefined

  if (!header) {
    throw new Error('Transaksi tidak ditemukan.')
  }
  return header
}

export function getTransactionById(transactionId: number): TransactionDetail {
  const db = getDatabase()
  const header = fetchTransactionRowById(transactionId)

  const itemRows = db
    .prepare(
      `SELECT id, transaction_id, product_id, product_name_snapshot,
              cost_price_snapshot, sell_price_snapshot, qty, discount, subtotal
       FROM transaction_items
       WHERE transaction_id = ?
       ORDER BY id ASC`
    )
    .all(transactionId) as TransactionItemRow[]

  const items: TransactionItemDetail[] = itemRows.map((row) => ({
    id: row.id,
    transactionId: row.transaction_id,
    productId: row.product_id,
    productNameSnapshot: row.product_name_snapshot,
    costPriceSnapshot: row.cost_price_snapshot,
    sellPriceSnapshot: row.sell_price_snapshot,
    qty: row.qty,
    discount: row.discount,
    subtotal: row.subtotal
  }))

  return {
    id: header.id,
    invoiceNo: header.invoice_no,
    shiftId: header.shift_id,
    userId: header.user_id,
    cashierName: header.cashier_name,
    subtotal: header.subtotal,
    discount: header.discount,
    total: header.total,
    paymentMethod: header.payment_method,
    paidAmount: header.paid_amount,
    changeAmount: header.change_amount,
    status: header.status,
    voidReason: header.void_reason,
    voidedBy: header.voided_by,
    voidedByName: header.voided_by_name,
    voidedAt: header.voided_at,
    createdAt: header.created_at,
    items
  }
}

export function getTransactionDetail(transactionId: number): TransactionDetail {
  const currentUser = requireAuth()
  const header = fetchTransactionRowById(transactionId)

  if (
    currentUser.role !== 'admin' &&
    header.user_id !== currentUser.id &&
    header.shift_user_id !== currentUser.id
  ) {
    throw new Error('Akses ditolak: Anda tidak dapat melihat transaksi milik kasir lain.')
  }

  return getTransactionById(transactionId)
}

export function listTransactions(filter: TransactionHistoryFilter = {}): TransactionSummary[] {
  const currentUser = requireAuth()
  const db = getDatabase()

  const conditions: string[] = []
  const params: Array<string | number> = []

  if (currentUser.role !== 'admin') {
    conditions.push('(t.user_id = ? OR s.user_id = ?)')
    params.push(currentUser.id, currentUser.id)
  }

  const search = (filter.search ?? '').trim()
  if (search.length > 0) {
    conditions.push('t.invoice_no LIKE ?')
    params.push(`%${search}%`)
  }

  if (filter.startDate && filter.startDate.trim().length > 0) {
    conditions.push('date(t.created_at) >= ?')
    params.push(filter.startDate.trim())
  }

  if (filter.endDate && filter.endDate.trim().length > 0) {
    conditions.push('date(t.created_at) <= ?')
    params.push(filter.endDate.trim())
  }

  if (filter.status === 'COMPLETED' || filter.status === 'VOID') {
    conditions.push('t.status = ?')
    params.push(filter.status)
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

  const rows = db
    .prepare(
      `SELECT t.id, t.invoice_no, t.shift_id, t.user_id, u.full_name AS cashier_name,
              t.total, t.payment_method, t.status, t.created_at,
              COALESCE(SUM(ti.qty), 0) AS item_count
       FROM transactions t
       JOIN users u ON u.id = t.user_id
       JOIN shifts s ON s.id = t.shift_id
       LEFT JOIN transaction_items ti ON ti.transaction_id = t.id
       ${whereClause}
       GROUP BY t.id
       ORDER BY t.id DESC
       LIMIT 200`
    )
    .all(...params) as TransactionSummaryRow[]

  return rows.map((row) => ({
    id: row.id,
    invoiceNo: row.invoice_no,
    shiftId: row.shift_id,
    userId: row.user_id,
    cashierName: row.cashier_name,
    total: row.total,
    paymentMethod: row.payment_method,
    status: row.status,
    itemCount: Number(row.item_count ?? 0),
    createdAt: row.created_at
  }))
}

export function checkoutTransaction(payload: CheckoutPayload): TransactionDetail {
  const currentUser = requireAuth()

  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    throw new Error('Keranjang belanja masih kosong.')
  }

  if (!ALLOWED_PAYMENT_METHODS.includes(payload.paymentMethod)) {
    throw new Error('Metode pembayaran tidak valid.')
  }

  const hasCartDiscount = Number(payload.discountValue) > 0
  const hasItemDiscount = payload.items.some((item) => Number(item.discountValue ?? 0) > 0)

  if ((hasCartDiscount || hasItemDiscount) && currentUser.role !== 'admin') {
    if (!payload.adminApproval) {
      throw new Error('Pemberian diskon manual oleh Kasir memerlukan otorisasi Admin.')
    }
    verifyAdminAuthorization(payload.adminApproval)
  }

  const db = getDatabase()

  const runCheckout = db.transaction((): number => {
    const shift = db
      .prepare('SELECT id, user_id, closed_at FROM shifts WHERE id = ?')
      .get(payload.shiftId) as ShiftCheckRow | undefined

    if (!shift || shift.closed_at !== null) {
      throw new Error(
        'Shift aktif tidak ditemukan atau sudah ditutup. Silakan buka shift terlebih dahulu.'
      )
    }

    if (shift.user_id !== currentUser.id && currentUser.role !== 'admin') {
      throw new Error('Anda tidak dapat bertransaksi menggunakan shift milik kasir lain.')
    }

    const mergedMap = new Map<
      number,
      { productId: number; qty: number; discountType: DiscountType; discountValue: number }
    >()

    for (const rawItem of payload.items) {
      const qty = Number(rawItem.qty)
      if (!Number.isInteger(qty) || qty <= 0) {
        throw new Error('Jumlah barang (qty) harus berupa bilangan bulat minimal 1.')
      }

      const existing = mergedMap.get(rawItem.productId)
      if (existing) {
        existing.qty += qty
      } else {
        mergedMap.set(rawItem.productId, {
          productId: rawItem.productId,
          qty,
          discountType: rawItem.discountType ?? 'amount',
          discountValue: Number(rawItem.discountValue ?? 0)
        })
      }
    }

    const selectProductStmt = db.prepare(
      `SELECT id, name, cost_price, sell_price, stock, is_active
       FROM products WHERE id = ?`
    )

    interface PreparedLine {
      productId: number
      name: string
      costPrice: number
      sellPrice: number
      qty: number
      discount: number
      subtotal: number
    }

    const preparedLines: PreparedLine[] = []
    let cartSubtotal = 0

    for (const item of mergedMap.values()) {
      const product = selectProductStmt.get(item.productId) as
        | Pick<ProductCheckRow, 'id' | 'name' | 'cost_price' | 'sell_price' | 'stock' | 'is_active'>
        | undefined
      if (!product || product.is_active !== 1) {
        throw new Error('Salah satu produk tidak ditemukan atau sudah diarsipkan.')
      }
      if (product.stock < item.qty) {
        throw new Error(
          `Stok "${product.name}" tidak mencukupi (tersedia: ${product.stock}, diminta: ${item.qty}).`
        )
      }

      const lineGross = product.sell_price * item.qty
      const lineDiscount = calculateDiscount(
        lineGross,
        item.discountType,
        item.discountValue,
        `Diskon item "${product.name}"`
      )
      const lineSubtotal = lineGross - lineDiscount

      cartSubtotal += lineSubtotal
      preparedLines.push({
        productId: product.id,
        name: product.name,
        costPrice: product.cost_price,
        sellPrice: product.sell_price,
        qty: item.qty,
        discount: lineDiscount,
        subtotal: lineSubtotal
      })
    }

    const cartDiscount = calculateDiscount(
      cartSubtotal,
      payload.discountType,
      payload.discountValue,
      'Diskon transaksi'
    )
    const finalTotal = cartSubtotal - cartDiscount

    let paidAmount: number
    let changeAmount: number

    if (payload.paymentMethod === 'Tunai') {
      paidAmount = Number(payload.paidAmount)
      if (!Number.isFinite(paidAmount) || paidAmount < finalTotal) {
        throw new Error('Nominal uang tunai yang diterima kurang dari total pembayaran.')
      }
      changeAmount = paidAmount - finalTotal
    } else {
      paidAmount = finalTotal
      changeAmount = 0
    }

    const invoiceNo = generateDailyInvoiceNumber()

    const txResult = db
      .prepare(
        `INSERT INTO transactions (
           invoice_no, shift_id, user_id, subtotal, discount, total,
           payment_method, paid_amount, change_amount, status
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'COMPLETED')`
      )
      .run(
        invoiceNo,
        shift.id,
        currentUser.id,
        cartSubtotal,
        cartDiscount,
        finalTotal,
        payload.paymentMethod,
        paidAmount,
        changeAmount
      )

    const transactionId = Number(txResult.lastInsertRowid)

    const insertItemStmt = db.prepare(
      `INSERT INTO transaction_items (
         transaction_id, product_id, product_name_snapshot,
         cost_price_snapshot, sell_price_snapshot, qty, discount, subtotal
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )

    const deductStockStmt = db.prepare(
      `UPDATE products
       SET stock = stock - ?,
           updated_at = datetime('now', 'localtime')
       WHERE id = ? AND stock >= ?`
    )

    const insertMovementStmt = db.prepare(
      `INSERT INTO stock_movements (product_id, user_id, type, qty_change, note)
       VALUES (?, ?, 'OUT', ?, ?)`
    )

    for (const line of preparedLines) {
      insertItemStmt.run(
        transactionId,
        line.productId,
        line.name,
        line.costPrice,
        line.sellPrice,
        line.qty,
        line.discount,
        line.subtotal
      )

      const stockRes = deductStockStmt.run(line.qty, line.productId, line.qty)
      if (stockRes.changes !== 1) {
        throw new Error(`Gagal memotong stok "${line.name}". Silakan coba lagi.`)
      }

      insertMovementStmt.run(line.productId, currentUser.id, -line.qty, `Penjualan ${invoiceNo}`)
    }

    return transactionId
  })

  const createdTransactionId = runCheckout()
  return getTransactionById(createdTransactionId)
}

export function voidTransaction(payload: VoidTransactionPayload): TransactionDetail {
  const currentUser = requireAuth()
  const reason = payload.reason.trim()

  if (!reason) {
    throw new Error('Alasan pembatalan transaksi (Void) wajib diisi.')
  }

  let voidedByUserId = currentUser.id
  if (currentUser.role !== 'admin') {
    if (!payload.adminApproval) {
      throw new Error('Pembatalan transaksi (Void) oleh Kasir memerlukan otorisasi Admin.')
    }
    const verified = verifyAdminAuthorization(payload.adminApproval)
    voidedByUserId = verified.adminUser.id
  }

  const db = getDatabase()

  const runVoid = db.transaction((): void => {
    const header = fetchTransactionRowById(payload.transactionId)

    if (
      currentUser.role !== 'admin' &&
      header.user_id !== currentUser.id &&
      header.shift_user_id !== currentUser.id
    ) {
      throw new Error('Anda tidak memiliki izin membatalkan transaksi milik kasir lain.')
    }

    if (header.status === 'VOID') {
      throw new Error(`Transaksi ${header.invoice_no} sudah dibatalkan (VOID) sebelumnya.`)
    }

    const updateRes = db
      .prepare(
        `UPDATE transactions
         SET status = 'VOID',
             void_reason = ?,
             voided_by = ?,
             voided_at = datetime('now', 'localtime')
         WHERE id = ? AND status = 'COMPLETED'`
      )
      .run(reason, voidedByUserId, header.id)

    if (updateRes.changes !== 1) {
      throw new Error('Gagal membatalkan transaksi. Status transaksi mungkin sudah berubah.')
    }

    const items = db
      .prepare('SELECT product_id, qty FROM transaction_items WHERE transaction_id = ?')
      .all(header.id) as Array<{ product_id: number; qty: number }>

    const restoreStockStmt = db.prepare(
      `UPDATE products
       SET stock = stock + ?,
           updated_at = datetime('now', 'localtime')
       WHERE id = ?`
    )

    const insertMovementStmt = db.prepare(
      `INSERT INTO stock_movements (product_id, user_id, type, qty_change, note)
       VALUES (?, ?, 'VOID', ?, ?)`
    )

    const auditNote = `Void ${header.invoice_no}: ${reason}`
    for (const item of items) {
      restoreStockStmt.run(item.qty, item.product_id)
      insertMovementStmt.run(item.product_id, voidedByUserId, item.qty, auditNote)
    }
  })

  runVoid()
  return getTransactionById(payload.transactionId)
}

function parseHeldCartJson(raw: string): StoredHeldCart {
  try {
    const parsed = JSON.parse(raw) as Partial<StoredHeldCart>
    return {
      items: Array.isArray(parsed.items) ? parsed.items : [],
      discountType: parsed.discountType === 'percent' ? 'percent' : 'amount',
      discountValue: Number(parsed.discountValue ?? 0)
    }
  } catch {
    return { items: [], discountType: 'amount', discountValue: 0 }
  }
}

export function holdTransaction(payload: HoldTransactionPayload): HeldTransaction {
  const currentUser = requireAuth()
  const customerNote = payload.customerNote.trim()

  if (!customerNote) {
    throw new Error('Catatan pelanggan/transaksi tertunda wajib diisi.')
  }
  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    throw new Error('Keranjang masih kosong, tidak ada yang dapat ditahan.')
  }

  const db = getDatabase()
  const selectProduct = db.prepare(
    'SELECT id, name, sell_price, is_active FROM products WHERE id = ?'
  )

  const snapshotItems: StoredHeldCart['items'] = []
  let totalItems = 0
  let subtotal = 0

  for (const item of payload.items) {
    const qty = Number(item.qty)
    if (!Number.isInteger(qty) || qty <= 0) {
      throw new Error('Jumlah barang pada keranjang tidak valid.')
    }
    const product = selectProduct.get(item.productId) as
      { id: number; name: string; sell_price: number; is_active: number } | undefined
    if (!product || product.is_active !== 1) {
      throw new Error('Salah satu produk tidak ditemukan atau sudah diarsipkan.')
    }
    snapshotItems.push({
      productId: product.id,
      productName: product.name,
      sellPrice: product.sell_price,
      qty
    })
    totalItems += qty
    subtotal += product.sell_price * qty
  }

  const cartPayload: StoredHeldCart = {
    items: snapshotItems,
    discountType: payload.discountType === 'percent' ? 'percent' : 'amount',
    discountValue: Math.max(0, Number(payload.discountValue ?? 0))
  }

  const res = db
    .prepare(
      `INSERT INTO held_transactions (user_id, customer_note, cart_json)
       VALUES (?, ?, ?)`
    )
    .run(currentUser.id, customerNote, JSON.stringify(cartPayload))

  const row = db
    .prepare(
      `SELECT h.id, h.user_id, u.full_name AS cashier_name, h.customer_note, h.cart_json, h.created_at
       FROM held_transactions h
       JOIN users u ON u.id = h.user_id
       WHERE h.id = ?`
    )
    .get(res.lastInsertRowid) as HeldTransactionRow

  const discountAmount = calculateDiscount(
    subtotal,
    cartPayload.discountType,
    cartPayload.discountValue,
    'Diskon transaksi'
  )

  return {
    id: row.id,
    userId: row.user_id,
    cashierName: row.cashier_name,
    customerNote: row.customer_note,
    itemCount: totalItems,
    estimatedTotal: Math.max(0, subtotal - discountAmount),
    createdAt: row.created_at
  }
}

export function listHeldTransactions(): HeldTransaction[] {
  const currentUser = requireAuth()
  const db = getDatabase()
  const isAdmin = currentUser.role === 'admin'

  const sql = `
    SELECT h.id, h.user_id, u.full_name AS cashier_name, h.customer_note, h.cart_json, h.created_at
    FROM held_transactions h
    JOIN users u ON u.id = h.user_id
    ${isAdmin ? '' : 'WHERE h.user_id = ?'}
    ORDER BY h.id DESC
  `

  const rows = (
    isAdmin ? db.prepare(sql).all() : db.prepare(sql).all(currentUser.id)
  ) as HeldTransactionRow[]

  return rows.map((row) => {
    const parsed = parseHeldCartJson(row.cart_json)
    const itemCount = parsed.items.reduce((sum, item) => sum + item.qty, 0)
    const subtotal = parsed.items.reduce((sum, item) => sum + item.sellPrice * item.qty, 0)
    let estimatedTotal = subtotal
    if (parsed.discountValue > 0 && subtotal > 0) {
      const disc =
        parsed.discountType === 'percent'
          ? Math.round((subtotal * Math.min(100, parsed.discountValue)) / 100)
          : Math.min(subtotal, Math.round(parsed.discountValue))
      estimatedTotal = Math.max(0, subtotal - disc)
    }

    return {
      id: row.id,
      userId: row.user_id,
      cashierName: row.cashier_name,
      customerNote: row.customer_note,
      itemCount,
      estimatedTotal,
      createdAt: row.created_at
    }
  })
}

export function resumeHeldTransaction(id: number): ResumedHeldCart {
  const currentUser = requireAuth()
  const includeCostPrice = currentUser.role === 'admin'
  const db = getDatabase()

  const runResume = db.transaction((): ResumedHeldCart => {
    const row = db
      .prepare(
        `SELECT h.id, h.user_id, u.full_name AS cashier_name, h.customer_note, h.cart_json, h.created_at
         FROM held_transactions h
         JOIN users u ON u.id = h.user_id
         WHERE h.id = ?`
      )
      .get(id) as HeldTransactionRow | undefined

    if (!row) {
      throw new Error('Transaksi tertunda tidak ditemukan.')
    }
    if (currentUser.role !== 'admin' && row.user_id !== currentUser.id) {
      throw new Error('Anda tidak dapat mengambil transaksi tertunda milik kasir lain.')
    }

    const parsed = parseHeldCartJson(row.cart_json)
    const selectProduct = db.prepare(
      `SELECT p.id, p.sku, p.barcode, p.name, p.category_id, c.name AS category_name,
              p.unit, p.cost_price, p.sell_price, p.stock, p.min_stock,
              p.is_active, p.created_at, p.updated_at
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.id = ?`
    )

    const warnings: string[] = []
    const resumedItems: Array<{ product: Product; qty: number }> = []

    for (const heldItem of parsed.items) {
      const pRow = selectProduct.get(heldItem.productId) as ProductCheckRow | undefined
      if (!pRow || pRow.is_active !== 1) {
        warnings.push(`"${heldItem.productName}" tidak lagi tersedia dan dilewati.`)
        continue
      }
      if (pRow.stock <= 0) {
        warnings.push(`Stok "${pRow.name}" sudah habis dan dilewati.`)
        continue
      }

      let finalQty = heldItem.qty
      if (pRow.stock < heldItem.qty) {
        finalQty = pRow.stock
        warnings.push(
          `Jumlah "${pRow.name}" disesuaikan menjadi ${finalQty} ${pRow.unit} sesuai sisa stok.`
        )
      }

      resumedItems.push({
        product: {
          id: pRow.id,
          sku: pRow.sku,
          barcode: pRow.barcode,
          name: pRow.name,
          categoryId: pRow.category_id,
          categoryName: pRow.category_name,
          unit: pRow.unit,
          costPrice: includeCostPrice ? pRow.cost_price : null,
          sellPrice: pRow.sell_price,
          stock: pRow.stock,
          minStock: pRow.min_stock,
          isActive: pRow.is_active === 1,
          createdAt: pRow.created_at,
          updatedAt: pRow.updated_at
        },
        qty: finalQty
      })
    }

    db.prepare('DELETE FROM held_transactions WHERE id = ?').run(id)

    return {
      customerNote: row.customer_note,
      items: resumedItems,
      discountType: parsed.discountType,
      discountValue: parsed.discountValue,
      warnings
    }
  })

  return runResume()
}

export function deleteHeldTransaction(id: number): void {
  const currentUser = requireAuth()
  const db = getDatabase()

  const row = db.prepare('SELECT id, user_id FROM held_transactions WHERE id = ?').get(id) as
    { id: number; user_id: number } | undefined

  if (!row) {
    throw new Error('Transaksi tertunda tidak ditemukan.')
  }
  if (currentUser.role !== 'admin' && row.user_id !== currentUser.id) {
    throw new Error('Anda tidak dapat menghapus transaksi tertunda milik kasir lain.')
  }

  db.prepare('DELETE FROM held_transactions WHERE id = ?').run(id)
}
