import { callGeminiWithFallback, DEFAULT_MODEL, type StatusFn } from '../gemini'
import { endsInConsonant, lastChar, parseSentence } from '../particles/forms'
import type {
  AiExamGrades,
  ExamAnswers,
  ExamGradeResult,
  ExamPaper,
  NoteResult,
  ObjectiveGradeResult,
  Part2ItemGrade,
  Part3Dispute,
  Part3GapGrade,
  Part3ItemGrade,
  SubjectiveItemGrade,
} from './types'

/**
 * Prozentwert in deutsche Hochschulnote umrechnen:
 * ≥95 → 1,0 · ≥90 → 1,3 · ≥85 → 1,7 · ≥80 → 2,0 · ≥75 → 2,3 · ≥70 → 2,7 ·
 * ≥65 → 3,0 · ≥60 → 3,3 · ≥55 → 3,7 · ≥50 → 4,0 · <50 → 5,0 (nicht bestanden).
 */
export function percentToNote(percent: number): NoteResult {
  const p = Math.round(percent * 1e6) / 1e6
  const table: [number, string, number][] = [
    [95, '1,0', 1.0],
    [90, '1,3', 1.3],
    [85, '1,7', 1.7],
    [80, '2,0', 2.0],
    [75, '2,3', 2.3],
    [70, '2,7', 2.7],
    [65, '3,0', 3.0],
    [60, '3,3', 3.3],
    [55, '3,7', 3.7],
    [50, '4,0', 4.0],
  ]
  for (const [min, note, grade] of table) {
    if (p >= min) return { note, grade, passed: true }
  }
  return { note: '5,0', grade: 5.0, passed: false }
}

/** Leerzeichen, Satzzeichen und Groß-/Kleinschreibung für den deterministischen Antwortvergleich entfernen */
function cleanInput(raw: string): string {
  return raw.normalize('NFC').replace(/[\s.,!?·~"'()[\]{}_-]+/gu, '').toLowerCase()
}

export function emptyExamAnswers(exam: ExamPaper): ExamAnswers {
  return {
    part1: exam.part1.map(() => ''),
    part2: exam.part2.map(() => ''),
    part3: exam.part3.map((item) => {
      try {
        return parseSentence(item.ko).gaps.map(() => '')
      } catch {
        return ['']
      }
    }),
    part4: exam.part4.map(() => ''),
  }
}

/** Deterministische Bewertung von Teil 2 (예요/이에요) und Teil 3 (Partikel-Lücken) */
export function gradeObjective(exam: ExamPaper, answers: ExamAnswers): ObjectiveGradeResult {
  const part2: Part2ItemGrade[] = exam.part2.map((item, idx) => {
    const rawGiven = (answers.part2[idx] ?? '').trim()
    const givenClean = cleanInput(rawGiven)
    const stemClean = cleanInput(item.stem)
    const lastWord = cleanInput(item.stem.split(/\s+/).pop() ?? '')
    const expected = item.answer

    const ok =
      !!givenClean &&
      (givenClean === expected ||
        (!!stemClean && givenClean === stemClean + expected) ||
        (!!lastWord && givenClean === lastWord + expected))

    const ch = lastChar(item.stem)
    const cons = endsInConsonant(item.stem)
    const ruleText = cons
      ? `„${ch}“ endet auf einen Konsonanten (받침) → 이에요.`
      : `„${ch}“ endet auf einen Vokal (kein 받침) → 예요.`

    return {
      points: ok ? 1 : 0,
      maxPoints: 1,
      stem: item.stem,
      given: rawGiven,
      expected,
      ok,
      feedback: ok ? `Richtig! ${ruleText}` : `Richtig ist „${expected}“. ${ruleText}`,
    }
  })

  const part3: Part3ItemGrade[] = exam.part3.map((item, sIdx) => {
    const parsed = parseSentence(item.ko)
    const givenRow = answers.part3[sIdx] ?? []

    const gaps: Part3GapGrade[] = parsed.gaps.map((g, gIdx) => {
      const rawGiven = (givenRow[gIdx] ?? '').trim()
      const givenClean = cleanInput(rawGiven)
      const nounClean = cleanInput(g.noun)

      // Akzeptierte Alternativen: aus parseSentence (과/와 ↔ 하고, 에게 ↔ 한테, nie 께) + item.accepted[gIdx]
      const acceptedSet = new Set<string>()
      if (g.answer !== '께') {
        for (const a of [...(g.accepted ?? []), ...(item.accepted?.[gIdx] ?? [])]) {
          const cleanAlt = cleanInput(a)
          if (cleanAlt && cleanAlt !== g.answer && cleanAlt !== '께') acceptedSet.add(a.trim())
        }
      }
      const accepted = [...acceptedSet]
      const allValid = [g.answer, ...accepted]

      // ∅ ist in Teil 3 nicht gefragt: leere Eingabe oder Platzhalter wie ∅/- zählen immer als falsch (0 Punkte)
      let matched: string | null = null
      if (givenClean && givenClean !== '∅' && givenClean !== '0' && givenClean !== 'x') {
        for (const cand of allValid) {
          const candClean = cleanInput(cand)
          if (givenClean === candClean || (!!nounClean && givenClean === nounClean + candClean)) {
            matched = cand
            break
          }
        }
      }

      const ok = matched !== null
      const usedAlt = ok && matched !== g.answer
      const altSuffix = accepted.length ? ` (auch akzeptiert: ${accepted.join(', ')})` : ''
      const feedback = ok
        ? usedAlt
          ? `Akzeptierte Alternative „${matched}“ verwendet (Hauptlösung: „${g.answer}“).`
          : 'Richtig!'
        : `Richtig ist „${g.answer}“${altSuffix}.`

      return {
        given: rawGiven,
        expected: g.answer,
        accepted,
        ok,
        usedAlt,
        feedback,
      }
    })

    const points = gaps.reduce((sum, g) => sum + (g.ok ? 1 : 0), 0)
    return {
      ko: item.ko,
      points,
      maxPoints: gaps.length,
      gaps,
    }
  })

  const part2Points = part2.reduce((s, x) => s + x.points, 0)
  const part2Max = part2.length
  const part3Points = part3.reduce((s, x) => s + x.points, 0)
  const part3Max = part3.reduce((s, x) => s + x.maxPoints, 0)

  return {
    part2,
    part3,
    part2Points,
    part2Max,
    part3Points,
    part3Max,
    points: part2Points + part3Points,
    maxPoints: part2Max + part3Max,
  }
}

/** Prompt für die gemeinsame KI-Bewertung von Teil 1 (Koreanisch-Antworten) und Teil 4 (Deutsch-Übersetzungen) */
export function buildExamGradePrompt(exam: ExamPaper, answers: Pick<ExamAnswers, 'part1' | 'part4'>, disputes: Part3Dispute[] = []): string {
  const p3Lines = disputes.map((d) => `${d.id}: Satz: "${d.sentence}" | Musterlösung an der Lücke [___]: "${d.expected}" | Antwort der lernenden Person: "${d.given}"`)
  const p3Block = disputes.length
    ? [
        '',
        'ZWEITPRÜFUNG TEIL 3 (Partikel-Lücken, die von der Musterlösung abweichen):',
        '- Prüfe streng, ob die Antwort an der Lücke [___] im Satz-/Zwei-Satz-Kontext GENAUSO grammatisch korrekt und natürlich ist (z. B. 은/는 statt 이/가, wenn beides passt; 하고 statt 과/와; 한테 statt 에게).',
        '- "ok": true nur, wenn eine Lehrkraft die Antwort in einer A1-Klausur als richtig werten würde. Falsche Vokal/Konsonant-Form (z. B. 을 nach Vokal), 에 statt 에서 bei Handlungsorten, 에 bei 오늘/내일 usw. sind falsch.',
        '- "feedback": 1 kurzer Satz auf Deutsch (warum richtig/falsch).',
        '',
        '=== TEIL 3 (Zweitprüfung) ===',
        ...p3Lines,
      ]
    : []
  const p1Lines = exam.part1.map((item, i) => {
    const ans = (answers.part1[i] ?? '').trim()
    return `${i + 1}. Frage: "${item.q}" | Antwort der lernenden Person: "${ans || '(leer)'}"`
  })
  const p4Lines = exam.part4.map((item, i) => {
    const ans = (answers.part4[i] ?? '').trim()
    return `${i + 1}. Koreanisch: "${item.ko}" | Musterübersetzung: "${item.de}" | Antwort der lernenden Person: "${ans || '(leer)'}"`
  })

  return [
    'Du bewertest Teil 1 und Teil 4 einer Koreanisch-A1-Klausur einer deutschsprachigen lernenden Person.',
    '',
    'BEWERTUNGSREGELN TEIL 1 (Freie koreanische Antwort auf persönliche Frage, je 0–2 Punkte):',
    '- Der Inhalt ist völlig frei (jeder Name, jedes Land, jeder Beruf, jeder Ort usw. ist erlaubt!).',
    '- 2 Punkte: Antwortet inhaltlich passend auf die Frage in einem grammatisch korrekten koreanischen A1-Satz (höflicher Stil -아요/-어요/-해요/-이에요/-예요 oder -습니다).',
    '- 1 Punkt: Inhaltlich verständlich und passend, aber kleiner Grammatik-, Partikel- oder Schreibfehler (oder nur ein einzelnes Wort statt eines ganzen Satzes).',
    '- 0 Punkte: Leer, unverständlich, falsche Sprache oder antwortet überhaupt nicht auf die Frage.',
    '- Gib zu jeder Aufgabe "points" (0, 1 oder 2), "feedback" (kurze, freundliche Begründung auf Deutsch, 1 Satz) und "sample" (natürliche koreanische A1-Musterantwort als ganzer Satz) an.',
    '',
    'BEWERTUNGSREGELN TEIL 4 (Übersetzung Koreanisch → Deutsch, je 0–2 Punkte):',
    '- 2 Punkte: Bedeutung vollständig und richtig ins Deutsche übertragen (andere natürliche Wortwahl/Synonyme und harmlose deutsche Tippfehler ohne Bedeutungsänderung geben volle 2 Punkte; Höflichkeitsform „Sie“/„du“ oder „mein“/„unser“ bei 우리 je nach Kontext beides ok).',
    '- 1 Punkt: Grundbedeutung getroffen, aber kleiner inhaltlicher Fehler (z. B. Nuance wie „nur“/„auch“ fehlt, ein Wort ausgelassen oder falsche Zeitform).',
    '- 0 Punkte: Leer oder inhaltlich falsch.',
    '- Gib zu jeder Aufgabe "points" (0, 1 oder 2), "feedback" (kurze Begründung auf Deutsch, 1 Satz) und "sample" (korrekte deutsche Musterlösung) an.',
    '',
    '=== TEIL 1 ===',
    ...p1Lines,
    '',
    '=== TEIL 4 ===',
    ...p4Lines,
    ...p3Block,
    '',
    `Antworte AUSSCHLIESSLICH mit gültigem JSON mit genau ${exam.part1.length} Einträgen in "part1" und genau ${exam.part4.length} Einträgen in "part4"${disputes.length ? ` sowie ${disputes.length} Einträgen in "part3"` : ''}:`,
    disputes.length
      ? '{"part1":[{"points":2,"feedback":"…","sample":"저는 민수예요."}],"part4":[{"points":2,"feedback":"…","sample":"Ich trinke nur Kaffee."}],"part3":[{"id":"3.0","ok":false,"feedback":"…"}]}'
      : '{"part1":[{"points":2,"feedback":"…","sample":"저는 민수예요."}],"part4":[{"points":2,"feedback":"…","sample":"Ich trinke nur Kaffee."}]}',
  ].join('\n')
}

function clampPoints2(v: unknown): 0 | 1 | 2 {
  const n = Math.round(Number(v))
  if (n >= 2) return 2
  if (n === 1) return 1
  return 0
}

/** Liest die Gemini-Bewertung für Teil 1 und Teil 4 ein; liefert null bei ungültigem Format oder falscher Länge */
export function parseExamGrades(text: string, part1Count: number, part4Count: number): AiExamGrades | null {
  const cleaned = text.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/i, '').trim()
  let obj: Record<string, unknown> | null = null
  try {
    const parsed = JSON.parse(cleaned)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) obj = parsed as Record<string, unknown>
  } catch {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start >= 0 && end > start) {
      try {
        const parsed = JSON.parse(cleaned.slice(start, end + 1))
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) obj = parsed as Record<string, unknown>
      } catch {
        return null
      }
    }
  }
  if (!obj || !Array.isArray(obj.part1) || !Array.isArray(obj.part4)) return null
  if (obj.part1.length !== part1Count || obj.part4.length !== part4Count) return null

  const mapRow = (r: unknown) => {
    const o = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>
    return {
      points: clampPoints2(o.points),
      feedback: typeof o.feedback === 'string' ? o.feedback.trim() : '',
      sample: typeof o.sample === 'string' ? o.sample.trim() : '',
    }
  }

  const part3 = Array.isArray(obj.part3)
    ? obj.part3
        .map((r) => (r && typeof r === 'object' ? (r as Record<string, unknown>) : null))
        .filter((r): r is Record<string, unknown> => !!r && typeof r.id === 'string')
        .map((r) => ({ id: String(r.id).trim(), ok: r.ok === true, feedback: typeof r.feedback === 'string' ? r.feedback.trim() : '' }))
    : undefined

  return {
    part1: obj.part1.map(mapRow),
    part4: obj.part4.map(mapRow),
    ...(part3 ? { part3 } : {}),
  }
}

/** Falsche Vokal/Konsonant-Form (z. B. 동생는, 친구을) – das prüft die App selbst, nicht Gemini */
const ALTERNATING: Record<string, { cons: string; vow: string }> = {
  은: { cons: '은', vow: '는' }, 는: { cons: '은', vow: '는' },
  이: { cons: '이', vow: '가' }, 가: { cons: '이', vow: '가' },
  을: { cons: '을', vow: '를' }, 를: { cons: '을', vow: '를' },
  과: { cons: '과', vow: '와' }, 와: { cons: '과', vow: '와' },
}
export function wrongAlternation(given: string, word: string): boolean {
  const pair = ALTERNATING[given]
  const last = lastChar(word)
  if (!pair || !last || !/[가-힣]/.test(last)) return false
  return given !== (endsInConsonant(word) ? pair.cons : pair.vow)
}

/** Abweichende, nicht leere Teil-3-Antworten für die Zweitprüfung durch Gemini */
export function collectPart3Disputes(exam: ExamPaper, obj: ObjectiveGradeResult): Part3Dispute[] {
  const out: Part3Dispute[] = []
  obj.part3.forEach((item, si) => {
    // Wort direkt vor jeder Lücke (für die Vokal/Konsonant-Prüfung)
    const before = [...exam.part3[si].ko.matchAll(/\{[^}]*\}/g)].map((m) => {
      const head = exam.part3[si].ko.slice(0, m.index).replace(/\{([^}|]*)[^}]*\}/g, '$1')
      return head.split(/\s+/).pop() ?? ''
    })
    item.gaps.forEach((g, gi) => {
      if (g.ok || !g.given.trim()) return
      if (wrongAlternation(g.given.trim(), before[gi] ?? '')) return
      // Satz mit Musterlösung an allen anderen Lücken, die strittige Lücke als [___]
      let k = 0
      const sentence = exam.part3[si].ko.replace(/\{([^}]*)\}/g, (_m, inner: string) => (k++ === gi ? '[___]' : inner.split('|')[0]))
      out.push({ id: `${si}.${gi}`, sentence, given: g.given.trim(), expected: g.expected })
    })
  })
  return out
}

/** Übernimmt positive Zweitprüfungen in das deterministische Ergebnis (zählt dann als richtig) */
export function applyPart3Review(obj: ObjectiveGradeResult, review: { id: string; ok: boolean; feedback: string }[] | undefined): ObjectiveGradeResult {
  if (!review?.length) return obj
  const okIds = new Map(review.filter((r) => r.ok).map((r) => [r.id, r.feedback]))
  if (!okIds.size) return obj
  const part3 = obj.part3.map((item, si) => {
    const gaps = item.gaps.map((g, gi) => {
      const fb = okIds.get(`${si}.${gi}`)
      if (g.ok || fb === undefined) return g
      return { ...g, ok: true, usedAlt: true, feedback: fb || `Auch richtig (Musterlösung: ${g.expected}).` }
    })
    return { ...item, gaps, points: gaps.filter((g) => g.ok).length }
  })
  const part3Points = part3.reduce((s, x) => s + x.points, 0)
  return { ...obj, part3, part3Points, points: obj.part2Points + part3Points }
}

/**
 * Gesamtauswertung der Klausur:
 * Teil 2 + 3 deterministisch, Teil 1 + 4 in EINEM Gemini-Aufruf.
 * Schlägt Gemini fehl, wird trotzdem das deterministische Teilergebnis mit aiGraded = false zurückgegeben.
 */
export async function gradeExam(
  apiKey: string,
  exam: ExamPaper,
  answers: ExamAnswers,
  opts: { model?: string; onStatus?: StatusFn } = {},
): Promise<ExamGradeResult> {
  let obj = gradeObjective(exam, answers)
  const disputes = collectPart3Disputes(exam, obj)
  const part1Max = exam.part1.length * 2
  const part4Max = exam.part4.length * 2
  const maxPoints = part1Max + obj.maxPoints + part4Max

  let ai: AiExamGrades | null = null
  let aiError: string | undefined

  if (!apiKey.trim()) {
    aiError = 'Kein Gemini-API-Key hinterlegt.'
  } else {
    try {
      opts.onStatus?.('Gemini bewertet Teil 1 und Teil 4 …')
      const { text } = await callGeminiWithFallback(
        apiKey,
        opts.model || DEFAULT_MODEL,
        [{ text: buildExamGradePrompt(exam, answers, disputes) }],
        opts.onStatus,
        { timeoutMs: 45_000, budgetMs: 75_000 },
      )
      ai = parseExamGrades(text, exam.part1.length, exam.part4.length)
      if (!ai) aiError = 'Die KI-Bewertung konnte nicht gelesen werden.'
    } catch (e) {
      aiError = e instanceof Error ? e.message : 'Verbindungsfehler bei der KI-Bewertung.'
    }
  }

  if (!ai) {
    const totalPoints = obj.points
    const percent = maxPoints > 0 ? (totalPoints / maxPoints) * 100 : 0
    const { note, grade, passed } = percentToNote(percent)
    return {
      aiGraded: false,
      aiError,
      part1: null,
      part2: obj.part2,
      part3: obj.part3,
      part4: null,
      part1Points: 0,
      part1Max,
      part2Points: obj.part2Points,
      part2Max: obj.part2Max,
      part3Points: obj.part3Points,
      part3Max: obj.part3Max,
      part4Points: 0,
      part4Max,
      totalPoints,
      maxPoints,
      percent,
      note,
      grade,
      passed,
    }
  }

  obj = applyPart3Review(obj, ai.part3)

  const part1: SubjectiveItemGrade[] = exam.part1.map((_, i) => {
    const given = (answers.part1[i] ?? '').trim()
    const g = ai.part1[i]
    const empty = !given
    return {
      points: empty ? 0 : g.points,
      maxPoints: 2,
      given,
      sample: g.sample || '–',
      feedback: empty ? 'Keine Antwort abgegeben.' : g.feedback || (g.points === 2 ? 'Richtig!' : ''),
    }
  })

  const part4: SubjectiveItemGrade[] = exam.part4.map((item, i) => {
    const given = (answers.part4[i] ?? '').trim()
    const g = ai.part4[i]
    const empty = !given
    return {
      points: empty ? 0 : g.points,
      maxPoints: 2,
      given,
      sample: g.sample || item.de,
      feedback: empty ? 'Keine Übersetzung abgegeben.' : g.feedback || (g.points === 2 ? 'Richtig!' : ''),
    }
  })

  const part1Points = part1.reduce((s, x) => s + x.points, 0)
  const part4Points = part4.reduce((s, x) => s + x.points, 0)
  const totalPoints = part1Points + obj.points + part4Points
  const percent = maxPoints > 0 ? (totalPoints / maxPoints) * 100 : 0
  const { note, grade, passed } = percentToNote(percent)

  return {
    aiGraded: true,
    part1,
    part2: obj.part2,
    part3: obj.part3,
    part4,
    part1Points,
    part1Max,
    part2Points: obj.part2Points,
    part2Max: obj.part2Max,
    part3Points: obj.part3Points,
    part3Max: obj.part3Max,
    part4Points,
    part4Max,
    totalPoints,
    maxPoints,
    percent,
    note,
    grade,
    passed,
  }
}
