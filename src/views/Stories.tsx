import { BookOpen } from 'lucide-react'
import { Badge, Card, EmptyState, PageHeader } from '../components/ui'

export function Stories() {
  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader
        title="Geschichten"
        subtitle="Kuratierte A1-Texte, Klick-Reader und Lernbibliothek"
      />
      <Card>
        <EmptyState
          icon={<BookOpen size={26} />}
          badge={<Badge tone="accent">Kommt in Phase 6</Badge>}
          title="Verständlicher Input zum Lesen und Antippen"
          description="18 abgestufte A1-Geschichten, ein 100 % anklickbarer Reader mit Wortzerlegung, Shadowing-Audio, 3-Fragen-Quiz und ein KI-Generator für eigene Texte."
        />
      </Card>
    </div>
  )
}
