export type UserRole = 'admin' | 'kasir'

export interface SafeUser {
  id: number
  username: string
  fullName: string
  role: UserRole
  isActive: boolean
  createdAt: string
}

export interface StoreSettings {
  id: number
  storeName: string
  address: string
  phone: string
  receiptFooter: string
  printerName: string
  paperWidth: '58mm' | '80mm'
  autoPrint: boolean
  logoData: string | null
  showLogoOnReceipt: boolean
}

export interface UpdateStoreSettingsPayload {
  storeName: string
  address: string
  phone: string
  receiptFooter: string
  printerName: string
  paperWidth: '58mm' | '80mm'
  autoPrint: boolean
  logoData: string | null
  showLogoOnReceipt: boolean
}

export interface PrinterInfo {
  name: string
  displayName: string
  description: string
}

export interface PrintReceiptPayload {
  transactionId: number
  isCopy?: boolean
}

export interface SavePdfResult {
  saved: boolean
  filePath: string | null
}

export interface BootstrapState {
  needsSetup: boolean
  currentUser: SafeUser | null
  storeSettings: StoreSettings | null
}

export interface SetupInitialPayload {
  storeName: string
  address: string
  phone: string
  fullName: string
  username: string
  password: string
  confirmPassword: string
}

export interface LoginPayload {
  username: string
  password: string
}

export interface AuthSessionResult {
  user: SafeUser
  storeSettings: StoreSettings | null
}

export interface CreateUserPayload {
  username: string
  fullName: string
  password: string
  role: UserRole
}

export interface UpdatePasswordPayload {
  userId: number
  newPassword: string
}

export interface ToggleUserActivePayload {
  userId: number
  isActive: boolean
}

export interface Category {
  id: number
  name: string
  productCount: number
  createdAt: string
}

export interface Product {
  id: number
  sku: string
  barcode: string | null
  name: string
  categoryId: number | null
  categoryName: string | null
  unit: string
  costPrice: number | null
  sellPrice: number
  stock: number
  minStock: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface ProductListFilter {
  search?: string
  categoryId?: number | null
  lowStockOnly?: boolean
}

export interface CreateProductPayload {
  sku: string
  barcode?: string
  name: string
  categoryId?: number | null
  unit: string
  costPrice: number
  sellPrice: number
  stock: number
  minStock: number
}

export interface UpdateProductPayload {
  id: number
  sku: string
  barcode?: string
  name: string
  categoryId?: number | null
  unit: string
  costPrice: number
  sellPrice: number
  minStock: number
}

export type StockAdjustmentMode = 'IN' | 'ADJUST_SUB' | 'ADJUST_OPNAME'

export interface AdjustStockPayload {
  productId: number
  mode: StockAdjustmentMode
  quantity: number
  note: string
}

export type StockMovementType = 'IN' | 'OUT' | 'ADJUST' | 'VOID'

export interface StockMovement {
  id: number
  productId: number
  userId: number | null
  userName: string | null
  type: StockMovementType
  qtyChange: number
  note: string
  createdAt: string
}

export interface SeedProductsResult {
  insertedCount: number
  skippedCount: number
}

export interface ActiveShiftSummary {
  id: number
  userId: number
  userFullName: string
  username: string
  isOwnedByCurrentUser: boolean
  openedAt: string
  openingCash: number
  transactionCount: number
  cashSales: number
  nonCashSales: number
  expectedCash: number
  notes: string
}

export interface ShiftHistoryItem {
  id: number
  userId: number
  userFullName: string
  username: string
  openedAt: string
  closedAt: string | null
  openingCash: number
  closingCash: number | null
  expectedCash: number | null
  difference: number | null
  cashSales: number
  nonCashSales: number
  transactionCount: number
  notes: string
}

export interface OpenShiftPayload {
  openingCash: number
  notes?: string
}

export interface CloseShiftPayload {
  shiftId: number
  closingCash: number
  notes?: string
}

export type PaymentMethod = 'Tunai' | 'QRIS' | 'Transfer Bank' | 'Kartu Debit'
export type DiscountType = 'amount' | 'percent'

export interface AdminApprovalPayload {
  username: string
  password: string
}

export interface AdminVerifyResult {
  authorized: boolean
  adminUser: SafeUser
}

export interface CheckoutItemPayload {
  productId: number
  qty: number
  discountType?: DiscountType
  discountValue?: number
}

export interface CheckoutPayload {
  shiftId: number
  items: CheckoutItemPayload[]
  discountType: DiscountType
  discountValue: number
  paymentMethod: PaymentMethod
  paidAmount: number
  adminApproval?: AdminApprovalPayload
}

export interface TransactionItemDetail {
  id: number
  transactionId: number
  productId: number
  productNameSnapshot: string
  costPriceSnapshot: number
  sellPriceSnapshot: number
  qty: number
  discount: number
  subtotal: number
}

export interface TransactionDetail {
  id: number
  invoiceNo: string
  shiftId: number
  userId: number
  cashierName: string
  subtotal: number
  discount: number
  total: number
  paymentMethod: PaymentMethod
  paidAmount: number
  changeAmount: number
  status: 'COMPLETED' | 'VOID'
  voidReason: string
  voidedBy: number | null
  voidedByName: string | null
  voidedAt: string | null
  createdAt: string
  items: TransactionItemDetail[]
}

export interface TransactionSummary {
  id: number
  invoiceNo: string
  shiftId: number
  userId: number
  cashierName: string
  total: number
  paymentMethod: PaymentMethod
  status: 'COMPLETED' | 'VOID'
  itemCount: number
  createdAt: string
}

export interface TransactionHistoryFilter {
  search?: string
  startDate?: string
  endDate?: string
  status?: 'ALL' | 'COMPLETED' | 'VOID'
}

export interface VoidTransactionPayload {
  transactionId: number
  reason: string
  adminApproval?: AdminApprovalPayload
}

export interface HoldCartItemPayload {
  productId: number
  qty: number
}

export interface HoldTransactionPayload {
  customerNote: string
  items: HoldCartItemPayload[]
  discountType: DiscountType
  discountValue: number
}

export interface HeldTransaction {
  id: number
  userId: number
  cashierName: string
  customerNote: string
  itemCount: number
  estimatedTotal: number
  createdAt: string
}

export interface ResumedHeldCart {
  customerNote: string
  items: Array<{
    product: Product
    qty: number
  }>
  discountType: DiscountType
  discountValue: number
  warnings: string[]
}

export interface TopProductMetric {
  productId: number
  productName: string
  unit: string
  totalQty: number
  totalRevenue: number
  totalCogs: number
  grossProfit: number
}

export interface LowStockProductItem {
  id: number
  sku: string
  name: string
  unit: string
  stock: number
  minStock: number
}

export interface DashboardData {
  todayDate: string
  todayRevenue: number
  todayTransactions: number
  todayGrossProfit: number | null
  lowStockCount: number
  topProducts7Days: TopProductMetric[]
  lowStockProducts: LowStockProductItem[]
}

export interface SalesReportFilter {
  startDate: string
  endDate: string
}

export interface PaymentMethodSummary {
  paymentMethod: PaymentMethod
  transactionCount: number
  totalAmount: number
  percentage: number
}

export interface DailySalesRow {
  date: string
  transactionCount: number
  totalRevenue: number
  totalDiscount: number
  totalCogs: number
  grossProfit: number
}

export interface SalesReport {
  startDate: string
  endDate: string
  summary: {
    totalRevenue: number
    transactionCount: number
    totalDiscount: number
    totalCogs: number
    grossProfit: number
    marginPercent: number
  }
  byPaymentMethod: PaymentMethodSummary[]
  dailyBreakdown: DailySalesRow[]
  topProducts: TopProductMetric[]
}

export interface ExportFileResult {
  saved: boolean
  filePath: string | null
}

export interface AutoBackupFileInfo {
  fileName: string
  filePath: string
  sizeBytes: number
  createdAt: string
}

export interface BackupStatus {
  dbPath: string
  autoBackupDir: string
  lastManualBackupAt: string | null
  needsBackupReminder: boolean
  autoBackups: AutoBackupFileInfo[]
}

export interface RestoreResult {
  restored: boolean
  canceled: boolean
  emergencyBackupPath?: string
}
