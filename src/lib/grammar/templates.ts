/**
 * Über 100 semantisch typisierte Satz- und Dialog-Schablonen über alle 9 A1-Grammatikthemen (SPEC 3.1)
 * und alle 7 Kontrast-Sets A–G.
 * Alle Partikeln laufen deterministisch über `particles.ts`, alle Verb-/Adjektivformen über `morphology.ts`.
 */
import type { DiagnosisContextKind } from './diagnosis'
import type { LexEntry, SemanticCategory } from './lexicon'
import { conjugate } from './morphology'
import { attachDetailed, hasBatchim, type Particle } from './particles'

export type GrammarSetId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G'

export type GrammarTopicId =
  | 'ida_anida'
  | 'particles'
  | 'present_irregular'
  | 'formal'
  | 'honorific'
  | 'negation'
  | 'past'
  | 'comparison'
  | 'questions'

export const ALL_TOPICS: readonly GrammarTopicId[] = [
  'ida_anida',
  'particles',
  'present_irregular',
  'formal',
  'honorific',
  'negation',
  'past',
  'comparison',
  'questions',
] as const

export type TaskFormat = 'gap' | 'pair' | 'dialogue' | 'translate'

export interface SlotSpec {
  key: string
  category: SemanticCategory
  trait?: string
  distinctFrom?: readonly string[]
  /** Optional: schränkt place_action-Orte über die Ort×Tätigkeit-Verträglichkeitstabelle ein */
  activity?: string
}

export interface TemplateBlank {
  noun: string
  particle: Particle | string
  answer: string
  accepted?: readonly string[]
  hint?: string
  contextKind?: DiagnosisContextKind
  verbLemma?: string
  verbForm?: string
}

export interface RenderContext {
  slots: Readonly<Record<string, LexEntry>>
}

export interface RenderedTemplate {
  ko: string
  koMasked: string
  de: string
  deHint?: string
  blanks: readonly TemplateBlank[]
  verbs: readonly string[]
  explanation: string
}

export interface SentenceTemplate {
  id: string
  set: GrammarSetId
  topic: GrammarTopicId
  format: TaskFormat
  targetKey: string
  slots: readonly SlotSpec[]
  verbs: readonly string[]
  render: (ctx: RenderContext) => RenderedTemplate
}

// ---------- Deutsche Kasus- und Form-Helfer ----------

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)
const nom = (e: LexEntry) => e.deNom ?? e.de
const indef = (e: LexEntry): string => {
  if (e.deIndef) return e.deIndef
  const n = nom(e)
  if (/^(der|das)\s+/i.test(n)) return `ein ${n.slice(4)}`
  if (/^die\s+/i.test(n)) return `eine ${n.slice(4)}`
  return n
}
const negIndef = (e: LexEntry): string => {
  const form = indef(e)
  if (/^ein\s+/i.test(form)) return `kein ${form.slice(4)}`
  if (/^eine\s+/i.test(form)) return `keine ${form.slice(5)}`
  if (/^die\s+/i.test(nom(e))) return `keine ${form}`
  return `kein ${form}`
}
const acc = (e: LexEntry) => e.deAcc ?? e.de
const dat = (e: LexEntry) => e.deDat ?? e.de
const loc = (e: LexEntry) => e.deLoc ?? `in ${e.de}`
const dest = (e: LexEntry) => e.deDest ?? `nach ${e.de}`
const gen = (e: LexEntry) => e.deGen ?? `von ${dat(e)}`

function stripArticle(de: string): string {
  return de.replace(/^(der|die|das|ein|eine|einen|einem|einer|mein|meine|meinen|meinem|meiner)\s+/i, '')
}

function adjDe(lemma: string): string {
  const map: Record<string, string> = {
    싸다: 'billig',
    비싸다: 'teuer',
    크다: 'groß',
    작다: 'klein',
    춥다: 'kalt',
    덥다: 'heiß',
    따뜻하다: 'warm',
    시원하다: 'kühl',
    맛있다: 'lecker',
    맛없다: 'nicht lecker',
    맵다: 'scharf',
    바쁘다: 'beschäftigt',
    피곤하다: 'müde',
    행복하다: 'glücklich',
    건강하다: 'gesund',
    괜찮다: 'in Ordnung',
    좋다: 'gut',
    싫다: 'unangenehm',
    재미있다: 'interessant',
    예쁘다: 'hübsch',
    어렵다: 'schwierig',
    쉽다: 'einfach',
    빠르다: 'schnell',
  }
  return map[lemma] ?? lemma
}

// ---------- Morphologie- & Partikel-Helfer ----------

function gapAttach(
  noun: string,
  particle: Particle,
  extra: {
    accepted?: readonly string[]
    contextKind?: DiagnosisContextKind
    verbLemma?: string
    verbForm?: string
  } = {},
): { full: string; masked: string; blank: TemplateBlank } {
  const res = attachDetailed(noun, particle)
  if (particle === '∅') {
    return {
      full: noun,
      masked: `${noun}(___)`,
      blank: {
        noun,
        particle: '∅',
        answer: '∅',
        accepted: extra.accepted ?? ['Ø', 'ø', '-'],
        ...extra,
      },
    }
  }
  if (res.contracted) {
    const baseHint = particle === '의' ? `${noun} + 의` : `${noun} + 가`
    return {
      full: res.form,
      masked: '(___)',
      blank: {
        noun,
        particle,
        answer: res.form,
        hint: baseHint,
        ...extra,
      },
    }
  }
  return {
    full: res.form,
    masked: `${noun}(___)`,
    blank: {
      noun,
      particle,
      answer: res.selectedParticle,
      ...extra,
    },
  }
}

function conjInf(lemma: string, nounForCopula?: string): string {
  return conjugate(lemma, {
    tense: 'present',
    style: 'informal',
    honorific: false,
    ...(nounForCopula !== undefined ? { hasBatchim: hasBatchim(nounForCopula) } : {}),
  }).form
}

function conjPastInf(lemma: string, nounForCopula?: string): string {
  return conjugate(lemma, {
    tense: 'past',
    style: 'informal',
    honorific: false,
    ...(nounForCopula !== undefined ? { hasBatchim: hasBatchim(nounForCopula) } : {}),
  }).form
}

function conjFormal(lemma: string, question = false): string {
  return conjugate(lemma, {
    tense: 'present',
    style: 'formal',
    honorific: false,
    question,
  }).form
}

function conjHon(lemma: string, tense: 'present' | 'past' = 'present', style: 'informal' | 'formal' = 'informal'): string {
  return conjugate(lemma, {
    tense,
    style,
    honorific: true,
  }).form
}

function conjNeg(lemma: string, negation: 'an' | 'mot' | 'ji-anta' | 'ji-mot', tense: 'present' | 'past' = 'present'): string {
  return conjugate(lemma, {
    tense,
    style: 'informal',
    honorific: false,
    negation,
  }).form
}

// ============================================================================
// Schablonen über alle 9 Themen (SPEC 3.1) und Sets A–G
// ============================================================================

export const TEMPLATES: readonly SentenceTemplate[] = [
  // --------------------------------------------------------------------------
  // THEMA 1: 이다 / 아니다 (Set A) – 10 Schablonen
  // --------------------------------------------------------------------------
  {
    id: 'tpl-ida-01',
    set: 'A',
    topic: 'ida_anida',
    format: 'gap',
    targetKey: '이에요/예요',
    slots: [{ key: 'p', category: 'person' }],
    verbs: ['이다'],
    render: ({ slots }) => {
      const p = slots.p
      const subj = attachDetailed('저', '은/는').form
      const cop = gapAttach(p.ko, '이에요/예요', { contextKind: 'copula', verbLemma: '이다' })
      return {
        ko: `${subj} ${cop.full}.`,
        koMasked: `${subj} ${cop.masked}.`,
        de: `Ich bin ${stripArticle(nom(p))}.`,
        blanks: [cop.blank],
        verbs: ['이다'],
        explanation: `${p.ko} ${hasBatchim(p.ko) ? 'hat 받침 -> 이에요' : 'hat kein 받침 -> 예요'}.`,
      }
    },
  },
  {
    id: 'tpl-ida-02',
    set: 'A',
    topic: 'ida_anida',
    format: 'gap',
    targetKey: '이에요/예요',
    slots: [{ key: 'o', category: 'food' }],
    verbs: ['이다'],
    render: ({ slots }) => {
      const o = slots.o
      const thisW = attachDetailed('이것', '은/는').form
      const cop = gapAttach(o.ko, '이에요/예요', { contextKind: 'copula', verbLemma: '이다' })
      return {
        ko: `${thisW} ${cop.full}.`,
        koMasked: `${thisW} ${cop.masked}.`,
        de: `Das ist ${indef(o)}.`,
        blanks: [cop.blank],
        verbs: ['이다'],
        explanation: `이것은 steht als Thema; ${o.ko} nimmt ${cop.blank.answer}.`,
      }
    },
  },
  {
    id: 'tpl-ida-03',
    set: 'A',
    topic: 'ida_anida',
    format: 'gap',
    targetKey: '이에요/예요',
    slots: [{ key: 'd', category: 'drink' }],
    verbs: ['이다'],
    render: ({ slots }) => {
      const d = slots.d
      const thatW = attachDetailed('그것', '은/는').form
      const cop = gapAttach(d.ko, '이에요/예요', { contextKind: 'copula', verbLemma: '이다' })
      return {
        ko: `${thatW} ${cop.full}.`,
        koMasked: `${thatW} ${cop.masked}.`,
        de: `Das da ist ${indef(d)}.`,
        blanks: [cop.blank],
        verbs: ['이다'],
        explanation: `${d.ko} ${hasBatchim(d.ko) ? 'mit 받침 -> 이에요' : 'ohne 받침 -> 예요'}.`,
      }
    },
  },
  {
    id: 'tpl-ida-04',
    set: 'A',
    topic: 'ida_anida',
    format: 'gap',
    targetKey: '이에요/예요',
    slots: [{ key: 'c', category: 'country' }],
    verbs: ['이다'],
    render: ({ slots }) => {
      const c = slots.c
      const subj = attachDetailed('저', '은/는').form
      const noun = `${c.ko} 사람`
      const cop = gapAttach(noun, '이에요/예요', { contextKind: 'copula', verbLemma: '이다' })
      return {
        ko: `${subj} ${cop.full}.`,
        koMasked: `${subj} ${cop.masked}.`,
        de: `Ich komme aus ${c.de} (bin Staatsangehörige/r von ${c.de}).`,
        blanks: [cop.blank],
        verbs: ['이다'],
        explanation: `사람 endet auf 받침 ㅁ -> 이에요.`,
      }
    },
  },
  {
    id: 'tpl-ida-05',
    set: 'A',
    topic: 'ida_anida',
    format: 'gap',
    targetKey: '이에요/예요',
    slots: [{ key: 'city', category: 'city' }],
    verbs: ['이다'],
    render: ({ slots }) => {
      const city = slots.city
      const here = attachDetailed('여기', '은/는').form
      const cop = gapAttach(city.ko, '이에요/예요', { contextKind: 'copula', verbLemma: '이다' })
      return {
        ko: `${here} ${cop.full}.`,
        koMasked: `${here} ${cop.masked}.`,
        de: `Hier ist ${city.de}.`,
        blanks: [cop.blank],
        verbs: ['이다'],
        explanation: `${city.ko} -> ${cop.blank.answer}.`,
      }
    },
  },
  {
    id: 'tpl-ida-06',
    set: 'A',
    topic: 'ida_anida',
    format: 'gap',
    targetKey: '이에요/예요',
    slots: [{ key: 'b', category: 'book' }],
    verbs: ['이다'],
    render: ({ slots }) => {
      const b = slots.b
      const subj = attachDetailed('이것', '은/는').form
      const cop = gapAttach(b.ko, '이에요/예요', { contextKind: 'copula', verbLemma: '이다' })
      return {
        ko: `${subj} ${cop.full}.`,
        koMasked: `${subj} ${cop.masked}.`,
        de: `Das ist ${indef(b)}.`,
        blanks: [cop.blank],
        verbs: ['이다'],
        explanation: `이것은 ${cop.full} (Kopula nach Auslaut).`,
      }
    },
  },
  {
    id: 'tpl-anida-01',
    set: 'A',
    topic: 'ida_anida',
    format: 'gap',
    targetKey: '이/가',
    slots: [{ key: 'p', category: 'person' }],
    verbs: ['아니다'],
    render: ({ slots }) => {
      const p = slots.p
      const subj = attachDetailed('저', '은/는').form
      const g = gapAttach(p.ko, '이/가', { contextKind: 'copula', verbLemma: '아니다', verbForm: conjInf('아니다') })
      const v = conjInf('아니다')
      return {
        ko: `${subj} ${g.full} ${v}.`,
        koMasked: `${subj} ${g.masked} ${v}.`,
        de: `Ich bin kein(e) ${stripArticle(nom(p))}.`,
        blanks: [g.blank],
        verbs: ['아니다'],
        explanation: `Vor 아니다 steht immer 이/가 (${g.full} 아니에요).`,
      }
    },
  },
  {
    id: 'tpl-anida-02',
    set: 'A',
    topic: 'ida_anida',
    format: 'gap',
    targetKey: '이/가',
    slots: [{ key: 'f', category: 'food' }],
    verbs: ['아니다'],
    render: ({ slots }) => {
      const f = slots.f
      const subj = attachDetailed('이것', '은/는').form
      const g = gapAttach(f.ko, '이/가', { contextKind: 'copula', verbLemma: '아니다', verbForm: conjInf('아니다') })
      const v = conjInf('아니다')
      return {
        ko: `${subj} ${g.full} ${v}.`,
        koMasked: `${subj} ${g.masked} ${v}.`,
        de: `Das ist kein(e) ${stripArticle(nom(f))}.`,
        blanks: [g.blank],
        verbs: ['아니다'],
        explanation: `아니다 verlangt 이/가 am verneinten Nomen.`,
      }
    },
  },
  {
    id: 'tpl-ida-dlg-01',
    set: 'A',
    topic: 'ida_anida',
    format: 'dialogue',
    targetKey: '이에요/예요',
    slots: [
      { key: 'a', category: 'food' },
      { key: 'b', category: 'food', distinctFrom: ['a'] },
    ],
    verbs: ['이다', '아니다'],
    render: ({ slots }) => {
      const a = slots.a
      const b = slots.b
      const qSubj = attachDetailed('이것', '은/는').form
      const qCop = attachDetailed(a.ko, '이에요/예요').form
      const negN = attachDetailed(a.ko, '이/가').form
      const negV = conjInf('아니다')
      const posCop = gapAttach(b.ko, '이에요/예요', { contextKind: 'copula', verbLemma: '이다' })
      return {
        ko: `가: ${qSubj} ${qCop}? 나: 아니요, ${negN} ${negV}. ${posCop.full}.`,
        koMasked: `가: ${qSubj} ${qCop}? 나: 아니요, ${negN} ${negV}. ${posCop.masked}.`,
        de: `A: Ist das ${indef(a)}? B: Nein, das ist ${negIndef(a)}. Es ist ${indef(b)}.`,
        blanks: [posCop.blank],
        verbs: ['이다', '아니다'],
        explanation: `Auf die Verneinung mit 아니에요 folgt die richtige Aussage mit ${posCop.blank.answer}.`,
      }
    },
  },
  {
    id: 'tpl-ida-tr-01',
    set: 'A',
    topic: 'ida_anida',
    format: 'translate',
    targetKey: '이에요/예요',
    slots: [{ key: 'c', category: 'clothing' }],
    verbs: ['이다'],
    render: ({ slots }) => {
      const c = slots.c
      const ko = `${attachDetailed('이것', '은/는').form} ${attachDetailed(c.ko, '이에요/예요').form}.`
      return {
        ko,
        koMasked: '(___)',
        de: `Das ist ${indef(c)}.`,
        deHint: `이것 + ${c.ko} + 이다`,
        blanks: [{ noun: '', particle: '이에요/예요', answer: ko, contextKind: 'copula', verbLemma: '이다' }],
        verbs: ['이다'],
        explanation: `이것 + 은/는 = 이것은; ${c.ko} + 이에요/예요.`,
      }
    },
  },

  // --------------------------------------------------------------------------
  // THEMA 2: Basis-Partikeln Set A (이/가 vs. 은/는 vs. 을/를) – 18 Schablonen
  // --------------------------------------------------------------------------
  {
    id: 'tpl-a-drink-01',
    set: 'A',
    topic: 'particles',
    format: 'gap',
    targetKey: '을/를',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'd', category: 'drink' },
    ],
    verbs: ['마시다'],
    render: ({ slots }) => {
      const p = slots.p
      const d = slots.d
      const subj = attachDetailed(p.ko, '이/가').form
      const v = conjInf('마시다')
      const obj = gapAttach(d.ko, '을/를', { contextKind: 'action', verbLemma: '마시다', verbForm: v })
      return {
        ko: `${subj} ${obj.full} ${v}.`,
        koMasked: `${subj} ${obj.masked} ${v}.`,
        de: `${cap(nom(p))} trinkt ${acc(d)}.`,
        blanks: [obj.blank],
        verbs: ['마시다'],
        explanation: `마시다 ist ein Handlungsverb (trinken) -> direktes Objekt mit ${obj.blank.answer}.`,
      }
    },
  },
  {
    id: 'tpl-a-food-01',
    set: 'A',
    topic: 'particles',
    format: 'gap',
    targetKey: '을/를',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'f', category: 'food' },
    ],
    verbs: ['먹다'],
    render: ({ slots }) => {
      const p = slots.p
      const f = slots.f
      const subj = attachDetailed(p.ko, '이/가').form
      const v = conjInf('먹다')
      const obj = gapAttach(f.ko, '을/를', { contextKind: 'action', verbLemma: '먹다', verbForm: v })
      return {
        ko: `${subj} ${obj.full} ${v}.`,
        koMasked: `${subj} ${obj.masked} ${v}.`,
        de: `${cap(nom(p))} isst ${acc(f)}.`,
        blanks: [obj.blank],
        verbs: ['먹다'],
        explanation: `먹다 verlangt ein Objekt mit 을/를 (${obj.full}).`,
      }
    },
  },
  {
    id: 'tpl-a-book-01',
    set: 'A',
    topic: 'particles',
    format: 'gap',
    targetKey: '을/를',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'b', category: 'book', trait: 'read' },
    ],
    verbs: ['읽다'],
    render: ({ slots }) => {
      const p = slots.p
      const b = slots.b
      const subj = attachDetailed(p.ko, '은/는').form
      const v = conjInf('읽다')
      const obj = gapAttach(b.ko, '을/를', { contextKind: 'action', verbLemma: '읽다', verbForm: v })
      return {
        ko: `${subj} ${obj.full} ${v}.`,
        koMasked: `${subj} ${obj.masked} ${v}.`,
        de: `${cap(nom(p))} liest ${acc(b)}.`,
        blanks: [obj.blank],
        verbs: ['읽다'],
        explanation: `읽다 (lesen) nimmt das gelesene Buch/Blatt mit 을/를.`,
      }
    },
  },
  {
    id: 'tpl-a-watch-01',
    set: 'A',
    topic: 'particles',
    format: 'gap',
    targetKey: '을/를',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'm', category: 'media', trait: 'watch' },
    ],
    verbs: ['보다'],
    render: ({ slots }) => {
      const p = slots.p
      const m = slots.m
      const subj = attachDetailed(p.ko, '이/가').form
      const v = conjInf('보다')
      const obj = gapAttach(m.ko, '을/를', { contextKind: 'action', verbLemma: '보다', verbForm: v })
      return {
        ko: `${subj} ${obj.full} ${v}.`,
        koMasked: `${subj} ${obj.masked} ${v}.`,
        de: `${cap(nom(p))} schaut ${acc(m)}.`,
        blanks: [obj.blank],
        verbs: ['보다'],
        explanation: `보다 (schauen) verlangt ein direktes Objekt mit 을/를.`,
      }
    },
  },
  {
    id: 'tpl-a-listen-01',
    set: 'A',
    topic: 'particles',
    format: 'gap',
    targetKey: '을/를',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'm', category: 'media', trait: 'listen' },
    ],
    verbs: ['듣다'],
    render: ({ slots }) => {
      const p = slots.p
      const m = slots.m
      const subj = attachDetailed(p.ko, '은/는').form
      const v = conjInf('듣다')
      const obj = gapAttach(m.ko, '을/를', { contextKind: 'action', verbLemma: '듣다', verbForm: v })
      return {
        ko: `${subj} ${obj.full} ${v}.`,
        koMasked: `${subj} ${obj.masked} ${v}.`,
        de: `${cap(nom(p))} hört ${acc(m)}.`,
        blanks: [obj.blank],
        verbs: ['듣다'],
        explanation: `듣다 (hören) ist transitiv -> Objektpartikel 을/를.`,
      }
    },
  },
  {
    id: 'tpl-a-buy-01',
    set: 'A',
    topic: 'particles',
    format: 'gap',
    targetKey: '을/를',
    slots: [{ key: 'c', category: 'clothing' }],
    verbs: ['사다'],
    render: ({ slots }) => {
      const c = slots.c
      const subj = attachDetailed('저', '은/는').form
      const v = conjInf('사다')
      const obj = gapAttach(c.ko, '을/를', { contextKind: 'action', verbLemma: '사다', verbForm: v })
      return {
        ko: `${subj} ${obj.full} ${v}.`,
        koMasked: `${subj} ${obj.masked} ${v}.`,
        de: `Ich kaufe ${acc(c)}.`,
        blanks: [obj.blank],
        verbs: ['사다'],
        explanation: `사다 (kaufen) verlangt 을/를 (${obj.full}).`,
      }
    },
  },
  {
    id: 'tpl-a-like-01',
    set: 'A',
    topic: 'particles',
    format: 'gap',
    targetKey: '을/를',
    slots: [{ key: 'f', category: 'food' }],
    verbs: ['좋아하다'],
    render: ({ slots }) => {
      const f = slots.f
      const subj = attachDetailed('저', '은/는').form
      const v = conjInf('좋아하다')
      const obj = gapAttach(f.ko, '을/를', { contextKind: 'action', verbLemma: '좋아하다', verbForm: v })
      return {
        ko: `${subj} ${obj.full} ${v}.`,
        koMasked: `${subj} ${obj.masked} ${v}.`,
        de: `Ich mag ${acc(f)}.`,
        blanks: [obj.blank],
        verbs: ['좋아하다'],
        explanation: `Achtung: 좋아하다 (mögen) ist ein Handlungsverb und steht mit 을/를, nicht 이/가.`,
      }
    },
  },
  {
    id: 'tpl-a-like-adj-01',
    set: 'A',
    topic: 'particles',
    format: 'gap',
    targetKey: '이/가',
    slots: [{ key: 'a', category: 'animal' }],
    verbs: ['좋다'],
    render: ({ slots }) => {
      const a = slots.a
      const topic = attachDetailed('저', '은/는').form
      const v = conjInf('좋다')
      const subj = gapAttach(a.ko, '이/가', { contextKind: 'state', verbLemma: '좋다', verbForm: v })
      return {
        ko: `${topic} ${subj.full} ${v}.`,
        koMasked: `${topic} ${subj.masked} ${v}.`,
        de: `Mir gefällt ${nom(a)}.`,
        blanks: [subj.blank],
        verbs: ['좋다'],
        explanation: `좋다 (gut sein/gefallen) ist ein Adjektiv -> Subjektpartikel 이/가.`,
      }
    },
  },
  {
    id: 'tpl-a-exist-01',
    set: 'A',
    topic: 'particles',
    format: 'gap',
    targetKey: '이/가',
    slots: [{ key: 'a', category: 'animal' }],
    verbs: ['있다'],
    render: ({ slots }) => {
      const a = slots.a
      const locP = attachDetailed('집', '에').form
      const v = conjInf('있다')
      const subj = gapAttach(a.ko, '이/가', { contextKind: 'existence', verbLemma: '있다', verbForm: v })
      return {
        ko: `${locP} ${subj.full} ${v}.`,
        koMasked: `${locP} ${subj.masked} ${v}.`,
        de: `Zu Hause gibt es ${acc(a)}.`,
        blanks: [subj.blank],
        verbs: ['있다'],
        explanation: `있다 (da sein / haben) verlangt immer 이/가, niemals 을/를.`,
      }
    },
  },
  {
    id: 'tpl-a-not-exist-01',
    set: 'A',
    topic: 'particles',
    format: 'gap',
    targetKey: '이/가',
    slots: [{ key: 'd', category: 'drink' }],
    verbs: ['없다'],
    render: ({ slots }) => {
      const d = slots.d
      const topic = attachDetailed('냉장고', '에').form
      const v = conjInf('없다')
      const subj = gapAttach(d.ko, '이/가', { contextKind: 'existence', verbLemma: '없다', verbForm: v })
      return {
        ko: `${topic} ${subj.full} ${v}.`,
        koMasked: `${topic} ${subj.masked} ${v}.`,
        de: `Im Kühlschrank gibt es kein(e) ${stripArticle(nom(d))}.`,
        blanks: [subj.blank],
        verbs: ['없다'],
        explanation: `없다 (nicht haben / nicht da sein) verlangt Subjekt 이/가.`,
      }
    },
  },
  {
    id: 'tpl-a-adj-price-01',
    set: 'A',
    topic: 'particles',
    format: 'gap',
    targetKey: '이/가',
    slots: [
      { key: 'c', category: 'clothing' },
      { key: 'adj', category: 'adj_price' },
    ],
    verbs: ['비싸다', '싸다'],
    render: ({ slots }) => {
      const c = slots.c
      const adj = slots.adj
      const v = conjInf(adj.ko)
      const subj = gapAttach(c.ko, '이/가', { contextKind: 'state', verbLemma: adj.ko, verbForm: v })
      return {
        ko: `${subj.full} 아주 ${v}.`,
        koMasked: `${subj.masked} 아주 ${v}.`,
        de: `${cap(nom(c))} ist sehr ${adjDe(adj.ko)}.`,
        blanks: [subj.blank],
        verbs: [adj.ko],
        explanation: `${adj.ko} ist ein Adjektiv und steht mit 이/가.`,
      }
    },
  },
  {
    id: 'tpl-a-adj-taste-01',
    set: 'A',
    topic: 'particles',
    format: 'gap',
    targetKey: '이/가',
    slots: [
      { key: 'f', category: 'food' },
      { key: 'adj', category: 'adj_taste' },
    ],
    verbs: ['맛있다', '맛없다', '맵다'],
    render: ({ slots }) => {
      const f = slots.f
      const adj = slots.adj
      const v = conjInf(adj.ko)
      const subj = gapAttach(f.ko, '이/가', { contextKind: 'state', verbLemma: adj.ko, verbForm: v })
      return {
        ko: `이 ${subj.full} 정말 ${v}.`,
        koMasked: `이 ${subj.masked} 정말 ${v}.`,
        de: `${cap(nom(f))} hier ist wirklich ${adjDe(adj.ko)}.`,
        blanks: [subj.blank],
        verbs: [adj.ko],
        explanation: `Geschmacks-Adjektive (${adj.ko}) verlangen 이/가.`,
      }
    },
  },
  {
    id: 'tpl-a-contrast-pair-01',
    set: 'A',
    topic: 'particles',
    format: 'pair',
    targetKey: '은/는',
    slots: [
      { key: 'd1', category: 'drink' },
      { key: 'd2', category: 'drink', distinctFrom: ['d1'] },
    ],
    verbs: ['마시다'],
    render: ({ slots }) => {
      const d1 = slots.d1
      const d2 = slots.d2
      const v = conjInf('마시다')
      const negV = conjNeg('마시다', 'an')
      const g1 = attachDetailed(d1.ko, '은/는').form
      const g2 = gapAttach(d2.ko, '은/는', { contextKind: 'contrast', verbLemma: '마시다', verbForm: negV })
      return {
        ko: `${g1} ${v}. 그렇지만 ${g2.full} ${negV}.`,
        koMasked: `${g1} ${v}. 그렇지만 ${g2.masked} ${negV}.`,
        de: `${cap(acc(d1))} trinke ich. Aber ${acc(d2)} trinke ich nicht.`,
        blanks: [g2.blank],
        verbs: ['마시다'],
        explanation: `그렇지만 signalisiert einen Gegensatz -> Kontrastpartikel 은/는 (${g2.full}).`,
      }
    },
  },
  {
    id: 'tpl-a-contrast-pair-02',
    set: 'A',
    topic: 'particles',
    format: 'pair',
    targetKey: '은/는',
    slots: [
      { key: 'f1', category: 'food' },
      { key: 'f2', category: 'food', distinctFrom: ['f1'] },
    ],
    verbs: ['좋아하다'],
    render: ({ slots }) => {
      const f1 = slots.f1
      const f2 = slots.f2
      const v = conjInf('좋아하다')
      const negV = conjNeg('좋아하다', 'an')
      const g1 = attachDetailed(f1.ko, '은/는').form
      const g2 = gapAttach(f2.ko, '은/는', { contextKind: 'contrast', verbLemma: '좋아하다', verbForm: negV })
      return {
        ko: `${g1} ${v}. 그러나 ${g2.full} ${negV}.`,
        koMasked: `${g1} ${v}. 그러나 ${g2.masked} ${negV}.`,
        de: `${cap(acc(f1))} mag ich. Jedoch mag ich ${acc(f2)} nicht.`,
        blanks: [g2.blank],
        verbs: ['좋아하다'],
        explanation: `Bei einem Gegensatz mit 그러나 steht die Kontrastpartikel 은/는.`,
      }
    },
  },
  {
    id: 'tpl-a-topic-01',
    set: 'A',
    topic: 'particles',
    format: 'gap',
    targetKey: '은/는',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'adj', category: 'adj_feeling' },
    ],
    verbs: ['바쁘다', '피곤하다', '행복하다'],
    render: ({ slots }) => {
      const p = slots.p
      const adj = slots.adj
      const v = conjInf(adj.ko)
      const topic = gapAttach(p.ko, '은/는', { contextKind: 'contrast', verbLemma: adj.ko, verbForm: v })
      return {
        ko: `오늘 ${topic.full} 조금 ${v}.`,
        koMasked: `오늘 ${topic.masked} 조금 ${v}.`,
        de: `Heute ist ${nom(p)} etwas ${adjDe(adj.ko)}.`,
        blanks: [topic.blank],
        verbs: [adj.ko],
        explanation: `은/는 stellt ${p.ko} als Thema des Satzes vor.`,
      }
    },
  },
  {
    id: 'tpl-a-contraction-01',
    set: 'A',
    topic: 'particles',
    format: 'dialogue',
    targetKey: '이/가',
    slots: [{ key: 'd', category: 'drink' }],
    verbs: ['마시다'],
    render: ({ slots }) => {
      const d = slots.d
      const v = conjInf('마시다')
      const obj = attachDetailed(d.ko, '을/를').form
      const who = attachDetailed('누구', '이/가').form
      const me = gapAttach('저', '이/가', { contextKind: 'state', verbLemma: '마시다', verbForm: v })
      return {
        ko: `가: ${who} ${obj} ${v}? 나: ${me.full} ${v}.`,
        koMasked: `가: ${who} ${obj} ${v}? 나: ${me.masked} ${v}.`,
        de: `A: Wer trinkt ${acc(d)}? B: Ich trinke ${acc(d)}.`,
        blanks: [me.blank],
        verbs: ['마시다'],
        explanation: `저 + 가 verschmilzt immer zu 제가 (niemals 저가).`,
      }
    },
  },
  {
    id: 'tpl-a-contraction-02',
    set: 'A',
    topic: 'particles',
    format: 'dialogue',
    targetKey: '이/가',
    slots: [{ key: 'f', category: 'food' }],
    verbs: ['만들다'],
    render: ({ slots }) => {
      const f = slots.f
      const v = conjInf('만들다')
      const obj = attachDetailed(f.ko, '을/를').form
      const who = attachDetailed('누구', '이/가').form
      const me = gapAttach('나', '이/가', { contextKind: 'state', verbLemma: '만들다', verbForm: v })
      return {
        ko: `가: ${who} ${obj} ${v}? 나: ${me.full} ${v}.`,
        koMasked: `가: ${who} ${obj} ${v}? 나: ${me.masked} ${v}.`,
        de: `A: Wer macht ${acc(f)}? B: Ich mache das.`,
        blanks: [me.blank],
        verbs: ['만들다'],
        explanation: `나 + 가 verschmilzt zu 내가.`,
      }
    },
  },
  {
    id: 'tpl-a-tr-01',
    set: 'A',
    topic: 'particles',
    format: 'translate',
    targetKey: '을/를',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'f', category: 'food' },
    ],
    verbs: ['먹다'],
    render: ({ slots }) => {
      const p = slots.p
      const f = slots.f
      const ko = `${attachDetailed(p.ko, '이/가').form} ${attachDetailed(f.ko, '을/를').form} ${conjInf('먹다')}.`
      return {
        ko,
        koMasked: '(___)',
        de: `${cap(nom(p))} isst ${acc(f)}.`,
        deHint: `${p.ko} · ${f.ko} · 먹다`,
        blanks: [{ noun: '', particle: '을/를', answer: ko, contextKind: 'action', verbLemma: '먹다' }],
        verbs: ['먹다'],
        explanation: `${p.ko} + 이/가, ${f.ko} + 을/를 + 먹어요.`,
      }
    },
  },

  // --------------------------------------------------------------------------
  // THEMA 2b: Ort & Zeit Set B (에 vs. 에서 vs. Ø) – 14 Schablonen
  // --------------------------------------------------------------------------
  {
    id: 'tpl-b-dest-01',
    set: 'B',
    topic: 'particles',
    format: 'gap',
    targetKey: '에',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'pl', category: 'place_dest' },
    ],
    verbs: ['가다'],
    render: ({ slots }) => {
      const p = slots.p
      const pl = slots.pl
      const subj = attachDetailed(p.ko, '이/가').form
      const v = conjInf('가다')
      const g = gapAttach(pl.ko, '에', { contextKind: 'place_dest', verbLemma: '가다', verbForm: v })
      return {
        ko: `${subj} ${g.full} ${v}.`,
        koMasked: `${subj} ${g.masked} ${v}.`,
        de: `${cap(nom(p))} geht ${dest(pl)}.`,
        blanks: [g.blank],
        verbs: ['가다'],
        explanation: `Bewegungsverb 가다 (gehen) verlangt am Zielort 에.`,
      }
    },
  },
  {
    id: 'tpl-b-dest-02',
    set: 'B',
    topic: 'particles',
    format: 'gap',
    targetKey: '에',
    slots: [{ key: 'city', category: 'city' }],
    verbs: ['가다'],
    render: ({ slots }) => {
      const city = slots.city
      const subj = attachDetailed('저', '은/는').form
      const v = conjInf('가다')
      const g = gapAttach(city.ko, '에', { contextKind: 'place_dest', verbLemma: '가다', verbForm: v })
      return {
        ko: `내일 ${subj} ${g.full} ${v}.`,
        koMasked: `내일 ${subj} ${g.masked} ${v}.`,
        de: `Morgen fahre ich ${dest(city)}.`,
        blanks: [g.blank],
        verbs: ['가다'],
        explanation: `Reiseziel (${city.ko}) mit 가다 -> 에.`,
      }
    },
  },
  {
    id: 'tpl-b-exist-01',
    set: 'B',
    topic: 'particles',
    format: 'gap',
    targetKey: '에',
    slots: [
      { key: 'a', category: 'animal' },
      { key: 'pl', category: 'place_dest' },
    ],
    verbs: ['있다'],
    render: ({ slots }) => {
      const a = slots.a
      const pl = slots.pl
      const subj = attachDetailed(a.ko, '이/가').form
      const v = conjInf('있다')
      const g = gapAttach(pl.ko, '에', { contextKind: 'existence', verbLemma: '있다', verbForm: v })
      return {
        ko: `${subj} ${g.full} ${v}.`,
        koMasked: `${subj} ${g.masked} ${v}.`,
        de: `${cap(nom(a))} ist ${loc(pl)}.`,
        blanks: [g.blank],
        verbs: ['있다'],
        explanation: `Reiner Aufenthalt mit 있다 verlangt 에, nicht 에서.`,
      }
    },
  },
  {
    id: 'tpl-b-time-e-01',
    set: 'B',
    topic: 'particles',
    format: 'gap',
    targetKey: '에',
    slots: [
      { key: 't', category: 'time_e' },
      { key: 'act', category: 'activity' },
    ],
    verbs: ['하다'],
    render: ({ slots }) => {
      const t = slots.t
      const act = slots.act
      const v = conjInf('하다')
      const g = gapAttach(t.ko, '에', { contextKind: 'place_dest', verbLemma: '하다', verbForm: v })
      const obj = attachDetailed(act.ko, '을/를').form
      return {
        ko: `${g.full} ${obj} ${v}.`,
        koMasked: `${g.masked} ${obj} ${v}.`,
        de: `${cap(loc(t))} mache ich ${acc(act)}.`,
        blanks: [g.blank],
        verbs: ['하다'],
        explanation: `Feste Zeitpunkte/Tageszeiten wie ${t.ko} erhalten die Zeitpartikel 에.`,
      }
    },
  },
  {
    id: 'tpl-b-action-01',
    set: 'B',
    topic: 'particles',
    format: 'gap',
    targetKey: '에서',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'pl', category: 'place_action', activity: '읽다' },
      { key: 'b', category: 'book', trait: 'read' },
    ],
    verbs: ['읽다'],
    render: ({ slots }) => {
      const p = slots.p
      const pl = slots.pl
      const b = slots.b
      const subj = attachDetailed(p.ko, '이/가').form
      const v = conjInf('읽다')
      const g = gapAttach(pl.ko, '에서', { contextKind: 'place_action', verbLemma: '읽다', verbForm: v })
      const obj = attachDetailed(b.ko, '을/를').form
      return {
        ko: `${subj} ${g.full} ${obj} ${v}.`,
        koMasked: `${subj} ${g.masked} ${obj} ${v}.`,
        de: `${cap(nom(p))} liest ${loc(pl)} ${acc(b)}.`,
        blanks: [g.blank],
        verbs: ['읽다'],
        explanation: `읽다 ist eine aktive Handlung an einem Ort -> 에서.`,
      }
    },
  },
  {
    id: 'tpl-b-action-02',
    set: 'B',
    topic: 'particles',
    format: 'gap',
    targetKey: '에서',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'pl', category: 'place_action', activity: '먹다' },
      { key: 'f', category: 'food' },
    ],
    verbs: ['먹다'],
    render: ({ slots }) => {
      const p = slots.p
      const pl = slots.pl
      const f = slots.f
      const subj = attachDetailed(p.ko, '은/는').form
      const v = conjInf('먹다')
      const g = gapAttach(pl.ko, '에서', { contextKind: 'place_action', verbLemma: '먹다', verbForm: v })
      const obj = attachDetailed(f.ko, '을/를').form
      return {
        ko: `${subj} ${g.full} ${obj} ${v}.`,
        koMasked: `${subj} ${g.masked} ${obj} ${v}.`,
        de: `${cap(nom(p))} isst ${loc(pl)} ${acc(f)}.`,
        blanks: [g.blank],
        verbs: ['먹다'],
        explanation: `Am Handlungsort von 먹다 steht immer 에서.`,
      }
    },
  },
  {
    id: 'tpl-b-action-03',
    set: 'B',
    topic: 'particles',
    format: 'gap',
    targetKey: '에서',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'pl', category: 'place_action', activity: '공부하다' },
    ],
    verbs: ['공부하다'],
    render: ({ slots }) => {
      const p = slots.p
      const pl = slots.pl
      const subj = attachDetailed(p.ko, '이/가').form
      const v = conjInf('공부하다')
      const g = gapAttach(pl.ko, '에서', { contextKind: 'place_action', verbLemma: '공부하다', verbForm: v })
      return {
        ko: `${subj} ${g.full} ${v}.`,
        koMasked: `${subj} ${g.masked} ${v}.`,
        de: `${cap(nom(p))} lernt ${loc(pl)}.`,
        blanks: [g.blank],
        verbs: ['공부하다'],
        explanation: `공부하다 (lernen) ist eine Aktivität am Ort -> 에서.`,
      }
    },
  },
  {
    id: 'tpl-b-origin-01',
    set: 'B',
    topic: 'particles',
    format: 'gap',
    targetKey: '에서',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'c', category: 'country' },
    ],
    verbs: ['오다'],
    render: ({ slots }) => {
      const p = slots.p
      const c = slots.c
      const subj = attachDetailed(p.ko, '은/는').form
      const v = conjPastInf('오다')
      const g = gapAttach(c.ko, '에서', { contextKind: 'place_action', verbLemma: '오다', verbForm: v })
      return {
        ko: `${subj} ${g.full} ${v}.`,
        koMasked: `${subj} ${g.masked} ${v}.`,
        de: `${cap(nom(p))} kommt aus ${c.de}.`,
        blanks: [g.blank],
        verbs: ['오다'],
        explanation: `Herkunft („woher?“) mit 오다 wird mit 에서 markiert.`,
      }
    },
  },
  {
    id: 'tpl-b-zero-01',
    set: 'B',
    topic: 'particles',
    format: 'gap',
    targetKey: '∅',
    slots: [
      { key: 'tb', category: 'time_bare', trait: 'present' },
      { key: 'pl', category: 'place_dest' },
    ],
    verbs: ['가다'],
    render: ({ slots }) => {
      const tb = slots.tb
      const pl = slots.pl
      const v = conjInf('가다')
      const g = gapAttach(tb.ko, '∅', { contextKind: 'relative_time', verbLemma: '가다', verbForm: v })
      const destPl = attachDetailed(pl.ko, '에').form
      return {
        ko: `${g.full} ${destPl} ${v}.`,
        koMasked: `${g.masked} ${destPl} ${v}.`,
        de: `${cap(loc(tb))} gehe ich ${dest(pl)}.`,
        blanks: [g.blank],
        verbs: ['가다'],
        explanation: `Relative Zeitwörter (${tb.ko}) nehmen kein 에 (Null-Partikel Ø).`,
      }
    },
  },
  {
    id: 'tpl-b-zero-02',
    set: 'B',
    topic: 'particles',
    format: 'gap',
    targetKey: '∅',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'd', category: 'drink' },
    ],
    verbs: ['마시다'],
    render: ({ slots }) => {
      const p = slots.p
      const d = slots.d
      const v = conjPastInf('마시다')
      const g = gapAttach('어제', '∅', { contextKind: 'relative_time', verbLemma: '마시다', verbForm: v })
      const subj = attachDetailed(p.ko, '이/가').form
      const obj = attachDetailed(d.ko, '을/를').form
      return {
        ko: `${g.full} ${subj} ${obj} ${v}.`,
        koMasked: `${g.masked} ${subj} ${obj} ${v}.`,
        de: `Gestern hat ${nom(p)} ${acc(d)} getrunken.`,
        blanks: [g.blank],
        verbs: ['마시다'],
        explanation: `어제 („gestern“) steht immer ohne Partikel (Ø).`,
      }
    },
  },
  {
    id: 'tpl-b-zero-03',
    set: 'B',
    topic: 'particles',
    format: 'gap',
    targetKey: '∅',
    slots: [
      { key: 'tb', category: 'time_bare', trait: 'present' },
      { key: 'f', category: 'food' },
    ],
    verbs: ['먹다'],
    render: ({ slots }) => {
      const tb = slots.tb
      const f = slots.f
      const v = conjInf('먹다')
      const g = gapAttach(tb.ko, '∅', { contextKind: 'relative_time', verbLemma: '먹다', verbForm: v })
      const obj = attachDetailed(f.ko, '을/를').form
      return {
        ko: `${g.full} 저는 ${obj} ${v}.`,
        koMasked: `${g.masked} 저는 ${obj} ${v}.`,
        de: `${cap(loc(tb))} esse ich ${acc(f)}.`,
        blanks: [g.blank],
        verbs: ['먹다'],
        explanation: `An ${tb.ko} hängt man niemals 에 an (Ø).`,
      }
    },
  },
  {
    id: 'tpl-b-pair-01',
    set: 'B',
    topic: 'particles',
    format: 'pair',
    targetKey: '에서',
    slots: [
      { key: 'pl', category: 'place_action', activity: '보다' },
      { key: 'm', category: 'media', trait: 'watch' },
    ],
    verbs: ['가다', '보다'],
    render: ({ slots }) => {
      const pl = slots.pl
      const m = slots.m
      const v1 = conjInf('가다')
      const v2 = conjInf('보다')
      const p1 = attachDetailed(pl.ko, '에').form
      const p2 = gapAttach(pl.ko, '에서', { contextKind: 'place_action', verbLemma: '보다', verbForm: v2 })
      const obj = attachDetailed(m.ko, '을/를').form
      return {
        ko: `${p1} ${v1}. 그리고 ${p2.full} ${obj} ${v2}.`,
        koMasked: `${p1} ${v1}. 그리고 ${p2.masked} ${obj} ${v2}.`,
        de: `Ich gehe ${dest(pl)}. Und dort (${loc(pl)}) schaue ich ${acc(m)}.`,
        blanks: [p2.blank],
        verbs: ['가다', '보다'],
        explanation: `Hinbewegung mit 가다 -> 에; Handlung mit 보다 am selben Ort -> 에서.`,
      }
    },
  },
  {
    id: 'tpl-b-dlg-01',
    set: 'B',
    topic: 'particles',
    format: 'dialogue',
    targetKey: '에',
    slots: [{ key: 'pl', category: 'place_dest' }],
    verbs: ['있다'],
    render: ({ slots }) => {
      const pl = slots.pl
      const v = conjInf('있다')
      const g = gapAttach(pl.ko, '에', { contextKind: 'existence', verbLemma: '있다', verbForm: v })
      return {
        ko: `가: 지금 어디에 있어요? 나: 지금 ${g.full} ${v}.`,
        koMasked: `가: 지금 어디에 있어요? 나: 지금 ${g.masked} ${v}.`,
        de: `A: Wo bist du jetzt? B: Ich bin jetzt ${loc(pl)}.`,
        blanks: [g.blank],
        verbs: ['있다'],
        explanation: `Auf die Frage 어디에 있어요? folgt der Aufenthaltsort mit 에.`,
      }
    },
  },
  {
    id: 'tpl-b-tr-01',
    set: 'B',
    topic: 'particles',
    format: 'translate',
    targetKey: '에서',
    slots: [{ key: 'pl', category: 'place_action', activity: '일하다' }],
    verbs: ['일하다'],
    render: ({ slots }) => {
      const pl = slots.pl
      const ko = `오늘 ${attachDetailed(pl.ko, '에서').form} ${conjInf('일하다')}.`
      return {
        ko,
        koMasked: '(___)',
        de: `Heute arbeite ich ${loc(pl)}.`,
        deHint: `오늘 · ${pl.ko} · 일하다`,
        blanks: [{ noun: '', particle: '에서', answer: ko, contextKind: 'place_action', verbLemma: '일하다' }],
        verbs: ['일하다'],
        explanation: `오늘 (Ø) + ${pl.ko}에서 (Handlungsort) + 일해요.`,
      }
    },
  },

  // --------------------------------------------------------------------------
  // THEMA 2c: Personen, Besitz & Logik Set C (에게/한테/께 vs. 에 vs. 의) – 12 Schablonen
  // --------------------------------------------------------------------------
  {
    id: 'tpl-c-ege-01',
    set: 'C',
    topic: 'particles',
    format: 'gap',
    targetKey: '에게/한테',
    slots: [
      { key: 'p', category: 'person', trait: 'close' },
      { key: 'b', category: 'book', trait: 'write' },
    ],
    verbs: ['보내다'],
    render: ({ slots }) => {
      const p = slots.p
      const b = slots.b
      const v = conjInf('보내다')
      const g = gapAttach(p.ko, '에게', {
        accepted: ['한테'],
        contextKind: 'living_recipient',
        verbLemma: '보내다',
        verbForm: v,
      })
      const obj = attachDetailed(b.ko, '을/를').form
      return {
        ko: `저는 ${g.full} ${obj} ${v}.`,
        koMasked: `저는 ${g.masked} ${obj} ${v}.`,
        de: `Ich schicke ${dat(p)} ${acc(b)}.`,
        blanks: [g.blank],
        verbs: ['보내다'],
        explanation: `Empfänger ist eine Person (${p.ko}) -> 에게 oder 한테.`,
      }
    },
  },
  {
    id: 'tpl-c-ege-02',
    set: 'C',
    topic: 'particles',
    format: 'gap',
    targetKey: '에게/한테',
    slots: [
      { key: 'p', category: 'person', trait: 'close' },
      { key: 'f', category: 'food' },
    ],
    verbs: ['주다'],
    render: ({ slots }) => {
      const p = slots.p
      const f = slots.f
      const v = conjInf('주다')
      const g = gapAttach(p.ko, '에게', {
        accepted: ['한테'],
        contextKind: 'living_recipient',
        verbLemma: '주다',
        verbForm: v,
      })
      const obj = attachDetailed(f.ko, '을/를').form
      return {
        ko: `저는 ${g.full} ${obj} ${v}.`,
        koMasked: `저는 ${g.masked} ${obj} ${v}.`,
        de: `Ich gebe ${dat(p)} ${acc(f)}.`,
        blanks: [g.blank],
        verbs: ['주다'],
        explanation: `Bei Personen als Empfänger steht 에게/한테 (nie 에).`,
      }
    },
  },
  {
    id: 'tpl-c-animal-01',
    set: 'C',
    topic: 'particles',
    format: 'gap',
    targetKey: '에게/한테',
    slots: [{ key: 'a', category: 'animal' }],
    verbs: ['주다'],
    render: ({ slots }) => {
      const a = slots.a
      const v = conjInf('주다')
      const g = gapAttach(a.ko, '한테', {
        accepted: ['에게'],
        contextKind: 'living_recipient',
        verbLemma: '주다',
        verbForm: v,
      })
      const obj = attachDetailed('물', '을/를').form
      return {
        ko: `${g.full} ${obj} ${v}.`,
        koMasked: `${g.masked} ${obj} ${v}.`,
        de: `Ich gebe ${dat(a)} Wasser.`,
        blanks: [g.blank],
        verbs: ['주다'],
        explanation: `Tiere sind Lebewesen -> 한테 (oder 에게).`,
      }
    },
  },
  {
    id: 'tpl-c-animal-02',
    set: 'C',
    topic: 'particles',
    format: 'gap',
    targetKey: '에게/한테',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'a', category: 'animal' },
    ],
    verbs: ['주다'],
    render: ({ slots }) => {
      const p = slots.p
      const a = slots.a
      const subj = attachDetailed(p.ko, '이/가').form
      const v = conjInf('주다')
      const g = gapAttach(a.ko, '한테', {
        accepted: ['에게'],
        contextKind: 'living_recipient',
        verbLemma: '주다',
        verbForm: v,
      })
      return {
        ko: `${subj} ${g.full} 밥을 ${v}.`,
        koMasked: `${subj} ${g.masked} 밥을 ${v}.`,
        de: `${cap(nom(p))} gibt ${dat(a)} Futter.`,
        blanks: [g.blank],
        verbs: ['주다'],
        explanation: `Für Tiere als Empfänger nutzt man 한테 oder 에게.`,
      }
    },
  },
  {
    id: 'tpl-c-kke-01',
    set: 'C',
    topic: 'particles',
    format: 'gap',
    targetKey: '께',
    slots: [
      { key: 'h', category: 'person_honorific' },
      { key: 'b', category: 'book', trait: 'write' },
    ],
    verbs: ['드리다'],
    render: ({ slots }) => {
      const h = slots.h
      const b = slots.b
      const v = conjInf('드리다')
      const g = gapAttach(h.ko, '께', {
        contextKind: 'honorific_recipient',
        verbLemma: '드리다',
        verbForm: v,
      })
      const obj = attachDetailed(b.ko, '을/를').form
      return {
        ko: `저는 ${g.full} ${obj} 보내 ${v}.`,
        koMasked: `저는 ${g.masked} ${obj} 보내 ${v}.`,
        de: `Ich schicke ${dat(h)} (höflich) ${acc(b)}.`,
        blanks: [g.blank],
        verbs: ['드리다'],
        explanation: `Respektspersonen (${h.ko}) + 드려요 verlangen die Honorativ-Partikel 께.`,
      }
    },
  },
  {
    id: 'tpl-c-kke-02',
    set: 'C',
    topic: 'particles',
    format: 'gap',
    targetKey: '께',
    slots: [{ key: 'h', category: 'person_honorific' }],
    verbs: ['드리다'],
    render: ({ slots }) => {
      const h = slots.h
      const v = conjInf('드리다')
      const g = gapAttach(h.ko, '께', {
        contextKind: 'honorific_recipient',
        verbLemma: '드리다',
        verbForm: v,
      })
      return {
        ko: `저는 ${g.full} 선물을 ${v}.`,
        koMasked: `저는 ${g.masked} 선물을 ${v}.`,
        de: `Ich überreiche ${dat(h)} ein Geschenk.`,
        blanks: [g.blank],
        verbs: ['드리다'],
        explanation: `선물을 드려요 + Respektsperson -> 께.`,
      }
    },
  },
  {
    id: 'tpl-c-place-contrast-01',
    set: 'C',
    topic: 'particles',
    format: 'gap',
    targetKey: '에',
    slots: [
      { key: 'pl', category: 'place_dest' },
      { key: 'b', category: 'book', trait: 'write' },
    ],
    verbs: ['보내다'],
    render: ({ slots }) => {
      const pl = slots.pl
      const b = slots.b
      const v = conjInf('보내다')
      const g = gapAttach(pl.ko, '에', {
        contextKind: 'place_dest',
        verbLemma: '보내다',
        verbForm: v,
      })
      const obj = attachDetailed(b.ko, '을/를').form
      return {
        ko: `저는 ${g.full} ${obj} ${v}.`,
        koMasked: `저는 ${g.masked} ${obj} ${v}.`,
        de: `Ich schicke ${acc(b)} ${dest(pl)}.`,
        blanks: [g.blank],
        verbs: ['보내다'],
        explanation: `${pl.ko} ist ein Ort/Gebäude, kein Lebewesen -> 에 (nicht 에게).`,
      }
    },
  },
  {
    id: 'tpl-c-ui-01',
    set: 'C',
    topic: 'particles',
    format: 'gap',
    targetKey: '의',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'b', category: 'book' },
    ],
    verbs: ['이다'],
    render: ({ slots }) => {
      const p = slots.p
      const b = slots.b
      const g = gapAttach(p.ko, '의', { contextKind: 'possession', verbLemma: '이다' })
      const cop = attachDetailed(b.ko, '이에요/예요').form
      return {
        ko: `이것은 ${g.full} ${cop}.`,
        koMasked: `이것은 ${g.masked} ${cop}.`,
        de: `Das hier ist ${nom(b)} ${gen(p)}.`,
        blanks: [g.blank],
        verbs: ['이다'],
        explanation: `Besitz zwischen zwei Nomen wird mit 의 verbunden.`,
      }
    },
  },
  {
    id: 'tpl-c-ui-02',
    set: 'C',
    topic: 'particles',
    format: 'gap',
    targetKey: '의',
    slots: [
      { key: 'h', category: 'person_honorific' },
      { key: 'c', category: 'clothing' },
    ],
    verbs: ['예쁘다'],
    render: ({ slots }) => {
      const h = slots.h
      const c = slots.c
      const g = gapAttach(h.ko, '의', { contextKind: 'possession', verbLemma: '예쁘다' })
      const subj = attachDetailed(c.ko, '은/는').form
      const v = conjInf('예쁘다')
      return {
        ko: `${g.full} ${subj} 정말 ${v}.`,
        koMasked: `${g.masked} ${subj} 정말 ${v}.`,
        de: `${cap(nom(c))} ${gen(h)} ist wirklich hübsch.`,
        blanks: [g.blank],
        verbs: ['예쁘다'],
        explanation: `${h.ko}의 ${c.ko} = Besitzer + 의 + Besitz.`,
      }
    },
  },
  {
    id: 'tpl-c-ui-contract-01',
    set: 'C',
    topic: 'particles',
    format: 'gap',
    targetKey: '의',
    slots: [{ key: 'p', category: 'person' }],
    verbs: ['이다'],
    render: ({ slots }) => {
      const p = slots.p
      const g = gapAttach('저', '의', { contextKind: 'possession', verbLemma: '이다' })
      const cop = attachDetailed(p.ko, '이에요/예요').form
      return {
        ko: `이 사람은 ${g.full} ${cop}.`,
        koMasked: `이 사람은 ${g.masked} ${cop}.`,
        de: `Diese Person ist mein(e) ${stripArticle(nom(p))}.`,
        blanks: [g.blank],
        verbs: ['이다'],
        explanation: `저 + 의 zieht sich immer zur Kurzform 제 zusammen.`,
      }
    },
  },
  {
    id: 'tpl-c-ui-contract-02',
    set: 'C',
    topic: 'particles',
    format: 'gap',
    targetKey: '의',
    slots: [{ key: 'c', category: 'clothing' }],
    verbs: ['있다'],
    render: ({ slots }) => {
      const c = slots.c
      const g = gapAttach('나', '의', { contextKind: 'possession', verbLemma: '있다' })
      const subj = attachDetailed(c.ko, '이/가').form
      const v = conjInf('있다')
      return {
        ko: `${g.full} ${subj} 방에 ${v}.`,
        koMasked: `${g.masked} ${subj} 방에 ${v}.`,
        de: `Mein(e) ${stripArticle(nom(c))} ist im Zimmer.`,
        blanks: [g.blank],
        verbs: ['있다'],
        explanation: `나 + 의 verschmilzt zu 내 („mein“).`,
      }
    },
  },
  {
    id: 'tpl-c-tr-01',
    set: 'C',
    topic: 'particles',
    format: 'translate',
    targetKey: '에게/한테',
    slots: [
      { key: 'p', category: 'person', trait: 'close' },
      { key: 'b', category: 'book', trait: 'write' },
    ],
    verbs: ['보내다'],
    render: ({ slots }) => {
      const p = slots.p
      const b = slots.b
      const ko = `저는 ${attachDetailed(p.ko, '에게').form} ${attachDetailed(b.ko, '을/를').form} ${conjInf('보내다')}.`
      return {
        ko,
        koMasked: '(___)',
        de: `Ich schicke ${dat(p)} ${acc(b)}.`,
        deHint: `저 · ${p.ko} · ${b.ko} · 보내다`,
        blanks: [{ noun: '', particle: '에게', answer: ko, contextKind: 'living_recipient', verbLemma: '보내다' }],
        verbs: ['보내다'],
        explanation: `저는 + ${p.ko}에게 (oder 한테) + ${b.ko}을/를 + 보내요.`,
      }
    },
  },

  // --------------------------------------------------------------------------
  // THEMA 2d: Aufzählung & Logik Set D (과/와/하고 vs. 도 vs. 만) – 12 Schablonen
  // --------------------------------------------------------------------------
  {
    id: 'tpl-d-gwa-01',
    set: 'D',
    topic: 'particles',
    format: 'gap',
    targetKey: '과/와',
    slots: [
      { key: 'f1', category: 'food' },
      { key: 'f2', category: 'food', distinctFrom: ['f1'] },
    ],
    verbs: ['사다'],
    render: ({ slots }) => {
      const f1 = slots.f1
      const f2 = slots.f2
      const v = conjInf('사다')
      const g = gapAttach(f1.ko, '과/와', {
        accepted: ['하고'],
        contextKind: 'addition',
        verbLemma: '사다',
        verbForm: v,
      })
      const obj = attachDetailed(f2.ko, '을/를').form
      return {
        ko: `마트에서 ${g.full} ${obj} ${v}.`,
        koMasked: `마트에서 ${g.masked} ${obj} ${v}.`,
        de: `Im Supermarkt kaufe ich ${acc(f1)} und ${acc(f2)}.`,
        blanks: [g.blank],
        verbs: ['사다'],
        explanation: `과/와 nach Auslaut von ${f1.ko}: ${g.full} (alternativ 하고).`,
      }
    },
  },
  {
    id: 'tpl-d-gwa-02',
    set: 'D',
    topic: 'particles',
    format: 'gap',
    targetKey: '과/와',
    slots: [
      { key: 'd1', category: 'drink' },
      { key: 'd2', category: 'drink', distinctFrom: ['d1'] },
    ],
    verbs: ['마시다'],
    render: ({ slots }) => {
      const d1 = slots.d1
      const d2 = slots.d2
      const v = conjInf('마시다')
      const g = gapAttach(d1.ko, '과/와', {
        accepted: ['하고'],
        contextKind: 'addition',
        verbLemma: '마시다',
        verbForm: v,
      })
      const obj = attachDetailed(d2.ko, '을/를').form
      return {
        ko: `카페에서 ${g.full} ${obj} ${v}.`,
        koMasked: `카페에서 ${g.masked} ${obj} ${v}.`,
        de: `Im Café trinke ich ${acc(d1)} und ${acc(d2)}.`,
        blanks: [g.blank],
        verbs: ['마시다'],
        explanation: `${d1.ko} ${hasBatchim(d1.ko) ? 'mit 받침 -> 과' : 'ohne 받침 -> 와'} (auch 하고).`,
      }
    },
  },
  {
    id: 'tpl-d-gwa-with-01',
    set: 'D',
    topic: 'particles',
    format: 'gap',
    targetKey: '과/와',
    slots: [
      { key: 'p', category: 'person', trait: 'close' },
      { key: 'pl', category: 'place_action', activity: '공부하다' },
    ],
    verbs: ['공부하다'],
    render: ({ slots }) => {
      const p = slots.p
      const pl = slots.pl
      const v = conjInf('공부하다')
      const g = gapAttach(p.ko, '과/와', {
        accepted: ['하고'],
        contextKind: 'addition',
        verbLemma: '공부하다',
        verbForm: v,
      })
      const locPl = attachDetailed(pl.ko, '에서').form
      return {
        ko: `${g.full} 같이 ${locPl} ${v}.`,
        koMasked: `${g.masked} 같이 ${locPl} ${v}.`,
        de: `Ich lerne zusammen mit ${dat(p)} ${loc(pl)}.`,
        blanks: [g.blank],
        verbs: ['공부하다'],
        explanation: `Mit 같이 bedeutet 과/와 (oder 하고) „zusammen mit“.`,
      }
    },
  },
  {
    id: 'tpl-d-do-pair-01',
    set: 'D',
    topic: 'particles',
    format: 'pair',
    targetKey: '도',
    slots: [
      { key: 'd1', category: 'drink' },
      { key: 'd2', category: 'drink', distinctFrom: ['d1'] },
    ],
    verbs: ['좋아하다'],
    render: ({ slots }) => {
      const d1 = slots.d1
      const d2 = slots.d2
      const v = conjInf('좋아하다')
      const o1 = attachDetailed(d1.ko, '을/를').form
      const g2 = gapAttach(d2.ko, '도', { contextKind: 'addition', verbLemma: '좋아하다', verbForm: v })
      return {
        ko: `저는 ${o1} ${v}. ${g2.full} ${v}.`,
        koMasked: `저는 ${o1} ${v}. ${g2.masked} ${v}.`,
        de: `Ich mag ${acc(d1)}. ${cap(acc(d2))} mag ich auch.`,
        blanks: [g2.blank],
        verbs: ['좋아하다'],
        explanation: `Dieselbe Aussage für ein zweites Element -> 도 („auch“) ersetzt 을/를.`,
      }
    },
  },
  {
    id: 'tpl-d-do-pair-02',
    set: 'D',
    topic: 'particles',
    format: 'pair',
    targetKey: '도',
    slots: [
      { key: 'p1', category: 'person' },
      { key: 'p2', category: 'person', distinctFrom: ['p1'] },
    ],
    verbs: ['이다'],
    render: ({ slots }) => {
      const p1 = slots.p1
      const p2 = slots.p2
      const s1 = attachDetailed(p1.ko, '은/는').form
      const g2 = gapAttach(p2.ko, '도', { contextKind: 'addition', verbLemma: '이다' })
      return {
        ko: `${s1} 학생이에요. ${g2.full} 학생이에요.`,
        koMasked: `${s1} 학생이에요. ${g2.masked} 학생이에요.`,
        de: `${cap(nom(p1))} ist Student(in). ${cap(nom(p2))} ist auch Student(in).`,
        blanks: [g2.blank],
        verbs: ['이다'],
        explanation: `도 („auch“) ersetzt 은/는 bzw. 이/가.`,
      }
    },
  },
  {
    id: 'tpl-d-do-pair-03',
    set: 'D',
    topic: 'particles',
    format: 'pair',
    targetKey: '도',
    slots: [
      { key: 'f1', category: 'food' },
      { key: 'f2', category: 'food', distinctFrom: ['f1'] },
    ],
    verbs: ['맛있다'],
    render: ({ slots }) => {
      const f1 = slots.f1
      const f2 = slots.f2
      const v = conjInf('맛있다')
      const s1 = attachDetailed(f1.ko, '은/는').form
      const g2 = gapAttach(f2.ko, '도', { contextKind: 'addition', verbLemma: '맛있다', verbForm: v })
      return {
        ko: `${s1} ${v}. 그리고 ${g2.full} ${v}.`,
        koMasked: `${s1} ${v}. 그리고 ${g2.masked} ${v}.`,
        de: `${cap(nom(f1))} ist lecker. Und ${nom(f2)} ist auch lecker.`,
        blanks: [g2.blank],
        verbs: ['맛있다'],
        explanation: `Beide Speisen sind lecker -> Zusatz 도 („auch“).`,
      }
    },
  },
  {
    id: 'tpl-d-man-pair-01',
    set: 'D',
    topic: 'particles',
    format: 'pair',
    targetKey: '만',
    slots: [
      { key: 'd1', category: 'drink' },
      { key: 'd2', category: 'drink', distinctFrom: ['d1'] },
      { key: 'd3', category: 'drink', distinctFrom: ['d1', 'd2'] },
    ],
    verbs: ['마시다'],
    render: ({ slots }) => {
      const d1 = slots.d1
      const d2 = slots.d2
      const d3 = slots.d3
      const v = conjInf('마시다')
      const negV = conjNeg('마시다', 'an')
      const n1 = attachDetailed(d1.ko, '도').form
      const n2 = attachDetailed(d2.ko, '도').form
      const g3 = gapAttach(d3.ko, '만', { contextKind: 'exclusion', verbLemma: '마시다', verbForm: v })
      return {
        ko: `${n1} ${n2} ${negV}. ${g3.full} ${v}.`,
        koMasked: `${n1} ${n2} ${negV}. ${g3.masked} ${v}.`,
        de: `Ich trinke weder ${acc(d1)} noch ${acc(d2)}. Ich trinke nur ${acc(d3)}.`,
        blanks: [g3.blank],
        verbs: ['마시다'],
        explanation: `Nach „weder … noch …“ folgt die Einschränkung mit 만 („nur“).`,
      }
    },
  },
  {
    id: 'tpl-d-man-pair-02',
    set: 'D',
    topic: 'particles',
    format: 'pair',
    targetKey: '만',
    slots: [
      { key: 'f1', category: 'food' },
      { key: 'f2', category: 'food', distinctFrom: ['f1'] },
      { key: 'f3', category: 'food', distinctFrom: ['f1', 'f2'] },
    ],
    verbs: ['좋아하다'],
    render: ({ slots }) => {
      const f1 = slots.f1
      const f2 = slots.f2
      const f3 = slots.f3
      const v = conjInf('좋아하다')
      const negV = conjNeg('좋아하다', 'an')
      const n1 = attachDetailed(f1.ko, '도').form
      const n2 = attachDetailed(f2.ko, '도').form
      const g3 = gapAttach(f3.ko, '만', { contextKind: 'exclusion', verbLemma: '좋아하다', verbForm: v })
      return {
        ko: `${n1} ${n2} ${negV}. ${g3.full} ${v}.`,
        koMasked: `${n1} ${n2} ${negV}. ${g3.masked} ${v}.`,
        de: `Ich mag weder ${acc(f1)} noch ${acc(f2)}. Ich mag nur ${acc(f3)}.`,
        blanks: [g3.blank],
        verbs: ['좋아하다'],
        explanation: `Ausschluss nach doppelter Verneinung -> 만 („nur“).`,
      }
    },
  },
  {
    id: 'tpl-d-man-pair-03',
    set: 'D',
    topic: 'particles',
    format: 'pair',
    targetKey: '만',
    slots: [{ key: 'f', category: 'food' }],
    verbs: ['없다', '먹다'],
    render: ({ slots }) => {
      const f = slots.f
      const vNo = conjInf('없다')
      const vEat = conjInf('먹다')
      const g = gapAttach(f.ko, '만', { contextKind: 'exclusion', verbLemma: '먹다', verbForm: vEat })
      return {
        ko: `시간이 ${vNo}. 그냥 ${g.full} ${vEat}.`,
        koMasked: `시간이 ${vNo}. 그냥 ${g.masked} ${vEat}.`,
        de: `Ich habe keine Zeit. Ich esse einfach nur ${acc(f)}.`,
        blanks: [g.blank],
        verbs: ['없다', '먹다'],
        explanation: `Zeitmangel begründet eine Einschränkung -> 만 („nur“).`,
      }
    },
  },
  {
    id: 'tpl-d-eun-pair-01',
    set: 'D',
    topic: 'particles',
    format: 'pair',
    targetKey: '은/는',
    slots: [
      { key: 'm1', category: 'media', trait: 'music_genre' },
      { key: 'm2', category: 'media', trait: 'music_genre', distinctFrom: ['m1'] },
    ],
    verbs: ['듣다'],
    render: ({ slots }) => {
      const m1 = slots.m1
      const m2 = slots.m2
      const v = conjInf('듣다')
      const negV = conjNeg('듣다', 'an')
      const s1 = attachDetailed(m1.ko, '은/는').form
      const g2 = gapAttach(m2.ko, '은/는', { contextKind: 'contrast', verbLemma: '듣다', verbForm: negV })
      return {
        ko: `저는 ${s1} ${v}. 그렇지만 ${g2.full} ${negV}.`,
        koMasked: `저는 ${s1} ${v}. 그렇지만 ${g2.masked} ${negV}.`,
        de: `${cap(acc(m1))} höre ich. Aber ${acc(m2)} höre ich nicht.`,
        blanks: [g2.blank],
        verbs: ['듣다'],
        explanation: `Im Gegensatz zu 도 („auch“) und 만 („nur“) markiert 은/는 den Kontrast.`,
      }
    },
  },
  {
    id: 'tpl-d-dlg-01',
    set: 'D',
    topic: 'particles',
    format: 'dialogue',
    targetKey: '만',
    slots: [
      { key: 'd1', category: 'drink' },
      { key: 'd2', category: 'drink', distinctFrom: ['d1'] },
    ],
    verbs: ['마시다'],
    render: ({ slots }) => {
      const d1 = slots.d1
      const d2 = slots.d2
      const v = conjInf('마시다')
      const o1 = attachDetailed(d1.ko, '도').form
      const g2 = gapAttach(d2.ko, '만', { contextKind: 'exclusion', verbLemma: '마시다', verbForm: v })
      return {
        ko: `가: ${o1} ${v}? 나: 아니요, 저는 ${g2.full} ${v}.`,
        koMasked: `가: ${o1} ${v}? 나: 아니요, 저는 ${g2.masked} ${v}.`,
        de: `A: Trinkst du auch ${acc(d1)}? B: Nein, ich trinke nur ${acc(d2)}.`,
        blanks: [g2.blank],
        verbs: ['마시다'],
        explanation: `아니요 leitet die Einschränkung auf ein einzelnes Getränk ein -> 만.`,
      }
    },
  },
  {
    id: 'tpl-d-tr-01',
    set: 'D',
    topic: 'particles',
    format: 'translate',
    targetKey: '도',
    slots: [
      { key: 'd1', category: 'drink' },
      { key: 'd2', category: 'drink', distinctFrom: ['d1'] },
    ],
    verbs: ['마시다'],
    render: ({ slots }) => {
      const d1 = slots.d1
      const d2 = slots.d2
      const v = conjInf('마시다')
      const ko = `저는 ${attachDetailed(d1.ko, '도').form} ${v}.`
      return {
        ko,
        koMasked: '(___)',
        de: `Ich trinke auch ${acc(d1)} (nicht nur ${acc(d2)}).`,
        deHint: `저 · ${d1.ko} · 도 · 마시다`,
        blanks: [{ noun: '', particle: '도', answer: ko, contextKind: 'addition', verbLemma: '마시다' }],
        verbs: ['마시다'],
        explanation: `저는 ${d1.ko}도 마셔요 (도 ersetzt 을/를).`,
      }
    },
  },

  // --------------------------------------------------------------------------
  // THEMA 6: Verneinung Set E (안 vs. 못 vs. -지 않다 / -지 못하다) – 10 Schablonen
  // --------------------------------------------------------------------------
  {
    id: 'tpl-e-an-adj-01',
    set: 'E',
    topic: 'negation',
    format: 'gap',
    targetKey: '안',
    slots: [
      { key: 'c', category: 'clothing' },
      { key: 'adj', category: 'adj_price' },
    ],
    verbs: ['싸다', '비싸다'],
    render: ({ slots }) => {
      const c = slots.c
      const adj = slots.adj
      const subj = attachDetailed(c.ko, '이/가').form
      const posV = conjInf(adj.ko)
      return {
        ko: `이 ${subj} 안 ${posV}.`,
        koMasked: `이 ${subj} (___) ${posV}.`,
        de: `${cap(nom(c))} hier ist nicht ${adjDe(adj.ko)}.`,
        blanks: [{ noun: '', particle: '안', answer: '안', contextKind: 'negation_choice', verbLemma: adj.ko, verbForm: posV }],
        verbs: [adj.ko],
        explanation: `${adj.ko} ist ein Adjektiv (Zustand) – Adjektive stehen immer mit 안, niemals mit 못.`,
      }
    },
  },
  {
    id: 'tpl-e-an-adj-02',
    set: 'E',
    topic: 'negation',
    format: 'gap',
    targetKey: '안',
    slots: [{ key: 'adj', category: 'adj_weather' }],
    verbs: ['춥다', '덥다', '따뜻하다', '시원하다'],
    render: ({ slots }) => {
      const adj = slots.adj
      const posV = conjInf(adj.ko)
      return {
        ko: `오늘 날씨가 안 ${posV}.`,
        koMasked: `오늘 날씨가 (___) ${posV}.`,
        de: `Heute ist das Wetter nicht ${adjDe(adj.ko)}.`,
        blanks: [{ noun: '', particle: '안', answer: '안', contextKind: 'negation_choice', verbLemma: adj.ko, verbForm: posV }],
        verbs: [adj.ko],
        explanation: `Wetter-Adjektive (${adj.ko}) werden mit 안 verneint.`,
      }
    },
  },
  {
    id: 'tpl-e-an-choice-01',
    set: 'E',
    topic: 'negation',
    format: 'gap',
    targetKey: '안',
    slots: [{ key: 'f', category: 'food' }],
    verbs: ['먹다'],
    render: ({ slots }) => {
      const f = slots.f
      const obj = attachDetailed(f.ko, '을/를').form
      const posV = conjInf('먹다')
      return {
        ko: `저는 보통 ${obj} 안 ${posV}.`,
        koMasked: `저는 보통 ${obj} (___) ${posV}.`,
        de: `Ich esse normalerweise kein(e) ${stripArticle(acc(f))}.`,
        blanks: [{ noun: '', particle: '안', answer: '안', contextKind: 'negation_choice', verbLemma: '먹다', verbForm: posV }],
        verbs: ['먹다'],
        explanation: `보통 („normalerweise“) beschreibt eine Gewohnheit/Entscheidung -> 안.`,
      }
    },
  },
  {
    id: 'tpl-e-mot-01',
    set: 'E',
    topic: 'negation',
    format: 'gap',
    targetKey: '못',
    slots: [{ key: 'pl', category: 'place_dest' }],
    verbs: ['가다'],
    render: ({ slots }) => {
      const pl = slots.pl
      const destPl = attachDetailed(pl.ko, '에').form
      const posV = conjInf('가다')
      return {
        ko: `시간이 없어서 ${destPl} 못 ${posV}.`,
        koMasked: `시간이 없어서 ${destPl} (___) ${posV}.`,
        de: `Weil ich keine Zeit habe, kann ich nicht ${dest(pl)} gehen.`,
        blanks: [{ noun: '', particle: '못', answer: '못', contextKind: 'negation_ability', verbLemma: '가다', verbForm: posV }],
        verbs: ['가다'],
        explanation: `시간이 없어서 („weil ich keine Zeit habe“) ist ein äußeres Hindernis -> 못 („nicht können“).`,
      }
    },
  },
  {
    id: 'tpl-e-mot-02',
    set: 'E',
    topic: 'negation',
    format: 'gap',
    targetKey: '못',
    slots: [{ key: 'f', category: 'food', trait: 'spicy' }],
    verbs: ['먹다'],
    render: ({ slots }) => {
      const f = slots.f
      const subj = attachDetailed(f.ko, '이/가').form
      const posV = conjInf('먹다')
      return {
        ko: `${subj} 너무 매워서 못 ${posV}.`,
        koMasked: `${subj} 너무 매워서 (___) ${posV}.`,
        de: `${cap(nom(f))} ist zu scharf, deshalb kann ich es nicht essen.`,
        blanks: [{ noun: '', particle: '못', answer: '못', contextKind: 'negation_ability', verbLemma: '먹다', verbForm: posV }],
        verbs: ['먹다'],
        explanation: `너무 매워서 nennt den Grund der Unmöglichkeit -> 못.`,
      }
    },
  },
  {
    id: 'tpl-e-mot-03',
    set: 'E',
    topic: 'negation',
    format: 'gap',
    targetKey: '못',
    slots: [{ key: 'p', category: 'person', trait: 'close' }],
    verbs: ['만나다'],
    render: ({ slots }) => {
      const p = slots.p
      const obj = attachDetailed(p.ko, '을/를').form
      const posV = conjInf('만나다')
      return {
        ko: `오늘 너무 바빠서 ${obj} 못 ${posV}.`,
        koMasked: `오늘 너무 바빠서 ${obj} (___) ${posV}.`,
        de: `Weil ich heute zu beschäftigt bin, kann ich ${acc(p)} nicht treffen.`,
        blanks: [{ noun: '', particle: '못', answer: '못', contextKind: 'negation_ability', verbLemma: '만나다', verbForm: posV }],
        verbs: ['만나다'],
        explanation: `바빠서 zeigt fehlende Möglichkeit -> 못.`,
      }
    },
  },
  {
    id: 'tpl-e-ji-anta-01',
    set: 'E',
    topic: 'negation',
    format: 'gap',
    targetKey: '-지 않다',
    slots: [
      { key: 'f', category: 'food' },
      { key: 'adj', category: 'adj_taste' },
    ],
    verbs: ['맛있다', '맵다'],
    render: ({ slots }) => {
      const f = slots.f
      const adj = slots.adj
      const subj = attachDetailed(f.ko, '은/는').form
      const fullNeg = conjNeg(adj.ko, 'ji-anta')
      const stem = adj.ko.slice(0, -1)
      const tail = fullNeg.slice(stem.length + 2) // '않아요'
      return {
        ko: `${subj} ${fullNeg}.`,
        koMasked: `${subj} ${stem}지 (___).`,
        de: `${cap(nom(f))} ist nicht ${adjDe(adj.ko)}.`,
        blanks: [{ noun: '', particle: '-지 않다', answer: tail, contextKind: 'negation_choice', verbLemma: adj.ko, verbForm: fullNeg }],
        verbs: [adj.ko],
        explanation: `Lange Verneinung bei Adjektiven: Stamm + -지 않아요 (${fullNeg}).`,
      }
    },
  },
  {
    id: 'tpl-e-ji-mot-01',
    set: 'E',
    topic: 'negation',
    format: 'gap',
    targetKey: '-지 못하다',
    slots: [{ key: 'b', category: 'book', trait: 'read' }],
    verbs: ['읽다'],
    render: ({ slots }) => {
      const b = slots.b
      const obj = attachDetailed(b.ko, '을/를').form
      const fullNeg = conjNeg('읽다', 'ji-mot')
      const tail = fullNeg.slice('읽지 '.length) // '못해요'
      return {
        ko: `시간이 없어서 ${obj} ${fullNeg}.`,
        koMasked: `시간이 없어서 ${obj} 읽지 (___).`,
        de: `Weil ich keine Zeit habe, kann ich ${acc(b)} nicht lesen.`,
        blanks: [{ noun: '', particle: '-지 못하다', answer: tail, contextKind: 'negation_ability', verbLemma: '읽다', verbForm: fullNeg }],
        verbs: ['읽다'],
        explanation: `Lange Unmöglichkeits-Verneinung bei Verben: Stamm + -지 못해요.`,
      }
    },
  },
  {
    id: 'tpl-e-dlg-01',
    set: 'E',
    topic: 'negation',
    format: 'dialogue',
    targetKey: '안',
    slots: [{ key: 'd', category: 'drink' }],
    verbs: ['마시다'],
    render: ({ slots }) => {
      const d = slots.d
      const obj = attachDetailed(d.ko, '을/를').form
      const posV = conjInf('마시다')
      return {
        ko: `가: ${obj} ${posV}? 나: 아니요, 저는 ${obj} 안 ${posV}.`,
        koMasked: `가: ${obj} ${posV}? 나: 아니요, 저는 ${obj} (___) ${posV}.`,
        de: `A: Trinkst du ${acc(d)}? B: Nein, ich trinke kein(e) ${stripArticle(acc(d))}.`,
        blanks: [{ noun: '', particle: '안', answer: '안', contextKind: 'negation_choice', verbLemma: '마시다', verbForm: posV }],
        verbs: ['마시다'],
        explanation: `Ohne Hindernis verneint man im Dialog mit 안.`,
      }
    },
  },
  {
    id: 'tpl-e-tr-01',
    set: 'E',
    topic: 'negation',
    format: 'translate',
    targetKey: '못',
    slots: [{ key: 'pl', category: 'place_dest' }],
    verbs: ['가다'],
    render: ({ slots }) => {
      const pl = slots.pl
      const ko = `오늘 ${attachDetailed(pl.ko, '에').form} 못 ${conjInf('가다')}.`
      return {
        ko,
        koMasked: '(___)',
        de: `Heute kann ich nicht ${dest(pl)} gehen.`,
        deHint: `오늘 · ${pl.ko} · 못 · 가다`,
        blanks: [{ noun: '', particle: '못', answer: ko, contextKind: 'negation_ability', verbLemma: '가다' }],
        verbs: ['가다'],
        explanation: `오늘 ${pl.ko}에 못 가요 (못 steht direkt vor dem Verb).`,
      }
    },
  },

  // --------------------------------------------------------------------------
  // THEMA 3, 4, 5, 7: Zeit-, Höflichkeits- & Unregelmäßige (Set F) – 30 Schablonen
  // --------------------------------------------------------------------------
  // --- Thema 3: Präsens & Unregelmäßige (ㅂ/ㄷ/ㅡ/ㄹ) ---
  {
    id: 'tpl-f-irreg-p-01',
    set: 'F',
    topic: 'present_irregular',
    format: 'gap',
    targetKey: 'present_irreg',
    slots: [{ key: 'adj', category: 'adj_weather' }],
    verbs: ['춥다', '덥다'],
    render: ({ slots }) => {
      const adj = slots.adj
      const form = conjInf(adj.ko)
      return {
        ko: `오늘 날씨가 정말 ${form}.`,
        koMasked: `오늘 날씨가 정말 (___).`,
        de: `Heute ist das Wetter wirklich ${adjDe(adj.ko)}.`,
        deHint: adj.ko,
        blanks: [{ noun: '', particle: 'present_irreg', answer: form, contextKind: 'state', verbLemma: adj.ko, verbForm: form }],
        verbs: [adj.ko],
        explanation: `${adj.ko} -> ${form} (Präsens informell).`,
      }
    },
  },
  {
    id: 'tpl-f-irreg-p-02',
    set: 'F',
    topic: 'present_irregular',
    format: 'gap',
    targetKey: 'present_irreg',
    slots: [{ key: 'f', category: 'food', trait: 'spicy' }],
    verbs: ['맵다'],
    render: ({ slots }) => {
      const f = slots.f
      const subj = attachDetailed(f.ko, '이/가').form
      const form = conjInf('맵다')
      return {
        ko: `${subj} 조금 ${form}.`,
        koMasked: `${subj} 조금 (___).`,
        de: `${cap(nom(f))} ist etwas scharf.`,
        deHint: '맵다',
        blanks: [{ noun: '', particle: 'present_irreg', answer: form, contextKind: 'state', verbLemma: '맵다', verbForm: form }],
        verbs: ['맵다'],
        explanation: `맵다 ist ㅂ-unregelmäßig: ㅂ -> 우 + 어요 -> 매워요.`,
      }
    },
  },
  {
    id: 'tpl-f-irreg-d-01',
    set: 'F',
    topic: 'present_irregular',
    format: 'gap',
    targetKey: 'present_irreg',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'm', category: 'media', trait: 'listen' },
    ],
    verbs: ['듣다'],
    render: ({ slots }) => {
      const p = slots.p
      const m = slots.m
      const subj = attachDetailed(p.ko, '이/가').form
      const obj = attachDetailed(m.ko, '을/를').form
      const form = conjInf('듣다')
      return {
        ko: `${subj} ${obj} ${form}.`,
        koMasked: `${subj} ${obj} (___).`,
        de: `${cap(nom(p))} hört ${acc(m)}.`,
        deHint: '듣다',
        blanks: [{ noun: '', particle: 'present_irreg', answer: form, contextKind: 'action', verbLemma: '듣다', verbForm: form }],
        verbs: ['듣다'],
        explanation: `듣다 ist ㄷ-unregelmäßig: ㄷ wird vor Vokal zu ㄹ -> 들어요.`,
      }
    },
  },
  {
    id: 'tpl-f-irreg-d-02',
    set: 'F',
    topic: 'present_irregular',
    format: 'gap',
    targetKey: 'present_irreg',
    slots: [{ key: 'p', category: 'person' }],
    verbs: ['걷다'],
    render: ({ slots }) => {
      const p = slots.p
      const subj = attachDetailed(p.ko, '이/가').form
      const form = conjInf('걷다')
      return {
        ko: `${subj} 공원에서 ${form}.`,
        koMasked: `${subj} 공원에서 (___).`,
        de: `${cap(nom(p))} geht im Park zu Fuß.`,
        deHint: '걷다',
        blanks: [{ noun: '', particle: 'present_irreg', answer: form, contextKind: 'action', verbLemma: '걷다', verbForm: form }],
        verbs: ['걷다'],
        explanation: `걷다 ist ㄷ-unregelmäßig: 걷 + 어요 -> 걸어요.`,
      }
    },
  },
  {
    id: 'tpl-f-irreg-eu-01',
    set: 'F',
    topic: 'present_irregular',
    format: 'gap',
    targetKey: 'present_irreg',
    slots: [{ key: 'b', category: 'book', trait: 'write' }],
    verbs: ['쓰다'],
    render: ({ slots }) => {
      const b = slots.b
      const obj = attachDetailed(b.ko, '을/를').form
      const form = conjInf('쓰다')
      return {
        ko: `저는 지금 ${obj} ${form}.`,
        koMasked: `저는 지금 ${obj} (___).`,
        de: `Ich schreibe jetzt ${acc(b)}.`,
        deHint: '쓰다',
        blanks: [{ noun: '', particle: 'present_irreg', answer: form, contextKind: 'action', verbLemma: '쓰다', verbForm: form }],
        verbs: ['쓰다'],
        explanation: `쓰다 verliert ㅡ vor -어요 -> 써요.`,
      }
    },
  },
  {
    id: 'tpl-f-irreg-eu-02',
    set: 'F',
    topic: 'present_irregular',
    format: 'gap',
    targetKey: 'present_irreg',
    slots: [{ key: 'p', category: 'person' }],
    verbs: ['바쁘다'],
    render: ({ slots }) => {
      const p = slots.p
      const subj = attachDetailed(p.ko, '은/는').form
      const form = conjInf('바쁘다')
      return {
        ko: `요즘 ${subj} 아주 ${form}.`,
        koMasked: `요즘 ${subj} 아주 (___).`,
        de: `Zurzeit ist ${nom(p)} sehr beschäftigt.`,
        deHint: '바쁘다',
        blanks: [{ noun: '', particle: 'present_irreg', answer: form, contextKind: 'state', verbLemma: '바쁘다', verbForm: form }],
        verbs: ['바쁘다'],
        explanation: `바쁘다 -> ㅡ fällt aus, Stammvokal ㅏ verlangt -아요 -> 바빠요.`,
      }
    },
  },
  {
    id: 'tpl-f-irreg-l-01',
    set: 'F',
    topic: 'present_irregular',
    format: 'gap',
    targetKey: 'present_irreg',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'city', category: 'city' },
    ],
    verbs: ['살다'],
    render: ({ slots }) => {
      const p = slots.p
      const city = slots.city
      const subj = attachDetailed(p.ko, '은/는').form
      const locC = attachDetailed(city.ko, '에').form
      const form = conjInf('살다')
      return {
        ko: `${subj} ${locC} ${form}.`,
        koMasked: `${subj} ${locC} (___).`,
        de: `${cap(nom(p))} wohnt ${loc(city)}.`,
        deHint: '살다',
        blanks: [{ noun: '', particle: 'present_irreg', answer: form, contextKind: 'state', verbLemma: '살다', verbForm: form }],
        verbs: ['살다'],
        explanation: `Vor -아요 bleibt ㄹ erhalten -> 살아요.`,
      }
    },
  },
  {
    id: 'tpl-f-irreg-l-02',
    set: 'F',
    topic: 'present_irregular',
    format: 'gap',
    targetKey: 'present_irreg',
    slots: [{ key: 'f', category: 'food' }],
    verbs: ['만들다'],
    render: ({ slots }) => {
      const f = slots.f
      const obj = attachDetailed(f.ko, '을/를').form
      const form = conjInf('만들다')
      return {
        ko: `우리는 집에서 ${obj} ${form}.`,
        koMasked: `우리는 집에서 ${obj} (___).`,
        de: `Wir machen zu Hause ${acc(f)}.`,
        deHint: '만들다',
        blanks: [{ noun: '', particle: 'present_irreg', answer: form, contextKind: 'action', verbLemma: '만들다', verbForm: form }],
        verbs: ['만들다'],
        explanation: `만들다 + 어요 -> 만들어요.`,
      }
    },
  },

  // --- Thema 4: Formelle Höflichkeit (-습니다/-ㅂ니다) ---
  {
    id: 'tpl-f-formal-01',
    set: 'F',
    topic: 'formal',
    format: 'gap',
    targetKey: 'formal',
    slots: [{ key: 'pl', category: 'place_dest' }],
    verbs: ['가다'],
    render: ({ slots }) => {
      const pl = slots.pl
      const destPl = attachDetailed(pl.ko, '에').form
      const form = conjFormal('가다')
      return {
        ko: `저는 지금 ${destPl} ${form}.`,
        koMasked: `저는 지금 ${destPl} (___).`,
        de: `Ich gehe jetzt ${dest(pl)} (formell).`,
        deHint: '가다 (formell)',
        blanks: [{ noun: '', particle: 'formal', answer: form, contextKind: 'place_dest', verbLemma: '가다', verbForm: form }],
        verbs: ['가다'],
        explanation: `Stamm 가- hat kein 받침 -> -ㅂ니다 -> 갑니다.`,
      }
    },
  },
  {
    id: 'tpl-f-formal-02',
    set: 'F',
    topic: 'formal',
    format: 'gap',
    targetKey: 'formal',
    slots: [{ key: 'f', category: 'food' }],
    verbs: ['먹다'],
    render: ({ slots }) => {
      const f = slots.f
      const obj = attachDetailed(f.ko, '을/를').form
      const form = conjFormal('먹다')
      return {
        ko: `저는 ${obj} ${form}.`,
        koMasked: `저는 ${obj} (___).`,
        de: `Ich esse ${acc(f)} (formell).`,
        deHint: '먹다 (formell)',
        blanks: [{ noun: '', particle: 'formal', answer: form, contextKind: 'action', verbLemma: '먹다', verbForm: form }],
        verbs: ['먹다'],
        explanation: `Stamm 먹- hat 받침 ㄱ -> -습니다 -> 먹습니다.`,
      }
    },
  },
  {
    id: 'tpl-f-formal-03',
    set: 'F',
    topic: 'formal',
    format: 'gap',
    targetKey: 'formal',
    slots: [{ key: 'city', category: 'city' }],
    verbs: ['살다'],
    render: ({ slots }) => {
      const city = slots.city
      const locC = attachDetailed(city.ko, '에').form
      const form = conjFormal('살다')
      return {
        ko: `저는 ${locC} ${form}.`,
        koMasked: `저는 ${locC} (___).`,
        de: `Ich wohne ${loc(city)} (formell).`,
        deHint: '살다 (formell)',
        blanks: [{ noun: '', particle: 'formal', answer: form, contextKind: 'state', verbLemma: '살다', verbForm: form }],
        verbs: ['살다'],
        explanation: `Bei 살다 fällt ㄹ vor -ㅂ니다 aus -> 삽니다.`,
      }
    },
  },
  {
    id: 'tpl-f-formal-04',
    set: 'F',
    topic: 'formal',
    format: 'dialogue',
    targetKey: 'formal',
    slots: [{ key: 'd', category: 'drink' }],
    verbs: ['마시다'],
    render: ({ slots }) => {
      const d = slots.d
      const obj = attachDetailed(d.ko, '을/를').form
      const qForm = conjFormal('마시다', true)
      const aForm = conjFormal('마시다', false)
      return {
        ko: `가: ${obj} ${qForm}? 나: 네, ${obj} ${aForm}.`,
        koMasked: `가: ${obj} ${qForm}? 나: 네, ${obj} (___).`,
        de: `A: Trinken Sie ${acc(d)}? B: Ja, ich trinke ${acc(d)} (formell).`,
        deHint: '마시다 (formell)',
        blanks: [{ noun: '', particle: 'formal', answer: aForm, contextKind: 'action', verbLemma: '마시다', verbForm: aForm }],
        verbs: ['마시다'],
        explanation: `Formelle Frage -ㅂ니까 -> formelle Antwort -ㅂ니다 (${aForm}).`,
      }
    },
  },
  {
    id: 'tpl-f-formal-05',
    set: 'F',
    topic: 'formal',
    format: 'gap',
    targetKey: 'formal',
    slots: [{ key: 'b', category: 'book', trait: 'read' }],
    verbs: ['읽다'],
    render: ({ slots }) => {
      const b = slots.b
      const obj = attachDetailed(b.ko, '을/를').form
      const form = conjFormal('읽다')
      return {
        ko: `도서관에서 ${obj} ${form}.`,
        koMasked: `도서관에서 ${obj} (___).`,
        de: `Ich lese in der Bibliothek ${acc(b)} (formell).`,
        deHint: '읽다 (formell)',
        blanks: [{ noun: '', particle: 'formal', answer: form, contextKind: 'action', verbLemma: '읽다', verbForm: form }],
        verbs: ['읽다'],
        explanation: `읽다 hat 받침 -> 읽습니다.`,
      }
    },
  },
  {
    id: 'tpl-f-formal-06',
    set: 'F',
    topic: 'formal',
    format: 'gap',
    targetKey: 'formal',
    slots: [{ key: 'pl', category: 'place_action', activity: '공부하다' }],
    verbs: ['공부하다'],
    render: ({ slots }) => {
      const pl = slots.pl
      const locPl = attachDetailed(pl.ko, '에서').form
      const form = conjFormal('공부하다')
      return {
        ko: `오늘 ${locPl} ${form}.`,
        koMasked: `오늘 ${locPl} (___).`,
        de: `Heute lerne ich ${loc(pl)} (formell).`,
        deHint: '공부하다 (formell)',
        blanks: [{ noun: '', particle: 'formal', answer: form, contextKind: 'place_action', verbLemma: '공부하다', verbForm: form }],
        verbs: ['공부하다'],
        explanation: `공부하다 + -ㅂ니다 -> 공부합니다.`,
      }
    },
  },

  // --- Thema 5: Honorativ (-(으)세요 / Sonderverben) ---
  {
    id: 'tpl-f-hon-01',
    set: 'F',
    topic: 'honorific',
    format: 'gap',
    targetKey: 'honorific',
    slots: [
      { key: 'h', category: 'person_honorific' },
      { key: 'd', category: 'drink' },
    ],
    verbs: ['마시다'],
    render: ({ slots }) => {
      const h = slots.h
      const d = slots.d
      const obj = attachDetailed(d.ko, '을/를').form
      const form = conjHon('마시다', 'present', 'informal')
      return {
        ko: `${h.ko}께서 ${obj} ${form}.`,
        koMasked: `${h.ko}께서 ${obj} (___).`,
        de: `${cap(nom(h))} trinkt ${acc(d)} (Honorativ).`,
        deHint: '마시다 (Honorativ)',
        blanks: [{ noun: '', particle: 'honorific', answer: form, contextKind: 'honorific_recipient', verbLemma: '마시다', verbForm: form }],
        verbs: ['마시다'],
        explanation: `Für Respektspersonen ersetzt 드시다 das Verb 마시다 -> 드세요.`,
      }
    },
  },
  {
    id: 'tpl-f-hon-02',
    set: 'F',
    topic: 'honorific',
    format: 'gap',
    targetKey: 'honorific',
    slots: [
      { key: 'h', category: 'person_honorific' },
      { key: 'f', category: 'food' },
    ],
    verbs: ['먹다'],
    render: ({ slots }) => {
      const h = slots.h
      const f = slots.f
      const obj = attachDetailed(f.ko, '을/를').form
      const form = conjHon('먹다', 'present', 'informal')
      return {
        ko: `${h.ko}께서 ${obj} ${form}.`,
        koMasked: `${h.ko}께서 ${obj} (___).`,
        de: `${cap(nom(h))} isst ${acc(f)} (Honorativ).`,
        deHint: '먹다 (Honorativ)',
        blanks: [{ noun: '', particle: 'honorific', answer: form, contextKind: 'honorific_recipient', verbLemma: '먹다', verbForm: form }],
        verbs: ['먹다'],
        explanation: `Honorativ-Sonderverb für 먹다 ist 드시다 -> 드세요.`,
      }
    },
  },
  {
    id: 'tpl-f-hon-03',
    set: 'F',
    topic: 'honorific',
    format: 'gap',
    targetKey: 'honorific',
    slots: [
      { key: 'h', category: 'person_honorific' },
      { key: 'pl', category: 'place_dest' },
    ],
    verbs: ['있다'],
    render: ({ slots }) => {
      const h = slots.h
      const pl = slots.pl
      const locPl = attachDetailed(pl.ko, '에').form
      const form = conjHon('있다', 'present', 'informal')
      return {
        ko: `${h.ko}께서 ${locPl} ${form}.`,
        koMasked: `${h.ko}께서 ${locPl} (___).`,
        de: `${cap(nom(h))} ist ${loc(pl)} (Honorativ).`,
        deHint: '있다 (Honorativ)',
        blanks: [{ noun: '', particle: 'honorific', answer: form, contextKind: 'honorific_recipient', verbLemma: '있다', verbForm: form }],
        verbs: ['있다'],
        explanation: `Anwesenheit einer Respektsperson: 있다 -> 계시다 -> 계세요.`,
      }
    },
  },
  {
    id: 'tpl-f-hon-04',
    set: 'F',
    topic: 'honorific',
    format: 'gap',
    targetKey: 'honorific',
    slots: [{ key: 'h', category: 'person_honorific' }],
    verbs: ['자다'],
    render: ({ slots }) => {
      const h = slots.h
      const form = conjHon('자다', 'present', 'informal')
      return {
        ko: `${h.ko}께서 방에서 ${form}.`,
        koMasked: `${h.ko}께서 방에서 (___).`,
        de: `${cap(nom(h))} schläft im Zimmer (Honorativ).`,
        deHint: '자다 (Honorativ)',
        blanks: [{ noun: '', particle: 'honorific', answer: form, contextKind: 'honorific_recipient', verbLemma: '자다', verbForm: form }],
        verbs: ['자다'],
        explanation: `Honorativ-Sonderverb für 자다: 주무시다 -> 주무세요.`,
      }
    },
  },
  {
    id: 'tpl-f-hon-05',
    set: 'F',
    topic: 'honorific',
    format: 'gap',
    targetKey: 'honorific',
    slots: [
      { key: 'h', category: 'person_honorific' },
      { key: 'city', category: 'city' },
    ],
    verbs: ['살다'],
    render: ({ slots }) => {
      const h = slots.h
      const city = slots.city
      const locC = attachDetailed(city.ko, '에').form
      const form = conjHon('살다', 'present', 'informal')
      return {
        ko: `${h.ko}께서 ${locC} ${form}.`,
        koMasked: `${h.ko}께서 ${locC} (___).`,
        de: `${cap(nom(h))} wohnt ${loc(city)} (Honorativ).`,
        deHint: '살다 (Honorativ)',
        blanks: [{ noun: '', particle: 'honorific', answer: form, contextKind: 'honorific_recipient', verbLemma: '살다', verbForm: form }],
        verbs: ['살다'],
        explanation: `ㄹ-Wegfall vor -세요: 살다 -> 사세요 (nicht 살으세요).`,
      }
    },
  },
  {
    id: 'tpl-f-hon-06',
    set: 'F',
    topic: 'honorific',
    format: 'gap',
    targetKey: 'honorific',
    slots: [
      { key: 'h', category: 'person_honorific' },
      { key: 'm', category: 'media', trait: 'listen' },
    ],
    verbs: ['듣다'],
    render: ({ slots }) => {
      const h = slots.h
      const m = slots.m
      const obj = attachDetailed(m.ko, '을/를').form
      const form = conjHon('듣다', 'present', 'informal')
      return {
        ko: `${h.ko}께서 ${obj} ${form}.`,
        koMasked: `${h.ko}께서 ${obj} (___).`,
        de: `${cap(nom(h))} hört ${acc(m)} (Honorativ).`,
        deHint: '듣다 (Honorativ)',
        blanks: [{ noun: '', particle: 'honorific', answer: form, contextKind: 'honorific_recipient', verbLemma: '듣다', verbForm: form }],
        verbs: ['듣다'],
        explanation: `ㄷ-unregelmäßig vor -(으)세요: 듣 + 으세요 -> 들으세요.`,
      }
    },
  },
  {
    id: 'tpl-f-hon-07',
    set: 'F',
    topic: 'honorific',
    format: 'gap',
    targetKey: 'honorific',
    slots: [
      { key: 'h', category: 'person_honorific' },
      { key: 'b', category: 'book', trait: 'read' },
    ],
    verbs: ['읽다'],
    render: ({ slots }) => {
      const h = slots.h
      const b = slots.b
      const obj = attachDetailed(b.ko, '을/를').form
      const form = conjHon('읽다', 'present', 'informal')
      return {
        ko: `${h.ko}께서 ${obj} ${form}.`,
        koMasked: `${h.ko}께서 ${obj} (___).`,
        de: `${cap(nom(h))} liest ${acc(b)} (Honorativ).`,
        deHint: '읽다 (Honorativ)',
        blanks: [{ noun: '', particle: 'honorific', answer: form, contextKind: 'honorific_recipient', verbLemma: '읽다', verbForm: form }],
        verbs: ['읽다'],
        explanation: `Stamm 읽- mit 받침 -> 읽으세요.`,
      }
    },
  },
  {
    id: 'tpl-f-hon-past-01',
    set: 'F',
    topic: 'honorific',
    format: 'gap',
    targetKey: 'honorific',
    slots: [
      { key: 'h', category: 'person_honorific' },
      { key: 'f', category: 'food' },
    ],
    verbs: ['먹다'],
    render: ({ slots }) => {
      const h = slots.h
      const f = slots.f
      const obj = attachDetailed(f.ko, '을/를').form
      const form = conjHon('먹다', 'past', 'informal')
      return {
        ko: `어제 ${h.ko}께서 ${obj} ${form}.`,
        koMasked: `어제 ${h.ko}께서 ${obj} (___).`,
        de: `Gestern hat ${nom(h)} ${acc(f)} gegessen (Honorativ).`,
        deHint: '먹다 (Honorativ Vergangenheit)',
        blanks: [{ noun: '', particle: 'honorific', answer: form, contextKind: 'honorific_recipient', verbLemma: '먹다', verbForm: form }],
        verbs: ['먹다'],
        explanation: `드시다 in der Vergangenheit: 드셨어요.`,
      }
    },
  },

  // --- Thema 7: Vergangenheit ---
  {
    id: 'tpl-f-past-01',
    set: 'F',
    topic: 'past',
    format: 'gap',
    targetKey: 'past',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'pl', category: 'place_dest' },
    ],
    verbs: ['가다'],
    render: ({ slots }) => {
      const p = slots.p
      const pl = slots.pl
      const subj = attachDetailed(p.ko, '이/가').form
      const destPl = attachDetailed(pl.ko, '에').form
      const form = conjPastInf('가다')
      return {
        ko: `어제 ${subj} ${destPl} ${form}.`,
        koMasked: `어제 ${subj} ${destPl} (___).`,
        de: `Gestern ist ${nom(p)} ${dest(pl)} gegangen.`,
        deHint: '가다 (Vergangenheit)',
        blanks: [{ noun: '', particle: 'past', answer: form, contextKind: 'place_dest', verbLemma: '가다', verbForm: form }],
        verbs: ['가다'],
        explanation: `어제 („gestern“) verlangt Vergangenheit: 가다 -> 갔어요.`,
      }
    },
  },
  {
    id: 'tpl-f-past-02',
    set: 'F',
    topic: 'past',
    format: 'gap',
    targetKey: 'past',
    slots: [{ key: 'f', category: 'food' }],
    verbs: ['먹다'],
    render: ({ slots }) => {
      const f = slots.f
      const obj = attachDetailed(f.ko, '을/를').form
      const form = conjPastInf('먹다')
      return {
        ko: `어제 저녁에 ${obj} ${form}.`,
        koMasked: `어제 저녁에 ${obj} (___).`,
        de: `Gestern Abend habe ich ${acc(f)} gegessen.`,
        deHint: '먹다 (Vergangenheit)',
        blanks: [{ noun: '', particle: 'past', answer: form, contextKind: 'action', verbLemma: '먹다', verbForm: form }],
        verbs: ['먹다'],
        explanation: `먹다 (dunkler Vokal ㅓ) + 었어요 -> 먹었어요.`,
      }
    },
  },
  {
    id: 'tpl-f-past-03',
    set: 'F',
    topic: 'past',
    format: 'gap',
    targetKey: 'past',
    slots: [{ key: 'd', category: 'drink' }],
    verbs: ['마시다'],
    render: ({ slots }) => {
      const d = slots.d
      const obj = attachDetailed(d.ko, '을/를').form
      const form = conjPastInf('마시다')
      return {
        ko: `어제 카페에서 ${obj} ${form}.`,
        koMasked: `어제 카페에서 ${obj} (___).`,
        de: `Gestern habe ich im Café ${acc(d)} getrunken.`,
        deHint: '마시다 (Vergangenheit)',
        blanks: [{ noun: '', particle: 'past', answer: form, contextKind: 'action', verbLemma: '마시다', verbForm: form }],
        verbs: ['마시다'],
        explanation: `마시 + 었어요 -> 마셨어요.`,
      }
    },
  },
  {
    id: 'tpl-f-past-04',
    set: 'F',
    topic: 'past',
    format: 'gap',
    targetKey: 'past',
    slots: [{ key: 'adj', category: 'adj_weather' }],
    verbs: ['춥다', '덥다'],
    render: ({ slots }) => {
      const adj = slots.adj
      const form = conjPastInf(adj.ko)
      return {
        ko: `어제 날씨가 정말 ${form}.`,
        koMasked: `어제 날씨가 정말 (___).`,
        de: `Gestern war das Wetter wirklich ${adjDe(adj.ko)}.`,
        deHint: `${adj.ko} (Vergangenheit)`,
        blanks: [{ noun: '', particle: 'past', answer: form, contextKind: 'state', verbLemma: adj.ko, verbForm: form }],
        verbs: [adj.ko],
        explanation: `${adj.ko} -> ${form} (Vergangenheit).`,
      }
    },
  },
  {
    id: 'tpl-f-past-05',
    set: 'F',
    topic: 'past',
    format: 'gap',
    targetKey: 'past',
    slots: [{ key: 'm', category: 'media', trait: 'listen' }],
    verbs: ['듣다'],
    render: ({ slots }) => {
      const m = slots.m
      const obj = attachDetailed(m.ko, '을/를').form
      const form = conjPastInf('듣다')
      return {
        ko: `어제 집에서 ${obj} ${form}.`,
        koMasked: `어제 집에서 ${obj} (___).`,
        de: `Gestern habe ich zu Hause ${acc(m)} gehört.`,
        deHint: '듣다 (Vergangenheit)',
        blanks: [{ noun: '', particle: 'past', answer: form, contextKind: 'action', verbLemma: '듣다', verbForm: form }],
        verbs: ['듣다'],
        explanation: `듣다 (ㄷ-unregelmäßig) in der Vergangenheit -> 들었어요.`,
      }
    },
  },
  {
    id: 'tpl-f-past-06',
    set: 'F',
    topic: 'past',
    format: 'gap',
    targetKey: 'past',
    slots: [{ key: 'pl', category: 'place_action', activity: '공부하다' }],
    verbs: ['공부하다'],
    render: ({ slots }) => {
      const pl = slots.pl
      const locPl = attachDetailed(pl.ko, '에서').form
      const form = conjugate('공부하다', { tense: 'past', style: 'formal', honorific: false }).form
      return {
        ko: `어제 ${locPl} ${form}.`,
        koMasked: `어제 ${locPl} (___).`,
        de: `Gestern habe ich ${loc(pl)} gelernt (formell).`,
        deHint: '공부하다 (formell, Vergangenheit)',
        blanks: [{ noun: '', particle: 'past', answer: form, contextKind: 'place_action', verbLemma: '공부하다', verbForm: form }],
        verbs: ['공부하다'],
        explanation: `Formelle Vergangenheit von 공부하다: 공부했습니다.`,
      }
    },
  },
  {
    id: 'tpl-f-past-ida-01',
    set: 'F',
    topic: 'past',
    format: 'gap',
    targetKey: 'past',
    slots: [{ key: 't', category: 'time_e' }],
    verbs: ['이다'],
    render: ({ slots }) => {
      const t = slots.t
      const form = conjPastInf('이다', t.ko)
      return {
        ko: `어제는 ${t.ko}${form}.`,
        koMasked: `어제는 ${t.ko}(___).`,
        de: `Gestern war ${t.de}.`,
        deHint: '이다 (Vergangenheit)',
        blanks: [{ noun: t.ko, particle: '이었어요/였어요', answer: form, contextKind: 'copula', verbLemma: '이다', verbForm: form }],
        verbs: ['이다'],
        explanation: `${t.ko} ${hasBatchim(t.ko) ? 'mit 받침 -> 이었어요' : 'ohne 받침 -> 였어요'}.`,
      }
    },
  },
  {
    id: 'tpl-f-past-dlg-01',
    set: 'F',
    topic: 'past',
    format: 'dialogue',
    targetKey: 'past',
    slots: [{ key: 'm', category: 'media', trait: 'watch' }],
    verbs: ['보다'],
    render: ({ slots }) => {
      const m = slots.m
      const obj = attachDetailed(m.ko, '을/를').form
      const form = conjPastInf('보다')
      return {
        ko: `가: 어제 뭐 했어요? 나: 집에서 ${obj} ${form}.`,
        koMasked: `가: 어제 뭐 했어요? 나: 집에서 ${obj} (___).`,
        de: `A: Was hast du gestern gemacht? B: Ich habe zu Hause ${acc(m)} geschaut.`,
        deHint: '보다 (Vergangenheit)',
        blanks: [{ noun: '', particle: 'past', answer: form, contextKind: 'action', verbLemma: '보다', verbForm: form }],
        verbs: ['보다'],
        explanation: `보다 in der Vergangenheit: 보 + 았어요 -> 봤어요.`,
      }
    },
  },

  // --------------------------------------------------------------------------
  // THEMA 8 & 9: Komparativ/Superlativ & Fragewörter (Set G) – 18 Schablonen
  // --------------------------------------------------------------------------
  // --- Thema 8: Komparativ (보다, 더, 훨씬 더) & Superlativ (제일, 가장, 중에서) ---
  {
    id: 'tpl-g-comp-01',
    set: 'G',
    topic: 'comparison',
    format: 'gap',
    targetKey: 'comparison',
    slots: [
      { key: 'd1', category: 'drink' },
      { key: 'd2', category: 'drink', distinctFrom: ['d1'] },
    ],
    verbs: ['좋아하다'],
    render: ({ slots }) => {
      const d1 = slots.d1
      const d2 = slots.d2
      const obj1 = attachDetailed(d1.ko, '을/를').form
      const g2 = gapAttach(d2.ko, '보다', { contextKind: 'comparison', verbLemma: '좋아하다' })
      const v = conjInf('좋아하다')
      return {
        ko: `저는 ${g2.full} ${obj1} 더 ${v}.`,
        koMasked: `저는 ${g2.masked} ${obj1} 더 ${v}.`,
        de: `Ich mag ${acc(d1)} lieber als ${acc(d2)}.`,
        blanks: [g2.blank],
        verbs: ['좋아하다'],
        explanation: `Beim Vergleich steht 보다 („als“) hinter dem Vergleichsobjekt (${g2.full}), das Hauptobjekt steht mit 을/를 (${obj1}).`,
      }
    },
  },
  {
    id: 'tpl-g-comp-02',
    set: 'G',
    topic: 'comparison',
    format: 'gap',
    targetKey: 'comparison',
    slots: [
      { key: 'f1', category: 'food' },
      { key: 'f2', category: 'food', distinctFrom: ['f1'] },
    ],
    verbs: ['맛있다'],
    render: ({ slots }) => {
      const f1 = slots.f1
      const f2 = slots.f2
      const s1 = attachDetailed(f1.ko, '이/가').form
      const g2 = gapAttach(f2.ko, '보다', { contextKind: 'comparison', verbLemma: '맛있다' })
      const v = conjInf('맛있다')
      return {
        ko: `${s1} ${g2.full} 훨씬 더 ${v}.`,
        koMasked: `${s1} ${g2.masked} 훨씬 더 ${v}.`,
        de: `${cap(nom(f1))} ist noch viel leckerer als ${nom(f2)}.`,
        blanks: [g2.blank],
        verbs: ['맛있다'],
        explanation: `„noch viel … als“ wird mit 보다 + 훨씬 더 gebildet.`,
      }
    },
  },
  {
    id: 'tpl-g-comp-03',
    set: 'G',
    topic: 'comparison',
    format: 'gap',
    targetKey: 'comparison',
    slots: [
      { key: 'c1', category: 'clothing' },
      { key: 'c2', category: 'clothing', distinctFrom: ['c1'] },
    ],
    verbs: ['비싸다'],
    render: ({ slots }) => {
      const c1 = slots.c1
      const c2 = slots.c2
      const s1 = attachDetailed(c1.ko, '이/가').form
      const g2 = gapAttach(c2.ko, '보다', { contextKind: 'comparison', verbLemma: '비싸다' })
      const v = conjInf('비싸다')
      return {
        ko: `${s1} ${g2.full} 더 ${v}.`,
        koMasked: `${s1} ${g2.masked} 더 ${v}.`,
        de: `${cap(nom(c1))} ist teurer als ${nom(c2)}.`,
        blanks: [g2.blank],
        verbs: ['비싸다'],
        explanation: `A이/가 B보다 더 … = „A ist …er als B“.`,
      }
    },
  },
  {
    id: 'tpl-g-comp-04',
    set: 'G',
    topic: 'comparison',
    format: 'gap',
    targetKey: 'comparison',
    slots: [
      { key: 'city1', category: 'city' },
      { key: 'city2', category: 'city', distinctFrom: ['city1'] },
    ],
    verbs: ['크다'],
    render: ({ slots }) => {
      const city1 = slots.city1
      const city2 = slots.city2
      const s1 = attachDetailed(city1.ko, '이/가').form
      const g2 = gapAttach(city2.ko, '보다', { contextKind: 'comparison', verbLemma: '크다' })
      const v = conjInf('크다')
      return {
        ko: `${s1} ${g2.full} 더 ${v}.`,
        koMasked: `${s1} ${g2.masked} 더 ${v}.`,
        de: `${city1.de} ist größer als ${city2.de}.`,
        blanks: [g2.blank],
        verbs: ['크다'],
        explanation: `Der Vergleichsort bekommt 보다 -> ${g2.full}.`,
      }
    },
  },
  {
    id: 'tpl-g-super-01',
    set: 'G',
    topic: 'comparison',
    format: 'gap',
    targetKey: 'comparison',
    slots: [{ key: 'f', category: 'food' }],
    verbs: ['좋아하다'],
    render: ({ slots }) => {
      const f = slots.f
      const obj = attachDetailed(f.ko, '을/를').form
      const v = conjInf('좋아하다')
      return {
        ko: `저는 한국 음식 중에서 ${obj} 제일 ${v}.`,
        koMasked: `저는 한국 음식 중에서 ${obj} (___) ${v}.`,
        de: `Von koreanischem Essen mag ich ${acc(f)} am liebsten.`,
        blanks: [{ noun: '', particle: '제일', answer: '제일', accepted: ['가장'], contextKind: 'comparison', verbLemma: '좋아하다' }],
        verbs: ['좋아하다'],
        explanation: `Superlativ („am liebsten/besten“): 중에서 … 제일 (oder 가장).`,
      }
    },
  },
  {
    id: 'tpl-g-super-02',
    set: 'G',
    topic: 'comparison',
    format: 'gap',
    targetKey: 'comparison',
    slots: [{ key: 'd', category: 'drink' }],
    verbs: ['좋다'],
    render: ({ slots }) => {
      const d = slots.d
      const subj = attachDetailed(d.ko, '이/가').form
      const v = conjInf('좋다')
      return {
        ko: `마실 것 중에서 ${subj} 가장 ${v}.`,
        koMasked: `마실 것 중에서 ${subj} (___) ${v}.`,
        de: `Unter den Getränken gefällt mir ${nom(d)} am besten.`,
        blanks: [{ noun: '', particle: '가장', answer: '가장', accepted: ['제일'], contextKind: 'comparison', verbLemma: '좋다' }],
        verbs: ['좋다'],
        explanation: `Superlativ mit 가장 oder 제일 vor dem Prädikat.`,
      }
    },
  },
  {
    id: 'tpl-g-super-03',
    set: 'G',
    topic: 'comparison',
    format: 'gap',
    targetKey: 'comparison',
    slots: [{ key: 'act', category: 'activity' }],
    verbs: ['재미있다'],
    render: ({ slots }) => {
      const act = slots.act
      const subj = attachDetailed(act.ko, '이/가').form
      const v = conjInf('재미있다')
      return {
        ko: `운동 중에서 ${subj} 제일 ${v}.`,
        koMasked: `운동 중에서 ${subj} (___) ${v}.`,
        de: `Unter den Aktivitäten macht ${nom(act)} am meisten Spaß.`,
        blanks: [{ noun: '', particle: '제일', answer: '제일', accepted: ['가장'], contextKind: 'comparison', verbLemma: '재미있다' }],
        verbs: ['재미있다'],
        explanation: `중에서 + 제일/가장 + Adjektiv drückt den Superlativ aus.`,
      }
    },
  },
  {
    id: 'tpl-g-comp-tr-01',
    set: 'G',
    topic: 'comparison',
    format: 'translate',
    targetKey: 'comparison',
    slots: [
      { key: 'd1', category: 'drink' },
      { key: 'd2', category: 'drink', distinctFrom: ['d1'] },
    ],
    verbs: ['좋아하다'],
    render: ({ slots }) => {
      const d1 = slots.d1
      const d2 = slots.d2
      const ko = `저는 ${attachDetailed(d2.ko, '보다').form} ${attachDetailed(d1.ko, '을/를').form} 더 ${conjInf('좋아하다')}.`
      return {
        ko,
        koMasked: '(___)',
        de: `Ich mag ${acc(d1)} lieber als ${acc(d2)}.`,
        deHint: `저 · ${d2.ko}보다 · ${d1.ko} · 더 · 좋아하다`,
        blanks: [{ noun: '', particle: '보다', answer: ko, contextKind: 'comparison', verbLemma: '좋아하다' }],
        verbs: ['좋아하다'],
        explanation: `저는 ${d2.ko}보다 ${d1.ko}을/를 더 좋아해요.`,
      }
    },
  },

  // --- Thema 9: Fragewörter (누구, 무엇/뭐, 어디, 언제, 어느, 왜, 얼마, 무슨, 몇) ---
  {
    id: 'tpl-g-q-nugu-01',
    set: 'G',
    topic: 'questions',
    format: 'dialogue',
    targetKey: 'question',
    slots: [{ key: 'p', category: 'person' }],
    verbs: ['오다'],
    render: ({ slots }) => {
      const p = slots.p
      const subj = attachDetailed(p.ko, '이/가').form
      const v = conjInf('오다')
      return {
        ko: `가: 누가 ${v}? 나: ${subj} ${v}.`,
        koMasked: `가: (___) ${v}? 나: ${subj} ${v}.`,
        de: `A: Wer kommt? B: ${cap(nom(p))} kommt.`,
        blanks: [{ noun: '누구', particle: '이/가', answer: '누가', contextKind: 'question', verbLemma: '오다', verbForm: v }],
        verbs: ['오다'],
        explanation: `누구 („wer“) + 가 kontrahiert immer zu 누가.`,
      }
    },
  },
  {
    id: 'tpl-g-q-mwo-01',
    set: 'G',
    topic: 'questions',
    format: 'dialogue',
    targetKey: 'question',
    slots: [{ key: 'f', category: 'food' }],
    verbs: ['먹다'],
    render: ({ slots }) => {
      const f = slots.f
      const obj = attachDetailed(f.ko, '을/를').form
      const v = conjInf('먹다')
      return {
        ko: `가: 지금 뭐 ${v}? 나: ${obj} ${v}.`,
        koMasked: `가: 지금 (___) ${v}? 나: ${obj} ${v}.`,
        de: `A: Was isst du gerade? B: Ich esse ${acc(f)}.`,
        blanks: [{ noun: '', particle: '뭐', answer: '뭐', accepted: ['무엇을', '뭐를'], contextKind: 'question', verbLemma: '먹다', verbForm: v }],
        verbs: ['먹다'],
        explanation: `Nach Sachen fragt man mit 뭐 (oder 무엇을).`,
      }
    },
  },
  {
    id: 'tpl-g-q-eodi-01',
    set: 'G',
    topic: 'questions',
    format: 'dialogue',
    targetKey: 'question',
    slots: [{ key: 'pl', category: 'place_dest' }],
    verbs: ['가다'],
    render: ({ slots }) => {
      const pl = slots.pl
      const destPl = attachDetailed(pl.ko, '에').form
      const v = conjInf('가다')
      return {
        ko: `가: 어디에 ${v}? 나: ${destPl} ${v}.`,
        koMasked: `가: (___)에 ${v}? 나: ${destPl} ${v}.`,
        de: `A: Wohin gehst du? B: Ich gehe ${dest(pl)}.`,
        blanks: [{ noun: '', particle: '어디', answer: '어디', contextKind: 'question', verbLemma: '가다', verbForm: v }],
        verbs: ['가다'],
        explanation: `어디 fragt nach dem Ort / Ziel („wo / wohin“).`,
      }
    },
  },
  {
    id: 'tpl-g-q-eonje-01',
    set: 'G',
    topic: 'questions',
    format: 'dialogue',
    targetKey: 'question',
    slots: [
      { key: 'tb', category: 'time_bare', trait: 'present' },
      { key: 'p', category: 'person', trait: 'close' },
    ],
    verbs: ['만나다'],
    render: ({ slots }) => {
      const tb = slots.tb
      const p = slots.p
      const obj = attachDetailed(p.ko, '을/를').form
      const v = conjInf('만나다')
      return {
        ko: `가: 언제 ${obj} ${v}? 나: ${tb.ko} ${v}.`,
        koMasked: `가: (___) ${obj} ${v}? 나: ${tb.ko} ${v}.`,
        de: `A: Wann triffst du ${acc(p)}? B: Ich treffe ${acc(p)} ${loc(tb)}.`,
        blanks: [{ noun: '', particle: '언제', answer: '언제', contextKind: 'question', verbLemma: '만나다', verbForm: v }],
        verbs: ['만나다'],
        explanation: `언제 fragt nach der Zeit („wann“).`,
      }
    },
  },
  {
    id: 'tpl-g-q-eoneu-01',
    set: 'G',
    topic: 'questions',
    format: 'dialogue',
    targetKey: 'question',
    slots: [{ key: 'c', category: 'country' }],
    verbs: ['오다'],
    render: ({ slots }) => {
      const c = slots.c
      const orig = attachDetailed(c.ko, '에서').form
      const v = conjPastInf('오다')
      return {
        ko: `가: 어느 나라에서 ${v}? 나: ${orig} ${v}.`,
        koMasked: `가: (___) 나라에서 ${v}? 나: ${orig} ${v}.`,
        de: `A: Aus welchem Land kommst du? B: Ich komme aus ${c.de}.`,
        blanks: [{ noun: '', particle: '어느', answer: '어느', contextKind: 'question', verbLemma: '오다', verbForm: v }],
        verbs: ['오다'],
        explanation: `Vor einer begrenzten Auswahl (z. B. Land) steht 어느 („welche/s“).`,
      }
    },
  },
  {
    id: 'tpl-g-q-wae-01',
    set: 'G',
    topic: 'questions',
    format: 'dialogue',
    targetKey: 'question',
    slots: [{ key: 'pl', category: 'place_dest' }],
    verbs: ['가다'],
    render: ({ slots }) => {
      const pl = slots.pl
      const destPl = attachDetailed(pl.ko, '에').form
      const v = conjInf('가다')
      return {
        ko: `가: 왜 ${destPl} 안 ${v}? 나: 시간이 없어서 못 ${v}.`,
        koMasked: `가: (___) ${destPl} 안 ${v}? 나: 시간이 없어서 못 ${v}.`,
        de: `A: Warum gehst du nicht ${dest(pl)}? B: Weil ich keine Zeit habe, kann ich nicht gehen.`,
        blanks: [{ noun: '', particle: '왜', answer: '왜', contextKind: 'question', verbLemma: '가다', verbForm: v }],
        verbs: ['가다'],
        explanation: `왜 fragt nach dem Grund („warum“).`,
      }
    },
  },
  {
    id: 'tpl-g-q-eolma-01',
    set: 'G',
    topic: 'questions',
    format: 'dialogue',
    targetKey: 'question',
    slots: [{ key: 'c', category: 'clothing' }],
    verbs: ['이다'],
    render: ({ slots }) => {
      const c = slots.c
      const subj = attachDetailed(c.ko, '은/는').form
      return {
        ko: `가: 이 ${subj} 얼마예요? 나: 만 원이에요.`,
        koMasked: `가: 이 ${subj} (___)예요? 나: 만 원이에요.`,
        de: `A: Wie viel kostet ${nom(c)} hier? B: 10.000 Won.`,
        blanks: [{ noun: '', particle: '얼마', answer: '얼마', contextKind: 'question', verbLemma: '이다' }],
        verbs: ['이다'],
        explanation: `Nach dem Preis fragt man mit 얼마예요?.`,
      }
    },
  },
  {
    id: 'tpl-g-q-museun-01',
    set: 'G',
    topic: 'questions',
    format: 'dialogue',
    targetKey: 'question',
    slots: [{ key: 'm', category: 'media', trait: 'music_genre' }],
    verbs: ['좋아하다'],
    render: ({ slots }) => {
      const m = slots.m
      const obj = attachDetailed(m.ko, '을/를').form
      const v = conjInf('좋아하다')
      return {
        ko: `가: 무슨 음악을 ${v}? 나: ${obj} ${v}.`,
        koMasked: `가: (___) 음악을 ${v}? 나: ${obj} ${v}.`,
        de: `A: Was für Musik magst du? B: Ich mag ${acc(m)}.`,
        blanks: [{ noun: '', particle: '무슨', answer: '무슨', contextKind: 'question', verbLemma: '좋아하다', verbForm: v }],
        verbs: ['좋아하다'],
        explanation: `Vor Nomen für „was für ein / welche(s)“ steht 무슨.`,
      }
    },
  },
  {
    id: 'tpl-g-q-myeot-01',
    set: 'G',
    topic: 'questions',
    format: 'dialogue',
    targetKey: 'question',
    slots: [{ key: 'f', category: 'food' }],
    verbs: ['사다'],
    render: ({ slots }) => {
      const f = slots.f
      const obj = attachDetailed(f.ko, '을/를').form
      const v = conjInf('사다')
      return {
        ko: `가: ${obj} 몇 개 ${v}? 나: 두 개 ${v}.`,
        koMasked: `가: ${obj} (___) 개 ${v}? 나: 두 개 ${v}.`,
        de: `A: Wie viele Stück ${stripArticle(nom(f))} kaufst du? B: Ich kaufe zwei Stück.`,
        blanks: [{ noun: '', particle: '몇', answer: '몇', contextKind: 'question', verbLemma: '사다', verbForm: v }],
        verbs: ['사다'],
        explanation: `Nach der Anzahl vor einem Zählwort (개) fragt man mit 몇.`,
      }
    },
  },
  {
    id: 'tpl-g-q-tr-01',
    set: 'G',
    topic: 'questions',
    format: 'translate',
    targetKey: 'question',
    slots: [{ key: 'pl', category: 'place_dest' }],
    verbs: ['가다'],
    render: ({ slots }) => {
      const pl = slots.pl
      const ko = `언제 ${attachDetailed(pl.ko, '에').form} ${conjInf('가다')}?`
      return {
        ko,
        koMasked: '(___)',
        de: `Wann gehst du ${dest(pl)}?`,
        deHint: `언제 · ${pl.ko} · 가다`,
        blanks: [{ noun: '', particle: '언제', answer: ko, contextKind: 'question', verbLemma: '가다' }],
        verbs: ['가다'],
        explanation: `언제 + ${pl.ko}에 + 가요?`,
      }
    },
  },

  // --------------------------------------------------------------------------
  // Zusätzliche Variationen (über 95 Schablonen für maximale Kombinatorik)
  // --------------------------------------------------------------------------
  {
    id: 'tpl-a-drink-02',
    set: 'A',
    topic: 'particles',
    format: 'gap',
    targetKey: '을/를',
    slots: [
      { key: 'd', category: 'drink' },
      { key: 'pl', category: 'place_action', activity: '마시다' },
    ],
    verbs: ['마시다'],
    render: ({ slots }) => {
      const d = slots.d
      const pl = slots.pl
      const locPl = attachDetailed(pl.ko, '에서').form
      const v = conjInf('마시다')
      const obj = gapAttach(d.ko, '을/를', { contextKind: 'action', verbLemma: '마시다', verbForm: v })
      return {
        ko: `저는 ${locPl} ${obj.full} ${v}.`,
        koMasked: `저는 ${locPl} ${obj.masked} ${v}.`,
        de: `Ich trinke ${loc(pl)} ${acc(d)}.`,
        blanks: [obj.blank],
        verbs: ['마시다'],
        explanation: `마시다 verlangt das Objekt mit 을/를 (${obj.full}).`,
      }
    },
  },
  {
    id: 'tpl-a-food-02',
    set: 'A',
    topic: 'particles',
    format: 'gap',
    targetKey: '을/를',
    slots: [
      { key: 'f', category: 'food' },
      { key: 'pl', category: 'place_action', activity: '먹다' },
    ],
    verbs: ['먹다'],
    render: ({ slots }) => {
      const f = slots.f
      const pl = slots.pl
      const locPl = attachDetailed(pl.ko, '에서').form
      const v = conjInf('먹다')
      const obj = gapAttach(f.ko, '을/를', { contextKind: 'action', verbLemma: '먹다', verbForm: v })
      return {
        ko: `우리는 ${locPl} ${obj.full} ${v}.`,
        koMasked: `우리는 ${locPl} ${obj.masked} ${v}.`,
        de: `Wir essen ${loc(pl)} ${acc(f)}.`,
        blanks: [obj.blank],
        verbs: ['먹다'],
        explanation: `먹다 nimmt das gegessene Gericht mit 을/를.`,
      }
    },
  },
  {
    id: 'tpl-a-activity-01',
    set: 'A',
    topic: 'particles',
    format: 'gap',
    targetKey: '을/를',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'act', category: 'activity' },
    ],
    verbs: ['좋아하다'],
    render: ({ slots }) => {
      const p = slots.p
      const act = slots.act
      const subj = attachDetailed(p.ko, '은/는').form
      const v = conjInf('좋아하다')
      const obj = gapAttach(act.ko, '을/를', { contextKind: 'action', verbLemma: '좋아하다', verbForm: v })
      return {
        ko: `${subj} ${obj.full} ${v}.`,
        koMasked: `${subj} ${obj.masked} ${v}.`,
        de: `${cap(nom(p))} mag ${acc(act)}.`,
        blanks: [obj.blank],
        verbs: ['좋아하다'],
        explanation: `좋아하다 verlangt die Objektpartikel 을/를.`,
      }
    },
  },
  {
    id: 'tpl-a-size-01',
    set: 'A',
    topic: 'particles',
    format: 'gap',
    targetKey: '이/가',
    slots: [
      { key: 'pl', category: 'place_action' },
      { key: 'adj', category: 'adj_size' },
    ],
    verbs: ['크다', '작다'],
    render: ({ slots }) => {
      const pl = slots.pl
      const adj = slots.adj
      const v = conjInf(adj.ko)
      const subj = gapAttach(pl.ko, '이/가', { contextKind: 'state', verbLemma: adj.ko, verbForm: v })
      return {
        ko: `우리 ${subj.full} 아주 ${v}.`,
        koMasked: `우리 ${subj.masked} 아주 ${v}.`,
        de: `Unser(e) ${stripArticle(nom(pl))} ist sehr ${adjDe(adj.ko)}.`,
        blanks: [subj.blank],
        verbs: [adj.ko],
        explanation: `${adj.ko} (Größen-Adjektiv) steht mit 이/가.`,
      }
    },
  },
  {
    id: 'tpl-b-action-04',
    set: 'B',
    topic: 'particles',
    format: 'gap',
    targetKey: '에서',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'pl', category: 'place_action', activity: '마시다' },
      { key: 'd', category: 'drink' },
    ],
    verbs: ['마시다'],
    render: ({ slots }) => {
      const p = slots.p
      const pl = slots.pl
      const d = slots.d
      const subj = attachDetailed(p.ko, '이/가').form
      const v = conjInf('마시다')
      const g = gapAttach(pl.ko, '에서', { contextKind: 'place_action', verbLemma: '마시다', verbForm: v })
      const obj = attachDetailed(d.ko, '을/를').form
      return {
        ko: `${subj} ${g.full} ${obj} ${v}.`,
        koMasked: `${subj} ${g.masked} ${obj} ${v}.`,
        de: `${cap(nom(p))} trinkt ${loc(pl)} ${acc(d)}.`,
        blanks: [g.blank],
        verbs: ['마시다'],
        explanation: `마시다 ist eine aktive Handlung am Ort -> 에서.`,
      }
    },
  },
  {
    id: 'tpl-b-zero-04',
    set: 'B',
    topic: 'particles',
    format: 'gap',
    targetKey: '∅',
    slots: [
      { key: 'tb', category: 'time_bare', trait: 'present' },
      { key: 'p', category: 'person', trait: 'close' },
    ],
    verbs: ['만나다'],
    render: ({ slots }) => {
      const tb = slots.tb
      const p = slots.p
      const v = conjInf('만나다')
      const g = gapAttach(tb.ko, '∅', { contextKind: 'relative_time', verbLemma: '만나다', verbForm: v })
      const obj = attachDetailed(p.ko, '을/를').form
      return {
        ko: `${g.full} ${obj} ${v}.`,
        koMasked: `${g.masked} ${obj} ${v}.`,
        de: `${cap(loc(tb))} treffe ich ${acc(p)}.`,
        blanks: [g.blank],
        verbs: ['만나다'],
        explanation: `${tb.ko} gehört zu den relativen Zeitwörtern ohne Partikel (Ø).`,
      }
    },
  },
  {
    id: 'tpl-c-ege-03',
    set: 'C',
    topic: 'particles',
    format: 'gap',
    targetKey: '에게/한테',
    slots: [
      { key: 'p1', category: 'person' },
      { key: 'p2', category: 'person', trait: 'close', distinctFrom: ['p1'] },
    ],
    verbs: ['가다'],
    render: ({ slots }) => {
      const p1 = slots.p1
      const p2 = slots.p2
      const subj = attachDetailed(p1.ko, '이/가').form
      const v = conjInf('가다')
      const g = gapAttach(p2.ko, '에게', {
        accepted: ['한테'],
        contextKind: 'living_recipient',
        verbLemma: '가다',
        verbForm: v,
      })
      return {
        ko: `${subj} ${g.full} ${v}.`,
        koMasked: `${subj} ${g.masked} ${v}.`,
        de: `${cap(nom(p1))} geht zu ${dat(p2)}.`,
        blanks: [g.blank],
        verbs: ['가다'],
        explanation: `Geht man zu einer Person (nicht zu einem Ort), steht 에게/한테.`,
      }
    },
  },
  {
    id: 'tpl-d-gwa-03',
    set: 'D',
    topic: 'particles',
    format: 'gap',
    targetKey: '과/와',
    slots: [
      { key: 'a1', category: 'animal' },
      { key: 'a2', category: 'animal', distinctFrom: ['a1'] },
    ],
    verbs: ['있다'],
    render: ({ slots }) => {
      const a1 = slots.a1
      const a2 = slots.a2
      const v = conjInf('있다')
      const g = gapAttach(a1.ko, '과/와', {
        accepted: ['하고'],
        contextKind: 'addition',
        verbLemma: '있다',
        verbForm: v,
      })
      const subj2 = attachDetailed(a2.ko, '이/가').form
      return {
        ko: `집에 ${g.full} ${subj2} ${v}.`,
        koMasked: `집에 ${g.masked} ${subj2} ${v}.`,
        de: `Zu Hause gibt es ${acc(a1)} und ${acc(a2)}.`,
        blanks: [g.blank],
        verbs: ['있다'],
        explanation: `${a1.ko} + 과/와 verbindet die beiden Tiere.`,
      }
    },
  },
  {
    id: 'tpl-e-an-adj-03',
    set: 'E',
    topic: 'negation',
    format: 'gap',
    targetKey: '안',
    slots: [
      { key: 'f', category: 'food' },
      { key: 'adj', category: 'adj_taste' },
    ],
    verbs: ['맛있다', '맵다'],
    render: ({ slots }) => {
      const f = slots.f
      const adj = slots.adj
      const subj = attachDetailed(f.ko, '이/가').form
      const posV = conjInf(adj.ko)
      return {
        ko: `${subj} 안 ${posV}.`,
        koMasked: `${subj} (___) ${posV}.`,
        de: `${cap(nom(f))} ist nicht ${adjDe(adj.ko)}.`,
        blanks: [{ noun: '', particle: '안', answer: '안', contextKind: 'negation_choice', verbLemma: adj.ko, verbForm: posV }],
        verbs: [adj.ko],
        explanation: `Bei Adjektiven steht niemals 못, immer 안.`,
      }
    },
  },
  {
    id: 'tpl-e-mot-04',
    set: 'E',
    topic: 'negation',
    format: 'gap',
    targetKey: '못',
    slots: [{ key: 'd', category: 'drink' }],
    verbs: ['마시다'],
    render: ({ slots }) => {
      const d = slots.d
      const obj = attachDetailed(d.ko, '을/를').form
      const posV = conjInf('마시다')
      return {
        ko: `배가 아파서 ${obj} 못 ${posV}.`,
        koMasked: `배가 아파서 ${obj} (___) ${posV}.`,
        de: `Weil mir der Bauch wehtut, kann ich ${acc(d)} nicht trinken.`,
        blanks: [{ noun: '', particle: '못', answer: '못', contextKind: 'negation_ability', verbLemma: '마시다', verbForm: posV }],
        verbs: ['마시다'],
        explanation: `Körperliches Hindernis (배가 아파서) -> 못.`,
      }
    },
  },
  {
    id: 'tpl-f-past-07',
    set: 'F',
    topic: 'past',
    format: 'gap',
    targetKey: 'past',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'b', category: 'book', trait: 'read' },
    ],
    verbs: ['읽다'],
    render: ({ slots }) => {
      const p = slots.p
      const b = slots.b
      const subj = attachDetailed(p.ko, '이/가').form
      const obj = attachDetailed(b.ko, '을/를').form
      const form = conjPastInf('읽다')
      return {
        ko: `어제 ${subj} 도서관에서 ${obj} ${form}.`,
        koMasked: `어제 ${subj} 도서관에서 ${obj} (___).`,
        de: `Gestern hat ${nom(p)} in der Bibliothek ${acc(b)} gelesen.`,
        deHint: '읽다 (Vergangenheit)',
        blanks: [{ noun: '', particle: 'past', answer: form, contextKind: 'action', verbLemma: '읽다', verbForm: form }],
        verbs: ['읽다'],
        explanation: `읽 + 었어요 -> 읽었어요.`,
      }
    },
  },
  {
    id: 'tpl-g-comp-05',
    set: 'G',
    topic: 'comparison',
    format: 'gap',
    targetKey: 'comparison',
    slots: [
      { key: 'country1', category: 'country' },
      { key: 'country2', category: 'country', distinctFrom: ['country1'] },
    ],
    verbs: ['춥다'],
    render: ({ slots }) => {
      const c1 = slots.country1
      const c2 = slots.country2
      const s1 = attachDetailed(c1.ko, '은/는').form
      const g2 = gapAttach(c2.ko, '보다', { contextKind: 'comparison', verbLemma: '춥다' })
      const v = conjInf('춥다')
      return {
        ko: `${s1} 겨울에 ${g2.full} 더 ${v}.`,
        koMasked: `${s1} 겨울에 ${g2.masked} 더 ${v}.`,
        de: `${c1.de} ist im Winter kälter als ${c2.de}.`,
        blanks: [g2.blank],
        verbs: ['춥다'],
        explanation: `Vergleich zwischen zwei Ländern mit 보다 (${g2.full}).`,
      }
    },
  },
  {
    id: 'tpl-b-action-05',
    set: 'B',
    topic: 'particles',
    format: 'gap',
    targetKey: '에서',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'pl', category: 'place_action', activity: '운동하다' },
    ],
    verbs: ['운동하다'],
    render: ({ slots }) => {
      const p = slots.p
      const pl = slots.pl
      const subj = attachDetailed(p.ko, '이/가').form
      const v = conjInf('운동하다')
      const g = gapAttach(pl.ko, '에서', { contextKind: 'place_action', verbLemma: '운동하다', verbForm: v })
      return {
        ko: `${subj} ${g.full} ${v}.`,
        koMasked: `${subj} ${g.masked} ${v}.`,
        de: `${cap(nom(p))} macht ${loc(pl)} Sport.`,
        blanks: [g.blank],
        verbs: ['운동하다'],
        explanation: `운동하다 (Sport machen) ist eine Aktivität am Ort -> 에서.`,
      }
    },
  },
  {
    id: 'tpl-b-action-06',
    set: 'B',
    topic: 'particles',
    format: 'gap',
    targetKey: '에서',
    slots: [
      { key: 'p', category: 'person' },
      { key: 'pl', category: 'place_action', activity: '쇼핑하다' },
    ],
    verbs: ['쇼핑하다'],
    render: ({ slots }) => {
      const p = slots.p
      const pl = slots.pl
      const subj = attachDetailed(p.ko, '은/는').form
      const v = conjInf('쇼핑하다')
      const g = gapAttach(pl.ko, '에서', { contextKind: 'place_action', verbLemma: '쇼핑하다', verbForm: v })
      return {
        ko: `${subj} ${g.full} ${v}.`,
        koMasked: `${subj} ${g.masked} ${v}.`,
        de: `${cap(nom(p))} geht ${loc(pl)} einkaufen.`,
        blanks: [g.blank],
        verbs: ['쇼핑하다'],
        explanation: `쇼핑하다 (einkaufen) ist eine aktive Handlung am Ort -> 에서.`,
      }
    },
  },
]
