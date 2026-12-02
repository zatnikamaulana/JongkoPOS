import { useEffect, useState } from 'react'
import {
  BarChart3,
  CheckCircle2,
  CreditCard,
  FileDown,
  FileSpreadsheet,
  TrendingUp,
  X
} from 'lucide-react'
import type { SalesReport } from '../../../../shared/types'
import { formatRupiah } from '../../utils/format'
import { getErrorMessage } from '../../utils/ipcError'

type PresetKey = 'today' | '7days' | 'month' | 'custom'

function toYmd(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function getPresetRange(preset: Exclude<PresetKey, 'custom'>): { start: string; end: string } {
  const now = new Date()
  const end = toYmd(now)
  if (preset === 'today') {
    return { start: end, end }
  }
  if (preset === '7days') {
    const startObj = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6)
    return { start: toYmd(startObj), end }
  }
  const monthStartObj = new Date(now.getFullYear(), now.getMonth(), 1)
  return { start: toYmd(monthStartObj), end }
}

export function ReportsPage(): React.JSX.Element {
  const initialRange = getPresetRange('7days')
  const [preset, setPreset] = useState<PresetKey>('7days')
  const [startDate, setStartDate] = useState(initialRange.start)
  const [endDate, setEndDate] = useState(initialRange.end)

  const [report, setReport] = useState<SalesReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [exportMessage, setExportMessage] = useState<string | null>(null)
  const [exportingCsv, setExportingCsv] = useState(false)
  const [exportingPdf, setExportingPdf] = useState(false)

  useEffect(() => {
    let active = true

    window.api.reports
      .getSales({ startDate, endDate })
      .then((res) => {
        if (!active) return
        setReport(res)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(getErrorMessage(err, 'Gagal memuat laporan penjualan.'))
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [startDate, endDate])

  const applyPreset = (nextPreset: Exclude<PresetKey, 'custom'>): void => {
    const range = getPresetRange(nextPreset)
    setPreset(nextPreset)
    setStartDate(range.start)
    setEndDate(range.end)
  }

  const handleExportCsv = async (): Promise<void> => {
    setError(null)
    setExportMessage(null)
    setExportingCsv(true)
    try {
      const res = await window.api.reports.exportCsv({ startDate, endDate })
      if (res.saved && res.filePath) {
        setExportMessage(`Laporan CSV berhasil disimpan di: ${res.filePath}`)
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal mengekspor laporan CSV.'))
    } finally {
      setExportingCsv(false)
    }
  }

  const handleExportPdf = async (): Promise<void> => {
    setError(null)
    setExportMessage(null)
    setExportingPdf(true)
    try {
      const res = await window.api.reports.exportPdf({ startDate, endDate })
      if (res.saved && res.filePath) {
        setExportMessage(`Laporan PDF berhasil disimpan di: ${res.filePath}`)
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal mengekspor laporan PDF.'))
    } finally {
      setExportingPdf(false)
    }
  }

  const maxDailyRevenue = report
    ? Math.max(...report.dailyBreakdown.map((d) => d.totalRevenue), 1)
    : 1

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Laporan Penjualan &amp; Laba Rugi
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Analisis omzet, modal (HPP historis), laba kotor, dan ekspor data (khusus transaksi
            selesai).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={exportingCsv || loading}
            onClick={() => void handleExportCsv()}
            className="aurora-card inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-800 disabled:opacity-60"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            {exportingCsv ? 'Mengekspor...' : 'Ekspor CSV'}
          </button>

          <button
            type="button"
            disabled={exportingPdf || loading}
            onClick={() => void handleExportPdf()}
            className="aurora-btn inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-60"
          >
            <FileDown className="h-4 w-4" />
            {exportingPdf ? 'Mengekspor...' : 'Ekspor PDF'}
          </button>
        </div>
      </div>

      {exportMessage && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className="break-all">{exportMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setExportMessage(null)}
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

      <div className="aurora-card flex flex-wrap items-end justify-between gap-4 rounded-2xl p-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => applyPreset('today')}
            className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              preset === 'today'
                ? 'aurora-btn'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            Hari Ini
          </button>
          <button
            type="button"
            onClick={() => applyPreset('7days')}
            className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              preset === '7days'
                ? 'aurora-btn'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            7 Hari Terakhir
          </button>
          <button
            type="button"
            onClick={() => applyPreset('month')}
            className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              preset === 'month'
                ? 'aurora-btn'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            Bulan Ini
          </button>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Dari Tanggal
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setPreset('custom')
                setStartDate(e.target.value)
              }}
              className="aurora-input rounded-xl px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Sampai Tanggal
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setPreset('custom')
                setEndDate(e.target.value)
              }}
              className="aurora-input rounded-xl px-3 py-1.5 text-sm"
            />
          </div>
        </div>
      </div>

      {loading || !report ? (
        <div className="aurora-card rounded-2xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Menghitung laporan penjualan...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="aurora-card rounded-2xl p-4">
              <p className="text-xs font-semibold text-slate-500 uppercase dark:text-slate-400">
                Total Omzet
              </p>
              <p className="mt-2 text-xl font-extrabold text-slate-900 dark:text-white">
                {formatRupiah(report.summary.totalRevenue)}
              </p>
            </div>

            <div className="aurora-card rounded-2xl p-4">
              <p className="text-xs font-semibold text-slate-500 uppercase dark:text-slate-400">
                Total Diskon
              </p>
              <p className="mt-2 text-xl font-extrabold text-amber-700 dark:text-amber-400">
                {formatRupiah(report.summary.totalDiscount)}
              </p>
            </div>

            <div className="aurora-card rounded-2xl p-4">
              <p className="text-xs font-semibold text-slate-500 uppercase dark:text-slate-400">
                Total Modal (HPP)
              </p>
              <p className="mt-2 text-xl font-extrabold text-slate-700 dark:text-slate-200">
                {formatRupiah(report.summary.totalCogs)}
              </p>
            </div>

            <div className="rounded-2xl border border-teal-200 bg-gradient-to-br from-emerald-50/90 to-cyan-50/90 p-4 shadow-sm dark:border-teal-500/30 dark:from-emerald-950/50 dark:to-cyan-950/50">
              <div className="flex items-center justify-between gap-1">
                <p className="text-xs font-semibold text-teal-800 uppercase dark:text-cyan-200">
                  Laba Kotor
                </p>
                <span className="rounded-full bg-teal-200/70 px-2 py-0.5 text-[11px] font-bold text-teal-900 dark:bg-cyan-500/25 dark:text-cyan-200">
                  {report.summary.marginPercent.toFixed(1)}%
                </span>
              </div>
              <p className="mt-2 text-xl font-extrabold text-teal-900 dark:text-emerald-400">
                {formatRupiah(report.summary.grossProfit)}
              </p>
            </div>

            <div className="aurora-card rounded-2xl p-4">
              <p className="text-xs font-semibold text-slate-500 uppercase dark:text-slate-400">
                Jumlah Transaksi
              </p>
              <p className="mt-2 text-xl font-extrabold text-sky-700 dark:text-cyan-400">
                {report.summary.transactionCount} nota
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="aurora-card rounded-2xl p-6 lg:col-span-7">
              <div className="mb-4 flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-teal-600 dark:text-cyan-400" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Tren Omzet Harian
                </h2>
              </div>

              {report.dailyBreakdown.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                  Tidak ada data penjualan pada rentang tanggal ini.
                </div>
              ) : (
                <div className="space-y-3">
                  {report.dailyBreakdown.map((day) => {
                    const widthPct = Math.max(
                      4,
                      Math.round((day.totalRevenue / maxDailyRevenue) * 100)
                    )
                    return (
                      <div key={day.date} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                            {day.date}
                          </span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {formatRupiah(day.totalRevenue)}{' '}
                            <span className="font-normal text-slate-500 dark:text-slate-400">
                              ({day.transactionCount} nota)
                            </span>
                          </span>
                        </div>
                        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 transition-all"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>

            <section className="aurora-card rounded-2xl p-6 lg:col-span-5">
              <div className="mb-4 flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-sky-600 dark:text-cyan-400" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Ringkasan Metode Pembayaran
                </h2>
              </div>

              {report.byPaymentMethod.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                  Belum ada pembayaran tercatat.
                </div>
              ) : (
                <div className="space-y-3">
                  {report.byPaymentMethod.map((pm) => (
                    <div
                      key={pm.paymentMethod}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-700/60 dark:bg-slate-800/60"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {pm.paymentMethod}
                        </span>
                        <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {formatRupiah(pm.totalAmount)}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>{pm.transactionCount} transaksi</span>
                        <span>{pm.percentage.toFixed(1)}% dari total omzet</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <section className="aurora-card overflow-hidden rounded-2xl">
            <div className="border-b border-slate-200/80 px-6 py-4 dark:border-slate-700/60">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Rekap Penjualan Harian
              </h2>
            </div>

            {report.dailyBreakdown.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                Belum ada transaksi pada rentang tanggal yang dipilih.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-slate-50/80 text-xs font-semibold text-slate-500 uppercase dark:border-slate-700/60 dark:bg-slate-950/50 dark:text-slate-400">
                      <th className="px-4 py-3">Tanggal</th>
                      <th className="px-4 py-3 text-right">Transaksi</th>
                      <th className="px-4 py-3 text-right">Total Omzet</th>
                      <th className="px-4 py-3 text-right">Diskon</th>
                      <th className="px-4 py-3 text-right">Modal (HPP)</th>
                      <th className="px-4 py-3 text-right">Laba Kotor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {report.dailyBreakdown.map((row) => (
                      <tr
                        key={row.date}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                      >
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                          {row.date}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-700 dark:text-slate-300">
                          {row.transactionCount}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-900 dark:text-white">
                          {formatRupiah(row.totalRevenue)}
                        </td>
                        <td className="px-4 py-3 text-right text-amber-700 dark:text-amber-400">
                          {formatRupiah(row.totalDiscount)}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-600 dark:text-slate-300">
                          {formatRupiah(row.totalCogs)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-teal-700 dark:text-emerald-400">
                          {formatRupiah(row.grossProfit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="aurora-card overflow-hidden rounded-2xl">
            <div className="flex items-center gap-2 border-b border-slate-200/80 px-6 py-4 dark:border-slate-700/60">
              <TrendingUp className="h-5 w-5 text-teal-600 dark:text-cyan-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Produk Terlaris Periode Ini
              </h2>
            </div>

            {report.topProducts.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                Belum ada produk terjual pada rentang tanggal yang dipilih.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-slate-50/80 text-xs font-semibold text-slate-500 uppercase dark:border-slate-700/60 dark:bg-slate-950/50 dark:text-slate-400">
                      <th className="px-4 py-3">#</th>
                      <th className="px-4 py-3">Nama Produk</th>
                      <th className="px-4 py-3 text-right">Qty Terjual</th>
                      <th className="px-4 py-3 text-right">Omzet Item</th>
                      <th className="px-4 py-3 text-right">Modal (HPP)</th>
                      <th className="px-4 py-3 text-right">Laba Kotor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {report.topProducts.map((item, idx) => (
                      <tr
                        key={item.productId}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                      >
                        <td className="px-4 py-3 font-semibold text-slate-500 dark:text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                          {item.productName}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-800 dark:text-slate-200">
                          {item.totalQty} {item.unit}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-900 dark:text-white">
                          {formatRupiah(item.totalRevenue)}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-600 dark:text-slate-300">
                          {formatRupiah(item.totalCogs)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-teal-700 dark:text-emerald-400">
                          {formatRupiah(item.grossProfit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
