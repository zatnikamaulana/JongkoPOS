import { useState } from 'react'
import { Check, Pencil, Plus, Tags, Trash2, X } from 'lucide-react'
import type { Category } from '../../../../shared/types'
import { getErrorMessage } from '../../utils/ipcError'

interface CategoryManagerModalProps {
  categories: Category[]
  onClose: () => void
  onChanged: () => void
}

export function CategoryManagerModal({
  categories,
  onClose,
  onChanged
}: CategoryManagerModalProps): React.JSX.Element {
  const [newName, setNewName] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editingName, setEditingName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleAdd = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()
    if (!newName.trim()) {
      setError('Nama kategori wajib diisi.')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      await window.api.categories.create(newName)
      setNewName('')
      onChanged()
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal menambah kategori.'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleSaveEdit = async (id: number): Promise<void> => {
    if (!editingName.trim()) {
      setError('Nama kategori tidak boleh kosong.')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      await window.api.categories.update(id, editingName)
      setEditingId(null)
      onChanged()
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal mengubah kategori.'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (id: number): Promise<void> => {
    setError(null)
    setSubmitting(true)
    try {
      await window.api.categories.delete(id)
      onChanged()
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal menghapus kategori.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="aurora-modal w-full max-w-lg rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-slate-700/70">
          <div className="flex items-center gap-2">
            <Tags className="h-5 w-5 text-teal-600 dark:text-cyan-400" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Kelola Kategori</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={(e) => void handleAdd(e)} className="flex gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nama kategori baru..."
              className="aurora-input flex-1 rounded-xl px-3.5 py-2 text-sm"
              autoFocus
            />
            <button
              type="submit"
              disabled={submitting}
              className="aurora-btn inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              Tambah
            </button>
          </form>

          <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200/80 dark:divide-slate-800 dark:border-slate-700/70">
            {categories.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                Belum ada kategori produk.
              </div>
            ) : (
              categories.map((cat) => (
                <div key={cat.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  {editingId === cat.id ? (
                    <div className="flex flex-1 items-center gap-2">
                      <input
                        type="text"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        className="aurora-input flex-1 rounded-lg px-2.5 py-1 text-sm"
                      />
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleSaveEdit(cat.id)}
                        className="cursor-pointer rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="cursor-pointer rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-white">
                          {cat.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {cat.productCount} produk aktif
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(cat.id)
                            setEditingName(cat.name)
                          }}
                          className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                          title="Ubah nama kategori"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void handleDelete(cat.id)}
                          className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                          title="Hapus kategori"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
