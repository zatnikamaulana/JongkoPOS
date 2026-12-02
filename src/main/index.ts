import { app, shell, BrowserWindow, ipcMain } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { closeDb, getDatabaseStatus, initDatabase } from './db'
import {
  getBackupStatus,
  openAutoBackupFolder,
  performManualBackup,
  restoreDatabase,
  runAutoBackup
} from './backup'
import {
  createUser,
  getBootstrapState,
  listUsers,
  login,
  logout,
  setupInitialStoreAndAdmin,
  toggleUserActive,
  updateUserPassword,
  verifyAdminAuthorization
} from './auth'
import {
  adjustStock,
  archiveProduct,
  createCategory,
  createProduct,
  deleteCategory,
  listCategories,
  listProducts,
  listStockMovements,
  seedSampleProducts,
  updateCategory,
  updateProduct
} from './products'
import { closeShift, getActiveShiftSummary, listShiftHistory, openShift } from './shifts'
import {
  checkoutTransaction,
  deleteHeldTransaction,
  getTransactionDetail,
  holdTransaction,
  listHeldTransactions,
  listTransactions,
  resumeHeldTransaction,
  voidTransaction
} from './transactions'
import { getStoreSettings, updateStoreSettings } from './settings'
import { listPrinters, printReceipt, saveReceiptPdf, testPrintReceipt } from './printer'
import { exportSalesCsv, exportSalesPdf, getDashboardData, getSalesReport } from './reports'
import type {
  AdjustStockPayload,
  AdminApprovalPayload,
  CheckoutPayload,
  CloseShiftPayload,
  CreateProductPayload,
  CreateUserPayload,
  HoldTransactionPayload,
  LoginPayload,
  OpenShiftPayload,
  PrintReceiptPayload,
  ProductListFilter,
  SalesReportFilter,
  SetupInitialPayload,
  ToggleUserActivePayload,
  TransactionHistoryFilter,
  UpdatePasswordPayload,
  UpdateProductPayload,
  UpdateStoreSettingsPayload,
  VoidTransactionPayload
} from '../shared/types'

app.setName('KasirLokal')

function registerIpcHandlers(): void {
  ipcMain.handle('db:status', () => {
    return getDatabaseStatus()
  })

  ipcMain.handle('auth:bootstrap', () => {
    return getBootstrapState()
  })

  ipcMain.handle('auth:setup-initial', (_event, payload: SetupInitialPayload) => {
    return setupInitialStoreAndAdmin(payload)
  })

  ipcMain.handle('auth:login', (_event, payload: LoginPayload) => {
    return login(payload)
  })

  ipcMain.handle('auth:logout', () => {
    logout()
  })

  ipcMain.handle('auth:verifyAdminPin', (_event, payload: AdminApprovalPayload) => {
    return verifyAdminAuthorization(payload)
  })

  ipcMain.handle('users:list', () => {
    return listUsers()
  })

  ipcMain.handle('users:create', (_event, payload: CreateUserPayload) => {
    return createUser(payload)
  })

  ipcMain.handle('users:update-password', (_event, payload: UpdatePasswordPayload) => {
    updateUserPassword(payload)
  })

  ipcMain.handle('users:toggle-active', (_event, payload: ToggleUserActivePayload) => {
    return toggleUserActive(payload)
  })

  ipcMain.handle('categories:list', () => {
    return listCategories()
  })

  ipcMain.handle('categories:create', (_event, name: string) => {
    return createCategory(name)
  })

  ipcMain.handle('categories:update', (_event, id: number, name: string) => {
    return updateCategory(id, name)
  })

  ipcMain.handle('categories:delete', (_event, id: number) => {
    deleteCategory(id)
  })

  ipcMain.handle('products:list', (_event, filter?: ProductListFilter) => {
    return listProducts(filter)
  })

  ipcMain.handle('products:create', (_event, payload: CreateProductPayload) => {
    return createProduct(payload)
  })

  ipcMain.handle('products:update', (_event, payload: UpdateProductPayload) => {
    return updateProduct(payload)
  })

  ipcMain.handle('products:archive', (_event, id: number) => {
    archiveProduct(id)
  })

  ipcMain.handle('products:adjust-stock', (_event, payload: AdjustStockPayload) => {
    return adjustStock(payload)
  })

  ipcMain.handle('products:stock-movements', (_event, productId: number) => {
    return listStockMovements(productId)
  })

  ipcMain.handle('products:seed-sample', () => {
    return seedSampleProducts()
  })

  ipcMain.handle('shifts:active', () => {
    return getActiveShiftSummary()
  })

  ipcMain.handle('shifts:open', (_event, payload: OpenShiftPayload) => {
    return openShift(payload)
  })

  ipcMain.handle('shifts:close', async (_event, payload: CloseShiftPayload) => {
    const closed = closeShift(payload)
    try {
      await runAutoBackup()
    } catch (err) {
      console.error('Auto-backup setelah tutup shift gagal:', err)
    }
    return closed
  })

  ipcMain.handle('shifts:history', () => {
    return listShiftHistory()
  })

  ipcMain.handle('transactions:checkout', (_event, payload: CheckoutPayload) => {
    return checkoutTransaction(payload)
  })

  ipcMain.handle('transactions:list', (_event, filter?: TransactionHistoryFilter) => {
    return listTransactions(filter)
  })

  ipcMain.handle('transactions:detail', (_event, transactionId: number) => {
    return getTransactionDetail(transactionId)
  })

  ipcMain.handle('transactions:void', (_event, payload: VoidTransactionPayload) => {
    return voidTransaction(payload)
  })

  ipcMain.handle('held:list', () => {
    return listHeldTransactions()
  })

  ipcMain.handle('held:create', (_event, payload: HoldTransactionPayload) => {
    return holdTransaction(payload)
  })

  ipcMain.handle('held:resume', (_event, id: number) => {
    return resumeHeldTransaction(id)
  })

  ipcMain.handle('held:delete', (_event, id: number) => {
    deleteHeldTransaction(id)
  })

  ipcMain.handle('settings:get', () => {
    return getStoreSettings()
  })

  ipcMain.handle('settings:update', (_event, payload: UpdateStoreSettingsPayload) => {
    return updateStoreSettings(payload)
  })

  ipcMain.handle('printer:list', (event) => {
    return listPrinters(event.sender)
  })

  ipcMain.handle('printer:printReceipt', (_event, payload: PrintReceiptPayload) => {
    return printReceipt(payload)
  })

  ipcMain.handle('printer:savePdf', (event, payload: PrintReceiptPayload) => {
    const parentWindow = BrowserWindow.fromWebContents(event.sender)
    return saveReceiptPdf(payload, parentWindow)
  })

  ipcMain.handle(
    'printer:testPrint',
    (_event, draftSettings?: Partial<UpdateStoreSettingsPayload>) => {
      return testPrintReceipt(draftSettings)
    }
  )

  ipcMain.handle('reports:dashboard', () => {
    return getDashboardData()
  })

  ipcMain.handle('reports:sales', (_event, filter: SalesReportFilter) => {
    return getSalesReport(filter)
  })

  ipcMain.handle('reports:exportCsv', (event, filter: SalesReportFilter) => {
    const parentWindow = BrowserWindow.fromWebContents(event.sender)
    return exportSalesCsv(filter, parentWindow)
  })

  ipcMain.handle('reports:exportPdf', (event, filter: SalesReportFilter) => {
    const parentWindow = BrowserWindow.fromWebContents(event.sender)
    return exportSalesPdf(filter, parentWindow)
  })

  ipcMain.handle('backup:manual', (event) => {
    const parentWindow = BrowserWindow.fromWebContents(event.sender)
    return performManualBackup(parentWindow)
  })

  ipcMain.handle('backup:status', () => {
    return getBackupStatus()
  })

  ipcMain.handle('backup:openAutoBackupFolder', () => {
    return openAutoBackupFolder()
  })

  ipcMain.handle('backup:restore', (event) => {
    const parentWindow = BrowserWindow.fromWebContents(event.sender)
    return restoreDatabase(parentWindow)
  })
}

let mainWindow: BrowserWindow | null = null
const gotTheLock = app.requestSingleInstanceLock()

if (!gotTheLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore()
      }
      mainWindow.focus()
    }
  })
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 760,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    backgroundColor: '#0D1B2E',
    autoHideMenuBar: true,
    title: 'JongkoPOS',
    ...(process.platform === 'linux' || process.platform === 'win32' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      devTools: is.dev
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

if (gotTheLock) {
  app.whenReady().then(() => {
    electronApp.setAppUserModelId('com.kasirlokal.pos')

    app.on('browser-window-created', (_, window) => {
      optimizer.watchWindowShortcuts(window)
    })

    initDatabase()
    registerIpcHandlers()
    createWindow()

    app.on('activate', function () {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })
}

let isBackingUpOnQuit = false
let quitBackupDone = false

app.on('before-quit', (event) => {
  if (!gotTheLock) {
    return
  }

  if (quitBackupDone) {
    closeDb()
    return
  }

  event.preventDefault()
  if (isBackingUpOnQuit) {
    return
  }

  isBackingUpOnQuit = true
  void runAutoBackup()
    .catch((err) => {
      console.error('Auto-backup saat keluar aplikasi gagal:', err)
    })
    .finally(() => {
      quitBackupDone = true
      closeDb()
      app.quit()
    })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
