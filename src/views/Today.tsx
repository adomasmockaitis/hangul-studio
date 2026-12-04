import { Sun } from 'lucide-react'
import { Badge, Card, EmptyState, PageHeader } from '../components/ui'

export function Today() {
  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader
        title="Heute"
        subtitle="Tages-Ring, Tages-Workout und Lernstand"
      />
      <Card>
        <EmptyState
          icon={<Sun size={26} />}
          badge={<Badge tone="accent">Kommt in Phase 8</Badge>}
          title="Dein ruhiger Tages-Einstieg"
          description="Hier warten bald dein Tages-Ring, ein 10–15-Minuten-Tages-Workout (FSRS-Vokabeln, schwache Grammatik, Kurz-Impuls) und deine 7-Tage-Aktivität."
        />
      </Card>
    </div>
  )
}
