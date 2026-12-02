import { ElectronAPI } from '@electron-toolkit/preload'
import type {
  ActiveShiftSummary,
  AdjustStockPayload,
  AdminApprovalPayload,
  AdminVerifyResult,
  AuthSessionResult,
  BackupStatus,
  BootstrapState,
  Category,
  CheckoutPayload,
  CloseShiftPayload,
  CreateProductPayload,
  CreateUserPayload,
  DashboardData,
  ExportFileResult,
  HeldTransaction,
  HoldTransactionPayload,
  LoginPayload,
  OpenShiftPayload,
  PrinterInfo,
  PrintReceiptPayload,
  Product,
  ProductListFilter,
  RestoreResult,
  ResumedHeldCart,
  SafeUser,
  SalesReport,
  SalesReportFilter,
  SavePdfResult,
  SeedProductsResult,
  SetupInitialPayload,
  ShiftHistoryItem,
  StockMovement,
  StoreSettings,
  ToggleUserActivePayload,
  TransactionDetail,
  TransactionHistoryFilter,
  TransactionSummary,
  UpdatePasswordPayload,
  UpdateProductPayload,
  UpdateStoreSettingsPayload,
  VoidTransactionPayload
} from '../shared/types'

export interface DatabaseStatus {
  connected: boolean
  dbPath: string
  journalMode: string
  foreignKeys: boolean
  tables: string[]
}

export interface KasirApi {
  db: {
    getStatus: () => Promise<DatabaseStatus>
  }
  auth: {
    getBootstrapState: () => Promise<BootstrapState>
    setupInitial: (payload: SetupInitialPayload) => Promise<AuthSessionResult>
    login: (payload: LoginPayload) => Promise<AuthSessionResult>
    logout: () => Promise<void>
    verifyAdminPin: (payload: AdminApprovalPayload) => Promise<AdminVerifyResult>
  }
  users: {
    list: () => Promise<SafeUser[]>
    create: (payload: CreateUserPayload) => Promise<SafeUser>
    updatePassword: (payload: UpdatePasswordPayload) => Promise<void>
    toggleActive: (payload: ToggleUserActivePayload) => Promise<SafeUser>
  }
  categories: {
    list: () => Promise<Category[]>
    create: (name: string) => Promise<Category>
    update: (id: number, name: string) => Promise<Category>
    delete: (id: number) => Promise<void>
  }
  products: {
    list: (filter?: ProductListFilter) => Promise<Product[]>
    create: (payload: CreateProductPayload) => Promise<Product>
    update: (payload: UpdateProductPayload) => Promise<Product>
    archive: (id: number) => Promise<void>
    adjustStock: (payload: AdjustStockPayload) => Promise<Product>
    listStockMovements: (productId: number) => Promise<StockMovement[]>
    seedSample: () => Promise<SeedProductsResult>
  }
  shifts: {
    getActive: () => Promise<ActiveShiftSummary | null>
    open: (payload: OpenShiftPayload) => Promise<ActiveShiftSummary>
    close: (payload: CloseShiftPayload) => Promise<ShiftHistoryItem>
    listHistory: () => Promise<ShiftHistoryItem[]>
  }
  transactions: {
    checkout: (payload: CheckoutPayload) => Promise<TransactionDetail>
    list: (filter?: TransactionHistoryFilter) => Promise<TransactionSummary[]>
    getDetail: (transactionId: number) => Promise<TransactionDetail>
    void: (payload: VoidTransactionPayload) => Promise<TransactionDetail>
  }
  held: {
    list: () => Promise<HeldTransaction[]>
    create: (payload: HoldTransactionPayload) => Promise<HeldTransaction>
    resume: (id: number) => Promise<ResumedHeldCart>
    delete: (id: number) => Promise<void>
  }
  settings: {
    get: () => Promise<StoreSettings>
    update: (payload: UpdateStoreSettingsPayload) => Promise<StoreSettings>
  }
  printer: {
    list: () => Promise<PrinterInfo[]>
    printReceipt: (payload: PrintReceiptPayload) => Promise<void>
    savePdf: (payload: PrintReceiptPayload) => Promise<SavePdfResult>
    testPrint: (draftSettings?: Partial<UpdateStoreSettingsPayload>) => Promise<void>
  }
  reports: {
    getDashboard: () => Promise<DashboardData>
    getSales: (filter: SalesReportFilter) => Promise<SalesReport>
    exportCsv: (filter: SalesReportFilter) => Promise<ExportFileResult>
    exportPdf: (filter: SalesReportFilter) => Promise<ExportFileResult>
  }
  backup: {
    manual: () => Promise<ExportFileResult>
    getStatus: () => Promise<BackupStatus>
    openAutoBackupFolder: () => Promise<void>
    restore: () => Promise<RestoreResult>
  }
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: KasirApi
  }
}
