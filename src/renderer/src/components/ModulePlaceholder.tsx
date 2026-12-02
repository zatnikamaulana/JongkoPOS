import type { LucideIcon } from 'lucide-react'

interface ModulePlaceholderProps {
  title: string
  description: string
  icon: LucideIcon
}

export function ModulePlaceholder({
  title,
  description,
  icon: Icon
}: ModulePlaceholderProps): React.JSX.Element {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{title}</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">{description}</p>
      </div>

      <div className="aurora-card flex min-h-80 flex-col items-center justify-center rounded-2xl border-dashed p-8 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <Icon className="h-7 w-7" />
        </div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Modul {title}</h2>
        <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
          Halaman ini disiapkan sebagai placeholder dan akan dibangun pada tahap pengembangan
          berikutnya sesuai urutan PRD.
        </p>
      </div>
    </div>
  )
}
