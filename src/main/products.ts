import { requireAdmin, requireAuth } from './auth'
import { getDatabase } from './db'
import type {
  AdjustStockPayload,
  Category,
  CreateProductPayload,
  Product,
  ProductListFilter,
  SeedProductsResult,
  StockMovement,
  StockMovementType,
  UpdateProductPayload
} from '../shared/types'

interface CategoryRow {
  id: number
  name: string
  product_count: number
  created_at: string
}

interface ProductRow {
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

interface StockMovementRow {
  id: number
  product_id: number
  user_id: number | null
  user_name: string | null
  type: StockMovementType
  qty_change: number
  note: string
  created_at: string
}

function mapCategoryRow(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    productCount: row.product_count,
    createdAt: row.created_at
  }
}

function mapProductRow(row: ProductRow, includeCostPrice: boolean): Product {
  return {
    id: row.id,
    sku: row.sku,
    barcode: row.barcode,
    name: row.name,
    categoryId: row.category_id,
    categoryName: row.category_name,
    unit: row.unit,
    costPrice: includeCostPrice ? row.cost_price : null,
    sellPrice: row.sell_price,
    stock: row.stock,
    minStock: row.min_stock,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

function mapStockMovementRow(row: StockMovementRow): StockMovement {
  return {
    id: row.id,
    productId: row.product_id,
    userId: row.user_id,
    userName: row.user_name,
    type: row.type,
    qtyChange: row.qty_change,
    note: row.note,
    createdAt: row.created_at
  }
}

function normalizeOptionalBarcode(raw?: string): string | null {
  const trimmed = (raw ?? '').trim()
  return trimmed.length > 0 ? trimmed : null
}

function validateNonNegativeNumber(value: number, label: string): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} tidak boleh bernilai negatif.`)
  }
  return value
}

function validateNonNegativeInt(value: number, label: string): number {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${label} harus berupa bilangan bulat 0 atau lebih.`)
  }
  return value
}

export function listCategories(): Category[] {
  requireAuth()
  const db = getDatabase()
  const rows = db
    .prepare(
      `SELECT c.id, c.name, c.created_at, COUNT(p.id) AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id AND p.is_active = 1
       GROUP BY c.id
       ORDER BY c.name COLLATE NOCASE ASC`
    )
    .all() as CategoryRow[]

  return rows.map(mapCategoryRow)
}

export function createCategory(rawName: string): Category {
  requireAdmin()
  const name = rawName.trim()
  if (!name) {
    throw new Error('Nama kategori wajib diisi.')
  }

  const db = getDatabase()
  const existing = db
    .prepare('SELECT id FROM categories WHERE LOWER(name) = LOWER(?)')
    .get(name) as { id: number } | undefined

  if (existing) {
    throw new Error(`Kategori "${name}" sudah ada.`)
  }

  const result = db.prepare('INSERT INTO categories (name) VALUES (?)').run(name)
  const created = db
    .prepare(
      `SELECT c.id, c.name, c.created_at, 0 AS product_count
       FROM categories c WHERE c.id = ?`
    )
    .get(result.lastInsertRowid) as CategoryRow

  return mapCategoryRow(created)
}

export function updateCategory(id: number, rawName: string): Category {
  requireAdmin()
  const name = rawName.trim()
  if (!name) {
    throw new Error('Nama kategori wajib diisi.')
  }

  const db = getDatabase()
  const current = db.prepare('SELECT id FROM categories WHERE id = ?').get(id) as
    { id: number } | undefined
  if (!current) {
    throw new Error('Kategori tidak ditemukan.')
  }

  const duplicate = db
    .prepare('SELECT id FROM categories WHERE LOWER(name) = LOWER(?) AND id != ?')
    .get(name, id) as { id: number } | undefined
  if (duplicate) {
    throw new Error(`Kategori "${name}" sudah digunakan.`)
  }

  db.prepare('UPDATE categories SET name = ? WHERE id = ?').run(name, id)

  const updated = db
    .prepare(
      `SELECT c.id, c.name, c.created_at, COUNT(p.id) AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id AND p.is_active = 1
       WHERE c.id = ?
       GROUP BY c.id`
    )
    .get(id) as CategoryRow

  return mapCategoryRow(updated)
}

export function deleteCategory(id: number): void {
  requireAdmin()
  const db = getDatabase()
  const current = db.prepare('SELECT id FROM categories WHERE id = ?').get(id) as
    { id: number } | undefined
  if (!current) {
    throw new Error('Kategori tidak ditemukan.')
  }

  db.prepare('DELETE FROM categories WHERE id = ?').run(id)
}

function getProductByIdInternal(id: number, includeCostPrice: boolean): Product {
  const db = getDatabase()
  const row = db
    .prepare(
      `SELECT p.id, p.sku, p.barcode, p.name, p.category_id, c.name AS category_name,
              p.unit, p.cost_price, p.sell_price, p.stock, p.min_stock,
              p.is_active, p.created_at, p.updated_at
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.id = ?`
    )
    .get(id) as ProductRow | undefined

  if (!row) {
    throw new Error('Produk tidak ditemukan.')
  }
  return mapProductRow(row, includeCostPrice)
}

export function listProducts(filter: ProductListFilter = {}): Product[] {
  const user = requireAuth()
  const includeCostPrice = user.role === 'admin'
  const db = getDatabase()

  const conditions: string[] = ['p.is_active = 1']
  const params: Array<string | number> = []

  const search = (filter.search ?? '').trim()
  if (search.length > 0) {
    const likePattern = `%${search}%`
    conditions.push('(p.name LIKE ? OR p.sku LIKE ? OR p.barcode LIKE ?)')
    params.push(likePattern, likePattern, likePattern)
  }

  if (typeof filter.categoryId === 'number' && filter.categoryId > 0) {
    conditions.push('p.category_id = ?')
    params.push(filter.categoryId)
  }

  if (filter.lowStockOnly) {
    conditions.push('p.stock <= p.min_stock')
  }

  const sql = `
    SELECT p.id, p.sku, p.barcode, p.name, p.category_id, c.name AS category_name,
           p.unit, p.cost_price, p.sell_price, p.stock, p.min_stock,
           p.is_active, p.created_at, p.updated_at
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    WHERE ${conditions.join(' AND ')}
    ORDER BY p.name COLLATE NOCASE ASC
  `

  const rows = db.prepare(sql).all(...params) as ProductRow[]
  return rows.map((row) => mapProductRow(row, includeCostPrice))
}

function validateUniqueSkuAndBarcode(
  sku: string,
  barcode: string | null,
  excludeId?: number
): void {
  const db = getDatabase()

  const skuDup = (
    excludeId
      ? db
          .prepare('SELECT id FROM products WHERE LOWER(sku) = LOWER(?) AND id != ?')
          .get(sku, excludeId)
      : db.prepare('SELECT id FROM products WHERE LOWER(sku) = LOWER(?)').get(sku)
  ) as { id: number } | undefined

  if (skuDup) {
    throw new Error(`Kode SKU "${sku}" sudah digunakan oleh produk lain.`)
  }

  if (barcode) {
    const barcodeDup = (
      excludeId
        ? db
            .prepare('SELECT id FROM products WHERE LOWER(barcode) = LOWER(?) AND id != ?')
            .get(barcode, excludeId)
        : db.prepare('SELECT id FROM products WHERE LOWER(barcode) = LOWER(?)').get(barcode)
    ) as { id: number } | undefined

    if (barcodeDup) {
      throw new Error(`Barcode "${barcode}" sudah terdaftar pada produk lain.`)
    }
  }
}

export function createProduct(payload: CreateProductPayload): Product {
  const admin = requireAdmin()
  const sku = payload.sku.trim()
  const barcode = normalizeOptionalBarcode(payload.barcode)
  const name = payload.name.trim()
  const unit = payload.unit.trim() || 'pcs'
  const categoryId = payload.categoryId && payload.categoryId > 0 ? payload.categoryId : null

  if (!sku) {
    throw new Error('Kode/SKU produk wajib diisi.')
  }
  if (!name) {
    throw new Error('Nama produk wajib diisi.')
  }

  const costPrice = validateNonNegativeNumber(Number(payload.costPrice), 'Harga modal (HPP)')
  const sellPrice = validateNonNegativeNumber(Number(payload.sellPrice), 'Harga jual')
  const stock = validateNonNegativeInt(Number(payload.stock), 'Stok awal')
  const minStock = validateNonNegativeInt(Number(payload.minStock), 'Batas stok minimum')

  validateUniqueSkuAndBarcode(sku, barcode)

  const db = getDatabase()
  if (categoryId !== null) {
    const cat = db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId)
    if (!cat) {
      throw new Error('Kategori yang dipilih tidak ditemukan.')
    }
  }

  const runCreate = db.transaction((): number => {
    const insertResult = db
      .prepare(
        `INSERT INTO products (
           sku, barcode, name, category_id, unit, cost_price, sell_price, stock, min_stock, is_active
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
      )
      .run(sku, barcode, name, categoryId, unit, costPrice, sellPrice, stock, minStock)

    const productId = Number(insertResult.lastInsertRowid)

    if (stock > 0) {
      db.prepare(
        `INSERT INTO stock_movements (product_id, user_id, type, qty_change, note)
         VALUES (?, ?, 'IN', ?, ?)`
      ).run(productId, admin.id, stock, 'Stok awal produk')
    }

    return productId
  })

  const createdId = runCreate()
  return getProductByIdInternal(createdId, true)
}

export function updateProduct(payload: UpdateProductPayload): Product {
  requireAdmin()
  const sku = payload.sku.trim()
  const barcode = normalizeOptionalBarcode(payload.barcode)
  const name = payload.name.trim()
  const unit = payload.unit.trim() || 'pcs'
  const categoryId = payload.categoryId && payload.categoryId > 0 ? payload.categoryId : null

  if (!sku) {
    throw new Error('Kode/SKU produk wajib diisi.')
  }
  if (!name) {
    throw new Error('Nama produk wajib diisi.')
  }

  const costPrice = validateNonNegativeNumber(Number(payload.costPrice), 'Harga modal (HPP)')
  const sellPrice = validateNonNegativeNumber(Number(payload.sellPrice), 'Harga jual')
  const minStock = validateNonNegativeInt(Number(payload.minStock), 'Batas stok minimum')

  const db = getDatabase()
  const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(payload.id) as
    { id: number } | undefined
  if (!existing) {
    throw new Error('Produk tidak ditemukan.')
  }

  validateUniqueSkuAndBarcode(sku, barcode, payload.id)

  if (categoryId !== null) {
    const cat = db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId)
    if (!cat) {
      throw new Error('Kategori yang dipilih tidak ditemukan.')
    }
  }

  db.prepare(
    `UPDATE products
     SET sku = ?,
         barcode = ?,
         name = ?,
         category_id = ?,
         unit = ?,
         cost_price = ?,
         sell_price = ?,
         min_stock = ?,
         updated_at = datetime('now', 'localtime')
     WHERE id = ?`
  ).run(sku, barcode, name, categoryId, unit, costPrice, sellPrice, minStock, payload.id)

  return getProductByIdInternal(payload.id, true)
}

export function archiveProduct(id: number): void {
  requireAdmin()
  const db = getDatabase()
  const existing = db.prepare('SELECT id, is_active FROM products WHERE id = ?').get(id) as
    { id: number; is_active: number } | undefined

  if (!existing || existing.is_active === 0) {
    throw new Error('Produk tidak ditemukan atau sudah diarsipkan.')
  }

  db.prepare(
    `UPDATE products
     SET is_active = 0,
         updated_at = datetime('now', 'localtime')
     WHERE id = ?`
  ).run(id)
}

export function adjustStock(payload: AdjustStockPayload): Product {
  const admin = requireAdmin()
  const note = payload.note.trim()
  const quantity = Number(payload.quantity)

  if (!note) {
    throw new Error('Catatan alasan penyesuaian stok wajib diisi.')
  }
  if (!Number.isInteger(quantity)) {
    throw new Error('Jumlah stok harus berupa bilangan bulat.')
  }

  const db = getDatabase()

  const runAdjust = db.transaction((): void => {
    const product = db
      .prepare('SELECT id, stock, is_active FROM products WHERE id = ?')
      .get(payload.productId) as { id: number; stock: number; is_active: number } | undefined

    if (!product || product.is_active === 0) {
      throw new Error('Produk tidak ditemukan atau sudah diarsipkan.')
    }

    let movementType: StockMovementType
    let qtyChange: number
    let nextStock: number

    if (payload.mode === 'IN') {
      if (quantity <= 0) {
        throw new Error('Jumlah stok masuk harus lebih dari 0.')
      }
      movementType = 'IN'
      qtyChange = quantity
      nextStock = product.stock + quantity
    } else if (payload.mode === 'ADJUST_SUB') {
      if (quantity <= 0) {
        throw new Error('Jumlah pengurangan stok harus lebih dari 0.')
      }
      if (product.stock - quantity < 0) {
        throw new Error(`Stok tidak mencukupi untuk dikurangi (stok saat ini: ${product.stock}).`)
      }
      movementType = 'ADJUST'
      qtyChange = -quantity
      nextStock = product.stock - quantity
    } else if (payload.mode === 'ADJUST_OPNAME') {
      if (quantity < 0) {
        throw new Error('Stok fisik hasil opname tidak boleh negatif.')
      }
      qtyChange = quantity - product.stock
      if (qtyChange === 0) {
        throw new Error('Stok fisik sama dengan stok sistem saat ini. Tidak ada perubahan.')
      }
      movementType = 'ADJUST'
      nextStock = quantity
    } else {
      throw new Error('Mode penyesuaian stok tidak valid.')
    }

    db.prepare(
      `UPDATE products
       SET stock = ?,
           updated_at = datetime('now', 'localtime')
       WHERE id = ?`
    ).run(nextStock, payload.productId)

    db.prepare(
      `INSERT INTO stock_movements (product_id, user_id, type, qty_change, note)
       VALUES (?, ?, ?, ?, ?)`
    ).run(payload.productId, admin.id, movementType, qtyChange, note)
  })

  runAdjust()
  return getProductByIdInternal(payload.productId, true)
}

export function listStockMovements(productId: number): StockMovement[] {
  requireAdmin()
  const db = getDatabase()
  const rows = db
    .prepare(
      `SELECT sm.id, sm.product_id, sm.user_id, u.full_name AS user_name,
              sm.type, sm.qty_change, sm.note, sm.created_at
       FROM stock_movements sm
       LEFT JOIN users u ON u.id = sm.user_id
       WHERE sm.product_id = ?
       ORDER BY sm.id DESC
       LIMIT 100`
    )
    .all(productId) as StockMovementRow[]

  return rows.map(mapStockMovementRow)
}

interface SampleProductSeed {
  sku: string
  barcode: string
  name: string
  categoryName: string
  unit: string
  costPrice: number
  sellPrice: number
  stock: number
  minStock: number
}

const SAMPLE_PRODUCTS: SampleProductSeed[] = [
  {
    sku: 'MNM-001',
    barcode: '8992761111011',
    name: 'Air Mineral 600ml',
    categoryName: 'Minuman',
    unit: 'botol',
    costPrice: 2200,
    sellPrice: 3500,
    stock: 48,
    minStock: 12
  },
  {
    sku: 'MNM-002',
    barcode: '8996001600269',
    name: 'Teh Botol Melati 350ml',
    categoryName: 'Minuman',
    unit: 'botol',
    costPrice: 3100,
    sellPrice: 4500,
    stock: 24,
    minStock: 10
  },
  {
    sku: 'MNM-003',
    barcode: '8991002101114',
    name: 'Kopi Susu Kaleng 200ml',
    categoryName: 'Minuman',
    unit: 'kaleng',
    costPrice: 5200,
    sellPrice: 7500,
    stock: 4,
    minStock: 6
  },
  {
    sku: 'SNK-001',
    barcode: '8991906101018',
    name: 'Keripik Kentang Original 68g',
    categoryName: 'Makanan Ringan',
    unit: 'bungkus',
    costPrice: 7500,
    sellPrice: 10000,
    stock: 18,
    minStock: 5
  },
  {
    sku: 'SNK-002',
    barcode: '8992775210103',
    name: 'Biskuit Cokelat Kelapa 135g',
    categoryName: 'Makanan Ringan',
    unit: 'bungkus',
    costPrice: 6800,
    sellPrice: 9000,
    stock: 15,
    minStock: 5
  },
  {
    sku: 'SNK-003',
    barcode: '8998866200317',
    name: 'Wafer Keju 125g',
    categoryName: 'Makanan Ringan',
    unit: 'pcs',
    costPrice: 5500,
    sellPrice: 8000,
    stock: 0,
    minStock: 5
  },
  {
    sku: 'SMB-001',
    barcode: '8998888111011',
    name: 'Beras Premium 5kg',
    categoryName: 'Sembako',
    unit: 'karung',
    costPrice: 66000,
    sellPrice: 74000,
    stock: 12,
    minStock: 4
  },
  {
    sku: 'SMB-002',
    barcode: '8992696401112',
    name: 'Minyak Goreng Sawit 1L',
    categoryName: 'Sembako',
    unit: 'pouch',
    costPrice: 15500,
    sellPrice: 18000,
    stock: 3,
    minStock: 8
  },
  {
    sku: 'SMB-003',
    barcode: '8993175532018',
    name: 'Gula Pasir Putih 1kg',
    categoryName: 'Sembako',
    unit: 'kg',
    costPrice: 14500,
    sellPrice: 17500,
    stock: 20,
    minStock: 6
  },
  {
    sku: 'SMB-004',
    barcode: '8998899100110',
    name: 'Mie Instan Goreng 85g',
    categoryName: 'Sembako',
    unit: 'bungkus',
    costPrice: 2600,
    sellPrice: 3500,
    stock: 80,
    minStock: 20
  },
  {
    sku: 'SMB-005',
    barcode: '8992745123456',
    name: 'Telur Ayam Negeri',
    categoryName: 'Sembako',
    unit: 'kg',
    costPrice: 25000,
    sellPrice: 29000,
    stock: 5,
    minStock: 5
  },
  {
    sku: 'RMH-001',
    barcode: '8999999001119',
    name: 'Sabun Mandi Cair 250ml',
    categoryName: 'Kebutuhan Rumah',
    unit: 'botol',
    costPrice: 13500,
    sellPrice: 17500,
    stock: 14,
    minStock: 4
  },
  {
    sku: 'RMH-002',
    barcode: '8999999002222',
    name: 'Detergen Bubuk 800g',
    categoryName: 'Kebutuhan Rumah',
    unit: 'pcs',
    costPrice: 16000,
    sellPrice: 20500,
    stock: 10,
    minStock: 4
  },
  {
    sku: 'RMH-003',
    barcode: '8994096211110',
    name: 'Pasta Gigi Herbal 120g',
    categoryName: 'Kebutuhan Rumah',
    unit: 'pcs',
    costPrice: 8500,
    sellPrice: 12000,
    stock: 16,
    minStock: 5
  },
  {
    sku: 'ATK-001',
    barcode: '8993053110012',
    name: 'Pulpen Gel Hitam 0.5mm',
    categoryName: 'Alat Tulis',
    unit: 'pcs',
    costPrice: 2200,
    sellPrice: 4000,
    stock: 30,
    minStock: 10
  }
]

export function seedSampleProducts(): SeedProductsResult {
  const admin = requireAdmin()
  const db = getDatabase()

  const runSeed = db.transaction((): SeedProductsResult => {
    let insertedCount = 0
    let skippedCount = 0

    const findCategory = db.prepare('SELECT id FROM categories WHERE LOWER(name) = LOWER(?)')
    const insertCategory = db.prepare('INSERT INTO categories (name) VALUES (?)')
    const findProductDup = db.prepare(
      'SELECT id FROM products WHERE LOWER(sku) = LOWER(?) OR LOWER(barcode) = LOWER(?)'
    )
    const insertProduct = db.prepare(
      `INSERT INTO products (
         sku, barcode, name, category_id, unit, cost_price, sell_price, stock, min_stock, is_active
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    )
    const insertMovement = db.prepare(
      `INSERT INTO stock_movements (product_id, user_id, type, qty_change, note)
       VALUES (?, ?, 'IN', ?, ?)`
    )

    for (const item of SAMPLE_PRODUCTS) {
      const existing = findProductDup.get(item.sku, item.barcode) as { id: number } | undefined
      if (existing) {
        skippedCount += 1
        continue
      }

      let catRow = findCategory.get(item.categoryName) as { id: number } | undefined
      if (!catRow) {
        const catRes = insertCategory.run(item.categoryName)
        catRow = { id: Number(catRes.lastInsertRowid) }
      }

      const prodRes = insertProduct.run(
        item.sku,
        item.barcode,
        item.name,
        catRow.id,
        item.unit,
        item.costPrice,
        item.sellPrice,
        item.stock,
        item.minStock
      )

      if (item.stock > 0) {
        insertMovement.run(
          Number(prodRes.lastInsertRowid),
          admin.id,
          item.stock,
          'Muat 15 produk contoh'
        )
      }

      insertedCount += 1
    }

    return { insertedCount, skippedCount }
  })

  return runSeed()
}
