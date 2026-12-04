import type { RefObject } from 'react'
import { Check, Eraser, Eye, EyeOff, Keyboard, PenLine, Trash2, Undo2, X } from 'lucide-react'
import { RailButton, WidthButton } from '../../components/CanvasRail'
import type { ExercisePhase } from '../../components/ExerciseShell'
import { HangulCanvas, type HangulCanvasHandle } from '../../components/HangulCanvas'
import { HangulKeyboard, useDubeolsikInput } from '../../components/HangulKeyboard'
import { Button } from '../../components/ui'
import type { PalmGuard } from '../../lib/palmGuard'
import type { CanvasBackground, KeyboardLayout } from '../../types'
import { AudioControls } from './AudioControls'

export type PracticeInputMode = 'canvas' | 'keyboard'

export interface PracticeInputProps {
  mode: PracticeInputMode
  canvasRef: RefObject<HangulCanvasHandle | null>
  background: CanvasBackground
  templateText?: string
  showTemplate?: boolean
  syllableCount?: number
  strokeWidth: number
  handedness: 'right' | 'left'
  penOnly: boolean
  onPenOnlyChange: (v: boolean) => void
  erasing: boolean
  onErasingChange: (v: boolean) => void
  palmGuard: PalmGuard
  onStrokeCountChange: (count: number) => void
  typed: string
  onTypedChange: (v: string) => void
  keyboardLayout: KeyboardLayout
  onKeyboardLayoutChange: (l: KeyboardLayout) => void
  onEnter?: () => void
  disabled: boolean
  /** Aktiviert die Selbst-Check-Überlagerung (wenn checkOrder auf 'manual' fällt) */
  manualTarget?: string | null
  manualGerman?: string
  onManualDecision?: (correct: boolean) => void
}

/**
 * Zweimodaler Eingabebereich (Handschrift auf HangulCanvas oder 2-Set-Tastatur) für Zone 2 von ExerciseShell.
 */
export function PracticeInput({
  mode,
  canvasRef,
  background,
  templateText = '',
  showTemplate = false,
  syllableCount = 2,
  strokeWidth,
  handedness,
  penOnly,
  onPenOnlyChange,
  erasing,
  onErasingChange,
  palmGuard,
  onStrokeCountChange,
  typed,
  onTypedChange,
  keyboardLayout,
  onKeyboardLayoutChange,
  onEnter,
  disabled,
  manualTarget,
  manualGerman,
  onManualDecision,
}: PracticeInputProps) {
  const dubeolsik = useDubeolsikInput({
    value: typed,
    onChange: onTypedChange,
    enabled: mode === 'keyboard' && !disabled,
    onEnter,
  })

  if (manualTarget && onManualDecision) {
    return (
      <div className="flex h-full min-h-0 flex-col items-center justify-center rounded-2xl border border-separator bg-surface p-5 text-center">
        <p className="text-xs font-medium tracking-wide text-label-2 uppercase">Selbst-Check</p>
        <p className="font-ko mt-2 text-4xl font-bold text-label sm:text-5xl">{manualTarget}</p>
        {manualGerman && <p className="mt-1 text-sm text-label-2">{manualGerman}</p>}
        <div className="mt-3">
          <AudioControls text={manualTarget} compact />
        </div>
        <p className="mt-4 text-xs text-label-2">Stimmt deine Handschrift mit der Lösung überein?</p>
        <div className="mt-3 flex flex-wrap justify-center gap-2.5">
          <Button variant="secondary" onClick={() => onManualDecision(false)}>
            <X size={16} className="text-danger" />
            <span>Noch nicht richtig</span>
          </Button>
          <Button variant="primary" onClick={() => onManualDecision(true)}>
            <Check size={16} />
            <span>Richtig geschrieben</span>
          </Button>
        </div>
      </div>
    )
  }

  if (mode === 'keyboard') {
    return (
      <div className="flex h-full min-h-0 flex-col justify-between gap-2.5">
        <div className="flex min-h-0 flex-1 flex-col justify-center">
          <label htmlFor="practice-ko-input" className="sr-only">
            Koreanische Antwort eingeben
          </label>
          <input
            id="practice-ko-input"
            type="text"
            autoFocus
            disabled={disabled}
            value={typed}
            onChange={(e) => onTypedChange(e.target.value)}
            onKeyDown={dubeolsik.onKeyDown}
            onBlur={dubeolsik.onBlur}
            placeholder="Koreanisch tippen (2-Set aktiv)…"
            className="font-ko input !min-h-14 text-center !text-2xl font-semibold"
          />
          {dubeolsik.composing && (
            <p className="mt-1 text-center text-xs text-label-3">
              Silbe in Eingabe: <span className="font-ko font-semibold text-accent">{dubeolsik.composing}</span>
            </p>
          )}
        </div>
        <HangulKeyboard
          layout={keyboardLayout}
          onLayoutChange={onKeyboardLayoutChange}
          onInputJamo={dubeolsik.inputJamo}
          onBackspace={dubeolsik.backspace}
          onSpace={dubeolsik.space}
          onEnter={onEnter}
          defaultOpen
          className="shrink-0"
        />
      </div>
    )
  }

  return (
    <HangulCanvas
      ref={canvasRef}
      background={background}
      templateText={templateText}
      showTemplate={showTemplate}
      syllableCount={syllableCount}
      strokeWidth={strokeWidth}
      handedness={handedness}
      penOnly={penOnly}
      onPenOnlyChange={onPenOnlyChange}
      erasing={erasing}
      onErasingChange={onErasingChange}
      disabled={disabled}
      palmGuard={palmGuard}
      onStrokeCountChange={onStrokeCountChange}
    />
  )
}

export interface PracticeDockToolsProps {
  mode: PracticeInputMode
  onToggleMode: () => void
  phase: ExercisePhase
  strokeCount: number
  hasTyped: boolean
  erasing: boolean
  onToggleErasing: () => void
  onUndo: () => void
  onClear: () => void
  strokeWidth: number
  onStrokeWidthChange: (w: number) => void
  allowTemplateToggle?: boolean
  showTemplate?: boolean
  onToggleTemplate?: () => void
}

/**
 * Werkzeugleiste für Zone 3 (Action-Dock) passend zu Handschrift bzw. Tastatur.
 */
export function PracticeDockTools({
  mode,
  onToggleMode,
  phase,
  strokeCount,
  hasTyped,
  erasing,
  onToggleErasing,
  onUndo,
  onClear,
  strokeWidth,
  onStrokeWidthChange,
  allowTemplateToggle = false,
  showTemplate = false,
  onToggleTemplate,
}: PracticeDockToolsProps) {
  const locked = phase !== 'input'

  return (
    <>
      {mode === 'canvas' ? (
        <>
          <RailButton onClick={onUndo} disabled={locked || strokeCount === 0} label="Letzten Strich rückgängig">
            <Undo2 size={18} />
          </RailButton>
          <RailButton on={erasing} onClick={onToggleErasing} disabled={locked} label="Strich-Radierer">
            <Eraser size={18} />
          </RailButton>
          <RailButton onClick={onClear} disabled={locked || strokeCount === 0} label="Zeichenfeld leeren">
            <Trash2 size={18} />
          </RailButton>
          <WidthButton value={strokeWidth} onChange={onStrokeWidthChange} />
          {allowTemplateToggle && onToggleTemplate && (
            <RailButton
              on={showTemplate}
              onClick={onToggleTemplate}
              disabled={locked}
              label={showTemplate ? 'Vorlage ausblenden' : 'Blasse Vorlage einblenden'}
            >
              {showTemplate ? <Eye size={18} /> : <EyeOff size={18} />}
            </RailButton>
          )}
        </>
      ) : (
        <RailButton onClick={onClear} disabled={locked || !hasTyped} label="Eingabe leeren">
          <Trash2 size={18} />
        </RailButton>
      )}
      <RailButton
        on={mode === 'keyboard'}
        onClick={onToggleMode}
        disabled={locked}
        label={mode === 'canvas' ? 'Zur 2-Set-Tastatur wechseln' : 'Zum Zeichenfeld wechseln'}
      >
        {mode === 'canvas' ? <Keyboard size={18} /> : <PenLine size={18} />}
      </RailButton>
    </>
  )
}
