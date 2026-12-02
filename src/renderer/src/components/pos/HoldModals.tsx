import { useState } from 'react'
import { Clock, PauseCircle, Play, Trash2, X } from 'lucide-react'
import type {
  DiscountType,
  HeldTransaction,
  HoldCartItemPayload,
  ResumedHeldCart
} from '../../../../shared/types'
import { formatDateTime, formatRupiah } from '../../utils/format'
import { getErrorMessage } from '../../utils/ipcError'

interface HoldNoteModalProps {
  items: HoldCartItemPayload[]
  discountType: DiscountType
  discountValue: number
  onClose: () => void
  onHeld: (held: HeldTransaction) => void
}

export function HoldNoteModal({
  items,
  discountType,
  discountValue,
  onClose,
  onHeld
}: HoldNoteModalProps): React.JSX.Element {
  const [customerNote, setCustomerNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()
    setError(null)
    if (!customerNote.trim()) {
      setError('Masukkan catatan nama atau ciri pelanggan.')
      return
    }

    setSubmitting(true)
    try {
      const held = await window.api.held.create({
        customerNote,
        items,
        discountType,
        discountValue
      })
      onHeld(held)
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal menahan transaksi.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="aurora-modal w-full max-w-md rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-slate-700/70">
          <div className="flex items-center gap-2">
            <PauseCircle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Tahan Transaksi (Hold)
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

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-6">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Keranjang akan disimpan sementara agar Anda dapat melayani pelanggan lain terlebih
            dahulu.
          </p>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Catatan Nama / Ciri Pelanggan <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={customerNote}
              onChange={(e) => setCustomerNote(e.target.value)}
              placeholder="Contoh: Pak Budi / Motor Merah"
              className="aurora-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              autoFocus
              required
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200/80 pt-4 dark:border-slate-700/70">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Batal (Esc)
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="cursor-pointer rounded-xl bg-amber-600 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : 'Tahan Keranjang'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

interface HeldListModalProps {
  heldList: HeldTransaction[]
  hasActiveCart: boolean
  onClose: () => void
  onResumed: (resumed: ResumedHeldCart) => void
  onDeleted: (deletedId: number) => void
}

export function HeldListModal({
  heldList,
  hasActiveCart,
  onClose,
  onResumed,
  onDeleted
}: HeldListModalProps): React.JSX.Element {
  const [busyId, setBusyId] = useState<number | null>(null)
  const [confirmReplaceId, setConfirmReplaceId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleResume = async (id: number, forceReplace = false): Promise<void> => {
    if (hasActiveCart && !forceReplace) {
      setConfirmReplaceId(id)
      return
    }
    setError(null)
    setBusyId(id)
    try {
      const resumed = await window.api.held.resume(id)
      onResumed(resumed)
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal memanggil kembali transaksi tertunda.'))
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (id: number): Promise<void> => {
    setError(null)
    setBusyId(id)
    try {
      await window.api.held.delete(id)
      onDeleted(id)
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal menghapus transaksi tertunda.'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="aurora-modal flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-slate-700/70">
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Daftar Transaksi Tertunda ({heldList.length})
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

        <div className="flex-1 space-y-3 overflow-y-auto p-6">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
              {error}
            </div>
          )}

          {heldList.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Tidak ada transaksi tertunda saat ini.
            </div>
          ) : (
            heldList.map((held) => (
              <div
                key={held.id}
                className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-700/60 dark:bg-slate-800/60"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-base font-bold text-slate-900 dark:text-white">
                      {held.customerNote}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {held.itemCount} barang &bull; Kasir: {held.cashierName} &bull;{' '}
                      {formatDateTime(held.createdAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-base font-bold text-teal-700 dark:text-emerald-400">
                      {formatRupiah(held.estimatedTotal)}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyId === held.id}
                        onClick={() => void handleResume(held.id)}
                        className="aurora-btn inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Lanjutkan
                      </button>
                      <button
                        type="button"
                        disabled={busyId === held.id}
                        onClick={() => void handleDelete(held.id)}
                        className="cursor-pointer rounded-lg border border-slate-300 bg-white p-1.5 text-slate-500 hover:border-red-300 hover:bg-red-50 hover:text-red-600 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-red-500/50 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                        title="Hapus transaksi tertunda"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {confirmReplaceId === held.id && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/60 dark:text-amber-200">
                    <span>
                      Keranjang aktif masih berisi barang. Ganti isi keranjang dengan transaksi ini?
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmReplaceId(null)}
                        className="cursor-pointer rounded border border-amber-300 bg-white px-2.5 py-1 font-medium text-amber-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleResume(held.id, true)}
                        className="cursor-pointer rounded bg-amber-600 px-2.5 py-1 font-semibold text-white hover:bg-amber-700"
                      >
                        Ya, Ganti Keranjang
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
