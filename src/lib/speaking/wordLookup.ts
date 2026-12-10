/**
 * Wortbedeutung für klickbare Untertitel: Wörterbuch des Nutzers → lightText (gecacht).
 * Liefert ein WordPopoverToken für die vorhandene WordPopover-Komponente.
 */
import type { WordPopoverToken } from '../../components/WordPopover'
import { aiRouter, type AiRouter } from '../aiRouter'
import { normalizeKorean } from '../hangul'

interface LookupResult {
  lemma: string
  de: string
  pos: string
}

const cache = new Map<string, Promise<LookupResult | null>>()
const MAX_CACHE = 300

export const LOOKUP_SCHEMA = {
  type: 'OBJECT',
  properties: { lemma: { type: 'STRING' }, de: { type: 'STRING' }, pos: { type: 'STRING' } },
  required: ['lemma', 'de', 'pos'],
}

export function buildLookupPrompt(word: string, sentence: string): string {
  return [
    `Koreanisches Wort aus einem A1-Gespräch: „${word}“ (im Satz: „${sentence}“).`,
    'Gib die Grundform (lemma, bei Verben/Adjektiven auf -다), die kurze deutsche Bedeutung (de, höchstens 4 Wörter) und die Wortart (pos: Nomen, Verb, Adjektiv, Partikel, Adverb, Ausdruck) zurück.',
  ].join('\n')
}

/** Parser für die Antwort; null bei unbrauchbaren Daten. */
export function parseLookup(v: unknown): LookupResult | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const de = typeof o.de === 'string' ? o.de.trim() : ''
  if (!de) return null
  const lemma = typeof o.lemma === 'string' && o.lemma.trim() ? o.lemma.trim() : ''
  const pos = typeof o.pos === 'string' && o.pos.trim() ? o.pos.trim() : 'Wort'
  return { lemma, de: de.slice(0, 80), pos }
}

function fromDictionary(word: string, words: readonly { korean: string; german: string }[]): LookupResult | null {
  const w = normalizeKorean(word)
  const hit = words.find((x) => normalizeKorean(x.korean) === w) ?? words.find((x) => x.korean.length >= 2 && w.startsWith(normalizeKorean(x.korean).replace(/다$/, '')))
  return hit ? { lemma: hit.korean, de: hit.german, pos: 'Wort' } : null
}

export async function lookupWord(
  word: string,
  sentence: string,
  words: readonly { korean: string; german: string }[],
  router: Pick<AiRouter, 'json' | 'hasKey'> = aiRouter,
): Promise<WordPopoverToken | null> {
  const key = word.trim()
  if (!key) return null
  const own = fromDictionary(key, words)
  let pending = cache.get(key)
  if (!own && !pending) {
    pending = (async () => {
      if (!router.hasKey()) return null
      try {
        const r = await router.json<unknown>('lightText', [{ text: buildLookupPrompt(key, sentence) }], LOOKUP_SCHEMA, { budgetMs: 10_000 })
        return parseLookup(r.data)
      } catch {
        cache.delete(key) // Fehler nicht dauerhaft cachen
        return null
      }
    })()
    if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value as string)
    cache.set(key, pending)
  }
  const res = own ?? (pending ? await pending : null)
  if (!res) return null
  return { surface: key, lemma: res.lemma || key, de: res.de, pos: res.pos, parts: [] }
}

export function clearLookupCache() {
  cache.clear()
}
