import { describe, expect, it } from 'vitest'
import {
  IRREGULAR_LEXICON,
  classifyLemma,
  conjugate,
  extractStem,
  type ConjugateOptions,
  type IrregularityGroup,
} from './morphology'

const OPT_PRES_INF: ConjugateOptions = { tense: 'present', style: 'informal', honorific: false }
const OPT_PRES_FORM: ConjugateOptions = { tense: 'present', style: 'formal', honorific: false }
const OPT_HON_PRES_INF: ConjugateOptions = { tense: 'present', style: 'informal', honorific: true }
const OPT_PAST_INF: ConjugateOptions = { tense: 'past', style: 'informal', honorific: false }

describe('SPEC 4.4 Starter-Paket Teil 1 – alle 51 Basis-Verben und -Adjektive', () => {
  it.each<[string, string, string, string, string]>([
    ['이다', '이에요/예요', '입니다', '이세요/세요', '이었어요/였어요'],
    ['있다', '있어요', '있습니다', '계세요', '있었어요'],
    ['없다', '없어요', '없습니다', '없으세요', '없었어요'],
    ['가다', '가요', '갑니다', '가세요', '갔어요'],
    ['오다', '와요', '옵니다', '오세요', '왔어요'],
    ['살다', '살아요', '삽니다', '사세요', '살았어요'],
    ['먹다', '먹어요', '먹습니다', '드세요', '먹었어요'],
    ['마시다', '마셔요', '마십니다', '드세요', '마셨어요'],
    ['보다', '봐요', '봅니다', '보세요', '봤어요'],
    ['듣다', '들어요', '듣습니다', '들으세요', '들었어요'],
    ['읽다', '읽어요', '읽습니다', '읽으세요', '읽었어요'],
    ['쓰다', '써요', '씁니다', '쓰세요', '썼어요'],
    ['사다', '사요', '삽니다', '사세요', '샀어요'],
    ['만들다', '만들어요', '만듭니다', '만드세요', '만들었어요'],
    ['하다', '해요', '합니다', '하세요', '했어요'],
    ['공부하다', '공부해요', '공부합니다', '공부하세요', '공부했어요'],
    ['배우다', '배워요', '배웁니다', '배우세요', '배웠어요'],
    ['일하다', '일해요', '일합니다', '일하세요', '일했어요'],
    ['요리하다', '요리해요', '요리합니다', '요리하세요', '요리했어요'],
    ['노래하다', '노래해요', '노래합니다', '노래하세요', '노래했어요'],
    ['쇼핑하다', '쇼핑해요', '쇼핑합니다', '쇼핑하세요', '쇼핑했어요'],
    ['사랑하다', '사랑해요', '사랑합니다', '사랑하세요', '사랑했어요'],
    ['좋아하다', '좋아해요', '좋아합니다', '좋아하세요', '좋아했어요'],
    ['싫어하다', '싫어해요', '싫어합니다', '싫어하세요', '싫어했어요'],
    ['만나다', '만나요', '만납니다', '만나세요', '만났어요'],
    ['기다리다', '기다려요', '기다립니다', '기다리세요', '기다렸어요'],
    ['주다', '줘요', '줍니다', '주세요', '줬어요'],
    ['보내다', '보내요', '보냅니다', '보내세요', '보냈어요'],
    ['자다', '자요', '잡니다', '주무세요', '잤어요'],
    ['일어나다', '일어나요', '일어납니다', '일어나세요', '일어났어요'],
    ['춤을 추다', '춤을 춰요', '춤을 춥니다', '춤을 추세요', '춤을 췄어요'],
    ['좋다', '좋아요', '좋습니다', '좋으세요', '좋았어요'],
    ['싫다', '싫어요', '싫습니다', '싫으세요', '싫었어요'],
    ['맛있다', '맛있어요', '맛있습니다', '맛있으세요', '맛있었어요'],
    ['맛없다', '맛없어요', '맛없습니다', '맛없으세요', '맛없었어요'],
    ['재미있다', '재미있어요', '재미있습니다', '재미있으세요', '재미있었어요'],
    ['예쁘다', '예뻐요', '예쁩니다', '예쁘세요', '예뻤어요'],
    ['멋있다', '멋있어요', '멋있습니다', '멋있으세요', '멋있었어요'],
    ['귀엽다', '귀여워요', '귀엽습니다', '귀여우세요', '귀여웠어요'],
    ['크다', '커요', '큽니다', '크세요', '컸어요'],
    ['작다', '작아요', '작습니다', '작으세요', '작았어요'],
    ['싸다', '싸요', '쌉니다', '싸세요', '쌌어요'],
    ['비싸다', '비싸요', '비쌉니다', '비싸세요', '비쌌어요'],
    ['아프다', '아파요', '아픕니다', '아프세요', '아팠어요'],
    ['춥다', '추워요', '춥습니다', '추우세요', '추웠어요'],
    ['덥다', '더워요', '덥습니다', '더우세요', '더웠어요'],
    ['따뜻하다', '따뜻해요', '따뜻합니다', '따뜻하세요', '따뜻했어요'],
    ['맵다', '매워요', '맵습니다', '매우세요', '매웠어요'],
    ['바쁘다', '바빠요', '바쁩니다', '바쁘세요', '바빴어요'],
    ['피곤하다', '피곤해요', '피곤합니다', '피곤하세요', '피곤했어요'],
    ['괜찮다', '괜찮아요', '괜찮습니다', '괜찮으세요', '괜찮았어요'],
  ])('%s -> Präsens/Formell/Honorativ/Vergangenheit', (lemma, presInf, presForm, honInf, pastInf) => {
    expect(conjugate(lemma, OPT_PRES_INF).form).toBe(presInf)
    expect(conjugate(lemma, OPT_PRES_FORM).form).toBe(presForm)
    expect(conjugate(lemma, OPT_HON_PRES_INF).form).toBe(honInf)
    expect(conjugate(lemma, OPT_PAST_INF).form).toBe(pastInf)
  })
})

describe('SPEC 4.4 Starter-Paket Teil 2 – alle 28 Aufbau-Verben, -Adjektive und Honorativa', () => {
  it.each<[string, string, string, string, string]>([
    ['타다', '타요', '탑니다', '타세요', '탔어요'],
    ['걷다', '걸어요', '걷습니다', '걸으세요', '걸었어요'],
    ['묻다', '물어요', '묻습니다', '물으세요', '물었어요'],
    ['받다', '받아요', '받습니다', '받으세요', '받았어요'],
    ['치다', '쳐요', '칩니다', '치세요', '쳤어요'],
    ['쉬다', '쉬어요', '쉽니다', '쉬세요', '쉬었어요'],
    ['놀다', '놀아요', '놉니다', '노세요', '놀았어요'],
    ['넣다', '넣어요', '넣습니다', '넣으세요', '넣었어요'],
    ['깨다', '깨요', '깹니다', '깨세요', '깼어요'],
    ['산책하다', '산책해요', '산책합니다', '산책하세요', '산책했어요'],
    ['조깅하다', '조깅해요', '조깅합니다', '조깅하세요', '조깅했어요'],
    ['운동하다', '운동해요', '운동합니다', '운동하세요', '운동했어요'],
    ['전화하다', '전화해요', '전화합니다', '전화하세요', '전화했어요'],
    ['연습하다', '연습해요', '연습합니다', '연습하세요', '연습했어요'],
    ['깨끗하다', '깨끗해요', '깨끗합니다', '깨끗하세요', '깨끗했어요'],
    ['시원하다', '시원해요', '시원합니다', '시원하세요', '시원했어요'],
    ['행복하다', '행복해요', '행복합니다', '행복하세요', '행복했어요'],
    ['건강하다', '건강해요', '건강합니다', '건강하세요', '건강했어요'],
    ['빠르다', '빨라요', '빠릅니다', '빠르세요', '빨랐어요'],
    ['쉽다', '쉬워요', '쉽습니다', '쉬우세요', '쉬웠어요'],
    ['어렵다', '어려워요', '어렵습니다', '어려우세요', '어려웠어요'],
    ['고맙다', '고마워요', '고맙습니다', '고마우세요', '고마웠어요'],
    ['반갑다', '반가워요', '반갑습니다', '반가우세요', '반가웠어요'],
    ['미안하다', '미안해요', '미안합니다', '미안하세요', '미안했어요'],
    ['죄송하다', '죄송해요', '죄송합니다', '죄송하세요', '죄송했어요'],
    ['드시다', '드세요', '드십니다', '드세요', '드셨어요'],
    ['주무시다', '주무세요', '주무십니다', '주무세요', '주무셨어요'],
    ['계시다', '계세요', '계십니다', '계세요', '계셨어요'],
  ])('%s -> Präsens/Formell/Honorativ/Vergangenheit', (lemma, presInf, presForm, honInf, pastInf) => {
    expect(conjugate(lemma, OPT_PRES_INF).form).toBe(presInf)
    expect(conjugate(lemma, OPT_PRES_FORM).form).toBe(presForm)
    expect(conjugate(lemma, OPT_HON_PRES_INF).form).toBe(honInf)
    expect(conjugate(lemma, OPT_PAST_INF).form).toBe(pastInf)
  })
})

describe('Vokalkontraktionen, Kopula 이다/아니다 und formelle Fragen', () => {
  it.each<[string, ConjugateOptions, string]>([
    ['되다', OPT_PRES_INF, '돼요'],
    ['되다', OPT_PAST_INF, '됐어요'],
    ['서다', OPT_PRES_INF, '서요'],
    ['서다', OPT_PAST_INF, '섰어요'],
    ['세다', OPT_PRES_INF, '세요'],
    ['내다', OPT_PRES_INF, '내요'],
    ['내다', OPT_PAST_INF, '냈어요'],
    ['아니다', OPT_PRES_INF, '아니에요'],
    ['아니다', OPT_PRES_FORM, '아닙니다'],
    ['아니다', { ...OPT_PRES_FORM, question: true }, '아닙니까'],
    ['아니다', OPT_PAST_INF, '아니었어요'],
    ['아니다', { tense: 'past', style: 'formal', honorific: false }, '아니었습니다'],
    ['아니다', { tense: 'past', style: 'formal', honorific: true }, '아니셨습니다'],
    ['이다', { ...OPT_PRES_INF, hasBatchim: true }, '이에요'],
    ['이다', { ...OPT_PRES_INF, hasBatchim: false }, '예요'],
    ['이다', { ...OPT_PRES_FORM, question: true }, '입니까'],
    ['이다', { ...OPT_PAST_INF, hasBatchim: true }, '이었어요'],
    ['이다', { ...OPT_PAST_INF, hasBatchim: false }, '였어요'],
    ['이다', { tense: 'past', style: 'formal', honorific: false, hasBatchim: true }, '이었습니다'],
    ['이다', { tense: 'past', style: 'formal', honorific: false, hasBatchim: false }, '였습니다'],
    ['이다', { ...OPT_HON_PRES_INF, hasBatchim: true }, '이세요'],
    ['이다', { ...OPT_HON_PRES_INF, hasBatchim: false }, '세요'],
    ['이다', { ...OPT_PRES_INF, negation: 'an' }, '아니에요'],
    ['먹다', { ...OPT_PRES_FORM, question: true }, '먹습니까'],
    ['가다', { ...OPT_PRES_FORM, question: true }, '갑니까'],
    ['살다', { ...OPT_PRES_FORM, question: true }, '삽니까'],
    ['먹다', { tense: 'past', style: 'formal', honorific: false, question: true }, '먹었습니까'],
    ['먹다', { tense: 'past', style: 'formal', honorific: true }, '드셨습니다'],
    ['먹다', { tense: 'past', style: 'formal', honorific: true, question: true }, '드셨습니까'],
    ['말하다', OPT_HON_PRES_INF, '말씀하세요'],
    ['말하다', { tense: 'past', style: 'informal', honorific: true }, '말씀하셨어요'],
    ['말하다', { tense: 'present', style: 'formal', honorific: true }, '말씀하십니다'],
  ])('%s (%j) -> %s', (lemma, opts, expected) => {
    expect(conjugate(lemma, opts).form).toBe(expected)
  })
})

describe('Unregelmäßige Gruppen und Ausnahmen', () => {
  it.each<[string, IrregularityGroup, string, string, string, string]>([
    // ㅂ-Unregelmäßige -> 우
    ['춥다', 'p-u', '추워요', '춥습니다', '추우세요', '추웠어요'],
    ['덥다', 'p-u', '더워요', '덥습니다', '더우세요', '더웠어요'],
    ['맵다', 'p-u', '매워요', '맵습니다', '매우세요', '매웠어요'],
    ['고맙다', 'p-u', '고마워요', '고맙습니다', '고마우세요', '고마웠어요'],
    ['쉽다', 'p-u', '쉬워요', '쉽습니다', '쉬우세요', '쉬웠어요'],
    ['어렵다', 'p-u', '어려워요', '어렵습니다', '어려우세요', '어려웠어요'],
    ['귀엽다', 'p-u', '귀여워요', '귀엽습니다', '귀여우세요', '귀여웠어요'],
    ['반갑다', 'p-u', '반가워요', '반갑습니다', '반가우세요', '반가웠어요'],
    // ㅂ-Unregelmäßige -> 오
    ['돕다', 'p-o', '도와요', '돕습니다', '도우세요', '도왔어요'],
    ['곱다', 'p-o', '고와요', '곱습니다', '고우세요', '고왔어요'],
    // ㅂ-Ausnahmen (regelmäßig)
    ['입다', 'regular', '입어요', '입습니다', '입으세요', '입었어요'],
    ['잡다', 'regular', '잡아요', '잡습니다', '잡으세요', '잡았어요'],
    // ㄷ-Unregelmäßige -> ㄹ
    ['듣다', 'd-l', '들어요', '듣습니다', '들으세요', '들었어요'],
    ['걷다', 'd-l', '걸어요', '걷습니다', '걸으세요', '걸었어요'],
    ['묻다', 'd-l', '물어요', '묻습니다', '물으세요', '물었어요'],
    // ㄷ-Ausnahmen (regelmäßig)
    ['받다', 'regular', '받아요', '받습니다', '받으세요', '받았어요'],
    ['닫다', 'regular', '닫아요', '닫습니다', '닫으세요', '닫았어요'],
    // ㅡ-Ausfall
    ['쓰다', 'eu-drop', '써요', '씁니다', '쓰세요', '썼어요'],
    ['크다', 'eu-drop', '커요', '큽니다', '크세요', '컸어요'],
    ['바쁘다', 'eu-drop', '바빠요', '바쁩니다', '바쁘세요', '바빴어요'],
    ['아프다', 'eu-drop', '아파요', '아픕니다', '아프세요', '아팠어요'],
    ['예쁘다', 'eu-drop', '예뻐요', '예쁩니다', '예쁘세요', '예뻤어요'],
    ['고프다', 'eu-drop', '고파요', '고픕니다', '고프세요', '고팠어요'],
    ['기쁘다', 'eu-drop', '기뻐요', '기쁩니다', '기쁘세요', '기뻤어요'],
    ['따르다', 'eu-drop', '따라요', '따릅니다', '따르세요', '따랐어요'],
    ['들르다', 'eu-drop', '들러요', '들릅니다', '들르세요', '들렀어요'],
    // ㄹ-Wegfall
    ['살다', 'l-drop', '살아요', '삽니다', '사세요', '살았어요'],
    ['만들다', 'l-drop', '만들어요', '만듭니다', '만드세요', '만들었어요'],
    ['놀다', 'l-drop', '놀아요', '놉니다', '노세요', '놀았어요'],
    ['알다', 'l-drop', '알아요', '압니다', '아세요', '알았어요'],
    // 르-Unregelmäßige
    ['빠르다', 'reu', '빨라요', '빠릅니다', '빠르세요', '빨랐어요'],
    ['모르다', 'reu', '몰라요', '모릅니다', '모르세요', '몰랐어요'],
    ['부르다', 'reu', '불러요', '부릅니다', '부르세요', '불렀어요'],
    // 러- und ㅜ-Ausnahmen
    ['이르다', 'reo', '이르러요', '이릅니다', '이르세요', '이르렀어요'],
    ['푸다', 'u-drop', '퍼요', '풉니다', '푸세요', '펐어요'],
  ])('%s (%s)', (lemma, group, presInf, presForm, honInf, pastInf) => {
    expect(classifyLemma(lemma)).toBe(group)
    expect(conjugate(lemma, OPT_PRES_INF).form).toBe(presInf)
    expect(conjugate(lemma, OPT_PRES_FORM).form).toBe(presForm)
    expect(conjugate(lemma, OPT_HON_PRES_INF).form).toBe(honInf)
    expect(conjugate(lemma, OPT_PAST_INF).form).toBe(pastInf)
  })
})

describe('ㅅ-Unregelmäßige (s-drop) und regelmäßige ㅅ-Gegenbeispiele', () => {
  it.each<[string, IrregularityGroup]>([
    ['낫다', 's-drop'],
    ['짓다', 's-drop'],
    ['붓다', 's-drop'],
    ['잇다', 's-drop'],
    ['씻다', 'regular'],
    ['웃다', 'regular'],
    ['벗다', 'regular'],
    ['빼앗다', 'regular'],
  ])('classifyLemma(%s) -> %s', (lemma, expectedGroup) => {
    expect(classifyLemma(lemma)).toBe(expectedGroup)
  })

  it.each<[string, ConjugateOptions, string]>([
    // ㅅ-Unregelmäßige
    ['낫다', OPT_PRES_INF, '나아요'],
    ['낫다', OPT_PAST_INF, '나았어요'],
    ['낫다', OPT_HON_PRES_INF, '나으세요'],
    ['낫다', OPT_PRES_FORM, '낫습니다'],

    ['짓다', OPT_PRES_INF, '지어요'],
    ['짓다', OPT_PAST_INF, '지었어요'],
    ['짓다', OPT_HON_PRES_INF, '지으세요'],
    ['짓다', OPT_PRES_FORM, '짓습니다'],

    ['붓다', OPT_PRES_INF, '부어요'],
    ['붓다', OPT_PAST_INF, '부었어요'],
    ['붓다', OPT_HON_PRES_INF, '부으세요'],
    ['붓다', OPT_PRES_FORM, '붓습니다'],

    ['잇다', OPT_PRES_INF, '이어요'],
    ['잇다', OPT_PAST_INF, '이었어요'],
    ['잇다', OPT_HON_PRES_INF, '이으세요'],
    ['잇다', OPT_PRES_FORM, '잇습니다'],

    // Regelmäßige ㅅ-Gegenbeispiele
    ['씻다', OPT_PRES_INF, '씻어요'],
    ['씻다', OPT_PAST_INF, '씻었어요'],
    ['씻다', OPT_HON_PRES_INF, '씻으세요'],
    ['씻다', OPT_PRES_FORM, '씻습니다'],

    ['웃다', OPT_PRES_INF, '웃어요'],
    ['웃다', OPT_PAST_INF, '웃었어요'],
    ['웃다', OPT_HON_PRES_INF, '웃으세요'],
    ['웃다', OPT_PRES_FORM, '웃습니다'],

    ['벗다', OPT_PRES_INF, '벗어요'],
    ['벗다', OPT_PAST_INF, '벗었어요'],
    ['벗다', OPT_HON_PRES_INF, '벗으세요'],
    ['벗다', OPT_PRES_FORM, '벗습니다'],

    ['빼앗다', OPT_PRES_INF, '빼앗아요'],
    ['빼앗다', OPT_PAST_INF, '빼앗았어요'],
    ['빼앗다', OPT_HON_PRES_INF, '빼앗으세요'],
    ['빼앗다', OPT_PRES_FORM, '빼앗습니다'],
  ])('%s (%j) -> %s', (lemma, opts, expected) => {
    expect(conjugate(lemma, opts).form).toBe(expected)
  })

  it('liefert deutsche Erklärung und -지 않다 für ㅅ-Unregelmäßige', () => {
    const res = conjugate('낫다', OPT_PRES_INF)
    expect(res.explanation).toContain('ㅅ-Unregelmäßigkeit')
    expect(res.explanation).toContain('ㅅ fällt weg')
    expect(conjugate('낫다', { ...OPT_PRES_INF, negation: 'ji-anta' }).form).toBe('낫지 않아요')
  })
})

describe('ㅎ-Unregelmäßige (h-drop) und regelmäßige ㅎ-Gegenbeispiele', () => {
  it.each<[string, IrregularityGroup]>([
    ['하얗다', 'h-drop'],
    ['빨갛다', 'h-drop'],
    ['노랗다', 'h-drop'],
    ['파랗다', 'h-drop'],
    ['까맣다', 'h-drop'],
    ['그렇다', 'h-drop'],
    ['어떻다', 'h-drop'],
    ['이렇다', 'h-drop'],
    ['좋다', 'regular'],
    ['놓다', 'regular'],
    ['넣다', 'regular'],
    ['많다', 'regular'],
    ['괜찮다', 'regular'],
    ['싫다', 'regular'],
  ])('classifyLemma(%s) -> %s', (lemma, expectedGroup) => {
    expect(classifyLemma(lemma)).toBe(expectedGroup)
  })

  it.each<[string, ConjugateOptions, string]>([
    // ㅎ-Unregelmäßige Farbadjektive (Honorativformen wie 하야세요/빨가세요 im Standardgebrauch unsicher/unüblich -> weggelassen)
    ['하얗다', OPT_PRES_INF, '하얘요'],
    ['하얗다', OPT_PAST_INF, '하얬어요'],
    ['하얗다', OPT_PRES_FORM, '하얗습니다'],
    // unsicher: Honorativ 하야세요 bei Farbadjektiv im Standardgebrauch unüblich/umstritten

    ['빨갛다', OPT_PRES_INF, '빨개요'],
    ['빨갛다', OPT_PAST_INF, '빨갰어요'],
    ['빨갛다', OPT_PRES_FORM, '빨갛습니다'],
    // unsicher: Honorativ 빨가세요

    ['노랗다', OPT_PRES_INF, '노래요'],
    ['노랗다', OPT_PAST_INF, '노랬어요'],
    ['노랗다', OPT_PRES_FORM, '노랗습니다'],
    // unsicher: Honorativ 노라세요

    ['파랗다', OPT_PRES_INF, '파래요'],
    ['파랗다', OPT_PAST_INF, '파랬어요'],
    ['파랗다', OPT_PRES_FORM, '파랗습니다'],
    // unsicher: Honorativ 파라세요

    ['까맣다', OPT_PRES_INF, '까매요'],
    ['까맣다', OPT_PAST_INF, '까맸어요'],
    ['까맣다', OPT_PRES_FORM, '까맣습니다'],
    // unsicher: Honorativ 까마세요

    // Deiktische ㅎ-Adjektive (inkl. gesichertem Standard-Honorativ)
    ['그렇다', OPT_PRES_INF, '그래요'],
    ['그렇다', OPT_PAST_INF, '그랬어요'],
    ['그렇다', OPT_HON_PRES_INF, '그러세요'],
    ['그렇다', OPT_PRES_FORM, '그렇습니다'],

    ['어떻다', OPT_PRES_INF, '어때요'],
    ['어떻다', OPT_PAST_INF, '어땠어요'],
    ['어떻다', OPT_HON_PRES_INF, '어떠세요'],
    ['어떻다', OPT_PRES_FORM, '어떻습니다'],

    ['이렇다', OPT_PRES_INF, '이래요'],
    ['이렇다', OPT_PAST_INF, '이랬어요'],
    ['이렇다', OPT_HON_PRES_INF, '이러세요'],
    ['이렇다', OPT_PRES_FORM, '이렇습니다'],

    // Regelmäßige ㅎ-Gegenbeispiele
    ['좋다', OPT_PRES_INF, '좋아요'],
    ['좋다', OPT_PAST_INF, '좋았어요'],
    ['좋다', OPT_HON_PRES_INF, '좋으세요'],
    ['좋다', OPT_PRES_FORM, '좋습니다'],

    ['놓다', OPT_PRES_INF, '놓아요'], // Standardform; 놔요 ist umgangssprachlich
    ['놓다', OPT_PAST_INF, '놓았어요'],
    ['놓다', OPT_HON_PRES_INF, '놓으세요'],
    ['놓다', OPT_PRES_FORM, '놓습니다'],

    ['넣다', OPT_PRES_INF, '넣어요'],
    ['넣다', OPT_PAST_INF, '넣었어요'],
    ['넣다', OPT_HON_PRES_INF, '넣으세요'],
    ['넣다', OPT_PRES_FORM, '넣습니다'],

    ['많다', OPT_PRES_INF, '많아요'],
    ['많다', OPT_PAST_INF, '많았어요'],
    ['많다', OPT_HON_PRES_INF, '많으세요'],
    ['많다', OPT_PRES_FORM, '많습니다'],

    ['괜찮다', OPT_PRES_INF, '괜찮아요'],
    ['괜찮다', OPT_PAST_INF, '괜찮았어요'],
    ['괜찮다', OPT_HON_PRES_INF, '괜찮으세요'],
    ['괜찮다', OPT_PRES_FORM, '괜찮습니다'],

    ['싫다', OPT_PRES_INF, '싫어요'],
    ['싫다', OPT_PAST_INF, '싫었어요'],
    ['싫다', OPT_HON_PRES_INF, '싫으세요'],
    ['싫다', OPT_PRES_FORM, '싫습니다'],
  ])('%s (%j) -> %s', (lemma, opts, expected) => {
    expect(conjugate(lemma, opts).form).toBe(expected)
  })

  it('liefert deutsche Erklärung und -지 않다 für ㅎ-Unregelmäßige', () => {
    const res = conjugate('하얗다', OPT_PRES_INF)
    expect(res.explanation).toContain('ㅎ-Unregelmäßigkeit')
    expect(res.explanation).toContain('ㅎ fällt weg')
    expect(res.explanation).toContain('Vokal-Kontraktion')
    expect(conjugate('하얗다', { ...OPT_PRES_INF, negation: 'ji-anta' }).form).toBe('하얗지 않아요')
  })
})

describe('Verneinung (안, 못, -지 않다, -지 못하다, 있다 <-> 없다)', () => {
  it.each<[string, ConjugateOptions, string]>([
    // einfache 안-Verneinung
    ['먹다', { ...OPT_PRES_INF, negation: 'an' }, '안 먹어요'],
    ['가다', { ...OPT_PAST_INF, negation: 'an' }, '안 갔어요'],
    // trennbare vs. untrennbare 하다-Verben
    ['공부하다', { ...OPT_PRES_INF, negation: 'an' }, '공부 안 해요'],
    ['공부하다', { ...OPT_PAST_INF, negation: 'an' }, '공부 안 했어요'],
    ['좋아하다', { ...OPT_PRES_INF, negation: 'an' }, '안 좋아해요'],
    ['피곤하다', { ...OPT_PRES_INF, negation: 'an' }, '안 피곤해요'],
    // Mehrwortphrase
    ['춤을 추다', { ...OPT_PRES_INF, negation: 'an' }, '춤을 안 춰요'],
    ['춤을 추다', { ...OPT_PRES_INF, negation: 'mot' }, '춤을 못 춰요'],
    // 못-Verneinung
    ['하다', { ...OPT_PRES_INF, negation: 'mot' }, '못 해요'],
    ['공부하다', { ...OPT_PRES_INF, negation: 'mot' }, '공부 못 해요'],
    ['듣다', { ...OPT_PAST_INF, negation: 'mot' }, '못 들었어요'],
    // Sonderfall 있다 <-> 없다 (aber nicht 맛있다!)
    ['있다', { ...OPT_PRES_INF, negation: 'an' }, '없어요'],
    ['있다', { ...OPT_PAST_INF, negation: 'an' }, '없었어요'],
    ['없다', { ...OPT_PRES_INF, negation: 'an' }, '있어요'],
    ['맛있다', { ...OPT_PRES_INF, negation: 'an' }, '안 맛있어요'],
    // Honorativ-Verneinung
    ['있다', { ...OPT_HON_PRES_INF, negation: 'an' }, '안 계세요'],
    ['먹다', { ...OPT_HON_PRES_INF, negation: 'an' }, '안 드세요'],
    ['말하다', { ...OPT_HON_PRES_INF, negation: 'an' }, '말씀 안 하세요'],
    // -지 않다 & -지 못하다 (Stamm behält Ursprungsform!)
    ['먹다', { ...OPT_PRES_INF, negation: 'ji-anta' }, '먹지 않아요'],
    ['먹다', { ...OPT_PRES_FORM, negation: 'ji-anta' }, '먹지 않습니다'],
    ['춥다', { ...OPT_PRES_INF, negation: 'ji-anta' }, '춥지 않아요'],
    ['듣다', { ...OPT_PRES_INF, negation: 'ji-mot' }, '듣지 못해요'],
    ['살다', { ...OPT_PRES_INF, negation: 'ji-anta' }, '살지 않아요'],
    ['공부하다', { ...OPT_PRES_FORM, negation: 'ji-mot' }, '공부하지 못합니다'],
    ['가다', { ...OPT_PAST_INF, negation: 'ji-anta' }, '가지 않았어요'],
    ['가다', { ...OPT_HON_PRES_INF, negation: 'ji-anta' }, '가지 않으세요'],
    ['먹다', { ...OPT_HON_PRES_INF, negation: 'ji-anta' }, '드시지 않아요'],
    ['있다', { ...OPT_HON_PRES_INF, negation: 'ji-anta' }, '계시지 않아요'],
  ])('%s (%j) -> %s', (lemma, opts, expected) => {
    expect(conjugate(lemma, opts).form).toBe(expected)
  })
})

describe('Lexikon, Stamm-Extraktion, Erklärungen und Fehlerbehandlung', () => {
  it('exportiert IRREGULAR_LEXICON vollständig', () => {
    expect(IRREGULAR_LEXICON.pIrregularU.has('춥다')).toBe(true)
    expect(IRREGULAR_LEXICON.pIrregularO.has('돕다')).toBe(true)
    expect(IRREGULAR_LEXICON.pRegular.has('입다')).toBe(true)
    expect(IRREGULAR_LEXICON.dIrregular.has('듣다')).toBe(true)
    expect(IRREGULAR_LEXICON.dRegular.has('받다')).toBe(true)
    expect(IRREGULAR_LEXICON.sIrregular.has('낫다')).toBe(true)
    expect(IRREGULAR_LEXICON.sRegular.has('씻다')).toBe(true)
    expect(IRREGULAR_LEXICON.hIrregular.has('하얗다')).toBe(true)
    expect(IRREGULAR_LEXICON.hRegular.has('좋다')).toBe(true)
    expect(IRREGULAR_LEXICON.honorificSuppletives.먹다).toBe('드시다')
  })

  it('liefert Stamm und deutsche Bildungserklärung für 3-Schritte-Feedback', () => {
    expect(extractStem('먹다')).toBe('먹')
    expect(extractStem('춤을 추다')).toBe('춤을 추')
    const pastEat = conjugate('먹다', OPT_PAST_INF)
    expect(pastEat.form).toBe('먹었어요')
    expect(pastEat.explanation).toContain('먹다')
    expect(pastEat.explanation).toContain('Vergangenheit')
  })

  it('wirft bei ungültigen Grundformen ohne -다 einen Fehler', () => {
    expect(() => extractStem('먹')).toThrow()
    expect(() => conjugate('다', OPT_PRES_INF)).toThrow()
    expect(() => conjugate('', OPT_PRES_INF)).toThrow()
  })
})
