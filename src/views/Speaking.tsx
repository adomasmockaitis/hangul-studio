import { Mic } from 'lucide-react'
import { Badge, Card, EmptyState, PageHeader } from '../components/ui'

export function Speaking() {
  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader
        title="Sprechen"
        subtitle="Aussprache-Coach und interaktive Szenario-Calls"
      />
      <Card>
        <EmptyState
          icon={<Mic size={26} />}
          badge={<Badge tone="accent">Kommt in Phase 7</Badge>}
          title="Aktives Sprechen im ruhigen Studio"
          description="Aussprache-Feedback auf Minimalpaare, Sound Changes und eigene Sätze sowie natürliche Szenario-Calls (Café, Uni, Alltag) per Live-API oder Push-to-Talk."
        />
      </Card>
    </div>
  )
}
