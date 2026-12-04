import { describe, expect, it } from 'vitest'
import { joinFromAccount, splitForAccount } from './accountLayout'
import { V3_KEYS, type SyncPayload } from './merge'
import type { WordItem } from '../types'

const sampleWord = (korean: string, updatedAt: number): WordItem => ({
  id: `w-${korean}`,
  korean,
  german: 'Bedeutung',
  wordType: 'noun',
  tags: ['A1'],
  createdAt: 1_000,
  updatedAt,
  stats: { correctCount: 2, wrongCount: 1, lastReviewed: 2_000, streak: 1, easeFactor: 2.5 },
})

const fullV3Payload = (): SyncPayload => ({
  app: 'hangul-studio',
  kind: 'sync',
  version: 3,
  updatedAt: 50_000,
  words: [sampleWord('학교', 5_000), sampleWord('도서관', 6_000)],
  deleted: { 사과: 4_000 },
  activity: { '2026-12-01': 12 },
  settings: {
    theme: 'dark',
    handedness: 'left',
    keyboardLayout: 'de',
    geminiApiKey: 'FAKE-KEY-123',
    syncApiKeyInAccount: true,
    systemVoiceKo: 'Yuna',
  },
  settingsUpdatedAt: 4_500,
  folders: [{ id: 'f1', name: 'Woche 1', parentId: null, createdAt: 1_000, updatedAt: 2_000 }],
  deletedFolders: { f_old: 3_000 },
  reviewLog: [{ w: 'w-학교', d: 'deko', t: 5_000, g: 3, r: 0.9 }],
  conjLog: [{ w: 'w-학교', f: 'presentPolite', t: 5_100, ok: true }],
  curriculum: {
    modules: {
      m1: {
        status: 'gold',
        updatedAt: 10_000,
        results: [{ at: 10_000, score: 5, total: 5, activeOutput: true, kind: 'checkpoint' }],
      },
    },
    bosses: { b1: { best: 12, total: 15, at: 11_000 } },
  },
  hangul: {
    items: { 'jamo:ㄱ': { right: 5, wrong: 1, last: 9_000, level: 3, updatedAt: 9_000 } },
  },
  stories: {
    completed: { s1: { at: 8_000, quizScore: 3, quizTotal: 3 } },
    aiStories: [{ id: 'ai-1', createdAt: 7_000, updatedAt: 7_500, title: 'Im Café', level: 1, data: { tokens: ['커피'] } }],
    deletedAiStories: { 'ai-old': 6_000 },
    unlocked: { 'rule:liaison': 7_000 },
  },
  speaking: {
    scenarios: { cafe: { count: 2, lastAt: 12_000 } },
    pronunciation: { '가다': { attempts: 3, last: 'clear', lastAt: 12_100 } },
  },
  sentenceHistory: {
    'hash-1': { seen: 13_000, correct: 13_000 },
  },
})

describe('accountLayout', () => {
  it('trennt v3-Blöcke und gerätespezifische Einstellungen sauber und setzt sie verlustfrei wieder zusammen', () => {
    const original = fullV3Payload()
    const { core, ext } = splitForAccount(original)

    for (const k of V3_KEYS) {
      expect(k in core).toBe(false)
    }
    expect(core.settings.geminiApiKey).toBeUndefined()
    expect(core.settings.syncApiKeyInAccount).toBeUndefined()
    expect(core.settings.systemVoiceKo).toBeUndefined()
    expect(core.settings.theme).toBe('dark')
    expect(ext).not.toBeNull()

    const wireCore = JSON.parse(JSON.stringify(core)) as SyncPayload
    const wireExt = JSON.parse(JSON.stringify(ext)) as unknown
    const joined = joinFromAccount(wireCore, wireExt)

    expect(joined).not.toBeNull()
    expect(joined?.version).toBe(3)
    expect(joined?.words).toEqual(original.words)
    expect(joined?.folders).toEqual(original.folders)
    expect(joined?.deleted).toEqual(original.deleted)
    expect(joined?.deletedFolders).toEqual(original.deletedFolders)
    expect(joined?.activity).toEqual(original.activity)
    expect(joined?.reviewLog).toEqual(original.reviewLog)
    expect(joined?.conjLog).toEqual(original.conjLog)
    expect(joined?.settings.theme).toBe('dark')
    expect(joined?.settings.geminiApiKey).toBeUndefined()
    expect(joined?.curriculum).toEqual(original.curriculum)
    expect(joined?.hangul).toEqual(original.hangul)
    expect(joined?.stories).toEqual(original.stories)
    expect(joined?.speaking).toEqual(original.speaking)
    expect(joined?.sentenceHistory).toEqual(original.sentenceHistory)
  })

  it('lädt einen v1-artigen Kern (version 2, ohne ext) fehlerfrei', () => {
    const v1Core: SyncPayload = {
      app: 'hangul-studio',
      kind: 'sync',
      version: 2,
      updatedAt: 20_000,
      words: [sampleWord('물', 2_000)],
      deleted: {},
      activity: { '2026-12-01': 3 },
      settings: { theme: 'light', geminiApiKey: 'FAKE-KEY-123' },
      settingsUpdatedAt: 2_000,
    }

    const { core, ext } = splitForAccount(v1Core)
    expect(ext).toBeNull()
    expect(core.settings.geminiApiKey).toBeUndefined()

    const loaded = joinFromAccount(v1Core, null)
    expect(loaded).not.toBeNull()
    expect(loaded?.version).toBe(2)
    expect(loaded?.words.map((w) => w.korean)).toEqual(['물'])
    expect(loaded?.settings.geminiApiKey).toBeUndefined()
    expect(loaded?.curriculum).toBeUndefined()
  })

  it('unterstützt einen reinen ext-Stand ohne core und liefert bei null/null null zurück', () => {
    expect(joinFromAccount(null, null)).toBeNull()
    expect(joinFromAccount(null, {})).toBeNull()

    const extOnly = joinFromAccount(null, {
      curriculum: {
        modules: { m0: { status: 'gold', updatedAt: 100, results: [] } },
        bosses: {},
      },
      sentenceHistory: { 's-1': { seen: 500, correct: 500 } },
    })

    expect(extOnly).not.toBeNull()
    expect(extOnly?.version).toBe(3)
    expect(extOnly?.words).toEqual([])
    expect(extOnly?.curriculum?.modules.m0.status).toBe('gold')
    expect(extOnly?.sentenceHistory?.['s-1']).toEqual({ seen: 500, correct: 500 })
  })
})
