import { describe, expect, it } from 'vitest'
import { diagnoseParticleError, formatDiagnosisSteps } from './diagnosis'

describe('diagnoseParticleError – 3-Schritte-Diagnose', () => {
  it('erkennt 받침-Fehler bei 을/를 nach Konsonant (책)', () => {
    const res = diagnoseParticleError({
      noun: '책',
      expectedParticle: '을/를',
      expectedAnswer: '을',
      givenAnswer: '를',
      verbLemma: '읽다',
      verbForm: '읽어요',
    })
    expect(res.primary).toBe('batchim')
    expect(res.steps[2].isPrimary).toBe(true)
    expect(res.summary).toContain('받침')
    expect(res.summary).toContain('책을')
  })

  it('erkennt 받침-Fehler bei 을/를 nach Vokal (커피)', () => {
    const res = diagnoseParticleError({
      noun: '커피',
      expectedParticle: '을/를',
      expectedAnswer: '를',
      givenAnswer: '을',
      verbLemma: '마시다',
      verbForm: '마셔요',
    })
    expect(res.primary).toBe('batchim')
    expect(res.summary).toContain('커피를')
  })

  it('erkennt 받침-Fehler bei 과/와 (빵과 / 사과와)', () => {
    const res1 = diagnoseParticleError({
      noun: '빵',
      expectedParticle: '과/와',
      expectedAnswer: '과',
      givenAnswer: '와',
      verbLemma: '사다',
    })
    expect(res1.primary).toBe('batchim')
    expect(res1.summary).toContain('빵과')

    const res2 = diagnoseParticleError({
      noun: '사과',
      expectedParticle: '과/와',
      expectedAnswer: '와',
      givenAnswer: '과',
      verbLemma: '사다',
    })
    expect(res2.primary).toBe('batchim')
    expect(res2.summary).toContain('사과와')
  })

  it('erkennt ㄹ-Sonderfall bei (으)로 (서울로)', () => {
    const res = diagnoseParticleError({
      noun: '서울',
      expectedParticle: '(으)로',
      expectedAnswer: '로',
      givenAnswer: '으로',
      verbLemma: '가다',
    })
    expect(res.primary).toBe('batchim')
    expect(res.summary).toContain('ㄹ')
    expect(res.summary).toContain('서울로')
  })

  it('erkennt Verb-Fehler bei transitivem Verb (커피가 마셔요 -> 를)', () => {
    const res = diagnoseParticleError({
      noun: '커피',
      expectedParticle: '을/를',
      expectedAnswer: '를',
      givenAnswer: '가',
      verbLemma: '마시다',
      verbForm: '마셔요',
      contextKind: 'action',
    })
    expect(res.primary).toBe('verb')
    expect(res.steps[0].isPrimary).toBe(true)
    expect(res.summary).toContain('을/를')
  })

  it('erkennt Verb-Fehler bei 있다/없다 (돈을 없어요 -> 이)', () => {
    const res = diagnoseParticleError({
      noun: '돈',
      expectedParticle: '이/가',
      expectedAnswer: '이',
      givenAnswer: '을',
      verbLemma: '없다',
      verbForm: '없어요',
      contextKind: 'existence',
    })
    expect(res.primary).toBe('verb')
    expect(res.summary).toContain('이/가')
    expect(res.summary).toContain('돈이')
  })

  it('erkennt Verb-Fehler bei Adjektiv vs. 좋아하다 (날씨를 좋아요 / 음악가 좋아해요)', () => {
    const rAdj = diagnoseParticleError({
      noun: '날씨',
      expectedParticle: '이/가',
      expectedAnswer: '가',
      givenAnswer: '를',
      verbLemma: '좋다',
      verbForm: '좋아요',
      contextKind: 'state',
    })
    expect(rAdj.primary).toBe('verb')
    expect(rAdj.summary).toContain('날씨가')

    const rVerb = diagnoseParticleError({
      noun: '음악',
      expectedParticle: '을/를',
      expectedAnswer: '을',
      givenAnswer: '가',
      verbLemma: '좋아하다',
      verbForm: '좋아해요',
      contextKind: 'action',
    })
    expect(rVerb.primary).toBe('verb')
    expect(rVerb.summary).toContain('음악을')
  })

  it('unterscheidet Handlungsort 에서 von Ziel/Aufenthalt 에', () => {
    const rAction = diagnoseParticleError({
      noun: '도서관',
      expectedParticle: '에서',
      expectedAnswer: '에서',
      givenAnswer: '에',
      verbLemma: '공부하다',
      verbForm: '공부해요',
      contextKind: 'place_action',
    })
    expect(rAction.primary).toBe('verb')
    expect(rAction.summary).toContain('에서')

    const rDest = diagnoseParticleError({
      noun: '학교',
      expectedParticle: '에',
      expectedAnswer: '에',
      givenAnswer: '에서',
      verbLemma: '가다',
      verbForm: '가요',
      contextKind: 'place_dest',
    })
    expect(rDest.primary).toBe('verb')
    expect(rDest.summary).toContain('학교에')
  })

  it('erkennt Kontrast-Fehler bei 그렇지만 (라면를 -> 라면은)', () => {
    const res = diagnoseParticleError({
      noun: '라면',
      expectedParticle: '은/는',
      expectedAnswer: '은',
      givenAnswer: '를',
      verbLemma: '먹다',
      contextKind: 'contrast',
      sentenceKo: '빵은 먹어요. 그렇지만 라면은 안 먹어요.',
    })
    expect(res.primary).toBe('contrast')
    expect(res.steps[1].isPrimary).toBe(true)
    expect(res.summary).toContain('은/는')
  })

  it('erkennt Logik-Fehler zwischen 도 und 만', () => {
    const rExcl = diagnoseParticleError({
      noun: '물',
      expectedParticle: '만',
      expectedAnswer: '만',
      givenAnswer: '도',
      verbLemma: '마시다',
      contextKind: 'exclusion',
    })
    expect(rExcl.primary).toBe('contrast')
    expect(rExcl.summary).toContain('물만')

    const rAdd = diagnoseParticleError({
      noun: '차',
      expectedParticle: '도',
      expectedAnswer: '도',
      givenAnswer: '만',
      verbLemma: '비싸다',
      contextKind: 'addition',
    })
    expect(rAdd.primary).toBe('contrast')
    expect(rAdd.summary).toContain('차도')
  })

  it('erkennt relative Zeitwörter mit Ø (내일에 -> 내일)', () => {
    const res = diagnoseParticleError({
      noun: '내일',
      expectedParticle: '∅',
      expectedAnswer: '∅',
      givenAnswer: '에',
      verbLemma: '가다',
      contextKind: 'relative_time',
    })
    expect(res.primary).toBe('contrast')
    expect(res.summary).toContain('내일')
    expect(res.summary).toContain('ohne Partikel')
  })

  it('erkennt Empfänger-Partikeln (에게/한테/께 vs. 에)', () => {
    const rPerson = diagnoseParticleError({
      noun: '친구',
      expectedParticle: '에게',
      expectedAnswer: '에게',
      givenAnswer: '에',
      verbLemma: '주다',
      contextKind: 'living_recipient',
    })
    expect(rPerson.primary).toBe('contrast')
    expect(rPerson.summary).toContain('친구에게')

    const rHon = diagnoseParticleError({
      noun: '선생님',
      expectedParticle: '께',
      expectedAnswer: '께',
      givenAnswer: '에',
      verbLemma: '드리다',
      contextKind: 'honorific_recipient',
    })
    expect(rHon.primary).toBe('contrast')
    expect(rHon.summary).toContain('선생님께')

    const rPlace = diagnoseParticleError({
      noun: '학교',
      expectedParticle: '에',
      expectedAnswer: '에',
      givenAnswer: '에게',
      verbLemma: '보내다',
    })
    expect(rPlace.primary).toBe('contrast')
    expect(rPlace.summary).toContain('학교에')
  })

  it('erkennt Kontraktionsfehler (저가 -> 제가, 저의 -> 제)', () => {
    const r1 = diagnoseParticleError({
      noun: '저',
      expectedParticle: '이/가',
      expectedAnswer: '제가',
      givenAnswer: '저가',
      verbLemma: '하다',
    })
    expect(r1.primary).toBe('contrast')
    expect(r1.summary).toContain('제가')

    const r2 = diagnoseParticleError({
      noun: '저',
      expectedParticle: '의',
      expectedAnswer: '제',
      givenAnswer: '저의',
      verbLemma: '이다',
    })
    expect(r2.primary).toBe('contrast')
    expect(r2.summary).toContain('제')
  })

  it('erkennt Verneinungsfehler (못 bei Adjektiven vs. 안/못 bei Handlungen)', () => {
    const rAdj = diagnoseParticleError({
      noun: '',
      expectedParticle: '안',
      expectedAnswer: '안',
      givenAnswer: '못',
      verbLemma: '좋다',
      verbForm: '좋아요',
      contextKind: 'negation_choice',
    })
    expect(rAdj.primary).toBe('verb')
    expect(rAdj.summary).toContain('Adjektiv')

    const rCan = diagnoseParticleError({
      noun: '',
      expectedParticle: '못',
      expectedAnswer: '못',
      givenAnswer: '안',
      verbLemma: '먹다',
      verbForm: '먹어요',
      contextKind: 'negation_ability',
    })
    expect(rCan.primary).toBe('contrast')
    expect(rCan.summary).toContain('못')
  })

  it('liefert stets 3 geordnete Schritte mit genau einem Primärgrund und kompaktem Summary', () => {
    const res = diagnoseParticleError({
      noun: '책',
      expectedParticle: '을/를',
      expectedAnswer: '을',
      givenAnswer: '이',
      verbLemma: '읽다',
    })
    expect(res.steps.map((s) => s.step)).toEqual(['verb', 'contrast', 'batchim'])
    expect(res.steps.filter((s) => s.isPrimary)).toHaveLength(1)
    expect(res.summary.length).toBeGreaterThan(10)
    expect(res.summary.length).toBeLessThan(240)
    expect(formatDiagnosisSteps(res).split('\n')).toHaveLength(3)
  })
})
