import type { ReactNode } from 'react'
import { BookA, ChevronRight, ClipboardCheck, Compass, Languages, PenLine } from 'lucide-react'
import { Badge, Card, EmptyState, PageHeader, SegmentedControl } from '../components/ui'
import { navigate, type LearnSection } from '../lib/route'
import { PracticeHub } from './practice/PracticeHub'
import { HangulWorkshop } from './hangul/HangulWorkshop'
import { GrammarLab } from './grammar/GrammarLab'
import { CoursePath } from './course/CoursePath'

const PLACEHOLDER: Record<
  Exclude<LearnSection, 'frei'>,
  { phase: string; title: string; description: string; icon: typeof Compass }
> = {
  kurs: {
    phase: 'Kommt in Phase 8',
    title: '14-Wochen-A1-Kurs-Pfad',
    description:
      'Module 0 bis 9 mit Checkpoints, „Ich kann das schon“-Schnelltests, Mastery-Ringen und Boss-Duellen – jederzeit frei begehbar.',
    icon: Compass,
  },
  klausur: {
    phase: 'Kommt in Phase 8',
    title: 'Klausur-Simulation',
    description:
      'Zwischenklausur (Woche 1–7), Abschlussklausur (Woche 1–14) und eigene Themen-Auswahl mit Timer und Tab-Sperre.',
    icon: ClipboardCheck,
  },
}

/** Bereiche unter „Freies Üben“ (#/lernen/frei/<bereich>). */
const FREE_AREAS: { id: string; title: string; description: string; icon: ReactNode }[] = [
  {
    id: 'vokabeln',
    title: 'Vokabeln & Diktat',
    description: 'Neue Wörter in 3 Stufen lernen, fällige Wiederholungen, Quiz, Diktat und Verwechslungs-Paare.',
    icon: <BookA size={22} />,
  },
  {
    id: 'grammatik',
    title: 'Kontrast-Grammatik & Beugung',
    description: 'Kontrast-Drills A–G, „Finde den Fehler!“, Satzpaare, Übersetzung, Beugungs-Trainer und Übungsblatt-PDF.',
    icon: <Languages size={22} />,
  },
  {
    id: 'hangul',
    title: 'Hangul- & Aussprache-Werkstatt',
    description: 'Buchstaben nach Sejong-Gruppen, Silben-Baukasten, 받침, Hör-Kontraste und Ausspracheregeln.',
    icon: <PenLine size={22} />,
  },
]

const backToFree = () => navigate('/lernen/frei')

function FreePractice({ area }: { area: string }) {
  if (area === 'vokabeln') return <PracticeHub onExit={backToFree} />
  if (area === 'hangul') return <HangulWorkshop onExit={backToFree} />
  if (area === 'grammatik') return <GrammarLab onExit={backToFree} />
  return (
    <div className="grid gap-3">
      {FREE_AREAS.map((a) => (
        <button
          key={a.id}
          type="button"
          onClick={() => navigate(`/lernen/frei/${a.id}`)}
          className="flex min-h-11 w-full items-center gap-4 rounded-2xl border border-separator bg-surface p-4 text-left transition hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">{a.icon}</span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-label">{a.title}</span>
            <span className="mt-0.5 block text-sm text-label-2">{a.description}</span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-label-3" />
        </button>
      ))}
    </div>
  )
}

export function Learn({ section, rest = '' }: { section: LearnSection; rest?: string }) {
  const area = rest.split('/')[0] ?? ''
  // Aktive Übungsbereiche bringen ihre eigene Oberfläche mit (inkl. Zurück-Navigation).
  if (section === 'frei' && area && FREE_AREAS.some((a) => a.id === area)) {
    return (
      <div className="mx-auto w-full max-w-4xl">
        <FreePractice area={area} />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader
        title="Lernen"
        subtitle="Kurs-Pfad, gezieltes Training und Klausur-Simulation"
        below={
          <SegmentedControl<LearnSection>
            label="Lernbereich"
            value={section}
            onChange={(next) => navigate(`/lernen/${next}`)}
            fullWidth
            options={[
              { value: 'kurs', label: 'Kurs-Pfad' },
              { value: 'frei', label: 'Freies Üben' },
              { value: 'klausur', label: 'Klausur' },
            ]}
          />
        }
      />
      {section === 'frei' ? (
        <FreePractice area="" />
      ) : section === 'kurs' ? (
        <CoursePath />
      ) : (
        <Card>
          <EmptyState
            icon={(() => {
              const Icon = PLACEHOLDER[section].icon
              return <Icon size={26} />
            })()}
            badge={<Badge tone="accent">{PLACEHOLDER[section].phase}</Badge>}
            title={PLACEHOLDER[section].title}
            description={PLACEHOLDER[section].description}
          />
        </Card>
      )}
    </div>
  )
}
