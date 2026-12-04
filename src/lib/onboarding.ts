import { CURRICULUM_MODULES, MASTERY_RULES } from '../data/curriculumModules'
import type { CurriculumState, ModuleProgress } from '../types'

/** localStorage-Schlüssel für den abgeschlossenen Einrichtungs-Status */
export const ONBOARDING_STORAGE_KEY = 'hangul-studio-v2:onboarded'

export type OnboardingStepId =
  | 'welcome'
  | 'account'
  | 'level'
  | 'ai'
  | 'setup'
  | 'practice'
  | 'ready'

export const ONBOARDING_STEPS: readonly OnboardingStepId[] = [
  'welcome',
  'account',
  'level',
  'ai',
  'setup',
  'practice',
  'ready',
] as const

export interface StepFlowOptions {
  /** Nutzer hat „Nur auf diesem Gerät“ gewählt */
  localOnly: boolean
  /** Nach Konto-Anmeldung wurden bestehende Cloud-Daten gefunden und Abkürzen gewählt */
  cloudDataFound: boolean
}

export type SelfAssessedLevel = 'beginner' | 'reads_hangul' | 'basics'

export interface PlacementQuestion {
  id: string
  prompt: string
  hangul: string
  options: readonly string[]
  correctIndex: number
}

/** 6 kurze Fragen zur Hangul-Lesefähigkeit (Grundsilben, 받침, Doppelkonsonant, Vokal, Liaison) */
export const PLACEMENT_QUESTIONS: readonly PlacementQuestion[] = [
  {
    id: 'q1',
    prompt: 'Wie spricht man diese Grundsilbe aus?',
    hangul: '가',
    options: ['ga', 'na', 'da', 'ma'],
    correctIndex: 0,
  },
  {
    id: 'q2',
    prompt: 'Wie liest man dieses Wort?',
    hangul: '나무',
    options: ['muna', 'namu', 'daru', 'banu'],
    correctIndex: 1,
  },
  {
    id: 'q3',
    prompt: 'Wie liest man dieses Wort mit Endkonsonant (받침)?',
    hangul: '한국',
    options: ['hangu', 'hakgyo', 'hanguk', 'hangeul'],
    correctIndex: 2,
  },
  {
    id: 'q4',
    prompt: 'Welcher Laut passt zu diesem Doppelkonsonanten?',
    hangul: '빵',
    options: ['bang', 'mang', 'pang', 'ppang'],
    correctIndex: 3,
  },
  {
    id: 'q5',
    prompt: 'Wie liest man diesen zusammengesetzten Vokal?',
    hangul: '과일',
    options: ['gwail', 'geoil', 'gwoil', 'guil'],
    correctIndex: 0,
  },
  {
    id: 'q6',
    prompt: 'Wie wird dieses Wort mit Liaison (Verbindung) ausgesprochen?',
    hangul: '독일',
    options: ['독릴', '도길', '도일', '동일'],
    correctIndex: 1,
  },
] as const

const VALID_MODULE_IDS = new Set(CURRICULUM_MODULES.map((m) => m.id))

/** Prüft, ob das Onboarding angezeigt werden soll (Schlüssel noch nicht auf '1'). */
export function shouldShowOnboarding(storage?: Pick<Storage, 'getItem'> | null): boolean {
  const target = storage === undefined ? (typeof localStorage !== 'undefined' ? localStorage : null) : storage
  if (!target) return false
  try {
    return target.getItem(ONBOARDING_STORAGE_KEY) !== '1'
  } catch {
    return false
  }
}

/** Markiert das Onboarding dauerhaft als abgeschlossen. */
export function markOnboarded(storage?: Pick<Storage, 'setItem'> | null): void {
  const target = storage === undefined ? (typeof localStorage !== 'undefined' ? localStorage : null) : storage
  if (!target) return
  try {
    target.setItem(ONBOARDING_STORAGE_KEY, '1')
  } catch {
    /* Speicher blockiert oder voll */
  }
}

/**
 * Liefert die sichtbaren Schritte je nach Konto- und Cloud-Status:
 * - Bei gefundenen Cloud-Daten („Einrichtung abkürzen“) werden die mittleren Schritte übersprungen → direkt zu Schritt 7 ('ready').
 * - Bei „Nur auf diesem Gerät“ bleiben alle 7 Schritte sichtbar (Konto-Sync-Optionen in Schritt 4 werden ausgeblendet).
 */
export function getVisibleSteps(opts: StepFlowOptions): OnboardingStepId[] {
  if (opts.cloudDataFound) {
    return ['welcome', 'account', 'ready']
  }
  return [...ONBOARDING_STEPS]
}

/** Liefert die Schritte, die im aktuellen Modus übersprungen werden. */
export function getSkippedSteps(opts: StepFlowOptions): OnboardingStepId[] {
  const visible = new Set(getVisibleSteps(opts))
  return ONBOARDING_STEPS.filter((step) => !visible.has(step))
}

/** Nächster sichtbarer Schritt oder null am Ende. */
export function getNextStep(current: OnboardingStepId, opts: StepFlowOptions): OnboardingStepId | null {
  const visible = getVisibleSteps(opts)
  const idx = visible.indexOf(current)
  if (idx < 0) return visible[visible.length - 1] ?? null
  return visible[idx + 1] ?? null
}

/** Vorheriger sichtbarer Schritt oder null am Anfang. */
export function getPrevStep(current: OnboardingStepId, opts: StepFlowOptions): OnboardingStepId | null {
  const visible = getVisibleSteps(opts)
  const idx = visible.indexOf(current)
  if (idx <= 0) return null
  return visible[idx - 1] ?? null
}

/** Zielschritt für „Einrichtung abkürzen“ bei gefundenen Cloud-Daten (Schritt 7). */
export function getCloudShortcutStep(): OnboardingStepId {
  return 'ready'
}

export interface PlacementEvaluation {
  correct: number
  total: number
  ratio: number
  goldModuleIds: string[]
}

/**
 * Wertet den kurzen Hangul-Einstufungs-Check aus und liefert die Modul-IDs,
 * die als `gold` markiert werden (nur gültige IDs aus `src/data/curriculumModules.ts`).
 */
export function evaluatePlacementDetails(answers: readonly (number | null)[]): PlacementEvaluation {
  const total = PLACEMENT_QUESTIONS.length
  let correct = 0
  for (let i = 0; i < total; i++) {
    if (answers[i] === PLACEMENT_QUESTIONS[i].correctIndex) {
      correct++
    }
  }
  const ratio = total > 0 ? correct / total : 0
  const goldModuleIds: string[] = []
  if (ratio >= MASTERY_RULES.goldQuickTestThreshold && VALID_MODULE_IDS.has('m0')) {
    goldModuleIds.push('m0')
  }
  return { correct, total, ratio, goldModuleIds }
}

/** Reine Funktion: gibt ausschließlich Modul-IDs zurück, die als `gold` markiert werden. */
export function evaluatePlacement(answers: readonly (number | null)[]): string[] {
  return evaluatePlacementDetails(answers).goldModuleIds
}

/** Markiert die angegebenen Modul-IDs im CurriculumState als `gold` (ohne andere Module zu löschen). */
export function applyGoldModules(
  prev: CurriculumState,
  moduleIds: readonly string[],
  now = Date.now(),
): CurriculumState {
  const valid = moduleIds.filter((id) => VALID_MODULE_IDS.has(id))
  if (!valid.length) return prev

  const nextModules: Record<string, ModuleProgress> = { ...prev.modules }
  for (const id of valid) {
    const existing = nextModules[id]
    nextModules[id] = {
      status: 'gold',
      updatedAt: now,
      results: existing?.results ?? [],
    }
  }
  return {
    ...prev,
    modules: nextModules,
  }
}
