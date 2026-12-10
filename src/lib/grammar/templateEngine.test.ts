import { describe, expect, it } from 'vitest'
import type { Folder, SentenceHistory, WordItem } from '../../types'
import { SENTENCE_COOLDOWN_MS } from '../../types'
import { buildLexicon, classifyUserWord, isPlaceCompatibleWithActivity, PLACE_ACTIVITY_COMPAT } from './lexicon'
import { IRREGULAR_LEXICON } from './morphology'
import { attachDetailed, type Particle } from './particles'
import { generateTasks, recordSentenceOutcome, stableTaskId } from './templateEngine'
import { ALL_TOPICS, TEMPLATES, type GrammarSetId } from './templates'

const KNOWN_PARTICLE_SET = new Set<string>([
  '이/가', '을/를', '은/는', '과/와', '이에요/예요', '이었어요/였어요',
  '(으)로', '으로/로', '이랑/랑', '아/야', '의', '에', '에서',
  '에게', '한테', '께', '도', '만', '하고', '보다', '부터', '까지', '∅',
])

function makeWord(partial: Partial<WordItem> & Pick<WordItem, 'korean' | 'german' | 'wordType'>): WordItem {
  return {
    id: partial.id ?? `w-${partial.korean}`,
    korean: partial.korean,
    german: partial.german,
    wordType: partial.wordType,
    tags: partial.tags ?? [],
    createdAt: 1,
    stats: { correctCount: 0, wrongCount: 0, lastReviewed: null, streak: 0, easeFactor: 2.5 },
    ...(partial.folderId ? { folderId: partial.folderId } : {}),
    ...(partial.seenAt ? { seenAt: partial.seenAt } : {}),
  }
}

describe('templates & templateEngine – Umfang, Korrektheit und Cooldown', () => {
  it('enthält mindestens 80 Schablonen und deckt alle 9 Grammatik-Themen sowie Sets A–G ab', () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(80)

    const coveredTopics = new Set(TEMPLATES.map((t) => t.topic))
    for (const topic of ALL_TOPICS) {
      expect(coveredTopics.has(topic)).toBe(true)
    }

    const coveredSets = new Set(TEMPLATES.map((t) => t.set))
    for (const s of ['A', 'B', 'C', 'D', 'E', 'F', 'G'] as GrammarSetId[]) {
      expect(coveredSets.has(s)).toBe(true)
    }

    // Pflichtinhalte aus Aufgabenstellung prüfen
    expect(TEMPLATES.some((t) => t.targetKey === '∅')).toBe(true)
    expect(TEMPLATES.some((t) => t.format === 'pair' && t.targetKey === '도')).toBe(true)
    expect(TEMPLATES.some((t) => t.format === 'pair' && t.targetKey === '만')).toBe(true)
    expect(TEMPLATES.some((t) => t.format === 'pair' && t.targetKey === '은/는')).toBe(true)
    expect(TEMPLATES.some((t) => t.topic === 'comparison')).toBe(true)
    expect(TEMPLATES.some((t) => t.topic === 'questions')).toBe(true)
    expect(TEMPLATES.some((t) => t.topic === 'honorific')).toBe(true)
    expect(TEMPLATES.some((t) => t.topic === 'negation')).toBe(true)
    expect(TEMPLATES.some((t) => t.topic === 'past')).toBe(true)
  })

  it('erzeugt mindestens 500 eindeutige Sätze ohne Duplikate mit korrekten Partikeln und ohne verbotene Kombinationen', () => {
    const lexicon = buildLexicon()
    const tasks = generateTasks({ count: 550, seed: 20261204, lexicon })

    expect(tasks.length).toBeGreaterThanOrEqual(500)

    const idSet = new Set(tasks.map((t) => t.id))
    const koSet = new Set(tasks.map((t) => t.ko))
    expect(idSet.size).toBe(tasks.length)
    expect(koSet.size).toBe(tasks.length)

    for (const task of tasks) {
      // 1. Stabiler Hash passt
      expect(task.id).toBe(
        stableTaskId(
          task.templateId,
          task.ko,
          task.blanks.map((b) => b.answer),
        ),
      )

      // 2. Alle Partikeln gegen particles.ts verifizieren
      for (const blank of task.blanks) {
        if (blank.noun && KNOWN_PARTICLE_SET.has(blank.particle)) {
          const det = attachDetailed(blank.noun, blank.particle as Particle)
          if (blank.particle === '∅') {
            expect(blank.answer).toBe('∅')
            expect(task.ko).toContain(blank.noun)
          } else if (det.contracted) {
            expect(blank.answer).toBe(det.form)
            expect(task.ko).toContain(det.form)
          } else {
            expect(blank.answer).toBe(det.selectedParticle)
            expect(task.ko).toContain(det.form)
          }
        }
      }

      // 3. Semantische Verb-Objekt- und Verträglichkeitsprüfungen
      const slotByKey = new Map(task.slots.map((s) => [s.key, s]))

      if (task.verbs.includes('마시다')) {
        for (const s of task.slots) {
          if (s.key.startsWith('d')) expect(s.categories).toContain('drink')
        }
      }

      if (task.verbs.includes('읽다')) {
        for (const s of task.slots) {
          if (s.key.startsWith('b')) expect(s.categories).toContain('book')
        }
      }

      if (task.verbs.includes('먹다')) {
        for (const s of task.slots) {
          if (s.key.startsWith('f')) expect(s.categories).toContain('food')
        }
      }

      for (const blank of task.blanks) {
        if (blank.particle === '에게' || blank.particle === '한테') {
          const matched = task.slots.find((s) => s.ko === blank.noun)
          if (matched) {
            const isLiving = matched.categories.includes('person') || matched.categories.includes('animal')
            expect(isLiving).toBe(true)
          }
        }
        if (blank.particle === '께') {
          const matched = task.slots.find((s) => s.ko === blank.noun)
          if (matched) {
            expect(matched.categories).toContain('person_honorific')
          }
        }
        if (blank.particle === '못' || blank.particle === '-지 못하다') {
          if (blank.verbLemma) {
            expect(IRREGULAR_LEXICON.adjectives.has(blank.verbLemma)).toBe(false)
          }
        }
      }

      // 4. Keine identischen Paare bei distinctFrom-Slots (z. B. A보다 A, A도 B도)
      const slotKeys = [...slotByKey.keys()]
      if (slotKeys.includes('d1') && slotKeys.includes('d2')) {
        expect(slotByKey.get('d1')!.ko).not.toBe(slotByKey.get('d2')!.ko)
      }
      if (slotKeys.includes('f1') && slotKeys.includes('f2')) {
        expect(slotByKey.get('f1')!.ko).not.toBe(slotByKey.get('f2')!.ko)
      }
      if (slotKeys.includes('city1') && slotKeys.includes('city2')) {
        expect(slotByKey.get('city1')!.ko).not.toBe(slotByKey.get('city2')!.ko)
      }
      if (slotKeys.includes('country1') && slotKeys.includes('country2')) {
        expect(slotByKey.get('country1')!.ko).not.toBe(slotByKey.get('country2')!.ko)
      }
    }
  })

  it('arbeitet deterministisch mit demselben Seed', () => {
    const a = generateTasks({ set: 'A', count: 15, seed: 98765 })
    const b = generateTasks({ set: 'A', count: 15, seed: 98765 })
    const c = generateTasks({ set: 'A', count: 15, seed: 11111 })

    expect(a.map((t) => t.id)).toEqual(b.map((t) => t.id))
    expect(a.map((t) => t.ko)).toEqual(b.map((t) => t.ko))
    expect(a.map((t) => t.id)).not.toEqual(c.map((t) => t.id))
  })

  it('sperrt richtig gelöste Hashes 48 h hart und gibt sie danach bzw. bei Erschöpfung wieder frei', () => {
    const t0 = 1_700_000_000_000
    const first = generateTasks({ set: 'B', count: 12, seed: 777, now: t0 })
    expect(first).toHaveLength(12)

    let history: SentenceHistory = {}
    for (const item of first) {
      history = recordSentenceOutcome(history, item.id, true, t0)
    }

    // Innerhalb von 48 h dürfen die gelösten Hashes nicht erneut erscheinen
    const within48h = generateTasks({
      set: 'B',
      count: 12,
      seed: 777,
      sentenceHistory: history,
      now: t0 + SENTENCE_COOLDOWN_MS - 60_000,
    })
    const firstIds = new Set(first.map((t) => t.id))
    expect(within48h.every((t) => !firstIds.has(t.id))).toBe(true)

    // Falsch beantwortete Sätze (nur seen, kein correct) bleiben sofort verfügbar
    const wrongHistory = recordSentenceOutcome({}, first[0].id, false, t0)
    const afterWrong = generateTasks({
      set: 'B',
      count: 12,
      seed: 777,
      sentenceHistory: wrongHistory,
      now: t0 + 1000,
    })
    expect(afterWrong.some((t) => t.id === first[0].id)).toBe(true)

    // Nach Ablauf der 48 h sind die Hashes mit demselben Seed wieder wählbar
    const after48h = generateTasks({
      set: 'B',
      count: 12,
      seed: 777,
      sentenceHistory: history,
      now: t0 + SENTENCE_COOLDOWN_MS + 1000,
    })
    expect(after48h.map((t) => t.id)).toEqual(first.map((t) => t.id))

    // Wenn alle erzeugbaren Varianten eines sehr engen Filters auf Cooldown sind, greift der Fallback
    const allNarrow = generateTasks({
      topics: ['questions'],
      targetKeys: ['question'],
      formats: ['translate'],
      count: 50,
      seed: 123,
      now: t0,
    })
    let fullCooldown: SentenceHistory = {}
    for (const item of allNarrow) {
      fullCooldown = recordSentenceOutcome(fullCooldown, item.id, true, t0)
    }
    const fallbackTasks = generateTasks({
      topics: ['questions'],
      targetKeys: ['question'],
      formats: ['translate'],
      count: 5,
      seed: 123,
      sentenceHistory: fullCooldown,
      now: t0 + 1000,
    })
    expect(fallbackTasks.length).toBeGreaterThan(0)
  })

  it('klassifiziert Nutzer-Wörter konservativ und bevorzugt aktive Ordner gegenüber pausierten Ordnern', () => {
    const activeFolder: Folder = { id: 'f-active', name: 'Aktiv', parentId: null, createdAt: 1, updatedAt: 1 }
    const pausedFolder: Folder = { id: 'f-paused', name: 'Pausiert', parentId: null, paused: true, createdAt: 1, updatedAt: 1 }

    const userWords: WordItem[] = [
      makeWord({ korean: '자몽주스', german: 'Grapefruitsaft', wordType: 'noun', tags: ['#getränk'], folderId: 'f-active', seenAt: 1 }),
      makeWord({ korean: '에스프레소', german: 'Espresso', wordType: 'noun', tags: ['#drink'], folderId: 'f-paused', seenAt: 1 }),
      makeWord({ korean: '컵', german: 'Kaffeetasse', wordType: 'noun', tags: [], folderId: 'f-active' }),
      makeWord({ korean: '만화책', german: 'Comicbuch', wordType: 'noun', tags: ['#buch'], folderId: 'f-active', seenAt: 1 }),
      makeWord({ korean: '오렌지주스', german: 'Orangensaft', wordType: 'noun', tags: ['#getränk'], folderId: 'f-active' }),
    ]

    // Konservative Klassifikation: Kaffeetasse darf NICHT fälschlich als drink eingestuft werden
    expect(classifyUserWord(userWords[0])).toEqual(['drink'])
    expect(classifyUserWord(userWords[2])).toEqual([])
    expect(classifyUserWord(userWords[3])).toEqual(['book'])

    const lex = buildLexicon(userWords, [activeFolder, pausedFolder])
    expect(lex.byKo.has('자몽주스')).toBe(true)
    expect(lex.byKo.has('만화책')).toBe(true)
    expect(lex.byKo.has('에스프레소')).toBe(false)
    expect(lex.byKo.has('컵')).toBe(false)
    // Gesehen-Regel: nie gelernte Wörter kommen nicht in die Satz-Schablonen
    expect(lex.byKo.has('오렌지주스')).toBe(false)

    const tasks = generateTasks({
      set: 'A',
      count: 25,
      seed: 55,
      words: userWords,
      folders: [activeFolder, pausedFolder],
    })
    expect(tasks.some((t) => t.ko.includes('자몽주스') || t.ko.includes('만화책'))).toBe(true)
    expect(tasks.some((t) => t.ko.includes('에스프레소'))).toBe(false)
  })

  it('prüft Ort×Tätigkeit-Verträglichkeit und semantische Nachbesserungen über 300 erzeugte Sätze', () => {
    const lexicon = buildLexicon()
    const tasks = generateTasks({ count: 300, seed: 20260707, lexicon })
    expect(tasks).toHaveLength(300)

    let checkedPlaceActivityPairs = 0

    for (const task of tasks) {
      const placeSlots = task.slots.filter((s) => s.categories.includes('place_action'))
      const activityVerbs = task.verbs.filter((v) => v in PLACE_ACTIVITY_COMPAT)

      for (const pl of placeSlots) {
        for (const verb of activityVerbs) {
          checkedPlaceActivityPairs++
          expect(
            isPlaceCompatibleWithActivity(pl.ko, verb),
            `Unverträglich: ${pl.ko} × ${verb} in "${task.ko}" (${task.templateId})`,
          ).toBe(true)
        }
      }

      // Kein "만 하나 먹어요" bei Essen ohne Zähleinheit
      expect(task.ko).not.toMatch(/만 하나 먹어요/)

      // 보다-Vergleich mit 좋아하다: "저는 B보다 A을/를 더 좋아해요."
      if (task.templateId === 'tpl-g-comp-01') {
        expect(task.ko).toMatch(/^저는 .+보다 .+[을를] 더 좋아해요\.$/)
      }

      // 무슨 음악을 좋아해요? muss Musikart als Antwort liefern
      if (task.templateId === 'tpl-g-q-museun-01') {
        const mediaSlot = task.slots.find((s) => s.key === 'm')
        expect(mediaSlot).toBeDefined()
        const entry = lexicon.byKo.get(mediaSlot!.ko)
        expect(entry?.traits).toContain('music_genre')
        expect(['음악', '노래']).not.toContain(mediaSlot!.ko)
      }

      // Empfänger bei 에게 + 주다/보내다 nur Familie/Freund (keine Berufsrollen)
      if (task.templateId === 'tpl-c-ege-01' || task.templateId === 'tpl-c-ege-02' || task.templateId === 'tpl-c-tr-01') {
        const recSlot = task.slots.find((s) => s.key === 'p')
        expect(recSlot).toBeDefined()
        const entry = lexicon.byKo.get(recSlot!.ko)
        expect(entry?.traits).toContain('close')
        expect(['회사원', '의사', '대학생']).not.toContain(recSlot!.ko)
      }

      // Passender unbestimmter Artikel bei 이것은 ...이에요 (Bücher)
      if (task.templateId === 'tpl-ida-06') {
        expect(task.de).toMatch(/^Das ist eine? /)
      }
    }

    expect(checkedPlaceActivityPairs).toBeGreaterThan(20)
  })
})
