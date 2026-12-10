import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  Blocks,
  BookOpen,
  ChevronRight,
  Headphones,
  Layers,
  Sparkles,
} from 'lucide-react'
import { Badge, Button, Card, PageHeader, ProgressRing } from '../../components/ui'
import { getHangulOverviewStats } from '../../lib/hangul/progress'
import { useApp } from '../../store'
import { BatchimView } from './BatchimView'
import { LettersView } from './LettersView'
import { MinimalPairDrillView } from './MinimalPairDrillView'
import { SoundChangeDrillView } from './SoundChangeDrillView'
import { SyllableBuilderView } from './SyllableBuilderView'

type WorkshopSection = 'overview' | 'letters' | 'builder' | 'batchim' | 'minimalPairs' | 'soundChanges'

export function HangulWorkshop({ onExit }: { onExit: () => void }) {
  const { hangul } = useApp()
  const [section, setSection] = useState<WorkshopSection>('overview')

  const stats = useMemo(() => getHangulOverviewStats(hangul), [hangul])

  if (section === 'letters') {
    return <LettersView onBack={() => setSection('overview')} />
  }
  if (section === 'builder') {
    return <SyllableBuilderView onBack={() => setSection('overview')} />
  }
  if (section === 'batchim') {
    return <BatchimView onBack={() => setSection('overview')} />
  }
  if (section === 'minimalPairs') {
    return <MinimalPairDrillView onBack={() => setSection('overview')} />
  }
  if (section === 'soundChanges') {
    return <SoundChangeDrillView onBack={() => setSection('overview')} />
  }

  const areas = [
    {
      id: 'letters' as const,
      title: 'Buchstaben (Sejong-Gruppen)',
      subtitle: '14+5 Konsonanten nach Artikulationsort, 10+11 Vokale, Strichfolge & Schreiben',
      icon: BookOpen,
      stats: stats.jamo,
      detail: `${stats.jamo.practiced} / ${stats.jamo.total} geübt`,
    },
    {
      id: 'builder' as const,
      title: 'Silben-Baukasten',
      subtitle: 'KV vertikal vs. horizontal, KVK & KVKK live zusammensetzen und anhören',
      icon: Blocks,
      stats: stats.blocks,
      detail: `${stats.blocks.seen} / ${stats.blocks.total} Block-Typen`,
    },
    {
      id: 'batchim' as const,
      title: '받침 · Endlaute',
      subtitle: '7 reale Endlaute & 11 zusammengesetzte Doppel-받침 mit Beispielwörtern',
      icon: Layers,
      stats: stats.batchim,
      detail: `${stats.batchim.seen} / ${stats.batchim.total} erkundet`,
    },
    {
      id: 'minimalPairs' as const,
      title: 'Hör-Kontrast-Drills',
      subtitle: 'Minimalpaare (가다/까다/카, 어/오, 우/으, 애/에) im gemischten Hörtest',
      icon: Headphones,
      stats: stats.pairs,
      detail: `${stats.pairs.practiced} / ${stats.pairs.total} Sets geübt`,
    },
    {
      id: 'soundChanges' as const,
      title: 'Ausspracheregeln-Trainer',
      subtitle: 'Liaison, Aspiration, Palatalisierung & Doppel-받침 in Hangul schreiben',
      icon: Sparkles,
      stats: stats.rules,
      detail: `${stats.rules.practiced} / ${stats.rules.total} Regeln geübt`,
    },
  ]

  return (
    <div className="mx-auto w-full max-w-3xl pb-8">
      <PageHeader
        title="Hangul- & Aussprache-Werkstatt"
        subtitle="Von den Sejong-Grundbuchstaben bis zu den koreanischen Ausspracheregeln"
        right={
          <Button variant="secondary" size="sm" onClick={onExit}>
            <ArrowLeft size={16} /> Zurück
          </Button>
        }
      />

      {/* Gesamtfortschritt */}
      <Card className="mb-5">
        <div className="flex flex-wrap items-center gap-4">
          <ProgressRing
            value={stats.overall.percent}
            max={100}
            size={76}
            strokeWidth={7}
            tone={stats.overall.percent >= 80 ? 'success' : 'accent'}
            label="Gesamtfortschritt Hangul-Werkstatt"
          >
            {stats.overall.percent}%
          </ProgressRing>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-label">Dein Werkstatt-Fortschritt</h2>
              <Badge tone={stats.overall.percent >= 80 ? 'success' : 'accent'}>
                {stats.overall.mastered} sicher · {stats.overall.practiced} geübt
              </Badge>
            </div>
            <p className="mt-1 text-sm text-label-2">
              Alle Bereiche sind jederzeit frei wählbar. Dein Fortschritt wird je Buchstabe, Silbenblock, 받침 und Regel gespeichert.
            </p>
          </div>
        </div>
      </Card>

      {/* 5 Unterbereiche mit eigenen Fortschrittsringen */}
      <div className="space-y-3">
        {areas.map((area) => {
          const Icon = area.icon
          const tone = area.stats.percent >= 80 ? 'success' : area.stats.percent > 0 ? 'accent' : 'neutral'
          return (
            <button
              key={area.id}
              type="button"
              onClick={() => setSection(area.id)}
              className="card flex w-full items-center gap-4 p-4 text-left transition hover:border-accent/40 hover:bg-surface-2/60 active:scale-[0.99]"
            >
              <ProgressRing
                value={area.stats.percent}
                max={100}
                size={56}
                strokeWidth={5}
                tone={tone}
                label={`Fortschritt ${area.title}`}
              >
                <Icon size={18} className="text-label" />
              </ProgressRing>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-label">{area.title}</h3>
                  <Badge tone={tone}>{area.stats.percent}%</Badge>
                </div>
                <p className="mt-0.5 text-xs text-label-2">{area.subtitle}</p>
                <p className="mt-1 text-[11px] font-medium text-label-3">{area.detail}</p>
              </div>

              <ChevronRight size={18} className="shrink-0 text-label-3" aria-hidden />
            </button>
          )
        })}
      </div>
    </div>
  )
}
