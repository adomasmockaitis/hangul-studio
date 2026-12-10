import { useSyncExternalStore } from 'react'

/**
 * Hash-Routing für Hangul Studio v2:
 *   #/heute
 *   #/lernen/(kurs|frei|klausur)/*
 *   #/geschichten/*
 *   #/sprechen/*
 *   #/woerter
 *   #/einstellungen/<sektion>
 *   #/labor
 */
export type MainTab = 'heute' | 'lernen' | 'geschichten' | 'sprechen' | 'woerter'
export type Tab = MainTab | 'einstellungen' | 'labor'
export type LearnSection = 'kurs' | 'frei' | 'klausur'
export type SettingsSection = '' | 'konto' | 'ki' | 'schreiben' | 'darstellung' | 'daten'

export interface Route {
  tab: Tab
  sub: string
  rest: string
}

export const MAIN_TABS: readonly MainTab[] = ['heute', 'lernen', 'geschichten', 'sprechen', 'woerter']
export const ALL_TABS: readonly Tab[] = [...MAIN_TABS, 'einstellungen', 'labor']
export const LEARN_SECTIONS: readonly LearnSection[] = ['kurs', 'frei', 'klausur']

const SINGLE_SEGMENT_TABS: readonly Tab[] = ['heute', 'woerter', 'labor']

export function parseLearnSection(sub: string): LearnSection {
  return (LEARN_SECTIONS as readonly string[]).includes(sub) ? (sub as LearnSection) : 'kurs'
}

/** Zerlegt einen Location-Hash (z. B. "#/lernen/frei/vokabeln") in Tab, Unterseite und Restpfad. */
export function parseHash(hash: string): Route {
  const clean = hash.replace(/^#/, '').replace(/^\/+|\/+$/g, '')
  if (!clean) return { tab: 'heute', sub: '', rest: '' }

  const parts = clean.split('/').filter(Boolean)
  const first = parts[0] ?? ''
  if (!(ALL_TABS as readonly string[]).includes(first)) {
    return { tab: 'heute', sub: '', rest: '' }
  }

  const tab = first as Tab
  if ((SINGLE_SEGMENT_TABS as readonly string[]).includes(tab)) {
    return { tab, sub: '', rest: '' }
  }

  if (tab === 'lernen') {
    const rawSub = parts[1] ?? ''
    if (!rawSub) return { tab: 'lernen', sub: 'kurs', rest: '' }
    if (!(LEARN_SECTIONS as readonly string[]).includes(rawSub)) {
      return { tab: 'lernen', sub: 'kurs', rest: '' }
    }
    return { tab: 'lernen', sub: rawSub, rest: parts.slice(2).join('/') }
  }

  return {
    tab,
    sub: parts[1] ?? '',
    rest: parts.slice(2).join('/'),
  }
}

/** Erzeugt einen normalisierten Hash (z. B. "#/lernen/kurs" oder "#/einstellungen/ki"). */
export function buildHash(tab: Tab, sub = '', rest = ''): string {
  const cleanSub = sub.replace(/^\/+|\/+$/g, '')
  const cleanRest = rest.replace(/^\/+|\/+$/g, '')

  if ((SINGLE_SEGMENT_TABS as readonly string[]).includes(tab)) {
    return `#/${tab}`
  }

  if (tab === 'lernen') {
    const section = parseLearnSection(cleanSub)
    return cleanRest ? `#/lernen/${section}/${cleanRest}` : `#/lernen/${section}`
  }

  const segs = [tab, cleanSub, cleanRest].filter(Boolean)
  return `#/${segs.join('/')}`
}

export const formatHash = buildHash

const readHash = () => (typeof window === 'undefined' ? '#/heute' : window.location.hash || '#/heute')

function subscribe(cb: () => void) {
  if (typeof window === 'undefined') return () => undefined
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}

/** Aktuelle Route (reaktiv bei Hash-Änderungen). */
export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, readHash, () => '#/heute')
  return parseHash(hash)
}

/** Navigiert zu einem Pfad oder Hash (z. B. "/lernen/frei" oder "#/einstellungen/ki"). */
export function navigate(path: string, replace = false): void {
  if (typeof window === 'undefined') return
  const parsed = parseHash(path.startsWith('#') ? path : `#${path.startsWith('/') ? path : `/${path}`}`)
  const hash = buildHash(parsed.tab, parsed.sub, parsed.rest)
  if (window.location.hash === hash) return
  if (replace) {
    window.history.replaceState(null, '', hash)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  } else {
    window.location.hash = hash
  }
}
