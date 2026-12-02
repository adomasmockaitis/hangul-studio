import { describe, expect, it } from 'vitest'
import { WORKSHEET_A, WORKSHEET_B } from './examples'
import { buildExamPrompt, parseExam, presentParticleForms, validateExam } from './generate'
import { buildExamGradePrompt, emptyExamAnswers, gradeExam, gradeObjective, parseExamGrades, percentToNote } from './grade'
import { REQUIRED_PARTICLE_FORMS, type ExamPaper, type ExamVocabWord } from './types'

function seeded(seed = 12345) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

describe('buildExamPrompt', () => {
  it('enthält beide Übungsblätter wörtlich, alle 17 Pflichtpartikeln und das aktive Vokabular', () => {
    const vocab: ExamVocabWord[] = [
      { korean: '학교', german: 'Schule', wordType: 'noun' },
      { korean: '마시다', german: 'trinken', wordType: 'verb' },
    ]
    const prompt = buildExamPrompt(vocab)
    expect(prompt).toContain(WORKSHEET_A)
    expect(prompt).toContain(WORKSHEET_B)
    expect(prompt).toContain('학교=Schule')
    expect(prompt).toContain('마시다=trinken')
    for (const form of REQUIRED_PARTICLE_FORMS) {
      expect(prompt).toContain(form)
    }
  })

  it('erzeugt gezielten Nachfrage-Prompt für fehlende Partikelformen', () => {
    const prompt = buildExamPrompt([{ korean: '선생님', german: 'Lehrer' }], {
      missingForms: ['께', '하고'],
      needPart3: 5,
    })
    expect(prompt).toContain('께, 하고')
  })
})

describe('parseExam', () => {
  it('parst Beispiel-JSON (auch mit Codefences), normiert accepted und verwirft Grammatikfehler', () => {
    const sampleJson = '```json\n' + JSON.stringify({
      part1: [
        { q: '이름이 뭐예요?' },
        { q: '어느 나라 사람이에요?' },
        { q: '직업이 뭐예요?' },
      ],
      part2: [
        { stem: '이것은 바나나___', answer: '이에요' }, // absichtlich falsch im Roh-JSON → wird deterministisch zu 예요 korrigiert
        { stem: '티나는 대학생', answer: '이에요' },
      ],
      part3: [
        { ko: '저녁{에} 다름슈타트{에서} 친구를 만나요.', accepted: [[], []] },
        { ko: '마트에서 과자{와} 초콜릿{을} 사요.', accepted: [[], []] },
        { ko: '제 동생이 우리 언니{에게} 이메일을 써요.', accepted: [['께']] }, // 께 darf nicht akzeptiert werden, 한테 wird automatisch ergänzt
        { ko: '저는 선생님{께} 이메일을 써요.', accepted: [['에게', '한테']] }, // bei 께 bleibt accepted leer
        { ko: '저는 오늘{에} 집에 있어요.', accepted: [[]] }, // ungültig: 에 nach 오늘
        { ko: '저{가} 커피를 마셔요.', accepted: [[]] }, // ungültig: 저+가 muss 제가 sein
        { ko: '친구{이} 와요.', accepted: [[]] }, // ungültig: falsche Konsonantenform nach Vokal
      ],
      part4: [
        { ko: '저는 커피만 마셔요.', de: 'Ich trinke nur Kaffee.' },
        { ko: '저는 오늘에 시간이 있어요.', de: 'Ich habe heute Zeit.' }, // ungültig: 오늘에
      ],
      glossary: [
        { ko: '신발', de: 'Schuhe' },
        { ko: '신발', de: 'Duplikat' },
      ],
    }) + '\n```'

    const exam = parseExam(sampleJson, 1700000000000)
    expect(exam.part1).toHaveLength(3)
    expect(exam.part2).toEqual([
      { stem: '이것은 바나나', answer: '예요' },
      { stem: '티나는 대학생', answer: '이에요' },
    ])
    expect(exam.part3).toHaveLength(4)
    expect(exam.part3[1].accepted[0]).toContain('하고')
    expect(exam.part3[2].accepted[0]).toEqual(['한테'])
    expect(exam.part3[3].accepted[0]).toEqual([])
    expect(exam.part4).toEqual([{ ko: '저는 커피만 마셔요.', de: 'Ich trinke nur Kaffee.' }])
    expect(exam.glossary).toEqual([{ ko: '신발', de: 'Schuhe' }])
  })
})

describe('validateExam', () => {
  it('erkennt fehlende Partikelformen und füllt auf alle 17 Formen sowie mindestens 20 Sätze in Teil 3 auf', () => {
    const partial: ExamPaper = {
      id: 'test-1',
      createdAt: 1,
      part1: [{ q: '이름이 뭐예요?' }],
      part2: [{ stem: '이것은 바나나', answer: '예요' }],
      part3: [
        { ko: '비{가} 와요.', accepted: [[]] },
        { ko: '집{에} 가요.', accepted: [[]] },
      ],
      part4: [{ ko: '저는 커피만 마셔요.', de: 'Ich trinke nur Kaffee.' }],
      glossary: [],
    }

    const withoutFill = validateExam(partial, undefined, { fillUp: false, rnd: seeded(1) })
    expect(withoutFill.valid).toBe(false)
    expect(withoutFill.missingForms).toHaveLength(15)
    expect(withoutFill.missingForms).not.toContain('가')
    expect(withoutFill.missingForms).not.toContain('에')
    expect(withoutFill.missingForms).toContain('께')
    expect(withoutFill.missingForms).toContain('하고')

    const filled = validateExam(partial, undefined, { fillUp: true, rnd: seeded(1) })
    expect(filled.filledUp).toBe(true)
    expect(filled.missingForms).toHaveLength(15)
    expect(filled.exam.part1).toHaveLength(3)
    expect(filled.exam.part2).toHaveLength(4)
    expect(filled.exam.part3.length).toBeGreaterThanOrEqual(20)
    expect(filled.exam.part4).toHaveLength(5)

    const presentAfter = presentParticleForms(filled.exam.part3)
    for (const form of REQUIRED_PARTICLE_FORMS) {
      expect(presentAfter.has(form), `Pflichtform "${form}" muss in Teil 3 vorkommen`).toBe(true)
    }
  })

  it('verwirft in Teil 3 und 4 Sätze mit Inhaltswörtern außerhalb des aktiven Wortschatzes', () => {
    const activeWords: ExamVocabWord[] = [
      { korean: '커피', german: 'Kaffee', wordType: 'noun' },
      { korean: '마시다', german: 'trinken', wordType: 'verb' },
      { korean: '집', german: 'Haus', wordType: 'noun' },
    ]
    const draft: ExamPaper = {
      id: 'vocab-test',
      createdAt: 1,
      part1: [
        { q: '이름이 뭐예요?' },
        { q: '어느 나라 사람이에요?' },
        { q: '직업이 뭐예요?' },
      ],
      part2: [
        { stem: '이것은 커피', answer: '예요' },
        { stem: '저것은 집', answer: '이에요' },
        { stem: '이것은 제 집', answer: '이에요' },
        { stem: '저것은 우리 커피', answer: '예요' },
      ],
      part3: [
        // Erlaubt: 저 (Pronomen), 오늘 (Zeitwort), 커피, 마시다, 집, 있다
        { ko: '저는 오늘 집{에서} 커피{를} 마셔요.', accepted: [[], []] },
        // Verboten: 도서관 und 읽다 stehen nicht im aktiven Wortschatz
        { ko: '저는 도서관{에서} 책{을} 읽어요.', accepted: [[], []] },
      ],
      part4: [
        { ko: '저는 지금 집에 있어요.', de: 'Ich bin jetzt zu Hause.' },
        { ko: '우리 언니는 수박을 먹어요.', de: 'Meine Schwester isst Wassermelone.' }, // fremd: 언니, 수박, 먹다
      ],
      glossary: [],
    }

    const res = validateExam(draft, activeWords, { fillUp: false, rnd: seeded(7) })
    expect(res.rejectedPart3).toBe(1)
    expect(res.rejectedPart4).toBe(1)
    expect(res.exam.part3).toHaveLength(1)
    expect(res.exam.part3[0].ko).toBe('저는 오늘 집{에서} 커피{를} 마셔요.')
    expect(res.exam.part4).toHaveLength(1)
    expect(res.exam.part4[0].ko).toBe('저는 지금 집에 있어요.')
  })
})

describe('gradeObjective', () => {
  it('prüft Teil 2 sowie Teil 3 inkl. 과/와 ↔ 하고, 에게 ↔ 한테 (nicht 께) und weist ∅/leer ab', () => {
    const exam: ExamPaper = {
      id: 'grade-test',
      createdAt: 1,
      part1: [{ q: '이름이 뭐예요?' }],
      part2: [
        { stem: '이것은 바나나', answer: '예요' },
        { stem: '티나는 대학생', answer: '이에요' },
      ],
      part3: [
        { ko: '마트에서 과자{와} 빵{과} 우유{를} 사요.', accepted: [['하고'], ['하고'], []] },
        { ko: '엄마{하고} 형{하고} 가요.', accepted: [['와'], ['과']] },
        { ko: '친구{에게} 강아지{한테} 선생님{께} 줘요.', accepted: [['한테'], ['에게'], []] },
        { ko: '저는 오늘 집{에} 있어요.', accepted: [[]] },
      ],
      part4: [{ ko: '저는 커피만 마셔요.', de: 'Ich trinke nur Kaffee.' }],
      glossary: [],
    }

    const answers = emptyExamAnswers(exam)
    answers.part2 = [' 예요. ', '예요'] // 1. richtig, 2. falsch (대학생 braucht 이에요)
    answers.part3 = [
      ['하고', '하고', '를'], // alle 3 richtig (하고 gilt für 와 und 과)
      ['과', '과'],          // 1. falsch (엄마 endet auf Vokal → 와/하고, nicht 과!), 2. richtig (형 + 과)
      ['한테', '께', '한테'], // 1. richtig (에게 ↔ 한테), 2. falsch (께 nie Alternative), 3. falsch (선생님께 braucht 께)
      ['∅'],                // falsch: ∅ nicht nötig/erlaubt in Teil 3
    ]

    const res = gradeObjective(exam, answers)
    expect(res.part2Points).toBe(1)
    expect(res.part2Max).toBe(2)
    expect(res.part2[0].ok).toBe(true)
    expect(res.part2[1].ok).toBe(false)

    // Lücke 1: 3/3, Lücke 2: 1/2, Lücke 3: 1/3, Lücke 4: 0/1 => 5 / 9
    expect(res.part3[0].points).toBe(3)
    expect(res.part3[0].gaps[0].usedAlt).toBe(true)
    expect(res.part3[1].gaps.map((g) => g.ok)).toEqual([false, true])
    expect(res.part3[2].gaps.map((g) => g.ok)).toEqual([true, false, false])
    expect(res.part3[3].gaps[0].ok).toBe(false)
    expect(res.part3Points).toBe(5)
    expect(res.part3Max).toBe(9)

    // Auch leere Eingabe oder '-' liefert 0 Punkte
    answers.part3[3] = ['']
    expect(gradeObjective(exam, answers).part3[3].points).toBe(0)
    answers.part3[3] = ['-']
    expect(gradeObjective(exam, answers).part3[3].points).toBe(0)
  })
})

describe('percentToNote', () => {
  it('berechnet alle Notengrenzen exakt mit Komma und Bestehensstatus', () => {
    expect(percentToNote(100)).toEqual({ note: '1,0', grade: 1.0, passed: true })
    expect(percentToNote(95)).toEqual({ note: '1,0', grade: 1.0, passed: true })
    expect(percentToNote(94.9)).toEqual({ note: '1,3', grade: 1.3, passed: true })
    expect(percentToNote(90)).toEqual({ note: '1,3', grade: 1.3, passed: true })
    expect(percentToNote(89.9)).toEqual({ note: '1,7', grade: 1.7, passed: true })
    expect(percentToNote(85)).toEqual({ note: '1,7', grade: 1.7, passed: true })
    expect(percentToNote(80)).toEqual({ note: '2,0', grade: 2.0, passed: true })
    expect(percentToNote(75)).toEqual({ note: '2,3', grade: 2.3, passed: true })
    expect(percentToNote(70)).toEqual({ note: '2,7', grade: 2.7, passed: true })
    expect(percentToNote(65)).toEqual({ note: '3,0', grade: 3.0, passed: true })
    expect(percentToNote(60)).toEqual({ note: '3,3', grade: 3.3, passed: true })
    expect(percentToNote(55)).toEqual({ note: '3,7', grade: 3.7, passed: true })
    expect(percentToNote(50)).toEqual({ note: '4,0', grade: 4.0, passed: true })
    expect(percentToNote(49.9)).toEqual({ note: '5,0', grade: 5.0, passed: false })
    expect(percentToNote(0)).toEqual({ note: '5,0', grade: 5.0, passed: false })
  })
})

describe('parseExamGrades & gradeExam (offline)', () => {
  it('parst gültige KI-Bewertungen für Teil 1 und Teil 4 und weist falsche Längen ab', () => {
    const raw = '```json\n' + JSON.stringify({
      part1: [
        { points: 2, feedback: 'Perfekter Satz.', sample: '저는 레나예요.' },
        { points: 1, feedback: 'Partikel fehlt.', sample: '독일 사람이에요.' },
        { points: 0, feedback: 'Leer.', sample: '학생이에요.' },
      ],
      part4: [
        { points: 2, feedback: 'Richtig.', sample: 'Ich trinke nur Kaffee.' },
        { points: 1, feedback: '„nur“ fehlt.', sample: 'Ich habe heute Zeit.' },
      ],
    }) + '\n```'

    const parsed = parseExamGrades(raw, 3, 2)
    expect(parsed).not.toBeNull()
    expect(parsed!.part1.map((x) => x.points)).toEqual([2, 1, 0])
    expect(parsed!.part4.map((x) => x.points)).toEqual([2, 1])

    expect(parseExamGrades(raw, 2, 2)).toBeNull()
    expect(parseExamGrades('kein json', 3, 2)).toBeNull()
  })

  it('liefert ohne API-Key ein deterministisches Teilergebnis mit aiGraded = false', async () => {
    const exam: ExamPaper = {
      id: 'offline-exam',
      createdAt: 1,
      part1: [{ q: '이름이 뭐예요?' }],
      part2: [{ stem: '이것은 바나나', answer: '예요' }],
      part3: [{ ko: '집{에} 있어요.', accepted: [[]] }],
      part4: [{ ko: '저는 커피만 마셔요.', de: 'Ich trinke nur Kaffee.' }],
      glossary: [],
    }
    const answers = {
      part1: ['저는 민수예요.'],
      part2: ['예요'],
      part3: [['에']],
      part4: ['Ich trinke nur Kaffee.'],
    }
    const prompt = buildExamGradePrompt(exam, answers)
    expect(prompt).toContain('저는 민수예요.')
    expect(prompt).toContain('Ich trinke nur Kaffee.')

    const res = await gradeExam('', exam, answers)
    expect(res.aiGraded).toBe(false)
    expect(res.part2Points).toBe(1)
    expect(res.part3Points).toBe(1)
    expect(res.maxPoints).toBe(6)
  })
})

import { wrongAlternation as _wa, collectPart3Disputes as _cd, applyPart3Review as _ap, gradeObjective as _go } from './grade'
import { describe as _d, it as _it, expect as _ex } from 'vitest'
_d('Zweitprüfung Teil 3', () => {
  _it('erkennt falsche Vokal/Konsonant-Formen selbst', () => {
    _ex(_wa('는', '동생')).toBe(true)
    _ex(_wa('은', '동생')).toBe(false)
    _ex(_wa('가', '수도')).toBe(false)
    _ex(_wa('을', '친구')).toBe(true)
    _ex(_wa('에서', '집')).toBe(false)
  })
  _it('schickt nur abweichende, formrichtige Antworten zur Prüfung und übernimmt ok', () => {
    const exam: any = { part1: [], part2: [], part4: [], glossary: [], part3: [{ ko: '제 동생{이} 밥{을} 먹어요.', accepted: [[], []] }, { ko: '한국{의} 수도{는} 서울이에요.', accepted: [[], []] }] }
    const answers: any = { part1: [], part2: [], part4: [], part3: [['는', '을'], ['의', '가']] }
    const obj = _go(exam, answers)
    const d = _cd(exam, obj)
    _ex(d.map((x) => x.id)).toEqual(['1.1'])
    _ex(d[0].sentence).toBe('한국의 수도[___] 서울이에요.')
    const after = _ap(obj, [{ id: '1.1', ok: true, feedback: 'Auch richtig.' }])
    _ex(after.part3Points).toBe(obj.part3Points + 1)
  })
})
