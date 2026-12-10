import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowLeftRight, Brain, ChevronRight, Ear, GraduationCap, RotateCcw } from 'lucide-react'
import { Badge, Button, Card, PageHeader } from '../../components/ui'
import { SMART, type Selection } from '../../lib/selection'
import { weakWordIds } from '../../lib/srs'
import { CONFUSABLE_GROUPS } from '../../lib/vocab/confusables'
import { countSelectionStats } from '../../lib/vocab/session'
import { useApp } from '../../store'
import { Dictation } from './Dictation'
import { FolderFilter } from './FolderFilter'
import { Quiz } from './Quiz'
import { VocabLearn } from './VocabLearn'

type ActiveMode = 'learn' | 'review' | 'quiz' | 'dictation' | 'confusables' | null

export interface PracticeHubProps {
  onExit: () => void
}

/**
 * Einstiegs-Hub für das Vokabel-Training mit Ordner-Auswahl und 5 Übungskarten:
 * Neue Wörter lernen · Wiederholen (fällig: N) · Quiz · Diktat · Verwechslungs-Paare.
 */
export function PracticeHub({ onExit }: PracticeHubProps) {
  const { words, folders, reviewLog } = useApp()
  const [selection, setSelection] = useState<Selection>(SMART)
  const [active, setActive] = useState<ActiveMode>(null)

  const weak = useMemo(() => weakWordIds(reviewLog, words), [reviewLog, words])
  const stats = useMemo(
    () => countSelectionStats(words, folders, selection, weak),
    [words, folders, selection, weak],
  )

  if (active === 'learn') {
    return (
      <VocabLearn
        initialSelection={selection}
        autoStart={stats.fresh > 0}
        onExit={() => setActive(null)}
      />
    )
  }

  if (active === 'review') {
    return (
      <Quiz
        initialSelection={selection}
        initialMode="review"
        autoStart={stats.due > 0}
        onExit={() => setActive(null)}
        onLearnNew={() => setActive('learn')}
      />
    )
  }

  if (active === 'quiz') {
    return (
      <Quiz
        initialSelection={selection}
        initialMode="mixed"
        onExit={() => setActive(null)}
        onLearnNew={() => setActive('learn')}
      />
    )
  }

  if (active === 'dictation') {
    return (
      <Dictation
        initialSelection={selection}
        onExit={() => setActive(null)}
        onLearnNew={() => setActive('learn')}
      />
    )
  }

  if (active === 'confusables') {
    return (
      <Quiz
        initialSelection={selection}
        initialMode="confusables"
        autoStart
        onExit={() => setActive(null)}
      />
    )
  }

  const cards = [
    {
      id: 'learn' as const,
      title: 'Neue Wörter lernen',
      description: '3-Stufen-Mikroschleife: Vorlage mit Audio → verdeckter Abruf → Kontext-Lückensatz.',
      badge: `${stats.fresh} neu`,
      tone: stats.fresh > 0 ? ('accent' as const) : ('neutral' as const),
      icon: GraduationCap,
    },
    {
      id: 'review' as const,
      title: `Wiederholen (fällig: ${stats.due})`,
      description: 'Fällige FSRS-Karten aus den aktiven Ordnern gezielt abrufen.',
      badge: `${stats.due} fällig`,
      tone: stats.due > 0 ? ('warning' as const) : ('success' as const),
      icon: RotateCcw,
    },
    {
      id: 'quiz' as const,
      title: 'Quiz',
      description: 'DE→KO schreiben/tippen, KO→DE Auswahl & optionaler Kontext-Modus.',
      badge: `${stats.total - stats.fresh} gelernte Wörter`,
      tone: 'neutral' as const,
      icon: Brain,
    },
    {
      id: 'dictation' as const,
      title: 'Diktat',
      description: 'Koreanisch anhören und aus dem Gehör aufschreiben.',
      badge: 'Audio → Schrift',
      tone: 'neutral' as const,
      icon: Ear,
    },
    {
      id: 'confusables' as const,
      title: 'Verwechslungs-Paare',
      description: 'Kontrast-Karten für 좋다/좋아하다, 오빠/형/언니/누나, 있다/없다 u. v. m.',
      badge: `${CONFUSABLE_GROUPS.length} Gruppen`,
      tone: 'accent' as const,
      icon: ArrowLeftRight,
    },
  ]

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <PageHeader
        title="Vokabeln üben"
        subtitle="FSRS-gestütztes Training für deine aktiven Ordner"
        right={
          <Button variant="secondary" onClick={onExit}>
            <ArrowLeft size={16} />
            <span>Zurück</span>
          </Button>
        }
      />

      <Card>
        <FolderFilter
          selection={selection}
          onChange={setSelection}
          words={words}
          folders={folders}
          reviewLog={reviewLog}
        />
      </Card>

      <div className="grid gap-3 sm:grid-cols-2">
        {cards.map((c) => {
          const Icon = c.icon
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setActive(c.id)}
              className="card ease-spring flex min-h-28 w-full items-start gap-3.5 p-4 text-left transition duration-200 hover:bg-fill-4 active:scale-[0.99]"
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
                <Icon size={21} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-label">{c.title}</h2>
                  <Badge tone={c.tone}>{c.badge}</Badge>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-label-2">{c.description}</p>
              </div>
              <ChevronRight size={18} className="mt-1 shrink-0 text-label-3" aria-hidden />
            </button>
          )
        })}
      </div>
    </div>
  )
}
