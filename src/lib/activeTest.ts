import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { Tab } from './route'

/**
 * Läuft gerade ein Test (Quiz/Diktat) oder eine Klausur?
 * - Quiz/Diktat (ohne allowedTabs): nur der Wechsel ins Wörterbuch fragt nach; alle anderen Tabs laufen normal.
 * - Klausur (mit allowedTabs): alle nicht erlaubten Tabs sind in der Navigation gesperrt (Schloss) und fragen vor dem Abgeben nach.
 */
export interface ActiveTest {
  label: string
  end: () => void
  allowedTabs?: Tab[]
}

let current: ActiveTest | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export const getActiveTest = () => current

export function useCurrentActiveTest(): ActiveTest | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => current,
  )
}

export function useActiveTest(active: boolean, label: string, end: () => void, allowedTabs?: Tab[]) {
  const endRef = useRef(end)
  endRef.current = end
  const tabsKey = allowedTabs?.join(',') ?? ''
  useEffect(() => {
    if (!active) return
    const entry: ActiveTest = {
      label,
      end: () => endRef.current(),
      ...(allowedTabs ? { allowedTabs } : {}),
    }
    current = entry
    emit()
    return () => {
      if (current === entry) {
        current = null
        emit()
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, label, tabsKey])
}
