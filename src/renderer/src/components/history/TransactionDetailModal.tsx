import { useState } from 'react'
import { AlertOctagon, Ban, FileDown, Printer, Receipt, X } from 'lucide-react'
import type { AdminApprovalPayload, SafeUser, TransactionDetail } from '../../../../shared/types'
import { formatDateTime, formatRupiah } from '../../utils/format'
import { getErrorMessage } from '../../utils/ipcError'
import { AdminAuthModal } from '../pos/AdminAuthModal'

interface TransactionDetailModalProps {
  detail: TransactionDetail
  currentUser: SafeUser
  onClose: () => void
  onVoided: (updated: TransactionDetail) => void
}

export function TransactionDetailModal({
  detail,
  currentUser,
  onClose,
  onVoided
}: TransactionDetailModalProps): React.JSX.Element {
  const [showVoidForm, setShowVoidForm] = useState(false)
  const [voidReason, setVoidReason] = useState('')
  const [showAdminAuth, setShowAdminAuth] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [printing, setPrinting] = useState(false)
  const [savingPdf, setSavingPdf] = useState(false)
  const [actionFeedback, setActionFeedback] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleReprint = async (): Promise<void> => {
    setError(null)
    setActionFeedback(null)
    setPrinting(true)
    try {
      await window.api.printer.printReceipt({
        transactionId: detail.id,
        isCopy: true
      })
      setActionFeedback('Struk cetak ulang (COPY) berhasil dikirim ke printer.')
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal mencetak ulang struk.'))
    } finally {
      setPrinting(false)
    }
  }

  const handleSavePdf = async (): Promise<void> => {
    setError(null)
    setActionFeedback(null)
    setSavingPdf(true)
    try {
      const res = await window.api.printer.savePdf({
        transactionId: detail.id,
        isCopy: true
      })
      if (res.saved && res.filePath) {
        setActionFeedback(`PDF struk tersimpan di: ${res.filePath}`)
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal menyimpan PDF struk.'))
    } finally {
      setSavingPdf(false)
    }
  }

  const executeVoid = async (adminApproval?: AdminApprovalPayload): Promise<void> => {
    setError(null)
    setActionFeedback(null)
    setSubmitting(true)
    try {
      const updated = await window.api.transactions.void({
        transactionId: detail.id,
        reason: voidReason,
        adminApproval
      })
      setShowVoidForm(false)
      onVoided(updated)
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal membatalkan transaksi.'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleVoidSubmit = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()
    setError(null)

    if (!voidReason.trim()) {
      setError('Alasan pembatalan transaksi wajib diisi.')
      return
    }

    if (currentUser.role !== 'admin') {
      setShowAdminAuth(true)
      return
    }

    await executeVoid()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="aurora-modal flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-slate-700/70">
          <div className="flex items-center gap-2.5">
            <Receipt className="h-5 w-5 text-teal-600 dark:text-cyan-400" />
            <div>
              <h3 className="font-mono text-base font-bold text-slate-900 dark:text-white">
                {detail.invoiceNo}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {formatDateTime(detail.createdAt)} &bull; Kasir: {detail.cashierName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                detail.status === 'COMPLETED'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                  : 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300'
              }`}
            >
              {detail.status === 'COMPLETED' ? 'Selesai' : 'VOID (Dibatalkan)'}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {actionFeedback && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/60 dark:text-emerald-200">
              {actionFeedback}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
              {error}
            </div>
          )}

          {detail.status === 'VOID' && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 dark:border-red-500/40 dark:bg-red-950/50 dark:text-red-200">
              <div className="flex items-center gap-2 font-bold text-red-800 dark:text-red-300">
                <AlertOctagon className="h-4.5 w-4.5" />
                Transaksi Telah Dibatalkan (VOID)
              </div>
              <p className="mt-1.5">
                <strong>Alasan:</strong> {detail.voidReason || '-'}
              </p>
              <p className="mt-0.5 text-xs text-red-700 dark:text-red-300/80">
                Dibatalkan oleh: {detail.voidedByName || 'Admin'} &bull; Waktu:{' '}
                {detail.voidedAt ? formatDateTime(detail.voidedAt) : '-'}
              </p>
            </div>
          )}

          <div className="overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-700/70">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                  <th className="px-4 py-2.5">Barang</th>
                  <th className="px-4 py-2.5 text-right">Harga Satuan</th>
                  <th className="px-4 py-2.5 text-center">Qty</th>
                  <th className="px-4 py-2.5 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {detail.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-white">
                      {item.productNameSnapshot}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-600 dark:text-slate-300">
                      {formatRupiah(item.sellPriceSnapshot)}
                    </td>
                    <td className="px-4 py-2.5 text-center font-semibold text-slate-800 dark:text-slate-200">
                      {item.qty}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-slate-900 dark:text-white">
                      {formatRupiah(item.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-sm dark:border-slate-700/60 dark:bg-slate-800/60">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Metode Pembayaran</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {detail.paymentMethod}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Subtotal</span>
              <span className="font-medium text-slate-800 dark:text-slate-200">
                {formatRupiah(detail.subtotal)}
              </span>
            </div>
            {detail.discount > 0 && (
              <div className="flex justify-between text-red-600 dark:text-red-400">
                <span>Diskon</span>
                <span>-{formatRupiah(detail.discount)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200/80 pt-2 dark:border-slate-700">
              <span className="font-bold text-slate-900 dark:text-white">Total Akhir</span>
              <span className="text-base font-extrabold text-slate-900 dark:text-white">
                {formatRupiah(detail.total)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Dibayar</span>
              <span className="font-medium text-slate-800 dark:text-slate-200">
                {formatRupiah(detail.paidAmount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Kembalian</span>
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                {formatRupiah(detail.changeAmount)}
              </span>
            </div>
          </div>

          {showVoidForm && detail.status === 'COMPLETED' && (
            <form
              onSubmit={(e) => void handleVoidSubmit(e)}
              className="space-y-3 rounded-xl border border-red-200 bg-red-50/70 p-4 dark:border-red-500/40 dark:bg-red-950/40"
            >
              <p className="text-sm font-bold text-red-900 dark:text-red-200">
                Konfirmasi Pembatalan (Void)
              </p>
              <p className="text-xs text-red-800 dark:text-red-300">
                Stok semua barang pada nota ini akan dikembalikan ke inventaris.
                {currentUser.role !== 'admin' &&
                  ' Diperlukan otorisasi Username/PIN Admin setelah ini.'}
              </p>
              <input
                type="text"
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="Alasan pembatalan (contoh: Salah input barang)"
                className="aurora-input w-full rounded-lg px-3.5 py-2 text-sm"
                autoFocus
                required
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowVoidForm(false)
                    setError(null)
                  }}
                  className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="cursor-pointer rounded-lg bg-red-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {submitting
                    ? 'Memproses Void...'
                    : currentUser.role === 'admin'
                      ? 'Proses Void Sekarang'
                      : 'Lanjut Otorisasi Admin'}
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 px-6 py-4 dark:border-slate-700/70">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={printing}
              onClick={() => void handleReprint()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Printer className="h-4 w-4" />
              {printing ? 'Mencetak...' : 'Cetak Ulang'}
            </button>
            <button
              type="button"
              disabled={savingPdf}
              onClick={() => void handleSavePdf()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <FileDown className="h-4 w-4" />
              {savingPdf ? 'Menyimpan...' : 'Simpan PDF'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            {detail.status === 'COMPLETED' && !showVoidForm && (
              <button
                type="button"
                onClick={() => {
                  setError(null)
                  setShowVoidForm(true)
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 dark:border-red-500/40 dark:bg-red-950/60 dark:text-red-300 dark:hover:bg-red-950"
              >
                <Ban className="h-4 w-4" />
                Batalkan Transaksi (Void)
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>

      {showAdminAuth && (
        <AdminAuthModal
          title="Otorisasi Void Transaksi"
          description={`Masukkan kredensial Admin untuk menyetujui pembatalan nota ${detail.invoiceNo}.`}
          onClose={() => setShowAdminAuth(false)}
          onAuthorized={(credentials) => {
            setShowAdminAuth(false)
            void executeVoid(credentials)
          }}
        />
      )}
    </div>
  )
}
