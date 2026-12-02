import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2, ImagePlus, Printer, RefreshCw, Save, Store, Trash2 } from 'lucide-react'
import type {
  PrinterInfo,
  SafeUser,
  StoreSettings,
  TransactionDetail
} from '../../../../shared/types'
import { resizeLogoFileToDataUrl } from '../../utils/imageResize'
import { getErrorMessage } from '../../utils/ipcError'
import { ReceiptPreview } from '../ReceiptPreview'

interface StorePrinterSettingsTabProps {
  currentUser: SafeUser
  onStoreSettingsUpdated: (settings: StoreSettings) => void
}

export function StorePrinterSettingsTab({
  currentUser,
  onStoreSettingsUpdated
}: StorePrinterSettingsTabProps): React.JSX.Element {
  const [storeName, setStoreName] = useState('')
  const [address, setAddress] = useState('')
  const [phone, setPhone] = useState('')
  const [receiptFooter, setReceiptFooter] = useState('')
  const [paperWidth, setPaperWidth] = useState<'58mm' | '80mm'>('58mm')
  const [printerName, setPrinterName] = useState('')
  const [autoPrint, setAutoPrint] = useState(false)
  const [logoData, setLogoData] = useState<string | null>(null)
  const [showLogoOnReceipt, setShowLogoOnReceipt] = useState(true)

  const [printers, setPrinters] = useState<PrinterInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshingPrinters, setRefreshingPrinters] = useState(false)
  const [processingLogo, setProcessingLogo] = useState(false)
  const [saving, setSaving] = useState(false)
  const [testingPrint, setTestingPrint] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const loadPrinters = useCallback(async (): Promise<void> => {
    setRefreshingPrinters(true)
    try {
      const list = await window.api.printer.list()
      setPrinters(list)
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal membaca daftar printer dari sistem operasi.'))
    } finally {
      setRefreshingPrinters(false)
    }
  }, [])

  useEffect(() => {
    let active = true

    Promise.all([window.api.settings.get(), window.api.printer.list()])
      .then(([settings, printerList]) => {
        if (!active) return
        setStoreName(settings.storeName)
        setAddress(settings.address)
        setPhone(settings.phone)
        setReceiptFooter(settings.receiptFooter)
        setPaperWidth(settings.paperWidth)
        setPrinterName(settings.printerName)
        setAutoPrint(settings.autoPrint)
        setLogoData(settings.logoData)
        setShowLogoOnReceipt(settings.showLogoOnReceipt)
        setPrinters(printerList)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(getErrorMessage(err, 'Gagal memuat pengaturan toko dan printer.'))
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const sampleTransaction: TransactionDetail = useMemo(
    () => ({
      id: 0,
      invoiceNo: 'INV-20261203-0001',
      shiftId: 1,
      userId: currentUser.id,
      cashierName: currentUser.fullName,
      subtotal: 21500,
      discount: 1500,
      total: 20000,
      paymentMethod: 'Tunai',
      paidAmount: 50000,
      changeAmount: 30000,
      status: 'COMPLETED',
      voidReason: '',
      voidedBy: null,
      voidedByName: null,
      voidedAt: null,
      createdAt: new Date().toISOString(),
      items: [
        {
          id: 1,
          transactionId: 0,
          productId: 1,
          productNameSnapshot: 'Air Mineral 600ml',
          costPriceSnapshot: 2200,
          sellPriceSnapshot: 3500,
          qty: 2,
          discount: 0,
          subtotal: 7000
        },
        {
          id: 2,
          transactionId: 0,
          productId: 2,
          productNameSnapshot: 'Minyak Goreng 1L',
          costPriceSnapshot: 12000,
          sellPriceSnapshot: 14500,
          qty: 1,
          discount: 0,
          subtotal: 14500
        }
      ]
    }),
    [currentUser.fullName, currentUser.id]
  )

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setError(null)
    setFeedback(null)
    setProcessingLogo(true)
    try {
      const resized = await resizeLogoFileToDataUrl(file)
      setLogoData(resized)
      setFeedback('Logo berhasil diproses. Klik "Simpan Pengaturan" untuk menerapkan.')
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal memproses file logo.'))
    } finally {
      setProcessingLogo(false)
    }
  }

  const handleSave = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()
    setError(null)
    setFeedback(null)

    if (!storeName.trim()) {
      setError('Nama toko wajib diisi.')
      return
    }

    setSaving(true)
    try {
      const updated = await window.api.settings.update({
        storeName,
        address,
        phone,
        receiptFooter,
        printerName,
        paperWidth,
        autoPrint,
        logoData,
        showLogoOnReceipt
      })
      onStoreSettingsUpdated(updated)
      setFeedback('Pengaturan toko, logo, dan printer berhasil disimpan.')
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal menyimpan pengaturan toko.'))
    } finally {
      setSaving(false)
    }
  }

  const handleTestPrint = async (): Promise<void> => {
    setError(null)
    setFeedback(null)
    setTestingPrint(true)
    try {
      await window.api.printer.testPrint({
        storeName,
        address,
        phone,
        receiptFooter,
        printerName,
        paperWidth,
        logoData,
        showLogoOnReceipt
      })
      setFeedback('Perintah Tes Cetak Struk berhasil dikirim ke printer.')
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal menjalankan Tes Cetak Struk.'))
    } finally {
      setTestingPrint(false)
    }
  }

  if (loading) {
    return (
      <div className="aurora-card rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
        Memuat pengaturan toko &amp; printer...
      </div>
    )
  }

  return (
    <div className="space-y-4">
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={(e) => void handleSave(e)}
          className="aurora-card space-y-5 rounded-2xl p-6 lg:col-span-7"
        >
          <div className="flex items-center gap-2 border-b border-slate-200/80 pb-3 dark:border-slate-700/60">
            <Store className="h-5 w-5 text-teal-600 dark:text-cyan-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Identitas Toko, Logo &amp; Printer
            </h2>
          </div>

          {/* Upload Logo Toko */}
          <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-700/60 dark:bg-slate-800/50">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                  {logoData ? (
                    <img
                      src={logoData}
                      alt="Logo Toko"
                      className="h-full w-full object-contain p-1"
                    />
                  ) : (
                    <Store className="h-7 w-7 text-slate-400" />
                  )}
                </div>

                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Logo Perusahaan / Toko
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    PNG, JPG, atau WEBP. Otomatis di-resize (&le;320px, &lt;300KB) agar ringan &amp;
                    ikut tersimpan saat backup.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handleLogoFileChange(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={processingLogo}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <ImagePlus className="h-4 w-4 text-teal-600 dark:text-cyan-400" />
                  {processingLogo ? 'Memproses...' : 'Pilih Logo'}
                </button>

                {logoData && (
                  <button
                    type="button"
                    onClick={() => setLogoData(null)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-500/40 dark:bg-red-950/60 dark:text-red-300 dark:hover:bg-red-950"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus Logo
                  </button>
                )}
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between border-t border-slate-200/80 pt-3 dark:border-slate-700/60">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Tampilkan Logo di Struk Thermal (otomatis hitam-putih kontras tinggi)
              </span>
              <input
                type="checkbox"
                checked={showLogoOnReceipt}
                onChange={(e) => setShowLogoOnReceipt(e.target.checked)}
                className="h-4.5 w-4.5 cursor-pointer accent-teal-600"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Nama Toko <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="aurora-input w-full rounded-xl px-3.5 py-2 text-sm"
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Alamat Toko
              </label>
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Jl. Contoh No. 12"
                className="aurora-input w-full rounded-xl px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                No. Telepon / WA
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812-xxxx-xxxx"
                className="aurora-input w-full rounded-xl px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Ukuran Kertas Struk
              </label>
              <select
                value={paperWidth}
                onChange={(e) => setPaperWidth(e.target.value as '58mm' | '80mm')}
                className="aurora-input w-full rounded-xl px-3.5 py-2 text-sm"
              >
                <option value="58mm">Thermal 58mm (Kecil)</option>
                <option value="80mm">Thermal 80mm (Lebar)</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Catatan Kaki Struk (Footer)
              </label>
              <textarea
                rows={2}
                value={receiptFooter}
                onChange={(e) => setReceiptFooter(e.target.value)}
                placeholder="Terima kasih telah berbelanja!"
                className="aurora-input w-full rounded-xl px-3.5 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Printer Default
                </label>
                <button
                  type="button"
                  disabled={refreshingPrinters}
                  onClick={() => void loadPrinters()}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 disabled:opacity-60 dark:text-cyan-400 dark:hover:text-cyan-300"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${refreshingPrinters ? 'animate-spin' : ''}`}
                  />
                  Segarkan Daftar Printer
                </button>
              </div>
              <select
                value={printerName}
                onChange={(e) => setPrinterName(e.target.value)}
                className="aurora-input w-full rounded-xl px-3.5 py-2 text-sm"
              >
                <option value="">-- Tanya / Dialog Print Windows --</option>
                {printers.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.displayName}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Jika printer dipilih, struk langsung tercetak senyap tanpa popup dialog.
              </p>
            </div>

            <div className="sm:col-span-2">
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 dark:border-slate-700/60 dark:bg-slate-800/60">
                <div>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    Cetak Struk Otomatis Setelah Bayar
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Otomatis mencetak struk begitu transaksi sukses jika printer default sudah
                    dipilih.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={autoPrint}
                  onChange={(e) => setAutoPrint(e.target.checked)}
                  className="h-5 w-5 cursor-pointer accent-teal-600"
                />
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-4 dark:border-slate-700/60">
            <button
              type="button"
              disabled={testingPrint}
              onClick={() => void handleTestPrint()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Printer className="h-4 w-4" />
              {testingPrint ? 'Mencetak...' : 'Tes Cetak Struk'}
            </button>

            <button
              type="submit"
              disabled={saving}
              className="aurora-btn inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </div>
        </form>

        <section className="aurora-card rounded-2xl p-6 lg:col-span-5">
          <div className="mb-4 text-center">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Pratinjau Struk ({paperWidth})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tampilan langsung logo, kop, rincian item, dan catatan kaki struk.
            </p>
          </div>

          <div className="overflow-x-auto rounded-xl bg-slate-100/70 py-4 dark:bg-slate-950/60">
            <ReceiptPreview
              store={{
                storeName,
                address,
                phone,
                receiptFooter,
                paperWidth,
                logoData,
                showLogoOnReceipt
              }}
              transaction={sampleTransaction}
            />
          </div>
        </section>
      </div>
    </div>
  )
}
