import { useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent } from 'react'
import type { KeyboardLayout } from '../types'
import {
  KEY_TO_JAMO,
  KEYBOARD_ROWS,
  codeToJamo,
  createComposer,
  detectKeyboardLayout,
  getKeyLabel,
  type DubeolsikComposer,
} from '../lib/dubeolsik'

// =====================================================================
// Hook: useDubeolsikInput
// =====================================================================

export interface UseDubeolsikInputOptions {
  /** Aktueller Textwert (kontrolliert) */
  value: string
  /** Callback bei jeder Textänderung */
  onChange: (nextValue: string) => void
  /** Aktivierung (Standard: true). Wenn false, werden alle Tasten unverändert durchgelassen */
  enabled?: boolean
  /** Callback bei Enter (z. B. Absenden / Prüfen) */
  onEnter?: () => void
  /** Mehrzeilige Eingabe erlauben (Enter fügt '\n' ein, wenn kein onEnter gesetzt ist) */
  multiline?: boolean
}

export interface UseDubeolsikInputResult {
  /** keydown-Handler für Input, Textarea oder fokussierbares Eingabefeld */
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
  /** blur-Handler zum Abschließen einer offenen Silbenkomposition */
  onBlur: () => void
  /** Einzelnes Jamo direkt eingeben (z. B. per Tipp auf virtuelle Taste) */
  inputJamo: (jamo: string) => void
  /** Physischen Tastencode direkt eingeben */
  inputCode: (code: string, shift?: boolean) => boolean
  /** Jamo-genaues Backspace auslösen */
  backspace: () => void
  /** Leerzeichen einfügen (schließt laufende Komposition ab) */
  space: () => void
  /** Laufende Komposition abschließen */
  commit: () => void
  /** Aktuell in Komposition befindliche Silbe (leer, wenn nichts offen ist) */
  composing: string
}

export function useDubeolsikInput({
  value,
  onChange,
  enabled = true,
  onEnter,
  multiline = false,
}: UseDubeolsikInputOptions): UseDubeolsikInputResult {
  const composerRef = useRef<DubeolsikComposer | null>(null)
  if (!composerRef.current) {
    composerRef.current = createComposer(value)
  }

  const [composing, setComposing] = useState('')

  // Extern geänderten Wert (z. B. Reset, Einfügen per Strg+V) mit dem Composer synchronisieren
  useEffect(() => {
    const composer = composerRef.current
    if (composer && composer.text !== value) {
      composer.reset(value)
      setComposing('')
    }
  }, [value])

  const ensureSynced = useCallback((): DubeolsikComposer => {
    const composer = composerRef.current!
    if (composer.text !== value) {
      composer.reset(value)
    }
    return composer
  }, [value])

  const emit = useCallback(
    (composer: DubeolsikComposer) => {
      setComposing(composer.composing)
      onChange(composer.text)
    },
    [onChange],
  )

  const inputJamo = useCallback(
    (jamo: string) => {
      const composer = ensureSynced()
      composer.input(jamo)
      emit(composer)
    },
    [ensureSynced, emit],
  )

  const inputCode = useCallback(
    (code: string, shift = false): boolean => {
      const composer = ensureSynced()
      const handled = composer.inputCode(code, shift)
      if (handled) {
        emit(composer)
      }
      return handled
    },
    [ensureSynced, emit],
  )

  const backspace = useCallback(() => {
    const composer = ensureSynced()
    composer.backspace()
    emit(composer)
  }, [ensureSynced, emit])

  const space = useCallback(() => {
    const composer = ensureSynced()
    composer.input(' ')
    emit(composer)
  }, [ensureSynced, emit])

  const commit = useCallback(() => {
    const composer = ensureSynced()
    if (composer.composing) {
      composer.commit()
      setComposing('')
    }
  }, [ensureSynced])

  const onBlur = useCallback(() => {
    commit()
  }, [commit])

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (!enabled) return
      // Betriebssystem-IME nicht stören, falls bereits aktiv
      if (event.nativeEvent.isComposing) return
      // Nur reine Tasten oder Shift abfangen – Strg/Meta/Alt-Kombinationen immer durchlassen
      if (event.ctrlKey || event.metaKey || event.altKey) return

      if (event.code === 'Backspace' || event.key === 'Backspace') {
        event.preventDefault()
        backspace()
        return
      }

      if (event.code === 'Space' || event.key === ' ') {
        event.preventDefault()
        space()
        return
      }

      if (event.code === 'Enter' || event.code === 'NumpadEnter' || event.key === 'Enter') {
        const composer = ensureSynced()
        const hadComposing = composer.composing.length > 0
        composer.commit()
        if (hadComposing) {
          setComposing('')
          onChange(composer.text)
        }
        if (onEnter) {
          event.preventDefault()
          onEnter()
          return
        }
        const isTextarea = (event.target as HTMLElement | null)?.tagName === 'TEXTAREA'
        if (multiline || isTextarea) {
          event.preventDefault()
          composer.input('\n')
          emit(composer)
        }
        return
      }

      const jamo = codeToJamo(event.code, event.shiftKey)
      if (jamo) {
        event.preventDefault()
        const composer = ensureSynced()
        composer.input(jamo)
        emit(composer)
        return
      }

      // Bei anderen Navigations- oder Satzzeichen-Tasten laufende Silbe abschließen
      if (event.key.length === 1 || event.key.startsWith('Arrow') || event.key === 'Home' || event.key === 'End') {
        commit()
      }
    },
    [enabled, backspace, space, ensureSynced, onChange, onEnter, multiline, emit, commit],
  )

  return {
    onKeyDown,
    onBlur,
    inputJamo,
    inputCode,
    backspace,
    space,
    commit,
    composing,
  }
}

// =====================================================================
// 1-Klick-Pill: DE | EN Layout-Umschalter
// =====================================================================

export interface KeyboardLayoutPillProps {
  /** Kontrolliertes Layout ('de' | 'en'). Ohne Angabe erfolgt automatische Erkennung */
  value?: KeyboardLayout
  /** Callback beim Umschalten */
  onChange?: (layout: KeyboardLayout) => void
  className?: string
}

export function KeyboardLayoutPill({ value, onChange, className = '' }: KeyboardLayoutPillProps) {
  const [detected, setDetected] = useState<KeyboardLayout>('de')

  useEffect(() => {
    if (value !== undefined) return
    let active = true
    void detectKeyboardLayout().then((layout) => {
      if (active) setDetected(layout)
    })
    return () => {
      active = false
    }
  }, [value])

  const current: KeyboardLayout = value ?? detected

  const selectLayout = (next: KeyboardLayout) => {
    if (value === undefined) {
      setDetected(next)
    }
    if (next !== current) {
      onChange?.(next)
    }
  }

  const keepFocus = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
  }

  return (
    <div
      role="group"
      aria-label="Tastaturlayout wählen"
      className={`inline-flex items-center rounded-full border border-separator bg-surface-2 p-0.5 ${className}`}
    >
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => selectLayout('de')}
        aria-pressed={current === 'de'}
        title="Deutsches Layout (QWERTZ)"
        className={`min-h-[44px] min-w-[44px] rounded-full px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
          current === 'de' ? 'bg-accent-soft text-accent' : 'text-label-2 hover:text-label'
        }`}
      >
        DE
      </button>
      <span aria-hidden="true" className="px-0.5 text-xs text-label-3 select-none">
        |
      </span>
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => selectLayout('en')}
        aria-pressed={current === 'en'}
        title="Englisches Layout (QWERTY)"
        className={`min-h-[44px] min-w-[44px] rounded-full px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
          current === 'en' ? 'bg-accent-soft text-accent' : 'text-label-2 hover:text-label'
        }`}
      >
        EN
      </button>
    </div>
  )
}

// =====================================================================
// Visuelle 2-Set-Tastenleiste (3 Reihen + Shift, ein-/ausblendbar)
// =====================================================================

export interface HangulKeyboardProps {
  /** Physisches Tastaturlayout ('de' | 'en'). Ohne Angabe erfolgt automatische Erkennung */
  layout?: KeyboardLayout
  /** Callback beim Umschalten des Layouts */
  onLayoutChange?: (layout: KeyboardLayout) => void
  /** Wird beim Antippen einer Jamo-Taste ausgelöst (bereits inkl. Shift-Variante) */
  onInputJamo?: (jamo: string) => void
  /** Wird beim Antippen von Backspace ausgelöst */
  onBackspace?: () => void
  /** Wird beim Antippen der Leertaste ausgelöst */
  onSpace?: () => void
  /** Optionaler Callback beim Antippen von Enter */
  onEnter?: () => void
  /** Sichtbarkeit der Tastenleiste (kontrolliert) */
  open?: boolean
  /** Anfangssichtbarkeit (unkontrolliert, Standard: true) */
  defaultOpen?: boolean
  /** Callback beim Ein-/Ausblenden */
  onOpenChange?: (open: boolean) => void
  className?: string
}

export function HangulKeyboard({
  layout,
  onLayoutChange,
  onInputJamo,
  onBackspace,
  onSpace,
  onEnter,
  open,
  defaultOpen = true,
  onOpenChange,
  className = '',
}: HangulKeyboardProps) {
  const [internalLayout, setInternalLayout] = useState<KeyboardLayout>('de')
  const [internalOpen, setInternalOpen] = useState(defaultOpen)
  const [shiftActive, setShiftActive] = useState(false)

  useEffect(() => {
    if (layout !== undefined) return
    let active = true
    void detectKeyboardLayout().then((detected) => {
      if (active) setInternalLayout(detected)
    })
    return () => {
      active = false
    }
  }, [layout])

  const activeLayout: KeyboardLayout = layout ?? internalLayout
  const isOpen: boolean = open ?? internalOpen

  const handleLayoutChange = (next: KeyboardLayout) => {
    if (layout === undefined) {
      setInternalLayout(next)
    }
    onLayoutChange?.(next)
  }

  const toggleOpen = () => {
    const next = !isOpen
    if (open === undefined) {
      setInternalOpen(next)
    }
    onOpenChange?.(next)
  }

  const handleKeyTap = (code: string) => {
    const jamo = codeToJamo(code, shiftActive)
    if (!jamo) return
    onInputJamo?.(jamo)
    if (shiftActive) {
      setShiftActive(false)
    }
  }

  // Fokus im aktiven Eingabefeld behalten, wenn virtuelle Tasten angetippt werden
  const keepFocus = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
  }

  return (
    <section
      aria-label="Virtuelle 2-Set-Hangul-Tastatur"
      className={`rounded-2xl border border-separator bg-surface p-2.5 text-label ${className}`}
    >
      {/* Kopfzeile: Ein-/Ausblenden + Layout-Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={toggleOpen}
          aria-expanded={isOpen}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-separator bg-surface-2 px-3 text-xs font-medium text-label-2 transition-colors hover:text-label focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span>{isOpen ? 'Tastatur ausblenden' : 'Tastatur einblenden'}</span>
          <span aria-hidden="true" className="text-label-3">
            {isOpen ? '▾' : '▸'}
          </span>
        </button>

        <div className="flex items-center gap-2">
          <span className="hidden text-xs text-label-3 sm:inline">
            {activeLayout === 'de' ? 'DE (QWERTZ)' : 'EN (QWERTY)'}
          </span>
          <KeyboardLayoutPill value={activeLayout} onChange={handleLayoutChange} />
        </div>
      </div>

      {/* Tastenfeld: 3 Reihen + Shift / Backspace / Leerzeichen */}
      {isOpen && (
        <div className="mt-2.5 flex flex-col gap-1.5 select-none">
          {/* Reihe 1 (10 Tasten) */}
          <div className="grid grid-cols-10 gap-1">
            {KEYBOARD_ROWS[0].map((code) => {
              const mapping = KEY_TO_JAMO[code]
              const hasShiftVariant = Boolean(mapping?.shift)
              const displayJamo = shiftActive && mapping?.shift ? mapping.shift : (mapping?.normal ?? '')
              const keyLabel = getKeyLabel(code, activeLayout)

              return (
                <button
                  key={code}
                  type="button"
                  onMouseDown={keepFocus}
                  onClick={() => handleKeyTap(code)}
                  aria-label={`${displayJamo} (Taste ${keyLabel})`}
                  className={`relative flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-0.5 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    shiftActive && hasShiftVariant
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-separator bg-surface-2 text-label active:bg-accent-soft'
                  }`}
                >
                  <span className="text-[10px] leading-none font-medium text-label-3">{keyLabel}</span>
                  <span className="mt-0.5 text-base leading-none font-semibold">{displayJamo}</span>
                </button>
              )
            })}
          </div>

          {/* Reihe 2 (9 Tasten, leicht eingerückt) */}
          <div className="mx-auto grid w-[94%] grid-cols-9 gap-1">
            {KEYBOARD_ROWS[1].map((code) => {
              const mapping = KEY_TO_JAMO[code]
              const displayJamo = mapping?.normal ?? ''
              const keyLabel = getKeyLabel(code, activeLayout)

              return (
                <button
                  key={code}
                  type="button"
                  onMouseDown={keepFocus}
                  onClick={() => handleKeyTap(code)}
                  aria-label={`${displayJamo} (Taste ${keyLabel})`}
                  className="relative flex min-h-[44px] flex-col items-center justify-center rounded-xl border border-separator bg-surface-2 px-0.5 py-1 text-label transition-colors active:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span className="text-[10px] leading-none font-medium text-label-3">{keyLabel}</span>
                  <span className="mt-0.5 text-base leading-none font-semibold">{displayJamo}</span>
                </button>
              )
            })}
          </div>

          {/* Reihe 3 (Shift + 7 Tasten + Backspace) */}
          <div className="flex items-stretch gap-1">
            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={() => setShiftActive((prev) => !prev)}
              aria-pressed={shiftActive}
              aria-label={shiftActive ? 'Umschalt aktiv' : 'Umschalt für Doppelkonsonanten'}
              className={`flex min-h-[44px] min-w-[44px] flex-[1.35] flex-col items-center justify-center rounded-xl border px-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                shiftActive
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-separator bg-surface-2 text-label-2 hover:text-label'
              }`}
            >
              <span aria-hidden="true" className="text-sm leading-none">
                ⇧
              </span>
              <span className="mt-0.5 text-[10px] leading-none">Shift</span>
            </button>

            <div className="grid flex-[7] grid-cols-7 gap-1">
              {KEYBOARD_ROWS[2].map((code) => {
                const mapping = KEY_TO_JAMO[code]
                const displayJamo = mapping?.normal ?? ''
                const keyLabel = getKeyLabel(code, activeLayout)

                return (
                  <button
                    key={code}
                    type="button"
                    onMouseDown={keepFocus}
                    onClick={() => handleKeyTap(code)}
                    aria-label={`${displayJamo} (Taste ${keyLabel})`}
                    className="relative flex min-h-[44px] flex-col items-center justify-center rounded-xl border border-separator bg-surface-2 px-0.5 py-1 text-label transition-colors active:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <span className="text-[10px] leading-none font-medium text-label-3">{keyLabel}</span>
                    <span className="mt-0.5 text-base leading-none font-semibold">{displayJamo}</span>
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={() => onBackspace?.()}
              aria-label="Löschen"
              className="flex min-h-[44px] min-w-[44px] flex-[1.35] items-center justify-center rounded-xl border border-separator bg-surface-2 px-1.5 text-base font-medium text-label-2 transition-colors hover:text-label active:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              ⌫
            </button>
          </div>

          {/* Untere Funktionsleiste: Leerzeichen (+ optional Enter) */}
          <div className="flex items-stretch gap-1.5 pt-0.5">
            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={() => onSpace?.()}
              aria-label="Leerzeichen"
              className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-separator bg-surface-2 px-4 text-xs font-medium text-label-2 transition-colors hover:text-label active:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Leerzeichen
            </button>
            {onEnter && (
              <button
                type="button"
                onMouseDown={keepFocus}
                onClick={onEnter}
                aria-label="Bestätigen"
                className="flex min-h-[44px] min-w-[76px] items-center justify-center rounded-xl border border-accent bg-accent-soft px-4 text-xs font-semibold text-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                Enter ↵
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
