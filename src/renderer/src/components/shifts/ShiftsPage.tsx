import { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Clock,
  CreditCard,
  History,
  Lock,
  PlayCircle,
  Wallet
} from 'lucide-react'
import type { ActiveShiftSummary, SafeUser, ShiftHistoryItem } from '../../../../shared/types'
import { formatDateTime, formatRupiah } from '../../utils/format'
import { getErrorMessage } from '../../utils/ipcError'
import { CloseShiftModal } from './CloseShiftModal'
import { OpenShiftModal } from './OpenShiftModal'

interface ShiftsPageProps {
  currentUser: SafeUser
  onShiftChanged: () => Promise<void>
}

export function ShiftsPage({ currentUser, onShiftChanged }: ShiftsPageProps): React.JSX.Element {
  const [activeShift, setActiveShift] = useState<ActiveShiftSummary | null>(null)
  const [history, setHistory] = useState<ShiftHistoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const [showOpenModal, setShowOpenModal] = useState(false)
  const [showCloseModal, setShowCloseModal] = useState(false)

  const reloadData = useCallback(async (): Promise<void> => {
    const [active, hist] = await Promise.all([
      window.api.shifts.getActive(),
      window.api.shifts.listHistory()
    ])
    setActiveShift(active)
    setHistory(hist)
  }, [])

  useEffect(() => {
    let active = true

    Promise.all([window.api.shifts.getActive(), window.api.shifts.listHistory()])
      .then(([activeRes, histRes]) => {
        if (!active) return
        setActiveShift(activeRes)
        setHistory(histRes)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(getErrorMessage(err, 'Gagal memuat data shift kasir.'))
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const canCloseActiveShift =
    activeShift !== null && (activeShift.isOwnedByCurrentUser || currentUser.role === 'admin')

  const renderDifferenceBadge = (diff: number | null): React.JSX.Element => {
    if (diff === null) {
      return <span className="text-xs text-slate-400">-</span>
    }
    if (diff === 0) {
      return (
        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
          Pas (Rp0)
        </span>
      )
    }
    if (diff > 0) {
      return (
        <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 dark:bg-cyan-500/20 dark:text-cyan-300">
          +{formatRupiah(diff)}
        </span>
      )
    }
    return (
      <span className="inline-flex rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 dark:bg-red-500/20 dark:text-red-300">
        -{formatRupiah(Math.abs(diff))}
      </span>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Shift Kasir</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Kelola buka/tutup laci kas harian dan pantau selisih uang fisik.
          </p>
        </div>

        {!loading && !activeShift && (
          <button
            type="button"
            onClick={() => setShowOpenModal(true)}
            className="aurora-btn inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
          >
            <PlayCircle className="h-4 w-4" />
            Buka Shift Baru
          </button>
        )}
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="aurora-card rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          Memuat status shift...
        </div>
      ) : activeShift ? (
        <section className="space-y-4">
          {!activeShift.isOwnedByCurrentUser && (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50/90 p-4 text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="text-sm">
                <p className="font-bold">
                  Shift masih aktif atas nama {activeShift.userFullName} (@{activeShift.username})
                </p>
                <p className="mt-1 text-amber-800 dark:text-amber-300/90">
                  Demi keamanan kas laci, hanya boleh ada 1 shift aktif pada satu waktu.{' '}
                  {currentUser.role === 'admin'
                    ? 'Sebagai Admin, Anda dapat menutup shift ini jika kasir sebelumnya lupa menutup shift.'
                    : 'Minta kasir tersebut atau Admin untuk menutup shift ini terlebih dahulu sebelum Anda membuka shift baru.'}
                </p>
              </div>
            </div>
          )}

          <div className="aurora-card rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                  <Clock className="h-3.5 w-3.5" />
                  Shift Aktif
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {activeShift.userFullName} (@{activeShift.username})
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Dibuka: {formatDateTime(activeShift.openedAt)}
                    {activeShift.notes ? ` • Catatan: ${activeShift.notes}` : ''}
                  </p>
                </div>
              </div>

              {canCloseActiveShift && (
                <button
                  type="button"
                  onClick={() => setShowCloseModal(true)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400"
                >
                  <Lock className="h-4 w-4" />
                  Tutup Shift
                </button>
              )}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-700/60 dark:bg-slate-800/60">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <Wallet className="h-4 w-4 text-slate-600 dark:text-slate-300" />
                  Kas Awal
                </div>
                <p className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
                  {formatRupiah(activeShift.openingCash)}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-700/60 dark:bg-slate-800/60">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <Banknote className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  Penjualan Tunai
                </div>
                <p className="mt-1.5 text-lg font-bold text-emerald-700 dark:text-emerald-400">
                  {formatRupiah(activeShift.cashSales)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {activeShift.transactionCount} transaksi total
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-700/60 dark:bg-slate-800/60">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <CreditCard className="h-4 w-4 text-sky-600 dark:text-cyan-400" />
                  Penjualan Non-Tunai
                </div>
                <p className="mt-1.5 text-lg font-bold text-sky-700 dark:text-cyan-400">
                  {formatRupiah(activeShift.nonCashSales)}
                </p>
              </div>

              <div className="rounded-xl border border-teal-200 bg-gradient-to-br from-emerald-50/90 to-cyan-50/90 p-4 dark:border-teal-500/30 dark:from-emerald-950/50 dark:to-cyan-950/50">
                <div className="flex items-center gap-2 text-xs font-semibold text-teal-800 dark:text-cyan-200">
                  <Banknote className="h-4 w-4 text-teal-700 dark:text-emerald-400" />
                  Estimasi Kas di Laci
                </div>
                <p className="mt-1.5 text-lg font-bold text-teal-900 dark:text-white">
                  {formatRupiah(activeShift.expectedCash)}
                </p>
                <p className="mt-0.5 text-[11px] text-teal-700 dark:text-cyan-300">
                  Kas Awal + Tunai
                </p>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="aurora-card flex flex-col items-center justify-center rounded-2xl border-dashed p-8 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
            <Clock className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Shift Belum Dibuka</h2>
          <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
            Buka shift terlebih dahulu dengan memasukkan modal kas awal di laci sebelum memulai
            transaksi penjualan.
          </p>
          <button
            type="button"
            onClick={() => setShowOpenModal(true)}
            className="aurora-btn mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
          >
            <PlayCircle className="h-4 w-4" />
            Buka Shift Sekarang
          </button>
        </section>
      )}

      <section className="aurora-card overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-slate-700/60">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-slate-700 dark:text-cyan-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Riwayat Shift {currentUser.role === 'admin' ? '(Semua Kasir)' : '(Shift Saya)'}
            </h2>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {history.length} catatan
          </span>
        </div>

        {history.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Belum ada riwayat shift yang tercatat.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/80 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:border-slate-700/60 dark:bg-slate-950/50 dark:text-slate-400">
                  <th className="px-4 py-3.5">Waktu Buka</th>
                  <th className="px-4 py-3.5">Waktu Tutup</th>
                  <th className="px-4 py-3.5">Kasir</th>
                  <th className="px-4 py-3.5 text-right">Kas Awal</th>
                  <th className="px-4 py-3.5 text-right">Estimasi Kas</th>
                  <th className="px-4 py-3.5 text-right">Kas Fisik</th>
                  <th className="px-4 py-3.5">Selisih</th>
                  <th className="px-4 py-3.5">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {history.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-700 dark:text-slate-300">
                      {formatDateTime(item.openedAt)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {item.closedAt ? (
                        <span className="text-slate-700 dark:text-slate-300">
                          {formatDateTime(item.closedAt)}
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                          Sedang Aktif
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                      {item.userFullName}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap text-slate-700 dark:text-slate-300">
                      {formatRupiah(item.openingCash)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium whitespace-nowrap text-slate-800 dark:text-slate-200">
                      {item.expectedCash !== null ? formatRupiah(item.expectedCash) : '-'}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold whitespace-nowrap text-slate-900 dark:text-white">
                      {item.closingCash !== null ? formatRupiah(item.closingCash) : '-'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {renderDifferenceBadge(item.difference)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                      {item.notes || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showOpenModal && (
        <OpenShiftModal
          onClose={() => setShowOpenModal(false)}
          onOpened={(opened) => {
            setShowOpenModal(false)
            setFeedback(
              `Shift berhasil dibuka dengan modal awal ${formatRupiah(opened.openingCash)}.`
            )
            void Promise.all([reloadData(), onShiftChanged()])
          }}
        />
      )}

      {showCloseModal && activeShift && (
        <CloseShiftModal
          shift={activeShift}
          onClose={() => setShowCloseModal(false)}
          onClosed={(closed) => {
            setShowCloseModal(false)
            const diffText =
              closed.difference === 0
                ? 'Pas (Rp0)'
                : closed.difference && closed.difference > 0
                  ? `Lebih +${formatRupiah(closed.difference)}`
                  : `Kurang -${formatRupiah(Math.abs(closed.difference ?? 0))}`
            setFeedback(`Shift berhasil ditutup. Selisih kas: ${diffText}.`)
            void Promise.all([reloadData(), onShiftChanged()])
          }}
        />
      )}
    </div>
  )
}
