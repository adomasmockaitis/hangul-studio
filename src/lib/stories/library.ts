import type { GrammarRule, Story } from '../../data/stories/types'
import type { StoryProgress } from '../../types'
import { normalizeKorean } from '../hangul'
import { isQuizPassed } from './vocab'

export type LibraryTab = 'woerter' | 'verben' | 'partikeln' | 'satzmuster' | 'grammatik'

export interface LibraryVocabItem {
  id: string
  ko: string
  lemma: string
  de: string
  pos: string
  pronunciation?: string
  example?: { ko: string; de: string }
  storyId: string
  storyTitle: string
  level: 1 | 2 | 3
}

export interface LibraryParticleItem {
  id: string
  particle: string
  gloss: string
  exampleSurface: string
  exampleSentence: { ko: string; de: string }
  formula?: string
  storyId: string
  storyTitle: string
}

export interface LibraryPatternItem {
  id: string
  ko: string
  de: string
  grammarTitles: string[]
  formulas: string[]
  storyId: string
  storyTitle: string
  level: 1 | 2 | 3
}

export interface LibraryGrammarItem {
  rule: GrammarRule
  storyId: string
  storyTitle: string
  level: 1 | 2 | 3
  week: number
}

export interface LibraryIndex {
  woerter: LibraryVocabItem[]
  verben: LibraryVocabItem[]
  partikeln: LibraryParticleItem[]
  satzmuster: LibraryPatternItem[]
  grammatik: LibraryGrammarItem[]
  completedCount: number
  totalItems: number
}

const VERB_POS = new Set(['verb', 'hilfsverb', 'kopula'])
const KNOWN_PARTICLES = new Set([
  '은', '는', '이', '가', '을', '를', '에', '에서', '까지', '에게', '한테', '께',
  '의', '와', '과', '하고', '도', '만', '보다', '부터', '로', '으로', '마다',
])
const PARTICLE_GLOSS_RE = /partikel|handlungsort|ziel|herkunft|dativ|aufzählung|besitz|strecke|vergleich|ausschluss|zusatz/i

function cleanParticleText(raw: string): string {
  return raw.replace(/^[-~]/, '').trim()
}

function findExampleForLemma(story: Story, lemma: string): { example?: { ko: string; de: string }; pronunciation?: string } {
  const norm = normalizeKorean(lemma)
  let example: { ko: string; de: string } | undefined
  let pronunciation: string | undefined

  for (const s of story.sentences) {
    for (const tok of s.tokens) {
      if (normalizeKorean(tok.lemma) === norm) {
        example ??= { ko: s.ko, de: s.de }
        if (!pronunciation && tok.pronunciation && normalizeKorean(tok.surface) === norm) {
          pronunciation = tok.pronunciation
        }
      }
    }
    if (example && pronunciation) break
  }
  return { example, pronunciation }
}

/**
 * Baut den Index der Lernbibliothek ausschließlich aus bestandenen Geschichten
 * (Quiz ≥ 2/3 richtig) auf.
 */
export function buildLibraryIndex(allStories: Story[], progress: StoryProgress): LibraryIndex {
  const woerterMap = new Map<string, LibraryVocabItem>()
  const verbenMap = new Map<string, LibraryVocabItem>()
  const partikelMap = new Map<string, LibraryParticleItem>()
  const musterMap = new Map<string, LibraryPatternItem>()
  const grammatikMap = new Map<string, LibraryGrammarItem>()

  let completedCount = 0

  for (const story of allStories) {
    if (!isQuizPassed(progress.completed[story.id])) continue
    completedCount++

    const ruleById = new Map(story.grammar.map((g) => [g.id, g]))

    // 1. Grammatikregeln
    for (const rule of story.grammar) {
      if (!grammatikMap.has(rule.id)) {
        grammatikMap.set(rule.id, {
          rule,
          storyId: story.id,
          storyTitle: story.title.de,
          level: story.level,
          week: story.week,
        })
      }
    }

    // 2. Vokabeln → Wörter vs. Verben vs. Partikeln
    for (const v of story.vocab) {
      const posLower = v.pos.trim().toLowerCase()
      const key = normalizeKorean(v.lemma || v.ko)
      if (!key) continue

      if (posLower === 'partikel') {
        if (!partikelMap.has(key)) {
          const match = findExampleForLemma(story, v.lemma || v.ko)
          partikelMap.set(key, {
            id: `p-${key}`,
            particle: v.ko,
            gloss: v.de,
            exampleSurface: v.ko,
            exampleSentence: match.example ?? { ko: story.sentences[0]?.ko ?? v.ko, de: story.sentences[0]?.de ?? v.de },
            storyId: story.id,
            storyTitle: story.title.de,
          })
        }
        continue
      }

      const { example, pronunciation } = findExampleForLemma(story, v.lemma || v.ko)
      const item: LibraryVocabItem = {
        id: `${VERB_POS.has(posLower) ? 'v' : 'w'}-${key}`,
        ko: v.ko,
        lemma: v.lemma || v.ko,
        de: v.de,
        pos: v.pos,
        pronunciation,
        example,
        storyId: story.id,
        storyTitle: story.title.de,
        level: story.level,
      }

      if (VERB_POS.has(posLower)) {
        if (!verbenMap.has(key)) verbenMap.set(key, item)
      } else {
        if (!woerterMap.has(key)) woerterMap.set(key, item)
      }
    }

    // 3. Verben, Partikeln & Satzmuster aus den Sätzen extrahieren
    for (const sentence of story.sentences) {
      const matchedRuleTitles: string[] = []
      const matchedFormulas: string[] = []
      let hasPatternSignal = false

      for (const tok of sentence.tokens) {
        const tokPos = tok.pos.trim().toLowerCase()
        if (tokPos === 'ausdruck' || tokPos === 'fragewort' || tokPos === 'konjunktion') {
          hasPatternSignal = true
        }

        // Zusätzliche Verben aus Tokens (falls nicht explizit in story.vocab)
        if (tokPos === 'verb' && tok.lemma.endsWith('다')) {
          const vKey = normalizeKorean(tok.lemma)
          if (vKey && !verbenMap.has(vKey)) {
            verbenMap.set(vKey, {
              id: `v-${vKey}`,
              ko: tok.lemma,
              lemma: tok.lemma,
              de: tok.de,
              pos: tok.pos,
              example: { ko: sentence.ko, de: sentence.de },
              storyId: story.id,
              storyTitle: story.title.de,
              level: story.level,
            })
          }
        }

        if (tok.grammarIds?.length) {
          hasPatternSignal = true
          for (const gid of tok.grammarIds) {
            const rule = ruleById.get(gid)
            if (rule) {
              if (!matchedRuleTitles.includes(rule.title)) matchedRuleTitles.push(rule.title)
              if (!matchedFormulas.includes(rule.formula)) matchedFormulas.push(rule.formula)
            }
          }
        }

        // Partikeln aus der Token-Zerlegung
        for (const part of tok.parts) {
          const pClean = cleanParticleText(part.text)
          const pNorm = normalizeKorean(pClean)
          const isParticle =
            (pNorm && KNOWN_PARTICLES.has(pNorm) && tok.parts.length > 1) ||
            (PARTICLE_GLOSS_RE.test(part.gloss) && pClean.length <= 4 && !pClean.includes('-'))

          if (isParticle && pNorm) {
            const firstRule = tok.grammarIds?.map((gid) => ruleById.get(gid)).find(Boolean)
            if (!partikelMap.has(pNorm)) {
              partikelMap.set(pNorm, {
                id: `p-${pNorm}`,
                particle: pClean,
                gloss: part.gloss,
                exampleSurface: tok.surface,
                exampleSentence: { ko: sentence.ko, de: sentence.de },
                formula: firstRule?.formula,
                storyId: story.id,
                storyTitle: story.title.de,
              })
            }
          }
        }
      }

      if (hasPatternSignal) {
        const sKey = normalizeKorean(sentence.ko)
        if (sKey && !musterMap.has(sKey)) {
          musterMap.set(sKey, {
            id: `s-${sKey}`,
            ko: sentence.ko,
            de: sentence.de,
            grammarTitles: matchedRuleTitles,
            formulas: matchedFormulas,
            storyId: story.id,
            storyTitle: story.title.de,
            level: story.level,
          })
        }
      }
    }
  }

  const woerter = [...woerterMap.values()]
  const verben = [...verbenMap.values()]
  const partikeln = [...partikelMap.values()]
  const satzmuster = [...musterMap.values()]
  const grammatik = [...grammatikMap.values()]

  return {
    woerter,
    verben,
    partikeln,
    satzmuster,
    grammatik,
    completedCount,
    totalItems: woerter.length + verben.length + partikeln.length + satzmuster.length + grammatik.length,
  }
}

/** Case-insensitive Suche über Hangul- und Deutsch-Felder. */
export function filterByQuery<T>(items: T[], query: string, fields: (item: T) => string[]): T[] {
  const q = query.trim().toLowerCase()
  if (!q) return items
  return items.filter((item) => fields(item).some((f) => f.toLowerCase().includes(q)))
}
