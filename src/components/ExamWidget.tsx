import { useEffect, useState } from 'react'
import { ArrowRight, Check, ClipboardCheck, Clock, Play, X } from 'lucide-react'
import { formatExamTimer, loadActiveExam, loadExamHistory, subscribeExamStorage } from '../lib/exam/storage'
import type { ActiveExamState, ExamAttempt } from '../lib/exam/types'
import { navigate } from '../lib/route'
import { buildFlatTasks, isTaskAnswered } from '../views/Exam'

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
    const tasks = buildFlatTasks(active.exam)
    const done = tasks.filter((t) => isTaskAnswered(active, t)).length
    return (
      <section aria-labelledby="exam-widget-title" className="card fade-up mb-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange text-white" aria-hidden>
              <Clock size={20} />
            </span>
            <div>
              <p className="label">Klausur-Simulation</p>
              <h2 id="exam-widget-title" className="text-lg font-bold tabular-nums">
                Klausur läuft – noch {formatExamTimer(rem)}
              </h2>
              <p className="text-xs text-label-2">
                {done} von {tasks.length} Aufgaben bearbeitet
              </p>
            </div>
          </div>
          <button type="button" className="btn-primary" onClick={() => navigate('/klausur')}>
            Fortsetzen <ArrowRight size={16} />
          </button>
        </div>
      </section>
    )
  }

  if (history.length === 0) {
    return (
      <section aria-labelledby="exam-widget-title" className="card fade-up mb-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue text-white" aria-hidden>
              <ClipboardCheck size={20} />
            </span>
            <div className="max-w-md">
              <p className="label">Klausur-Simulation</p>
              <h2 id="exam-widget-title" className="text-lg font-bold">Bereit für den Probelauf?</h2>
              <p className="mt-0.5 text-xs text-label-2">
                Teste dich unter echten Bedingungen: 4 Teile, 90 Minuten, A1-Niveau aus deinem aktiven Wortschatz.
              </p>
            </div>
          </div>
          <button type="button" className="btn-primary" onClick={() => navigate('/klausur')}>
            <Play size={16} fill="currentColor" /> Klausur schreiben
          </button>
        </div>
      </section>
    )
  }

  const latest = history[0]
  const lr = latest.result
  const latestDate = new Date(latest.finishedAt).toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
  // Letzte 5 Versuche (älteste links → neueste rechts für nachvollziehbaren Trend)
  const lastFive = [...history.slice(0, 5)].reverse()

  return (
    <section aria-labelledby="exam-widget-title" className="card fade-up mb-5 space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue text-white" aria-hidden>
            <ClipboardCheck size={20} />
          </span>
          <div>
            <p id="exam-widget-title" className="label">Klausur-Simulation</p>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-2.5">
              <span className="text-3xl font-black tracking-tight tabular-nums">
                {lr.aiGraded ? lr.note : '–'}
              </span>
              {lr.aiGraded ? (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    lr.passed ? 'bg-green/15 text-green' : 'bg-red/15 text-red'
                  }`}
                >
                  {lr.passed ? <Check size={12} /> : <X size={12} />}
                  {lr.passed ? 'bestanden' : 'nicht bestanden'}
                </span>
              ) : (
                <span className="rounded-full bg-orange/15 px-2.5 py-0.5 text-xs font-semibold text-orange">
                  Teil 1/4 offen
                </span>
              )}
              <span className="text-xs text-label-2">vom {latestDate}</span>
            </div>
          </div>
        </div>
        <button type="button" className="btn-primary" onClick={() => navigate('/klausur')}>
          <Play size={16} fill="currentColor" /> Klausur schreiben
        </button>
      </div>

      {lastFive.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-separator pt-3">
          <span className="text-xs text-label-2">Letzte {lastFive.length === 1 ? 'Note' : `${lastFive.length} Noten`}</span>
          <div className="flex items-center gap-1.5">
            {lastFive.map((att) => {
              const r = att.result
              const d = new Date(att.finishedAt).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })
              const cls = !r.aiGraded
                ? 'bg-orange/15 text-orange'
                : r.passed
                  ? 'bg-green/15 text-green'
                  : 'bg-red/15 text-red'
              return (
                <button
                  key={att.id}
                  type="button"
                  onClick={() => navigate('/klausur')}
                  title={`${d}: ${r.aiGraded ? `Note ${r.note}` : 'Teil 1/4 offen'} (${r.totalPoints}/${r.maxPoints} Pkt.)`}
                  className={`rounded-lg px-2 py-1 text-xs font-bold tabular-nums transition hover:opacity-80 ${cls}`}
                >
                  {r.aiGraded ? r.note : '…'}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}
