import { useRef, useState } from 'react'
import { BookOpen, CheckCircle2, Keyboard, PenLine, RotateCcw } from 'lucide-react'
import { LEVEL1_STORIES } from '../../data/stories'
import { normalizeKorean } from '../../lib/hangul'
import { checkHandwriting, type HandwritingCheckResult } from '../../lib/handwritingCheck'
import { playSound } from '../../lib/sounds'
import { useApp } from '../../store'
import { HangulCanvas, type HangulCanvasHandle } from '../HangulCanvas'
import { useDubeolsikInput } from '../HangulKeyboard'
import { Badge, Button, Card, SegmentedControl } from '../ui'
import { WordPopover, type PopoverAnchor, type WordPopoverToken } from '../WordPopover'

const PRACTICE_WORD = '안녕'
const SAMPLE_STORY = LEVEL1_STORIES[0]
const SAMPLE_SENTENCE = SAMPLE_STORY.sentences[2] ?? SAMPLE_STORY.sentences[0]

export function StepPractice() {
  const { settings } = useApp()
  const canvasRef = useRef<HangulCanvasHandle>(null)

  const [inputMode, setInputMode] = useState<'draw' | 'type'>('draw')
  const [strokeCount, setStrokeCount] = useState(0)
  const [checking, setChecking] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')
  const [handResult, setHandResult] = useState<HandwritingCheckResult | null>(null)

  const [typed, setTyped] = useState('')
  const [typedChecked, setTypedChecked] = useState<boolean | null>(null)

  const [activeToken, setActiveToken] = useState<WordPopoverToken | null>(null)
  const [anchor, setAnchor] = useState<PopoverAnchor | null>(null)
  const [clickedWord, setClickedWord] = useState(false)

  const dubeolsik = useDubeolsikInput({
    value: typed,
    onChange: (next) => {
      setTyped(next)
      setTypedChecked(null)
    },
    onEnter: () => checkTyped(),
  })

  const checkDrawn = async () => {
    const strokes = canvasRef.current?.getStrokes() ?? []
    if (!strokes.length) return
    setChecking(true)
    setStatusMsg('')
    try {
      const res = await checkHandwriting({
        expected: PRACTICE_WORD,
        strokes,
        pngBase64: () => canvasRef.current?.exportPng() ?? '',
        checkOrder: settings.checkOrder,
        geminiTimeoutSec: settings.geminiTimeoutSec,
        writingTips: settings.writingTips,
        tipThreshold: settings.tipThreshold,
        onStatus: setStatusMsg,
      })
      setHandResult(res)
      playSound(res.ok ? 'success' : 'tap')
    } finally {
      setChecking(false)
      setStatusMsg('')
    }
  }

  const checkTyped = () => {
    const ok = normalizeKorean(typed) === normalizeKorean(PRACTICE_WORD)
    setTypedChecked(ok)
    playSound(ok ? 'success' : 'error')
  }

  return (
    <div className="space-y-3.5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-label">30-Sekunden-Praxis</h1>
        <p className="mt-1 text-sm text-label-2">
          Probiere das Schreiben (oder Tippen) von <strong className="font-ko text-label" lang="ko">{PRACTICE_WORD}</strong> und tippe ein Wort im Beispielsatz an.
        </p>
      </div>

      {/* Schreiben oder Tippen */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="font-ko text-xl font-bold text-label" lang="ko">{PRACTICE_WORD}</span>
            <span className="text-xs text-label-2">Hallo (vertraut)</span>
          </div>
          <SegmentedControl<'draw' | 'type'>
            label="Eingabeart"
            value={inputMode}
            onChange={(m) => {
              setInputMode(m)
              setHandResult(null)
              setTypedChecked(null)
            }}
            options={[
              { value: 'draw', label: <><PenLine size={14} /> Schreiben</> },
              { value: 'type', label: <><Keyboard size={14} /> Tippen</> },
            ]}
          />
        </div>

        {inputMode === 'draw' ? (
          <>
            <div className="h-44 w-full">
              <HangulCanvas
                ref={canvasRef}
                background={settings.canvasBackground}
                templateText={PRACTICE_WORD}
                showTemplate
                strokeWidth={settings.strokeWidth}
                handedness={settings.handedness}
                defaultPenOnly={settings.penOnlyMode}
                onStrokeCountChange={(c) => {
                  setStrokeCount(c)
                  if (c > 0 && handResult) setHandResult(null)
                }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={strokeCount === 0}
                onClick={() => {
                  canvasRef.current?.clear()
                  setHandResult(null)
                }}
              >
                <RotateCcw size={15} /> Leeren
              </Button>
              <Button
                variant="primary"
                size="sm"
                loading={checking}
                disabled={strokeCount === 0}
                onClick={() => void checkDrawn()}
              >
                Prüfen
              </Button>
            </div>

            {statusMsg && <p className="text-xs text-label-2">{statusMsg}</p>}
            {handResult && (
              <div
                className={`rounded-xl border p-2.5 text-xs ${
                  handResult.ok
                    ? 'border-success/35 bg-success/10 text-label'
                    : 'border-separator bg-surface-2 text-label-2'
                }`}
              >
                {handResult.ok ? (
                  <p className="flex items-center gap-1.5 font-semibold text-success">
                    <CheckCircle2 size={15} /> Richtig erkannt: <span className="font-ko" lang="ko">{handResult.read}</span>
                  </p>
                ) : handResult.method === 'manual' ? (
                  <p>Selbst-Check: Vergleiche dein Ergebnis mit der Vorlage <strong className="font-ko" lang="ko">{PRACTICE_WORD}</strong>.</p>
                ) : (
                  <p>
                    Erkannt: <strong className="font-ko text-label" lang="ko">{handResult.read || '(nichts)'}</strong> · Ziel:{' '}
                    <strong className="font-ko text-label" lang="ko">{PRACTICE_WORD}</strong>
                  </p>
                )}
                {handResult.tip && <p className="mt-1 text-label-2">Tipp: {handResult.tip}</p>}
              </div>
            )}
          </>
        ) : (
          <div className="space-y-2.5">
            <div className="flex gap-2">
              <input
                type="text"
                lang="ko"
                value={typed}
                onChange={(e) => {
                  setTyped(e.target.value)
                  setTypedChecked(null)
                }}
                onKeyDown={dubeolsik.onKeyDown}
                onBlur={dubeolsik.onBlur}
                placeholder="Tippe d-k-s-s-u-d für 안녕 …"
                className="input font-ko flex-1"
              />
              <Button variant="primary" size="sm" disabled={!typed.trim()} onClick={checkTyped}>
                Prüfen
              </Button>
            </div>
            {typedChecked !== null && (
              <p className={`text-xs font-semibold ${typedChecked ? 'text-success' : 'text-warning'}`}>
                {typedChecked ? '✓ Perfekt getippt!' : `Noch nicht ganz – Ziel ist ${PRACTICE_WORD}.`}
              </p>
            )}
          </div>
        )}
      </Card>

      {/* Beispielsatz aus Geschichte mit WordPopover */}
      <Card paper className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-label-2">
            <BookOpen size={14} className="text-accent" /> Geschichten-Reader testen
          </p>
          {clickedWord ? (
            <Badge tone="success">Klick-Zerlegung erlebt</Badge>
          ) : (
            <span className="text-xs text-label-3">Wort antippen</span>
          )}
        </div>
        <p className="font-ko flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-lg leading-relaxed text-label" lang="ko">
          {SAMPLE_SENTENCE.tokens.map((tok, i) => (
            <span key={`${tok.surface}-${i}`} className="inline-flex items-baseline">
              <button
                type="button"
                onClick={(e) => {
                  playSound('tap')
                  setClickedWord(true)
                  setActiveToken(tok)
                  setAnchor({ element: e.currentTarget })
                }}
                className="rounded-lg bg-accent-soft/65 px-1.5 py-0.5 font-medium text-label transition hover:bg-accent-soft"
              >
                {tok.surface}
              </button>
              {tok.punct && <span>{tok.punct}</span>}
            </span>
          ))}
        </p>
        <p className="text-xs text-label-2">{SAMPLE_SENTENCE.de}</p>
      </Card>

      <WordPopover
        token={activeToken}
        anchor={anchor}
        onClose={() => {
          setActiveToken(null)
          setAnchor(null)
        }}
        example={{ ko: SAMPLE_SENTENCE.ko, de: SAMPLE_SENTENCE.de }}
        grammarRules={SAMPLE_STORY.grammar}
      />
    </div>
  )
}
