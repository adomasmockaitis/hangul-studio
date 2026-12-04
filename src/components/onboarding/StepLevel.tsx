import { useState } from 'react'
import { Award, Check, ChevronDown, ChevronUp, PackagePlus } from 'lucide-react'
import { A1_STARTER_PACKS, planStarterImport, type StarterPackId } from '../../data/a1StarterPacks'
import {
  PLACEMENT_QUESTIONS,
  applyGoldModules,
  evaluatePlacementDetails,
  type SelfAssessedLevel,
} from '../../lib/onboarding'
import { playSound } from '../../lib/sounds'
import { useApp } from '../../store'
import { Badge, Button, Card } from '../ui'

const LEVEL_OPTIONS: readonly { id: SelfAssessedLevel; title: string; subtitle: string }[] = [
  {
    id: 'beginner',
    title: 'Ganz neu (Hangul lernen)',
    subtitle: 'Wir starten mit den Grundbuchstaben und ersten Wörtern.',
  },
  {
    id: 'reads_hangul',
    title: 'Ich kann Hangul lesen',
    subtitle: 'Schrift sitzt schon – prüfe dein Wissen gern kurz im Check.',
  },
  {
    id: 'basics',
    title: 'Ich habe schon Grundkenntnisse',
    subtitle: 'Direkt rein in Partikeln, Verben, Geschichten und Sprechen.',
  },
] as const

export interface StepLevelProps {
  level: SelfAssessedLevel
  onLevelChange: (level: SelfAssessedLevel) => void
}

export function StepLevel({ level, onLevelChange }: StepLevelProps) {
  const { words, folders, addFolder, addWords, updateCurriculum } = useApp()

  // Einstufungs-Check
  const [checkOpen, setCheckOpen] = useState(false)
  const [answers, setAnswers] = useState<(number | null)[]>(() => PLACEMENT_QUESTIONS.map(() => null))
  const [evaluated, setEvaluated] = useState<ReturnType<typeof evaluatePlacementDetails> | null>(null)

  // Starter-Pakete
  const [selectedPacks, setSelectedPacks] = useState<Record<StarterPackId, boolean>>({
    'a1-part1': true,
    'a1-part2': false,
  })
  const [importNote, setImportNote] = useState('')

  const answeredCount = answers.filter((a) => a !== null).length
  const allAnswered = answeredCount === PLACEMENT_QUESTIONS.length

  const setAnswer = (qIdx: number, optIdx: number) => {
    playSound('tap')
    setAnswers((prev) => prev.map((v, i) => (i === qIdx ? optIdx : v)))
    setEvaluated(null)
  }

  const runEvaluation = () => {
    const res = evaluatePlacementDetails(answers)
    setEvaluated(res)
    if (res.goldModuleIds.length) {
      updateCurriculum((c) => applyGoldModules(c, res.goldModuleIds))
      playSound('success')
    } else {
      playSound('tap')
    }
  }

  const togglePack = (id: StarterPackId) => {
    setSelectedPacks((prev) => ({ ...prev, [id]: !prev[id] }))
    setImportNote('')
  }

  const importSelectedPacks = () => {
    const chosenIds = A1_STARTER_PACKS.map((p) => p.id).filter((id) => selectedPacks[id])
    if (!chosenIds.length) return

    let totalAdded = 0
    let totalSkipped = 0
    let currentWords = [...words]
    const currentFolders = [...folders]

    for (const packId of chosenIds) {
      const plan = planStarterImport(currentWords, packId, { existingFolders: currentFolders })
      let folderId = plan.folder.id
      if (plan.newFolders.length) {
        const createdId = addFolder(plan.folder.name, null)
        if (createdId) {
          folderId = createdId
          currentFolders.push({ ...plan.folder, id: createdId })
        }
      }
      const wordsWithFolder = plan.newWords.map((w) => ({ ...w, folderId }))
      if (wordsWithFolder.length) {
        totalAdded += addWords(wordsWithFolder)
        currentWords = [...currentWords, ...wordsWithFolder]
      }
      totalSkipped += plan.skipped.length
    }

    playSound(totalAdded > 0 ? 'success' : 'tap')
    if (totalAdded > 0) {
      setImportNote(
        `${totalAdded} Wörter importiert${totalSkipped > 0 ? ` (${totalSkipped} bereits vorhanden)` : ''}.`,
      )
    } else {
      setImportNote('Alle gewählten Wörter sind bereits in deinem Wörterbuch.')
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-label">Dein Stand & Starter-Paket</h1>
        <p className="mt-1 text-sm text-label-2">
          Wähle dein Vorwissen und lade auf Wunsch direkt den bereinigten A1-Wortschatz.
        </p>
      </div>

      {/* 3 Stand-Optionen */}
      <div className="grid gap-2">
        {LEVEL_OPTIONS.map((opt) => {
          const active = level === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                playSound('tap')
                onLevelChange(opt.id)
                if (opt.id !== 'beginner') setCheckOpen(true)
              }}
              className={`flex min-h-14 items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                active ? 'border-accent bg-accent-soft/60' : 'border-separator bg-surface hover:bg-fill-4'
              }`}
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-label">{opt.title}</p>
                <p className="text-xs text-label-2">{opt.subtitle}</p>
              </div>
              {active && <Check size={18} className="shrink-0 text-accent" />}
            </button>
          )
        })}
      </div>

      {/* Optionaler Hangul-Einstufungs-Check (6 Fragen) */}
      <Card padded={false} className="overflow-hidden">
        <button
          type="button"
          onClick={() => setCheckOpen((v) => !v)}
          className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-fill-4"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <Award size={18} className="shrink-0 text-accent" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-label">Kurzer Einstufungs-Check (optional)</p>
              <p className="text-xs text-label-2">6 Fragen zur Hangul-Lesefähigkeit · ab 5/6 wird Modul 0 Gold</p>
            </div>
          </div>
          {evaluated?.goldModuleIds.includes('m0') ? (
            <Badge tone="success">Modul 0 Gold</Badge>
          ) : checkOpen ? (
            <ChevronUp size={18} className="shrink-0 text-label-3" />
          ) : (
            <ChevronDown size={18} className="shrink-0 text-label-3" />
          )}
        </button>

        {checkOpen && (
          <div className="space-y-3 border-t border-separator p-4">
            {PLACEMENT_QUESTIONS.map((q, qi) => (
              <div key={q.id} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-xs font-medium text-label-2">
                    {qi + 1}. {q.prompt}
                  </p>
                  <span className="font-ko text-base font-bold text-label" lang="ko">
                    {q.hangul}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {q.options.map((opt, oi) => {
                    const picked = answers[qi] === oi
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setAnswer(qi, oi)}
                        className={`min-h-10 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                          picked
                            ? 'border-accent bg-accent-soft text-accent font-semibold'
                            : 'border-separator bg-surface-2 text-label hover:bg-fill-3'
                        }`}
                      >
                        {opt}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Button variant="primary" size="sm" disabled={!allAnswered} onClick={runEvaluation}>
                Auswerten ({answeredCount}/{PLACEMENT_QUESTIONS.length})
              </Button>
              {evaluated && (
                <span className="text-xs font-medium text-label-2">
                  {evaluated.correct}/{evaluated.total} richtig –{' '}
                  {evaluated.goldModuleIds.includes('m0')
                    ? 'Modul 0 (Hangul) als Gold markiert!'
                    : 'Wir empfehlen, kurz mit Modul 0 zu starten.'}
                </span>
              )}
            </div>
          </div>
        )}
      </Card>

      {/* A1-Starter-Pakete */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-label">A1-Starter-Pakete (optional)</p>
          <Badge tone="neutral">Bereinigt</Badge>
        </div>
        <div className="space-y-2">
          {A1_STARTER_PACKS.map((pack) => (
            <label
              key={pack.id}
              className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl bg-surface-2/70 px-3 py-2.5"
            >
              <input
                type="checkbox"
                className="mt-0.5 h-5 w-5 shrink-0 accent-accent"
                checked={selectedPacks[pack.id]}
                onChange={() => togglePack(pack.id)}
              />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-label">
                  {pack.title} ({pack.weeks}) · {pack.words.length} Wörter
                </span>
                <span className="block text-xs text-label-2">{pack.subtitle}</span>
              </span>
            </label>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            disabled={!selectedPacks['a1-part1'] && !selectedPacks['a1-part2']}
            onClick={importSelectedPacks}
          >
            <PackagePlus size={16} /> Gewählte Pakete importieren
          </Button>
          {importNote && <span className="text-xs font-medium text-success">{importNote}</span>}
        </div>
      </Card>
    </div>
  )
}
