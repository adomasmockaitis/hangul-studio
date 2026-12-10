import { useEffect, useRef, useState } from 'react'

/** Gleiche Bedingung wie die Tailwind-Variante `landscape-phone:` in index.css */
export const LANDSCAPE_PHONE = '(orientation: landscape) and (max-height: 540px)'

/** Querformat oder Tablet/Desktop-Breite: Action-Dock liegt seitlich statt unten */
export const SIDE_DOCK_MEDIA = '(orientation: landscape), (min-width: 768px)'

function matchMediaSafe(query: string): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia(query).matches
}

/** Reaktiver Media-Query-Hook (SSR- und Test-sicher) */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => matchMediaSafe(query))

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia(query)
    const update = () => setMatches(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [query])

  return matches
}

/** Handy quer gehalten? */
export function useLandscapePhone(): boolean {
  return useMediaQuery(LANDSCAPE_PHONE)
}

/** Bildschirm im Querformat? */
export function useLandscape(): boolean {
  return useMediaQuery('(orientation: landscape)')
}

/** Tablet oder Querformat: Dock als vertikale Seitenleiste statt unten */
export function useSideDockLayout(): boolean {
  return useMediaQuery(SIDE_DOCK_MEDIA)
}

/** Im Querformat die Aufgabe ganz ins Bild holen (Wort links, Zeichenfeld rechts) */
export function useLandscapeFocus<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const landscape = useLandscapePhone()
  useEffect(() => {
    if (landscape) requestAnimationFrame(() => ref.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }))
  }, [landscape])
  return ref
}
