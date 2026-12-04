import { describe, expect, it } from 'vitest'
import { CURRICULUM_MODULES } from '../data/curriculumModules'
import {
  ONBOARDING_STEPS,
  ONBOARDING_STORAGE_KEY,
  PLACEMENT_QUESTIONS,
  applyGoldModules,
  evaluatePlacement,
  evaluatePlacementDetails,
  getCloudShortcutStep,
  getNextStep,
  getPrevStep,
  getSkippedSteps,
  getVisibleSteps,
  markOnboarded,
  shouldShowOnboarding,
} from './onboarding'

function makeMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial))
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v)
    },
  }
}

describe('onboarding storage helpers', () => {
  it('uses the v2 onboarded storage key', () => {
    expect(ONBOARDING_STORAGE_KEY).toBe('hangul-studio-v2:onboarded')
  })

  it('shows onboarding when key is missing and hides after markOnboarded', () => {
    const storage = makeMemoryStorage()
    expect(shouldShowOnboarding(storage)).toBe(true)
    markOnboarded(storage)
    expect(storage.getItem(ONBOARDING_STORAGE_KEY)).toBe('1')
    expect(shouldShowOnboarding(storage)).toBe(false)
  })

  it('returns false defensively if storage is null or throws', () => {
    expect(shouldShowOnboarding(null)).toBe(false)
    const broken = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    expect(shouldShowOnboarding(broken)).toBe(false)
    expect(() => markOnboarded(broken)).not.toThrow()
  })
})

describe('onboarding step flow logic', () => {
  it('keeps all 7 steps visible for local-only setup without cloud data', () => {
    const opts = { localOnly: true, cloudDataFound: false }
    expect(getVisibleSteps(opts)).toEqual([...ONBOARDING_STEPS])
    expect(getSkippedSteps(opts)).toEqual([])
    expect(getNextStep('welcome', opts)).toBe('account')
    expect(getNextStep('account', opts)).toBe('level')
    expect(getNextStep('ready', opts)).toBeNull()
    expect(getPrevStep('welcome', opts)).toBeNull()
    expect(getPrevStep('ready', opts)).toBe('practice')
  })

  it('skips middle steps when cloud data is found and jumps to ready (step 7)', () => {
    const opts = { localOnly: false, cloudDataFound: true }
    expect(getCloudShortcutStep()).toBe('ready')
    expect(getVisibleSteps(opts)).toEqual(['welcome', 'account', 'ready'])
    expect(getSkippedSteps(opts)).toEqual(['level', 'ai', 'setup', 'practice'])
    expect(getNextStep('account', opts)).toBe('ready')
    expect(getPrevStep('ready', opts)).toBe('account')
  })
})

describe('placement evaluation', () => {
  const validIds = new Set(CURRICULUM_MODULES.map((m) => m.id))

  it('has 6 Hangul reading questions with valid option indices', () => {
    expect(PLACEMENT_QUESTIONS).toHaveLength(6)
    for (const q of PLACEMENT_QUESTIONS) {
      expect(q.options.length).toBeGreaterThanOrEqual(4)
      expect(q.correctIndex).toBeGreaterThanOrEqual(0)
      expect(q.correctIndex).toBeLessThan(q.options.length)
    }
  })

  it('marks m0 as gold when at least 5 of 6 answers are correct (>= 80%)', () => {
    const allCorrect = PLACEMENT_QUESTIONS.map((q) => q.correctIndex)
    expect(evaluatePlacement(allCorrect)).toEqual(['m0'])

    const fiveOfSix = allCorrect.map((ans, i) => (i === 5 ? (ans + 1) % 4 : ans))
    const details = evaluatePlacementDetails(fiveOfSix)
    expect(details.correct).toBe(5)
    expect(details.goldModuleIds).toEqual(['m0'])
    for (const id of details.goldModuleIds) {
      expect(validIds.has(id)).toBe(true)
    }
  })

  it('returns no gold modules when fewer than 5 answers are correct', () => {
    const fourOfSix = PLACEMENT_QUESTIONS.map((q, i) => (i < 4 ? q.correctIndex : null))
    expect(evaluatePlacement(fourOfSix)).toEqual([])
    expect(evaluatePlacement([])).toEqual([])
  })

  it('applies gold modules to CurriculumState and ignores unknown module IDs', () => {
    const next = applyGoldModules({ modules: {}, bosses: {} }, ['m0', 'does-not-exist'], 1234)
    expect(Object.keys(next.modules)).toEqual(['m0'])
    expect(next.modules.m0).toEqual({
      status: 'gold',
      updatedAt: 1234,
      results: [],
    })
  })
})
