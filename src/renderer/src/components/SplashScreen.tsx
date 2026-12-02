import { useEffect, useState } from 'react'
import jongkoPosLogo from '../assets/jongkopos-logo.svg'

interface SplashScreenProps {
  isReady: boolean
  onFinished: () => void
}

const MIN_SPLASH_MS = 1800
const FADE_OUT_MS = 420

export function SplashScreen({ isReady, onFinished }: SplashScreenProps): React.JSX.Element {
  const [minElapsed, setMinElapsed] = useState(false)
  const [fadingOut, setFadingOut] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMinElapsed(true)
    }, MIN_SPLASH_MS)

    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (!minElapsed || !isReady) return

    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true)
    }, 20)

    const doneTimer = window.setTimeout(() => {
      onFinished()
    }, FADE_OUT_MS + 20)

    return () => {
      window.clearTimeout(fadeTimer)
      window.clearTimeout(doneTimer)
    }
  }, [isReady, minElapsed, onFinished])

  return (
    <div
      className={`aurora-bg fixed inset-0 z-50 flex flex-col items-center justify-center p-6 transition-all duration-400 ${
        fadingOut ? 'pointer-events-none scale-95 opacity-0' : 'scale-100 opacity-100'
      }`}
    >
      <div className="animate-splash-in flex flex-col items-center text-center">
        <div className="relative mb-5">
          <div className="absolute -inset-3 rounded-3xl bg-gradient-to-tr from-emerald-400/35 via-cyan-400/35 to-violet-500/35 blur-xl animate-pulse" />
          <img
            src={jongkoPosLogo}
            alt="Logo JongkoPOS"
            className="relative h-24 w-24 rounded-2xl shadow-xl shadow-teal-500/20"
          />
        </div>

        <h1 className="bg-gradient-to-r from-emerald-600 via-teal-600 to-violet-600 bg-clip-text text-3xl font-extrabold tracking-tight text-transparent dark:from-emerald-400 dark:via-cyan-400 dark:to-violet-400">
          JongkoPOS
        </h1>
        <p className="mt-1.5 text-sm font-medium text-slate-600 dark:text-slate-300">
          Aplikasi Kasir Desktop Lokal
        </p>

        <div className="mt-7 h-1.5 w-48 overflow-hidden rounded-full bg-slate-200/90 dark:bg-slate-800">
          <div className="animate-splash-bar h-full w-20 rounded-full bg-gradient-to-r from-emerald-500 via-cyan-500 to-violet-500" />
        </div>
      </div>
    </div>
  )
}
