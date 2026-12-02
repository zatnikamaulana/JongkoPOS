import { useState } from 'react'
import { Building2, Eye, EyeOff, Lock, ShieldCheck, UserCheck } from 'lucide-react'
import type { AuthSessionResult } from '../../../shared/types'
import jongkoPosLogo from '../assets/jongkopos-logo.jpeg'
import { getErrorMessage } from '../utils/ipcError'
import { ThemeToggle } from './ThemeToggle'

interface SetupWizardPageProps {
  onComplete: (result: AuthSessionResult) => void
}

export function SetupWizardPage({ onComplete }: SetupWizardPageProps): React.JSX.Element {
  const [storeName, setStoreName] = useState('')
  const [address, setAddress] = useState('')
  const [phone, setPhone] = useState('')
  const [fullName, setFullName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()
    setError(null)

    if (!storeName.trim()) {
      setError('Nama toko wajib diisi.')
      return
    }
    if (!fullName.trim()) {
      setError('Nama lengkap Admin wajib diisi.')
      return
    }
    if (username.trim().length < 3 || /\s/.test(username.trim())) {
      setError('Username minimal 3 karakter dan tidak boleh mengandung spasi.')
      return
    }
    if (password.length < 6) {
      setError('Password atau PIN minimal 6 karakter.')
      return
    }
    if (password !== confirmPassword) {
      setError('Konfirmasi password/PIN tidak cocok.')
      return
    }

    setSubmitting(true)
    try {
      const result = await window.api.auth.setupInitial({
        storeName,
        address,
        phone,
        fullName,
        username,
        password,
        confirmPassword
      })
      onComplete(result)
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal menyimpan pengaturan awal toko.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="aurora-bg relative flex min-h-screen items-center justify-center p-4 md:p-8">
      <div className="fixed top-4 right-4 z-10">
        <ThemeToggle variant="pill" />
      </div>

      <div className="aurora-card w-full max-w-3xl overflow-hidden rounded-2xl shadow-xl">
        <div className="aurora-banner px-6 py-5 text-white md:px-8">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#142338] p-1.5 shadow-lg ring-1 ring-white/15">
              <img
                src={jongkoPosLogo}
                alt="Logo JongkoPOS"
                className="h-full w-full rounded-xl object-contain"
                draggable={false}
              />
            </div>
            <div>
              <h1 className="text-xl font-bold">Pengaturan Awal Toko — JongkoPOS</h1>
              <p className="text-sm text-white/85">
                Selamat datang di JongkoPOS. Lengkapi identitas toko dan buat akun Admin pertama.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6 p-6 md:p-8">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <section className="space-y-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-5 dark:border-slate-700/60 dark:bg-slate-800/40">
              <div className="flex items-center gap-2 border-b border-slate-200/80 pb-3 dark:border-slate-700/60">
                <Building2 className="h-5 w-5 text-teal-600 dark:text-cyan-400" />
                <h2 className="font-semibold text-slate-900 dark:text-white">Identitas Toko</h2>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Nama Toko <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="Contoh: Toko Berkah Jaya"
                  className="aurora-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                  autoFocus
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Alamat Toko
                </label>
                <textarea
                  rows={3}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Jl. Merdeka No. 10, Kec. Sukamaju"
                  className="aurora-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  No. Telepon / WhatsApp
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0812-3456-7890"
                  className="aurora-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
            </section>

            <section className="space-y-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-5 dark:border-slate-700/60 dark:bg-slate-800/40">
              <div className="flex items-center gap-2 border-b border-slate-200/80 pb-3 dark:border-slate-700/60">
                <UserCheck className="h-5 w-5 text-teal-600 dark:text-cyan-400" />
                <h2 className="font-semibold text-slate-900 dark:text-white">Akun Admin Pertama</h2>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Nama Lengkap <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="aurora-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Username <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin"
                  className="aurora-input w-full rounded-lg px-3.5 py-2.5 text-sm"
                  required
                />
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Minimal 3 karakter, tanpa spasi.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Password / PIN <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="aurora-input w-full rounded-lg px-3.5 py-2.5 pr-10 text-sm"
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

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Konfirmasi Password / PIN <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi password / PIN"
                    className="aurora-input w-full rounded-lg py-2.5 pr-3.5 pl-9 text-sm"
                    required
                  />
                </div>
              </div>
            </section>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200/80 pt-5 dark:border-slate-700/60">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <ShieldCheck className="h-4 w-4 text-teal-600 dark:text-cyan-400" />
              <span>Password dienkripsi lokal dan disimpan aman di database perangkat ini.</span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="aurora-btn inline-flex cursor-pointer items-center justify-center rounded-xl px-6 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : 'Simpan & Masuk ke Aplikasi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
