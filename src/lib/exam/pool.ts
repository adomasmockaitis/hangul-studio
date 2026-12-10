/**
 * Deterministische Aufgabenbausteine (offline) und Reserve-Pools für freie Aufgaben.
 * Nutzt morphology (conjugate), particles (attach/selectParticle), errorSpotting und soundChanges (pronounce).
 */
import { ERROR_SPOTTING_ITEMS } from '../../data/errorSpotting'
import { conjugate } from '../grammar/morphology'
import { attachDetailed, hasBatchim, selectParticle, type Particle } from '../grammar/particles'
import { pronounce, SOUND_CHANGE_LABELS } from '../hangul/soundChanges'
import type {
  CopulaTask,
  ConjugationFormId,
  ConjugationTask,
  ErrorTask,
  FreeKoTask,
  GapTask,
  NegationTask,
  ParticleTask,
  PronunciationTask,
  TranslateTask,
} from './types'

export type Rnd = () => number

export function shuffle<T>(arr: readonly T[], rnd: Rnd = Math.random): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Zieht n verschiedene Elemente; sind weniger vorhanden, werden Elemente wiederholt (zyklisch) */
export function take<T>(arr: readonly T[], n: number, rnd: Rnd = Math.random): T[] {
  if (!arr.length || n <= 0) return []
  const out: T[] = []
  while (out.length < n) out.push(...shuffle(arr, rnd))
  return out.slice(0, n)
}

/** Aufgaben-ID wird später vom Generator vergeben */
type Draft<T> = Omit<T, 'id' | 'topic'>

// ---------------------------------------------------------------- Partikel-Lückensätze

interface ParticleFrame {
  particle: Particle
  before: string
  nouns: string[]
  after: string
  hint?: string
  /** Weitere akzeptierte Lösungen je Nomen */
  accepted?: (noun: string) => string[]
}

const NULL_HINT = 'Ø = keine Partikel'

export const PARTICLE_FRAMES: ParticleFrame[] = [
  { particle: '이/가', before: '누가 와요? ', nouns: ['친구', '선생님', '동생', '언니', '아버지', '어머니'], after: ' 와요.' },
  { particle: '이/가', before: '오늘은 ', nouns: ['비', '눈'], after: ' 와요.' },
  { particle: '을/를', before: '저는 ', nouns: ['빵', '밥', '김치', '사과', '라면', '피자'], after: ' 먹어요.' },
  { particle: '을/를', before: '제 동생은 ', nouns: ['커피', '물', '주스', '우유', '콜라'], after: ' 마셔요.' },
  {
    particle: '은/는',
    before: '김치는 맛있어요. 그렇지만 ',
    nouns: ['빵', '케이크', '우유', '주스', '피자'],
    after: ' 안 맛있어요.',
    hint: 'Kontrast',
  },
  { particle: '은/는', before: '저는 학생이에요. 제 ', nouns: ['동생', '친구', '언니', '오빠', '형'], after: ' 선생님이에요.', hint: 'Kontrast' },
  {
    particle: '과/와',
    before: '저는 ',
    nouns: ['친구', '언니', '동생', '선생님', '어머니', '형'],
    after: ' 같이 영화를 봐요.',
    accepted: () => ['하고'],
  },
  { particle: '도', before: '저는 한국어를 공부해요. ', nouns: ['영어', '독일어', '일본어', '중국어'], after: ' 공부해요.', hint: 'auch' },
  { particle: '만', before: '저는 ', nouns: ['커피', '물', '주스', '우유'], after: ' 마셔요. 다른 것은 안 마셔요.', hint: 'nur' },
  {
    particle: '에게',
    before: '저는 ',
    nouns: ['친구', '동생', '언니', '오빠'],
    after: ' 이메일을 써요.',
    accepted: () => ['한테'],
  },
  {
    particle: '한테',
    before: '제 동생은 ',
    nouns: ['강아지', '고양이', '친구'],
    after: ' 밥을 줘요.',
    accepted: () => ['에게'],
  },
  { particle: '께', before: '저는 ', nouns: ['선생님', '어머니', '아버지', '할머니'], after: ' 선물을 드려요.' },
  {
    particle: '하고',
    before: '시장에서 ',
    nouns: ['사과', '우유', '커피', '물', '김치'],
    after: ' 빵을 사요.',
    accepted: (n) => [selectParticle(n, '과/와')],
  },
  { particle: '의', before: '이것은 ', nouns: ['선생님', '친구', '어머니', '동생'], after: ' 책이에요.' },
  { particle: '에', before: '저는 내일 ', nouns: ['학교', '집', '회사', '시장', '한국'], after: ' 가요.' },
  { particle: '에서', before: '저는 ', nouns: ['학교', '도서관', '카페', '집', '식당'], after: ' 공부해요.' },
  { particle: '∅', before: '저는 ', nouns: ['오늘', '내일', '지금'], after: ' 학교에 가요.', hint: NULL_HINT },
  { particle: '∅', before: '저는 ', nouns: ['매일', '지금', '오늘'], after: ' 커피를 마셔요.', hint: NULL_HINT },
  { particle: '∅', before: '저는 ', nouns: ['어제'], after: ' 친구를 만났어요.', hint: NULL_HINT },
]

interface ParticleSlot {
  particle: Particle
  needBatchim?: boolean
}

/** 20 Plätze: alle 17 Formen (beide Varianten der wechselnden Partikeln) plus dreimal Ø */
export const PARTICLE_PLAN: ParticleSlot[] = [
  { particle: '이/가', needBatchim: true },
  { particle: '이/가', needBatchim: false },
  { particle: '을/를', needBatchim: true },
  { particle: '을/를', needBatchim: false },
  { particle: '은/는', needBatchim: true },
  { particle: '은/는', needBatchim: false },
  { particle: '과/와', needBatchim: true },
  { particle: '과/와', needBatchim: false },
  { particle: '도' },
  { particle: '만' },
  { particle: '에게' },
  { particle: '한테' },
  { particle: '께' },
  { particle: '하고' },
  { particle: '의' },
  { particle: '에' },
  { particle: '에서' },
  { particle: '∅' },
  { particle: '∅' },
  { particle: '∅' },
]

/** Alle Formen, die in den 20 Plänen vorkommen müssen (17 Pflichtformen) */
export const REQUIRED_PARTICLE_FORMS = [
  '이', '가', '을', '를', '은', '는', '과', '와', '도', '만', '에게', '한테', '께', '하고', '의', '에', '에서',
] as const

/** Ø-Eingaben, die als „keine Partikel“ gelten */
export const NULL_PARTICLE_INPUTS = ['ø', '∅', 'Ø', '-', 'x', 'keine', 'nichts', '0']

const NULL_PARTICLE_LABEL = 'Ø'

export function buildParticleTasks(count: number, rnd: Rnd = Math.random): Draft<ParticleTask>[] {
  const plan = count <= PARTICLE_PLAN.length ? selectPlan(count, rnd) : [...PARTICLE_PLAN, ...take(PARTICLE_PLAN, count - PARTICLE_PLAN.length, rnd)]
  const used = new Set<string>()
  const out: Draft<ParticleTask>[] = []
  for (const slot of plan) {
    const frames = PARTICLE_FRAMES.filter((f) => f.particle === slot.particle)
    const candidates: { frame: ParticleFrame; noun: string }[] = []
    for (const frame of frames) {
      for (const noun of frame.nouns) {
        if (slot.needBatchim !== undefined && hasBatchim(noun) !== slot.needBatchim) continue
        if (used.has(`${frame.before}|${noun}`)) continue
        candidates.push({ frame, noun })
      }
    }
    // Falls alles benutzt ist (sehr große Anzahl), Wiederholung zulassen
    const pool = candidates.length
      ? candidates
      : frames.flatMap((frame) => frame.nouns.map((noun) => ({ frame, noun })))
    const { frame, noun } = pool[Math.floor(rnd() * pool.length)]
    used.add(`${frame.before}|${noun}`)
    const isNull = frame.particle === '∅'
    const answer = isNull ? NULL_PARTICLE_LABEL : selectParticle(noun, frame.particle)
    const explain = isNull
      ? `Zeitwörter wie „${noun}“ stehen hier ohne Partikel (Ø).`
      : attachDetailed(noun, frame.particle).explanation
    const accepted = (frame.accepted?.(noun) ?? []).filter((a) => a !== answer)
    out.push({
      kind: 'particle',
      source: 'offline',
      before: frame.before,
      noun,
      after: frame.after,
      particle: frame.particle,
      answer,
      accepted,
      ...(frame.hint ? { hint: frame.hint } : {}),
      explain,
    })
  }
  return shuffle(out, rnd)
}

/** Weniger als 20 Aufgaben: möglichst viele verschiedene Familien, Ø bleibt dabei */
function selectPlan(count: number, rnd: Rnd): ParticleSlot[] {
  const first = PARTICLE_PLAN.filter((s, i) => PARTICLE_PLAN.findIndex((x) => x.particle === s.particle) === i)
  const rest = shuffle(
    PARTICLE_PLAN.filter((s, i) => PARTICLE_PLAN.findIndex((x) => x.particle === s.particle) !== i),
    rnd,
  )
  return [...first, ...rest].slice(0, count)
}

// ---------------------------------------------------------------- 이에요 / 예요

const COPULA_SUBJECTS = ['이것은', '저것은', '티나는', '이 사람은', '제 친구는', '저는', '우리 어머니는', '그분은']
const COPULA_NOUNS = [
  '바나나', '빵', '학생', '대학생', '선생님', '의사', '회사원', '커피', '책', '친구', '가수', '한국 사람', '독일 사람',
  '우유', '주스', '사과', '가방', '시계', '학교', '카페',
]

export function buildCopulaTasks(count: number, rnd: Rnd = Math.random): Draft<CopulaTask>[] {
  const withBatchim = shuffle(COPULA_NOUNS.filter((n) => hasBatchim(n)), rnd)
  const without = shuffle(COPULA_NOUNS.filter((n) => !hasBatchim(n)), rnd)
  const nouns: string[] = []
  for (let i = 0; nouns.length < count; i++) {
    const src = i % 2 === 0 ? without : withBatchim
    nouns.push(src[Math.floor(i / 2) % src.length])
  }
  const subjects = take(COPULA_SUBJECTS, count, rnd)
  return shuffle(
    nouns.map((noun, i) => ({
      kind: 'copula' as const,
      source: 'offline' as const,
      stem: `${subjects[i]} ${noun}`,
      answer: hasBatchim(noun) ? ('이에요' as const) : ('예요' as const),
    })),
    rnd,
  )
}

// ---------------------------------------------------------------- Verbkonjugation

const CONJ_LEMMAS: { lemma: string; de: string }[] = [
  { lemma: '가다', de: 'gehen' },
  { lemma: '먹다', de: 'essen' },
  { lemma: '마시다', de: 'trinken' },
  { lemma: '공부하다', de: 'lernen' },
  { lemma: '좋아하다', de: 'mögen' },
  { lemma: '읽다', de: 'lesen' },
  { lemma: '만나다', de: 'treffen' },
  { lemma: '오다', de: 'kommen' },
  { lemma: '보다', de: 'sehen' },
  { lemma: '사다', de: 'kaufen' },
  { lemma: '일하다', de: 'arbeiten' },
  { lemma: '듣다', de: 'hören' },
  { lemma: '살다', de: 'leben, wohnen' },
  { lemma: '쓰다', de: 'schreiben' },
  { lemma: '크다', de: 'groß sein' },
  { lemma: '예쁘다', de: 'hübsch sein' },
]

export const CONJUGATION_OPTIONS: Record<
  ConjugationFormId,
  { tense: 'present' | 'past'; style: 'informal' | 'formal'; honorific: boolean }
> = {
  present: { tense: 'present', style: 'informal', honorific: false },
  formal: { tense: 'present', style: 'formal', honorific: false },
  honorific: { tense: 'present', style: 'informal', honorific: true },
  past: { tense: 'past', style: 'informal', honorific: false },
}

const CONJ_FORM_ORDER: ConjugationFormId[] = ['present', 'formal', 'honorific', 'past']

export function buildConjugationTasks(count: number, rnd: Rnd = Math.random): Draft<ConjugationTask>[] {
  const lemmas = take(CONJ_LEMMAS, count, rnd)
  return shuffle(
    lemmas.map((l, i) => {
      const form = CONJ_FORM_ORDER[i % CONJ_FORM_ORDER.length]
      const res = conjugate(l.lemma, CONJUGATION_OPTIONS[form])
      return {
        kind: 'conjugation' as const,
        source: 'offline' as const,
        lemma: l.lemma,
        de: l.de,
        form,
        answer: res.form,
        explain: res.explanation,
      }
    }),
    rnd,
  )
}

// ---------------------------------------------------------------- Verneinung 안 / 못

const NEG_VERBS: { lemma: string; de: string }[] = [
  { lemma: '가다', de: 'gehen' },
  { lemma: '먹다', de: 'essen' },
  { lemma: '마시다', de: 'trinken' },
  { lemma: '읽다', de: 'lesen' },
  { lemma: '하다', de: 'tun' },
  { lemma: '공부하다', de: 'lernen' },
  { lemma: '만나다', de: 'treffen' },
  { lemma: '자다', de: 'schlafen' },
  { lemma: '오다', de: 'kommen' },
  { lemma: '보다', de: 'sehen' },
  { lemma: '듣다', de: 'hören' },
  { lemma: '사다', de: 'kaufen' },
]

export function buildNegationTasks(count: number, rnd: Rnd = Math.random): Draft<NegationTask>[] {
  const verbs = take(NEG_VERBS, count, rnd)
  return shuffle(
    verbs.map((v, i) => {
      const neg: 'an' | 'mot' = i % 2 === 0 ? 'an' : 'mot'
      const base = { tense: 'present' as const, style: 'informal' as const, honorific: false }
      const main = conjugate(v.lemma, { ...base, negation: neg })
      const long = conjugate(v.lemma, { ...base, negation: neg === 'an' ? 'ji-anta' : 'ji-mot' })
      return {
        kind: 'negation' as const,
        source: 'offline' as const,
        lemma: v.lemma,
        de: v.de,
        neg,
        answer: main.form,
        accepted: long.form !== main.form ? [long.form] : [],
        explain: main.explanation,
      }
    }),
    rnd,
  )
}

// ---------------------------------------------------------------- Komparativ / Superlativ & Fragewörter

interface GapDraft {
  before: string
  answer: string
  after: string
  accepted?: string[]
  de: string
}

const COMPARISON_POOL: GapDraft[] = [
  { before: '제 가방은 친구 가방', answer: '보다', after: ' 더 커요.', de: 'Meine Tasche ist größer als die meiner Freundin.' },
  { before: '한국어는 영어', answer: '보다', after: ' 더 어려워요.', de: 'Koreanisch ist schwieriger als Englisch.' },
  { before: '저는 커피', answer: '보다', after: ' 차를 더 좋아해요.', de: 'Ich mag Tee lieber als Kaffee.' },
  { before: '오늘은 어제', answer: '보다', after: ' 더 추워요.', de: 'Heute ist es kälter als gestern.' },
  { before: '서울이 부산보다 ', answer: '더', after: ' 커요.', de: 'Seoul ist größer als Busan.' },
  { before: '이 음식 중에서 김치가 ', answer: '제일', after: ' 맛있어요.', accepted: ['가장'], de: 'Von diesen Speisen schmeckt Kimchi am besten.' },
  { before: '우리 반에서 민수가 ', answer: '가장', after: ' 키가 커요.', accepted: ['제일'], de: 'In unserer Klasse ist Minsu am größten.' },
  { before: '세계에서 이 산이 ', answer: '가장', after: ' 높아요.', accepted: ['제일'], de: 'Dieser Berg ist der höchste der Welt.' },
]

const QUESTION_POOL: GapDraft[] = [
  { before: '이름이 ', answer: '뭐', after: '예요?', de: 'Wie heißt du? (Was ist dein Name?)' },
  { before: '', answer: '어디', after: '에서 일해요?', de: 'Wo arbeiten Sie?' },
  { before: '이 사람은 ', answer: '누구', after: '예요?', de: 'Wer ist diese Person?' },
  { before: '생일이 ', answer: '언제', after: '예요?', de: 'Wann ist dein Geburtstag?' },
  { before: '이 사과는 ', answer: '얼마', after: '예요?', de: 'Wie viel kostet dieser Apfel?' },
  { before: '가족이 ', answer: '몇', after: ' 명이에요?', de: 'Wie viele Personen hat deine Familie?' },
  { before: '', answer: '왜', after: ' 한국어를 공부해요?', de: 'Warum lernst du Koreanisch?' },
  { before: '', answer: '어느', after: ' 나라 사람이에요?', de: 'Aus welchem Land kommst du?' },
  { before: '주말에 ', answer: '뭐', after: ' 해요?', de: 'Was machst du am Wochenende?' },
]

function gapTasks(pool: GapDraft[], count: number, rnd: Rnd): Draft<GapTask>[] {
  return take(pool, count, rnd).map((g) => ({
    kind: 'gap' as const,
    source: 'offline' as const,
    before: g.before,
    after: g.after,
    answer: g.answer,
    accepted: g.accepted ?? [],
    de: g.de,
  }))
}

export const buildComparisonTasks = (count: number, rnd: Rnd = Math.random) => gapTasks(COMPARISON_POOL, count, rnd)
export const buildQuestionWordTasks = (count: number, rnd: Rnd = Math.random) => gapTasks(QUESTION_POOL, count, rnd)

// ---------------------------------------------------------------- Aussprache

export const PRONUNCIATION_WORDS = [
  '같이', '좋아요', '한국말', '먹는', '국물', '신라', '꽃이', '읽어요', '학교', '십육', '독립', '않아요', '있어요', '맛있어요', '밥물', '값이',
]

export function buildPronunciationTasks(count: number, rnd: Rnd = Math.random): Draft<PronunciationTask>[] {
  return take(PRONUNCIATION_WORDS, count, rnd).map((word) => {
    const p = pronounce(word)
    return {
      kind: 'pronunciation' as const,
      source: 'offline' as const,
      word,
      answer: p.result,
      rules: p.rules.map((r) => SOUND_CHANGE_LABELS[r].title),
    }
  })
}

// ---------------------------------------------------------------- Fehlersuche

export function buildErrorTasks(count: number, rnd: Rnd = Math.random): Draft<ErrorTask>[] {
  return shuffle(ERROR_SPOTTING_ITEMS, rnd)
    .slice(0, count)
    .map((it) => ({
      kind: 'error' as const,
      source: 'offline' as const,
      tokens: [...it.tokens],
      errorIndex: it.errorIndex,
      correction: it.correction,
      corrected: it.koKorrekt,
      de: it.de,
      explanation: it.explanation.map((s) => s.text),
    }))
}

// ---------------------------------------------------------------- Reserve-Pools für freie Aufgaben (ohne KI)

export const OFFLINE_INTRO: { q: string; sample: string }[] = [
  { q: '안녕하세요, 이름이 뭐예요?', sample: '안녕하세요, 저는 민수예요.' },
  { q: '어느 나라 사람이에요?', sample: '저는 독일 사람이에요.' },
  { q: '직업이 뭐예요?', sample: '저는 대학생이에요.' },
  { q: '어디에 살아요?', sample: '저는 다름슈타트에 살아요.' },
  { q: '취미가 뭐예요?', sample: '제 취미는 음악이에요.' },
  { q: '오늘 뭐 해요?', sample: '오늘 학교에서 한국어를 공부해요.' },
  { q: '가족이 몇 명이에요?', sample: '우리 가족은 네 명이에요.' },
  { q: '무슨 음식을 좋아해요?', sample: '저는 김치를 좋아해요.' },
  { q: '한국어를 왜 공부해요?', sample: '한국 드라마를 좋아해서 공부해요.' },
  { q: '주말에 뭐 해요?', sample: '주말에 친구를 만나요.' },
]

export const OFFLINE_KO_DE: { prompt: string; sample: string }[] = [
  { prompt: '저는 오늘 시간이 있어요.', sample: 'Ich habe heute Zeit.' },
  { prompt: '저는 시간과 돈이 없어요.', sample: 'Ich habe weder Zeit noch Geld.' },
  { prompt: '우리 언니는 김치하고 라면을 좋아해요.', sample: 'Meine ältere Schwester mag Kimchi und Ramen.' },
  { prompt: '우리 아버지가 오늘의 뉴스를 봐요.', sample: 'Mein Vater schaut die heutigen Nachrichten.' },
  { prompt: '저는 커피만 마셔요. 커피는 맛있어요.', sample: 'Ich trinke nur Kaffee. Kaffee schmeckt gut.' },
  { prompt: '저는 친구와 함께 영화를 봐요.', sample: 'Ich schaue mit einer Freundin/einem Freund einen Film.' },
  { prompt: '제 동생은 학교에서 공부해요.', sample: 'Mein jüngeres Geschwister lernt in der Schule.' },
  { prompt: '어제 친구를 만났어요.', sample: 'Gestern habe ich einen Freund/eine Freundin getroffen.' },
  { prompt: '한국 음식은 맛있어요. 그렇지만 비싸요.', sample: 'Koreanisches Essen schmeckt gut. Aber es ist teuer.' },
  { prompt: '저는 선생님께 선물을 드려요.', sample: 'Ich gebe meinem Lehrer/meiner Lehrerin ein Geschenk.' },
  { prompt: '오늘은 비가 와요.', sample: 'Heute regnet es.' },
  { prompt: '저는 매일 한국어를 공부해요.', sample: 'Ich lerne jeden Tag Koreanisch.' },
]

export const OFFLINE_DE_KO: { prompt: string; sample: string; alternatives: string[] }[] = [
  { prompt: 'Ich bin Student.', sample: '저는 학생이에요.', alternatives: ['저는 대학생이에요.', '나는 학생이에요.', '저는 학생입니다.'] },
  { prompt: 'Das ist ein Buch.', sample: '이것은 책이에요.', alternatives: ['이건 책이에요.', '이것은 책입니다.'] },
  { prompt: 'Ich trinke Kaffee.', sample: '저는 커피를 마셔요.', alternatives: ['커피를 마셔요.', '나는 커피를 마셔요.', '저는 커피를 마십니다.'] },
  { prompt: 'Ich esse Brot.', sample: '저는 빵을 먹어요.', alternatives: ['빵을 먹어요.', '나는 빵을 먹어요.', '저는 빵을 먹습니다.'] },
  { prompt: 'Ich gehe zur Schule.', sample: '저는 학교에 가요.', alternatives: ['학교에 가요.', '나는 학교에 가요.', '저는 학교에 갑니다.'] },
  { prompt: 'Meine Mutter ist Lehrerin.', sample: '우리 어머니는 선생님이에요.', alternatives: ['제 어머니는 선생님이에요.', '어머니는 선생님이에요.'] },
  { prompt: 'Ich sehe heute einen Film.', sample: '저는 오늘 영화를 봐요.', alternatives: ['오늘 영화를 봐요.', '나는 오늘 영화를 봐요.'] },
  { prompt: 'Im Café trinke ich Saft.', sample: '카페에서 주스를 마셔요.', alternatives: ['저는 카페에서 주스를 마셔요.'] },
  { prompt: 'Ich lerne mit meiner Freundin Koreanisch.', sample: '저는 친구와 한국어를 공부해요.', alternatives: ['저는 친구하고 한국어를 공부해요.', '친구와 한국어를 공부해요.'] },
  { prompt: 'Ich habe keine Zeit.', sample: '저는 시간이 없어요.', alternatives: ['시간이 없어요.', '나는 시간이 없어요.'] },
  { prompt: 'Mein Freund mag Kimchi.', sample: '제 친구는 김치를 좋아해요.', alternatives: ['우리 친구는 김치를 좋아해요.', '제 친구가 김치를 좋아해요.'] },
  { prompt: 'Morgen treffe ich einen Freund.', sample: '내일 친구를 만나요.', alternatives: ['저는 내일 친구를 만나요.', '나는 내일 친구를 만나요.'] },
]

export function buildOfflineIntro(count: number, rnd: Rnd = Math.random): Draft<FreeKoTask>[] {
  return shuffle(OFFLINE_INTRO, rnd)
    .slice(0, count)
    .map((x) => ({ kind: 'free-ko' as const, source: 'offline' as const, q: x.q, sample: x.sample }))
}

export function buildOfflineTranslation(count: number, rnd: Rnd = Math.random): Draft<TranslateTask>[] {
  const nKoDe = Math.ceil(count / 2)
  const nDeKo = count - nKoDe
  const koDe = shuffle(OFFLINE_KO_DE, rnd)
    .slice(0, nKoDe)
    .map((x) => ({
      kind: 'translate' as const,
      source: 'offline' as const,
      dir: 'ko-de' as const,
      prompt: x.prompt,
      sample: x.sample,
      alternatives: [] as string[],
    }))
  const deKo = shuffle(OFFLINE_DE_KO, rnd)
    .slice(0, nDeKo)
    .map((x) => ({
      kind: 'translate' as const,
      source: 'offline' as const,
      dir: 'de-ko' as const,
      prompt: x.prompt,
      sample: x.sample,
      alternatives: x.alternatives,
    }))
  return [...koDe, ...deKo]
}
