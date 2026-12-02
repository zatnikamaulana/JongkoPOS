import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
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

const api = {
  db: {
    getStatus: (): Promise<DatabaseStatus> => ipcRenderer.invoke('db:status')
  },
  auth: {
    getBootstrapState: (): Promise<BootstrapState> => ipcRenderer.invoke('auth:bootstrap'),
    setupInitial: (payload: SetupInitialPayload): Promise<AuthSessionResult> =>
      ipcRenderer.invoke('auth:setup-initial', payload),
    login: (payload: LoginPayload): Promise<AuthSessionResult> =>
      ipcRenderer.invoke('auth:login', payload),
    logout: (): Promise<void> => ipcRenderer.invoke('auth:logout'),
    verifyAdminPin: (payload: AdminApprovalPayload): Promise<AdminVerifyResult> =>
      ipcRenderer.invoke('auth:verifyAdminPin', payload)
  },
  users: {
    list: (): Promise<SafeUser[]> => ipcRenderer.invoke('users:list'),
    create: (payload: CreateUserPayload): Promise<SafeUser> =>
      ipcRenderer.invoke('users:create', payload),
    updatePassword: (payload: UpdatePasswordPayload): Promise<void> =>
      ipcRenderer.invoke('users:update-password', payload),
    toggleActive: (payload: ToggleUserActivePayload): Promise<SafeUser> =>
      ipcRenderer.invoke('users:toggle-active', payload)
  },
  categories: {
    list: (): Promise<Category[]> => ipcRenderer.invoke('categories:list'),
    create: (name: string): Promise<Category> => ipcRenderer.invoke('categories:create', name),
    update: (id: number, name: string): Promise<Category> =>
      ipcRenderer.invoke('categories:update', id, name),
    delete: (id: number): Promise<void> => ipcRenderer.invoke('categories:delete', id)
  },
  products: {
    list: (filter?: ProductListFilter): Promise<Product[]> =>
      ipcRenderer.invoke('products:list', filter),
    create: (payload: CreateProductPayload): Promise<Product> =>
      ipcRenderer.invoke('products:create', payload),
    update: (payload: UpdateProductPayload): Promise<Product> =>
      ipcRenderer.invoke('products:update', payload),
    archive: (id: number): Promise<void> => ipcRenderer.invoke('products:archive', id),
    adjustStock: (payload: AdjustStockPayload): Promise<Product> =>
      ipcRenderer.invoke('products:adjust-stock', payload),
    listStockMovements: (productId: number): Promise<StockMovement[]> =>
      ipcRenderer.invoke('products:stock-movements', productId),
    seedSample: (): Promise<SeedProductsResult> => ipcRenderer.invoke('products:seed-sample')
  },
  shifts: {
    getActive: (): Promise<ActiveShiftSummary | null> => ipcRenderer.invoke('shifts:active'),
    open: (payload: OpenShiftPayload): Promise<ActiveShiftSummary> =>
      ipcRenderer.invoke('shifts:open', payload),
    close: (payload: CloseShiftPayload): Promise<ShiftHistoryItem> =>
      ipcRenderer.invoke('shifts:close', payload),
    listHistory: (): Promise<ShiftHistoryItem[]> => ipcRenderer.invoke('shifts:history')
  },
  transactions: {
    checkout: (payload: CheckoutPayload): Promise<TransactionDetail> =>
      ipcRenderer.invoke('transactions:checkout', payload),
    list: (filter?: TransactionHistoryFilter): Promise<TransactionSummary[]> =>
      ipcRenderer.invoke('transactions:list', filter),
    getDetail: (transactionId: number): Promise<TransactionDetail> =>
      ipcRenderer.invoke('transactions:detail', transactionId),
    void: (payload: VoidTransactionPayload): Promise<TransactionDetail> =>
      ipcRenderer.invoke('transactions:void', payload)
  },
  held: {
    list: (): Promise<HeldTransaction[]> => ipcRenderer.invoke('held:list'),
    create: (payload: HoldTransactionPayload): Promise<HeldTransaction> =>
      ipcRenderer.invoke('held:create', payload),
    resume: (id: number): Promise<ResumedHeldCart> => ipcRenderer.invoke('held:resume', id),
    delete: (id: number): Promise<void> => ipcRenderer.invoke('held:delete', id)
  },
  settings: {
    get: (): Promise<StoreSettings> => ipcRenderer.invoke('settings:get'),
    update: (payload: UpdateStoreSettingsPayload): Promise<StoreSettings> =>
      ipcRenderer.invoke('settings:update', payload)
  },
  printer: {
    list: (): Promise<PrinterInfo[]> => ipcRenderer.invoke('printer:list'),
    printReceipt: (payload: PrintReceiptPayload): Promise<void> =>
      ipcRenderer.invoke('printer:printReceipt', payload),
    savePdf: (payload: PrintReceiptPayload): Promise<SavePdfResult> =>
      ipcRenderer.invoke('printer:savePdf', payload),
    testPrint: (draftSettings?: Partial<UpdateStoreSettingsPayload>): Promise<void> =>
      ipcRenderer.invoke('printer:testPrint', draftSettings)
  },
  reports: {
    getDashboard: (): Promise<DashboardData> => ipcRenderer.invoke('reports:dashboard'),
    getSales: (filter: SalesReportFilter): Promise<SalesReport> =>
      ipcRenderer.invoke('reports:sales', filter),
    exportCsv: (filter: SalesReportFilter): Promise<ExportFileResult> =>
      ipcRenderer.invoke('reports:exportCsv', filter),
    exportPdf: (filter: SalesReportFilter): Promise<ExportFileResult> =>
      ipcRenderer.invoke('reports:exportPdf', filter)
  },
  backup: {
    manual: (): Promise<ExportFileResult> => ipcRenderer.invoke('backup:manual'),
    getStatus: (): Promise<BackupStatus> => ipcRenderer.invoke('backup:status'),
    openAutoBackupFolder: (): Promise<void> => ipcRenderer.invoke('backup:openAutoBackupFolder'),
    restore: (): Promise<RestoreResult> => ipcRenderer.invoke('backup:restore')
  }
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
