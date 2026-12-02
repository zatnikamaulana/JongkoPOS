import { BrowserWindow, dialog } from 'electron'
import fs from 'node:fs'
import { requireAdmin, requireAuth } from './auth'
import { getDatabase } from './db'
import { getStoreSettings } from './settings'
import type {
  DailySalesRow,
  DashboardData,
  ExportFileResult,
  LowStockProductItem,
  PaymentMethod,
  PaymentMethodSummary,
  SalesReport,
  SalesReportFilter,
  StoreSettings,
  TopProductMetric
} from '../shared/types'

function formatLocalDateYmd(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function validateDateRange(filter: SalesReportFilter): { startDate: string; endDate: string } {
  const startDate = (filter.startDate ?? '').trim()
  const endDate = (filter.endDate ?? '').trim()
  const datePattern = /^\d{4}-\d{2}-\d{2}$/

  if (!datePattern.test(startDate) || !datePattern.test(endDate)) {
    throw new Error('Format tanggal laporan harus YYYY-MM-DD.')
  }
  if (startDate > endDate) {
    throw new Error('Tanggal awal tidak boleh melebihi tanggal akhir.')
  }

  return { startDate, endDate }
}

function formatDateTimeRange(
  startDate: string,
  endDate: string
): { startDt: string; endDt: string } {
  return {
    startDt: `${startDate} 00:00:00`,
    endDt: `${endDate} 23:59:59`
  }
}

export function getDashboardData(): DashboardData {
  const currentUser = requireAuth()
  const db = getDatabase()

  const now = new Date()
  const todayDate = formatLocalDateYmd(now)
  const sevenDaysStartObj = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6)
  const sevenDaysStart = formatLocalDateYmd(sevenDaysStartObj)

  const { startDt: todayStart, endDt: todayEnd } = formatDateTimeRange(todayDate, todayDate)
  const { startDt: weekStart, endDt: weekEnd } = formatDateTimeRange(sevenDaysStart, todayDate)

  const todayHeader = db
    .prepare(
      `SELECT
         COUNT(*) AS transaction_count,
         COALESCE(SUM(total), 0) AS total_revenue
       FROM transactions
       WHERE status = 'COMPLETED'
         AND created_at >= ? AND created_at <= ?`
    )
    .get(todayStart, todayEnd) as { transaction_count: number; total_revenue: number }

  const todayRevenue = Number(todayHeader.total_revenue ?? 0)
  const todayTransactions = Number(todayHeader.transaction_count ?? 0)

  let todayGrossProfit: number | null = null
  if (currentUser.role === 'admin') {
    const cogsRow = db
      .prepare(
        `SELECT COALESCE(SUM(ti.cost_price_snapshot * ti.qty), 0) AS total_cogs
         FROM transaction_items ti
         JOIN transactions t ON t.id = ti.transaction_id
         WHERE t.status = 'COMPLETED'
           AND t.created_at >= ? AND t.created_at <= ?`
      )
      .get(todayStart, todayEnd) as { total_cogs: number }

    todayGrossProfit = todayRevenue - Number(cogsRow.total_cogs ?? 0)
  }

  const lowStockCountRow = db
    .prepare(
      `SELECT COUNT(*) AS total
       FROM products
       WHERE is_active = 1 AND stock <= min_stock`
    )
    .get() as { total: number }

  const topProductRows = db
    .prepare(
      `SELECT
         ti.product_id,
         MAX(ti.product_name_snapshot) AS product_name,
         COALESCE(p.unit, 'pcs') AS unit,
         COALESCE(SUM(ti.qty), 0) AS total_qty,
         COALESCE(SUM(ti.subtotal), 0) AS total_revenue,
         COALESCE(SUM(ti.cost_price_snapshot * ti.qty), 0) AS total_cogs
       FROM transaction_items ti
       JOIN transactions t ON t.id = ti.transaction_id
       LEFT JOIN products p ON p.id = ti.product_id
       WHERE t.status = 'COMPLETED'
         AND t.created_at >= ? AND t.created_at <= ?
       GROUP BY ti.product_id
       ORDER BY total_qty DESC, total_revenue DESC
       LIMIT 5`
    )
    .all(weekStart, weekEnd) as Array<{
    product_id: number
    product_name: string
    unit: string
    total_qty: number
    total_revenue: number
    total_cogs: number
  }>

  const topProducts7Days: TopProductMetric[] = topProductRows.map((row) => {
    const revenue = Number(row.total_revenue ?? 0)
    const cogs = currentUser.role === 'admin' ? Number(row.total_cogs ?? 0) : 0
    return {
      productId: row.product_id,
      productName: row.product_name,
      unit: row.unit,
      totalQty: Number(row.total_qty ?? 0),
      totalRevenue: revenue,
      totalCogs: cogs,
      grossProfit: currentUser.role === 'admin' ? revenue - cogs : 0
    }
  })

  const lowStockRows = db
    .prepare(
      `SELECT id, sku, name, unit, stock, min_stock
       FROM products
       WHERE is_active = 1 AND stock <= min_stock
       ORDER BY stock ASC, name COLLATE NOCASE ASC
       LIMIT 10`
    )
    .all() as Array<{
    id: number
    sku: string
    name: string
    unit: string
    stock: number
    min_stock: number
  }>

  const lowStockProducts: LowStockProductItem[] = lowStockRows.map((row) => ({
    id: row.id,
    sku: row.sku,
    name: row.name,
    unit: row.unit,
    stock: row.stock,
    minStock: row.min_stock
  }))

  return {
    todayDate,
    todayRevenue,
    todayTransactions,
    todayGrossProfit,
    lowStockCount: Number(lowStockCountRow.total ?? 0),
    topProducts7Days,
    lowStockProducts
  }
}

export function getSalesReport(filter: SalesReportFilter): SalesReport {
  requireAdmin()
  const { startDate, endDate } = validateDateRange(filter)
  const { startDt, endDt } = formatDateTimeRange(startDate, endDate)
  const db = getDatabase()

  const summaryHeader = db
    .prepare(
      `SELECT
         COUNT(*) AS transaction_count,
         COALESCE(SUM(total), 0) AS total_revenue,
         COALESCE(SUM(discount), 0) AS total_discount
       FROM transactions
       WHERE status = 'COMPLETED'
         AND created_at >= ? AND created_at <= ?`
    )
    .get(startDt, endDt) as {
    transaction_count: number
    total_revenue: number
    total_discount: number
  }

  const summaryCogsRow = db
    .prepare(
      `SELECT COALESCE(SUM(ti.cost_price_snapshot * ti.qty), 0) AS total_cogs
       FROM transaction_items ti
       JOIN transactions t ON t.id = ti.transaction_id
       WHERE t.status = 'COMPLETED'
         AND t.created_at >= ? AND t.created_at <= ?`
    )
    .get(startDt, endDt) as { total_cogs: number }

  const totalRevenue = Number(summaryHeader.total_revenue ?? 0)
  const transactionCount = Number(summaryHeader.transaction_count ?? 0)
  const totalDiscount = Number(summaryHeader.total_discount ?? 0)
  const totalCogs = Number(summaryCogsRow.total_cogs ?? 0)
  const grossProfit = totalRevenue - totalCogs
  const marginPercent = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0

  const paymentRows = db
    .prepare(
      `SELECT
         payment_method,
         COUNT(*) AS transaction_count,
         COALESCE(SUM(total), 0) AS total_amount
       FROM transactions
       WHERE status = 'COMPLETED'
         AND created_at >= ? AND created_at <= ?
       GROUP BY payment_method
       ORDER BY total_amount DESC`
    )
    .all(startDt, endDt) as Array<{
    payment_method: PaymentMethod
    transaction_count: number
    total_amount: number
  }>

  const byPaymentMethod: PaymentMethodSummary[] = paymentRows.map((row) => {
    const amount = Number(row.total_amount ?? 0)
    return {
      paymentMethod: row.payment_method,
      transactionCount: Number(row.transaction_count ?? 0),
      totalAmount: amount,
      percentage: totalRevenue > 0 ? (amount / totalRevenue) * 100 : 0
    }
  })

  const dailyRows = db
    .prepare(
      `SELECT
         date(t.created_at) AS tx_date,
         COUNT(*) AS transaction_count,
         COALESCE(SUM(t.total), 0) AS total_revenue,
         COALESCE(SUM(t.discount), 0) AS total_discount,
         COALESCE(SUM(COALESCE(cogs.tx_cogs, 0)), 0) AS total_cogs
       FROM transactions t
       LEFT JOIN (
         SELECT transaction_id, SUM(cost_price_snapshot * qty) AS tx_cogs
         FROM transaction_items
         GROUP BY transaction_id
       ) cogs ON cogs.transaction_id = t.id
       WHERE t.status = 'COMPLETED'
         AND t.created_at >= ? AND t.created_at <= ?
       GROUP BY date(t.created_at)
       ORDER BY tx_date ASC`
    )
    .all(startDt, endDt) as Array<{
    tx_date: string
    transaction_count: number
    total_revenue: number
    total_discount: number
    total_cogs: number
  }>

  const dailyBreakdown: DailySalesRow[] = dailyRows.map((row) => {
    const rev = Number(row.total_revenue ?? 0)
    const cogs = Number(row.total_cogs ?? 0)
    return {
      date: row.tx_date,
      transactionCount: Number(row.transaction_count ?? 0),
      totalRevenue: rev,
      totalDiscount: Number(row.total_discount ?? 0),
      totalCogs: cogs,
      grossProfit: rev - cogs
    }
  })

  const topProductRows = db
    .prepare(
      `SELECT
         ti.product_id,
         MAX(ti.product_name_snapshot) AS product_name,
         COALESCE(p.unit, 'pcs') AS unit,
         COALESCE(SUM(ti.qty), 0) AS total_qty,
         COALESCE(SUM(ti.subtotal), 0) AS total_revenue,
         COALESCE(SUM(ti.cost_price_snapshot * ti.qty), 0) AS total_cogs
       FROM transaction_items ti
       JOIN transactions t ON t.id = ti.transaction_id
       LEFT JOIN products p ON p.id = ti.product_id
       WHERE t.status = 'COMPLETED'
         AND t.created_at >= ? AND t.created_at <= ?
       GROUP BY ti.product_id
       ORDER BY total_qty DESC, total_revenue DESC
       LIMIT 10`
    )
    .all(startDt, endDt) as Array<{
    product_id: number
    product_name: string
    unit: string
    total_qty: number
    total_revenue: number
    total_cogs: number
  }>

  const topProducts: TopProductMetric[] = topProductRows.map((row) => {
    const rev = Number(row.total_revenue ?? 0)
    const cogs = Number(row.total_cogs ?? 0)
    return {
      productId: row.product_id,
      productName: row.product_name,
      unit: row.unit,
      totalQty: Number(row.total_qty ?? 0),
      totalRevenue: rev,
      totalCogs: cogs,
      grossProfit: rev - cogs
    }
  })

  return {
    startDate,
    endDate,
    summary: {
      totalRevenue,
      transactionCount,
      totalDiscount,
      totalCogs,
      grossProfit,
      marginPercent
    },
    byPaymentMethod,
    dailyBreakdown,
    topProducts
  }
}

function csvCell(value: string | number): string {
  const str = String(value)
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

function csvRow(cells: Array<string | number>): string {
  return cells.map(csvCell).join(',')
}

export async function exportSalesCsv(
  filter: SalesReportFilter,
  parentWindow: BrowserWindow | null
): Promise<ExportFileResult> {
  requireAdmin()
  const report = getSalesReport(filter)
  const store = getStoreSettings()
  const { startDt, endDt } = formatDateTimeRange(report.startDate, report.endDate)
  const db = getDatabase()

  const transactions = db
    .prepare(
      `SELECT t.invoice_no, t.created_at, u.full_name AS cashier_name,
              t.payment_method, t.subtotal, t.discount, t.total
       FROM transactions t
       JOIN users u ON u.id = t.user_id
       WHERE t.status = 'COMPLETED'
         AND t.created_at >= ? AND t.created_at <= ?
       ORDER BY t.id ASC`
    )
    .all(startDt, endDt) as Array<{
    invoice_no: string
    created_at: string
    cashier_name: string
    payment_method: string
    subtotal: number
    discount: number
    total: number
  }>

  const defaultName = `laporan_penjualan_${report.startDate.replace(/-/g, '')}_${report.endDate.replace(/-/g, '')}.csv`
  const dialogOptions: Electron.SaveDialogOptions = {
    title: 'Ekspor Laporan Penjualan (CSV)',
    defaultPath: defaultName,
    filters: [{ name: 'File CSV (Excel)', extensions: ['csv'] }]
  }

  const saveDialog = parentWindow
    ? await dialog.showSaveDialog(parentWindow, dialogOptions)
    : await dialog.showSaveDialog(dialogOptions)

  if (saveDialog.canceled || !saveDialog.filePath) {
    return { saved: false, filePath: null }
  }

  const lines: string[] = [
    csvRow(['LAPORAN PENJUALAN & LABA RUGI']),
    csvRow(['Nama Toko', store.storeName]),
    csvRow(['Periode', `${report.startDate} s/d ${report.endDate}`]),
    '',
    csvRow(['RINGKASAN PERIODE']),
    csvRow(['Total Omzet', report.summary.totalRevenue]),
    csvRow(['Total Diskon', report.summary.totalDiscount]),
    csvRow(['Total Modal (HPP)', report.summary.totalCogs]),
    csvRow(['Total Laba Kotor', report.summary.grossProfit]),
    csvRow(['Margin Laba (%)', Number(report.summary.marginPercent.toFixed(2))]),
    csvRow(['Jumlah Transaksi', report.summary.transactionCount]),
    '',
    csvRow(['REKAP METODE PEMBAYARAN']),
    csvRow(['Metode Pembayaran', 'Jumlah Transaksi', 'Total Nominal', 'Persentase (%)']),
    ...report.byPaymentMethod.map((pm) =>
      csvRow([
        pm.paymentMethod,
        pm.transactionCount,
        pm.totalAmount,
        Number(pm.percentage.toFixed(2))
      ])
    ),
    '',
    csvRow(['REKAP PENJUALAN HARIAN']),
    csvRow([
      'Tanggal',
      'Jumlah Transaksi',
      'Total Omzet',
      'Total Diskon',
      'Total Modal (HPP)',
      'Laba Kotor'
    ]),
    ...report.dailyBreakdown.map((day) =>
      csvRow([
        day.date,
        day.transactionCount,
        day.totalRevenue,
        day.totalDiscount,
        day.totalCogs,
        day.grossProfit
      ])
    ),
    '',
    csvRow(['DAFTAR TRANSAKSI SELESAI']),
    csvRow(['Nomor Nota', 'Tanggal & Jam', 'Kasir', 'Metode Bayar', 'Subtotal', 'Diskon', 'Total']),
    ...transactions.map((tx) =>
      csvRow([
        tx.invoice_no,
        tx.created_at,
        tx.cashier_name,
        tx.payment_method,
        tx.subtotal,
        tx.discount,
        tx.total
      ])
    )
  ]

  const csvContent = `\uFEFF${lines.join('\r\n')}`
  fs.writeFileSync(saveDialog.filePath, csvContent, 'utf8')
  return { saved: true, filePath: saveDialog.filePath }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatRp(amount: number): string {
  return `Rp${new Intl.NumberFormat('id-ID').format(Math.round(Number(amount) || 0))}`
}

function buildSalesReportPdfHtml(report: SalesReport, store: StoreSettings): string {
  const hasSafeLogo =
    Boolean(store.logoData) &&
    /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(store.logoData ?? '')
  const paymentRows =
    report.byPaymentMethod.length === 0
      ? '<tr><td colspan="4" class="empty">Tidak ada transaksi pada periode ini.</td></tr>'
      : report.byPaymentMethod
          .map(
            (pm) => `
          <tr>
            <td>${escapeHtml(pm.paymentMethod)}</td>
            <td class="right">${pm.transactionCount}</td>
            <td class="right">${formatRp(pm.totalAmount)}</td>
            <td class="right">${pm.percentage.toFixed(1)}%</td>
          </tr>
        `
          )
          .join('')

  const dailyRows =
    report.dailyBreakdown.length === 0
      ? '<tr><td colspan="6" class="empty">Tidak ada transaksi harian pada periode ini.</td></tr>'
      : report.dailyBreakdown
          .map(
            (day) => `
          <tr>
            <td>${escapeHtml(day.date)}</td>
            <td class="right">${day.transactionCount}</td>
            <td class="right">${formatRp(day.totalRevenue)}</td>
            <td class="right">${formatRp(day.totalDiscount)}</td>
            <td class="right">${formatRp(day.totalCogs)}</td>
            <td class="right bold">${formatRp(day.grossProfit)}</td>
          </tr>
        `
          )
          .join('')

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Segoe UI', Arial, sans-serif;
      color: #0f172a;
      font-size: 11px;
      line-height: 1.45;
    }
    .header {
      border-bottom: 2px solid #0f172a;
      padding-bottom: 10px;
      margin-bottom: 16px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
    }
    .header-brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .store-logo {
      max-height: 48px;
      max-width: 110px;
      width: auto;
      object-fit: contain;
    }
    .store-name { font-size: 18px; font-weight: 700; }
    .store-meta { font-size: 10px; color: #475569; }
    .report-title { text-align: right; }
    .report-title h1 { font-size: 14px; font-weight: 700; text-transform: uppercase; }
    .report-title p { font-size: 10px; color: #475569; }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin-bottom: 18px;
    }
    .card {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 10px;
      background: #f8fafc;
    }
    .card-label { font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: 600; }
    .card-val { font-size: 14px; font-weight: 700; margin-top: 3px; color: #0f172a; }
    h2 {
      font-size: 12px;
      font-weight: 700;
      margin: 14px 0 6px;
      color: #0f172a;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12px;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 6px 8px;
      text-align: left;
    }
    th {
      background: #f1f5f9;
      font-size: 10px;
      font-weight: 700;
      color: #334155;
    }
    .right { text-align: right; }
    .bold { font-weight: 700; }
    .empty { text-align: center; color: #64748b; padding: 12px; }
    .footer {
      margin-top: 16px;
      font-size: 9px;
      color: #64748b;
      text-align: right;
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="header-brand">
      ${hasSafeLogo ? `<img class="store-logo" src="${store.logoData}" alt="Logo Toko" />` : ''}
      <div>
        <div class="store-name">${escapeHtml(store.storeName || 'JongkoPOS')}</div>
        ${store.address ? `<div class="store-meta">${escapeHtml(store.address)}</div>` : ''}
        ${store.phone ? `<div class="store-meta">Telp: ${escapeHtml(store.phone)}</div>` : ''}
      </div>
    </div>
    <div class="report-title">
      <h1>Laporan Penjualan &amp; Laba Rugi</h1>
      <p>Periode: ${escapeHtml(report.startDate)} s/d ${escapeHtml(report.endDate)}</p>
    </div>
  </div>

  <div class="summary-grid">
    <div class="card">
      <div class="card-label">Total Omzet</div>
      <div class="card-val">${formatRp(report.summary.totalRevenue)}</div>
    </div>
    <div class="card">
      <div class="card-label">Total Modal (HPP)</div>
      <div class="card-val">${formatRp(report.summary.totalCogs)}</div>
    </div>
    <div class="card">
      <div class="card-label">Laba Kotor (Margin ${report.summary.marginPercent.toFixed(1)}%)</div>
      <div class="card-val">${formatRp(report.summary.grossProfit)}</div>
    </div>
    <div class="card">
      <div class="card-label">Jumlah Transaksi</div>
      <div class="card-val">${report.summary.transactionCount} transaksi</div>
    </div>
    <div class="card">
      <div class="card-label">Total Diskon</div>
      <div class="card-val">${formatRp(report.summary.totalDiscount)}</div>
    </div>
    <div class="card">
      <div class="card-label">Status Data</div>
      <div class="card-val">Hanya Transaksi Selesai</div>
    </div>
  </div>

  <h2>Ringkasan Metode Pembayaran</h2>
  <table>
    <thead>
      <tr>
        <th>Metode Pembayaran</th>
        <th class="right">Transaksi</th>
        <th class="right">Total Nominal</th>
        <th class="right">Porsi</th>
      </tr>
    </thead>
    <tbody>${paymentRows}</tbody>
  </table>

  <h2>Rekap Penjualan Harian</h2>
  <table>
    <thead>
      <tr>
        <th>Tanggal</th>
        <th class="right">Transaksi</th>
        <th class="right">Omzet</th>
        <th class="right">Diskon</th>
        <th class="right">Modal (HPP)</th>
        <th class="right">Laba Kotor</th>
      </tr>
    </thead>
    <tbody>${dailyRows}</tbody>
  </table>

  <div class="footer">Dicetak dari JongkoPOS pada ${escapeHtml(new Date().toLocaleString('id-ID'))}</div>
</body>
</html>`
}

export async function exportSalesPdf(
  filter: SalesReportFilter,
  parentWindow: BrowserWindow | null
): Promise<ExportFileResult> {
  requireAdmin()
  const report = getSalesReport(filter)
  const store = getStoreSettings()

  const defaultName = `laporan_penjualan_${report.startDate.replace(/-/g, '')}_${report.endDate.replace(/-/g, '')}.pdf`
  const dialogOptions: Electron.SaveDialogOptions = {
    title: 'Ekspor Laporan Penjualan (PDF)',
    defaultPath: defaultName,
    filters: [{ name: 'Dokumen PDF', extensions: ['pdf'] }]
  }

  const saveDialog = parentWindow
    ? await dialog.showSaveDialog(parentWindow, dialogOptions)
    : await dialog.showSaveDialog(dialogOptions)

  if (saveDialog.canceled || !saveDialog.filePath) {
    return { saved: false, filePath: null }
  }

  const html = buildSalesReportPdfHtml(report, store)
  let win: BrowserWindow | null = null
  try {
    win = new BrowserWindow({
      show: false,
      width: 900,
      height: 1100,
      webPreferences: {
        sandbox: true
      }
    })

    await new Promise<void>((resolve, reject) => {
      win!.webContents.once('did-finish-load', () => resolve())
      win!.webContents.once('did-fail-load', (_e, _code, desc) => {
        reject(new Error(`Gagal menyiapkan dokumen PDF: ${desc}`))
      })
      void win!.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)
    })

    const pdfBuffer = await win.webContents.printToPDF({
      pageSize: 'A4',
      printBackground: true,
      margins: { top: 0, bottom: 0, left: 0, right: 0 }
    })

    fs.writeFileSync(saveDialog.filePath, pdfBuffer)
    return { saved: true, filePath: saveDialog.filePath }
  } finally {
    if (win && !win.isDestroyed()) {
      win.destroy()
    }
  }
}
