import { useCallback, useMemo, useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import {
  getCloudShortcutStep,
  getNextStep,
  getPrevStep,
  getVisibleSteps,
  markOnboarded,
  shouldShowOnboarding,
  type OnboardingStepId,
  type SelfAssessedLevel,
} from '../lib/onboarding'
import { navigate } from '../lib/route'
import { playSound } from '../lib/sounds'
import { useApp } from '../store'
import { Button } from './ui'
import { StepAccount } from './onboarding/StepAccount'
import { StepAiVoice } from './onboarding/StepAiVoice'
import { StepLevel } from './onboarding/StepLevel'
import { StepPractice } from './onboarding/StepPractice'
import { StepReady } from './onboarding/StepReady'
import { StepSetup } from './onboarding/StepSetup'
import { StepWelcome } from './onboarding/StepWelcome'

export { shouldShowOnboarding }

export interface OnboardingProps {
  onDone: () => void
}

/**
 * 7-Schritte-Onboarding im ruhigen Apple-Setup-Stil (SPEC-v3 Abschnitt 4).
 * Mobil-optimiertes 100dvh-Layout mit Fortschrittspunkten, Zurück/Weiter und Überspringen.
 */
export function Onboarding({ onDone }: OnboardingProps) {
  const { settings } = useApp()
  const [stepId, setStepId] = useState<OnboardingStepId>('welcome')
  const [localOnly, setLocalOnly] = useState(false)
  const [cloudDataFound, setCloudDataFound] = useState(false)
  const [level, setLevel] = useState<SelfAssessedLevel>('beginner')

  const flowOpts = useMemo(
    () => ({ localOnly, cloudDataFound }),
    [localOnly, cloudDataFound],
  )
  const visibleSteps = useMemo(() => getVisibleSteps(flowOpts), [flowOpts])
  const currentIdx = Math.max(0, visibleSteps.indexOf(stepId))
  const isFirst = currentIdx === 0
  const isLast = stepId === 'ready'
  const hasKey = settings.geminiApiKey.trim().length > 0

  const finish = useCallback(() => {
    markOnboarded()
    playSound('complete')
    onDone()
    navigate('/heute')
  }, [onDone])

  const goNext = useCallback(() => {
    if (isLast) {
      finish()
      return
    }
    const next = getNextStep(stepId, flowOpts)
    if (next) {
      playSound('tap')
      setStepId(next)
    }
  }, [isLast, finish, stepId, flowOpts])

  const goPrev = useCallback(() => {
    const prev = getPrevStep(stepId, flowOpts)
    if (prev) {
      playSound('tap')
      setStepId(prev)
    }
  }, [stepId, flowOpts])

  const shortcutToReady = useCallback(() => {
    setCloudDataFound(true)
    playSound('success')
    setStepId(getCloudShortcutStep())
  }, [])

  const nextLabel = (() => {
    if (stepId === 'welcome') return 'Los geht’s'
    if (isLast) return 'Loslegen'
    if (stepId === 'ai' && !hasKey) return 'Ohne KI weiter'
    if (stepId === 'account' && localOnly) return 'Lokal fortfahren'
    return 'Weiter'
  })()

  return (
    <div className="fixed inset-0 z-[60] flex h-[100dvh] flex-col bg-page text-label">
      {/* Kopfzeile: Fortschrittspunkte & Überspringen */}
      <header className="mx-auto flex w-full max-w-xl shrink-0 items-center justify-between gap-3 px-5 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div
          className="flex items-center gap-1.5"
          role="progressbar"
          aria-label={`Schritt ${currentIdx + 1} von ${visibleSteps.length}`}
          aria-valuemin={1}
          aria-valuemax={visibleSteps.length}
          aria-valuenow={currentIdx + 1}
        >
          {visibleSteps.map((id, i) => {
            const active = i === currentIdx
            const done = i < currentIdx
            return (
              <span
                key={id}
                className={`h-2 rounded-full transition-all duration-300 ${
                  active
                    ? 'w-6 bg-accent'
                    : done
                      ? 'w-2 bg-accent/55'
                      : 'w-2 bg-fill-1'
                }`}
              />
            )
          })}
        </div>

        {!isLast ? (
          <button
            type="button"
            onClick={finish}
            className="min-h-11 rounded-full px-2 text-sm font-medium text-label-2 transition hover:text-label"
          >
            Überspringen
          </button>
        ) : (
          <span className="min-h-11" aria-hidden />
        )}
      </header>

      {/* Inhalt: passt kompakt in 100dvh, scrollt nur bei Bedarf auf sehr kleinen Bildschirmen */}
      <main className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
        <div key={stepId} className="page-in mx-auto flex min-h-full w-full max-w-xl flex-col justify-center">
          {stepId === 'welcome' && <StepWelcome />}
          {stepId === 'account' && (
            <StepAccount
              localOnly={localOnly}
              onSelectLocalOnly={setLocalOnly}
              cloudDataFound={cloudDataFound}
              onCloudDataFound={() => setCloudDataFound(true)}
              onShortcutToReady={shortcutToReady}
            />
          )}
          {stepId === 'level' && <StepLevel level={level} onLevelChange={setLevel} />}
          {stepId === 'ai' && <StepAiVoice />}
          {stepId === 'setup' && <StepSetup />}
          {stepId === 'practice' && <StepPractice />}
          {stepId === 'ready' && <StepReady />}
        </div>
      </main>

      {/* Fußzeile: Zurück & Weiter / Loslegen */}
      <footer className="mx-auto w-full max-w-xl shrink-0 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
        <div className="glass flex items-center gap-2.5 rounded-[24px] p-2.5">
          {!isFirst && (
            <Button variant="secondary" size="lg" onClick={goPrev} className="px-4">
              <ChevronLeft size={18} /> Zurück
            </Button>
          )}
          <Button variant="primary" size="lg" fullWidth onClick={goNext}>
            {nextLabel}
          </Button>
        </div>
        <p className="mt-1.5 text-center text-caption tabular-nums text-label-3">
          Schritt {currentIdx + 1} von {visibleSteps.length}
        </p>
      </footer>
    </div>
  )
}
