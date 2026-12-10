import { useMemo, useState } from 'react'
import { ArrowLeft, Pencil, Volume2 } from 'lucide-react'
import { StrokeOrder } from '../../components/StrokeOrder'
import { Badge, Button, Card, PageHeader } from '../../components/ui'
import { FINALS, INITIALS, MEDIALS, composeSyllable } from '../../lib/hangul'
import {
  COMPOUND_BATCHIM,
  SYLLABLE_BLOCKS,
  type SyllableBlockKind,
} from '../../lib/hangul/curriculum'
import {
  LEVEL_LABELS,
  getItemProgress,
  hangulKey,
  markHangulSeen,
} from '../../lib/hangul/progress'
import { playSound } from '../../lib/sounds'
import { speak, speakSlow } from '../../lib/speech'
import { useApp } from '../../store'
import { JamoWriteExercise, type WriteTarget } from './JamoWriteExercise'

const HORIZONTAL_VOWELS = new Set(['ㅗ', 'ㅛ', 'ㅜ', 'ㅠ', 'ㅡ'])
const VERTICAL_VOWELS = new Set(['ㅏ', 'ㅑ', 'ㅓ', 'ㅕ', 'ㅣ', 'ㅐ', 'ㅒ', 'ㅔ', 'ㅖ'])
const COMPOUND_FINAL_SET = new Set(COMPOUND_BATCHIM.map((b) => b.jamo))
const SIMPLE_FINALS = FINALS.filter((f) => f !== '' && !COMPOUND_FINAL_SET.has(f))

function vowelOrientation(v: string): 'vertical' | 'horizontal' | 'mixed' {
  if (VERTICAL_VOWELS.has(v)) return 'vertical'
  if (HORIZONTAL_VOWELS.has(v)) return 'horizontal'
  return 'mixed'
}

function classifyBlockKind(vowel: string, final: string): SyllableBlockKind {
  if (final && COMPOUND_FINAL_SET.has(final)) return 'KVKK'
  if (final) return 'KVK'
  return HORIZONTAL_VOWELS.has(vowel) ? 'KV_horizontal' : 'KV_vertical'
}

function orientationExplanation(vowel: string, final: string): { title: string; detail: string } {
  const orient = vowelOrientation(vowel)
  const hasDouble = Boolean(final && COMPOUND_FINAL_SET.has(final))
  if (hasDouble) {
    return {
      title: 'KVKK · Doppel-받침 unten',
      detail: `Anlaut + Vokal (${orient === 'horizontal' ? 'unten' : orient === 'vertical' ? 'rechts' : 'unten & rechts'}), darunter zwei Endkonsonanten nebeneinander.`,
    }
  }
  if (final) {
    return {
      title: 'KVK · Einfaches 받침 unten',
      detail: `Anlaut + Vokal (${orient === 'horizontal' ? 'horizontal darunter' : orient === 'vertical' ? 'vertikal rechts' : 'gemischt'}), darunter der Endlaut als Sockel.`,
    }
  }
  if (orient === 'horizontal') {
    return {
      title: 'KV · Horizontaler Vokal (unten)',
      detail: `Waagerechte Vokale wie ${vowel} stehen immer unter dem Anfangskonsonanten.`,
    }
  }
  if (orient === 'vertical') {
    return {
      title: 'KV · Vertikaler Vokal (rechts)',
      detail: `Senkrechte Vokale wie ${vowel} stehen immer rechts neben dem Anfangskonsonanten.`,
    }
  }
  return {
    title: 'KV · Gemischter Vokal (unten & rechts)',
    detail: `Zusammengesetzte Vokale wie ${vowel} umschließen den Anlaut von unten und rechts.`,
  }
}

export function SyllableBuilderView({ onBack }: { onBack: () => void }) {
  const { hangul, updateHangul } = useApp()
  const [initial, setInitial] = useState<string>('ㄱ')
  const [medial, setMedial] = useState<string>('ㅏ')
  const [final, setFinal] = useState<string>('')
  const [showStrokes, setShowStrokes] = useState(false)
  const [writeTarget, setWriteTarget] = useState<WriteTarget | null>(null)

  const syllable = useMemo(() => composeSyllable(initial, medial, final) ?? '가', [initial, medial, final])
  const blockKind = useMemo(() => classifyBlockKind(medial, final), [medial, final])
  const orient = useMemo(() => vowelOrientation(medial), [medial])
  const explanation = useMemo(() => orientationExplanation(medial, final), [medial, final])

  const touchBlock = (v: string, f: string) => {
    const kind = classifyBlockKind(v, f)
    updateHangul((h) => markHangulSeen(h, hangulKey('block', kind)))
  }

  const selectInitial = (next: string) => {
    playSound('tap')
    setInitial(next)
    touchBlock(medial, final)
  }

  const selectMedial = (next: string) => {
    playSound('tap')
    setMedial(next)
    touchBlock(next, final)
  }

  const selectFinal = (next: string) => {
    playSound('tap')
    setFinal(next)
    touchBlock(medial, next)
  }

  const applyPreset = (parts: readonly string[]) => {
    const [l = 'ㄱ', v = 'ㅏ', t = ''] = parts
    playSound('tap')
    setInitial(l)
    setMedial(v)
    setFinal(t)
    touchBlock(v, t)
    const composed = composeSyllable(l, v, t)
    if (composed) speak(composed)
  }

  if (writeTarget) {
    return (
      <JamoWriteExercise
        targets={[writeTarget]}
        heading={`Silbenblock „${writeTarget.char}“`}
        onDone={() => setWriteTarget(null)}
      />
    )
  }

  const blockProg = getItemProgress(hangul, hangulKey('block', blockKind))

  return (
    <div className="mx-auto w-full max-w-3xl pb-8">
      <PageHeader
        title="Interaktiver Silben-Baukasten"
        subtitle="Tippe Anlaut, Vokal und optionales 받침 an – der Block entsteht live"
        right={
          <Button variant="secondary" size="sm" onClick={onBack}>
            <ArrowLeft size={16} /> Übersicht
          </Button>
        }
      />

      {/* Live-Vorschau des zusammengesetzten Silbenblocks */}
      <Card className="mb-4">
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-stretch">
          {/* Großer Silbenblock */}
          <div className="flex shrink-0 flex-col items-center justify-center rounded-2xl border border-separator bg-surface-2 px-7 py-5">
            <span className="text-7xl font-bold leading-none text-label">{syllable}</span>
            <div className="mt-3 flex items-center gap-1.5 text-sm font-semibold">
              <span className="rounded-lg bg-accent-soft px-2 py-0.5 text-accent">{initial}</span>
              <span className="text-label-3">+</span>
              <span className="rounded-lg bg-success/15 px-2 py-0.5 text-success">{medial}</span>
              {final && (
                <>
                  <span className="text-label-3">+</span>
                  <span className="rounded-lg bg-warning/15 px-2 py-0.5 text-warning">{final}</span>
                </>
              )}
            </div>
          </div>

          {/* Visuelle Struktur-Erklärung + Audio */}
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-label">{explanation.title}</h2>
                <Badge tone={blockProg.level >= 2 ? 'success' : 'accent'}>
                  {LEVEL_LABELS[blockProg.level]}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-label-2">{explanation.detail}</p>

              {/* Schematische Block-Skizze */}
              <div className="mt-3 flex items-center gap-3">
                <div
                  aria-hidden
                  className="grid h-16 w-16 shrink-0 gap-1 rounded-xl border border-separator bg-surface-2 p-1.5 text-[10px] font-bold"
                  style={{
                    gridTemplateColumns: orient === 'horizontal' ? '1fr' : '1fr 1fr',
                    gridTemplateRows: final
                      ? orient === 'horizontal'
                        ? '1fr 1fr 1fr'
                        : '2fr 1fr'
                      : orient === 'horizontal'
                        ? '1fr 1fr'
                        : '1fr',
                  }}
                >
                  <div className="grid place-items-center rounded bg-accent-soft text-accent">{initial}</div>
                  <div className="grid place-items-center rounded bg-success/15 text-success">{medial}</div>
                  {final && (
                    <div
                      className="grid place-items-center rounded bg-warning/15 text-warning"
                      style={{ gridColumn: orient === 'horizontal' ? '1' : '1 / span 2' }}
                    >
                      {final}
                    </div>
                  )}
                </div>
                <div className="text-xs text-label-2">
                  <p>
                    <span className="font-semibold text-accent">Blau:</span> Anfangskonsonant (초성)
                  </p>
                  <p>
                    <span className="font-semibold text-success">Grün:</span> Vokal (중성)
                  </p>
                  <p>
                    <span className="font-semibold text-warning">Gelb:</span> Endlaut / 받침 (종성)
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  touchBlock(medial, final)
                  speak(syllable)
                }}
              >
                <Volume2 size={16} /> Silbe anhören
              </Button>
              <Button variant="secondary" size="sm" onClick={() => speakSlow(syllable)}>
                0,75×
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setShowStrokes((s) => !s)}>
                {showStrokes ? 'Strichfolge aus' : 'Strichfolge'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setWriteTarget({
                    progressKey: hangulKey('block', blockKind),
                    char: syllable,
                    strokeChar: syllable,
                    title: `${syllable} (${initial} + ${medial}${final ? ` + ${final}` : ''})`,
                    subtitle: explanation.title,
                    speakText: syllable,
                  })
                }
              >
                <Pencil size={15} /> Schreiben
              </Button>
            </div>
          </div>
        </div>

        {showStrokes && (
          <div className="mt-4 border-t border-separator pt-4">
            <StrokeOrder text={syllable} mode="animation" embedded />
          </div>
        )}
      </Card>

      {/* 1. Anfangskonsonant */}
      <Card className="mb-4">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-label-2">
          1. Anfangskonsonant (초성)
        </h3>
        <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-10">
          {INITIALS.map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => selectInitial(ch)}
              aria-pressed={initial === ch}
              className={`min-h-11 rounded-xl border text-lg font-bold transition active:scale-95 ${
                initial === ch
                  ? 'border-accent bg-accent text-white shadow-sm'
                  : 'border-separator bg-surface-2 text-label hover:bg-accent-soft'
              }`}
            >
              {ch}
            </button>
          ))}
        </div>
      </Card>

      {/* 2. Vokal (vertikal vs. horizontal vs. gemischt) */}
      <Card className="mb-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-label-2">
            2. Vokal (중성) · vertikal rechts vs. horizontal unten
          </h3>
          <span className="text-xs text-label-3">
            {orient === 'vertical' ? '→ rechts' : orient === 'horizontal' ? '↓ unten' : '↓→ unten & rechts'}
          </span>
        </div>
        <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-11">
          {MEDIALS.map((v) => {
            const vOrient = vowelOrientation(v)
            const active = medial === v
            return (
              <button
                key={v}
                type="button"
                onClick={() => selectMedial(v)}
                aria-pressed={active}
                title={
                  vOrient === 'vertical'
                    ? 'Vertikaler Vokal (rechts)'
                    : vOrient === 'horizontal'
                      ? 'Horizontaler Vokal (unten)'
                      : 'Gemischter Vokal (unten & rechts)'
                }
                className={`flex min-h-12 flex-col items-center justify-center rounded-xl border transition active:scale-95 ${
                  active
                    ? 'border-success bg-success text-white shadow-sm'
                    : 'border-separator bg-surface-2 text-label hover:bg-accent-soft'
                }`}
              >
                <span className="text-lg font-bold leading-none">{v}</span>
                <span className={`mt-0.5 text-[9px] leading-none ${active ? 'text-white/85' : 'text-label-3'}`}>
                  {vOrient === 'vertical' ? '→' : vOrient === 'horizontal' ? '↓' : '↓→'}
                </span>
              </button>
            )
          })}
        </div>
      </Card>

      {/* 3. Optionales 받침 + Doppel-받침 */}
      <Card className="mb-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-label-2">
            3. Endlaut / 받침 (optional)
          </h3>
          {final && (
            <button
              type="button"
              onClick={() => selectFinal('')}
              className="text-xs font-semibold text-accent hover:underline"
            >
              받침 entfernen
            </button>
          )}
        </div>

        <p className="mb-1.5 text-xs text-label-3">Ohne oder einfaches 받침 (KVK)</p>
        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-9">
          <button
            type="button"
            onClick={() => selectFinal('')}
            aria-pressed={final === ''}
            className={`min-h-11 rounded-xl border text-sm font-semibold transition active:scale-95 ${
              final === ''
                ? 'border-warning bg-warning text-white shadow-sm'
                : 'border-separator bg-surface-2 text-label-2 hover:bg-accent-soft'
            }`}
          >
            ∅
          </button>
          {SIMPLE_FINALS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => selectFinal(f)}
              aria-pressed={final === f}
              className={`min-h-11 rounded-xl border text-lg font-bold transition active:scale-95 ${
                final === f
                  ? 'border-warning bg-warning text-white shadow-sm'
                  : 'border-separator bg-surface-2 text-label hover:bg-accent-soft'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <p className="mb-1.5 mt-3 text-xs text-label-3">11 Doppel-받침 (KVKK)</p>
        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-11">
          {COMPOUND_BATCHIM.map((b) => (
            <button
              key={b.jamo}
              type="button"
              onClick={() => selectFinal(b.jamo)}
              aria-pressed={final === b.jamo}
              title={`${b.jamo} (${b.components[0]}+${b.components[1]})`}
              className={`min-h-11 rounded-xl border text-base font-bold transition active:scale-95 ${
                final === b.jamo
                  ? 'border-warning bg-warning text-white shadow-sm'
                  : 'border-separator bg-surface-2 text-label hover:bg-accent-soft'
              }`}
            >
              {b.jamo}
            </button>
          ))}
        </div>
      </Card>

      {/* Beispiele der 4 Block-Typen */}
      <Card>
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-label-2">
          Die 4 Silbenblock-Typen zum Ausprobieren
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {SYLLABLE_BLOCKS.map((blk) => {
            const p = getItemProgress(hangul, hangulKey('block', blk.kind))
            return (
              <div key={blk.kind} className="rounded-2xl border border-separator bg-surface-2 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-label">{blk.title}</h4>
                  <Badge tone={p.level >= 2 ? 'success' : p.level === 1 ? 'accent' : 'neutral'}>
                    {LEVEL_LABELS[p.level]}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-label-2">{blk.description}</p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {blk.examples.map((ex) => (
                    <button
                      key={ex.syllable}
                      type="button"
                      onClick={() => applyPreset(ex.parts)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-separator bg-surface px-2.5 py-1 text-xs font-medium text-label transition hover:border-accent/50 hover:bg-accent-soft active:scale-95"
                    >
                      <span className="text-base font-bold">{ex.syllable}</span>
                      <span className="text-label-2">{ex.word}</span>
                    </button>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </Card>
    </div>
  )
}
