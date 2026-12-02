import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  Clock,
  DatabaseBackup,
  Package,
  Receipt,
  ShoppingCart,
  TrendingUp,
  X
} from 'lucide-react'
import type {
  ActiveShiftSummary,
  BackupStatus,
  DashboardData,
  SafeUser,
  StoreSettings
} from '../../../../shared/types'
import { formatRupiah } from '../../utils/format'
import { getErrorMessage } from '../../utils/ipcError'

interface DashboardPageProps {
  currentUser: SafeUser
  storeSettings: StoreSettings | null
  activeShift: ActiveShiftSummary | null
  onGoToPos: () => void
  onGoToProducts: () => void
  onGoToShifts: () => void
  onGoToBackup: () => void
}

export function DashboardPage({
  currentUser,
  storeSettings,
  activeShift,
  onGoToPos,
  onGoToProducts,
  onGoToShifts,
  onGoToBackup
}: DashboardPageProps): React.JSX.Element {
  const [data, setData] = useState<DashboardData | null>(null)
  const [backupStatus, setBackupStatus] = useState<BackupStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [backupFeedback, setBackupFeedback] = useState<string | null>(null)
  const [backingUp, setBackingUp] = useState(false)

  useEffect(() => {
    let active = true

    Promise.all([window.api.reports.getDashboard(), window.api.backup.getStatus()])
      .then(([dashRes, bkpRes]) => {
        if (!active) return
        setData(dashRes)
        setBackupStatus(bkpRes)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(getErrorMessage(err, 'Gagal memuat ringkasan dasbor.'))
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const handleQuickKasirBackup = async (): Promise<void> => {
    setError(null)
    setBackupFeedback(null)
    setBackingUp(true)
    try {
      const res = await window.api.backup.manual()
      if (res.saved && res.filePath) {
        setBackupFeedback(`Backup database tersimpan di: ${res.filePath}`)
        const updatedStatus = await window.api.backup.getStatus()
        setBackupStatus(updatedStatus)
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal mencadangkan database.'))
    } finally {
      setBackingUp(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          {storeSettings?.logoData && (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200/80 bg-white p-1 shadow-sm dark:border-slate-700/80">
              <img
                src={storeSettings.logoData}
                alt="Logo Perusahaan"
                className="h-full w-full object-contain"
                draggable={false}
              />
            </div>
          )}
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Dasbor Utama</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {storeSettings?.storeName || 'JongkoPOS'} &bull; Ringkasan operasional hari ini
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {currentUser.role !== 'admin' && (
            <button
              type="button"
              disabled={backingUp}
              onClick={() => void handleQuickKasirBackup()}
              className="aurora-card inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-800 disabled:opacity-60"
            >
              <DatabaseBackup className="h-4 w-4 text-teal-600 dark:text-cyan-400" />
              {backingUp ? 'Mencadangkan...' : 'Cadangkan Data'}
            </button>
          )}

          <button
            type="button"
            onClick={onGoToPos}
            className="aurora-btn inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold"
          >
            <ShoppingCart className="h-4.5 w-4.5" />
            Mulai Transaksi (Kasir)
          </button>
        </div>
      </div>

      {backupFeedback && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className="break-all">{backupFeedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setBackupFeedback(null)}
            className="cursor-pointer text-emerald-700 hover:text-emerald-900 dark:text-emerald-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {currentUser.role === 'admin' && backupStatus?.needsBackupReminder && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/80 bg-amber-50/90 px-5 py-3.5 text-amber-900 backdrop-blur-sm dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center gap-3">
            <DatabaseBackup className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="text-sm">
              <p className="font-bold">Pengingat Cadangan Data</p>
              <p className="text-xs text-amber-800 dark:text-amber-300/90">
                {backupStatus.lastManualBackupAt
                  ? 'Sudah lebih dari 7 hari sejak backup manual terakhir. Cadangkan data ke flashdisk atau drive lain untuk berjaga-jaga.'
                  : 'Anda belum pernah melakukan backup manual. Segera simpan cadangan data ke flashdisk atau drive lain.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onGoToBackup}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
          >
            Buka Backup &amp; Restore
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
          {error}
        </div>
      )}

      {loading || !data ? (
        <div className="aurora-card rounded-2xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Memuat data dasbor...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="aurora-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                  Omzet Hari Ini
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100/80 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300">
                  <Banknote className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-extrabold text-slate-900 dark:text-white">
                {formatRupiah(data.todayRevenue)}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Transaksi selesai hari ini
              </p>
            </div>

            <div className="aurora-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                  Jumlah Transaksi
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-100/80 text-cyan-700 dark:bg-cyan-500/20 dark:text-cyan-300">
                  <Receipt className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-extrabold text-slate-900 dark:text-white">
                {data.todayTransactions}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Nota berhasil dicatat
              </p>
            </div>

            {currentUser.role === 'admin' ? (
              <div className="aurora-card rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                    Estimasi Laba Kotor
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-100/80 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">
                    <TrendingUp className="h-5 w-5" />
                  </div>
                </div>
                <p className="mt-3 text-2xl font-extrabold text-teal-700 dark:text-emerald-400">
                  {formatRupiah(data.todayGrossProfit ?? 0)}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Omzet dikurangi HPP hari ini
                </p>
              </div>
            ) : (
              <button
                type="button"
                onClick={onGoToShifts}
                className="aurora-card cursor-pointer rounded-2xl p-5 text-left transition hover:border-teal-400 dark:hover:border-cyan-500/60"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                    Status Shift Aktif
                  </span>
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                      activeShift
                        ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    <Clock className="h-5 w-5" />
                  </div>
                </div>
                <p className="mt-3 text-lg font-extrabold text-slate-900 dark:text-white">
                  {activeShift
                    ? activeShift.isOwnedByCurrentUser
                      ? 'Shift Anda Aktif'
                      : `Aktif (${activeShift.userFullName})`
                    : 'Belum Buka Shift'}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {activeShift
                    ? `Estimasi kas: ${formatRupiah(activeShift.expectedCash)}`
                    : 'Klik untuk membuka shift kasir'}
                </p>
              </button>
            )}

            <button
              type="button"
              onClick={onGoToProducts}
              className={`cursor-pointer rounded-2xl border p-5 text-left shadow-sm backdrop-blur-md transition ${
                data.lowStockCount > 0
                  ? 'border-red-200/90 bg-red-50/75 hover:border-red-300 dark:border-red-500/30 dark:bg-red-950/35 dark:hover:border-red-500/50'
                  : 'aurora-card hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                  Produk Stok Menipis
                </span>
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                    data.lowStockCount > 0
                      ? 'bg-red-100 text-red-600 dark:bg-red-500/20 dark:text-red-300'
                      : 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300'
                  }`}
                >
                  <AlertTriangle className="h-5 w-5" />
                </div>
              </div>
              <p
                className={`mt-3 text-2xl font-extrabold ${
                  data.lowStockCount > 0
                    ? 'text-red-700 dark:text-red-400'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {data.lowStockCount}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {data.lowStockCount > 0 ? 'Perlu segera restok' : 'Semua stok aman'}
              </p>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="aurora-card rounded-2xl p-6">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-teal-600 dark:text-cyan-400" />
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    5 Produk Terlaris (7 Hari Terakhir)
                  </h2>
                </div>
              </div>

              {data.topProducts7Days.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  Belum ada penjualan dalam 7 hari terakhir.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.topProducts7Days.map((item, idx) => (
                    <div
                      key={item.productId}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                            idx === 0
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {item.productName}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Terjual {item.totalQty} {item.unit}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-sm font-bold text-teal-700 dark:text-emerald-400">
                        {formatRupiah(item.totalRevenue)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="aurora-card rounded-2xl p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Package className="h-5 w-5 text-red-600 dark:text-red-400" />
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Peringatan Stok Menipis
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={onGoToProducts}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 dark:text-cyan-400 dark:hover:text-cyan-300"
                >
                  Ke Halaman Produk
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {data.lowStockProducts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  Seluruh produk memiliki stok di atas batas minimum.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.lowStockProducts.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {item.name}
                        </p>
                        <p className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                          {item.sku} &bull; Batas min: {item.minStock} {item.unit}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          item.stock === 0
                            ? 'bg-red-600 text-white'
                            : 'border border-red-200 bg-red-50 text-red-700 dark:border-red-500/40 dark:bg-red-950/60 dark:text-red-300'
                        }`}
                      >
                        {item.stock === 0 ? 'Habis (0)' : `Sisa ${item.stock} ${item.unit}`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  )
}
