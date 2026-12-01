/**
 * Partikel-Trainer: Welche Wörter eines Satzes kennt die lernende Person schon?
 * Ein Satz wird in Wortgruppen (어절) zerlegt; jede Gruppe muss von einem bekannten Grundwort „gedeckt“ sein:
 *  - Nomen u. Ä.: die Gruppe beginnt mit dem Wort (학교에서 ← 학교, 학생이에요 ← 학생)
 *  - Verben/Adjektive (…다): alle Silben des Stamms bis auf die letzte stimmen, die letzte hat denselben
 *    Anlaut (마셔요 ← 마시다, 와요 ← 오다, 들어요 ← 듣다, 공부해요 ← 공부하다)
 * Das ist eine Annäherung – sie lässt lieber einen Satz zu wenig als ein unbekanntes Wort durch.
 */
import type { WordItem } from '../../types'

export type LemmaKind = 'noun' | 'verb' | 'other'

export interface Lemma {
  ko: string
  kind: LemmaKind
}

const CONTRACTION_BASE: Record<string, string> = {
  내가: '나',
  제가: '저',
  네가: '너',
  내: '나',
  제: '저',
  네: '너',
}

/** Wortgruppen eines Satzes: Lücken entfernt (Sonderform/Kontraktion → Grundwort), ohne Satzzeichen */
export function tokensOf(ko: string): string[] {
  const plain = ko
    .replace(/\s*\[[^\]]+\]\s*$/, '')
    .replace(/\{([가-힣]+)\+[가-힣]+=[가-힣]+\}/g, '$1')
    .replace(/\{([^}]+)\}/g, (all, inner: string, offset: number, str: string) => {
      const head = inner.split('|')[0].trim()
      const prev = offset > 0 ? str[offset - 1] : ''
      if ((!prev || /\s/.test(prev)) && CONTRACTION_BASE[head]) return CONTRACTION_BASE[head]
      void all
      return ''
    })
    .replace(/[.,!?…·"“”„'()~\-]/g, ' ')
  return plain.split(/\s+/).map((t) => t.trim()).filter((t) => /[가-힣]/.test(t))
}

/** Silbe zerlegen: Anlaut, Vokal, Auslaut (Indizes nach Unicode); null für Nicht-Hangul */
function jamo(ch: string): { cho: number; jung: number; jong: number } | null {
  const c = ch.charCodeAt(0) - 0xac00
  if (c < 0 || c >= 11172) return null
  return { cho: Math.floor(c / 588), jung: Math.floor((c % 588) / 28), jong: c % 28 }
}

// Vokal-Indizes
const V = { a: 0, ae: 1, eo: 4, yeo: 6, o: 8, wa: 9, wae: 10, oe: 11, u: 13, wo: 14, wi: 16, eu: 18, i: 20 }
/** Vokal der letzten Stammsilbe → Vokale, die beim Beugen daraus werden dürfen (가요, 와요, 줘요, 마셔요, 써요, 해요, 돼요) */
const VOWEL_VARIANTS: Record<number, number[]> = {
  [V.a]: [V.a, V.ae], // 하 → 해
  [V.o]: [V.o, V.wa],
  [V.u]: [V.u, V.wo],
  [V.i]: [V.i, V.yeo],
  [V.eu]: [V.eu, V.eo, V.a],
  [V.oe]: [V.oe, V.wae],
  [V.eo]: [V.eo, V.ae], // ㅎ-unregelmäßig: 어떻다 → 어때, 그렇다 → 그래
}
// Auslaute, die Endungen anhängen: ㄴ(4) ㄹ(8) ㅁ(16) ㅂ(17) ㅆ(20)
const ENDING_JONG = [0, 4, 8, 16, 17, 20]
/** Silben, mit denen eine Verbendung beginnen kann (먹어요, 가고, 갔지만, 추워요 …) */
const VERB_ENDING_START = new Set([...'아어여요고서지는니면세시셔셨습겠기게도며러려자죠네나던든라냐다야거걸까께은을음군구래대잖워와우줘주봐보있놓버십신실의았었였웠운울으읍냈길쇼느'])
/** Silben, mit denen nach einem Nomen eine Partikel, Kopula oder Endung beginnen kann (학교에서, 학생이에요, 친구들과, 공부해요) */
const NOUN_SUFFIX_START = new Set([...'이가은는을를에의도만와과랑께들처보부까마로으예입였야아요씩쯤님한밖조뿐나든라하해했할합되돼됐시적스인일'])

/** Partikeln und Wortbausteine, die im strengen Modus nach einem Nomen stehen dürfen (auch hintereinander: 친구들에게도) */
const NOUN_MORPHS = [
  '들', '께서', '에게서', '한테서', '에서', '에게', '한테', '께', '에', '엔', '의', '이랑', '랑', '하고', '으로', '로', '까지', '부터',
  '보다', '처럼', '같이', '밖에', '쯤', '씩', '마다', '뿐', '조차', '마저', '이나', '나', '이든지', '든지', '이', '가', '은', '는', '을', '를',
  '도', '만', '와', '과', '요', '님',
].sort((a, b) => b.length - a.length)
/** Kopula am Ende (학생이에요, 의사예요, 친구였어요 …) */
const COPULA = new Set([
  '이에요', '예요', '입니다', '입니까', '이다', '였어요', '이었어요', '였습니다', '이었습니다', '였다', '이었다', '이야', '야', '인데', '인데요',
  '이고', '고', '이지만', '지만', '이라서', '라서', '이라고', '라고', '이니까', '니까', '이죠', '죠', '일까요', '인가요', '이세요', '세요',
  '이었고', '였고', '이네요', '네요', '이잖아요', '잖아요', '일', '인',
])
/** Silben, mit denen aus einem Nomen ein Verb wird (공부해요, 걱정돼요) */
const VERBALIZER = new Set([...'하해했할한합함되돼됐된될됩'])

/** Ist der Rest nach einem Nomen eine echte Folge aus Partikeln, Kopula oder 하다/되다-Endung? */
function nounRestOk(rest: string, first = true): boolean {
  if (!rest) return true
  if (COPULA.has(rest)) return true
  // 하다/되다 nur direkt am Nomen (공부해요), nicht nach einer Partikel (사+랑+해요 ≠ 사랑해요)
  if (first && VERBALIZER.has(rest[0])) {
    const rem = rest.slice(1)
    if (!rem || VERB_ENDING_START.has(rem[0])) return true
  }
  return NOUN_MORPHS.some((m) => rest.startsWith(m) && nounRestOk(rest.slice(m.length), false))
}

/** Ist `syl` eine Beugungsform der Stammsilbe `stem` (gleicher Anlaut, passender Vokal und Auslaut)? */
function inflects(syl: string, stem: string): boolean {
  if (syl === stem) return true
  const a = jamo(syl)
  const b = jamo(stem)
  if (!a || !b || a.cho !== b.cho) return false
  const vowelOk = a.jung === b.jung || (VOWEL_VARIANTS[b.jung] ?? []).includes(a.jung)
  // ㄷ-unregelmäßig (듣다 → 들어요), ㅂ/ㅅ-unregelmäßig (춥다 → 추워요, 낫다 → 나아요): Auslaut fällt weg oder wird ㄹ
  const jongOk = a.jong === b.jong || ENDING_JONG.includes(a.jong)
  return vowelOk && jongOk
}

/** Grundformen eines Wörterbuch-Eintrags (ohne Klammern, Varianten mit / oder , getrennt) */
export function lemmasOfEntry(korean: string, wordType?: WordItem['wordType']): Lemma[] {
  const clean = korean.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
  const out: Lemma[] = []
  for (const part of clean.split(/[/,;]/)) {
    for (const w of part.trim().split(/\s+/)) {
      if (!/^[가-힣]+$/.test(w)) continue
      const kind: LemmaKind =
        wordType === 'noun' ? 'noun' : wordType === 'verb' || wordType === 'adjective' ? 'verb' : /다$/.test(w) && w.length >= 2 ? 'verb' : 'noun'
      out.push({ ko: w, kind })
    }
  }
  return out
}

/**
 * Deckt das Grundwort diese Wortgruppe ab? Streng: nach einem Nomen muss eine Partikel/Endung folgen,
 * ein Verb muss als echte Beugung erkennbar sein (sonst wären 학교 ← 하다 oder 이름 ← 이 „bekannt“).
 */
export function covers(token: string, lemma: Lemma, strict = false): boolean {
  if (lemma.kind !== 'verb' || !/다$/.test(lemma.ko) || lemma.ko.length < 2) {
    if (!token.startsWith(lemma.ko)) return false
    const rest = token.slice(lemma.ko.length)
    // Streng: der ganze Rest muss aus Partikeln/Kopula bestehen (nicht nur die erste Silbe passen)
    return strict ? nounRestOk(rest) : !rest || NOUN_SUFFIX_START.has(rest[0])
  }
  const stem = lemma.ko.slice(0, -1)
  const head = stem.slice(0, -1)
  const last = stem.slice(-1)
  if (token.length <= head.length) return false
  // 르-unregelmäßig: 모르다 → 몰라요 (vorletzte Silbe bekommt ㄹ)
  const headOk = token.startsWith(head) || (head.length > 0 && token.slice(0, head.length - 1) === head.slice(0, -1) && inflects(token[head.length - 1], head.slice(-1)))
  if (!headOk) return false
  const syl = token[head.length]
  if (!inflects(syl, last)) return false
  const rest = token.slice(head.length + 1)
  if (rest) return VERB_ENDING_START.has(rest[0])
  // Ohne Endung nur echte Kurzformen: 해, 와, 봐, 갈, 간, 갔 … – nicht 저 ← 젖다 (Auslaut einfach weg)
  const a = jamo(syl)!
  const b = jamo(last)!
  if (b.jong === 8) return true // ㄹ-Stamm: 만들 (수), 마 (← 말다)
  return syl === last ? !b.jong : a.jung !== b.jung || (a.jong !== 0 && a.jong !== b.jong)
}

/** Bestes (längstes) passendes Grundwort für eine Wortgruppe */
export function coveringLemma(token: string, lemmas: Lemma[], strict = false): Lemma | null {
  // Genau dieses Wort (z. B. 저) geht vor jeder Beugungs-Vermutung
  const exact = lemmas.find((l) => l.ko === token && l.kind !== 'verb')
  if (exact) return exact
  let best: Lemma | null = null
  for (const l of lemmas) if (covers(token, l, strict) && (!best || l.ko.length > best.ko.length)) best = l
  return best
}

export interface VocabCheck {
  /** Grundwörter, die nicht im Wörterbuch stehen (in Satzreihenfolge, ohne Doppelte) */
  newWords: string[]
  /** Wortgruppen, die weder bekannt noch erklärt sind – dann ist der Satz nicht verwendbar */
  unknown: string[]
}

/**
 * Prüft einen Satz: `known` = eigenes Wörterbuch, `extra` = erklärte neue Wörter (KI-Angabe oder Wortliste).
 * Passt ein längeres Wort aus `extra` (사과) besser als ein kurzes bekanntes (사), ist es ein neues Wort.
 * `strict`: Partikeln nach Nomen werden vollständig geprüft.
 */
export function checkVocab(ko: string, known: Lemma[], extra: Lemma[], strict = false): VocabCheck {
  const newWords: string[] = []
  const unknown: string[] = []
  const knownKo = new Set(known.map((l) => l.ko))
  for (const t of tokensOf(ko)) {
    const k = coveringLemma(t, known, strict)
    const e = coveringLemma(t, extra, strict)
    // Nomen (sichere Zerlegung) schlägt Verb-Vermutung (자주 ≠ 자다, aber 저는 ≠ 젖다); bei gleicher Art gewinnt das längere Wort
    const isVerb = (l: Lemma) => l.kind === 'verb' && /다$/.test(l.ko)
    const longerNew =
      !!e && !knownKo.has(e.ko) && (!k || (isVerb(k) === isVerb(e) ? e.ko.length > k.ko.length : isVerb(k)))
    if (k && !longerNew) continue
    const l = e
    if (l) {
      if (!newWords.includes(l.ko)) newWords.push(l.ko)
    } else unknown.push(t)
  }
  return { newWords, unknown }
}

export function knownLemmas(words: Pick<WordItem, 'korean' | 'wordType'>[]): Lemma[] {
  return words.flatMap((w) => lemmasOfEntry(w.korean, w.wordType))
}

// ---------- Grenzen und Aufbau ----------

/** Neue Wörter pro Runde (10 Aufgaben) je Stufe; pro Satz höchstens 1, auf Profi 2 */
export const NEW_PER_ROUND: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 2, 4: 4, 5: 6 }
export const newPerSentence = (level: number) => (level >= 5 ? 2 : 1)

/** Ab hier gilt der Wortschatz als groß genug, um Sätze zu bilden */
export const ENOUGH = { total: 40, nouns: 15, verbs: 10 }
/** Im Aufbau-Modus mindestens so viele neue Wörter pro Runde */
export const BUILD_UP_MIN = 3

export interface VocabSize {
  total: number
  nouns: number
  verbs: number
  enough: boolean
  /** Was am meisten fehlt (für die Auswahl neuer Wörter) */
  need: 'noun' | 'verb' | null
}

export function vocabSize(words: Pick<WordItem, 'korean' | 'wordType'>[]): VocabSize {
  const usable = words.filter((w) => /[가-힣]/.test(w.korean))
  const nouns = usable.filter((w) => w.wordType === 'noun').length
  const verbs = usable.filter((w) => w.wordType === 'verb' || w.wordType === 'adjective').length
  const enough = usable.length >= ENOUGH.total && nouns >= ENOUGH.nouns && verbs >= ENOUGH.verbs
  const nounGap = ENOUGH.nouns - nouns
  const verbGap = ENOUGH.verbs - verbs
  const need = enough ? null : verbGap > 0 && verbGap >= nounGap ? 'verb' : nounGap > 0 ? 'noun' : verbGap > 0 ? 'verb' : null
  return { total: usable.length, nouns, verbs, enough, need }
}

/** Erlaubte neue Wörter in dieser Runde (Stufe, im Aufbau-Modus mindestens BUILD_UP_MIN) */
export function newWordBudget(level: 1 | 2 | 3 | 4 | 5, size: VocabSize): { perRound: number; perSentence: number; buildUp: boolean } {
  const base = NEW_PER_ROUND[level]
  if (size.enough) return { perRound: base, perSentence: newPerSentence(level), buildUp: false }
  // Sehr kleiner Wortschatz: ein Satz braucht mindestens Nomen + Verb, daher bis zu 2 neue pro Satz
  // und anfangs etwas mehr pro Runde, damit überhaupt Sätze entstehen
  const perRound = Math.max(base, size.total < 15 ? 6 : BUILD_UP_MIN)
  return { perRound, perSentence: 2, buildUp: true }
}

// ---------- Runde: neue Wörter je Satz ----------

export interface NewWord {
  ko: string
  de: string
  kind: LemmaKind
}

export interface RoundVocab {
  /** Neue Wörter eines Satzes; null = Satz enthält Wörter, die weder bekannt noch erklärt sind */
  newOf(s: { id: string; ko: string; vocab?: { ko: string; de: string }[] }): NewWord[] | null
  perRound: number
  perSentence: number
}

/** Partikeln, falls die KI sie trotzdem als Wort angibt */
const PARTICLE_WORDS = new Set(['이', '가', '은', '는', '을', '를', '에', '에서', '의', '도', '만', '와', '과', '랑', '이랑', '하고', '에게', '한테', '께', '로', '으로', '까지', '부터'])

/** Prüfer für eine Runde: eigenes Wörterbuch gegen Satz, Erklärungen aus KI-Angaben oder der Wortliste */
export function makeRoundVocab(
  words: Pick<WordItem, 'korean' | 'wordType'>[],
  glossary: { ko: string; de: string; kind: LemmaKind }[],
  budget: { perRound: number; perSentence: number },
): RoundVocab {
  const known = knownLemmas(words)
  const strict = budget.perRound <= 0
  const knownKo = new Set(known.map((l) => l.ko))
  /** Grundform aus der KI-Angabe: steht im Wörterbuch (oder ist 이다/아니다 bzw. Nomen + 하다 eines bekannten Nomens) */
  const isKnownBase = (ko: string) => {
    const w = ko.replace(/[^가-힣]/g, '')
    return !w || knownKo.has(w) || PARTICLE_WORDS.has(w) || w === '이다' || w === '아니다' || (/(하|되)다$/.test(w) && knownKo.has(w.slice(0, -2)))
  }
  const gloss = glossary.map((g) => ({ ko: g.ko, kind: g.kind }))
  const glossDe = new Map(glossary.map((g) => [g.ko, g]))
  const cache = new Map<string, NewWord[] | null>()
  return {
    perRound: budget.perRound,
    perSentence: budget.perSentence,
    newOf(s) {
      const key = `${s.id}|${s.ko}`
      if (cache.has(key)) return cache.get(key)!
      const aiDe = new Map((s.vocab ?? []).map((v) => [v.ko, v.de]))
      const ai: Lemma[] = (s.vocab ?? []).flatMap((v) => lemmasOfEntry(v.ko))
      const r = checkVocab(s.ko, known, [...ai, ...gloss], strict)
      // Streng (neue Wörter aus): kein einziges Wort außerhalb des Wörterbuchs – auch keins, das die KI selbst als Wort angibt
      const aiForeign = strict && (s.vocab ?? []).some((v) => !isKnownBase(v.ko))
      const out = r.unknown.length || (strict && (r.newWords.length || aiForeign))
        ? null
        : r.newWords.map((ko) => {
            const g = glossDe.get(ko)
            const kind: LemmaKind = g?.kind ?? (/다$/.test(ko) && ko.length >= 2 ? 'verb' : 'noun')
            return { ko, de: aiDe.get(ko) ?? g?.de ?? '', kind }
          })
      cache.set(key, out)
      return out
    },
  }
}
