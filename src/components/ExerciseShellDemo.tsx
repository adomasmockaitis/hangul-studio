import { useMemo, useRef, useState } from 'react'
import { Eraser, Eye, EyeOff, Grid2x2, Hand, Trash2, Undo2, Volume2 } from 'lucide-react'
import { createPalmGuard } from '../lib/palmGuard'
import type { CanvasBackground } from '../types'
import { RailButton, WidthButton } from './CanvasRail'
import { ExerciseShell, type ExerciseFeedback, type ExercisePhase } from './ExerciseShell'
import { HangulCanvas, type HangulCanvasHandle } from './HangulCanvas'
import { StrokeOrder } from './StrokeOrder'

interface DemoItem {
  korean: string
  german: string
  hint: string
}

const DEMO_ITEMS: DemoItem[] = [
  { korean: '안녕', german: 'Hallo', hint: 'Erste Silbe ㅇ+ㅏ+ㄴ, zweite Silbe ㄴ+ㅕ+ㅇ' },
  { korean: '한국', german: 'Korea', hint: 'ㅎ+ㅏ+ㄴ und ㄱ+ㅜ+ㄱ' },
  { korean: '사랑', german: 'Liebe', hint: 'ㅅ+ㅏ und ㄹ+ㅏ+ㅇ' },
  { korean: '고마워', german: 'Danke', hint: 'ㄱ+ㅗ, ㅁ+ㅏ, ㅇ+ㅝ (ㅜ+ㅓ)' },
]

const BG_ORDER: CanvasBackground[] = ['hangul', 'grid', 'lined', 'blank']
const BG_LABELS: Record<CanvasBackground, string> = {
  hangul: 'Silbenraster',
  grid: 'Kariert',
  lined: 'Liniert',
  blank: 'Blanko',
}

/**
 * Manuelle Test- und Demo-Ansicht für ExerciseShell + HangulCanvas v2 (ohne echte Auswertung).
 * Prüft 100dvh-No-Scroll-Layout, Schreibhand-Umschaltung, PalmGuard, „Nur Stift“ und Ref-Werkzeuge.
 */
export function ExerciseShellDemo({ onExit }: { onExit?: () => void }) {
  const palmGuard = useMemo(() => createPalmGuard(), [])
  const canvasRef = useRef<HangulCanvasHandle>(null)

  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<ExercisePhase>('input')
  const [feedback, setFeedback] = useState<ExerciseFeedback | null>(null)
  const [handedness, setHandedness] = useState<'right' | 'left'>('right')
  const [background, setBackground] = useState<CanvasBackground>('hangul')
  const [showTemplate, setShowTemplate] = useState(true)
  const [erasing, setErasing] = useState(false)
  const [strokeWidth, setStrokeWidth] = useState(6)
  const [strokeCount, setStrokeCount] = useState(0)
  const [penOnly, setPenOnly] = useState(false)
  const [audioPing, setAudioPing] = useState(false)

  const item = DEMO_ITEMS[index]
  const progress = (index + 1) / DEMO_ITEMS.length

  const resetCanvasState = () => {
    canvasRef.current?.clear()
    setErasing(false)
    setStrokeCount(0)
    setFeedback(null)
    setPhase('input')
  }

  const handleCheck = () => {
    if (strokeCount === 0) {
      setFeedback({
        tone: 'warning',
        title: 'Noch nichts geschrieben',
        summary: 'Zeichne zuerst mindestens einen Strich ins Feld.',
      })
      setPhase('feedback')
      return
    }
    setPhase('checking')
    setTimeout(() => {
      setFeedback({
        tone: 'success',
        title: `Demo-Prüfung für „${item.korean}“`,
        summary: `${strokeCount} Strich${strokeCount === 1 ? '' : 'e'} erfasst (keine echte KI-Auswertung im Demo-Modus).`,
        detailsLabel: 'Strichreihenfolge & Hinweis',
        details: (
          <div className="space-y-3">
            <p className="text-sm text-label-2">{item.hint}</p>
            <StrokeOrder text={item.korean} mode="numbers" embedded />
          </div>
        ),
      })
      setPhase('feedback')
    }, 250)
  }

  const handleNext = () => {
    setIndex((i) => (i + 1) % DEMO_ITEMS.length)
    resetCanvasState()
  }

  const cycleBackground = () => {
    setBackground((bg) => BG_ORDER[(BG_ORDER.indexOf(bg) + 1) % BG_ORDER.length])
  }

  const dockTools = (
    <>
      <RailButton
        onClick={() => canvasRef.current?.undo()}
        disabled={phase !== 'input' || strokeCount === 0}
        label="Letzten Strich rückgängig"
      >
        <Undo2 size={18} />
      </RailButton>
      <RailButton
        on={erasing}
        onClick={() => setErasing((e) => !e)}
        disabled={phase !== 'input'}
        label="Strich-Radierer"
      >
        <Eraser size={18} />
      </RailButton>
      <RailButton
        onClick={() => {
          canvasRef.current?.clear()
          setErasing(false)
          setStrokeCount(0)
        }}
        disabled={phase !== 'input' || strokeCount === 0}
        label="Zeichenfeld leeren"
      >
        <Trash2 size={18} />
      </RailButton>
      <WidthButton value={strokeWidth} onChange={setStrokeWidth} />
      <RailButton
        on={showTemplate}
        onClick={() => setShowTemplate((t) => !t)}
        label={showTemplate ? 'Vorlage ausblenden' : 'Blasse Vorlage einblenden'}
      >
        {showTemplate ? <Eye size={18} /> : <EyeOff size={18} />}
      </RailButton>
      <RailButton
        onClick={cycleBackground}
        label={`Hintergrund: ${BG_LABELS[background]} (tippen zum Wechseln)`}
      >
        <Grid2x2 size={18} />
      </RailButton>
    </>
  )

  return (
    <ExerciseShell
      progress={progress}
      progressLabel={`${index + 1} / ${DEMO_ITEMS.length}`}
      onClose={onExit}
      prompt={`Demo · Schreibe „${item.german}“ (${BG_LABELS[background]})`}
      target={item.korean}
      audio={
        <button
          type="button"
          onClick={() => {
            setAudioPing(true)
            setTimeout(() => setAudioPing(false), 600)
          }}
          aria-label={`Wort ${item.korean} anhören (Demo)`}
          className={`inline-flex h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition active:scale-95 ${
            audioPing
              ? 'border-accent bg-accent text-white'
              : 'border-separator bg-surface-2 text-label hover:bg-accent-soft'
          }`}
        >
          <Volume2 size={16} />
          <span>Anhören</span>
        </button>
      }
      headerRight={
        <button
          type="button"
          onClick={() => setHandedness((h) => (h === 'right' ? 'left' : 'right'))}
          aria-label="Schreibhand wechseln"
          title="Schreibhand für Dock-Position umschalten"
          className="inline-flex h-11 items-center gap-1.5 rounded-full border border-separator bg-surface-2 px-3 text-xs font-medium text-label transition hover:bg-accent-soft"
        >
          <Hand size={15} />
          <span>{handedness === 'right' ? 'Rechts' : 'Links'}</span>
        </button>
      }
      phase={phase}
      onCheck={handleCheck}
      onNext={handleNext}
      onRetry={resetCanvasState}
      onSkip={handleNext}
      feedback={feedback}
      dockTools={dockTools}
      handedness={handedness}
      palmGuard={palmGuard}
    >
      <HangulCanvas
        ref={canvasRef}
        background={background}
        templateText={item.korean}
        showTemplate={showTemplate}
        strokeWidth={strokeWidth}
        handedness={handedness}
        penOnly={penOnly}
        onPenOnlyChange={setPenOnly}
        erasing={erasing}
        onErasingChange={setErasing}
        disabled={phase !== 'input'}
        palmGuard={palmGuard}
        onStrokeCountChange={setStrokeCount}
      />
    </ExerciseShell>
  )
}
