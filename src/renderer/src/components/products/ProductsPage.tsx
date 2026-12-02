import { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  Archive,
  Boxes,
  CheckCircle2,
  DatabaseZap,
  History,
  Pencil,
  Plus,
  Search,
  Tags,
  X
} from 'lucide-react'
import type { Category, Product, SafeUser } from '../../../../shared/types'
import { formatRupiah } from '../../utils/format'
import { getErrorMessage } from '../../utils/ipcError'
import { CategoryManagerModal } from './CategoryManagerModal'
import { ProductFormModal } from './ProductFormModal'
import { StockAdjustmentModal } from './StockAdjustmentModal'

interface ProductsPageProps {
  currentUser: SafeUser
}

export function ProductsPage({ currentUser }: ProductsPageProps): React.JSX.Element {
  const isAdmin = currentUser.role === 'admin'

  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('')
  const [lowStockOnly, setLowStockOnly] = useState(false)

  const [showProductModal, setShowProductModal] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [showCategoryModal, setShowCategoryModal] = useState(false)
  const [stockTarget, setStockTarget] = useState<{
    product: Product
    tab: 'adjust' | 'history'
  } | null>(null)
  const [archiveTarget, setArchiveTarget] = useState<Product | null>(null)
  const [archiving, setArchiving] = useState(false)
  const [seeding, setSeeding] = useState(false)

  const reloadCategories = useCallback(async (): Promise<void> => {
    const cats = await window.api.categories.list()
    setCategories(cats)
  }, [])

  const reloadProducts = useCallback(async (): Promise<void> => {
    const list = await window.api.products.list({
      search,
      categoryId: selectedCategoryId ? Number(selectedCategoryId) : null,
      lowStockOnly
    })
    setProducts(list)
  }, [search, selectedCategoryId, lowStockOnly])

  useEffect(() => {
    let active = true

    Promise.all([
      window.api.categories.list(),
      window.api.products.list({
        search,
        categoryId: selectedCategoryId ? Number(selectedCategoryId) : null,
        lowStockOnly
      })
    ])
      .then(([cats, prods]) => {
        if (!active) return
        setCategories(cats)
        setProducts(prods)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(getErrorMessage(err, 'Gagal memuat data produk.'))
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [search, selectedCategoryId, lowStockOnly])

  const handleSeedSample = async (): Promise<void> => {
    setError(null)
    setFeedback(null)
    setSeeding(true)
    try {
      const result = await window.api.products.seedSample()
      await Promise.all([reloadCategories(), reloadProducts()])
      if (result.insertedCount > 0) {
        setFeedback(`${result.insertedCount} produk contoh berhasil dimuat.`)
      } else {
        setFeedback('Semua produk contoh sudah tersedia di daftar.')
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal memuat produk contoh.'))
    } finally {
      setSeeding(false)
    }
  }

  const handleArchiveConfirm = async (): Promise<void> => {
    if (!archiveTarget) return
    setError(null)
    setFeedback(null)
    setArchiving(true)
    try {
      await window.api.products.archive(archiveTarget.id)
      setFeedback(`Produk "${archiveTarget.name}" berhasil diarsipkan.`)
      setArchiveTarget(null)
      await Promise.all([reloadCategories(), reloadProducts()])
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal mengarsipkan produk.'))
    } finally {
      setArchiving(false)
    }
  }

  const lowStockCount = products.filter((p) => p.stock <= p.minStock).length

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Produk &amp; Inventaris
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {products.length} produk ditampilkan
            {lowStockCount > 0 && (
              <span className="ml-2 inline-flex items-center gap-1 font-semibold text-red-600 dark:text-red-400">
                &bull; {lowStockCount} stok menipis/habis
              </span>
            )}
          </p>
        </div>

        {isAdmin ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSeedSample()}
              disabled={seeding}
              className="aurora-card inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-800 disabled:opacity-60"
            >
              <DatabaseZap className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              {seeding ? 'Memuat...' : 'Muat 15 Produk Contoh'}
            </button>

            <button
              type="button"
              onClick={() => setShowCategoryModal(true)}
              className="aurora-card inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Tags className="h-4 w-4 text-slate-600 dark:text-slate-300" />
              Kategori
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingProduct(null)
                setShowProductModal(true)
              }}
              className="aurora-btn inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
            >
              <Plus className="h-4 w-4" />
              Tambah Produk
            </button>
          </div>
        ) : (
          <span className="aurora-card rounded-xl px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300">
            Mode Hanya Baca (Kasir)
          </span>
        )}
      </div>

      {feedback && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{feedback}</span>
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

      <div className="aurora-card flex flex-wrap items-center gap-3 rounded-2xl p-4">
        <div className="relative min-w-64 flex-1">
          <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama produk, SKU, atau barcode..."
            className="aurora-input w-full rounded-xl py-2 pr-9 pl-10 text-sm"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute inset-y-0 right-0 flex cursor-pointer items-center px-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <select
          value={selectedCategoryId}
          onChange={(e) => setSelectedCategoryId(e.target.value)}
          className="aurora-input rounded-xl px-3.5 py-2 text-sm"
        >
          <option value="">Semua Kategori</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setLowStockOnly((prev) => !prev)}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
            lowStockOnly
              ? 'border-red-500 bg-red-50 text-red-700 dark:border-red-500/60 dark:bg-red-950/60 dark:text-red-300'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          <AlertTriangle
            className={`h-4 w-4 ${lowStockOnly ? 'text-red-600 dark:text-red-400' : 'text-amber-500'}`}
          />
          Stok Menipis
        </button>
      </div>

      <section className="aurora-card overflow-hidden rounded-2xl">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Memuat daftar produk...
          </div>
        ) : products.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <p className="text-base font-semibold text-slate-800 dark:text-white">
              Belum ada produk ditemukan
            </p>
            <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
              {search || selectedCategoryId || lowStockOnly
                ? 'Coba ubah kata kunci pencarian atau filter kategori.'
                : isAdmin
                  ? 'Tambahkan produk pertama Anda atau muat 15 produk contoh untuk langsung menguji kasir.'
                  : 'Belum ada data produk yang tersedia.'}
            </p>
            {isAdmin && !search && !selectedCategoryId && !lowStockOnly && (
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleSeedSample()}
                  disabled={seeding}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <DatabaseZap className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  Muat 15 Produk Contoh
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingProduct(null)
                    setShowProductModal(true)
                  }}
                  className="aurora-btn inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
                >
                  <Plus className="h-4 w-4" />
                  Tambah Produk
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/80 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:border-slate-700/60 dark:bg-slate-950/50 dark:text-slate-400">
                  <th className="px-4 py-3.5">SKU / Barcode</th>
                  <th className="px-4 py-3.5">Nama Produk</th>
                  <th className="px-4 py-3.5">Kategori</th>
                  <th className="px-4 py-3.5">Satuan</th>
                  {isAdmin && <th className="px-4 py-3.5 text-right">Harga Modal</th>}
                  <th className="px-4 py-3.5 text-right">Harga Jual</th>
                  <th className="px-4 py-3.5">Stok</th>
                  {isAdmin && <th className="px-4 py-3.5 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {products.map((product) => {
                  const isOutOfStock = product.stock === 0
                  const isLowStock = product.stock <= product.minStock
                  return (
                    <tr
                      key={product.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                    >
                      <td className="px-4 py-3 align-top">
                        <p className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                          {product.sku}
                        </p>
                        {product.barcode && (
                          <p className="mt-0.5 font-mono text-[11px] text-slate-400 dark:text-slate-500">
                            {product.barcode}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                        {product.name}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {product.categoryName ? (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            {product.categoryName}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {product.unit}
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right font-medium whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {product.costPrice !== null ? formatRupiah(product.costPrice) : '-'}
                        </td>
                      )}
                      <td className="px-4 py-3 text-right font-semibold whitespace-nowrap text-slate-900 dark:text-white">
                        {formatRupiah(product.sellPrice)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {isOutOfStock ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-bold text-white">
                            Habis (0)
                          </span>
                        ) : isLowStock ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-bold text-red-700 dark:border-red-500/40 dark:bg-red-950/60 dark:text-red-300">
                            Menipis: {product.stock}
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                            {product.stock}
                          </span>
                        )}
                        <span className="ml-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                          min {product.minStock}
                        </span>
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setStockTarget({ product, tab: 'adjust' })}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
                              title="Penyesuaian Stok"
                            >
                              <Boxes className="h-3.5 w-3.5" />
                              Stok
                            </button>
                            <button
                              type="button"
                              onClick={() => setStockTarget({ product, tab: 'history' })}
                              className="cursor-pointer rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                              title="Riwayat Mutasi Stok"
                            >
                              <History className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProduct(product)
                                setShowProductModal(true)
                              }}
                              className="cursor-pointer rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                              title="Edit Produk"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setArchiveTarget(product)}
                              className="cursor-pointer rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-red-500/50 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                              title="Arsipkan Produk"
                            >
                              <Archive className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showProductModal && isAdmin && (
        <ProductFormModal
          product={editingProduct}
          categories={categories}
          onClose={() => setShowProductModal(false)}
          onCategoryCreated={(cat) => {
            setCategories((prev) =>
              [...prev, cat].sort((a, b) => a.name.localeCompare(b.name, 'id'))
            )
          }}
          onSaved={(saved, isEdit) => {
            setShowProductModal(false)
            setFeedback(
              isEdit
                ? `Produk "${saved.name}" berhasil diperbarui.`
                : `Produk "${saved.name}" berhasil ditambahkan.`
            )
            void Promise.all([reloadCategories(), reloadProducts()])
          }}
        />
      )}

      {showCategoryModal && isAdmin && (
        <CategoryManagerModal
          categories={categories}
          onClose={() => setShowCategoryModal(false)}
          onChanged={() => {
            void Promise.all([reloadCategories(), reloadProducts()])
          }}
        />
      )}

      {stockTarget && isAdmin && (
        <StockAdjustmentModal
          product={stockTarget.product}
          initialTab={stockTarget.tab}
          onClose={() => setStockTarget(null)}
          onAdjusted={(updated) => {
            setStockTarget(null)
            setFeedback(
              `Stok "${updated.name}" diperbarui menjadi ${updated.stock} ${updated.unit}.`
            )
            void reloadProducts()
          }}
        />
      )}

      {archiveTarget && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="aurora-modal w-full max-w-md rounded-2xl p-6">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Arsipkan Produk?</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Produk <strong>{archiveTarget.name}</strong> akan disembunyikan dari daftar aktif dan
              layar kasir, namun tetap tersimpan aman untuk menjaga riwayat transaksi.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setArchiveTarget(null)}
                className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={archiving}
                onClick={() => void handleArchiveConfirm()}
                className="cursor-pointer rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {archiving ? 'Mengarsipkan...' : 'Ya, Arsipkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
