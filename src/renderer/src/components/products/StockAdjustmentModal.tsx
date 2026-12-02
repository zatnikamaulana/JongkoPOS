import { useEffect, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Boxes, History, X } from 'lucide-react'
import type { Product, StockAdjustmentMode, StockMovement } from '../../../../shared/types'
import { formatDateTime } from '../../utils/format'
import { getErrorMessage } from '../../utils/ipcError'

interface StockAdjustmentModalProps {
  product: Product
  initialTab?: 'adjust' | 'history'
  onClose: () => void
  onAdjusted: (updated: Product) => void
}

const NOTE_PRESETS: Record<StockAdjustmentMode, string[]> = {
  IN: ['Restok supplier', 'Pembelian barang dagang', 'Retur barang layak jual'],
  ADJUST_SUB: ['Barang rusak / kadaluarsa', 'Barang hilang', 'Pemakaian internal toko'],
  ADJUST_OPNAME: ['Hasil stok opname rutin', 'Koreksi selisih stok fisik']
}

export function StockAdjustmentModal({
  product,
  initialTab = 'adjust',
  onClose,
  onAdjusted
}: StockAdjustmentModalProps): React.JSX.Element {
  const [activeTab, setActiveTab] = useState<'adjust' | 'history'>(initialTab)
  const [mode, setMode] = useState<StockAdjustmentMode>('IN')
  const [quantity, setQuantity] = useState('1')
  const [note, setNote] = useState('Restok supplier')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [movements, setMovements] = useState<StockMovement[]>([])
  const [loadingHistory, setLoadingHistory] = useState(initialTab === 'history')

  useEffect(() => {
    if (activeTab !== 'history') return
    let active = true

    window.api.products
      .listStockMovements(product.id)
      .then((rows) => {
        if (!active) return
        setMovements(rows)
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(getErrorMessage(err, 'Gagal memuat riwayat mutasi stok.'))
      })
      .finally(() => {
        if (!active) return
        setLoadingHistory(false)
      })

    return () => {
      active = false
    }
  }, [activeTab, product.id])

  const handleModeChange = (nextMode: StockAdjustmentMode): void => {
    setMode(nextMode)
    setError(null)
    if (nextMode === 'ADJUST_OPNAME') {
      setQuantity(String(product.stock))
      setNote(NOTE_PRESETS.ADJUST_OPNAME[0])
    } else if (nextMode === 'IN') {
      setQuantity('1')
      setNote(NOTE_PRESETS.IN[0])
    } else {
      setQuantity('1')
      setNote(NOTE_PRESETS.ADJUST_SUB[0])
    }
  }

  const parsedQty = Number(quantity)
  const previewStock =
    !Number.isInteger(parsedQty) || parsedQty < 0
      ? product.stock
      : mode === 'IN'
        ? product.stock + parsedQty
        : mode === 'ADJUST_SUB'
          ? product.stock - parsedQty
          : parsedQty

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()
    setError(null)

    if (!Number.isInteger(parsedQty)) {
      setError('Jumlah stok harus berupa bilangan bulat.')
      return
    }
    if (!note.trim()) {
      setError('Catatan alasan penyesuaian stok wajib diisi.')
      return
    }

    setSubmitting(true)
    try {
      const updated = await window.api.products.adjustStock({
        productId: product.id,
        mode,
        quantity: parsedQty,
        note
      })
      onAdjusted(updated)
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal memperbarui stok produk.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="aurora-modal max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-slate-700/70">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Boxes className="h-5 w-5 text-teal-600 dark:text-cyan-400" />
              <h3 className="truncate text-lg font-bold text-slate-900 dark:text-white">
                {product.name}
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              SKU: <span className="font-mono">{product.sku}</span> &bull; Stok saat ini:{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {product.stock} {product.unit}
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex border-b border-slate-200/80 px-6 dark:border-slate-700/70">
          <button
            type="button"
            onClick={() => {
              setError(null)
              setActiveTab('adjust')
            }}
            className={`cursor-pointer border-b-2 px-4 py-3 text-sm font-semibold transition ${
              activeTab === 'adjust'
                ? 'border-teal-600 text-teal-700 dark:border-cyan-400 dark:text-cyan-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Penyesuaian Stok
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null)
              setLoadingHistory(true)
              setActiveTab('history')
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 border-b-2 px-4 py-3 text-sm font-semibold transition ${
              activeTab === 'history'
                ? 'border-teal-600 text-teal-700 dark:border-cyan-400 dark:text-cyan-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <History className="h-4 w-4" />
            Riwayat Mutasi Stok
          </button>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
              {error}
            </div>
          )}

          {activeTab === 'adjust' ? (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Jenis Penyesuaian
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => handleModeChange('IN')}
                    className={`cursor-pointer rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                      mode === 'IN'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-400 dark:bg-emerald-500/15 dark:text-emerald-200'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    Stok Masuk (IN)
                    <span className="mt-0.5 block font-normal text-slate-500 dark:text-slate-400">
                      Tambah dari supplier
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeChange('ADJUST_SUB')}
                    className={`cursor-pointer rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                      mode === 'ADJUST_SUB'
                        ? 'border-amber-600 bg-amber-50 text-amber-800 dark:border-amber-400 dark:bg-amber-500/15 dark:text-amber-200'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    Kurangi Stok (ADJUST)
                    <span className="mt-0.5 block font-normal text-slate-500 dark:text-slate-400">
                      Rusak / hilang / selisih
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeChange('ADJUST_OPNAME')}
                    className={`cursor-pointer rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                      mode === 'ADJUST_OPNAME'
                        ? 'border-cyan-600 bg-cyan-50 text-cyan-800 dark:border-cyan-400 dark:bg-cyan-500/15 dark:text-cyan-200'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    Stok Opname (ADJUST)
                    <span className="mt-0.5 block font-normal text-slate-500 dark:text-slate-400">
                      Atur jumlah stok fisik
                    </span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                    {mode === 'ADJUST_OPNAME'
                      ? `Stok Fisik Aktual (${product.unit})`
                      : `Jumlah (${product.unit})`}
                  </label>
                  <input
                    type="number"
                    min={mode === 'ADJUST_OPNAME' ? 0 : 1}
                    step={1}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="aurora-input w-full rounded-xl px-3.5 py-2.5 text-sm font-semibold"
                    autoFocus
                    required
                  />
                </div>

                <div className="flex flex-col justify-center rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 dark:border-slate-700/60 dark:bg-slate-800/60">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Perkiraan Stok Setelah Simpan
                  </span>
                  <span
                    className={`mt-0.5 text-lg font-bold ${
                      previewStock < 0
                        ? 'text-red-600 dark:text-red-400'
                        : previewStock <= product.minStock
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-teal-700 dark:text-emerald-400'
                    }`}
                  >
                    {previewStock} {product.unit}
                  </span>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Catatan Alasan <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: Restok supplier PT Sumber Makmur"
                  className="aurora-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  required
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {NOTE_PRESETS[mode].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setNote(preset)}
                      className="cursor-pointer rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      {preset}
                    </button>
                  ))}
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
                  {submitting ? 'Menyimpan...' : 'Simpan Penyesuaian'}
                </button>
              </div>
            </form>
          ) : loadingHistory ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Memuat riwayat mutasi stok...
            </div>
          ) : movements.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Belum ada riwayat mutasi stok untuk produk ini.
            </div>
          ) : (
            <div className="max-h-96 overflow-y-auto rounded-xl border border-slate-200/80 dark:border-slate-700/70">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-500 uppercase dark:bg-slate-900 dark:text-slate-400">
                  <tr className="border-b border-slate-200 dark:border-slate-700">
                    <th className="px-4 py-2.5 font-semibold">Waktu</th>
                    <th className="px-4 py-2.5 font-semibold">Tipe</th>
                    <th className="px-4 py-2.5 font-semibold">Perubahan</th>
                    <th className="px-4 py-2.5 font-semibold">Catatan</th>
                    <th className="px-4 py-2.5 font-semibold">Petugas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {movements.map((item) => {
                    const isPositive = item.qtyChange > 0
                    return (
                      <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="px-4 py-2.5 whitespace-nowrap text-slate-600 dark:text-slate-400">
                          {formatDateTime(item.createdAt)}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            {item.type}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 font-bold whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 ${
                              isPositive
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-red-700 dark:text-red-400'
                            }`}
                          >
                            {isPositive ? (
                              <ArrowDownLeft className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            )}
                            {isPositive ? `+${item.qtyChange}` : item.qtyChange} {product.unit}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-slate-800 dark:text-slate-200">
                          {item.note || '-'}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">
                          {item.userName || 'Sistem'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
