import { useEffect, useState } from 'react'
import { ArrowRight, Check, ClipboardCheck, Clock, Play, X } from 'lucide-react'
import { Badge, Button, Card } from '../../components/ui'
import { isAnswered } from '../../lib/exam/grade'
import {
  formatExamTimer,
  loadActiveExam,
  loadExamHistory,
  subscribeExamStorage,
} from '../../lib/exam/storage'
import type { ActiveExamState, ExamAttempt } from '../../lib/exam/types'
import { navigate } from '../../lib/route'

const EXAM_ROUTE = '/lernen/klausur'

export function ExamWidget() {
  const [active, setActive] = useState<ActiveExamState | null>(() => loadActiveExam())
  const [history, setHistory] = useState<ExamAttempt[]>(() => loadExamHistory())
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const sync = () => {
      setActive(loadActiveExam())
      setHistory(loadExamHistory())
    }
    return subscribeExamStorage(sync)
  }, [])

  useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [active])

  if (active) {
    const rem = Math.max(0, active.startedAt + active.durationMs - now)
    const done = active.paper.tasks.filter((t) => isAnswered(t, active.answers[t.id])).length
    return (
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-warning/15 text-warning"
              aria-hidden
            >
              <Clock size={20} />
            </span>
            <div>
              <p className="text-xs font-medium text-label-2">Klausur-Simulation</p>
              <h2 className="tabular-nums text-base font-bold text-label">
                Läuft noch {formatExamTimer(rem)}
              </h2>
              <p className="tabular-nums text-xs text-label-2">
                {done} von {active.paper.tasks.length} Aufgaben bearbeitet
              </p>
            </div>
          </div>
          <Button variant="primary" size="sm" onClick={() => navigate(EXAM_ROUTE)}>
            Fortsetzen <ArrowRight size={15} aria-hidden />
          </Button>
        </div>
      </Card>
    )
  }

  if (history.length === 0) {
    return (
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"
              aria-hidden
            >
              <ClipboardCheck size={20} />
            </span>
            <div className="max-w-md">
              <p className="text-xs font-medium text-label-2">Klausur-Simulation</p>
              <h2 className="text-base font-bold text-label">Bereit für den Probelauf?</h2>
              <p className="mt-0.5 text-xs text-label-2">
                Zwischenklausur (Woche 1–7), Abschlussklausur (Woche 1–14) oder eigene Auswahl mit Timer.
              </p>
            </div>
          </div>
          <Button variant="primary" size="sm" onClick={() => navigate(EXAM_ROUTE)}>
            <Play size={14} fill="currentColor" aria-hidden /> Klausur
          </Button>
        </div>
      </Card>
    )
  }

  const latest = history[0]
  const lr = latest.result
  const latestDate = new Date(latest.finishedAt).toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
  const lastFive = [...history.slice(0, 5)].reverse()

  return (
    <Card className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <span
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"
            aria-hidden
          >
            <ClipboardCheck size={20} />
          </span>
          <div>
            <p className="text-xs font-medium text-label-2">
              Klausur-Simulation · {latest.title}
            </p>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
              <span className="tabular-nums text-2xl font-black tracking-tight text-label">
                {lr.note}
              </span>
              {!lr.complete ? (
                <Badge tone="warning">{lr.pending} offen</Badge>
              ) : lr.passed ? (
                <Badge tone="success">
                  <Check size={12} aria-hidden /> bestanden
                </Badge>
              ) : (
                <Badge tone="danger">
                  <X size={12} aria-hidden /> nicht bestanden
                </Badge>
              )}
              <span className="text-xs text-label-2">vom {latestDate}</span>
            </div>
          </div>
        </div>

        <Button variant="secondary" size="sm" onClick={() => navigate(EXAM_ROUTE)}>
          Zur Klausur <ArrowRight size={15} aria-hidden />
        </Button>
      </div>

      {lastFive.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-separator pt-3">
          <span className="text-xs text-label-2">Letzte {lastFive.length} Noten</span>
          <div className="flex items-center gap-1.5">
            {lastFive.map((att) => {
              const r = att.result
              const d = new Date(att.finishedAt).toLocaleDateString('de-DE', {
                day: '2-digit',
                month: '2-digit',
              })
              const cls = !r.complete
                ? 'bg-warning/15 text-warning'
                : r.passed
                  ? 'bg-success/15 text-success'
                  : 'bg-danger/15 text-danger'
              return (
                <button
                  key={att.id}
                  type="button"
                  onClick={() => navigate(EXAM_ROUTE)}
                  title={`${d} (${att.title}): Note ${r.note} (${r.totalPoints}/${r.maxPoints} Pkt.)`}
                  className={`tabular-nums rounded-lg px-2 py-1 text-xs font-bold transition hover:opacity-80 ${cls}`}
                >
                  {r.note}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </Card>
  )
}
