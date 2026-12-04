import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Award,
  BookOpen,
  Check,
  ChevronRight,
  ClipboardCheck,
  Flame,
  Languages,
  PackagePlus,
  Play,
  Sparkles,
  Sun,
} from 'lucide-react'
import { Badge, Button, Card, EmptyState, PageHeader, ProgressBar, ProgressRing } from '../components/ui'
import { CURRICULUM_MODULES } from '../data/curriculumModules'
import { getModuleStatus, statusLabel, summarizeMastery } from '../lib/curriculum'
import {
  buildDailyWorkout,
  buildWeeklyActivity,
  computeDailyRing,
  computeStreak,
  computeTopMistakes,
  type WorkoutStep,
} from '../lib/dailyWorkout'
import { computeLevel } from '../lib/level'
import { navigate } from '../lib/route'
import { dateKey } from '../lib/srs'
import { useApp } from '../store'

const WORKOUT_DONE_PREFIX = 'hangul-studio-v2:workout-done:'

function loadDoneSteps(todayKey: string): string[] {
  try {
    const raw = localStorage.getItem(`${WORKOUT_DONE_PREFIX}${todayKey}`)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

function saveDoneSteps(todayKey: string, ids: string[]): void {
  try {
    localStorage.setItem(`${WORKOUT_DONE_PREFIX}${todayKey}`, JSON.stringify(ids))
  } catch {
    /* Speicher nicht verfügbar */
  }
}

function stepIcon(kind: WorkoutStep['kind']) {
  if (kind === 'vocab') return <BookOpen size={17} />
  if (kind === 'grammar') return <Languages size={17} />
  return <Sparkles size={17} />
}

/**
 * Tab „Heute“ (#/heute):
 * Tages-Ring, 10–15-Min.-Tages-Workout, Lernstand/Mastery-Übersicht,
 * Klausur-Widget, häufigste Fehler und 7-Tage-Aktivität.
 */
export function Today() {
  const {
    words,
    folders,
    reviewLog,
    conjLog,
    activity,
    curriculum,
    hangul,
    stories,
    speaking,
  } = useApp()

  const todayKey = dateKey(new Date())
  const [doneStepIds, setDoneStepIds] = useState<string[]>(() => loadDoneSteps(todayKey))

  useEffect(() => {
    saveDoneSteps(todayKey, doneStepIds)
  }, [todayKey, doneStepIds])

  const workout = useMemo(
    () =>
      buildDailyWorkout({
        words,
        folders,
        conjLog,
        curriculum,
        hangul,
        stories,
        speaking,
      }),
    [words, folders, conjLog, curriculum, hangul, stories, speaking],
  )

  const ring = useMemo(() => computeDailyRing(activity), [activity])
  const streak = useMemo(() => computeStreak(activity), [activity])
  const weekly = useMemo(() => buildWeeklyActivity(activity), [activity])
  const mastery = useMemo(() => summarizeMastery(curriculum), [curriculum])
  const levelInfo = useMemo(() => computeLevel(words, reviewLog), [words, reviewLog])
  const mistakes = useMemo(() => computeTopMistakes(words, reviewLog, conjLog, 5), [words, reviewLog, conjLog])

  const maxBar = Math.max(1, ...weekly.map((b) => b.count))
  const weeklyTotal = weekly.reduce((sum, b) => sum + b.count, 0)

  const toggleStepDone = (id: string) => {
    setDoneStepIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const startStep = (step: WorkoutStep) => {
    setDoneStepIds((prev) => (prev.includes(step.id) ? prev : [...prev, step.id]))
    navigate(step.route)
  }

  const nextUnfinishedStep =
    workout.steps.find((s) => !doneStepIds.includes(s.id)) ?? workout.steps[0]

  const completedWorkoutSteps = workout.steps.filter((s) => doneStepIds.includes(s.id)).length

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <PageHeader
        title="Heute"
        subtitle="Dein ruhiger Einstieg für 10–15 Minuten am Tag"
        right={
          <Badge tone={streak.doneToday ? 'success' : 'neutral'} className="px-3 py-1 text-xs">
            <Flame size={14} className={streak.days > 0 ? 'text-warning' : 'text-label-3'} />
            <span className="tabular-nums">
              {streak.days} {streak.days === 1 ? 'Tag' : 'Tage'} Streak
            </span>
          </Badge>
        }
      />

      {/* Freundlicher Leer-Zustand ohne Wörter */}
      {words.length === 0 && (
        <Card>
          <EmptyState
            icon={<PackagePlus size={26} />}
            badge={<Badge tone="accent">Willkommen bei Hangul Studio</Badge>}
            title="Starte mit deinem ersten Wortschatz"
            description="Dein Wörterbuch ist noch leer. Importiere das bereinigte A1-Starter-Paket (Woche 1–7 oder 8–14) mit einem Klick – oder lege eigene Wörter an."
            action={
              <div className="flex flex-wrap justify-center gap-2.5">
                <Button variant="primary" size="lg" onClick={() => navigate('/woerter')}>
                  <PackagePlus size={18} />
                  Starter-Paket öffnen
                </Button>
                <Button variant="secondary" size="lg" onClick={() => navigate('/lernen/frei/hangul')}>
                  Hangul-Werkstatt testen
                </Button>
              </div>
            }
          />
        </Card>
      )}

      {/* Tages-Ring + Tages-Workout */}
      <Card>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <ProgressRing
              value={ring.todayCount}
              max={ring.target}
              size={80}
              strokeWidth={7}
              tone={ring.completed ? 'success' : 'accent'}
              label={`Tages-Ring: ${ring.todayCount} von ${ring.target}`}
            >
              <div className="text-center leading-tight">
                <span className="block text-sm font-bold text-label tabular-nums">{ring.percent}%</span>
                <span className="block text-[10px] font-medium text-label-2 tabular-nums">
                  {ring.todayCount}/{ring.target}
                </span>
              </div>
            </ProgressRing>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone={ring.completed ? 'success' : 'accent'}>
                  <Sun size={12} />
                  {ring.completed ? 'Tagesziel erreicht' : `ca. ${workout.totalEstimatedMin} Min.`}
                </Badge>
                <span className="text-xs text-label-2 tabular-nums">
                  {completedWorkoutSteps} / {workout.steps.length} Schritte
                </span>
              </div>
              <h2 className="mt-1 text-lg font-bold text-label">Tages-Workout</h2>
              <p className="mt-0.5 text-sm text-label-2">
                Vokabeln, schwächste Grammatik und ein Kurz-Impuls in einer kompakten Runde.
              </p>
            </div>
          </div>

          {nextUnfinishedStep && (
            <Button
              variant="primary"
              size="lg"
              onClick={() => startStep(nextUnfinishedStep)}
              className="w-full shrink-0 sm:w-auto"
            >
              <Play size={17} />
              Tages-Workout starten
            </Button>
          )}
        </div>

        {/* Schritte des Tages-Workouts */}
        <ol className="mt-4 divide-y divide-separator border-t border-separator">
          {workout.steps.map((step, i) => {
            const done = doneStepIds.includes(step.id)
            return (
              <li key={step.id} className="flex items-center gap-3 py-3 first:pt-3 last:pb-0">
                <button
                  type="button"
                  onClick={() => toggleStepDone(step.id)}
                  aria-pressed={done}
                  aria-label={done ? `${step.title} als offen markieren` : `${step.title} abhaken`}
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border transition ${
                    done
                      ? 'border-success bg-success text-white'
                      : 'border-separator bg-surface-2 text-label-2 hover:border-accent hover:text-accent'
                  }`}
                >
                  {done ? <Check size={17} strokeWidth={2.5} /> : stepIcon(step.kind)}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-medium text-label-3 tabular-nums">Schritt {i + 1}</span>
                    {step.meta && <Badge tone="neutral">{step.meta}</Badge>}
                    <span className="text-xs text-label-3 tabular-nums">~{step.estimatedMin} Min.</span>
                  </div>
                  <p className={`mt-0.5 text-sm font-semibold ${done ? 'text-label-2 line-through' : 'text-label'}`}>
                    {step.title}
                  </p>
                  <p className="text-xs text-label-2">{step.subtitle}</p>
                </div>

                <Button
                  variant={done ? 'secondary' : 'plain'}
                  size="sm"
                  onClick={() => startStep(step)}
                  className="shrink-0"
                >
                  {done ? 'Nochmal' : 'Starten'}
                  <ChevronRight size={15} />
                </Button>
              </li>
            )
          })}
        </ol>
      </Card>

      {/* Lernstand / Mastery-Übersicht + Klausur-Widget */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-label">Lernstand & Kurs-Mastery</h2>
              <Badge tone="accent">Stufe {levelInfo.level}</Badge>
            </div>
            <p className="mt-1 text-xs text-label-2 tabular-nums">
              {mastery.gold} von {mastery.total} Modulen auf Gold · {levelInfo.secure} sichere Wort-Richtungen
            </p>

            <ProgressBar
              value={Math.round(mastery.progressRatio * 100)}
              max={100}
              label="Kurs-Mastery"
              tone={mastery.gold === mastery.total ? 'success' : 'accent'}
              className="mt-3"
            />

            {/* Kompakte 10-Module-Übersicht (M0–M9) */}
            <div className="mt-3 grid grid-cols-5 gap-1.5">
              {CURRICULUM_MODULES.map((mod) => {
                const st = getModuleStatus(curriculum, mod.id)
                const cls =
                  st === 'gold'
                    ? 'border-success/40 bg-success/15 text-success'
                    : st === 'silver'
                      ? 'border-accent/40 bg-accent-soft text-accent'
                      : st === 'bronze'
                        ? 'border-warning/40 bg-warning/15 text-warning'
                        : 'border-separator bg-surface-2 text-label-3'
                return (
                  <div
                    key={mod.id}
                    title={`${mod.title} – ${statusLabel(st)}`}
                    className={`tabular-nums flex items-center justify-center gap-1 rounded-xl border py-1.5 text-xs font-semibold ${cls}`}
                  >
                    {st === 'gold' && <Award size={11} />}
                    M{mod.number}
                  </div>
                )
              })}
            </div>
          </div>

          <Button variant="secondary" fullWidth onClick={() => navigate('/lernen/kurs')}>
            Kurs-Pfad öffnen
            <ChevronRight size={16} />
          </Button>
        </Card>

        {/* Klausur-Widget */}
        <Card className="flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent-soft text-accent">
                  <ClipboardCheck size={18} />
                </span>
                <h2 className="text-base font-bold text-label">Klausur-Simulation</h2>
              </div>
              <Badge tone="neutral">A1</Badge>
            </div>
            <p className="mt-2.5 text-sm text-label-2">
              Trainiere unter echten Prüfungsbedingungen mit Timer, Tab-Sperre und deutscher Note (1,0–5,0).
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Badge tone="neutral">Zwischenklausur (W1–7)</Badge>
              <Badge tone="neutral">Abschlussklausur (W1–14)</Badge>
              <Badge tone="neutral">Custom</Badge>
            </div>
          </div>

          <Button variant="secondary" fullWidth onClick={() => navigate('/lernen/klausur')}>
            Zur Klausur-Simulation
            <ChevronRight size={16} />
          </Button>
        </Card>
      </div>

      {/* 7-Tage-Aktivität + Häufigste Fehler */}
      <div className="grid gap-4 sm:grid-cols-2">
        {/* 7-Tage-Aktivität Balkendiagramm */}
        <Card>
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-base font-bold text-label">7-Tage-Aktivität</h2>
            <span className="text-xs font-medium text-label-2 tabular-nums">{weeklyTotal} gesamt</span>
          </div>

          <div
            className="mt-4 grid h-36 grid-cols-7 items-end gap-2 pt-2"
            role="img"
            aria-label={`Aktivität der letzten 7 Tage: insgesamt ${weeklyTotal} Einträge`}
          >
            {weekly.map((bar) => {
              const heightPct = bar.count > 0 ? Math.max(12, Math.round((bar.count / maxBar) * 100)) : 4
              return (
                <div key={bar.dateKey} className="flex h-full flex-col items-center justify-end gap-1.5">
                  <span className="text-[11px] font-medium text-label-2 tabular-nums">
                    {bar.count > 0 ? bar.count : '0'}
                  </span>
                  <div className="flex w-full flex-1 items-end justify-center">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full max-w-8 rounded-t-lg transition-all duration-300 ${
                        bar.isToday
                          ? 'bg-accent'
                          : bar.count > 0
                            ? 'bg-accent/45'
                            : 'bg-surface-2'
                      }`}
                    />
                  </div>
                  <span
                    className={`text-xs ${
                      bar.isToday ? 'font-bold text-accent' : 'font-medium text-label-2'
                    }`}
                  >
                    {bar.weekdayShort}
                  </span>
                </div>
              )
            })}
          </div>
        </Card>

        {/* Häufigste Fehler */}
        <Card>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle size={17} className="text-warning" />
              <h2 className="text-base font-bold text-label">Häufigste Fehler</h2>
            </div>
            {mistakes.length > 0 && (
              <span className="text-xs text-label-2 tabular-nums">Top {mistakes.length}</span>
            )}
          </div>

          {mistakes.length === 0 ? (
            <p className="mt-4 text-sm text-label-2">
              Noch keine Fehler erfasst – sobald du Vokabeln oder Beugungen übst, erscheinen hier deine wichtigsten
              Knackpunkte zum gezielten Nachschärfen.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-separator">
              {mistakes.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => navigate(item.route)}
                    className="flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left transition hover:opacity-80"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-label">{item.label}</span>
                      <span className="block truncate text-xs text-label-2">{item.detail}</span>
                    </span>
                    <Badge tone="danger">{item.wrongCount}× falsch</Badge>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
