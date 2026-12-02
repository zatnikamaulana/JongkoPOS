import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../context/themeContextDef'

interface ThemeToggleProps {
  variant?: 'pill' | 'segmented'
}

export function ThemeToggle({ variant = 'segmented' }: ThemeToggleProps): React.JSX.Element {
  const { theme, setTheme, toggleTheme } = useTheme()

  if (variant === 'pill') {
    const isDark = theme === 'dark'
    return (
      <button
        type="button"
        onClick={toggleTheme}
        className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-300/80 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm backdrop-blur-md transition hover:bg-white dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
        title={isDark ? 'Pindah ke Mode Siang' : 'Pindah ke Mode Malam'}
      >
        {isDark ? (
          <>
            <Moon className="h-3.5 w-3.5 text-cyan-400" />
            <span>Mode Malam</span>
          </>
        ) : (
          <>
            <Sun className="h-3.5 w-3.5 text-amber-500" />
            <span>Mode Siang</span>
          </>
        )}
      </button>
    )
  }

  return (
    <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200/90 bg-slate-100/80 p-1 dark:border-slate-700/70 dark:bg-slate-900/80">
      <button
        type="button"
        onClick={() => setTheme('light')}
        className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
          theme === 'light'
            ? 'bg-white text-slate-900 shadow-xs'
            : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
        }`}
      >
        <Sun className="h-3.5 w-3.5 text-amber-500" />
        Siang
      </button>
      <button
        type="button"
        onClick={() => setTheme('dark')}
        className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
          theme === 'dark'
            ? 'bg-gradient-to-r from-teal-500 to-violet-600 text-white shadow-xs'
            : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
        }`}
      >
        <Moon className="h-3.5 w-3.5" />
        Malam
      </button>
    </div>
  )
}
