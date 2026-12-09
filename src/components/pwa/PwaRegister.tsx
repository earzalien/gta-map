'use client'

import { useEffect, useState } from 'react'

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const IOS_HINT_KEY = 'gta-map:ios-hint-dismissed'

/**
 * Enregistre le service worker, propose l'installation quand le navigateur
 * l'expose, et affiche la marche à suivre sur iOS (pas de beforeinstallprompt).
 */
export default function PwaRegister() {
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(false)
  const [iosHint, setIosHint] = useState(false)

  useEffect(() => {
    // En développement, un service worker mettrait en cache des assets périmés.
    if (process.env.NODE_ENV !== 'production') return
    if (!('serviceWorker' in navigator)) return

    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* PWA indisponible : le site fonctionne normalement */
    })
  }, [])

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault()
      setPrompt(event as InstallPromptEvent)
    }
    const onInstalled = () => {
      setInstalled(true)
      setPrompt(null)
    }

    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)

    if (window.matchMedia('(display-mode: standalone)').matches) setInstalled(true)

    // iOS : Safari n'expose pas beforeinstallprompt, on explique le geste.
    const ua = window.navigator.userAgent
    const isIos = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && 'ontouchend' in document)
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true
    if (isIos && !standalone) {
      try {
        if (window.localStorage.getItem(IOS_HINT_KEY) !== '1') setIosHint(true)
      } catch {
        setIosHint(true)
      }
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  if (iosHint) {
    return (
      <div className="fixed inset-x-3 bottom-3 z-50 flex items-start gap-3 rounded-xl border border-white/15 bg-[#0b1220]/95 p-3 text-xs backdrop-blur sm:left-auto sm:right-3 sm:w-80">
        <div className="min-w-0 flex-1">
          <p className="font-medium text-white">Installer sur l'écran d'accueil</p>
          <p className="mt-1 leading-relaxed text-white/50">
            Bouton <span className="text-white">Partager</span> de Safari, puis{" "}
            <span className="text-white">Sur l'écran d'accueil</span>. L'application s'ouvre
            ensuite en plein écran et garde la carte en cache.
          </p>
        </div>
        <button
          onClick={() => {
            setIosHint(false)
            try {
              window.localStorage.setItem(IOS_HINT_KEY, '1')
            } catch {
              /* ignore */
            }
          }}
          aria-label="Masquer"
          className="shrink-0 rounded px-1 text-white/40 hover:text-white"
        >
          ✕
        </button>
      </div>
    )
  }

  if (installed || !prompt) return null

  return (
    <button
      onClick={async () => {
        await prompt.prompt()
        const { outcome } = await prompt.userChoice
        if (outcome === 'accepted') setInstalled(true)
        setPrompt(null)
      }}
      className="rounded-md border border-orange-400/40 bg-orange-400/10 px-3 py-1.5 text-xs font-medium text-orange-200 hover:bg-orange-400/20"
    >
      Installer l'application
    </button>
  )
}
