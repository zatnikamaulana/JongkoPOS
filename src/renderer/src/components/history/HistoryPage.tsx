import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, Eye, History, RotateCcw, Search, X } from 'lucide-react'
import type { SafeUser, TransactionDetail, TransactionSummary } from '../../../../shared/types'
import { formatDateTime, formatRupiah } from '../../utils/format'
import { getErrorMessage } from '../../utils/ipcError'
import { TransactionDetailModal } from './TransactionDetailModal'

interface HistoryPageProps {
  currentUser: SafeUser
  onShiftChanged: () => Promise<void>
}

export function HistoryPage({ currentUser, onShiftChanged }: HistoryPageProps): React.JSX.Element {
  const [transactions, setTransactions] = useState<TransactionSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'COMPLETED' | 'VOID'>('ALL')

  const [selectedDetail, setSelectedDetail] = useState<TransactionDetail | null>(null)
  const [loadingDetailId, setLoadingDetailId] = useState<number | null>(null)

  const reloadList = useCallback(async (): Promise<void> => {
    const rows = await window.api.transactions.list({
      search,
      startDate,
      endDate,
      status: statusFilter
    })
    setTransactions(rows)
  }, [search, startDate, endDate, statusFilter])

  useEffect(() => {
    let active = true

    window.api.transactions
      .list({
        search,
        startDate,
        endDate,
        status: statusFilter
      })
      .then((rows) => {
        if (!active) return
        setTransactions(rows)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(getErrorMessage(err, 'Gagal memuat riwayat transaksi.'))
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [search, startDate, endDate, statusFilter])

  const handleOpenDetail = async (id: number): Promise<void> => {
    setError(null)
    setLoadingDetailId(id)
    try {
      const detail = await window.api.transactions.getDetail(id)
      setSelectedDetail(detail)
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal membuka detail transaksi.'))
    } finally {
      setLoadingDetailId(null)
    }
  }

  const handleResetFilters = (): void => {
    setSearch('')
    setStartDate('')
    setEndDate('')
    setStatusFilter('ALL')
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Riwayat Transaksi</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {currentUser.role === 'admin'
              ? 'Daftar seluruh nota penjualan dan status pembatalan (Void).'
              : 'Daftar nota transaksi Anda beserta status pembatalan.'}
          </p>
        </div>

        <span className="aurora-card rounded-full px-3.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
          {transactions.length} transaksi ditampilkan
        </span>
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

      <div className="aurora-card flex flex-wrap items-end gap-3 rounded-2xl p-4">
        <div className="min-w-56 flex-1">
          <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
            Cari Nomor Nota
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Contoh: INV-20261203-0001"
              className="aurora-input w-full rounded-xl py-2 pr-3 pl-9 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
            Dari Tanggal
          </label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="aurora-input rounded-xl px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
            Sampai Tanggal
          </label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="aurora-input rounded-xl px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
            Status
          </label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'COMPLETED' | 'VOID')}
            className="aurora-input rounded-xl px-3 py-2 text-sm"
          >
            <option value="ALL">Semua</option>
            <option value="COMPLETED">Selesai</option>
            <option value="VOID">Dibatalkan / VOID</option>
          </select>
        </div>

        {(search || startDate || endDate || statusFilter !== 'ALL') && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </button>
        )}
      </div>

      <section className="aurora-card overflow-hidden rounded-2xl">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Memuat riwayat transaksi...
          </div>
        ) : transactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <History className="mb-3 h-10 w-10 text-slate-300 dark:text-slate-600" />
            <p className="text-base font-semibold text-slate-800 dark:text-white">
              Belum ada transaksi ditemukan
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Coba ubah filter pencarian atau lakukan transaksi di layar Kasir.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/80 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:border-slate-700/60 dark:bg-slate-950/50 dark:text-slate-400">
                  <th className="px-4 py-3.5">Nomor Nota</th>
                  <th className="px-4 py-3.5">Tanggal &amp; Jam</th>
                  <th className="px-4 py-3.5">Kasir</th>
                  <th className="px-4 py-3.5">Metode Bayar</th>
                  <th className="px-4 py-3.5 text-right">Total</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {transactions.map((tx) => (
                  <tr
                    key={tx.id}
                    onClick={() => void handleOpenDetail(tx.id)}
                    className="cursor-pointer hover:bg-slate-50/90 dark:hover:bg-slate-800/50"
                  >
                    <td className="px-4 py-3 font-mono text-xs font-bold text-slate-900 dark:text-white">
                      {tx.invoiceNo}
                      <span className="ml-2 font-sans text-[11px] font-normal text-slate-400 dark:text-slate-500">
                        ({tx.itemCount} item)
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {formatDateTime(tx.createdAt)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200">
                      {tx.cashierName}
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                      {tx.paymentMethod}
                    </td>
                    <td className="px-4 py-3 text-right font-bold whitespace-nowrap text-slate-900 dark:text-white">
                      {formatRupiah(tx.total)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {tx.status === 'COMPLETED' ? (
                        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                          Selesai
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-700 dark:bg-red-500/20 dark:text-red-300">
                          VOID
                        </span>
                      )}
                    </td>
                    <td
                      className="px-4 py-3 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={loadingDetailId === tx.id}
                        onClick={() => void handleOpenDetail(tx.id)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Detail
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedDetail && (
        <TransactionDetailModal
          detail={selectedDetail}
          currentUser={currentUser}
          onClose={() => setSelectedDetail(null)}
          onVoided={(updated) => {
            setSelectedDetail(updated)
            setFeedback(
              `Transaksi ${updated.invoiceNo} berhasil dibatalkan (VOID) dan stok barang dikembalikan.`
            )
            void Promise.all([reloadList(), onShiftChanged()])
          }}
        />
      )}
    </div>
  )
}
