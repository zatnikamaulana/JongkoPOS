import { useEffect, useState } from 'react'
import jongkoPosLogo from '../assets/jongkopos-logo.jpeg'

interface SplashScreenProps {
  isReady: boolean
  onFinished: () => void
}

const MIN_SPLASH_MS = 2000
const FADE_OUT_MS = 500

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
    }, 16)

    const doneTimer = window.setTimeout(() => {
      onFinished()
    }, FADE_OUT_MS + 16)

    return () => {
      window.clearTimeout(fadeTimer)
      window.clearTimeout(doneTimer)
    }
  }, [isReady, minElapsed, onFinished])

  return (
    <div
      style={{
        backgroundColor: '#0D1B2E',
        backgroundImage:
          'radial-gradient(circle at 50% 45%, #142338 0%, #142338 220px, #0D1B2E 85%)'
      }}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center p-6 transition-opacity duration-500 ease-out ${
        fadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="animate-splash-in flex flex-col items-center text-center">
        <div className="relative flex items-center justify-center">
          <div
            className="animate-golden-glow pointer-events-none absolute -inset-6 rounded-full blur-3xl"
            style={{
              background:
                'radial-gradient(circle, rgba(245, 158, 11, 0.28) 0%, rgba(249, 115, 22, 0.14) 48%, transparent 75%)'
            }}
          />
          <img
            src={jongkoPosLogo}
            alt="Logo JongkoPOS"
            style={{
              maskImage: 'radial-gradient(ellipse 98% 98% at 50% 50%, #000 78%, transparent 100%)',
              WebkitMaskImage:
                'radial-gradient(ellipse 98% 98% at 50% 50%, #000 78%, transparent 100%)'
            }}
            className="relative h-auto w-64 select-none md:w-72"
            draggable={false}
          />
        </div>

        <div className="mt-6 w-52 sm:w-56">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90 ring-1 ring-white/5">
            <div
              className="animate-splash-bar h-full w-24 rounded-full"
              style={{
                background: 'linear-gradient(90deg, #F59E0B 0%, #FBBF24 50%, #F97316 100%)'
              }}
            />
          </div>
          <p className="mt-3 text-xs font-medium tracking-wide text-slate-300/85">
            {isReady && minElapsed ? 'Membuka aplikasi...' : 'Menyiapkan database lokal...'}
          </p>
        </div>
      </div>
    </div>
  )
}
