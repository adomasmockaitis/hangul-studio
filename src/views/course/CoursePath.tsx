import { useState } from 'react'
import { Award, Check, ChevronRight, Swords } from 'lucide-react'
import { Badge, Card, ProgressRing, type StatusTone } from '../../components/ui'
import { CURRICULUM_MODULES, type CurriculumModule } from '../../data/curriculumModules'
import {
  getModuleStatus,
  getNextRecommendedModule,
  statusLabel,
  statusToProgress,
  summarizeMastery,
} from '../../lib/curriculum'
import { useApp } from '../../store'
import type { ModuleStatus } from '../../types'
import { ModuleDetail } from './ModuleDetail'
import { QuickTest } from './QuickTest'

function ringTone(status: ModuleStatus): StatusTone {
  if (status === 'gold') return 'success'
  if (status === 'silver') return 'accent'
  if (status === 'bronze') return 'warning'
  return 'neutral'
}

/**
 * 14-Wochen-A1-Kurs-Pfad (Module 0–9) als ruhiger vertikaler Pfad mit Mastery-Ringen.
 * Jedes Modul ist jederzeit frei betretbar (ohne Sperren).
 */
export function CoursePath() {
  const { curriculum } = useApp()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [quickTestActive, setQuickTestActive] = useState(false)

  const selectedModule: CurriculumModule | null =
    selectedId !== null ? CURRICULUM_MODULES.find((m) => m.id === selectedId) ?? null : null

  if (selectedModule && quickTestActive) {
    return (
      <QuickTest
        module={selectedModule}
        onClose={() => setQuickTestActive(false)}
      />
    )
  }

  if (selectedModule) {
    return (
      <ModuleDetail
        module={selectedModule}
        onBack={() => setSelectedId(null)}
        onStartQuickTest={() => setQuickTestActive(true)}
      />
    )
  }

  const mastery = summarizeMastery(curriculum)
  const nextMod = getNextRecommendedModule(curriculum)
  const overallPct = Math.round(mastery.progressRatio * 100)

  return (
    <div className="space-y-4">
      {/* Übersichtskarte */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <ProgressRing
              value={overallPct}
              max={100}
              size={64}
              strokeWidth={6}
              tone={mastery.gold === mastery.total ? 'success' : 'accent'}
              label="Kurs-Gesamtfortschritt"
            >
              <span className="text-xs font-bold text-label">{overallPct}%</span>
            </ProgressRing>
            <div>
              <h2 className="text-base font-bold text-label">A1-Kurs-Pfad · 14 Wochen</h2>
              <p className="mt-0.5 text-sm text-label-2 tabular-nums">
                {mastery.gold} von {mastery.total} Modulen auf Gold · Alle Module frei wählbar
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="success">
              <Award size={12} /> {mastery.gold} Gold
            </Badge>
            <Badge tone="accent">{mastery.silver} Silber</Badge>
            <Badge tone="warning">{mastery.bronze} Bronze</Badge>
          </div>
        </div>
      </Card>

      {/* Ruhiger vertikaler Modul-Pfad (Module 0–9) */}
      <div className="relative pl-1">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-10 left-[31px] top-10 w-0.5 bg-separator"
        />

        <ol className="relative space-y-3">
          {CURRICULUM_MODULES.map((mod) => {
            const status = getModuleStatus(curriculum, mod.id)
            const pct = statusToProgress(status)
            const tone = ringTone(status)
            const isRecommended = nextMod?.id === mod.id && status !== 'gold'
            const bossRecord = mod.bossDuel ? curriculum.bosses[mod.bossDuel.id] : undefined

            return (
              <li key={mod.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(mod.id)}
                  className={`group flex min-h-14 w-full items-center gap-3.5 rounded-2xl border bg-surface p-3.5 text-left transition hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent ${
                    isRecommended ? 'border-accent/50' : 'border-separator'
                  }`}
                >
                  <div className="relative z-10 shrink-0 rounded-full bg-surface">
                    <ProgressRing
                      value={pct}
                      max={100}
                      size={54}
                      strokeWidth={5}
                      tone={tone}
                      label={`${mod.title}: ${statusLabel(status)}`}
                    >
                      {status === 'gold' ? (
                        <Check size={18} strokeWidth={2.5} className="text-success" />
                      ) : (
                        <span className="text-sm font-bold text-label">{mod.number}</span>
                      )}
                    </ProgressRing>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-medium text-label-2">{mod.weekRange.label}</span>
                      <Badge tone={tone}>{statusLabel(status)}</Badge>
                      {isRecommended && <Badge tone="accent">Empfohlen</Badge>}
                      {mod.bossDuel && (
                        <Badge tone="warning">
                          <Swords size={11} />
                          Boss-Duell
                          {bossRecord ? ` (${bossRecord.best}/${bossRecord.total})` : ''}
                        </Badge>
                      )}
                    </div>
                    <h3 className="mt-1 truncate text-base font-semibold text-label">{mod.title}</h3>
                    <p className="mt-0.5 line-clamp-1 text-xs text-label-2">{mod.subtitle}</p>
                  </div>

                  <ChevronRight
                    size={18}
                    className="shrink-0 text-label-3 transition-transform group-hover:translate-x-0.5"
                  />
                </button>
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}
