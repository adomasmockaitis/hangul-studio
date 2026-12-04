import { useEffect, useState, useSyncExternalStore } from 'react'
import { aiRouter } from '../lib/aiRouter'
import { navigate } from '../lib/route'
import { useApp } from '../store'

export type PillMode = 'missing' | 'ready' | 'limited' | 'offline' | 'connecting'

function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false))
  useEffect(() => {
    if (typeof window === 'undefined') return
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])
  return online
}

/**
 * Zeigt den Zustand des KI-Routers:
 *   Key fehlt / bereit / eingeschränkt / offline
 */
export function AiStatusPill({ className = '', compact = false }: { className?: string; compact?: boolean }) {
  const status = useSyncExternalStore(aiRouter.subscribe, aiRouter.getStatus, aiRouter.getStatus)
  const online = useOnlineStatus()
  const { settings } = useApp()

  const hasKey = Boolean(settings.geminiApiKey.trim()) || aiRouter.hasKey()
  const openBreakers = Object.keys(aiRouter.breakerState()).length

  let mode: PillMode
  if (!hasKey) mode = 'missing'
  else if (!online || status.state === 'offline') mode = 'offline'
  else if (status.state === 'connecting') mode = 'connecting'
  else if (openBreakers > 0) mode = 'limited'
  else mode = 'ready'

  const dotClass: Record<PillMode, string> = {
    missing: 'bg-label-3',
    ready: 'bg-success',
    limited: 'bg-warning',
    offline: 'bg-danger',
    connecting: 'bg-warning animate-pulse',
  }

  const labelByMode: Record<PillMode, string> = {
    missing: 'Key fehlt',
    ready: status.model ? `Bereit (${status.model})${status.ms ? ` · ${status.ms} ms` : ''}` : 'KI bereit',
    limited: `Eingeschränkt (${openBreakers} pausiert)`,
    offline: !online ? 'Offline' : status.note ? `Offline · ${status.note}` : 'Offline',
    connecting: 'Verbindet…',
  }

  const shortByMode: Record<PillMode, string> = {
    missing: 'Key fehlt',
    ready: 'Bereit',
    limited: 'Eingeschränkt',
    offline: 'Offline',
    connecting: 'Prüft…',
  }

  return (
    <button
      type="button"
      onClick={() => navigate('/einstellungen/ki')}
      title={`${labelByMode[mode]} – Einstellungen für KI & Modelle öffnen`}
      aria-label={`KI-Status: ${labelByMode[mode]}. KI-Einstellungen öffnen`}
      className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-separator bg-surface-2 px-3 py-1.5 text-left text-xs font-medium text-label transition hover:bg-fill-3 active:scale-[0.98] ${className}`}
    >
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dotClass[mode]}`} aria-hidden />
      <span className="min-w-0 truncate">{compact ? shortByMode[mode] : labelByMode[mode]}</span>
    </button>
  )
}
