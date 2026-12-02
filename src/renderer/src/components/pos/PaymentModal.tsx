import { useEffect, useRef, useState } from 'react'
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  FileDown,
  Landmark,
  Printer,
  QrCode,
  Receipt,
  X,
  type LucideIcon
} from 'lucide-react'
import type {
  AdminApprovalPayload,
  CheckoutItemPayload,
  DiscountType,
  PaymentMethod,
  StoreSettings,
  TransactionDetail
} from '../../../../shared/types'
import { formatRupiah } from '../../utils/format'
import { getErrorMessage } from '../../utils/ipcError'
import { ReceiptPreview } from '../ReceiptPreview'

interface PaymentModalProps {
  shiftId: number
  storeSettings: StoreSettings | null
  items: CheckoutItemPayload[]
  discountType: DiscountType
  discountValue: number
  subtotal: number
  discountAmount: number
  finalTotal: number
  adminApproval?: AdminApprovalPayload
  onClose: () => void
  onCompleted: (transaction: TransactionDetail) => void
}

const PAYMENT_OPTIONS: Array<{ value: PaymentMethod; label: string; icon: LucideIcon }> = [
  { value: 'Tunai', label: 'Tunai', icon: Banknote },
  { value: 'QRIS', label: 'QRIS', icon: QrCode },
  { value: 'Transfer Bank', label: 'Transfer Bank', icon: Landmark },
  { value: 'Kartu Debit', label: 'Kartu Debit', icon: CreditCard }
]

const QUICK_CASH_AMOUNTS = [20000, 50000, 100000]

export function PaymentModal({
  shiftId,
  storeSettings,
  items,
  discountType,
  discountValue,
  subtotal,
  discountAmount,
  finalTotal,
  adminApproval,
  onClose,
  onCompleted
}: PaymentModalProps): React.JSX.Element {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tunai')
  const [paidInput, setPaidInput] = useState(String(finalTotal))
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [completedTx, setCompletedTx] = useState<TransactionDetail | null>(null)

  const [printing, setPrinting] = useState(false)
  const [savingPdf, setSavingPdf] = useState(false)
  const [printMessage, setPrintMessage] = useState<string | null>(null)
  const [printError, setPrintError] = useState<string | null>(null)

  const cashInputRef = useRef<HTMLInputElement | null>(null)
  const newTxButtonRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!completedTx && paymentMethod === 'Tunai') {
      cashInputRef.current?.focus()
      cashInputRef.current?.select()
    }
  }, [paymentMethod, completedTx])

  useEffect(() => {
    if (completedTx) {
      newTxButtonRef.current?.focus()
    }
  }, [completedTx])

  const parsedPaid = Number(paidInput)
  const isCashValid =
    paymentMethod !== 'Tunai' ||
    (paidInput.trim() !== '' && Number.isFinite(parsedPaid) && parsedPaid >= finalTotal)

  const changeAmount = paymentMethod === 'Tunai' ? parsedPaid - finalTotal : 0

  const handlePrintReceipt = async (txId: number): Promise<void> => {
    setPrintError(null)
    setPrintMessage(null)
    setPrinting(true)
    try {
      await window.api.printer.printReceipt({ transactionId: txId })
      setPrintMessage('Struk berhasil dikirim ke printer.')
    } catch (err) {
      setPrintError(getErrorMessage(err, 'Gagal mencetak struk.'))
    } finally {
      setPrinting(false)
    }
  }

  const handleSavePdf = async (txId: number): Promise<void> => {
    setPrintError(null)
    setPrintMessage(null)
    setSavingPdf(true)
    try {
      const res = await window.api.printer.savePdf({ transactionId: txId })
      if (res.saved && res.filePath) {
        setPrintMessage(`PDF tersimpan di: ${res.filePath}`)
      }
    } catch (err) {
      setPrintError(getErrorMessage(err, 'Gagal menyimpan PDF struk.'))
    } finally {
      setSavingPdf(false)
    }
  }

  const handleCheckout = async (e?: React.FormEvent<HTMLFormElement>): Promise<void> => {
    if (e) e.preventDefault()
    if (completedTx || !isCashValid || submitting) return

    setError(null)
    setSubmitting(true)
    try {
      const tx = await window.api.transactions.checkout({
        shiftId,
        items,
        discountType,
        discountValue,
        paymentMethod,
        paidAmount: paymentMethod === 'Tunai' ? parsedPaid : finalTotal,
        adminApproval
      })
      setCompletedTx(tx)

      if (storeSettings?.autoPrint && storeSettings.printerName.trim().length > 0) {
        void handlePrintReceipt(tx.id)
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal menyimpan transaksi pembayaran.'))
    } finally {
      setSubmitting(false)
    }
  }

  const previewStore = storeSettings ?? {
    storeName: 'JongkoPOS',
    address: '',
    phone: '',
    receiptFooter: 'Terima kasih telah berbelanja!',
    paperWidth: '58mm' as const,
    logoData: null,
    showLogoOnReceipt: true
  }

  if (completedTx) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
        <div className="aurora-modal flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl">
          <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-slate-700/70">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Transaksi Berhasil
                </h3>
                <p className="font-mono text-xs font-semibold text-teal-700 dark:text-cyan-400">
                  {completedTx.invoiceNo} &bull; Kembalian: {formatRupiah(completedTx.changeAmount)}
                </p>
              </div>
            </div>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto bg-slate-100/80 p-6 dark:bg-slate-950/60">
            {printMessage && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/60 dark:text-emerald-200">
                {printMessage}
              </div>
            )}
            {printError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
                {printError}
              </div>
            )}

            <ReceiptPreview store={previewStore} transaction={completedTx} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 px-6 py-4 dark:border-slate-700/70">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={printing}
                onClick={() => void handlePrintReceipt(completedTx.id)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Printer className="h-4 w-4" />
                {printing ? 'Mencetak...' : 'Cetak Struk'}
              </button>

              <button
                type="button"
                disabled={savingPdf}
                onClick={() => void handleSavePdf(completedTx.id)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <FileDown className="h-4 w-4" />
                {savingPdf ? 'Menyimpan...' : 'Simpan PDF'}
              </button>
            </div>

            <button
              ref={newTxButtonRef}
              type="button"
              onClick={() => onCompleted(completedTx)}
              className="aurora-btn inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold"
            >
              <Receipt className="h-4 w-4" />
              Transaksi Baru (Enter)
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
      <div className="aurora-modal w-full max-w-lg rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-slate-700/70">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">Pembayaran Transaksi</h3>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleCheckout(e)} className="space-y-5 p-6">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="rounded-xl border border-teal-200 bg-gradient-to-r from-emerald-50/90 via-teal-50/90 to-cyan-50/90 p-4 dark:border-teal-500/30 dark:from-emerald-950/50 dark:via-teal-950/50 dark:to-cyan-950/50">
            <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
              <span>Subtotal ({items.length} jenis barang)</span>
              <span>{formatRupiah(subtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="mt-1 flex justify-between text-xs text-red-600 dark:text-red-400">
                <span>Diskon</span>
                <span>-{formatRupiah(discountAmount)}</span>
              </div>
            )}
            <div className="mt-2 flex items-center justify-between border-t border-teal-200/80 pt-2 dark:border-teal-500/30">
              <span className="text-sm font-semibold text-teal-900 dark:text-cyan-200">
                Total Tagihan
              </span>
              <span className="text-2xl font-extrabold text-teal-900 dark:text-white">
                {formatRupiah(finalTotal)}
              </span>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Metode Pembayaran
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PAYMENT_OPTIONS.map((option) => {
                const Icon = option.icon
                const active = paymentMethod === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      setPaymentMethod(option.value)
                      setError(null)
                      if (option.value !== 'Tunai') {
                        setPaidInput(String(finalTotal))
                      }
                    }}
                    className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                      active
                        ? 'border-teal-500 bg-teal-50 text-teal-800 shadow-xs dark:border-cyan-400 dark:bg-cyan-500/15 dark:text-cyan-200'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                    <span>{option.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {paymentMethod === 'Tunai' ? (
            <div className="space-y-3">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Uang Diterima (Rp)
                </label>
                <input
                  ref={cashInputRef}
                  type="number"
                  min={0}
                  step={500}
                  value={paidInput}
                  onChange={(e) => setPaidInput(e.target.value)}
                  className="aurora-input w-full rounded-xl px-4 py-2.5 text-lg font-bold"
                  required
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setPaidInput(String(finalTotal))}
                  className="cursor-pointer rounded-lg border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 dark:border-cyan-500/40 dark:bg-cyan-500/15 dark:text-cyan-200 dark:hover:bg-cyan-500/25"
                >
                  Uang Pas ({formatRupiah(finalTotal)})
                </button>
                {QUICK_CASH_AMOUNTS.map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    onClick={() => setPaidInput(String(amount))}
                    className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    {formatRupiah(amount)}
                  </button>
                ))}
              </div>

              <div
                className={`flex items-center justify-between rounded-xl border px-4 py-3 ${
                  isCashValid
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/40 dark:bg-red-950/50 dark:text-red-300'
                }`}
              >
                <span className="text-sm font-medium">
                  {isCashValid ? 'Kembalian' : 'Uang Kurang'}
                </span>
                <span className="text-lg font-bold">
                  {isCashValid
                    ? formatRupiah(changeAmount)
                    : formatRupiah(Math.abs(parsedPaid - finalTotal || finalTotal))}
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm text-cyan-900 dark:border-cyan-500/30 dark:bg-cyan-950/40 dark:text-cyan-200">
              Pembayaran <strong>{paymentMethod}</strong> dicatat sebesar{' '}
              <strong>{formatRupiah(finalTotal)}</strong> (tanpa kembalian).
            </div>
          )}

          <div className="flex justify-end gap-2.5 border-t border-slate-200/80 pt-4 dark:border-slate-700/70">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Batal (Esc)
            </button>
            <button
              type="submit"
              disabled={!isCashValid || submitting}
              className="aurora-btn cursor-pointer rounded-xl px-6 py-2.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? 'Memproses...' : 'Selesai Bayar (Enter)'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
