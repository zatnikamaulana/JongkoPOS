import { useCallback, useEffect, useState } from 'react'
import { Loader2, XCircle } from 'lucide-react'
import type { AuthSessionResult, SafeUser, StoreSettings } from '../../shared/types'
import { LoginPage } from './components/LoginPage'
import { MainLayout } from './components/MainLayout'
import { SetupWizardPage } from './components/SetupWizardPage'
import { SplashScreen } from './components/SplashScreen'
import { getErrorMessage } from './utils/ipcError'

function App(): React.JSX.Element {
  const [showSplash, setShowSplash] = useState(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [needsSetup, setNeedsSetup] = useState(false)
  const [currentUser, setCurrentUser] = useState<SafeUser | null>(null)
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(null)

  useEffect(() => {
    let active = true

    window.api.auth
      .getBootstrapState()
      .then((state) => {
        if (!active) return
        setNeedsSetup(state.needsSetup)
        setCurrentUser(state.currentUser)
        setStoreSettings(state.storeSettings)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(getErrorMessage(err, 'Gagal memuat status awal aplikasi.'))
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const handleSplashFinished = useCallback((): void => {
    setShowSplash(false)
  }, [])

  const handleAuthSuccess = (result: AuthSessionResult): void => {
    setNeedsSetup(false)
    setCurrentUser(result.user)
    setStoreSettings(result.storeSettings)
  }

  const handleLogout = async (): Promise<void> => {
    await window.api.auth.logout()
    setCurrentUser(null)
  }

  const renderContent = (): React.JSX.Element => {
    if (loading) {
      return (
        <div className="aurora-bg flex min-h-screen flex-col items-center justify-center gap-3 text-slate-600 dark:text-slate-300">
          <Loader2 className="h-8 w-8 animate-spin text-teal-600 dark:text-cyan-400" />
          <p className="text-sm font-medium">Memuat JongkoPOS...</p>
        </div>
      )
    }

    if (error) {
      return (
        <div className="aurora-bg flex min-h-screen items-center justify-center p-6">
          <div className="aurora-card flex max-w-md items-start gap-3 rounded-2xl p-6 text-red-800 dark:text-red-300">
            <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-600 dark:text-red-400" />
            <div>
              <h1 className="font-bold">Gagal Membuka Aplikasi</h1>
              <p className="mt-1 text-sm text-red-700 dark:text-red-300/90">{error}</p>
            </div>
          </div>
        </div>
      )
    }

    if (needsSetup) {
      return <SetupWizardPage onComplete={handleAuthSuccess} />
    }

    if (!currentUser) {
      return <LoginPage storeSettings={storeSettings} onLoginSuccess={handleAuthSuccess} />
    }

    return (
      <MainLayout
        currentUser={currentUser}
        storeSettings={storeSettings}
        onStoreSettingsUpdated={setStoreSettings}
        onLogout={handleLogout}
      />
    )
  }

  return (
    <>
      {!loading && renderContent()}
      {showSplash && <SplashScreen isReady={!loading} onFinished={handleSplashFinished} />}
    </>
  )
}

export default App
