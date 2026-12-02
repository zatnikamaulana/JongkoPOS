import { BrowserWindow, dialog, type WebContents } from 'electron'
import fs from 'node:fs'
import { requireAdmin, requireAuth } from './auth'
import { getStoreSettings } from './settings'
import { getTransactionDetail } from './transactions'
import type {
  PrinterInfo,
  PrintReceiptPayload,
  SavePdfResult,
  StoreSettings,
  TransactionDetail,
  UpdateStoreSettingsPayload
} from '../shared/types'

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatCurrencyPlain(amount: number): string {
  const rounded = Math.round(Number(amount) || 0)
  return `Rp${new Intl.NumberFormat('id-ID').format(rounded)}`
}

function formatReceiptDate(value: string): string {
  if (!value) return '-'
  const normalized = value.includes('T') ? value : value.replace(' ', 'T')
  const d = new Date(normalized)
  if (Number.isNaN(d.getTime())) return value
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(d)
}

export function buildReceiptHtml(
  tx: TransactionDetail,
  store: StoreSettings,
  isCopy = false
): string {
  const is80 = store.paperWidth === '80mm'
  const pageWidth = is80 ? '80mm' : '58mm'
  const fontSize = is80 ? '12px' : '11px'
  const hasSafeLogo =
    Boolean(store.showLogoOnReceipt) &&
    Boolean(store.logoData) &&
    /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(store.logoData ?? '')

  const itemRowsHtml = tx.items
    .map(
      (item) => `
        <div class="item">
          <div class="item-name">${escapeHtml(item.productNameSnapshot)}</div>
          <div class="row">
            <span>${item.qty} x ${formatCurrencyPlain(item.sellPriceSnapshot)}</span>
            <span class="bold">${formatCurrencyPlain(item.subtotal)}</span>
          </div>
        </div>
      `
    )
    .join('')

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <style>
    @page {
      size: ${pageWidth} auto;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    html, body {
      width: ${pageWidth};
      background: #ffffff;
      color: #000000;
      font-family: 'Courier New', Consolas, monospace;
      font-size: ${fontSize};
      line-height: 1.35;
      -webkit-print-color-adjust: exact;
    }
    body {
      padding: 4mm 3.5mm 6mm;
    }
    .center { text-align: center; }
    .bold { font-weight: 700; }
    .store-name {
      font-size: ${is80 ? '15px' : '13px'};
      font-weight: 700;
      text-transform: uppercase;
      margin-bottom: 2px;
    }
    .store-logo {
      display: block;
      margin: 0 auto 4px;
      max-height: 55px;
      max-width: 100%;
      width: auto;
      object-fit: contain;
      filter: grayscale(100%) contrast(160%);
    }
    .muted { font-size: ${is80 ? '11px' : '10px'}; }
    .banner {
      border: 1px dashed #000;
      padding: 3px 4px;
      margin: 6px 0;
      text-align: center;
      font-weight: 700;
      font-size: ${is80 ? '12px' : '10px'};
    }
    .divider {
      border-top: 1px dashed #000;
      margin: 6px 0;
    }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 6px;
    }
    .meta {
      font-size: ${is80 ? '11px' : '10px'};
      margin-bottom: 2px;
    }
    .item {
      margin-bottom: 5px;
    }
    .item-name {
      font-weight: 700;
      word-break: break-word;
    }
    .total-row {
      font-size: ${is80 ? '14px' : '12px'};
      font-weight: 700;
      margin: 3px 0;
    }
    .footer {
      margin-top: 8px;
      text-align: center;
      font-size: ${is80 ? '11px' : '10px'};
      white-space: pre-wrap;
    }
  </style>
</head>
<body>
  <div class="center">
    ${hasSafeLogo ? `<img class="store-logo" src="${store.logoData}" alt="Logo Toko" />` : ''}
    <div class="store-name">${escapeHtml(store.storeName || 'JongkoPOS')}</div>
    ${store.address ? `<div class="muted">${escapeHtml(store.address)}</div>` : ''}
    ${store.phone ? `<div class="muted">Telp: ${escapeHtml(store.phone)}</div>` : ''}
  </div>

  ${isCopy ? '<div class="banner">*** COPY / CETAK ULANG ***</div>' : ''}
  ${tx.status === 'VOID' ? '<div class="banner">*** VOID / DIBATALKAN ***</div>' : ''}

  <div class="divider"></div>
  <div class="row meta"><span>No. Nota</span><span class="bold">${escapeHtml(tx.invoiceNo)}</span></div>
  <div class="row meta"><span>Tanggal</span><span>${escapeHtml(formatReceiptDate(tx.createdAt))}</span></div>
  <div class="row meta"><span>Kasir</span><span>${escapeHtml(tx.cashierName)}</span></div>
  <div class="divider"></div>

  ${itemRowsHtml}

  <div class="divider"></div>
  <div class="row"><span>Subtotal</span><span>${formatCurrencyPlain(tx.subtotal)}</span></div>
  ${
    tx.discount > 0
      ? `<div class="row"><span>Diskon</span><span>-${formatCurrencyPlain(tx.discount)}</span></div>`
      : ''
  }
  <div class="row total-row"><span>TOTAL</span><span>${formatCurrencyPlain(tx.total)}</span></div>
  <div class="row"><span>Bayar (${escapeHtml(tx.paymentMethod)})</span><span>${formatCurrencyPlain(tx.paidAmount)}</span></div>
  <div class="row"><span>Kembali</span><span class="bold">${formatCurrencyPlain(tx.changeAmount)}</span></div>
  <div class="divider"></div>

  <div class="footer">${escapeHtml(store.receiptFooter || 'Terima kasih telah berbelanja!')}</div>
</body>
</html>`
}

async function createHiddenReceiptWindow(
  html: string,
  paperWidth: '58mm' | '80mm'
): Promise<BrowserWindow> {
  const win = new BrowserWindow({
    show: false,
    width: paperWidth === '80mm' ? 380 : 280,
    height: 680,
    webPreferences: {
      sandbox: true
    }
  })

  await new Promise<void>((resolve, reject) => {
    win.webContents.once('did-finish-load', () => resolve())
    win.webContents.once('did-fail-load', (_e, _code, desc) => {
      reject(new Error(`Gagal menyiapkan pratinjau cetak: ${desc}`))
    })
    void win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)
  })

  return win
}

async function executeSilentOrDialogPrint(win: BrowserWindow, printerName: string): Promise<void> {
  const trimmedPrinter = printerName.trim()
  const silent = trimmedPrinter.length > 0

  await new Promise<void>((resolve, reject) => {
    win.webContents.print(
      {
        silent,
        deviceName: silent ? trimmedPrinter : undefined,
        printBackground: true,
        margins: { marginType: 'none' }
      },
      (success, failureReason) => {
        if (!success) {
          if (failureReason === 'cancelled') {
            reject(new Error('Pencetakan dibatalkan oleh pengguna.'))
          } else {
            reject(new Error(`Gagal mencetak struk: ${failureReason || 'Kesalahan printer'}`))
          }
          return
        }
        resolve()
      }
    )
  })
}

export async function listPrinters(sender: WebContents): Promise<PrinterInfo[]> {
  requireAuth()
  const printers = await sender.getPrintersAsync()
  return printers.map((p) => ({
    name: p.name,
    displayName: p.displayName || p.name,
    description: p.description || ''
  }))
}

export async function printReceipt(payload: PrintReceiptPayload): Promise<void> {
  requireAuth()
  const tx = getTransactionDetail(payload.transactionId)
  const store = getStoreSettings()
  const html = buildReceiptHtml(tx, store, Boolean(payload.isCopy))

  let win: BrowserWindow | null = null
  try {
    win = await createHiddenReceiptWindow(html, store.paperWidth)
    await executeSilentOrDialogPrint(win, store.printerName)
  } finally {
    if (win && !win.isDestroyed()) {
      win.destroy()
    }
  }
}

export async function saveReceiptPdf(
  payload: PrintReceiptPayload,
  parentWindow: BrowserWindow | null
): Promise<SavePdfResult> {
  requireAuth()
  const tx = getTransactionDetail(payload.transactionId)
  const store = getStoreSettings()
  const html = buildReceiptHtml(tx, store, Boolean(payload.isCopy))

  const dialogOptions: Electron.SaveDialogOptions = {
    title: 'Simpan Struk sebagai PDF',
    defaultPath: `${tx.invoiceNo}.pdf`,
    filters: [{ name: 'Dokumen PDF', extensions: ['pdf'] }]
  }

  const saveDialog = parentWindow
    ? await dialog.showSaveDialog(parentWindow, dialogOptions)
    : await dialog.showSaveDialog(dialogOptions)

  if (saveDialog.canceled || !saveDialog.filePath) {
    return { saved: false, filePath: null }
  }

  let win: BrowserWindow | null = null
  try {
    win = await createHiddenReceiptWindow(html, store.paperWidth)
    const contentHeightPx = Number(
      await win.webContents.executeJavaScript('document.body.scrollHeight')
    )
    const widthInches = store.paperWidth === '80mm' ? 80 / 25.4 : 58 / 25.4
    const heightInches = Math.max(3.5, (contentHeightPx + 24) / 96)

    const pdfBuffer = await win.webContents.printToPDF({
      printBackground: true,
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
      pageSize: {
        width: widthInches,
        height: heightInches
      }
    })

    fs.writeFileSync(saveDialog.filePath, pdfBuffer)
    return { saved: true, filePath: saveDialog.filePath }
  } finally {
    if (win && !win.isDestroyed()) {
      win.destroy()
    }
  }
}

export async function testPrintReceipt(
  draftSettings?: Partial<UpdateStoreSettingsPayload>
): Promise<void> {
  const admin = requireAdmin()
  const saved = getStoreSettings()

  const effectiveStore: StoreSettings = {
    ...saved,
    storeName: draftSettings?.storeName?.trim() || saved.storeName,
    address: draftSettings?.address !== undefined ? draftSettings.address.trim() : saved.address,
    phone: draftSettings?.phone !== undefined ? draftSettings.phone.trim() : saved.phone,
    receiptFooter:
      draftSettings?.receiptFooter !== undefined
        ? draftSettings.receiptFooter.trim() || 'Terima kasih telah berbelanja!'
        : saved.receiptFooter,
    printerName:
      draftSettings?.printerName !== undefined
        ? draftSettings.printerName.trim()
        : saved.printerName,
    paperWidth:
      draftSettings?.paperWidth === '80mm' || draftSettings?.paperWidth === '58mm'
        ? draftSettings.paperWidth
        : saved.paperWidth,
    logoData: draftSettings?.logoData !== undefined ? draftSettings.logoData : saved.logoData,
    showLogoOnReceipt:
      draftSettings?.showLogoOnReceipt !== undefined
        ? draftSettings.showLogoOnReceipt
        : saved.showLogoOnReceipt
  }

  const sampleTx: TransactionDetail = {
    id: 0,
    invoiceNo: 'TEST-PRINT-001',
    shiftId: 0,
    userId: admin.id,
    cashierName: admin.fullName,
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
        productNameSnapshot: 'Minyak Goreng 1L (Tes Cetak)',
        costPriceSnapshot: 12000,
        sellPriceSnapshot: 14500,
        qty: 1,
        discount: 0,
        subtotal: 14500
      }
    ]
  }

  const html = buildReceiptHtml(sampleTx, effectiveStore, false)
  let win: BrowserWindow | null = null
  try {
    win = await createHiddenReceiptWindow(html, effectiveStore.paperWidth)
    await executeSilentOrDialogPrint(win, effectiveStore.printerName)
  } finally {
    if (win && !win.isDestroyed()) {
      win.destroy()
    }
  }
}
