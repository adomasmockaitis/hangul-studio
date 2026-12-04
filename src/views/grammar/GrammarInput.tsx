import type { RefObject } from 'react'
import { Eraser, Keyboard, PenLine, RotateCcw, Trash2 } from 'lucide-react'
import { HangulCanvas, type HangulCanvasHandle } from '../../components/HangulCanvas'
import { HangulKeyboard, useDubeolsikInput } from '../../components/HangulKeyboard'
import { aiRouter } from '../../lib/aiRouter'
import { readLine } from '../../lib/ink'
import type { PalmGuard } from '../../lib/palmGuard'
import type { KeyboardLayout, Settings } from '../../types'

export type GrammarInputMode = 'write' | 'keyboard'

export interface CanvasRecognitionResult {
  text: string
  via: 'gemini' | 'inputtools' | 'manual'
}

/**
 * Erkennt koreanische Handschrift vom `HangulCanvas` über `aiRouter` (`fastVision`)
 * oder Google Input Tools (`readLine`), mit sauberem Offline-Fallback (`manual`).
 */
export async function recognizeGrammarCanvas(
  canvas: HangulCanvasHandle | null,
  expected: string,
  settings: Settings,
): Promise<CanvasRecognitionResult> {
  if (!canvas || canvas.getStrokeCount() === 0) {
    return { text: '', via: 'manual' }
  }

  const strokes = canvas.getStrokes()
  const enabledMethods = new Set(
    settings.checkOrder.filter((s) => s.enabled).map((s) => s.method),
  )

  for (const step of settings.checkOrder) {
    if (!step.enabled) continue

    if (step.method === 'gemini' && aiRouter.hasKey()) {
      const png = canvas.exportPng()
      if (png) {
        try {
          const res = await aiRouter.text(
            'fastVision',
            [
              { inlineData: { mimeType: 'image/png', data: png } },
              {
                text:
                  `Lies diese koreanische Handschrift (erwartet etwa: „${expected}“). ` +
                  'Gib ausschließlich den erkannten koreanischen Text in Hangul ohne Erklärung aus.',
              },
            ],
            {
              timeoutMs: Math.max(2500, (settings.geminiTimeoutSec || 5) * 1000),
              maxTokens: 64,
            },
          )
          const cleaned = res.data.replace(/[^\uAC00-\uD7A3\u3131-\u3163\s.,!?]/g, '').trim()
          if (cleaned) return { text: cleaned, via: 'gemini' }
        } catch {
          /* Weiter zur nächsten Methode */
        }
      }
    }

    if (step.method === 'inputtools') {
      try {
        const line = await readLine(strokes, {
          expected,
          lineWidth: settings.strokeWidth,
        })
        if (line.text.trim()) {
          return { text: line.text.trim(), via: 'inputtools' }
        }
      } catch {
        /* Offline / CORS -> manueller Fallback */
      }
    }
  }

  if (!enabledMethods.has('gemini') && !enabledMethods.has('inputtools')) {
    return { text: '', via: 'manual' }
  }

  return { text: '', via: 'manual' }
}

export interface GrammarDockToolsProps {
  mode: GrammarInputMode
  onModeChange: (mode: GrammarInputMode) => void
  canvasRef: RefObject<HangulCanvasHandle | null>
  erasing: boolean
  onErasingChange: (v: boolean) => void
  strokeCount: number
  disabled?: boolean
  showNullQuick?: boolean
  onInsertNull?: () => void
}

/** Kompakte Werkzeug-Leiste für das Action-Dock der `ExerciseShell`. */
export function GrammarDockTools({
  mode,
  onModeChange,
  canvasRef,
  erasing,
  onErasingChange,
  strokeCount,
  disabled = false,
  showNullQuick = false,
  onInsertNull,
}: GrammarDockToolsProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={() => onModeChange(mode === 'write' ? 'keyboard' : 'write')}
        aria-label={mode === 'write' ? 'Zur 2-Set-Tastatur wechseln' : 'Zum Handschriftfeld wechseln'}
        title={mode === 'write' ? 'Tippen (2-Set-Tastatur)' : 'Schreiben (Stift / Finger)'}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-2xl border border-separator bg-surface-2 px-3 text-xs font-medium text-label transition hover:bg-accent-soft active:scale-95"
      >
        {mode === 'write' ? <Keyboard size={16} /> : <PenLine size={16} />}
        <span className="hidden sm:inline">{mode === 'write' ? 'Tastatur' : 'Stift'}</span>
      </button>

      {mode === 'write' && (
        <>
          <button
            type="button"
            disabled={disabled || strokeCount === 0}
            onClick={() => canvasRef.current?.undo()}
            aria-label="Letzten Strich rückgängig"
            title="Rückgängig"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-separator bg-surface-2 text-label transition hover:bg-accent-soft active:scale-95 disabled:pointer-events-none disabled:opacity-40"
          >
            <RotateCcw size={16} />
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onErasingChange(!erasing)}
            aria-pressed={erasing}
            aria-label="Strich-Radierer"
            title="Radierer"
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl border transition active:scale-95 disabled:pointer-events-none disabled:opacity-40 ${
              erasing
                ? 'border-accent bg-accent text-white'
                : 'border-separator bg-surface-2 text-label hover:bg-accent-soft'
            }`}
          >
            <Eraser size={16} />
          </button>
          <button
            type="button"
            disabled={disabled || strokeCount === 0}
            onClick={() => canvasRef.current?.clear()}
            aria-label="Zeichenfeld leeren"
            title="Leeren"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-separator bg-surface-2 text-label transition hover:bg-accent-soft active:scale-95 disabled:pointer-events-none disabled:opacity-40"
          >
            <Trash2 size={16} />
          </button>
        </>
      )}

      {showNullQuick && onInsertNull && (
        <button
          type="button"
          disabled={disabled}
          onClick={onInsertNull}
          aria-label="Null-Partikel Ø wählen"
          title="Keine Partikel (Ø)"
          className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-separator bg-surface-2 px-3 text-xs font-semibold text-label transition hover:bg-accent-soft active:scale-95 disabled:pointer-events-none disabled:opacity-40"
        >
          Ø keine
        </button>
      )}
    </div>
  )
}

export interface GrammarInputAreaProps {
  mode: GrammarInputMode
  textValue: string
  onTextChange: (next: string) => void
  onSubmit?: () => void
  placeholder?: string
  canvasRef: RefObject<HangulCanvasHandle | null>
  syllableCount?: number
  templateText?: string
  showTemplate?: boolean
  erasing: boolean
  onErasingChange: (v: boolean) => void
  onStrokeCountChange: (count: number) => void
  palmGuard: PalmGuard
  settings: Settings
  onPenOnlyChange: (penOnly: boolean) => void
  onLayoutChange: (layout: KeyboardLayout) => void
  disabled?: boolean
}

/**
 * Einheitliches Eingabefeld für Zone 2 (Handschrift auf `HangulCanvas` oder 2-Set-Tastatur).
 */
export function GrammarInputArea({
  mode,
  textValue,
  onTextChange,
  onSubmit,
  placeholder = 'Koreanische Antwort eingeben…',
  canvasRef,
  syllableCount = 2,
  templateText = '',
  showTemplate = false,
  erasing,
  onErasingChange,
  onStrokeCountChange,
  palmGuard,
  settings,
  onPenOnlyChange,
  onLayoutChange,
  disabled = false,
}: GrammarInputAreaProps) {
  const dubeolsik = useDubeolsikInput({
    value: textValue,
    onChange: onTextChange,
    enabled: mode === 'keyboard' && !disabled,
    onEnter: onSubmit,
  })

  if (mode === 'write') {
    return (
      <div className="min-h-0 flex-1">
        <HangulCanvas
          ref={canvasRef}
          background={settings.canvasBackground}
          syllableCount={syllableCount}
          templateText={templateText}
          showTemplate={showTemplate}
          strokeWidth={settings.strokeWidth}
          handedness={settings.handedness}
          penOnly={settings.penOnlyMode}
          onPenOnlyChange={onPenOnlyChange}
          erasing={erasing}
          onErasingChange={onErasingChange}
          disabled={disabled}
          palmGuard={palmGuard}
          onStrokeCountChange={onStrokeCountChange}
        />
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between gap-2 overflow-y-auto">
      <div className="rounded-2xl border border-separator bg-surface p-3">
        <label className="mb-1.5 block text-xs font-medium text-label-2">
          2-Set-Hangul-Eingabe ({settings.keyboardLayout === 'de' ? 'DE QWERTZ' : 'EN QWERTY'})
        </label>
        <input
          type="text"
          lang="ko"
          value={textValue}
          onChange={(e) => onTextChange(e.target.value)}
          onKeyDown={dubeolsik.onKeyDown}
          onBlur={dubeolsik.onBlur}
          disabled={disabled}
          placeholder={placeholder}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className="min-h-12 w-full rounded-xl border border-separator bg-surface-2 px-3.5 py-2 text-xl font-semibold text-label outline-none transition focus:border-accent"
        />
      </div>

      <HangulKeyboard
        layout={settings.keyboardLayout}
        onLayoutChange={onLayoutChange}
        onInputJamo={dubeolsik.inputJamo}
        onBackspace={dubeolsik.backspace}
        onSpace={dubeolsik.space}
        onEnter={onSubmit}
        defaultOpen
      />
    </div>
  )
}
