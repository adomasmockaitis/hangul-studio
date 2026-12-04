import { describe, expect, it } from 'vitest'
import { createBackup, parseBackup, sanitizeWord, type BackupState } from './backup'

describe('backup', () => {
  it('importiert ein realistisches v1-Backup, verwirft ungültige Wörter, entfernt API-Keys und behält 도사관 unverändert', () => {
    const v1Backup = {
      app: 'hangul-studio',
      version: 1,
      exportedAt: '2026-11-15T10:30:00.000Z',
      words: [
        {
          id: 'w1',
          korean: '학교',
          german: 'Schule',
          wordType: 'noun',
          tags: ['#Woche1'],
          createdAt: 1_700_000_000_000,
          stats: { correctCount: 3, wrongCount: 1, lastReviewed: 1_700_000_100_000, streak: 2, easeFactor: 2.5 },
        },
        {
          // ungültig: korean fehlt/leer
          id: 'w-invalid',
          korean: '   ',
          german: 'ungültig',
          wordType: 'noun',
        },
        {
          id: 'w2',
          korean: '도사관',
          german: 'Bibliothek',
          wordType: 'noun',
          tags: [],
          createdAt: 1_700_000_050_000,
          folderId: 'f1',
          stats: { correctCount: 1, wrongCount: 0, lastReviewed: null, streak: 1, easeFactor: 2.5 },
        },
      ],
      folders: [{ id: 'f1', name: 'Alltag', parentId: null, createdAt: 1_700_000_000_000, updatedAt: 1_700_000_000_000 }],
      settings: {
        theme: 'dark',
        geminiApiKey: 'FAKE-KEY-123',
        googleClientId: 'FAKE-CLIENT-ID.apps.googleusercontent.com',
        syncApiKey: true,
        systemVoiceKo: 'Yuna',
      },
      activity: { '2026-11-14': 5, '2026-11-15': 8 },
    }

    const parsed = parseBackup(JSON.stringify(v1Backup))
    expect(parsed.words).toHaveLength(2)
    expect(parsed.words.map((w) => w.korean)).toEqual(['학교', '도사관'])
    expect(parsed.folders?.map((f) => f.name)).toEqual(['Alltag'])
    expect(parsed.activity).toEqual({ '2026-11-14': 5, '2026-11-15': 8 })
    expect(parsed.settings.theme).toBe('dark')
    expect(parsed.settings.geminiApiKey).toBeUndefined()
    expect((parsed.settings as Record<string, unknown>).googleClientId).toBeUndefined()
    expect((parsed.settings as Record<string, unknown>).syncApiKey).toBeUndefined()
    expect(parsed.settings.systemVoiceKo).toBeUndefined()
  })

  it('akzeptiert auch ein v1-Sync-Payload-JSON', () => {
    const v1Sync = {
      app: 'hangul-studio',
      kind: 'sync',
      version: 2,
      updatedAt: 1_700_000_200_000,
      words: [
        {
          id: 'w1',
          korean: '도사관',
          german: 'Bibliothek',
          wordType: 'noun',
          tags: [],
          createdAt: 1_700_000_000_000,
          stats: { correctCount: 0, wrongCount: 0, lastReviewed: null, streak: 0, easeFactor: 2.5 },
        },
      ],
      deleted: { 옛말: 1_700_000_100_000 },
      activity: { '2026-11-15': 2 },
      settings: { theme: 'light', geminiApiKey: 'FAKE-KEY-123' },
      settingsUpdatedAt: 1_700_000_150_000,
    }

    const parsed = parseBackup(v1Sync)
    expect(parsed.updatedAt).toBe(1_700_000_200_000)
    expect(parsed.settingsUpdatedAt).toBe(1_700_000_150_000)
    expect(parsed.deleted).toEqual({ 옛말: 1_700_000_100_000 })
    expect(parsed.words[0]?.korean).toBe('도사관')
    expect(parsed.settings.geminiApiKey).toBeUndefined()
  })

  it('führt einen verlustfreien v3-Roundtrip (createBackup -> parseBackup) für alle 5 v3-Blöcke ohne API-Key durch', () => {
    const state: BackupState = {
      words: [
        sanitizeWord({
          id: 'w-1',
          korean: '도사관',
          german: 'Bibliothek',
          wordType: 'noun',
          createdAt: 1_000,
          stats: { correctCount: 4, wrongCount: 1, lastReviewed: 2_000, streak: 2, easeFactor: 2.6 },
        })!,
      ],
      settings: {
        theme: 'system',
        keyboardLayout: 'de',
        penOnlyMode: true,
        geminiApiKey: 'FAKE-KEY-123',
        syncApiKeyInAccount: true,
        settingsUpdatedAt: 9_000,
      },
      activity: { '2026-12-04': 10 },
      folders: [{ id: 'f1', name: 'Basis', parentId: null, paused: true, createdAt: 500, updatedAt: 600 }],
      deleted: { 삭제: 700 },
      deletedFolders: { f_old: 800 },
      reviewLog: [{ w: 'w-1', d: 'deko', t: 2_000, g: 3, r: 0.85 }],
      conjLog: [{ w: 'w-1', f: 'presentPolite', t: 2_100, ok: true }],
      curriculum: {
        modules: {
          m2: {
            status: 'silver',
            updatedAt: 3_000,
            results: [{ at: 3_000, score: 4, total: 5, activeOutput: true, kind: 'quicktest' }],
          },
        },
        bosses: { b1: { best: 10, total: 12, at: 3_500 } },
      },
      hangul: {
        items: { 'block:KVK': { right: 8, wrong: 2, last: 4_000, level: 2, updatedAt: 4_000 } },
      },
      stories: {
        completed: { 'story-1': { at: 5_000, quizScore: 2, quizTotal: 3 } },
        aiStories: [{ id: 'ai-1', createdAt: 5_100, updatedAt: 5_200, title: 'Morgen', level: 2, data: { s: 1 } }],
        deletedAiStories: { 'ai-0': 4_900 },
        unlocked: { 'pattern:에': 5_000 },
      },
      speaking: {
        scenarios: { markt: { count: 1, lastAt: 6_000 } },
        pronunciation: { '좋다': { attempts: 2, last: 'almost', lastAt: 6_100 } },
      },
      sentenceHistory: {
        'sent-hash': { seen: 7_000, correct: 7_000 },
      },
    }

    const exported = createBackup(state, '2026-12-04T02:00:00.000Z')
    expect(exported.version).toBe(3)
    expect(exported.settings.geminiApiKey).toBeUndefined()
    expect(exported.settings.syncApiKeyInAccount).toBeUndefined()

    const parsed = parseBackup(JSON.stringify(exported))
    expect(parsed.words).toEqual(state.words)
    expect(parsed.words[0]?.korean).toBe('도사관')
    expect(parsed.folders).toEqual(state.folders)
    expect(parsed.deleted).toEqual(state.deleted)
    expect(parsed.deletedFolders).toEqual(state.deletedFolders)
    expect(parsed.reviewLog).toEqual(state.reviewLog)
    expect(parsed.conjLog).toEqual(state.conjLog)
    expect(parsed.curriculum).toEqual(state.curriculum)
    expect(parsed.hangul).toEqual(state.hangul)
    expect(parsed.stories).toEqual(state.stories)
    expect(parsed.speaking).toEqual(state.speaking)
    expect(parsed.sentenceHistory).toEqual(state.sentenceHistory)
    expect(parsed.settings.geminiApiKey).toBeUndefined()
    expect(parsed.settings.keyboardLayout).toBe('de')
    expect(parsed.settings.penOnlyMode).toBe(true)
  })

  it('wirft bei ungültigen Sicherungen eine deutsche Fehlermeldung', () => {
    expect(() => parseBackup('{kein json')).toThrow('Die Sicherungsdatei enthält kein gültiges JSON.')
    expect(() => parseBackup({ app: 'other', words: [] })).toThrow('Das ist keine gültige Hangul-Studio-Sicherung.')
    expect(() => parseBackup({ app: 'hangul-studio', version: 99, words: [] })).toThrow(
      'Diese Sicherung stammt aus einer nicht unterstützten App-Version.',
    )
  })
})
