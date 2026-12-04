import { BookMarked } from 'lucide-react'
import { Badge, Card, EmptyState, PageHeader } from '../components/ui'
import { useApp } from '../store'

export function Words() {
  const { words } = useApp()

  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader
        title="Wörter"
        subtitle="Persönlicher Wortschatz, Ordner und A1-Starter-Pakete"
        right={words.length > 0 ? <Badge>{words.length} Wörter gespeichert</Badge> : undefined}
      />
      <Card>
        <EmptyState
          icon={<BookMarked size={26} />}
          badge={<Badge tone="accent">Kommt in Phase 3</Badge>}
          title="Dein Wortschatz-Archiv"
          description="Ordner mit bis zu 3 Ebenen, Suche, Datei-Scanner (PDF/Bild), Dubletten- und Tippfehler-Check, PDF-Export sowie die bereinigten A1-Starter-Pakete."
        />
      </Card>
    </div>
  )
}
