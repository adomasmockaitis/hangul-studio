/**
 * Partikel-Trainer mit KI: Übungssätze aus dem eigenen Wortschatz (gebündelt in einer Anfrage)
 * und gesammelte Bewertung von Übersetzungen am Ende einer Runde (eine Anfrage).
 */
import { callGeminiWithFallback, DEFAULT_MODEL } from '../gemini'
import { chapterOf, LEVEL_NAMES, type Level } from './content'
import { validateSentence } from './engine'
import { PARTICLE_IDS, parseSentence, restrictGaps, type ParticleId } from './forms'
import type { PoolSentence } from './pool'
import type { WordItem } from '../../types'

const LEVEL_DESC: Record<Level, string> = {
  1: 'kurze Alltagssätze oder Mini-Frage-Antwort-Paare (1–2 Lücken), Präsens höflich (-아요/어요), A1-Grundwortschatz',
  2: 'kurze Sätze, Frage-Antwort-Paare oder Zwei-Satz-Kontexte (1–2 Lücken), Präsens höflich, A1/A2-Alltagswortschatz',
  3: 'etwas längere Alltagssätze, auch Vergangenheit (-았/었어요), typische Verwechslungen (z. B. 에/에서, 에/에게)',
  4: 'zwei Lücken mit verschiedenen Partikeln, auch Nebensätze (-아서, -고, -지만)',
  5: 'mehrere Lücken, Höflichkeitsformen (께/드리다), feine Bedeutungsunterschiede',
}

/** Das ganze Wörterbuch für die KI, in zufälliger Reihenfolge (sonst greift sie immer zu denselben ersten Wörtern) */
export function pickVocab(words: WordItem[], n = 1500, rnd: () => number = Math.random): WordItem[] {
  const usable = words.filter((w) => w.german && /[가-힣]/.test(w.korean))
  const a = [...usable]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a.slice(0, n)
}

export function buildGeneratePrompt(opts: {
  particles: ParticleId[]
  level: Level
  count: number
  vocab: Pick<WordItem, 'korean' | 'german'>[]
  newWords: { perSentence: number; perRound: number; buildUp?: boolean; need?: 'noun' | 'verb' | null }
  /** Zuletzt geübte Sätze – nicht wiederholen */
  avoid?: string[]
}): string {
  const lines = opts.particles.map((p) => {
    const c = chapterOf(p)
    return `- ${p}: ${c.forms} (${c.name}); Lektionen: ${c.lessons.map((l) => `${l.id} = ${l.title}`).join(', ')}`
  })
  const allowedForms = opts.particles.map((p) => chapterOf(p).forms).join(', ')
  const vocab = opts.vocab.map((w) => `${w.korean}=${w.german}`).join('; ')
  const nw = opts.newWords
  const needText = nw.need === 'verb' ? ' Wähle dafür vor allem häufige Verben und Adjektive.' : nw.need === 'noun' ? ' Wähle dafür vor allem häufige Nomen.' : ''
  const wordRule =
    nw.perRound <= 0
      ? `Verwende AUSSCHLIESSLICH Wörter aus dieser Liste – ohne jede Ausnahme (auch Pronomen wie 저, Fragewörter, Adverbien wie 자주/잘/너무 und Verben wie 있다/하다 nur, wenn sie in der Liste stehen). Zur Kontrolle listest du in "vocab" JEDES verwendete Wort (keine Partikeln) in der Grundform genau so geschrieben wie in der Liste, mit deutscher Bedeutung. Ein Satz mit einem Wort, das nicht in der Liste steht, wird verworfen – lass ihn lieber weg.`
      : nw.buildUp
        ? `Der Wortschatz der lernenden Person ist noch klein. Führe in dieser Runde insgesamt ${nw.perRound} neue, sehr häufige Grundwörter ein (höchstens ${nw.perSentence} pro Satz) und verwende jedes neue Wort möglichst in mehreren Sätzen.${needText} Alle übrigen Wörter MÜSSEN aus der Liste stammen.`
        : `Verwende vor allem Wörter aus der Liste. Nur wenn es nicht anders geht, darfst du insgesamt höchstens ${nw.perRound} neue Wörter einbauen (höchstens ${nw.perSentence} pro Satz) – nie einen Satz aus lauter neuen Wörtern.`
  return [
    `Du erstellst Übungssätze für einen Koreanisch-Partikel-Trainer (Lernende sprechen Deutsch).`,
    `Erstelle genau ${opts.count} verschiedene, natürliche, grammatisch einwandfreie koreanische Sätze, gleichmäßig verteilt auf diese Partikeln:`,
    ...lines,
    `STRENG: Lücken in geschweiften Klammern setzt du AUSSCHLIESSLICH für diese Partikeln (${allowedForms}). Jede andere Partikel schreibst du ganz normal ohne Klammern – und vermeide andere Partikeln möglichst ganz.`,
    `Schwierigkeit: Stufe ${opts.level} (${LEVEL_NAMES[opts.level - 1]}): ${LEVEL_DESC[opts.level]}.`,
    `Wortschatz-Stil: Verwende alltagsnahes A1/A2-Vokabular (Essen, Familie, Uni, Alltag, Wetter, Hobbys) – keine seltenen Fachwörter oder steife Schriftsprache.`,
    `Wörter der lernenden Person: ${vocab || '(noch keine)'}.`,
    wordRule,
    `Abwechslung & Satzbau: Jeder Satz hat ein anderes Alltagsthema. Nutze schon ab Stufe 1–2 auch kurze Frage-Antwort-Paare (z. B. 누가 와요? 친구{가} 와요. / 어디{에서} 일해요? 서울{에서} 일해요.) sowie Sätze mit 2 Lücken. Verwende kein Wort in mehr als zwei Sätzen.`,
    `Kontext-Pflicht: Für 도 („auch“), 만 („nur“) und kontrastives 은/는 MUSST du zwingend eindeutige Zwei-Satz-Kontexte schreiben (z. B. 케이크는 맛있어요. 피자{도} 맛있어요. / 저는 커피{만} 마셔요. 다른 것은 안 마셔요. / 빵{은} 싸요. 그렇지만 케이크{는} 비싸요.).`,
    opts.avoid?.length ? `Diese Sätze gab es schon – nicht wiederholen und nicht nur leicht abwandeln: ${opts.avoid.join(' / ')}` : '',
    nw.perRound > 0
      ? `JEDES Wort, das nicht in der Liste steht, MUSS in "vocab" stehen – in der Grundform (Verben auf -다, Nomen ohne Partikel) mit deutscher Bedeutung. Fehlt ein Wort dort, wird der Satz verworfen.`
      : '',
    `Markiere jede abgefragte Partikel mit geschweiften Klammern direkt am Wort, z. B. 친구{가} 와요.`,
    `Akzeptierte Alternativen: Bei 과/와 gibst du immer 하고 als akzeptierte Alternative an (z. B. 과자{와|하고} oder "accepted":["하고"]). Bei 에게 und 한테 gibst du jeweils gegenseitig die andere Form als accepted an (친구{에게|한테} bzw. 고양이{한테|에게}), aber NICHT bei 께 (Respektform). Optional kannst du in "altNote" einen kurzen Hinweis ergänzen.`,
    `Kontraktionen & Zeitwörter: Bilde Verschmelzungen immer korrekt als {저+가=제가}, {나+가=내가}, {너+가=네가}, {저+의=제}, {나+의=내}, {너+의=네} (nie 저가/나가/너가). Hänge NIEMALS 에 an 어제, 오늘, 내일, 모레 oder 지금 an.`,
    `Wichtig: Die Form muss zum letzten Laut passen (이/을/은/과 nach Konsonant, 가/를/는/와 nach Vokal). Die deutsche Übersetzung muss die Bedeutung eindeutig machen.`,
    `Antworte nur als JSON-Array: [{"ko":"…","de":"…","particle":"<${PARTICLE_IDS.join('|')}>","lesson":"<Lektions-ID>","accepted":["…"],"altNote":"<optionaler Hinweis>","tip":"<kurzer Tipp auf Deutsch, ohne die Lösung zu verraten>","vocab":[{"ko":"<Grundform>","de":"…"}]}]`,
  ].filter(Boolean).join('\n')
}

function parseJsonArray(text: string): unknown[] {
  const t = text.replace(/```(?:json)?/gi, '').trim()
  try {
    const d = JSON.parse(t)
    return Array.isArray(d) ? d : []
  } catch {
    const m = t.match(/\[[\s\S]*\]/)
    if (!m) return []
    try {
      const d = JSON.parse(m[0])
      return Array.isArray(d) ? d : []
    } catch {
      return []
    }
  }
}

/** Antwort einlesen; ungültige Sätze (falsche Form, keine Lücke …) werden verworfen */
export function parseGenerated(text: string, particles: ParticleId[], level: Level, now = Date.now()): { sentences: PoolSentence[]; rejected: number } {
  const raw = parseJsonArray(text)
  const out: PoolSentence[] = []
  let rejected = 0
  raw.forEach((r, i) => {
    if (!r || typeof r !== 'object') return void rejected++
    const o = r as Record<string, unknown>
    const particle = String(o.particle ?? '') as ParticleId
    const lessons = PARTICLE_IDS.includes(particle) ? chapterOf(particle).lessons.map((l) => l.id) : []
    const lesson = lessons.includes(String(o.lesson)) ? String(o.lesson) : lessons[0]
    const ko = restrictGaps(String(o.ko ?? '').trim(), particles)
    const rawAccepted = Array.isArray(o.accepted)
      ? o.accepted.filter((x): x is string => typeof x === 'string' && !!x.trim()).map((x) => x.trim()).slice(0, 5)
      : undefined
    const rawAltNote = typeof o.altNote === 'string' && o.altNote.trim() ? o.altNote.trim().slice(0, 200) : undefined
    const s: PoolSentence = {
      id: `ai-${now.toString(36)}-${i}`,
      particle,
      lesson,
      level,
      // Fremde Lücken (nicht gewünschte Partikeln) werden zu normalem Text
      ko,
      de: String(o.de ?? '').trim(),
      source: 'ai',
      ...(rawAccepted?.length ? { accepted: rawAccepted } : {}),
      ...(rawAltNote ? { altNote: rawAltNote } : {}),
      tip: typeof o.tip === 'string' ? o.tip.trim().slice(0, 200) : undefined,
      vocab: Array.isArray(o.vocab)
        ? (o.vocab as Record<string, unknown>[])
            .filter((v) => v && typeof v.ko === 'string' && /[가-힣]/.test(v.ko) && typeof v.de === 'string')
            .map((v) => ({ ko: String(v.ko).trim(), de: String(v.de).trim() }))
            .slice(0, 12)
        : undefined,
      createdAt: now,
    }
    if (!particles.includes(particle) || validateSentence(s)) return void rejected++
    const parsed = parseSentence(s.ko, s)
    const derivedAccepted = parsed.gaps[0]?.accepted
    const derivedAltNote = parsed.gaps[0]?.altNote
    if (!s.accepted && derivedAccepted?.length) s.accepted = derivedAccepted
    if (!s.altNote && derivedAltNote) s.altNote = derivedAltNote
    out.push(s)
  })
  return { sentences: out, rejected }
}

export async function generateSentences(apiKey: string, opts: Parameters<typeof buildGeneratePrompt>[0]): Promise<{ sentences: PoolSentence[]; rejected: number }> {
  const { text } = await callGeminiWithFallback(apiKey, DEFAULT_MODEL, [{ text: buildGeneratePrompt(opts) }], undefined, { timeoutMs: 30_000 })
  return parseGenerated(text, opts.particles, opts.level)
}

// ---------- Übersetzungen gesammelt bewerten ----------

export interface TranslationItem {
  de: string
  /** Mustersatz */
  expected: string
  answer: string
}

export interface TranslationGrade {
  ok: boolean
  feedback: string
  /** Verbesserte Fassung der Antwort */
  corrected?: string
}

export function buildGradePrompt(items: TranslationItem[]): string {
  return [
    'Bewerte Übersetzungen deutschsprachiger Koreanisch-Lernender (Schwerpunkt: Partikeln).',
    'Eine Antwort ist richtig, wenn sie grammatisch korrekt ist, die Bedeutung trifft und die Partikeln stimmen – sie muss nicht wörtlich dem Mustersatz entsprechen. Kleine Tippfehler ohne Bedeutungsänderung zählen nicht.',
    'Gib zu jeder Antwort ein kurzes Feedback auf Deutsch (ein Satz; bei Fehlern: was an welcher Partikel falsch ist) und bei Fehlern eine verbesserte Fassung.',
    'Aufgaben:',
    ...items.map((it, i) => `${i + 1}. Deutsch: ${it.de} | Muster: ${it.expected} | Antwort: ${it.answer || '(leer)'}`),
    `Antworte nur als JSON-Array mit genau ${items.length} Einträgen in derselben Reihenfolge: [{"ok":true|false,"feedback":"…","corrected":"…"}]`,
  ].join('\n')
}

export function parseGrades(text: string, n: number): TranslationGrade[] | null {
  const raw = parseJsonArray(text)
  if (raw.length !== n) return null
  return raw.map((r) => {
    const o = (r ?? {}) as Record<string, unknown>
    return { ok: o.ok === true, feedback: typeof o.feedback === 'string' ? o.feedback : '', corrected: typeof o.corrected === 'string' && o.corrected.trim() ? o.corrected.trim() : undefined }
  })
}

export async function gradeTranslations(apiKey: string, items: TranslationItem[]): Promise<TranslationGrade[]> {
  const { text } = await callGeminiWithFallback(apiKey, DEFAULT_MODEL, [{ text: buildGradePrompt(items) }], undefined, { timeoutMs: 30_000 })
  const g = parseGrades(text, items.length)
  if (!g) throw new Error('Die Bewertung konnte nicht gelesen werden.')
  return g
}
