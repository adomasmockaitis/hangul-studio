/**
 * Übungsmaterial des Aussprache-Coachs: Minimalpaare, Ausspracheregeln, Sätze aus dem eigenen Wortschatz.
 */
import { MINIMAL_PAIR_SETS } from '../hangul/curriculum'
import { SOUND_CHANGE_LABELS, pronounce, type SoundChangeRule } from '../hangul/soundChanges'

export type CoachMode = 'words' | 'rules' | 'sentences'

export interface CoachItem {
  /** Schlüssel für SpeakingState.pronunciation */
  key: string
  /** Zieltext (Hangul) */
  text: string
  /** deutsche Bedeutung/Hinweis (optional) */
  de?: string
  /** Gruppe/Überschrift (Satz-Set bzw. Regel) */
  group: string
  /** kurze Erklärung zur Gruppe */
  note?: string
  /** Wie es tatsächlich klingt (nur Regeln) */
  spoken?: string
}

export interface CoachGroup {
  id: string
  title: string
  note?: string
  items: CoachItem[]
}

export const RULE_EXAMPLES: Record<SoundChangeRule, readonly { text: string; de: string }[]> = {
  liaison: [{ text: '한국어', de: 'Koreanisch (Sprache)' }, { text: '음악', de: 'Musik' }],
  aspiration: [{ text: '좋다', de: 'gut sein' }, { text: '입학', de: 'Einschulung/Immatrikulation' }],
  h_deletion: [{ text: '좋아요', de: 'gefällt mir / gut' }, { text: '많아요', de: 'es gibt viele' }],
  palatalization: [{ text: '같이', de: 'zusammen' }, { text: '굳이', de: 'unbedingt/eigens' }],
  tensification: [{ text: '학교', de: 'Schule' }, { text: '먹다', de: 'essen' }],
  nasalization: [{ text: '국물', de: 'Brühe' }, { text: '입니다', de: 'ist (formell)' }],
  liquidization: [{ text: '신라', de: 'Silla' }, { text: '연락', de: 'Kontakt' }],
  cluster_simplification: [{ text: '값', de: 'Preis' }, { text: '읽다', de: 'lesen' }],
  final_neutralization: [{ text: '밖', de: 'draußen' }, { text: '부엌', de: 'Küche' }],
}

export function minimalPairGroups(): CoachGroup[] {
  return MINIMAL_PAIR_SETS.map((s) => ({
    id: s.id,
    title: s.title,
    note: s.contrastNote,
    items: s.items.map((it) => ({ key: `mp:${s.id}:${it.korean}`, text: it.korean, de: it.german, group: s.title, note: s.contrastNote })),
  }))
}

export function ruleGroups(): CoachGroup[] {
  return (Object.keys(RULE_EXAMPLES) as SoundChangeRule[]).map((rule) => {
    const info = SOUND_CHANGE_LABELS[rule]
    return {
      id: `rule:${rule}`,
      title: info.title,
      note: info.descriptionDe,
      items: RULE_EXAMPLES[rule].map((ex) => ({
        key: `rule:${rule}:${ex.text}`,
        text: ex.text,
        de: ex.de,
        group: info.title,
        note: info.descriptionDe,
        spoken: pronounce(ex.text).result,
      })),
    }
  })
}

export const MAX_SENTENCE_ITEMS = 20

/** Sätze aus dem Wortschatz: Beispielsätze der Wörter; sonst das Wort selbst (ab 2 Zeichen, neueste zuerst). */
export function sentenceItems(
  words: readonly { id: string; korean: string; german: string; createdAt: number; examples?: readonly { ko: string; de: string }[] }[],
  limit = MAX_SENTENCE_ITEMS,
): CoachItem[] {
  const sorted = [...words].sort((a, b) => b.createdAt - a.createdAt)
  const out: CoachItem[] = []
  const seen = new Set<string>()
  for (const w of sorted) {
    const candidates = w.examples?.length ? w.examples.map((e) => ({ text: e.ko, de: e.de })) : [{ text: w.korean, de: w.german }]
    for (const c of candidates) {
      const text = c.text.replace(/[[\]]/g, '').trim()
      if (text.length < 2 || text.length > 60 || !/[\uAC00-\uD7A3]/.test(text) || seen.has(text)) continue
      seen.add(text)
      out.push({ key: `sent:${text}`, text, de: c.de, group: 'Deine Sätze' })
      if (out.length >= limit) return out
    }
  }
  return out
}
