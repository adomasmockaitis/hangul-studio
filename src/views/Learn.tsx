import { lazy, Suspense, type ReactNode } from 'react'
import { BookA, ChevronRight, Languages, PenLine } from 'lucide-react'
import { PageHeader, SegmentedControl } from '../components/ui'
import { navigate, type LearnSection } from '../lib/route'

const PracticeHub = lazy(() => import('./practice/PracticeHub').then((m) => ({ default: m.PracticeHub })))
const HangulWorkshop = lazy(() => import('./hangul/HangulWorkshop').then((m) => ({ default: m.HangulWorkshop })))
const GrammarLab = lazy(() => import('./grammar/GrammarLab').then((m) => ({ default: m.GrammarLab })))
const CoursePath = lazy(() => import('./course/CoursePath').then((m) => ({ default: m.CoursePath })))
const ExamCenter = lazy(() => import('./exam/ExamCenter').then((m) => ({ default: m.ExamCenter })))

const Loading = () => <div className="py-16 text-center text-sm text-label-2">Lädt …</div>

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
        <Suspense fallback={<Loading />}>
          <FreePractice area={area} />
        </Suspense>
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
      <Suspense fallback={<Loading />}>
      {section === 'frei' ? (
        <FreePractice area="" />
      ) : section === 'kurs' ? (
        <CoursePath />
      ) : (
        <ExamCenter />
      )}
      </Suspense>
    </div>
  )
}
