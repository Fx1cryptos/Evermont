import { useEffect, useState } from 'react'
import { Home, Share, Smartphone, X } from 'lucide-react'

const DISMISSED_KEY = 'evermont-install-invitation-dismissed'
const INSTALL_EVENT = 'evermont:open-install'

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export const requestEvermontInstall = () => window.dispatchEvent(new Event(INSTALL_EVENT))

const isIosDevice = () => /iphone|ipad|ipod/i.test(window.navigator.userAgent)
const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
const wasDismissed = () => {
  try { return Boolean(window.localStorage.getItem(DISMISSED_KEY)) } catch { return false }
}
const saveInstallPreference = (value: string) => {
  try { window.localStorage.setItem(DISMISSED_KEY, value) } catch { return }
}

export const PWAInstallExperience = () => {
  const [promptVisible, setPromptVisible] = useState(false)
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const [ios, setIos] = useState(false)
  const [manualInstructions, setManualInstructions] = useState(false)
  const [installed, setInstalled] = useState(false)

  useEffect(() => {
    const installedAtStart = isInstalled()
    setInstalled(installedAtStart)
    setIos(isIosDevice() || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1))

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPromptEvent)
    }
    const handleInstalled = () => {
      setInstalled(true)
      setPromptVisible(false)
      setInstallPrompt(null)
      saveInstallPreference('installed')
    }
    const openPrompt = () => {
      if (!isInstalled()) setPromptVisible(true)
    }
    const revealOnScroll = () => {
      if (window.scrollY > Math.max(720, window.innerHeight) && !wasDismissed() && !installedAtStart) setPromptVisible(true)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstall)
    window.addEventListener('appinstalled', handleInstalled)
    window.addEventListener(INSTALL_EVENT, openPrompt)
    window.addEventListener('scroll', revealOnScroll, { passive: true })
    revealOnScroll()

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
      window.removeEventListener('appinstalled', handleInstalled)
      window.removeEventListener(INSTALL_EVENT, openPrompt)
      window.removeEventListener('scroll', revealOnScroll)
    }
  }, [])

  const dismiss = () => {
    saveInstallPreference('dismissed')
    setPromptVisible(false)
    setManualInstructions(false)
  }

  const install = async () => {
    if (!installPrompt) {
      setManualInstructions(value => !value)
      return
    }

    try {
      await installPrompt.prompt()
      const choice = await installPrompt.userChoice
      if (choice.outcome === 'accepted') {
        setInstalled(true)
        saveInstallPreference('installed')
      } else {
        saveInstallPreference('dismissed')
      }
      setInstallPrompt(null)
      setPromptVisible(false)
    } catch {
      setInstallPrompt(null)
      setManualInstructions(true)
    }
  }

  if (!promptVisible || installed) return null

  return (
    <aside aria-label="Install EVERMONT" className="fixed bottom-4 left-4 right-4 z-[49] mx-auto max-w-md border border-slate-200 bg-white shadow-xl sm:bottom-5 sm:left-auto sm:right-5">
      <div className="flex items-center gap-2.5 p-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#F7F8FA] text-[#0504AA]"><Smartphone className="size-4" aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold text-[#111B32]">Install EVERMONT</h2>
          <p className="truncate text-[11px] text-slate-600">Quick access to public information.</p>
        </div>
        <button type="button" onClick={() => void install()} aria-label={installPrompt ? 'Install EVERMONT' : manualInstructions ? 'Hide installation instructions' : 'Show installation instructions'} aria-expanded={!installPrompt ? manualInstructions : undefined} className="inline-flex min-h-9 shrink-0 items-center rounded-full bg-[#0504AA] px-2.5 py-2 text-xs font-bold text-white transition hover:bg-[#1210C6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A227]">
          {installPrompt ? 'Install' : manualInstructions ? 'Hide' : 'How to'}
        </button>
        <button type="button" onClick={dismiss} aria-label="Dismiss install prompt" className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-[#111B32]"><X className="size-4" aria-hidden="true" /></button>
      </div>
      {manualInstructions && <p id="install-instructions" className="flex items-start gap-2 border-t border-slate-200 px-3 py-2.5 text-xs leading-5 text-slate-600">{ios ? <Share className="mt-0.5 size-4 shrink-0 text-[#0504AA]" aria-hidden="true" /> : <Home className="mt-0.5 size-4 shrink-0 text-[#0504AA]" aria-hidden="true" />}{ios ? 'In Safari, tap Share, then choose Add to Home Screen.' : 'Open your browser menu and choose Install app or Add to Home Screen.'}</p>}
    </aside>
  )
}
