import { useState } from 'react'
import { FolderPlus, Package, Plus, X } from 'lucide-react'
import type { Category, Product } from '../../../../shared/types'
import { formatRupiah } from '../../utils/format'
import { getErrorMessage } from '../../utils/ipcError'

interface ProductFormModalProps {
  product: Product | null
  categories: Category[]
  onClose: () => void
  onCategoryCreated: (category: Category) => void
  onSaved: (product: Product, isEdit: boolean) => void
}

const COMMON_UNITS = ['pcs', 'botol', 'bungkus', 'dus', 'kg', 'gram', 'kaleng', 'pouch', 'karung']

export function ProductFormModal({
  product,
  categories,
  onClose,
  onCategoryCreated,
  onSaved
}: ProductFormModalProps): React.JSX.Element {
  const isEdit = product !== null

  const [sku, setSku] = useState(product?.sku ?? '')
  const [barcode, setBarcode] = useState(product?.barcode ?? '')
  const [name, setName] = useState(product?.name ?? '')
  const [categoryId, setCategoryId] = useState<string>(
    product?.categoryId ? String(product.categoryId) : ''
  )
  const [unit, setUnit] = useState(product?.unit ?? 'pcs')
  const [costPrice, setCostPrice] = useState(
    product?.costPrice !== null && product?.costPrice !== undefined
      ? String(product.costPrice)
      : '0'
  )
  const [sellPrice, setSellPrice] = useState(product ? String(product.sellPrice) : '0')
  const [stock, setStock] = useState(product ? String(product.stock) : '0')
  const [minStock, setMinStock] = useState(product ? String(product.minStock) : '5')

  const [showQuickCategory, setShowQuickCategory] = useState(false)
  const [quickCategoryName, setQuickCategoryName] = useState('')
  const [creatingCategory, setCreatingCategory] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const parsedCost = Number(costPrice) || 0
  const parsedSell = Number(sellPrice) || 0
  const margin = parsedSell - parsedCost

  const handleQuickCreateCategory = async (): Promise<void> => {
    const trimmed = quickCategoryName.trim()
    if (!trimmed) {
      setError('Nama kategori baru tidak boleh kosong.')
      return
    }
    setError(null)
    setCreatingCategory(true)
    try {
      const created = await window.api.categories.create(trimmed)
      onCategoryCreated(created)
      setCategoryId(String(created.id))
      setQuickCategoryName('')
      setShowQuickCategory(false)
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal menambahkan kategori baru.'))
    } finally {
      setCreatingCategory(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()
    setError(null)

    if (!sku.trim()) {
      setError('Kode/SKU produk wajib diisi.')
      return
    }
    if (!name.trim()) {
      setError('Nama produk wajib diisi.')
      return
    }

    const numericCost = Number(costPrice)
    const numericSell = Number(sellPrice)
    const numericStock = Number(stock)
    const numericMinStock = Number(minStock)

    if (Number.isNaN(numericCost) || numericCost < 0) {
      setError('Harga modal (HPP) harus 0 atau lebih.')
      return
    }
    if (Number.isNaN(numericSell) || numericSell < 0) {
      setError('Harga jual harus 0 atau lebih.')
      return
    }
    if (!isEdit && (!Number.isInteger(numericStock) || numericStock < 0)) {
      setError('Stok awal harus berupa bilangan bulat 0 atau lebih.')
      return
    }
    if (!Number.isInteger(numericMinStock) || numericMinStock < 0) {
      setError('Batas stok minimum harus berupa bilangan bulat 0 atau lebih.')
      return
    }

    setSubmitting(true)
    try {
      const parsedCategoryId = categoryId ? Number(categoryId) : null
      if (isEdit && product) {
        const updated = await window.api.products.update({
          id: product.id,
          sku,
          barcode,
          name,
          categoryId: parsedCategoryId,
          unit,
          costPrice: numericCost,
          sellPrice: numericSell,
          minStock: numericMinStock
        })
        onSaved(updated, true)
      } else {
        const created = await window.api.products.create({
          sku,
          barcode,
          name,
          categoryId: parsedCategoryId,
          unit,
          costPrice: numericCost,
          sellPrice: numericSell,
          stock: numericStock,
          minStock: numericMinStock
        })
        onSaved(created, false)
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal menyimpan data produk.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="aurora-modal max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200/80 bg-white/95 px-6 py-4 backdrop-blur-md dark:border-slate-700/70 dark:bg-slate-900/95">
          <div className="flex items-center gap-2.5">
            <Package className="h-5 w-5 text-teal-600 dark:text-cyan-400" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              {isEdit ? 'Edit Produk' : 'Tambah Produk Baru'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5 p-6">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Kode / SKU <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="Contoh: MNM-001"
                className="aurora-input w-full rounded-lg px-3.5 py-2 text-sm"
                autoFocus
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Barcode (Opsional)
              </label>
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="Scan atau ketik barcode"
                className="aurora-input w-full rounded-lg px-3.5 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Nama Produk <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Air Mineral 600ml"
                className="aurora-input w-full rounded-lg px-3.5 py-2 text-sm"
                required
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Kategori
                </label>
                <button
                  type="button"
                  onClick={() => setShowQuickCategory((prev) => !prev)}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-teal-600 hover:text-teal-700 dark:text-cyan-400 dark:hover:text-cyan-300"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  {showQuickCategory ? 'Tutup' : 'Kategori Baru'}
                </button>
              </div>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="aurora-input w-full rounded-lg px-3.5 py-2 text-sm"
              >
                <option value="">-- Tanpa Kategori --</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>

              {showQuickCategory && (
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={quickCategoryName}
                    onChange={(e) => setQuickCategoryName(e.target.value)}
                    placeholder="Nama kategori baru"
                    className="aurora-input flex-1 rounded-lg px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    disabled={creatingCategory}
                    onClick={() => void handleQuickCreateCategory()}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900 disabled:opacity-60 dark:bg-cyan-500 dark:text-slate-950"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Satuan <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                list="product-unit-options"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="pcs / dus / kg"
                className="aurora-input w-full rounded-lg px-3.5 py-2 text-sm"
                required
              />
              <datalist id="product-unit-options">
                {COMMON_UNITS.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Harga Modal / HPP (Rp) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min={0}
                step={1}
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                className="aurora-input w-full rounded-lg px-3.5 py-2 text-sm"
                required
              />
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {formatRupiah(parsedCost)}
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Harga Jual (Rp) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min={0}
                step={1}
                value={sellPrice}
                onChange={(e) => setSellPrice(e.target.value)}
                className="aurora-input w-full rounded-lg px-3.5 py-2 text-sm"
                required
              />
              <p
                className={`mt-1 text-xs ${
                  margin >= 0
                    ? 'text-teal-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {formatRupiah(parsedSell)} (Margin: {formatRupiah(margin)})
              </p>
            </div>

            {!isEdit ? (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Stok Awal <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="aurora-input w-full rounded-lg px-3.5 py-2 text-sm"
                  required
                />
              </div>
            ) : (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Stok Saat Ini
                </label>
                <input
                  type="text"
                  value={`${product?.stock ?? 0} ${product?.unit ?? ''}`}
                  disabled
                  className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-2 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                />
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Gunakan tombol <strong>Stok</strong> di tabel untuk mengubah stok.
                </p>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Batas Stok Minimum <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min={0}
                step={1}
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                className="aurora-input w-full rounded-lg px-3.5 py-2 text-sm"
                required
              />
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Produk ditandai merah jika stok &le; batas ini.
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-200/80 pt-4 dark:border-slate-700/70">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="aurora-btn cursor-pointer rounded-xl px-5 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Simpan Produk'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
