import { useEffect, useState } from 'react'
import { Monitor, Moon, Sun, Volume2 } from 'lucide-react'
import { detectKeyboardLayout } from '../../lib/dubeolsik'
import { playSound } from '../../lib/sounds'
import { useApp } from '../../store'
import type { CanvasBackground, ThemeMode } from '../../types'
import { KeyboardLayoutPill, useDubeolsikInput } from '../HangulKeyboard'
import { Card, SegmentedControl, Toggle } from '../ui'

const CANVAS_OPTIONS: readonly { value: CanvasBackground; label: string }[] = [
  { value: 'hangul', label: 'Silbenraster' },
  { value: 'grid', label: 'Kariert' },
  { value: 'lined', label: 'Liniert' },
  { value: 'blank', label: 'Blanko' },
] as const

function detectTouchOrPen(): boolean {
  if (typeof window === 'undefined') return false
  if (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) return true
  if ('ontouchstart' in window) return true
  try {
    return window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(any-pointer: coarse)').matches
  } catch {
    return false
  }
}

export function StepSetup() {
  const { settings, updateSettings } = useApp()
  const [hasTouchOrPen] = useState<boolean>(detectTouchOrPen)
  const [testInput, setTestInput] = useState('')
  const [detectedHint, setDetectedHint] = useState<string>('')

  useEffect(() => {
    let alive = true
    void detectKeyboardLayout().then((detected) => {
      if (!alive) return
      setDetectedHint(detected === 'de' ? 'DE (QWERTZ) erkannt' : 'EN (QWERTY) erkannt')
    })
    return () => {
      alive = false
    }
  }, [])

  const dubeolsik = useDubeolsikInput({
    value: testInput,
    onChange: setTestInput,
  })

  return (
    <div className="space-y-3.5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-label">Schreiben, Tastatur & Look</h1>
        <p className="mt-1 text-sm text-label-2">
          Alle Änderungen wirken sofort und lassen sich später jederzeit in den Einstellungen anpassen.
        </p>
      </div>

      <Card className="space-y-4">
        {/* Erscheinungsbild */}
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-label-2">Erscheinungsbild</p>
          <SegmentedControl<ThemeMode>
            label="Erscheinungsbild"
            fullWidth
            value={settings.theme}
            onChange={(theme) => updateSettings({ theme })}
            options={[
              { value: 'light', label: <><Sun size={15} /> Hell</> },
              { value: 'dark', label: <><Moon size={15} /> Dunkel</> },
              { value: 'system', label: <><Monitor size={15} /> System</> },
            ]}
          />
        </div>

        {/* Schreibhand & Nur-Stift */}
        <div className="space-y-2.5 border-t border-separator pt-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-label">Schreibhand</p>
              <p className="text-xs text-label-2">Aktionen liegen gegenüber, damit der Handballen nichts auslöst.</p>
            </div>
            <SegmentedControl<'right' | 'left'>
              label="Schreibhand"
              value={settings.handedness}
              onChange={(handedness) => updateSettings({ handedness })}
              options={[
                { value: 'right', label: 'Rechts' },
                { value: 'left', label: 'Links' },
              ]}
            />
          </div>

          {hasTouchOrPen && (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-2/80 px-3 py-2">
              <div className="min-w-0">
                <p className="text-sm font-medium text-label">„Nur-Stift“-Modus</p>
                <p className="text-xs text-label-2">Ignoriert Handballen- und Finger-Touches auf dem Zeichenfeld.</p>
              </div>
              <Toggle
                checked={settings.penOnlyMode}
                onChange={(penOnlyMode) => updateSettings({ penOnlyMode })}
                label="Nur-Stift-Modus"
              />
            </div>
          )}
        </div>

        {/* DE/EN-Layout + Test-Eingabefeld */}
        <div className="space-y-2 border-t border-separator pt-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-label">2-Set-Tastatur-Layout</p>
              <p className="text-xs text-label-2">
                {detectedHint || 'Ohne Umstellung der Systemtastatur Koreanisch tippen.'}
              </p>
            </div>
            <KeyboardLayoutPill
              value={settings.keyboardLayout}
              onChange={(keyboardLayout) => updateSettings({ keyboardLayout })}
            />
          </div>
          <input
            type="text"
            lang="ko"
            value={testInput}
            onChange={(e) => setTestInput(e.target.value)}
            onKeyDown={dubeolsik.onKeyDown}
            onBlur={dubeolsik.onBlur}
            placeholder="Kurz testen: tippe z. B. g-k-s-r-m-f für 한글 …"
            className="input font-ko"
            aria-label="Test-Eingabefeld für 2-Set-Tastatur"
          />
        </div>

        {/* Zeichenfeld-Stil */}
        <div className="space-y-1.5 border-t border-separator pt-3.5">
          <p className="text-xs font-semibold text-label-2">Zeichenfeld-Stil</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {CANVAS_OPTIONS.map((opt) => {
              const active = settings.canvasBackground === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    playSound('tap')
                    updateSettings({ canvasBackground: opt.value })
                  }}
                  className={`min-h-11 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-separator bg-surface-2 text-label hover:bg-fill-3'
                  }`}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Klänge */}
        <div className="flex items-center justify-between gap-3 border-t border-separator pt-3">
          <div className="flex items-center gap-2.5">
            <Volume2 size={17} className="shrink-0 text-accent" />
            <div>
              <p className="text-sm font-medium text-label">Dezente Klänge</p>
              <p className="text-xs text-label-2">Sanfte Rückmeldung bei richtig, falsch und Abschluss.</p>
            </div>
          </div>
          <Toggle
            checked={settings.soundEffects}
            onChange={(soundEffects) => {
              updateSettings({ soundEffects })
              if (soundEffects) playSound('success')
            }}
            label="Klänge aktivieren"
          />
        </div>
      </Card>
    </div>
  )
}
