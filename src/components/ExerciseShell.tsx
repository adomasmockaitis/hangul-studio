import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  Loader2,
  RotateCcw,
  SkipForward,
  X,
} from 'lucide-react'
import type { PalmGuard } from '../lib/palmGuard'
import { useSideDockLayout } from '../lib/useLandscape'

/** Aktueller Zustand der Übung im Action-Dock */
export type ExercisePhase = 'input' | 'checking' | 'feedback'

/** Visuelle Kategorie des Feedback-Banners */
export type FeedbackTone = 'success' | 'danger' | 'warning' | 'neutral'

/** Kompaktes Auswertungs-Feedback für Zone 2 (mit optionalem Details-Sheet) */
export interface ExerciseFeedback {
  /** Farbstimmung des Banners */
  tone: FeedbackTone
  /** Kurzer Haupttitel, z. B. „Richtig!“ oder „Fast richtig“ */
  title: string
  /** Ein- bis zweizeilige Zusammenfassung ohne Layout-Verschiebung */
  summary?: string
  /** Optionaler ausführlicher Inhalt (z. B. Grammatik-Diagnose, Strichfolge), öffnet als Overlay-Sheet */
  details?: ReactNode
  /** Beschriftung des Details-Toggles (Standard: „Details“) */
  detailsLabel?: string
}

/** Props für den einheitlichen No-Scroll-Übungsrahmen (Vokabeln, Grammatik, Diktat, Hangul) */
export interface ExerciseShellProps {
  /** Fortschritt zwischen 0 und 1 (wird auf [0, 1] begrenzt) */
  progress: number
  /** Optionale Fortschrittsanzeige neben dem Balken, z. B. „3 / 10“ */
  progressLabel?: string
  /** Schließt die Übung (Abbrechen-X im fixierten Kopf) */
  onClose?: () => void
  /** Barrierefreie Beschriftung für das Abbrechen-X (Standard: „Übung beenden“) */
  closeLabel?: string
  /** Optionaler Zurück-Button links neben dem Fortschrittsbalken */
  onBack?: () => void
  /** Barrierefreie Beschriftung für Zurück (Standard: „Zurück“) */
  backLabel?: string
  /** Aufgabenstellung in Zone 1, z. B. „Schreibe das koreanische Wort“ */
  prompt?: ReactNode
  /** Zielwort oder Satz-Vorgabe in Zone 1 */
  target?: ReactNode
  /** Audio-Slot in Zone 1 (z. B. Vorlese-Button) */
  audio?: ReactNode
  /** Optionaler Zusatz-Slot rechts im Header (z. B. Modus-Anzeige oder Hilfe-Icon) */
  headerRight?: ReactNode

  /** Zone 2: Hauptarbeitsbereich (`flex-1 min-h-0`), z. B. HangulCanvas, Tastatur oder Auswahlkarten */
  children: ReactNode
  /** Optionales Auswertungs-Feedback in Zone 2 (verdrängt das Action-Dock nicht) */
  feedback?: ExerciseFeedback | null

  /** Aktuelle Phase steuert den primären Button („Prüfen“ → „Prüfe…“ → „Weiter“) an derselben Position */
  phase: ExercisePhase
  /** Wird beim Klick auf „Prüfen“ ausgelöst */
  onCheck: () => void
  /** Wird beim Klick auf „Weiter“ ausgelöst (durch PalmGuard geschützt) */
  onNext: () => void
  /** Deaktiviert den „Prüfen“-Button (z. B. solange das Feld leer ist) */
  checkDisabled?: boolean
  /** Deaktiviert den „Weiter“-Button */
  nextDisabled?: boolean
  /** Beschriftung in Phase 'input' (Standard: „Prüfen“) */
  checkLabel?: string
  /** Beschriftung in Phase 'checking' (Standard: „Prüfe…“) */
  checkingLabel?: string
  /** Beschriftung in Phase 'feedback' (Standard: „Weiter“) */
  nextLabel?: string
  /** Optionaler „Nochmal“-Button in Phase 'feedback' (durch PalmGuard geschützt) */
  onRetry?: () => void
  /** Beschriftung für „Nochmal“ (Standard: „Nochmal“) */
  retryLabel?: string
  /** Optionaler „Überspringen“-Button in Phase 'input' (durch PalmGuard geschützt) */
  onSkip?: () => void
  /** Beschriftung für „Überspringen“ (Standard: „Überspringen“) */
  skipLabel?: string
  /** Werkzeug-Slot im Action-Dock (z. B. Rückgängig, Radierer, Leeren, Vorlage, Tastatur) */
  dockTools?: ReactNode

  /** Schreibhand für Dock-Seite (Querformat/Tablet) bzw. Sicherheitszone (Hochformat); Standard: 'right' */
  handedness?: 'right' | 'left'
  /** Handballen-Schutz: ignoriert Navigations-Aktionen während eines Strichs und 250 ms danach */
  palmGuard?: PalmGuard
  /** Enter-Taste löst Prüfen / Weiter aus, sofern kein Eingabefeld oder Dialog fokussiert ist (Standard: true) */
  enableEnterShortcut?: boolean
  /** Zusätzliche Klassen für den äußeren 100dvh-Container */
  className?: string
}

const TONE_CLASSES: Record<FeedbackTone, string> = {
  success: 'border-success/40 bg-success/12 text-label',
  danger: 'border-danger/40 bg-danger/12 text-label',
  warning: 'border-warning/40 bg-warning/12 text-label',
  neutral: 'border-separator bg-surface-2 text-label',
}

function ToneIcon({ tone }: { tone: FeedbackTone }) {
  if (tone === 'success') return <Check size={18} className="mt-0.5 shrink-0 text-success" />
  if (tone === 'danger') return <X size={18} className="mt-0.5 shrink-0 text-danger" />
  if (tone === 'warning') return <AlertTriangle size={18} className="mt-0.5 shrink-0 text-warning" />
  return <Info size={18} className="mt-0.5 shrink-0 text-accent" />
}

/**
 * Striktes 100dvh-3-Zonen-Layout (SPEC-v3 Abschnitt 3.3):
 * - Zone 1 (Kopf): fixiert, kompakt (Fortschritt, Abbrechen, Aufgabe, Audio)
 * - Zone 2 (Arbeitsbereich): `flex-1 min-h-0` (Children + Inline-Feedback + aufklappbares Details-Sheet)
 * - Zone 3 (Action-Dock): fest verankert, schreibhand-bewusst, `Prüfen` → `Weiter` an exakt derselben Position
 */
export function ExerciseShell({
  progress,
  progressLabel,
  onClose,
  closeLabel = 'Übung beenden',
  onBack,
  backLabel = 'Zurück',
  prompt,
  target,
  audio,
  headerRight,
  children,
  feedback = null,
  phase,
  onCheck,
  onNext,
  checkDisabled = false,
  nextDisabled = false,
  checkLabel = 'Prüfen',
  checkingLabel = 'Prüfe…',
  nextLabel = 'Weiter',
  onRetry,
  retryLabel = 'Nochmal',
  onSkip,
  skipLabel = 'Überspringen',
  dockTools,
  handedness = 'right',
  palmGuard,
  enableEnterShortcut = true,
  className = '',
}: ExerciseShellProps) {
  const sideDock = useSideDockLayout()
  const [detailsOpen, setDetailsOpen] = useState(false)
  const primaryRef = useRef<HTMLButtonElement>(null)

  // Details-Sheet beim Wechsel des Feedbacks schließen
  useEffect(() => {
    setDetailsOpen(false)
  }, [feedback])

  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0))
  const pct = Math.round(clamped * 100)

  const runGuarded = (fn?: () => void) => {
    if (!fn) return
    if (palmGuard) {
      palmGuard.guardAction(fn)
    } else {
      fn()
    }
  }

  // Enter = Hauptaktion (Prüfen / Weiter), solange kein Feld, Knopf oder Dialog den Fokus hat
  useEffect(() => {
    if (!enableEnterShortcut) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.isComposing || e.repeat) return
      const el = e.target as HTMLElement | null
      if (el?.closest('input, textarea, select, button, a, [role="dialog"], [role="alertdialog"]')) return
      const dialogs = [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')]
      if (dialogs.some((d) => d.getClientRects().length)) return
      const btn = primaryRef.current
      if (btn && !btn.disabled && btn.getClientRects().length) {
        e.preventDefault()
        btn.click()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [enableEnterShortcut])

  const handlePrimaryClick = () => {
    if (phase === 'input') {
      onCheck()
    } else if (phase === 'feedback') {
      runGuarded(onNext)
    }
  }

  const primaryDisabled =
    phase === 'checking' ||
    (phase === 'input' && checkDisabled) ||
    (phase === 'feedback' && nextDisabled)

  const primaryButton = (
    <button
      ref={primaryRef}
      type="button"
      data-primary
      disabled={primaryDisabled}
      onClick={handlePrimaryClick}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition active:scale-95 disabled:pointer-events-none disabled:opacity-40 ${
        sideDock ? 'w-full' : 'shrink-0 whitespace-nowrap'
      }`}
    >
      {phase === 'checking' ? (
        <>
          <Loader2 size={17} className="animate-spin" />
          <span>{checkingLabel}</span>
        </>
      ) : phase === 'feedback' ? (
        <>
          <span>{nextLabel}</span>
          <ArrowRight size={17} />
        </>
      ) : (
        <>
          <Check size={17} />
          <span>{checkLabel}</span>
        </>
      )}
    </button>
  )

  const secondaryButton =
    phase === 'feedback' && onRetry ? (
      <button
        type="button"
        onClick={() => runGuarded(onRetry)}
        aria-label={retryLabel}
        title={retryLabel}
        className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-separator bg-surface-2 px-3.5 text-xs font-medium text-label transition hover:bg-accent-soft active:scale-95 ${
          sideDock ? 'w-full' : 'shrink-0 whitespace-nowrap'
        }`}
      >
        <RotateCcw size={15} />
        <span>{retryLabel}</span>
      </button>
    ) : phase === 'input' && onSkip ? (
      <button
        type="button"
        onClick={() => runGuarded(onSkip)}
        aria-label={skipLabel}
        title={skipLabel}
        className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-separator bg-surface-2 px-3.5 text-xs font-medium text-label-2 transition hover:bg-accent-soft hover:text-label active:scale-95 ${
          sideDock ? 'w-full' : 'shrink-0 whitespace-nowrap'
        }`}
      >
        <SkipForward size={15} />
        <span className={sideDock ? 'inline' : 'hidden sm:inline'}>{skipLabel}</span>
      </button>
    ) : null

  const hasPromptRow = Boolean(prompt || target || audio)

  // Schreibhand-bewusste Position:
  // - Tablet/Querformat: Dock gegenüber der Schreibhand (Rechtshänder -> links, Linkshänder -> rechts)
  // - Hochformat: Dock unten; Rechtshänder -> Hauptaktion links, Sicherheitszone rechts (Linkshänder umgekehrt)
  const dockLeftInLandscape = handedness !== 'left'

  return (
    <div className={`fixed inset-0 z-[45] flex h-dvh w-full flex-col overflow-hidden bg-page text-label ${className}`}>
      {/* Zone 1: Fixierter, kompakter Kopf */}
      <header className="shrink-0 border-b border-separator bg-surface px-3 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] sm:px-4">
        <div className="flex items-center gap-2">
          {onClose && (
            <button
              type="button"
              onClick={() => runGuarded(onClose)}
              aria-label={closeLabel}
              title={closeLabel}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-separator bg-surface-2 text-label transition hover:bg-accent-soft active:scale-95"
            >
              <X size={18} />
            </button>
          )}
          {onBack && (
            <button
              type="button"
              onClick={() => runGuarded(onBack)}
              aria-label={backLabel}
              title={backLabel}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-separator bg-surface-2 text-label transition hover:bg-accent-soft active:scale-95"
            >
              <ArrowLeft size={18} />
            </button>
          )}

          <div
            role="progressbar"
            aria-label="Übungsfortschritt"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-2"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>

          {progressLabel && (
            <span className="shrink-0 text-xs font-medium text-label-2 tabular-nums">
              {progressLabel}
            </span>
          )}
          {headerRight && <div className="flex shrink-0 items-center gap-1.5">{headerRight}</div>}
        </div>

        {hasPromptRow && (
          <div className="mt-2 flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              {prompt && <div className="truncate text-xs font-medium text-label-2 sm:text-sm">{prompt}</div>}
              {target && <div className="truncate text-lg font-semibold leading-tight text-label sm:text-xl">{target}</div>}
            </div>
            {audio && <div className="shrink-0">{audio}</div>}
          </div>
        )}
      </header>

      {/* Zone 2 + Zone 3 Wrapper: schaltet im Querformat/Tablet auf seitliches Dock um */}
      <div
        className={`flex min-h-0 flex-1 overflow-hidden ${
          sideDock ? (dockLeftInLandscape ? 'flex-row' : 'flex-row-reverse') : 'flex-col'
        }`}
      >
        {/* Zone 3 (im Tablet/Querformat zuerst im Flex-Container, damit es seitlich sitzt; im Hochformat per order-last unten) */}
        <aside
          aria-label="Aktionsleiste"
          className={`shrink-0 bg-surface ${
            sideDock
              ? `flex w-36 flex-col justify-between gap-3 p-3 sm:w-44 ${
                  dockLeftInLandscape
                    ? 'border-r border-separator pl-[max(0.75rem,env(safe-area-inset-left))]'
                    : 'border-l border-separator pr-[max(0.75rem,env(safe-area-inset-right))]'
                }`
              : 'order-last border-t border-separator px-3 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-2.5'
          }`}
        >
          {sideDock ? (
            <>
              <div className="flex min-h-0 flex-1 flex-wrap content-start gap-2 overflow-y-auto">
                {dockTools}
              </div>
              <div className="flex shrink-0 flex-col gap-2">
                {secondaryButton}
                {primaryButton}
              </div>
            </>
          ) : (
            <div
              className={`flex items-center gap-2 ${
                handedness === 'left' ? 'flex-row-reverse' : 'flex-row'
              }`}
            >
              {/* Hauptaktion immer an exakt derselben Position */}
              {primaryButton}

              {/* Werkzeuge & optionale Sekundäraktion Richtung Mitte */}
              <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
                {dockTools}
                {secondaryButton}
              </div>

              {/* Sicherheitszone weg von der unteren Schreibhand-Ecke */}
              <div aria-hidden="true" className="w-7 shrink-0" />
            </div>
          )}
        </aside>

        {/* Zone 2: Arbeitsbereich (`flex-1 min-h-0`), kein äußeres Scrollen */}
        <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden p-2.5 sm:p-3">
          <div className="flex min-h-0 flex-1 flex-col">{children}</div>

          {/* Kompaktes Inline-Feedback-Banner (verdrängt Zone 3 nicht) */}
          {feedback && (
            <div
              role="status"
              aria-live="polite"
              className={`mt-2 flex shrink-0 items-start gap-2.5 rounded-2xl border px-3 py-2.5 ${TONE_CLASSES[feedback.tone]}`}
            >
              <ToneIcon tone={feedback.tone} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-snug text-label">{feedback.title}</p>
                {feedback.summary && (
                  <p className="line-clamp-2 text-xs leading-snug text-label-2">{feedback.summary}</p>
                )}
              </div>
              {feedback.details && (
                <button
                  type="button"
                  onClick={() => setDetailsOpen((o) => !o)}
                  aria-expanded={detailsOpen}
                  className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl border border-separator bg-surface px-2.5 text-xs font-medium text-label transition hover:bg-accent-soft active:scale-95"
                >
                  <span>{feedback.detailsLabel ?? 'Details'}</span>
                  {detailsOpen ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                </button>
              )}
            </div>
          )}

          {/* Aufklappbares Details-Sheet als Overlay in Zone 2 */}
          {feedback?.details && detailsOpen && (
            <div
              role="dialog"
              aria-label={feedback.detailsLabel ?? 'Feedback-Details'}
              className="absolute inset-x-2.5 bottom-2.5 z-20 flex max-h-[68%] flex-col overflow-hidden rounded-2xl border border-separator bg-surface shadow-xl sm:inset-x-3 sm:bottom-3"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-separator px-3.5 py-2">
                <span className="text-xs font-semibold tracking-wide text-label-2 uppercase">
                  {feedback.detailsLabel ?? 'Details'}
                </span>
                <button
                  type="button"
                  onClick={() => setDetailsOpen(false)}
                  aria-label="Details schließen"
                  className="grid h-9 w-9 place-items-center rounded-full border border-separator bg-surface-2 text-label transition hover:bg-accent-soft"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-3.5 text-sm text-label">
                {feedback.details}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
