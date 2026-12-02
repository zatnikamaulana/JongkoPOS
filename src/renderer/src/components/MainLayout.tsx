import { useCallback, useEffect, useState } from 'react'
import {
  BarChart3,
  Clock,
  History,
  LayoutDashboard,
  LogOut,
  Package,
  Settings,
  ShoppingCart,
  type LucideIcon
} from 'lucide-react'
import type { ActiveShiftSummary, SafeUser, StoreSettings } from '../../../shared/types'
import jongkoPosLogo from '../assets/jongkopos-logo.jpeg'
import { ModulePlaceholder } from './ModulePlaceholder'
import { SettingsPage, type SettingsTab } from './SettingsPage'
import { ProductsPage } from './products/ProductsPage'
import { ShiftsPage } from './shifts/ShiftsPage'
import { PosPage } from './pos/PosPage'
import { HistoryPage } from './history/HistoryPage'
import { DashboardPage } from './dashboard/DashboardPage'
import { ReportsPage } from './reports/ReportsPage'
import { ThemeToggle } from './ThemeToggle'

type NavKey = 'dashboard' | 'pos' | 'products' | 'shifts' | 'history' | 'reports' | 'settings'

interface NavItem {
  key: NavKey
  label: string
  description: string
  icon: LucideIcon
  adminOnly?: boolean
}

const NAV_ITEMS: NavItem[] = [
  {
    key: 'dashboard',
    label: 'Dasbor',
    description: 'Ringkasan penjualan, transaksi, dan peringatan stok toko.',
    icon: LayoutDashboard
  },
  {
    key: 'pos',
    label: 'Kasir',
    description: 'Layar transaksi penjualan cepat dan cetak struk pelanggan.',
    icon: ShoppingCart
  },
  {
    key: 'products',
    label: 'Produk',
    description: 'Katalog barang, kategori, harga modal/jual, dan manajemen stok.',
    icon: Package
  },
  {
    key: 'shifts',
    label: 'Shift',
    description: 'Buka dan tutup shift kasir serta pencatatan uang tunai di laci.',
    icon: Clock
  },
  {
    key: 'history',
    label: 'Riwayat',
    description: 'Daftar nota transaksi sebelumnya, cetak ulang, dan pembatalan (void).',
    icon: History
  },
  {
    key: 'reports',
    label: 'Laporan',
    description: 'Laporan penjualan, modal (HPP), laba kotor, dan ekspor data.',
    icon: BarChart3,
    adminOnly: true
  },
  {
    key: 'settings',
    label: 'Pengaturan',
    description: 'Pengaturan akun pengguna, profil toko, printer, dan cadangan database.',
    icon: Settings,
    adminOnly: true
  }
]

interface MainLayoutProps {
  currentUser: SafeUser
  storeSettings: StoreSettings | null
  onStoreSettingsUpdated: (settings: StoreSettings) => void
  onLogout: () => Promise<void>
}

export function MainLayout({
  currentUser,
  storeSettings,
  onStoreSettingsUpdated,
  onLogout
}: MainLayoutProps): React.JSX.Element {
  const [activeNav, setActiveNav] = useState<NavKey>('dashboard')
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('store')
  const [loggingOut, setLoggingOut] = useState(false)
  const [activeShift, setActiveShift] = useState<ActiveShiftSummary | null>(null)

  const refreshActiveShift = useCallback(async (): Promise<void> => {
    try {
      const summary = await window.api.shifts.getActive()
      setActiveShift(summary)
    } catch {
      setActiveShift(null)
    }
  }, [])

  useEffect(() => {
    let active = true

    window.api.shifts
      .getActive()
      .then((summary) => {
        if (!active) return
        setActiveShift(summary)
      })
      .catch(() => {
        if (!active) return
        setActiveShift(null)
      })

    return () => {
      active = false
    }
  }, [currentUser.id])

  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || currentUser.role === 'admin')
  const currentItem = visibleItems.find((item) => item.key === activeNav) ?? visibleItems[0]

  const handleLogout = async (): Promise<void> => {
    setLoggingOut(true)
    try {
      await onLogout()
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <div className="aurora-bg flex h-screen overflow-hidden">
      <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200/80 bg-white/80 text-slate-800 backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-950/75 dark:text-slate-100">
        <div className="border-b border-slate-200/80 px-5 py-5 dark:border-slate-800/80">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl p-0.5 shadow-sm ring-1 ring-slate-900/10 dark:ring-white/15 ${
                storeSettings?.logoData ? 'bg-white' : 'bg-[#142338]'
              }`}
            >
              {storeSettings?.logoData ? (
                <img
                  src={storeSettings.logoData}
                  alt="Logo Perusahaan"
                  className="h-full w-full rounded-lg object-contain"
                  draggable={false}
                />
              ) : (
                <img
                  src={jongkoPosLogo}
                  alt="Logo JongkoPOS"
                  className="h-full w-full rounded-lg object-contain"
                  draggable={false}
                />
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                {storeSettings?.storeName || 'JongkoPOS'}
              </p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {storeSettings?.phone ? `${storeSettings.phone} • JongkoPOS` : 'JongkoPOS'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveNav('shifts')}
            className={`mt-3.5 flex w-full cursor-pointer items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              activeShift
                ? activeShift.isOwnedByCurrentUser
                  ? 'border-emerald-200 bg-emerald-50/90 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25'
                  : 'border-amber-200 bg-amber-50/90 text-amber-800 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25'
                : 'border-slate-200 bg-slate-100/80 text-slate-600 hover:bg-slate-200/80 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  activeShift
                    ? activeShift.isOwnedByCurrentUser
                      ? 'bg-emerald-500 dark:bg-emerald-400'
                      : 'bg-amber-500 dark:bg-amber-400'
                    : 'bg-slate-400 dark:bg-slate-500'
                }`}
              />
              {activeShift
                ? activeShift.isOwnedByCurrentUser
                  ? 'Shift Aktif'
                  : `Shift: ${activeShift.userFullName}`
                : 'Belum Buka Shift'}
            </span>
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {visibleItems.map((item) => {
            const Icon = item.icon
            const isActive = currentItem.key === item.key
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  if (item.key === 'settings') {
                    setSettingsTab('store')
                  }
                  setActiveNav(item.key)
                }}
                className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition ${
                  isActive
                    ? 'aurora-btn font-semibold'
                    : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>

        <div className="space-y-3 border-t border-slate-200/80 p-4 dark:border-slate-800/80">
          <ThemeToggle variant="segmented" />

          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-3 dark:border-slate-800 dark:bg-slate-900/80">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
              {currentUser.fullName}
            </p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="truncate font-mono text-xs text-slate-500 dark:text-slate-400">
                @{currentUser.username}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  currentUser.role === 'admin'
                    ? 'bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-200'
                    : 'bg-cyan-100 text-cyan-800 dark:bg-cyan-500/20 dark:text-cyan-200'
                }`}
              >
                {currentUser.role === 'admin' ? 'Admin' : 'Kasir'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleLogout()}
            disabled={loggingOut}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300/80 bg-white/80 px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:border-red-500 hover:bg-red-600 hover:text-white disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-red-600 dark:hover:bg-red-600"
          >
            <LogOut className="h-4 w-4" />
            {loggingOut ? 'Keluar...' : 'Keluar'}
          </button>
        </div>
      </aside>

      <main
        className={`flex-1 ${
          currentItem.key === 'pos' ? 'overflow-hidden p-4' : 'overflow-y-auto p-6 md:p-8'
        }`}
      >
        <div className={currentItem.key === 'pos' ? 'h-full' : 'mx-auto max-w-6xl'}>
          {currentItem.key === 'dashboard' ? (
            <DashboardPage
              currentUser={currentUser}
              storeSettings={storeSettings}
              activeShift={activeShift}
              onGoToPos={() => setActiveNav('pos')}
              onGoToProducts={() => setActiveNav('products')}
              onGoToShifts={() => setActiveNav('shifts')}
              onGoToBackup={() => {
                setSettingsTab('backup')
                setActiveNav('settings')
              }}
            />
          ) : currentItem.key === 'settings' && currentUser.role === 'admin' ? (
            <SettingsPage
              currentUser={currentUser}
              initialTab={settingsTab}
              onStoreSettingsUpdated={onStoreSettingsUpdated}
            />
          ) : currentItem.key === 'products' ? (
            <ProductsPage currentUser={currentUser} />
          ) : currentItem.key === 'shifts' ? (
            <ShiftsPage currentUser={currentUser} onShiftChanged={refreshActiveShift} />
          ) : currentItem.key === 'pos' ? (
            <PosPage
              currentUser={currentUser}
              activeShift={activeShift}
              storeSettings={storeSettings}
              onShiftChanged={refreshActiveShift}
              onGoToShifts={() => setActiveNav('shifts')}
            />
          ) : currentItem.key === 'history' ? (
            <HistoryPage currentUser={currentUser} onShiftChanged={refreshActiveShift} />
          ) : currentItem.key === 'reports' && currentUser.role === 'admin' ? (
            <ReportsPage />
          ) : (
            <ModulePlaceholder
              title={currentItem.label}
              description={currentItem.description}
              icon={currentItem.icon}
            />
          )}
        </div>
      </main>
    </div>
  )
}
