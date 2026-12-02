import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Clock,
  Lock,
  Minus,
  PauseCircle,
  Percent,
  PlayCircle,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  X
} from 'lucide-react'
import type {
  ActiveShiftSummary,
  AdminApprovalPayload,
  Category,
  DiscountType,
  HeldTransaction,
  Product,
  ResumedHeldCart,
  SafeUser,
  StoreSettings
} from '../../../../shared/types'
import { formatRupiah } from '../../utils/format'
import { getErrorMessage } from '../../utils/ipcError'
import { OpenShiftModal } from '../shifts/OpenShiftModal'
import { AdminAuthModal } from './AdminAuthModal'
import { HeldListModal, HoldNoteModal } from './HoldModals'
import { PaymentModal } from './PaymentModal'

interface CartItem {
  product: Product
  qty: number
}

interface PosPageProps {
  currentUser: SafeUser
  activeShift: ActiveShiftSummary | null
  storeSettings: StoreSettings | null
  onShiftChanged: () => Promise<void>
  onGoToShifts: () => void
}

export function PosPage({
  currentUser,
  activeShift,
  storeSettings,
  onShiftChanged,
  onGoToShifts
}: PosPageProps): React.JSX.Element {
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [heldList, setHeldList] = useState<HeldTransaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null)

  const [cart, setCart] = useState<CartItem[]>([])
  const [discountType, setDiscountType] = useState<DiscountType>('amount')
  const [discountInput, setDiscountInput] = useState('')
  const [adminApproval, setAdminApproval] = useState<{
    credentials: AdminApprovalPayload
    adminName: string
  } | null>(null)

  const [showOpenShiftModal, setShowOpenShiftModal] = useState(false)
  const [showAdminAuthModal, setShowAdminAuthModal] = useState(false)
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [showHoldNoteModal, setShowHoldNoteModal] = useState(false)
  const [showHeldListModal, setShowHeldListModal] = useState(false)

  const searchInputRef = useRef<HTMLInputElement | null>(null)

  const canTransactWithActiveShift =
    activeShift !== null && (activeShift.isOwnedByCurrentUser || currentUser.role === 'admin')

  const focusSearch = useCallback((): void => {
    window.setTimeout(() => {
      searchInputRef.current?.focus()
    }, 30)
  }, [])

  const loadCatalogAndHeld = useCallback(async (): Promise<void> => {
    const [cats, prods, held] = await Promise.all([
      window.api.categories.list(),
      window.api.products.list({}),
      window.api.held.list()
    ])
    setCategories(cats)
    setProducts(prods)
    setHeldList(held)
  }, [])

  useEffect(() => {
    let active = true

    Promise.all([
      window.api.categories.list(),
      window.api.products.list({}),
      window.api.held.list()
    ])
      .then(([cats, prods, held]) => {
        if (!active) return
        setCategories(cats)
        setProducts(prods)
        setHeldList(held)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(getErrorMessage(err, 'Gagal memuat katalog produk.'))
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (canTransactWithActiveShift) {
      focusSearch()
    }
  }, [canTransactWithActiveShift, focusSearch])

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase()
    return products.filter((p) => {
      if (selectedCategoryId !== null && p.categoryId !== selectedCategoryId) {
        return false
      }
      if (!q) return true
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode?.toLowerCase().includes(q) ?? false)
      )
    })
  }, [products, selectedCategoryId, search])

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.product.sellPrice * item.qty, 0),
    [cart]
  )

  const rawDiscountVal = Number(discountInput) || 0
  const discountAmount = useMemo(() => {
    if (rawDiscountVal <= 0 || subtotal <= 0) return 0
    if (discountType === 'percent') {
      const clampedPct = Math.min(100, Math.max(0, rawDiscountVal))
      return Math.round((subtotal * clampedPct) / 100)
    }
    return Math.min(subtotal, Math.max(0, Math.round(rawDiscountVal)))
  }, [discountType, rawDiscountVal, subtotal])

  const finalTotal = Math.max(0, subtotal - discountAmount)

  const addProductToCart = useCallback((product: Product): void => {
    setWarning(null)
    if (product.stock <= 0) {
      setWarning(`Stok "${product.name}" sedang habis.`)
      return
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id)
      if (existing) {
        if (existing.qty + 1 > product.stock) {
          setWarning(`Stok "${product.name}" hanya tersisa ${product.stock} ${product.unit}.`)
          return prev
        }
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, qty: item.qty + 1 } : item
        )
      }
      return [...prev, { product, qty: 1 }]
    })
  }, [])

  const updateCartQty = (productId: number, nextQty: number): void => {
    setWarning(null)
    if (Number.isNaN(nextQty) || nextQty <= 0) {
      setCart((prev) => prev.filter((item) => item.product.id !== productId))
      return
    }

    const intQty = Math.floor(nextQty)
    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id !== productId) return item
        if (intQty > item.product.stock) {
          setWarning(
            `Stok "${item.product.name}" hanya tersedia ${item.product.stock} ${item.product.unit}.`
          )
          return { ...item, qty: item.product.stock }
        }
        return { ...item, qty: intQty }
      })
    )
  }

  const removeFromCart = (productId: number): void => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId))
  }

  const clearCart = (): void => {
    setCart([])
    setDiscountInput('')
    setAdminApproval(null)
    setWarning(null)
    focusSearch()
  }

  const handleResumeHeld = (resumed: ResumedHeldCart): void => {
    setCart(resumed.items)
    setDiscountType(resumed.discountType)
    if (currentUser.role === 'admin') {
      setDiscountInput(resumed.discountValue > 0 ? String(resumed.discountValue) : '')
    } else {
      setDiscountInput('')
      setAdminApproval(null)
    }
    setShowHeldListModal(false)
    if (resumed.warnings.length > 0) {
      setWarning(resumed.warnings.join(' '))
    } else {
      setWarning(null)
    }
    void loadCatalogAndHeld()
    focusSearch()
  }

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (e.key !== 'Enter') return
    const q = search.trim().toLowerCase()
    if (!q) return

    const exactBarcodeMatches = products.filter((p) => p.barcode && p.barcode.toLowerCase() === q)
    const exactSkuMatches = products.filter((p) => p.sku.toLowerCase() === q)

    const matched =
      exactBarcodeMatches.length === 1
        ? exactBarcodeMatches[0]
        : exactSkuMatches.length === 1
          ? exactSkuMatches[0]
          : null

    if (matched) {
      e.preventDefault()
      addProductToCart(matched)
      setSearch('')
      focusSearch()
    }
  }

  const anyModalOpen =
    showPaymentModal ||
    showAdminAuthModal ||
    showOpenShiftModal ||
    showHoldNoteModal ||
    showHeldListModal

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'F1') {
        e.preventDefault()
        if (!anyModalOpen) {
          focusSearch()
        }
        return
      }

      if (e.key === 'F2') {
        e.preventDefault()
        if (canTransactWithActiveShift && cart.length > 0 && !anyModalOpen) {
          setShowPaymentModal(true)
        }
        return
      }

      if (e.key === 'F4') {
        e.preventDefault()
        if (canTransactWithActiveShift && cart.length > 0 && !anyModalOpen) {
          setShowHoldNoteModal(true)
        }
        return
      }

      if (e.key === 'Escape') {
        if (showPaymentModal) {
          setShowPaymentModal(false)
          focusSearch()
        } else if (showHoldNoteModal) {
          setShowHoldNoteModal(false)
          focusSearch()
        } else if (showHeldListModal) {
          setShowHeldListModal(false)
          focusSearch()
        } else if (showAdminAuthModal) {
          setShowAdminAuthModal(false)
        } else if (showOpenShiftModal) {
          setShowOpenShiftModal(false)
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    anyModalOpen,
    canTransactWithActiveShift,
    cart.length,
    focusSearch,
    showAdminAuthModal,
    showHeldListModal,
    showHoldNoteModal,
    showOpenShiftModal,
    showPaymentModal
  ])

  const isDiscountLockedForKasir = currentUser.role !== 'admin' && adminApproval === null

  if (!activeShift) {
    return (
      <div className="aurora-card flex h-full flex-col items-center justify-center rounded-2xl border-dashed p-8 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
          <Clock className="h-8 w-8" />
        </div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          Shift Kasir Belum Dibuka
        </h1>
        <p className="mt-2 max-w-md text-sm text-slate-600 dark:text-slate-300">
          Anda wajib membuka shift kasir dan memasukkan nominal kas awal terlebih dahulu sebelum
          dapat melakukan transaksi penjualan.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => setShowOpenShiftModal(true)}
            className="aurora-btn inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
          >
            <PlayCircle className="h-4 w-4" />
            Buka Shift Sekarang
          </button>
          <button
            type="button"
            onClick={onGoToShifts}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Buka Halaman Shift
          </button>
        </div>

        {showOpenShiftModal && (
          <OpenShiftModal
            onClose={() => setShowOpenShiftModal(false)}
            onOpened={() => {
              setShowOpenShiftModal(false)
              void onShiftChanged()
            }}
          />
        )}
      </div>
    )
  }

  if (!canTransactWithActiveShift) {
    return (
      <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-amber-300 bg-amber-50/90 p-8 text-center dark:border-amber-500/40 dark:bg-amber-950/40">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-200 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
          <AlertTriangle className="h-8 w-8" />
        </div>
        <h1 className="text-xl font-bold text-amber-950 dark:text-amber-200">
          Shift Aktif Dimiliki Kasir Lain
        </h1>
        <p className="mt-2 max-w-md text-sm text-amber-900 dark:text-amber-300/90">
          Shift saat ini masih dibuka atas nama <strong>{activeShift.userFullName}</strong> (@
          {activeShift.username}). Tutup shift tersebut di halaman Shift sebelum memulai transaksi
          dengan akun Anda.
        </p>
        <button
          type="button"
          onClick={onGoToShifts}
          className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
        >
          Ke Halaman Shift
        </button>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
          {error}
        </div>
      )}

      {warning && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50/95 px-4 py-2 text-sm font-medium text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/60 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>{warning}</span>
          </div>
          <button
            type="button"
            onClick={() => setWarning(null)}
            className="cursor-pointer text-amber-700 hover:text-amber-950 dark:text-amber-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-12 gap-4">
        <section className="aurora-card col-span-7 flex min-h-0 flex-col rounded-2xl">
          <div className="space-y-3 border-b border-slate-200/80 p-4 dark:border-slate-700/60">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-3 left-3.5 h-4.5 w-4.5 text-slate-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Scan barcode atau ketik nama / SKU produk... (F1)"
                  className="aurora-input w-full rounded-xl py-2.5 pr-9 pl-10 text-sm font-medium"
                  autoFocus
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('')
                      focusSearch()
                    }}
                    className="absolute inset-y-0 right-0 flex cursor-pointer items-center px-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowHeldListModal(true)}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                  heldList.length > 0
                    ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Clock className="h-4 w-4" />
                <span>Daftar Tertunda</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                    heldList.length > 0
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                  }`}
                >
                  {heldList.length}
                </span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedCategoryId(null)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  selectedCategoryId === null
                    ? 'aurora-btn'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                Semua
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    selectedCategoryId === cat.id
                      ? 'aurora-btn'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {loading ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-500 dark:text-slate-400">
                Memuat produk...
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-sm text-slate-500 dark:text-slate-400">
                <ShoppingBag className="mb-2 h-8 w-8 text-slate-300 dark:text-slate-600" />
                <p>Tidak ada produk yang cocok.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-3">
                {filteredProducts.map((product) => {
                  const outOfStock = product.stock <= 0
                  const inCartQty = cart.find((item) => item.product.id === product.id)?.qty ?? 0
                  const lowStock = product.stock <= product.minStock
                  return (
                    <button
                      key={product.id}
                      type="button"
                      disabled={outOfStock}
                      onClick={() => {
                        addProductToCart(product)
                        focusSearch()
                      }}
                      className={`group relative flex flex-col justify-between rounded-xl border p-3 text-left transition ${
                        outOfStock
                          ? 'cursor-not-allowed border-slate-200 bg-slate-100/70 opacity-55 dark:border-slate-800 dark:bg-slate-900/50'
                          : inCartQty > 0
                            ? 'cursor-pointer border-teal-500 bg-teal-50/70 shadow-xs hover:bg-teal-50 dark:border-cyan-400 dark:bg-cyan-500/15 dark:hover:bg-cyan-500/20'
                            : 'cursor-pointer border-slate-200/80 bg-white/85 hover:border-teal-400 hover:shadow-xs dark:border-slate-700/70 dark:bg-slate-800/75 dark:hover:border-cyan-400/70 dark:hover:bg-slate-800'
                      }`}
                    >
                      {inCartQty > 0 && (
                        <span className="aurora-btn absolute -top-2 -right-2 flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-bold">
                          {inCartQty}
                        </span>
                      )}

                      <div>
                        <p className="line-clamp-2 text-sm font-semibold text-slate-900 dark:text-white">
                          {product.name}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-400 dark:text-slate-400">
                          {product.sku} &bull; {product.unit}
                        </p>
                      </div>

                      <div className="mt-3 flex items-end justify-between gap-2">
                        <span className="text-sm font-bold text-teal-700 dark:text-emerald-400">
                          {formatRupiah(product.sellPrice)}
                        </span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                            outOfStock
                              ? 'bg-red-600 text-white'
                              : lowStock
                                ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-700/80 dark:text-slate-300'
                          }`}
                        >
                          {outOfStock ? 'Habis' : `Stok: ${product.stock}`}
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </section>

        <section className="aurora-card col-span-5 flex min-h-0 flex-col rounded-2xl">
          <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3.5 dark:border-slate-700/60">
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5 text-teal-600 dark:text-cyan-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Keranjang Belanja
              </h2>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {cart.reduce((sum, item) => sum + item.qty, 0)} item
              </span>
            </div>

            {cart.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/60"
              >
                Kosongkan
              </button>
            )}
          </div>

          <div className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto px-4 dark:divide-slate-800">
            {cart.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-10 text-center text-sm text-slate-400">
                <ShoppingCart className="mb-2 h-9 w-9 text-slate-300 dark:text-slate-600" />
                <p className="font-medium text-slate-500 dark:text-slate-400">
                  Keranjang masih kosong
                </p>
                <p className="mt-1 text-xs">Klik produk di sebelah kiri atau scan barcode.</p>
              </div>
            ) : (
              cart.map((item) => (
                <div key={item.product.id} className="flex items-center justify-between gap-2 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {item.product.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {formatRupiah(item.product.sellPrice)} / {item.product.unit}
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.product.id, item.qty - 1)}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={item.product.stock}
                      value={item.qty}
                      onChange={(e) =>
                        updateCartQty(item.product.id, Number.parseInt(e.target.value || '0', 10))
                      }
                      className="aurora-input h-7 w-12 rounded-lg text-center text-xs font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.product.id, item.qty + 1)}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="w-24 text-right">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {formatRupiah(item.product.sellPrice * item.qty)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeFromCart(item.product.id)}
                    className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                    title="Hapus item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="space-y-3 border-t border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-700/60 dark:bg-slate-950/40">
            <div className="rounded-xl border border-slate-200/80 bg-white/85 p-3 dark:border-slate-700/60 dark:bg-slate-900/80">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Diskon Transaksi
                </span>
                {adminApproval && (
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                    Izin Admin: {adminApproval.adminName}
                  </span>
                )}
              </div>

              {isDiscountLockedForKasir ? (
                <button
                  type="button"
                  disabled={cart.length === 0}
                  onClick={() => setShowAdminAuthModal(true)}
                  className="mt-2 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Beri Diskon Manual (Perlu PIN Admin)
                </button>
              ) : (
                <div className="mt-2 flex items-center gap-2">
                  <div className="inline-flex overflow-hidden rounded-lg border border-slate-300 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => {
                        setDiscountType('amount')
                        setDiscountInput('')
                      }}
                      className={`cursor-pointer px-2.5 py-1.5 text-xs font-semibold ${
                        discountType === 'amount'
                          ? 'bg-slate-900 text-white dark:bg-cyan-500 dark:text-slate-950'
                          : 'bg-white text-slate-600 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      Rp
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDiscountType('percent')
                        setDiscountInput('')
                      }}
                      className={`inline-flex cursor-pointer items-center px-2.5 py-1.5 text-xs font-semibold ${
                        discountType === 'percent'
                          ? 'bg-slate-900 text-white dark:bg-cyan-500 dark:text-slate-950'
                          : 'bg-white text-slate-600 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <Percent className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <input
                    type="number"
                    min={0}
                    max={discountType === 'percent' ? 100 : undefined}
                    step={discountType === 'percent' ? 1 : 500}
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    placeholder={discountType === 'percent' ? '0 - 100%' : 'Nominal Rp'}
                    className="aurora-input flex-1 rounded-lg px-3 py-1.5 text-sm font-semibold"
                  />
                </div>
              )}
            </div>

            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>Subtotal</span>
                <span className="font-semibold">{formatRupiah(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-red-600 dark:text-red-400">
                  <span>Diskon</span>
                  <span className="font-semibold">-{formatRupiah(discountAmount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-slate-200/80 pt-2 dark:border-slate-700/70">
                <span className="text-base font-bold text-slate-900 dark:text-white">
                  Total Akhir
                </span>
                <span className="text-2xl font-extrabold text-teal-700 dark:text-emerald-400">
                  {formatRupiah(finalTotal)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={() => setShowHoldNoteModal(true)}
                className="col-span-1 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 py-3.5 text-sm font-bold text-amber-800 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25 dark:disabled:border-slate-800 dark:disabled:bg-slate-900 dark:disabled:text-slate-600"
              >
                <PauseCircle className="h-4 w-4" />
                Tahan (F4)
              </button>

              <button
                type="button"
                disabled={cart.length === 0}
                onClick={() => setShowPaymentModal(true)}
                className="aurora-btn col-span-2 cursor-pointer rounded-xl py-3.5 text-base font-bold disabled:cursor-not-allowed disabled:bg-slate-300 disabled:bg-none disabled:text-slate-500 disabled:shadow-none dark:disabled:bg-slate-800 dark:disabled:text-slate-600"
              >
                Bayar (F2)
              </button>
            </div>
          </div>
        </section>
      </div>

      <footer className="aurora-card flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-2 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex flex-wrap items-center gap-4">
          <span>
            <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
              F1
            </kbd>{' '}
            Fokus Cari / Scan
          </span>
          <span>
            <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
              F2
            </kbd>{' '}
            Bayar
          </span>
          <span>
            <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
              F4
            </kbd>{' '}
            Tahan
          </span>
          <span>
            <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
              Enter
            </kbd>{' '}
            Scan Barcode / Konfirmasi
          </span>
          <span>
            <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
              Esc
            </kbd>{' '}
            Tutup Modal
          </span>
        </div>
        <span className="font-medium text-slate-500 dark:text-slate-400">
          Shift Aktif:{' '}
          <strong className="text-slate-700 dark:text-slate-200">{activeShift.userFullName}</strong>
        </span>
      </footer>

      {showAdminAuthModal && (
        <AdminAuthModal
          title="Otorisasi Diskon Manual"
          description="Kasir memerlukan persetujuan Admin sebelum memberikan diskon transaksi."
          onClose={() => setShowAdminAuthModal(false)}
          onAuthorized={(credentials, adminUser) => {
            setAdminApproval({ credentials, adminName: adminUser.fullName })
            setShowAdminAuthModal(false)
          }}
        />
      )}

      {showHoldNoteModal && (
        <HoldNoteModal
          items={cart.map((item) => ({
            productId: item.product.id,
            qty: item.qty
          }))}
          discountType={discountType}
          discountValue={rawDiscountVal}
          onClose={() => {
            setShowHoldNoteModal(false)
            focusSearch()
          }}
          onHeld={() => {
            setShowHoldNoteModal(false)
            clearCart()
            void loadCatalogAndHeld()
          }}
        />
      )}

      {showHeldListModal && (
        <HeldListModal
          heldList={heldList}
          hasActiveCart={cart.length > 0}
          onClose={() => {
            setShowHeldListModal(false)
            focusSearch()
          }}
          onResumed={handleResumeHeld}
          onDeleted={() => {
            void loadCatalogAndHeld()
          }}
        />
      )}

      {showPaymentModal && activeShift && (
        <PaymentModal
          shiftId={activeShift.id}
          storeSettings={storeSettings}
          items={cart.map((item) => ({
            productId: item.product.id,
            qty: item.qty
          }))}
          discountType={discountType}
          discountValue={rawDiscountVal}
          subtotal={subtotal}
          discountAmount={discountAmount}
          finalTotal={finalTotal}
          adminApproval={adminApproval?.credentials}
          onClose={() => {
            setShowPaymentModal(false)
            focusSearch()
          }}
          onCompleted={() => {
            setShowPaymentModal(false)
            clearCart()
            void Promise.all([loadCatalogAndHeld(), onShiftChanged()])
          }}
        />
      )}
    </div>
  )
}
