import { activeOnly } from '../folders'
import { callGeminiWithFallback, DEFAULT_MODEL, type StatusFn } from '../gemini'
import { DUEL_SENTENCES } from '../particles/duels'
import {
  endsInConsonant, familyOf, fillSentence, formFor, isAlternating, NO_E_TIME_WORDS, NULL_PARTICLE, parseSentence, shuffle,
} from '../particles/forms'
import { GLOSSARY } from '../particles/glossary'
import { POOL } from '../particles/pool'
import { checkVocab, knownLemmas, type Lemma } from '../particles/vocab'
import type { Folder } from '../../types'
import { WORKSHEET_A, WORKSHEET_B } from './examples'
import {
  REQUIRED_PARTICLE_FORMS,
  type ExamGlossaryItem,
  type ExamPaper,
  type ExamPart1Item,
  type ExamPart2Item,
  type ExamPart3Item,
  type ExamPart4Item,
  type ExamValidation,
  type ExamVocabWord,
  type ParticleForm,
} from './types'

const REQUIRED_SET = new Set<string>(REQUIRED_PARTICLE_FORMS)

/** Zusätzlich zum aktiven Wortschatz immer erlaubte A1-Funktionswörter, Pronomen, Fragewörter und Hilfsverben */
export const EXAM_ALLOWED_LEMMAS: Lemma[] = [
  // Pronomen & Kontraktionen
  { ko: '저', kind: 'noun' },
  { ko: '나', kind: 'noun' },
  { ko: '너', kind: 'noun' },
  { ko: '우리', kind: 'noun' },
  { ko: '저희', kind: 'noun' },
  { ko: '제', kind: 'other' },
  { ko: '내', kind: 'other' },
  { ko: '네', kind: 'other' },
  { ko: '제가', kind: 'noun' },
  { ko: '내가', kind: 'noun' },
  { ko: '네가', kind: 'noun' },
  // Demonstrativa
  { ko: '이', kind: 'other' },
  { ko: '그', kind: 'other' },
  { ko: '이것', kind: 'noun' },
  { ko: '그것', kind: 'noun' },
  { ko: '저것', kind: 'noun' },
  { ko: '것', kind: 'noun' },
  { ko: '거', kind: 'noun' },
  { ko: '여기', kind: 'noun' },
  { ko: '거기', kind: 'noun' },
  { ko: '저기', kind: 'noun' },
  // Fragewörter
  { ko: '뭐', kind: 'noun' },
  { ko: '무엇', kind: 'noun' },
  { ko: '어디', kind: 'noun' },
  { ko: '누가', kind: 'noun' },
  { ko: '누구', kind: 'noun' },
  { ko: '어느', kind: 'other' },
  { ko: '언제', kind: 'noun' },
  // Verneinung & Konjunktionen
  { ko: '안', kind: 'other' },
  { ko: '그리고', kind: 'other' },
  { ko: '그렇지만', kind: 'other' },
  { ko: '그러나', kind: 'other' },
  { ko: '그런데', kind: 'other' },
  { ko: '하지만', kind: 'other' },
  // Zeitwörter
  { ko: '지금', kind: 'noun' },
  { ko: '오늘', kind: 'noun' },
  { ko: '내일', kind: 'noun' },
  { ko: '모레', kind: 'noun' },
  { ko: '어제', kind: 'noun' },
  // Gradadverbien & Begleiter
  { ko: '아주', kind: 'other' },
  { ko: '정말', kind: 'other' },
  { ko: '너무', kind: 'other' },
  { ko: '많이', kind: 'other' },
  { ko: '엄청', kind: 'other' },
  { ko: '함께', kind: 'other' },
  { ko: '같이', kind: 'other' },
  { ko: '잘', kind: 'other' },
  { ko: '다', kind: 'other' },
  { ko: '다른', kind: 'other' },
  { ko: '씨', kind: 'noun' },
  { ko: '안녕하세요', kind: 'other' },
  // Kopula & elementare A1-Hilfsverben
  { ko: '이다', kind: 'verb' },
  { ko: '아니다', kind: 'verb' },
  { ko: '하다', kind: 'verb' },
  { ko: '있다', kind: 'verb' },
  { ko: '없다', kind: 'verb' },
]

const FALLBACK_PART1: ExamPart1Item[] = [
  { q: '안녕하세요, 이름이 뭐예요?' },
  { q: '어느 나라 사람이에요?' },
  { q: '직업이 뭐예요?' },
  { q: '어디에 살아요?' },
]

const FALLBACK_PART2: ExamPart2Item[] = [
  { stem: '이것은 바나나', answer: '예요' },
  { stem: '저것은 빵', answer: '이에요' },
  { stem: '티나는 대학생', answer: '이에요' },
  { stem: '이 사람은 제 친구', answer: '예요' },
]

export interface ExamFollowUpNeed {
  missingForms?: ParticleForm[]
  needPart1?: number
  needPart2?: number
  needPart3?: number
  needPart4?: number
  avoid?: string[]
}

/** Mischt die aktiven Wörter zufällig wie im Partikel-Trainer */
export function pickExamVocab(words: ExamVocabWord[], n = 1500, rnd: () => number = Math.random): ExamVocabWord[] {
  const usable = words.filter((w) => w.german?.trim() && /[가-힣A-Za-z0-9]/.test(w.korean))
  return shuffle(usable, rnd).slice(0, n)
}

function buildExamLemmas(words: ExamVocabWord[]): Lemma[] {
  const base = knownLemmas(words.map((w) => ({ korean: w.korean, wordType: w.wordType ?? 'other' })))
  const latin: Lemma[] = []
  for (const w of words) {
    const clean = w.korean.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    for (const part of clean.split(/[/,;\s-]+/)) {
      const t = part.trim()
      if (/^[A-Za-z0-9]+$/.test(t)) latin.push({ ko: t, kind: 'noun' })
    }
  }
  return [...base, ...latin, ...EXAM_ALLOWED_LEMMAS]
}

export function buildExamPrompt(
  vocab: Pick<ExamVocabWord, 'korean' | 'german'>[],
  followUp?: ExamFollowUpNeed,
): string {
  const vocabLine = vocab.map((w) => `${w.korean}=${w.german}`).join('; ')
  const formsLine = REQUIRED_PARTICLE_FORMS.join(' ')

  if (followUp) {
    const reqs: string[] = []
    if (followUp.needPart1 && followUp.needPart1 > 0) {
      reqs.push(`- "part1": ${followUp.needPart1} persönliche A1-Frage(n) auf Koreanisch (z. B. 어디에 살아요? / 취미가 뭐예요?).`)
    }
    if (followUp.needPart2 && followUp.needPart2 > 0) {
      reqs.push(`- "part2": ${followUp.needPart2} Nomen-Satzstämme für 예요/이에요 ohne Endung am Schluss.`)
    }
    if ((followUp.needPart3 && followUp.needPart3 > 0) || followUp.missingForms?.length) {
      const count = Math.max(followUp.needPart3 ?? 0, followUp.missingForms?.length ?? 0, 4)
      const must = followUp.missingForms?.length
        ? ` ZWINGEND müssen diese noch fehlenden Partikelformen als Hauptlösung in {…} vorkommen: ${followUp.missingForms.join(', ')}.`
        : ''
      reqs.push(`- "part3": ${count} neue A1-Sätze mit 1–2 Lücken in geschweiften Klammern {Partikel}.${must} Abwechslungsreich: verschiedene Personen (우리 언니, 제 친구, 미니 씨, 선생님 …), Orte und Verben, auch Zwei-Satz-Kontexte und Frage-Antwort-Paare – nicht jeder Satz mit „저는“ beginnen. Lücken nur an eindeutigen Stellen (keine Lücke am Satzsubjekt, wo 은/는 und 이/가 beide passen).`)
    }
    if (followUp.needPart4 && followUp.needPart4 > 0) {
      reqs.push(`- "part4": ${followUp.needPart4} neue koreanische A1-Sätze mit deutscher Musterübersetzung ("ko", "de").`)
    }
    return [
      'Du ergänzt fehlende Aufgaben für eine Koreanisch-A1-Klausur (deutschsprachige Lernende).',
      'Schwierigkeit: genau das A1-Niveau der Übungsblätter (Präsens -아요/-어요/-해요 oder einfache Vergangenheit -았어요/-었어요, keine Nebensätze oder schwere Grammatik).',
      `Erlaubte Inhaltswörter (NUR aus dieser Liste wählen!): ${vocabLine || '(Grundwortschatz A1: 학교, 집, 친구, 커피, 빵, 물, 영화, 음악, 한국어, 공부하다, 먹다, 마시다, 가다, 오다, 보다, 듣다, 사다, 좋아하다, 선생님, 어머니, 언니, 동생)'}.`,
      'Zusätzlich erlaubt: Partikeln, 예요/이에요, Pronomen (저/나/너/우리, 제가/내가/제/내), 이/그/저(것), 뭐/무엇/어디/누가/어느, 안, 그리고/그렇지만/그러나, 지금/오늘/내일/모레/어제, 아주/정말/너무/많이/함께.',
      `Erlaubte Lücken-Partikeln in part3 (nur diese 17): ${formsLine}.`,
      'WICHTIGE GRAMMATIKREGELN:',
      '- NIEMALS 에 nach 어제, 오늘, 내일, 모레 oder 지금!',
      '- NIEMALS 저{가} oder 나{가} (Verschmelzungen immer ausgeschrieben als 제가, 내가 im Text; Lücken für 이/가 nur nach normalen Nomen!).',
      '- Nach Konsonant (받침): 이, 을, 은, 과, 이에요. Nach Vokal: 가, 를, 는, 와, 예요.',
      '- Für 도 („auch“), 만 („nur“) und Kontrast-은/는 immer eindeutige Zwei-Satz-Kontexte schreiben!',
      '- Bei 께 (Respektperson wie 선생님, 어머니, 아버지, 할머니) ist accepted leer []. Bei 과/와 ist "하고" akzeptiert, bei 에게 ↔ 한테 gegenseitig.',
      followUp.avoid?.length ? `Diese Sätze NICHT wiederholen: ${followUp.avoid.slice(0, 30).join(' / ')}` : '',
      'Benötigte Ergänzungen:',
      ...reqs,
      'Antworte AUSSCHLIESSLICH mit gültigem JSON im Schema:',
      '{"part1":[{"q":"…"}],"part2":[{"stem":"…","answer":"예요"}],"part3":[{"ko":"…{에} …","accepted":[[]]}],"part4":[{"ko":"…","de":"…"}],"glossary":[{"ko":"…","de":"…"}]}',
    ].filter(Boolean).join('\n')
  }

  return [
    'Du erstellst eine vollständige Koreanisch-Klausur (Stufe A1) für deutschsprachige Lernende.',
    'Orientiere dich in Format, Satzlänge, Stil und Schwierigkeit EXAKT an den folgenden zwei Original-Übungsblättern – genau dieses Niveau, NICHT schwerer!',
    '',
    '=== BEISPIEL: ÜBUNGSBLATT A ===',
    WORKSHEET_A,
    '',
    '=== BEISPIEL: ÜBUNGSBLATT B ===',
    WORKSHEET_B,
    '=== ENDE DER BEISPIELE ===',
    '',
    'WICHTIG – NEUE KLAUSUR, KEINE KOPIE: Die Übungsblätter zeigen nur Format und Niveau. Schreibe NEUE Sätze mit dem aktiven Wortschatz (andere Nomen, Personen, Orte, Verben). Höchstens 2 Sätze pro Teil dürfen einem Beispielsatz ähneln; Teil 4 darf KEINEN Beispielsatz wiederholen. Teil 1 und Teil 2 bei jeder Klausur variieren.',
    '',
    'LÜCKEN NUR AN EINDEUTIGEN STELLEN (sonst wird eine richtige Antwort als falsch gewertet):',
    '- Höchstens 2 Lücken pro Aufgabe (wie auf den Blättern). Insgesamt 30–36 Lücken.',
    '- Am Satzanfang stehende Personen/Themen (저는, 우리 언니는, 제 동생이 …) stehen meist AUSGESCHRIEBEN im Text, ohne Lücke – denn dort wären 은/는 UND 이/가 richtig. Eine Lücke für 은/는 oder 이/가 nur, wenn der Kontext genau eine Lösung erzwingt: Kontrast mit 그렇지만/그러나 (은/는), Wetter (비가 와요), 있어요/없어요, 아파요, Antwort auf 누가 (이/가), Vorstellung 제 이름은 (은/는).',
    '- Keine Lücke, bei der zwei verschiedene Partikeln sinnvoll sind (z. B. 친구{와} 만나요 vs. 친구를 만나요, 시간{만}/{이} 없어요). Ist eine zweite Partikel ebenfalls korrekt, MUSS sie in "accepted" stehen – besser die Stelle gar nicht als Lücke nehmen.',
    '- Nie eine Lücke direkt nach 이/그/저 als Demonstrativ (FALSCH: "이{가} 신발" – richtig: "이 신발{은}").',
    '- 께 nur bei echten Respektpersonen (선생님, 어머니, 아버지, 할머니, 할아버지, 부모님) – NICHT bei 언니/오빠/형/누나/친구/동생.',
    '',
    'AUFBAU DER KLAUSUR:',
    '1. "part1" (Teil 1 – Schreiben Sie die Antworten auf Koreanisch):',
    '   Genau 3 persönliche A1-Fragen auf Koreanisch (z. B. 이름이 뭐예요?, 어느 나라 사람이에요?, 직업이 뭐예요?, 어디에 살아요?, 취미가 뭐예요?, 오늘 뭐 해요? – leicht variieren, immer A1).',
    '2. "part2" (Teil 2 – Bilden Sie einen Satz mit 예요 / 이에요):',
    '   Genau 4 Aufgaben mit Nomen-Satzstamm OHNE Kopula am Ende ("stem": z. B. "이것은 바나나", "티나는 대학생") und der richtigen Lösung "answer": "예요" (nach Vokal) oder "이에요" (nach Konsonant/받침). Sowohl 예요 als auch 이에요 müssen vorkommen.',
    '3. "part3" (Teil 3 – Ergänzen Sie mit den angegebenen Partikeln):',
    `   24 Sätze (zwischen 22 und 25 Sätzen), davon etwa die Hälfte (ca. 10–12 Sätze) mit 2 Lücken, insgesamt ca. 34–36 Lücken.`,
    `   Pflicht-Partikelkasten (ALLE 17 Formen): ${formsLine}`,
    `   STRENGE PFLICHT: JEDE EINZELNE dieser 17 Formen (${REQUIRED_PARTICLE_FORMS.join(', ')}) MUSS mindestens einmal als Hauptlösung in geschweiften Klammern {Form} vorkommen! Prüfe vor der Ausgabe deine Liste gegen alle 17 Formen (insbesondere auch 께 bei Respektpersonen wie 선생님/부모님/어머니/아버지/할머니, 하고, 한테, 에게, 과, 와, 의, 만, 도)!`,
    '   Nutze auch Zwei-Satz-Kontexte für 도 („auch“), 만 („nur“) und kontrastives 은/는 (mit 그렇지만/그러나) sowie kurze Frage-Antwort-Paare (z. B. 어디{에서} 일해요? 프랑크푸르트{에서} 일해요.).',
    '   Jede Lücke steht direkt nach dem Bezugswort in geschweiften Klammern, z. B. "저녁{에} 다름슈타트{에서} 친구를 만나요." (KEINE Null-Partikel {∅}, KEINE Kontraktionslücke {제가}).',
    '   Gib in "accepted" ein Array pro Lücke an (gleiche Länge wie Lücken im Satz): bei 과/와 immer ["하고"], bei 하고 die passende Form ["과"] bzw. ["와"], bei 에게 ["한테"], bei 한테 ["에게"], bei 께 IMMER [] (nicht 에게/한테!).',
    '4. "part4" (Teil 4 – Übersetzen Sie ins Deutsche):',
    '   Genau 5 koreanische A1-Sätze (1–2 kurze Sätze je Aufgabe, OHNE {Lücken}) mit natürlicher deutscher Musterübersetzung ("ko", "de").',
    '5. "glossary" (Wortliste wie unten auf Übungsblatt A):',
    '   10 bis 18 wichtige Inhaltswörter aus Teil 1–3 als Vokabelhilfe Koreanisch → Deutsch (Grundform, z. B. {"ko":"신발","de":"Schuhe"}). Verrate darin NICHT komplett die Sätze aus Teil 4.',
    '',
    'STRENGE WORTSCHATZ- UND GRAMMATIKREGELN:',
    `- Aktiver Wortschatz der lernenden Person: ${vocabLine || '(noch leer – verwende nur einfachsten A1-Grundwortschatz wie auf den Übungsblättern)'}.`,
    vocab.length > 0
      ? '- Verwende für Inhaltswörter (Nomen, Verben, Adjektive) in Teil 3 und Teil 4 AUSSCHLIESSLICH Wörter aus diesem aktiven Wortschatz! Sätze mit fremden Wörtern werden automatisch verworfen.'
      : '- Verwende ausschließlich elementaren A1-Wortschatz wie auf den zwei Übungsblättern.',
    '- Zusätzlich immer erlaubt: Partikeln, Kopula (예요/이에요/아니에요), Pronomen (저/나/너/우리 sowie 제가/내가/제/내), Demonstrativa (이/그/저, 이것/그것/저것), Fragewörter (뭐/무엇/어디/누가/어느), 안, 그리고/그렇지만/그러나, 지금/오늘/내일/모레/어제, 아주/정말/너무/많이/함께, Verbendungen -아요/-어요/-해요/-았어요/-었어요.',
    '- NIEMALS 에 an 어제, 오늘, 내일, 모레 oder 지금 anhängen!',
    '- 저+가=제가, 나+가=내가, 너+가=네가 immer korrekt verschmolzen im Satztext schreiben (nie 저가/나가, und nie 저{가} als Lücke).',
    '- Achte strikt auf Vokal vs. Endkonsonant (받침) bei 이/가, 을/를, 은/는, 과/와 und 예요/이에요!',
    '',
    'Antworte AUSSCHLIESSLICH mit einem einzigen JSON-Objekt genau nach diesem Schema (kein Markdown, kein Text davor oder danach):',
    '{"part1":[{"q":"이름이 뭐예요?"}],',
    ' "part2":[{"stem":"이것은 바나나","answer":"예요"}],',
    ' "part3":[{"ko":"저녁{에} 다름슈타트{에서} 친구를 만나요.","accepted":[[],[]]}],',
    ' "part4":[{"ko":"저는 커피만 마셔요.","de":"Ich trinke nur Kaffee."}],',
    ' "glossary":[{"ko":"신발","de":"Schuhe"}]}',
  ].join('\n')
}

function extractJsonObject(text: string): Record<string, unknown> {
  const cleaned = text.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/i, '').trim()
  try {
    const parsed = JSON.parse(cleaned)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>
  } catch {
    /* weiter mit Teil-Extraktion */
  }
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start >= 0 && end > start) {
    const parsed = JSON.parse(cleaned.slice(start, end + 1))
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>
  }
  throw new Error('KI-Antwort enthält kein gültiges Klausur-JSON.')
}

function stripNumberPrefix(s: string): string {
  return s.replace(/^\s*(?:\d+[.)]\s*|F:\s*)/i, '').replace(/\s+A:\s*$/i, '').trim()
}

function hasForbiddenPlainForms(plainKo: string): boolean {
  if (/(^|[\s,.!?])(어제|오늘|내일|모레|지금|언제)에(?=[\s,.!?]|$)/u.test(plainKo)) return true
  if (/(^|[\s,.!?])(저가|나가|너가)(?=[\s,.!?]|$)/u.test(plainKo)) return true
  return false
}

function sanitizePart1Item(raw: unknown): ExamPart1Item | null {
  const qRaw = typeof raw === 'string' ? raw : raw && typeof raw === 'object' ? String((raw as Record<string, unknown>).q ?? '') : ''
  const q = stripNumberPrefix(qRaw)
  if (!q || !/[가-힣]/.test(q)) return null
  return { q: /[?.!]$/.test(q) ? q : `${q}?` }
}

function sanitizePart2Item(raw: unknown): ExamPart2Item | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const stem = stripNumberPrefix(String(o.stem ?? ''))
    .replace(/\{[^}]*\}\s*$/u, '')
    .replace(/\(\s*\)\s*$/u, '')
    .replace(/_+\s*$/u, '')
    .replace(/[.!?]+\s*$/u, '')
    .trim()
  if (!stem || !/[가-힣A-Za-z0-9]/.test(stem)) return null
  if (hasForbiddenPlainForms(stem)) return null
  const answer: '예요' | '이에요' = endsInConsonant(stem) ? '이에요' : '예요'
  return { stem, answer }
}

export function sanitizePart3Item(raw: unknown): ExamPart3Item | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const rawKo = stripNumberPrefix(String(o.ko ?? ''))
  if (!rawKo || !/[가-힣]/.test(rawKo)) return null

  let parsed
  try {
    parsed = parseSentence(rawKo)
  } catch {
    return null
  }
  if (parsed.gaps.length < 1 || parsed.gaps.length > 2) return null

  const filled = fillSentence(rawKo)
  if (hasForbiddenPlainForms(filled)) return null

  // Roh-Alternativen je Lücke aus JSON normieren (unterstützt string[][] sowie string[] bei 1 Lücke)
  const rawAcc = o.accepted
  const perGapRaw: string[][] = parsed.gaps.map((_, idx) => {
    if (!Array.isArray(rawAcc)) return []
    if (Array.isArray(rawAcc[idx])) {
      return (rawAcc[idx] as unknown[]).filter((x): x is string => typeof x === 'string').map((x) => x.trim())
    }
    if (parsed.gaps.length === 1 && rawAcc.every((x) => typeof x === 'string')) {
      return (rawAcc as string[]).map((x) => x.trim())
    }
    return []
  })

  const accepted: string[][] = []
  for (let idx = 0; idx < parsed.gaps.length; idx++) {
    const g = parsed.gaps[idx]
    if (g.base || g.answer === NULL_PARTICLE || !REQUIRED_SET.has(g.answer)) return null
    if (!g.noun || !/[가-힣A-Za-z0-9]/.test(g.noun)) return null
    const cleanNoun = g.noun.replace(/^[("'「『]+/u, '')
    if ((cleanNoun === '저' || cleanNoun === '나' || cleanNoun === '너') && g.answer === '가') return null
    // Demonstrativ 이/그 ist kein Nomen („이{가} 신발“ ist Unsinn); 께 nur bei Respektpersonen
    if (cleanNoun === '이' || cleanNoun === '그') return null
    // 도/만 nur mit Zwei-Satz-Kontext – allein wären auch 이/가, 을/를 richtig
    if ((g.answer === '도' || g.answer === '만') && (filled.match(/[.?!]/g) ?? []).length < 2) return null
    if (g.answer === '께' && !/(선생님|어머니|아버지|할머니|할아버지|부모님|님)$/.test(cleanNoun)) return null
    if (g.answer === '에' && NO_E_TIME_WORDS.includes(cleanNoun)) return null
    if (isAlternating(g.particle) && g.answer !== '하고' && g.answer !== formFor(g.particle, cleanNoun)) return null
    if (familyOf(g.answer) !== g.particle) return null

    if (g.answer === '께') {
      accepted.push([])
      continue
    }

    const alts = new Set<string>()
    for (const candidate of [...(g.accepted ?? []), ...perGapRaw[idx]]) {
      const c = candidate.trim()
      if (!c || c === g.answer || c === '께' || !REQUIRED_SET.has(c)) continue
      const fam = familyOf(c)
      if (!fam) continue
      if (isAlternating(fam) && c !== '하고' && c !== formFor(fam, cleanNoun)) continue
      if (c === '에' && NO_E_TIME_WORDS.includes(cleanNoun)) continue
      alts.add(c)
      if (fam === 'gwa') {
        if (c === '하고') alts.add(formFor('gwa', cleanNoun))
        else alts.add('하고')
      } else if (c === '에게') {
        alts.add('한테')
      } else if (c === '한테') {
        alts.add('에게')
      }
    }
    alts.delete(g.answer)
    accepted.push([...alts])
  }

  // Lücken auf eindeutige {Hauptlösung}-Schreibweise normieren (Alternativen stehen in accepted)
  let gapCursor = 0
  const normalizedKo = parsed.parts
    .map((p) => ('text' in p ? p.text : `{${parsed.gaps[gapCursor++].answer}}`))
    .join('')

  return { ko: normalizedKo, accepted }
}

function sanitizePart4Item(raw: unknown): ExamPart4Item | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const ko = fillSentence(stripNumberPrefix(String(o.ko ?? ''))).replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim()
  const de = stripNumberPrefix(String(o.de ?? '')).trim()
  if (!ko || !/[가-힣]/.test(ko) || !de) return null
  if (hasForbiddenPlainForms(ko)) return null
  return { ko, de }
}

function sanitizeGlossary(raw: unknown): ExamGlossaryItem[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: ExamGlossaryItem[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const o = item as Record<string, unknown>
    const ko = String(o.ko ?? '').trim()
    const de = String(o.de ?? '').trim()
    if (!ko || !/[가-힣]/.test(ko) || !de || seen.has(ko)) continue
    seen.add(ko)
    out.push({ ko, de })
  }
  return out
}

/** Liest das KI-JSON in eine strukturierte ExamPaper-Struktur ein (rein, ohne Netzwerk) */
export function parseExam(text: string, now = Date.now()): ExamPaper {
  const obj = extractJsonObject(text)
  const p1 = Array.isArray(obj.part1) ? obj.part1.map(sanitizePart1Item).filter((x): x is ExamPart1Item => !!x) : []
  const p2 = Array.isArray(obj.part2) ? obj.part2.map(sanitizePart2Item).filter((x): x is ExamPart2Item => !!x) : []
  const p3 = Array.isArray(obj.part3) ? obj.part3.map(sanitizePart3Item).filter((x): x is ExamPart3Item => !!x) : []
  const p4 = Array.isArray(obj.part4) ? obj.part4.map(sanitizePart4Item).filter((x): x is ExamPart4Item => !!x) : []
  const glossary = sanitizeGlossary(obj.glossary)
  return {
    id: `exam-${now.toString(36)}`,
    createdAt: now,
    part1: p1,
    part2: p2,
    part3: p3,
    part4: p4,
    glossary,
  }
}

/** Ermittelt alle in Teil 3 als Hauptlösung vorkommenden Pflicht-Partikelformen */
export function presentParticleForms(part3: ExamPart3Item[]): Set<ParticleForm> {
  const present = new Set<ParticleForm>()
  for (const item of part3) {
    try {
      for (const g of parseSentence(item.ko).gaps) {
        if (REQUIRED_SET.has(g.answer)) present.add(g.answer as ParticleForm)
      }
    } catch {
      /* ignorieren */
    }
  }
  return present
}

/** Konvertiert einen Pool-/Duell-Satz in ein gültiges ExamPart3Item; optional wird eine akzeptierte Form zur Hauptlösung erhoben */
function poolSentenceToPart3(ko: string, promoteForm?: ParticleForm): ExamPart3Item | null {
  let targetKo = ko
  if (promoteForm) {
    try {
      const parsed = parseSentence(ko)
      let promoted = false
      let idx = 0
      targetKo = parsed.parts
        .map((p) => {
          if ('text' in p) return p.text
          const g = parsed.gaps[idx++]
          if (!promoted && g.answer !== promoteForm && g.accept.includes(promoteForm)) {
            promoted = true
            return `{${promoteForm}}`
          }
          return `{${g.answer}}`
        })
        .join('')
      if (!promoted) return null
    } catch {
      return null
    }
  }
  return sanitizePart3Item({ ko: targetKo })
}

/** Kürzt Teil 3 auf höchstens max Sätze, ohne jemals die einzige Fundstelle einer der 17 Pflichtformen zu verlieren */
function trimPart3PreservingForms(part3: ExamPart3Item[], max = 25): ExamPart3Item[] {
  if (part3.length <= max) return part3
  const keepIdx = new Set<number>()
  for (const form of REQUIRED_PARTICLE_FORMS) {
    const idx = part3.findIndex((item) => {
      try {
        return parseSentence(item.ko).gaps.some((g) => g.answer === form)
      } catch {
        return false
      }
    })
    if (idx >= 0) keepIdx.add(idx)
  }
  for (let i = 0; i < part3.length && keepIdx.size < max; i++) keepIdx.add(i)
  return part3.filter((_, idx) => keepIdx.has(idx))
}

/**
 * Prüft Grammatik, Wortschatz (falls activeWords übergeben) und alle 17 Pflicht-Partikelformen.
 * Bei fillUp !== false (Standard) werden fehlende Formen und Sätze deterministisch aus DUEL_SENTENCES
 * (und falls nötig dem A1-Basis-Pool) ergänzt, sodass immer alle 17 Formen und ≥20 Sätze in Teil 3 stehen.
 */
export function validateExam(
  exam: ExamPaper,
  activeWords?: ExamVocabWord[],
  opts: { fillUp?: boolean; rnd?: () => number } = {},
): ExamValidation {
  const fillUp = opts.fillUp ?? true
  const rnd = opts.rnd ?? Math.random
  // Wortschatz-Filter aktiv, sobald nicht-leere Wortliste übergeben wurde
  const known = activeWords && activeWords.length > 0 ? buildExamLemmas(activeWords) : null

  const seenP1 = new Set<string>()
  const part1: ExamPart1Item[] = []
  for (const raw of exam.part1) {
    const s = sanitizePart1Item(raw)
    if (!s || seenP1.has(s.q)) continue
    seenP1.add(s.q)
    part1.push(s)
  }

  const seenP2 = new Set<string>()
  const part2: ExamPart2Item[] = []
  for (const raw of exam.part2) {
    const s = sanitizePart2Item(raw)
    if (!s || seenP2.has(s.stem)) continue
    seenP2.add(s.stem)
    part2.push(s)
  }

  const seenP3 = new Set<string>()
  const part3: ExamPart3Item[] = []
  let rejectedPart3 = 0
  for (const raw of exam.part3) {
    const s = sanitizePart3Item(raw)
    if (!s) {
      rejectedPart3++
      continue
    }
    const plain = fillSentence(s.ko)
    if (seenP3.has(plain)) continue
    if (known && checkVocab(s.ko, known, [], true).unknown.length > 0) {
      rejectedPart3++
      continue
    }
    seenP3.add(plain)
    part3.push(s)
  }

  const seenP4 = new Set<string>()
  const part4: ExamPart4Item[] = []
  let rejectedPart4 = 0
  for (const raw of exam.part4) {
    const s = sanitizePart4Item(raw)
    if (!s) {
      rejectedPart4++
      continue
    }
    if (seenP4.has(s.ko) || seenP3.has(s.ko)) continue
    if (known && checkVocab(s.ko, known, [], true).unknown.length > 0) {
      rejectedPart4++
      continue
    }
    seenP4.add(s.ko)
    part4.push(s)
  }

  const presentBefore = presentParticleForms(part3)
  const missingForms = REQUIRED_PARTICLE_FORMS.filter((f) => !presentBefore.has(f))

  const valid =
    part1.length >= 3 &&
    part2.length >= 4 &&
    part3.length >= 20 &&
    missingForms.length === 0 &&
    part4.length >= 5

  const glossary = sanitizeGlossary(exam.glossary)
  let filledUp = false

  if (fillUp && !valid) {
    for (const fb of FALLBACK_PART1) {
      if (part1.length >= 3) break
      if (!seenP1.has(fb.q)) {
        seenP1.add(fb.q)
        part1.push(fb)
        filledUp = true
      }
    }

    for (const fb of FALLBACK_PART2) {
      if (part2.length >= 4) break
      if (!seenP2.has(fb.stem)) {
        seenP2.add(fb.stem)
        part2.push(fb)
        filledUp = true
      }
    }

    // DUEL_SENTENCES bevorzugen, die zum eigenen Wortschatz passen; danach übrige DUEL_SENTENCES; zuletzt A1-Pool
    const duelShuffled = shuffle(DUEL_SENTENCES, rnd)
    const duelOrdered = known
      ? [
          ...duelShuffled.filter((s) => checkVocab(s.ko, known, [], true).unknown.length === 0),
          ...duelShuffled.filter((s) => checkVocab(s.ko, known, [], true).unknown.length > 0),
        ]
      : duelShuffled
    const a1PoolOrdered = shuffle(POOL.filter((s) => s.level <= 2), rnd)

    const tryAddPart3 = (item: ExamPart3Item | null): boolean => {
      if (!item) return false
      const plain = fillSentence(item.ko)
      if (seenP3.has(plain) || seenP4.has(plain)) return false
      seenP3.add(plain)
      part3.push(item)
      filledUp = true
      return true
    }

    // 1. Jede fehlende der 17 Pflichtformen gezielt ergänzen
    for (const form of REQUIRED_PARTICLE_FORMS) {
      if (presentParticleForms(part3).has(form)) continue
      let added = false
      // a) Direkter Hauptlösungs-Treffer in DUEL_SENTENCES
      for (const ds of duelOrdered) {
        const cand = poolSentenceToPart3(ds.ko)
        if (cand && parseSentence(cand.ko).gaps.some((g) => g.answer === form) && tryAddPart3(cand)) {
          added = true
          break
        }
      }
      // b) Akzeptierte Alternative in DUEL_SENTENCES zur Hauptlösung erheben (z. B. {와|하고} → {하고})
      if (!added) {
        for (const ds of duelOrdered) {
          const cand = poolSentenceToPart3(ds.ko, form)
          if (cand && tryAddPart3(cand)) {
            added = true
            break
          }
        }
      }
      // c) Rückfall auf A1-Basis-Pool (z. B. wenn 과, 와 und 하고 alle drei gleichzeitig fehlen)
      if (!added) {
        for (const ps of a1PoolOrdered) {
          const cand = poolSentenceToPart3(ps.ko) ?? poolSentenceToPart3(ps.ko, form)
          if (cand && parseSentence(cand.ko).gaps.some((g) => g.answer === form) && tryAddPart3(cand)) {
            break
          }
        }
      }
    }

    // 2. Auf mindestens 22 Sätze in Teil 3 auffüllen (Nie unter 20 starten; Sätze mit 2 Lücken zuerst für realistische Punktzahl)
    const twoGapFirst = [
      ...duelOrdered.filter((s) => {
        try {
          return parseSentence(s.ko).gaps.length >= 2
        } catch {
          return false
        }
      }),
      ...duelOrdered,
    ]
    for (const ds of twoGapFirst) {
      if (part3.length >= 22) break
      tryAddPart3(poolSentenceToPart3(ds.ko))
    }
    for (const ps of a1PoolOrdered) {
      if (part3.length >= 22) break
      tryAddPart3(poolSentenceToPart3(ps.ko))
    }

    // 3. Teil 4 auf 5 Übersetzungssätze auffüllen
    for (const ds of duelOrdered) {
      if (part4.length >= 5) break
      const plain = fillSentence(ds.ko)
      if (seenP3.has(plain) || seenP4.has(plain)) continue
      const item = sanitizePart4Item({ ko: plain, de: ds.de })
      if (item) {
        seenP4.add(item.ko)
        part4.push(item)
        filledUp = true
      }
    }

    // 4. Falls Rückfall-Sätze Vokabeln außerhalb des aktiven Wortschatzes nutzen: in der Wortliste erklären
    const glossByKo = new Map(GLOSSARY.map((g) => [g.ko, g]))
    const glossLemmas = GLOSSARY.map((g) => ({ ko: g.ko, kind: g.kind }))
    const existingGloss = new Set(glossary.map((g) => g.ko))
    const checkBase = known ?? EXAM_ALLOWED_LEMMAS
    for (const s of part3) {
      if (glossary.length >= 24) break
      const vc = checkVocab(s.ko, checkBase, glossLemmas, true)
      for (const ko of vc.newWords) {
        if (existingGloss.has(ko)) continue
        const g = glossByKo.get(ko)
        if (g) {
          existingGloss.add(ko)
          glossary.push({ ko: g.ko, de: g.de })
        }
      }
    }
  }

  return {
    exam: {
      ...exam,
      part1: part1.slice(0, 3),
      part2: part2.slice(0, 4),
      part3: trimPart3PreservingForms(part3, 25),
      part4: part4.slice(0, 5),
      glossary: glossary.slice(0, 24),
    },
    missingForms,
    rejectedPart3,
    rejectedPart4,
    valid,
    filledUp,
  }
}

function mergeExams(base: ExamPaper, extra: ExamPaper): ExamPaper {
  return {
    ...base,
    part1: [...base.part1, ...extra.part1],
    part2: [...base.part2, ...extra.part2],
    part3: [...base.part3, ...extra.part3],
    part4: [...base.part4, ...extra.part4],
    glossary: [...base.glossary, ...extra.glossary],
  }
}

/** Erstellt eine vollständige A1-Klausur über Gemini (inkl. höchstens einem gezielten Nachfrage-Aufruf + deterministischer Absicherung) */
export async function generateExam(
  apiKey: string,
  words: ExamVocabWord[],
  opts: {
    model?: string
    folders?: Folder[]
    onStatus?: StatusFn
    rnd?: () => number
  } = {},
): Promise<ExamPaper> {
  const rnd = opts.rnd ?? Math.random
  const active = opts.folders ? activeOnly(words, opts.folders) : words
  const vocab = pickExamVocab(active, 1500, rnd)
  const model = opts.model || DEFAULT_MODEL

  opts.onStatus?.('Klausuraufgaben werden von Gemini entworfen …')
  const { text } = await callGeminiWithFallback(
    apiKey,
    model,
    [{ text: buildExamPrompt(vocab) }],
    opts.onStatus,
    { timeoutMs: 90_000, budgetMs: 150_000 },
  )

  const initial = parseExam(text)
  const firstCheck = validateExam(initial, active, { fillUp: false, rnd })

  if (firstCheck.valid && firstCheck.exam.part3.length >= 22) {
    return firstCheck.exam
  }

  // Höchstens EIN gezielter Nachfrage-Aufruf für fehlende Sätze oder fehlende Partikelformen
  let combined = firstCheck.exam
  const needPart1 = Math.max(0, 3 - combined.part1.length)
  const needPart2 = Math.max(0, 4 - combined.part2.length)
  const needPart3 = Math.max(0, 23 - combined.part3.length)
  const needPart4 = Math.max(0, 5 - combined.part4.length)

  if (firstCheck.missingForms.length > 0 || needPart1 > 0 || needPart2 > 0 || needPart3 > 0 || needPart4 > 0) {
    try {
      opts.onStatus?.('Fehlende Klausursätze werden ergänzt …')
      const avoid = [
        ...combined.part3.map((s) => fillSentence(s.ko)),
        ...combined.part4.map((s) => s.ko),
      ]
      const followUpPrompt = buildExamPrompt(vocab, {
        missingForms: firstCheck.missingForms,
        needPart1,
        needPart2,
        needPart3: Math.max(needPart3, firstCheck.missingForms.length),
        needPart4,
        avoid,
      })
      const { text: extraText } = await callGeminiWithFallback(
        apiKey,
        model,
        [{ text: followUpPrompt }],
        opts.onStatus,
        { timeoutMs: 60_000, budgetMs: 95_000 },
      )
      combined = mergeExams(combined, parseExam(extraText))
    } catch {
      /* Schlägt die Nachfrage fehl, greift unten die deterministische Auffüllung mit DUEL_SENTENCES */
    }
  }

  return validateExam(combined, active, { fillUp: true, rnd }).exam
}
