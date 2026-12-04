import { useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  BookOpenCheck,
  FileDown,
  Languages,
  MessageSquare,
  PenTool,
  Repeat,
  Zap,
} from 'lucide-react'
import { Badge, Button, Card, Group, List, ListRow, PageHeader, Sheet } from '../../components/ui'
import {
  CONTRAST_SETS,
  loadGrammarStats,
  rankWeakSets,
  type DrillMode,
} from '../../lib/grammar/drills'
import type { GrammarSetId } from '../../lib/grammar/templates'
import { generateWorksheetData, printWorksheet } from '../../lib/grammar/worksheetPdf'
import { useApp } from '../../store'
import { ConjugationTrainer } from './ConjugationTrainer'
import { ContrastDrill } from './ContrastDrill'
import { ErrorSpotting } from './ErrorSpotting'

export interface GrammarLabProps {
  onExit: () => void
}

type ActiveSubView =
  | { kind: 'hub' }
  | { kind: 'drill'; set: GrammarSetId; mode: DrillMode }
  | { kind: 'error' }
  | { kind: 'conjugation' }

export function GrammarLab({ onExit }: GrammarLabProps) {
  const { words, folders, sentenceHistory, conjLog } = useApp()
  const [view, setView] = useState<ActiveSubView>({ kind: 'hub' })
  const [pdfOpen, setPdfOpen] = useState(false)
  const [statsTick, setStatsTick] = useState(0)

  const stats = useMemo(() => {
    void statsTick
    return loadGrammarStats()
  }, [statsTick])

  const weakRanked = useMemo(() => rankWeakSets(stats, conjLog), [stats, conjLog])
  const [pdfSets, setPdfSets] = useState<GrammarSetId[]>(() => weakRanked.slice(0, 3))

  const returnToHub = () => {
    setStatsTick((t) => t + 1)
    setView({ kind: 'hub' })
  }

  if (view.kind === 'drill') {
    return (
      <ContrastDrill
        onExit={returnToHub}
        initialSet={view.set}
        initialMode={view.mode}
      />
    )
  }

  if (view.kind === 'error') {
    return <ErrorSpotting onExit={returnToHub} />
  }

  if (view.kind === 'conjugation') {
    return <ConjugationTrainer onExit={returnToHub} />
  }

  const togglePdfSet = (id: GrammarSetId) => {
    setPdfSets((prev) =>
      prev.includes(id)
        ? prev.length > 1 ? prev.filter((x) => x !== id) : prev
        : [...prev, id],
    )
  }

  const handlePrintPdf = () => {
    const data = generateWorksheetData({
      sets: pdfSets,
      words,
      folders,
      sentenceHistory,
    })
    printWorksheet(data)
    setPdfOpen(false)
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-4">
      <PageHeader
        title="Grammatik-Labor"
        subtitle="Kontrastive Drills (Interleaving), Fehler-Suche, Beugung & Arbeitsblatt-PDF"
        right={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setPdfSets(weakRanked.slice(0, 3))
                setPdfOpen(true)
              }}
            >
              <FileDown size={16} /> Übungsblatt als PDF
            </Button>
            <Button variant="plain" size="sm" onClick={onExit}>
              <ArrowLeft size={16} /> Zurück
            </Button>
          </div>
        }
      />

      {/* Kontrast-Sets A–G */}
      <Group
        bare
        title="Kontrast-Drills (Sets A–G · Interleaving-Standard)"
        footer="Verwechselbare Partikeln und Strukturen werden immer gemischt geübt – inklusive 48-h-Cooldown für gelöste Sätze."
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {CONTRAST_SETS.map((s) => {
            const st = stats[s.id]
            const total = (st?.right ?? 0) + (st?.wrong ?? 0)
            const acc = total > 0 ? Math.round((st!.right / total) * 100) : null
            return (
              <Card key={s.id} className="flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className="inline-flex h-8 min-w-8 items-center justify-center rounded-xl px-2 text-xs font-bold text-white"
                      style={{ background: s.color }}
                    >
                      Set {s.id}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {acc !== null && (
                        <Badge tone={acc >= 75 ? 'success' : 'warning'}>{acc} %</Badge>
                      )}
                      <Badge tone="neutral">{s.moduleHint}</Badge>
                    </div>
                  </div>
                  <h3 className="mt-2.5 text-base font-bold text-label">{s.title}</h3>
                  <p className="mt-0.5 text-xs text-label-2">{s.subtitle}</p>
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    className="flex-1"
                    onClick={() => setView({ kind: 'drill', set: s.id, mode: 'contrast' })}
                  >
                    <PenTool size={15} /> Üben
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setView({ kind: 'drill', set: s.id, mode: 'blitz' })}
                    title="Blitz-Modus (schnelles Antippen)"
                  >
                    <Zap size={15} /> Blitz
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      </Group>

      {/* Spezielle Trainingsformate */}
      <List
        title="Weitere Aufgabentypen"
        footer="Alle Aufgaben laufen im ablenkungsfreien No-Scroll-Übungsrahmen mit 3-Schritte-Diagnose bei Fehlern."
      >
        <ListRow
          icon={<AlertCircle size={18} />}
          iconColor="#ff375f"
          title="Finde den Fehler!"
          subtitle="Klausurfalle im Satz antippen und direkt korrigieren"
          onClick={() => setView({ kind: 'error' })}
        />
        <ListRow
          icon={<Repeat size={18} />}
          iconColor="#bf5af2"
          title="Satzpaare (도 · 만 · 은/는 · 에/에서)"
          subtitle="Zweiteiliger Logik-Kontext zum sicheren Unterscheiden"
          onClick={() => setView({ kind: 'drill', set: 'D', mode: 'pairs' })}
        />
        <ListRow
          icon={<MessageSquare size={18} />}
          iconColor="#5e5ce6"
          title="Mini-Dialoge & Fragewörter"
          subtitle="Natürliche Frage-Antwort-Karten auf Koreanisch"
          onClick={() => setView({ kind: 'drill', set: 'G', mode: 'dialogues' })}
        />
        <ListRow
          icon={<Languages size={18} />}
          iconColor="#0a84ff"
          title="Übersetzung DE → KO"
          subtitle="Ganze A1-Sätze aktiv schreiben oder tippen"
          onClick={() => setView({ kind: 'drill', set: 'G', mode: 'translate' })}
        />
        <ListRow
          icon={<BookOpenCheck size={18} />}
          iconColor="#30d158"
          title="Beugungs-Trainer (inkl. Unregelmäßige)"
          subtitle="Präsens, Formell, Honorativ, Vergangenheit & Verneinung"
          onClick={() => setView({ kind: 'conjugation' })}
        />
      </List>

      {/* PDF-Arbeitsblatt-Dialog */}
      <Sheet
        open={pdfOpen}
        onClose={() => setPdfOpen(false)}
        title="Übungsblatt als PDF drucken"
      >
        <div className="space-y-4">
          <p className="text-sm text-label-2">
            Erstellt ein druckfertiges A4-Arbeitsblatt (Seite 1: Aufgaben, Seite 2: Lösungsblatt)
            aus deinen schwächsten Themen. Vorschlag anhand deines Lernstands:
          </p>

          <div className="grid gap-2 sm:grid-cols-2">
            {CONTRAST_SETS.filter((s) => s.id !== 'G').map((s) => {
              const selected = pdfSets.includes(s.id)
              const isWeak = weakRanked.slice(0, 3).includes(s.id)
              return (
                <label
                  key={s.id}
                  className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border px-3 py-2.5 transition ${
                    selected ? 'border-accent bg-accent-soft/60' : 'border-separator bg-surface-2'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => togglePdfSet(s.id)}
                    className="h-4 w-4 accent-accent"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-label">{s.title}</span>
                    <span className="block text-xs text-label-2">{s.badge}</span>
                  </span>
                  {isWeak && <Badge tone="warning">Fokus</Badge>}
                </label>
              )
            })}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setPdfOpen(false)}>
              Abbrechen
            </Button>
            <Button variant="primary" onClick={handlePrintPdf}>
              <FileDown size={16} /> Drucken / Als PDF speichern
            </Button>
          </div>
        </div>
      </Sheet>
    </div>
  )
}
