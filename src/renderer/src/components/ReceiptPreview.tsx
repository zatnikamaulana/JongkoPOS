import type { StoreSettings, TransactionDetail } from '../../../shared/types'
import { formatDateTime } from '../utils/format'

interface ReceiptPreviewProps {
  store: Pick<
    StoreSettings,
    | 'storeName'
    | 'address'
    | 'phone'
    | 'receiptFooter'
    | 'paperWidth'
    | 'logoData'
    | 'showLogoOnReceipt'
  >
  transaction: TransactionDetail
  isCopy?: boolean
}

function formatPlainRp(amount: number): string {
  const rounded = Math.round(Number(amount) || 0)
  return `Rp${new Intl.NumberFormat('id-ID').format(rounded)}`
}

export function ReceiptPreview({
  store,
  transaction,
  isCopy = false
}: ReceiptPreviewProps): React.JSX.Element {
  const is80 = store.paperWidth === '80mm'
  const showLogo = Boolean(store.showLogoOnReceipt) && Boolean(store.logoData)

  return (
    <div
      className={`mx-auto rounded-lg border border-slate-300 bg-white p-4 font-mono text-black shadow-sm ${
        is80 ? 'w-[320px] text-[12px]' : 'w-[248px] text-[11px]'
      } leading-snug`}
    >
      <div className="text-center">
        {showLogo && store.logoData && (
          <img
            src={store.logoData}
            alt="Logo Toko"
            className="mx-auto mb-1.5 max-h-[55px] w-auto max-w-full object-contain"
            style={{ filter: 'grayscale(100%) contrast(160%)' }}
          />
        )}
        <p className={`${is80 ? 'text-[14px]' : 'text-[13px]'} font-bold uppercase`}>
          {store.storeName.trim() || 'JongkoPOS'}
        </p>
        {store.address.trim() && (
          <p className="mt-0.5 text-[10px] text-neutral-700">{store.address}</p>
        )}
        {store.phone.trim() && <p className="text-[10px] text-neutral-700">Telp: {store.phone}</p>}
      </div>

      {isCopy && (
        <div className="my-2 border border-dashed border-black px-2 py-1 text-center text-[10px] font-bold">
          *** COPY / CETAK ULANG ***
        </div>
      )}

      {transaction.status === 'VOID' && (
        <div className="my-2 border border-dashed border-black px-2 py-1 text-center text-[10px] font-bold">
          *** VOID / DIBATALKAN ***
        </div>
      )}

      <div className="my-2 border-t border-dashed border-neutral-500" />

      <div className="space-y-0.5 text-[10px]">
        <div className="flex justify-between gap-2">
          <span>No. Nota</span>
          <span className="font-bold">{transaction.invoiceNo}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Tanggal</span>
          <span>{formatDateTime(transaction.createdAt)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Kasir</span>
          <span>{transaction.cashierName}</span>
        </div>
      </div>

      <div className="my-2 border-t border-dashed border-neutral-500" />

      <div className="space-y-1.5">
        {transaction.items.map((item) => (
          <div key={item.id}>
            <p className="font-bold break-words">{item.productNameSnapshot}</p>
            <div className="flex justify-between gap-2">
              <span>
                {item.qty} x {formatPlainRp(item.sellPriceSnapshot)}
              </span>
              <span className="font-bold">{formatPlainRp(item.subtotal)}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="my-2 border-t border-dashed border-neutral-500" />

      <div className="space-y-0.5">
        <div className="flex justify-between gap-2">
          <span>Subtotal</span>
          <span>{formatPlainRp(transaction.subtotal)}</span>
        </div>
        {transaction.discount > 0 && (
          <div className="flex justify-between gap-2">
            <span>Diskon</span>
            <span>-{formatPlainRp(transaction.discount)}</span>
          </div>
        )}
        <div className="flex justify-between gap-2 pt-0.5 text-[13px] font-bold">
          <span>TOTAL</span>
          <span>{formatPlainRp(transaction.total)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Bayar ({transaction.paymentMethod})</span>
          <span>{formatPlainRp(transaction.paidAmount)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Kembali</span>
          <span className="font-bold">{formatPlainRp(transaction.changeAmount)}</span>
        </div>
      </div>

      <div className="my-2 border-t border-dashed border-neutral-500" />

      <p className="text-center text-[10px] whitespace-pre-wrap">
        {store.receiptFooter.trim() || 'Terima kasih telah berbelanja!'}
      </p>
    </div>
  )
}
