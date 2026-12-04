import { ClipboardCheck, Compass, GraduationCap } from 'lucide-react'
import { Badge, Card, EmptyState, PageHeader, SegmentedControl } from '../components/ui'
import { navigate, type LearnSection } from '../lib/route'

const SECTION_META: Record<
  LearnSection,
  { phase: string; title: string; description: string; icon: typeof GraduationCap }
> = {
  kurs: {
    phase: 'Kommt in Phase 8',
    title: '14-Wochen-A1-Kurs-Pfad',
    description:
      'Module 0 bis 9 mit Checkpoints, „Ich kann das schon“-Schnelltests, Mastery-Ringen und Boss-Duellen – jederzeit frei begehbar.',
    icon: Compass,
  },
  frei: {
    phase: 'Kommt in Phase 3–5',
    title: 'Freies Üben',
    description:
      'Vokabeln & Diktat (Phase 3), Hangul- & Aussprache-Werkstatt (Phase 4) sowie Kontrast-Grammatik & Beugungs-Trainer (Phase 5).',
    icon: GraduationCap,
  },
  klausur: {
    phase: 'Kommt in Phase 8',
    title: 'Klausur-Simulation',
    description:
      'Zwischenklausur (Woche 1–7), Abschlussklausur (Woche 1–14) und eigene Themen-Auswahl mit Timer und Tab-Sperre.',
    icon: ClipboardCheck,
  },
}

export function Learn({ section }: { section: LearnSection }) {
  const meta = SECTION_META[section]
  const Icon = meta.icon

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
      <Card>
        <EmptyState
          icon={<Icon size={26} />}
          badge={<Badge tone="accent">{meta.phase}</Badge>}
          title={meta.title}
          description={meta.description}
        />
      </Card>
    </div>
  )
}
