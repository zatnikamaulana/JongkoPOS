import { useEffect, useState } from 'react'
import {
  CheckCircle2,
  DatabaseBackup,
  KeyRound,
  Plus,
  Printer,
  Shield,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  X
} from 'lucide-react'
import type { SafeUser, StoreSettings, UserRole } from '../../../shared/types'
import { getErrorMessage } from '../utils/ipcError'
import { StorePrinterSettingsTab } from './settings/StorePrinterSettingsTab'
import { BackupRestoreTab } from './settings/BackupRestoreTab'

export type SettingsTab = 'store' | 'users' | 'backup'

interface SettingsPageProps {
  currentUser: SafeUser
  initialTab?: SettingsTab
  onStoreSettingsUpdated: (settings: StoreSettings) => void
}

export function SettingsPage({
  currentUser,
  initialTab = 'store',
  onStoreSettingsUpdated
}: SettingsPageProps): React.JSX.Element {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab)

  const [users, setUsers] = useState<SafeUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const [showCreateModal, setShowCreateModal] = useState(false)
  const [newFullName, setNewFullName] = useState('')
  const [newUsername, setNewUsername] = useState('')
  const [newRole, setNewRole] = useState<UserRole>('kasir')
  const [newPassword, setNewPassword] = useState('')
  const [createError, setCreateError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  const [passwordTarget, setPasswordTarget] = useState<SafeUser | null>(null)
  const [updatedPassword, setUpdatedPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [updatingPassword, setUpdatingPassword] = useState(false)

  const [togglingUserId, setTogglingUserId] = useState<number | null>(null)

  useEffect(() => {
    let active = true

    window.api.users
      .list()
      .then((list) => {
        if (!active) return
        setUsers(list)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(getErrorMessage(err, 'Gagal memuat daftar akun pengguna.'))
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const openCreateModal = (): void => {
    setNewFullName('')
    setNewUsername('')
    setNewRole('kasir')
    setNewPassword('')
    setCreateError(null)
    setShowCreateModal(true)
  }

  const handleCreateUser = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()
    setCreateError(null)
    setFeedback(null)

    if (!newFullName.trim()) {
      setCreateError('Nama lengkap wajib diisi.')
      return
    }
    if (newUsername.trim().length < 3 || /\s/.test(newUsername.trim())) {
      setCreateError('Username minimal 3 karakter dan tanpa spasi.')
      return
    }
    if (newPassword.length < 6) {
      setCreateError('Password atau PIN minimal 6 karakter.')
      return
    }

    setCreating(true)
    try {
      const created = await window.api.users.create({
        fullName: newFullName,
        username: newUsername,
        role: newRole,
        password: newPassword
      })
      setUsers((prev) => [...prev, created])
      setShowCreateModal(false)
      setFeedback(`Akun "${created.username}" berhasil ditambahkan.`)
    } catch (err) {
      setCreateError(getErrorMessage(err, 'Gagal membuat akun baru.'))
    } finally {
      setCreating(false)
    }
  }

  const openPasswordModal = (user: SafeUser): void => {
    setPasswordTarget(user)
    setUpdatedPassword('')
    setPasswordError(null)
  }

  const handleUpdatePassword = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()
    if (!passwordTarget) return

    setPasswordError(null)
    setFeedback(null)

    if (updatedPassword.length < 6) {
      setPasswordError('Password atau PIN baru minimal 6 karakter.')
      return
    }

    setUpdatingPassword(true)
    try {
      await window.api.users.updatePassword({
        userId: passwordTarget.id,
        newPassword: updatedPassword
      })
      setFeedback(`Password/PIN untuk "${passwordTarget.username}" berhasil diperbarui.`)
      setPasswordTarget(null)
    } catch (err) {
      setPasswordError(getErrorMessage(err, 'Gagal mengubah password/PIN.'))
    } finally {
      setUpdatingPassword(false)
    }
  }

  const handleToggleActive = async (target: SafeUser): Promise<void> => {
    if (target.id === currentUser.id) return

    setError(null)
    setFeedback(null)
    setTogglingUserId(target.id)
    try {
      const updated = await window.api.users.toggleActive({
        userId: target.id,
        isActive: !target.isActive
      })
      setUsers((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
      setFeedback(
        `Akun "${updated.username}" berhasil ${updated.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`
      )
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal mengubah status akun.'))
    } finally {
      setTogglingUserId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Pengaturan</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Konfigurasi identitas toko, printer struk thermal, dan akun pengguna aplikasi.
          </p>
        </div>

        {activeTab === 'users' && (
          <button
            type="button"
            onClick={openCreateModal}
            className="aurora-btn inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
          >
            <Plus className="h-4 w-4" />
            Tambah Akun Pengguna
          </button>
        )}
      </div>

      <div className="flex gap-2 border-b border-slate-200/80 dark:border-slate-700/70">
        <button
          type="button"
          onClick={() => setActiveTab('store')}
          className={`inline-flex cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
            activeTab === 'store'
              ? 'border-teal-600 text-teal-700 dark:border-cyan-400 dark:text-cyan-400'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <Printer className="h-4 w-4" />
          Toko &amp; Printer
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`inline-flex cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
            activeTab === 'users'
              ? 'border-teal-600 text-teal-700 dark:border-cyan-400 dark:text-cyan-400'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <Users className="h-4 w-4" />
          Akun Pengguna
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('backup')}
          className={`inline-flex cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
            activeTab === 'backup'
              ? 'border-teal-600 text-teal-700 dark:border-cyan-400 dark:text-cyan-400'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <DatabaseBackup className="h-4 w-4" />
          Backup &amp; Restore
        </button>
      </div>

      {activeTab === 'store' ? (
        <StorePrinterSettingsTab
          currentUser={currentUser}
          onStoreSettingsUpdated={onStoreSettingsUpdated}
        />
      ) : activeTab === 'backup' ? (
        <BackupRestoreTab currentUser={currentUser} />
      ) : (
        <div className="space-y-4">
          {feedback && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{feedback}</span>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
              {error}
            </div>
          )}

          <section className="aurora-card overflow-hidden rounded-2xl">
            <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-slate-700/60">
              <div className="flex items-center gap-2.5">
                <Users className="h-5 w-5 text-slate-700 dark:text-cyan-400" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Daftar Akun Pengguna
                </h2>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {users.length} akun
              </span>
            </div>

            {loading ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                Memuat daftar akun...
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-slate-50/80 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:border-slate-700/60 dark:bg-slate-950/50 dark:text-slate-400">
                      <th className="px-6 py-3.5">Nama Lengkap</th>
                      <th className="px-6 py-3.5">Username</th>
                      <th className="px-6 py-3.5">Peran</th>
                      <th className="px-6 py-3.5">Status</th>
                      <th className="px-6 py-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {users.map((user) => {
                      const isSelf = user.id === currentUser.id
                      return (
                        <tr
                          key={user.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                        >
                          <td className="px-6 py-4 font-medium text-slate-900 dark:text-white">
                            <div className="flex items-center gap-2">
                              <span>{user.fullName}</span>
                              {isSelf && (
                                <span className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700 dark:bg-cyan-500/20 dark:text-cyan-300">
                                  Anda
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 font-mono text-xs text-slate-700 dark:text-slate-300">
                            {user.username}
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                                user.role === 'admin'
                                  ? 'bg-purple-50 text-purple-700 dark:bg-purple-500/20 dark:text-purple-200'
                                  : 'bg-sky-50 text-sky-700 dark:bg-cyan-500/20 dark:text-cyan-200'
                              }`}
                            >
                              <Shield className="h-3 w-3" />
                              {user.role === 'admin' ? 'Admin' : 'Kasir'}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
                                user.isActive
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                              }`}
                            >
                              {user.isActive ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => openPasswordModal(user)}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                                Ubah Password/PIN
                              </button>

                              <button
                                type="button"
                                disabled={isSelf || togglingUserId === user.id}
                                title={
                                  isSelf
                                    ? 'Tidak dapat menonaktifkan akun yang sedang dipakai login'
                                    : undefined
                                }
                                onClick={() => void handleToggleActive(user)}
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                                  isSelf
                                    ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-600'
                                    : user.isActive
                                      ? 'cursor-pointer border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25'
                                      : 'cursor-pointer border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/25'
                                }`}
                              >
                                {user.isActive ? (
                                  <>
                                    <UserX className="h-3.5 w-3.5" />
                                    Nonaktifkan
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="h-3.5 w-3.5" />
                                    Aktifkan
                                  </>
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="aurora-modal w-full max-w-md rounded-2xl">
            <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-slate-700/70">
              <div className="flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-teal-600 dark:text-cyan-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Tambah Akun Baru
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateUser(e)} className="space-y-4 p-6">
              {createError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
                  {createError}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="Contoh: Siti Rahmawati"
                  className="aurora-input w-full rounded-lg px-3.5 py-2 text-sm"
                  autoFocus
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Username
                </label>
                <input
                  type="text"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="kasir1"
                  className="aurora-input w-full rounded-lg px-3.5 py-2 text-sm"
                  required
                />
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Minimal 3 karakter, tanpa spasi.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Peran
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="aurora-input w-full rounded-lg px-3.5 py-2 text-sm"
                >
                  <option value="kasir">Kasir</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Password / PIN
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="aurora-input w-full rounded-lg px-3.5 py-2 text-sm"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200/80 pt-4 dark:border-slate-700/70">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="aurora-btn cursor-pointer rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-60"
                >
                  {creating ? 'Menyimpan...' : 'Simpan Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {passwordTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="aurora-modal w-full max-w-md rounded-2xl">
            <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-slate-700/70">
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-teal-600 dark:text-cyan-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Ubah Password/PIN ({passwordTarget.username})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPasswordTarget(null)}
                className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleUpdatePassword(e)} className="space-y-4 p-6">
              {passwordError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
                  {passwordError}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Password / PIN Baru
                </label>
                <input
                  type="password"
                  value={updatedPassword}
                  onChange={(e) => setUpdatedPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="aurora-input w-full rounded-lg px-3.5 py-2 text-sm"
                  autoFocus
                  required
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200/80 pt-4 dark:border-slate-700/70">
                <button
                  type="button"
                  onClick={() => setPasswordTarget(null)}
                  className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updatingPassword}
                  className="aurora-btn cursor-pointer rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-60"
                >
                  {updatingPassword ? 'Menyimpan...' : 'Simpan Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
