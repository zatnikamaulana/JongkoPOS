import { useState } from 'react'
import { Eye, EyeOff, KeyRound, LogIn, Store, User } from 'lucide-react'
import type { AuthSessionResult, StoreSettings } from '../../../shared/types'
import { getErrorMessage } from '../utils/ipcError'
import { ThemeToggle } from './ThemeToggle'

interface LoginPageProps {
  storeSettings: StoreSettings | null
  onLoginSuccess: (result: AuthSessionResult) => void
}

export function LoginPage({ storeSettings, onLoginSuccess }: LoginPageProps): React.JSX.Element {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()
    setError(null)

    if (!username.trim() || !password) {
      setError('Username dan password/PIN wajib diisi.')
      return
    }

    setSubmitting(true)
    try {
      const result = await window.api.auth.login({ username, password })
      onLoginSuccess(result)
    } catch (err) {
      setError(getErrorMessage(err, 'Login gagal. Periksa kembali akun Anda.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="aurora-bg relative flex min-h-screen items-center justify-center p-4">
      <div className="fixed top-4 right-4 z-10">
        <ThemeToggle variant="pill" />
      </div>

      <div className="aurora-card w-full max-w-md overflow-hidden rounded-2xl shadow-xl">
        <div className="aurora-banner px-6 py-6 text-center text-white">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-white/20 text-white shadow-md backdrop-blur-sm">
            {storeSettings?.logoData ? (
              <img
                src={storeSettings.logoData}
                alt="Logo Toko"
                className="h-full w-full bg-white/90 object-contain p-1"
              />
            ) : (
              <Store className="h-7 w-7" />
            )}
          </div>
          <h1 className="text-xl font-bold">{storeSettings?.storeName || 'JongkoPOS'}</h1>
          {storeSettings?.address ? (
            <p className="mt-1 text-xs text-white/85">{storeSettings.address}</p>
          ) : (
            <p className="mt-1 text-xs text-white/85">JongkoPOS &bull; Aplikasi Kasir Lokal</p>
          )}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5 p-6">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Masuk Akun</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Masukkan username dan password atau PIN 6 digit Anda.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Username
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan username"
                className="aurora-input w-full rounded-xl py-2.5 pr-3.5 pl-10 text-sm"
                autoFocus
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Password / PIN
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password atau PIN"
                className="aurora-input w-full rounded-xl py-2.5 pr-10 pl-10 text-sm"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 flex cursor-pointer items-center px-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="aurora-btn inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            {submitting ? 'Memproses...' : 'Masuk'}
          </button>
        </form>
      </div>
    </div>
  )
}
