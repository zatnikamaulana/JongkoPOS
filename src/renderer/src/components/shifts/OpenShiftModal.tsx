import { useState } from 'react'
import { Banknote, PlayCircle, X } from 'lucide-react'
import type { ActiveShiftSummary } from '../../../../shared/types'
import { formatRupiah } from '../../utils/format'
import { getErrorMessage } from '../../utils/ipcError'

interface OpenShiftModalProps {
  onClose: () => void
  onOpened: (shift: ActiveShiftSummary) => void
}

const QUICK_OPENING_AMOUNTS = [0, 100000, 200000, 300000, 500000]

export function OpenShiftModal({ onClose, onOpened }: OpenShiftModalProps): React.JSX.Element {
  const [openingCash, setOpeningCash] = useState('0')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const parsedAmount = Number(openingCash)
  const displayAmount = Number.isFinite(parsedAmount) && parsedAmount >= 0 ? parsedAmount : 0

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()
    setError(null)

    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      setError('Modal kas awal tidak boleh bernilai negatif.')
      return
    }

    setSubmitting(true)
    try {
      const opened = await window.api.shifts.open({
        openingCash: parsedAmount,
        notes
      })
      onOpened(opened)
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal membuka shift baru.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="aurora-modal w-full max-w-md rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-slate-700/70">
          <div className="flex items-center gap-2">
            <PlayCircle className="h-5 w-5 text-teal-600 dark:text-cyan-400" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Buka Shift Kasir</h3>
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

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Modal Kas Awal di Laci (Rp)
            </label>
            <div className="relative">
              <Banknote className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
              <input
                type="number"
                min={0}
                step={500}
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
                className="aurora-input w-full rounded-xl py-2.5 pr-3.5 pl-10 text-base font-semibold"
                autoFocus
                required
              />
            </div>
            <p className="mt-1.5 text-xs font-medium text-teal-700 dark:text-emerald-400">
              Nominal: {formatRupiah(displayAmount)}
            </p>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {QUICK_OPENING_AMOUNTS.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  onClick={() => setOpeningCash(String(amount))}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  {formatRupiah(amount)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Catatan Shift (Opsional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Shift pagi"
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
              disabled={submitting}
              className="aurora-btn cursor-pointer rounded-xl px-5 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {submitting ? 'Membuka...' : 'Mulai Buka Shift'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
