import { useMemo, useState } from 'react'
import { ArrowLeft, Pencil, Volume2 } from 'lucide-react'
import { StrokeOrder } from '../../components/StrokeOrder'
import { Badge, Button, Card, PageHeader, SegmentedControl, Sheet } from '../../components/ui'
import {
  ALL_JAMO,
  BASIC_VOWELS,
  COMPOUND_VOWELS,
  SEJONG_CONSONANT_GROUPS,
  type JamoEntry,
} from '../../lib/hangul/curriculum'
import {
  LEVEL_LABELS,
  getItemProgress,
  hangulKey,
  markHangulSeen,
} from '../../lib/hangul/progress'
import { speak, speakSlow } from '../../lib/speech'
import { useApp } from '../../store'
import type { StrokeStyleMode } from '../../types'
import { JamoWriteExercise, jamoToWriteTarget, strokeCharForJamo, type WriteTarget } from './JamoWriteExercise'

type LettersTab = 'consonants' | 'vowels' | 'compound'

const POLARITY_LABELS: Record<string, { label: string; desc: string }> = {
  bright: {
    label: 'Helle Vokale (Yang · Himmel außen/oben)',
    desc: 'Punkt/Strich rechts von ㅣ oder über ㅡ → ㅏ, ㅑ, ㅗ, ㅛ',
  },
  dark: {
    label: 'Dunkle Vokale (Yin · Himmel innen/unten)',
    desc: 'Punkt/Strich links von ㅣ oder unter ㅡ → ㅓ, ㅕ, ㅜ, ㅠ',
  },
  neutral: {
    label: 'Neutrale Grundelemente (Erde & Mensch)',
    desc: 'Waagerechte Erde (ㅡ) und senkrechter Mensch (ㅣ)',
  },
}

const LEVEL_TONE = {
  0: 'neutral',
  1: 'accent',
  2: 'warning',
  3: 'success',
} as const

export function LettersView({ onBack }: { onBack: () => void }) {
  const { hangul, updateHangul } = useApp()
  const [tab, setTab] = useState<LettersTab>('consonants')
  const [selected, setSelected] = useState<JamoEntry | null>(null)
  const [strokeMode, setStrokeMode] = useState<StrokeStyleMode>('animation')
  const [practiceTargets, setPracticeTargets] = useState<WriteTarget[] | null>(null)
  const [practiceHeading, setPracticeHeading] = useState('Schreib-Übung')

  const jamoByChar = useMemo(() => new Map(ALL_JAMO.map((j) => [j.jamo, j])), [])

  const openEntry = (entry: JamoEntry) => {
    setSelected(entry)
    updateHangul((h) => markHangulSeen(h, hangulKey('jamo', entry.jamo)))
  }

  const startPractice = (entries: readonly JamoEntry[], heading: string) => {
    setSelected(null)
    setPracticeHeading(heading)
    setPracticeTargets(entries.map(jamoToWriteTarget))
  }

  if (practiceTargets) {
    return (
      <JamoWriteExercise
        targets={practiceTargets}
        heading={practiceHeading}
        onDone={() => setPracticeTargets(null)}
      />
    )
  }

  const renderJamoTile = (entry: JamoEntry) => {
    const prog = getItemProgress(hangul, hangulKey('jamo', entry.jamo))
    return (
      <button
        key={entry.jamo}
        type="button"
        onClick={() => openEntry(entry)}
        className="flex min-h-[104px] flex-col items-center justify-between rounded-2xl border border-separator bg-surface p-3 text-center transition hover:border-accent/50 hover:bg-accent-soft/40 active:scale-[0.98]"
      >
        <div className="flex w-full items-center justify-between gap-1">
          <span className="text-[11px] font-medium text-label-3">{entry.romanization}</span>
          <span
            aria-label={LEVEL_LABELS[prog.level]}
            title={LEVEL_LABELS[prog.level]}
            className={`h-2 w-2 rounded-full ${
              prog.level === 3
                ? 'bg-success'
                : prog.level === 2
                  ? 'bg-warning'
                  : prog.level === 1
                    ? 'bg-accent'
                    : 'bg-fill-1'
            }`}
          />
        </div>
        <span className="my-1 text-3xl font-bold leading-none text-label">{entry.jamo}</span>
        <span className="text-xs font-medium text-label-2">{entry.name}</span>
      </button>
    )
  }

  return (
    <div className="mx-auto w-full max-w-3xl pb-8">
      <PageHeader
        title="Buchstaben nach Sejong"
        subtitle="Systematisch nach Artikulationsort, Ableitungsketten & Himmel-Erde-Mensch"
        right={
          <Button variant="secondary" size="sm" onClick={onBack}>
            <ArrowLeft size={16} /> Übersicht
          </Button>
        }
        below={
          <SegmentedControl<LettersTab>
            label="Buchstabengruppe"
            value={tab}
            onChange={setTab}
            fullWidth
            options={[
              { value: 'consonants', label: 'Konsonanten (19)' },
              { value: 'vowels', label: 'Grundvokale (10)' },
              { value: 'compound', label: 'Zusammengesetzt (11)' },
            ]}
          />
        }
      />

      {tab === 'consonants' && (
        <div className="space-y-4">
          {SEJONG_CONSONANT_GROUPS.map((group) => {
            const entries = group.chain
              .map((ch) => jamoByChar.get(ch))
              .filter((e): e is JamoEntry => Boolean(e))
            return (
              <Card key={group.id}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-label">{group.title}</h2>
                    <p className="text-xs text-label-2">{group.organDe}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="accent">{group.chainLabel}</Badge>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => startPractice(entries, group.title)}
                    >
                      <Pencil size={14} /> Üben
                    </Button>
                  </div>
                </div>
                <p className="mt-2 text-xs text-label-2">{group.explanation}</p>
                <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {entries.map(renderJamoTile)}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {tab === 'vowels' && (
        <div className="space-y-4">
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-label">Cheonjiin-Prinzip (천지인)</h2>
                <p className="text-xs text-label-2">
                  Alle 10 Grundvokale entstehen aus 3 Elementen: Himmel (ㆍ), Erde (ㅡ) und Mensch (ㅣ).
                </p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => startPractice(BASIC_VOWELS, 'Grundvokale')}
              >
                <Pencil size={14} /> Alle üben
              </Button>
            </div>
          </Card>

          {(['bright', 'dark', 'neutral'] as const).map((polarity) => {
            const entries = BASIC_VOWELS.filter((v) => v.polarity === polarity)
            const info = POLARITY_LABELS[polarity]
            return (
              <Card key={polarity}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-label">{info.label}</h3>
                    <p className="text-xs text-label-2">{info.desc}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => startPractice(entries, info.label)}
                  >
                    <Pencil size={14} /> Üben
                  </Button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {entries.map(renderJamoTile)}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {tab === 'compound' && (
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-label">11 zusammengesetzte Vokale</h2>
              <p className="text-xs text-label-2">
                Kombinationen aus zwei Grundvokalen (z. B. ㅗ + ㅏ = ㅘ, ㅜ + ㅓ = ㅝ).
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => startPractice(COMPOUND_VOWELS, 'Zusammengesetzte Vokale')}
            >
              <Pencil size={14} /> Alle üben
            </Button>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {COMPOUND_VOWELS.map((entry) => {
              const prog = getItemProgress(hangul, hangulKey('jamo', entry.jamo))
              return (
                <button
                  key={entry.jamo}
                  type="button"
                  onClick={() => openEntry(entry)}
                  className="flex min-h-[112px] flex-col items-center justify-between rounded-2xl border border-separator bg-surface p-3 text-center transition hover:border-accent/50 hover:bg-accent-soft/40 active:scale-[0.98]"
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-[11px] font-medium text-label-3">
                      {entry.components ? `${entry.components[0]}+${entry.components[1]}` : entry.romanization}
                    </span>
                    <span
                      className={`h-2 w-2 rounded-full ${
                        prog.level === 3
                          ? 'bg-success'
                          : prog.level === 2
                            ? 'bg-warning'
                            : prog.level === 1
                              ? 'bg-accent'
                              : 'bg-fill-1'
                      }`}
                    />
                  </div>
                  <span className="my-1 text-3xl font-bold leading-none text-label">{entry.jamo}</span>
                  <span className="text-xs font-medium text-label-2">
                    {entry.name} · {entry.romanization}
                  </span>
                </button>
              )
            })}
          </div>
        </Card>
      )}

      {/* Detail-Sheet für einzelnen Buchstaben */}
      <Sheet
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.jamo} · ${selected.name}` : ''}
      >
        {selected && (() => {
          const prog = getItemProgress(hangul, hangulKey('jamo', selected.jamo))
          const audioText =
            selected.category === 'basic_vowel' || selected.category === 'compound_vowel'
              ? selected.name
              : selected.example.korean
          const strokeChar = strokeCharForJamo(selected)
          return (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-separator bg-surface-2 p-4">
                <div className="flex items-center gap-4">
                  <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-surface text-4xl font-bold text-label shadow-sm">
                    {selected.jamo}
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-bold text-label">{selected.name}</span>
                      <Badge tone="accent">{selected.romanization}</Badge>
                      <Badge tone={LEVEL_TONE[prog.level]}>{LEVEL_LABELS[prog.level]}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-label-2">{selected.soundDe}</p>
                  </div>
                </div>
              </div>

              {selected.derivationNote && (
                <div className="rounded-xl border border-separator bg-surface-2 px-3.5 py-2.5 text-xs text-label-2">
                  <strong className="font-semibold text-label">Herleitung: </strong>
                  {selected.derivationNote}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-separator bg-surface p-3.5">
                <div>
                  <p className="text-xs font-medium text-label-2">Beispielwort</p>
                  <p className="text-lg font-bold text-label">
                    {selected.example.korean}{' '}
                    <span className="text-sm font-normal text-label-2">— {selected.example.german}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="secondary" onClick={() => speak(audioText)}>
                    <Volume2 size={16} /> Anhören
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => speakSlow(selected.example.korean)}>
                    0,75×
                  </Button>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-label-2">
                    Strichfolge {strokeChar !== selected.jamo ? `(im Block „${strokeChar}“)` : ''}
                  </span>
                  <SegmentedControl<StrokeStyleMode>
                    label="Darstellung der Strichfolge"
                    value={strokeMode}
                    onChange={setStrokeMode}
                    options={[
                      { value: 'animation', label: 'Animation' },
                      { value: 'numbers', label: 'Zahlen' },
                    ]}
                  />
                </div>
                <StrokeOrder text={strokeChar} mode={strokeMode} embedded />
              </div>

              <Button
                variant="primary"
                size="lg"
                fullWidth
                onClick={() => startPractice([selected], `${selected.jamo} · ${selected.name}`)}
              >
                <Pencil size={18} /> Auf Zeichenfeld schreiben üben
              </Button>
            </div>
          )
        })()}
      </Sheet>
    </div>
  )
}
