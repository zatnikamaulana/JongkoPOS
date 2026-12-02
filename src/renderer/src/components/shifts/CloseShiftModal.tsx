import { useState } from 'react'
import { Calculator, Lock, X } from 'lucide-react'
import type { ActiveShiftSummary, ShiftHistoryItem } from '../../../../shared/types'
import { formatDateTime, formatRupiah } from '../../utils/format'
import { getErrorMessage } from '../../utils/ipcError'

interface CloseShiftModalProps {
  shift: ActiveShiftSummary
  onClose: () => void
  onClosed: (closedShift: ShiftHistoryItem) => void
}

export function CloseShiftModal({
  shift,
  onClose,
  onClosed
}: CloseShiftModalProps): React.JSX.Element {
  const [closingCash, setClosingCash] = useState(String(shift.expectedCash))
  const [notes, setNotes] = useState(shift.notes)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const parsedClosing = Number(closingCash)
  const isValidInput =
    closingCash.trim() !== '' && Number.isFinite(parsedClosing) && parsedClosing >= 0
  const difference = isValidInput ? parsedClosing - shift.expectedCash : 0

  const differenceBadge = !isValidInput
    ? {
        box: 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
        label: 'Masukkan jumlah uang fisik yang valid'
      }
    : difference === 0
      ? {
          box: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300',
          label: `Pas (${formatRupiah(0)})`
        }
      : difference > 0
        ? {
            box: 'border-blue-200 bg-blue-50 text-blue-800 dark:border-cyan-500/30 dark:bg-cyan-950/50 dark:text-cyan-300',
            label: `Lebih (+${formatRupiah(difference)})`
          }
        : {
            box: 'border-red-200 bg-red-50 text-red-800 dark:border-red-500/40 dark:bg-red-950/50 dark:text-red-300',
            label: `Kurang (-${formatRupiah(Math.abs(difference))})`
          }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()
    setError(null)

    if (!isValidInput) {
      setError('Jumlah uang fisik di laci tidak boleh negatif.')
      return
    }

    setSubmitting(true)
    try {
      const closed = await window.api.shifts.close({
        shiftId: shift.id,
        closingCash: parsedClosing,
        notes
      })
      onClosed(closed)
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal menutup shift kasir.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="aurora-modal w-full max-w-lg rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-slate-700/70">
          <div className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-slate-700 dark:text-cyan-400" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Tutup Shift Kasir</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-6">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-sm dark:border-slate-700/60 dark:bg-slate-800/60">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Kasir</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {shift.userFullName}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Waktu Buka</span>
              <span className="text-slate-800 dark:text-slate-200">
                {formatDateTime(shift.openedAt)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Kas Awal</span>
              <span className="font-medium text-slate-800 dark:text-slate-200">
                {formatRupiah(shift.openingCash)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Penjualan Tunai</span>
              <span className="font-medium text-slate-800 dark:text-slate-200">
                {formatRupiah(shift.cashSales)}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200/80 pt-2 dark:border-slate-700">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Estimasi Kas di Laci
              </span>
              <span className="font-bold text-slate-900 dark:text-white">
                {formatRupiah(shift.expectedCash)}
              </span>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Uang Fisik Dihitung di Laci (Rp) <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Calculator className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
              <input
                type="number"
                min={0}
                step={500}
                value={closingCash}
                onChange={(e) => setClosingCash(e.target.value)}
                className="aurora-input w-full rounded-xl py-2.5 pr-3.5 pl-10 text-base font-bold"
                autoFocus
                required
              />
            </div>
            {isValidInput && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Terbaca: {formatRupiah(parsedClosing)}
              </p>
            )}
          </div>

          <div className={`rounded-xl border px-4 py-3 ${differenceBadge.box}`}>
            <p className="text-xs font-medium uppercase">Selisih Kas (Fisik - Sistem)</p>
            <p className="mt-0.5 text-base font-bold">{differenceBadge.label}</p>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Catatan Penutupan (Opsional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Uang disetor ke pemilik toko"
              className="aurora-input w-full rounded-xl px-3.5 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200/80 pt-4 dark:border-slate-700/70">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || !isValidInput}
              className="cursor-pointer rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400"
            >
              {submitting ? 'Menutup...' : 'Konfirmasi Tutup Shift'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
