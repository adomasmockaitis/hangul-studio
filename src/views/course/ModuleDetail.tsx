import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Languages,
  Mic,
  PenLine,
  Sparkles,
  Swords,
  Target,
} from 'lucide-react'
import { Badge, Button, Card, ProgressRing, type StatusTone } from '../../components/ui'
import { MASTERY_RULES, type ContrastSetId, type CurriculumModule } from '../../data/curriculumModules'
import { SCENARIOS } from '../../data/scenarios'
import { ALL_STORIES } from '../../data/stories'
import { stamp } from '../../lib/clock'
import {
  advanceModuleStatus,
  getModuleStatus,
  statusLabel,
  statusToProgress,
} from '../../lib/curriculum'
import { navigate } from '../../lib/route'
import { useApp } from '../../store'
import type { ModuleStatus } from '../../types'

const CONTRAST_SET_TITLES: Record<ContrastSetId, string> = {
  A: 'Set A · Subjekt, Thema & Objekt (이/가 vs. 은/는 vs. 을/를)',
  B: 'Set B · Ort & Zeit (에 vs. 에서 vs. Ø)',
  C: 'Set C · Lebewesen, Ort & Besitz (에게/한테 vs. 에 vs. 의)',
  D: 'Set D · Aufzählung, Zusatz & Ausschluss (과/와/하고 vs. 도 vs. 만)',
  E: 'Set E · Verneinung (안 vs. 못 vs. -지 않다/못하다)',
  F: 'Set F · Zeit- & Höflichkeits-Kontrast (Präsens, Vergangenheit, Honorativ)',
  G: 'Set G · Generalprobe (alle A1-Strukturen gemischt)',
}

function statusTone(status: ModuleStatus): StatusTone {
  if (status === 'gold') return 'success'
  if (status === 'silver') return 'accent'
  if (status === 'bronze') return 'warning'
  return 'neutral'
}

export interface ModuleDetailProps {
  module: CurriculumModule
  onBack: () => void
  onStartQuickTest: () => void
}

/**
 * Detailansicht eines Kurs-Moduls mit Lernzielen, direkten Links zu passenden
 * Übungsbereichen, „Ich kann das schon“-Schnelltest und Boss-Duell-Karte.
 */
export function ModuleDetail({ module, onBack, onStartQuickTest }: ModuleDetailProps) {
  const { curriculum, updateCurriculum, stories, speaking } = useApp()
  const status = getModuleStatus(curriculum, module.id)
  const progressPct = statusToProgress(status)
  const tone = statusTone(status)

  const levelStories = ALL_STORIES.filter((s) => s.level === module.linkedContent.storyLevel)
  const linkedScenarios = module.linkedContent.scenarioIds
    .map((id) => SCENARIOS.find((sc) => sc.id === id))
    .filter((sc): sc is NonNullable<typeof sc> => Boolean(sc))

  const boss = module.bossDuel
  const bossRecord = boss ? curriculum.bosses[boss.id] : undefined

  const openLinkedArea = (path: string) => {
    updateCurriculum((prev) => advanceModuleStatus(prev, module.id, 'in_progress', stamp()))
    navigate(path)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Button variant="plain" size="sm" onClick={onBack} className="-ml-2">
          <ArrowLeft size={16} />
          Alle Module
        </Button>
        <Badge tone="neutral">{module.weekRange.label}</Badge>
      </div>

      {/* Kopfkarte mit Mastery-Ring und Schnelltest */}
      <Card>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <ProgressRing
              value={progressPct}
              max={100}
              size={72}
              strokeWidth={6}
              tone={tone}
              label={`Mastery-Status ${statusLabel(status)}`}
            >
              <span className="text-sm font-bold text-label">{progressPct}%</span>
            </ProgressRing>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone={tone}>
                  {status === 'gold' && <Award size={12} />}
                  {statusLabel(status)}
                </Badge>
                <span className="text-xs text-label-2">{module.weekRange.label}</span>
              </div>
              <h2 className="mt-1 text-xl font-bold leading-snug text-label">{module.title}</h2>
              <p className="mt-0.5 text-sm text-label-2">{module.subtitle}</p>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-separator pt-4">
          <div className="text-xs text-label-2">
            {status === 'gold' ? (
              <span className="font-medium text-success">
                Modul gemeistert – du kannst den Schnelltest jederzeit zur Auffrischung wiederholen.
              </span>
            ) : (
              <span>
                Du beherrschst diesen Stoff schon? Ab{' '}
                <strong className="text-label tabular-nums">
                  {Math.round(MASTERY_RULES.goldQuickTestThreshold * 100)} %
                </strong>{' '}
                im Schnelltest gibt es direkt Gold.
              </span>
            )}
          </div>
          <Button variant="primary" onClick={onStartQuickTest}>
            <Sparkles size={16} />
            Ich kann das schon
          </Button>
        </div>
      </Card>

      {/* Boss-Duell-Karte (Modul 4 & Modul 8) */}
      {boss && (
        <Card className="border-warning/40 bg-warning/5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-warning/15 text-warning">
                <Swords size={22} />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-label">{boss.title}</h3>
                  <Badge tone="warning">{boss.questionCount} Aufgaben</Badge>
                </div>
                <p className="mt-0.5 text-sm text-label-2">{boss.description}</p>
                {bossRecord && (
                  <p className="mt-1 text-xs font-medium text-label tabular-nums">
                    Bestleistung: {bossRecord.best} / {bossRecord.total} (
                    {bossRecord.total > 0 ? Math.round((bossRecord.best / bossRecord.total) * 100) : 0} %)
                  </p>
                )}
              </div>
            </div>
            <Button
              variant="primary"
              onClick={() => openLinkedArea(`/lernen/frei/grammatik/boss-${boss.id}`)}
              className="shrink-0"
            >
              <Swords size={16} />
              Boss-Duell starten
            </Button>
          </div>
        </Card>
      )}

      {/* Lernziele */}
      <Card>
        <div className="mb-3 flex items-center gap-2">
          <Target size={18} className="text-accent" />
          <h3 className="text-base font-semibold text-label">Lernziele</h3>
        </div>
        <ul className="space-y-2">
          {module.learningGoals.map((goal) => (
            <li key={goal} className="flex items-start gap-2.5 text-sm text-label">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-accent" />
              <span>{goal}</span>
            </li>
          ))}
        </ul>
      </Card>

      {/* Passende Übungsbereiche */}
      <Card>
        <h3 className="mb-3 text-base font-semibold text-label">Passende Übungsbereiche</h3>
        <div className="space-y-2.5">
          {/* Hangul */}
          {module.linkedContent.hangul.length > 0 && (
            <button
              type="button"
              onClick={() => openLinkedArea('/lernen/frei/hangul')}
              className="flex min-h-12 w-full items-center gap-3 rounded-2xl border border-separator bg-surface-2 px-3.5 py-2.5 text-left transition hover:bg-fill-3"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                <PenLine size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-label">Hangul- & Aussprache-Werkstatt</span>
                <span className="block text-xs text-label-2">
                  Buchstaben, Silbenblöcke und Ausspracheregeln zu diesem Modul
                </span>
              </span>
              <ChevronRight size={18} className="shrink-0 text-label-3" />
            </button>
          )}

          {/* Kontrast-Sets (Grammatik) */}
          {module.linkedContent.contrastSets.length > 0 ? (
            module.linkedContent.contrastSets.map((setId) => (
              <button
                key={setId}
                type="button"
                onClick={() => openLinkedArea(`/lernen/frei/grammatik/set-${setId}`)}
                className="flex min-h-12 w-full items-center gap-3 rounded-2xl border border-separator bg-surface-2 px-3.5 py-2.5 text-left transition hover:bg-fill-3"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                  <Languages size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-label">{CONTRAST_SET_TITLES[setId]}</span>
                  <span className="block text-xs text-label-2">Kontrastives Grammatik-Training</span>
                </span>
                <ChevronRight size={18} className="shrink-0 text-label-3" />
              </button>
            ))
          ) : (
            <button
              type="button"
              onClick={() => openLinkedArea('/lernen/frei/grammatik')}
              className="flex min-h-12 w-full items-center gap-3 rounded-2xl border border-separator bg-surface-2 px-3.5 py-2.5 text-left transition hover:bg-fill-3"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                <Languages size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-label">Grammatik-Labor öffnen</span>
                <span className="block text-xs text-label-2">Regeln und Übungen zu diesem Modul</span>
              </span>
              <ChevronRight size={18} className="shrink-0 text-label-3" />
            </button>
          )}

          {/* Geschichten der Stufe */}
          <div className="rounded-2xl border border-separator bg-surface-2 p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen size={17} className="text-accent" />
                <span className="text-sm font-semibold text-label">
                  Geschichten · Stufe {module.linkedContent.storyLevel}
                </span>
              </div>
              <button
                type="button"
                onClick={() => openLinkedArea('/geschichten')}
                className="text-xs font-semibold text-accent hover:underline"
              >
                Alle öffnen
              </button>
            </div>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {levelStories.slice(0, 4).map((story) => {
                const done = story.id in stories.completed
                return (
                  <button
                    key={story.id}
                    type="button"
                    onClick={() => openLinkedArea(`/geschichten/${story.id}`)}
                    className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-separator bg-surface px-3 py-2 text-left transition hover:bg-fill-4"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-label">{story.title.ko}</span>
                      <span className="block truncate text-xs text-label-2">{story.title.de}</span>
                    </span>
                    {done ? (
                      <Badge tone="success">Gelesen</Badge>
                    ) : (
                      <ChevronRight size={16} className="shrink-0 text-label-3" />
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Szenarien (Sprechen) */}
          {linkedScenarios.length > 0 && (
            <div className="rounded-2xl border border-separator bg-surface-2 p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Mic size={17} className="text-accent" />
                  <span className="text-sm font-semibold text-label">Passende Sprechen-Szenarien</span>
                </div>
                <button
                  type="button"
                  onClick={() => openLinkedArea('/sprechen')}
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  Studio öffnen
                </button>
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {linkedScenarios.map((sc) => {
                  const calls = speaking.scenarios[sc.id]?.count ?? 0
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => openLinkedArea(`/sprechen/call/${sc.id}`)}
                      className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-separator bg-surface px-3 py-2 text-left transition hover:bg-fill-4"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-label">{sc.title}</span>
                        <span className="block truncate text-xs text-label-2">
                          {sc.level} · {sc.category}
                        </span>
                      </span>
                      {calls > 0 ? (
                        <Badge tone="success">{calls}×</Badge>
                      ) : (
                        <ChevronRight size={16} className="shrink-0 text-label-3" />
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}
