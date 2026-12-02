import { useState } from 'react'
import { KeyRound, ShieldAlert, User, X } from 'lucide-react'
import type { AdminApprovalPayload, SafeUser } from '../../../../shared/types'
import { getErrorMessage } from '../../utils/ipcError'

interface AdminAuthModalProps {
  title?: string
  description?: string
  onClose: () => void
  onAuthorized: (credentials: AdminApprovalPayload, adminUser: SafeUser) => void
}

export function AdminAuthModal({
  title = 'Otorisasi Admin Diperlukan',
  description = 'Masukkan username dan password/PIN Admin untuk melanjutkan aksi ini.',
  onClose,
  onAuthorized
}: AdminAuthModalProps): React.JSX.Element {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()
    setError(null)

    if (!username.trim() || !password) {
      setError('Username dan password/PIN Admin wajib diisi.')
      return
    }

    setSubmitting(true)
    try {
      const result = await window.api.auth.verifyAdminPin({
        username: username.trim(),
        password
      })
      onAuthorized({ username: username.trim(), password }, result.adminUser)
    } catch (err) {
      setError(getErrorMessage(err, 'Otorisasi Admin gagal.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="aurora-modal w-full max-w-md rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-slate-700/70">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-6">
          <p className="text-sm text-slate-600 dark:text-slate-300">{description}</p>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Username Admin
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username Admin"
                className="aurora-input w-full rounded-xl py-2.5 pr-3.5 pl-10 text-sm"
                autoFocus
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Password / PIN Admin
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password atau PIN Admin"
                className="aurora-input w-full rounded-xl py-2.5 pr-3.5 pl-10 text-sm"
                required
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200/80 pt-4 dark:border-slate-700/70">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="cursor-pointer rounded-xl bg-amber-600 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
            >
              {submitting ? 'Memverifikasi...' : 'Verifikasi Admin'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
