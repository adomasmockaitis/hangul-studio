import type { WordItem } from '../types'

export type HygieneIssueKind =
  | 'typo'
  | 'particle_remnant'
  | 'missing_da_base'
  | 'whitespace_punctuation'
  | 'mixed_script'

export interface HygieneSuggestion {
  wordId: string
  issue: HygieneIssueKind
  message: string
  fix?: Partial<WordItem>
}

/** Bekannte Tippfehler und phonetische Falschschreibungen -> korrigierte Grundform */
export const KNOWN_TYPOS: Record<string, { correction: string; hint?: string }> = {
  도사관: { correction: '도서관', hint: 'Bibliothek' },
  한국거: { correction: '한국어', hint: 'Koreanisch (Aussprache [한구거])' },
  도길: { correction: '독일', hint: 'Deutschland (Aussprache [도길])' },
  으막: { correction: '음악', hint: 'Musik (Aussprache [으막])' },
  선셍님: { correction: '선생님', hint: 'Lehrer/in' },
  대확교: { correction: '대학교', hint: 'Universität' },
  컴푸터: { correction: '컴퓨터', hint: 'Computer' },
  텔레비젼: { correction: '텔레비전', hint: 'Fernseher' },
  김치찌게: { correction: '김치찌개', hint: 'Kimchi-Eintopf' },
  할아바지: { correction: '할아버지', hint: 'Großvater' },
  안영하세요: { correction: '안녕하세요', hint: 'Hallo' },
  안녕하새요: { correction: '안녕하세요', hint: 'Hallo' },
  감사함니다: { correction: '감사합니다', hint: 'Danke' },
  마싯다: { correction: '맛있다', hint: 'lecker sein' },
  마싣다: { correction: '맛있다', hint: 'lecker sein' },
  마싣따: { correction: '맛있다', hint: 'lecker sein' },
  재미잇다: { correction: '재미있다', hint: 'interessant sein' },
  괜찬다: { correction: '괜찮다', hint: 'in Ordnung sein' },
  괜찬타: { correction: '괜찮다', hint: 'in Ordnung sein' },
  시러하다: { correction: '싫어하다', hint: 'nicht mögen' },
  실어하다: { correction: '싫어하다', hint: 'nicht mögen' },
  조아하다: { correction: '좋아하다', hint: 'mögen' },
  어떻해: { correction: '어떻게', hint: 'wie' },
}

const HANGUL_START = 0xac00
const HANGUL_END = 0xd7a3

function isHangulSyllable(ch: string): boolean {
  if (!ch) return false
  const code = ch.charCodeAt(0)
  return code >= HANGUL_START && code <= HANGUL_END
}

function hasBatchim(ch: string): boolean {
  if (!isHangulSyllable(ch)) return false
  return (ch.charCodeAt(0) - HANGUL_START) % 28 !== 0
}

function splitSyllableCode(ch: string): { l: number; v: number; t: number } | null {
  if (!isHangulSyllable(ch)) return null
  const s = ch.charCodeAt(0) - HANGUL_START
  return {
    l: Math.floor(s / 588),
    v: Math.floor((s % 588) / 28),
    t: s % 28,
  }
}

function composeSyllable(l: number, v: number, t = 0): string {
  return String.fromCharCode(HANGUL_START + l * 588 + v * 28 + t)
}

/** Gültige A1-/Standard-Nomenstämme, um Partikeln wie 이/가/도/만/와/과 sicher von echten Wörtern zu unterscheiden */
const KNOWN_PARTICLE_NOUN_EXCEPTIONS = new Set([
  '사과', '포도', '수도', '지도', '태권도', '기도', '온도', '속도', '각도', '정도', '제도', '복도', '파도',
  '영화', '전화', '대화', '평화', '만화', '문화', '동화', '신화', '결과', '효과', '치과', '내과', '외과',
  '고양이', '강아지', '어머니', '아버지', '할머니', '할아버지', '어린이', '호랑이', '거북이', '떡볶이',
  '가수', '휴가', '추가', '허가', '국가', '작가', '화가', '누가', '내가', '제가', '네가',
  '가을', '겨울', '거울', '마을', '서울', '하늘', '바늘', '마늘', '오늘', '이슬', '구슬',
  '모레', '노래', '카레', '가게', '바다', '구두', '만두', '호두', '자두',
  '시간', '만화', '자만', '낭만', '교만', '거만', '불만',
])

const CONTEXT_PHRASE_PATTERNS: { re: RegExp; label: string }[] = [
  { re: /^(.+?)\s*(과|와)\s+함께$/, label: '„와/과 함께“' },
  { re: /^(.+?)\s*(과|와)\s+같이$/, label: '„와/과 같이“' },
  { re: /^(.+?)하고\s+같이$/, label: '„하고 같이“' },
  { re: /^(.+?)하고\s+함께$/, label: '„하고 함께“' },
]

const UNAMBIGUOUS_SUFFIX_PARTICLES: { suffix: string; requiresBatchim?: boolean }[] = [
  { suffix: '에서' },
  { suffix: '에게' },
  { suffix: '한테' },
  { suffix: '까지' },
  { suffix: '부터' },
  { suffix: '으로', requiresBatchim: true },
  { suffix: '을', requiresBatchim: true },
  { suffix: '를', requiresBatchim: false },
  { suffix: '은', requiresBatchim: true },
  { suffix: '는', requiresBatchim: false },
  { suffix: '에' },
]

const AMBIGUOUS_SINGLE_PARTICLES: { suffix: string; requiresBatchim: boolean }[] = [
  { suffix: '과', requiresBatchim: true },
  { suffix: '와', requiresBatchim: false },
  { suffix: '이', requiresBatchim: true },
  { suffix: '가', requiresBatchim: false },
  { suffix: '도', requiresBatchim: false }, // prüft nur bekannte Stämme, da 도 an beide anhängt
  { suffix: '만', requiresBatchim: false },
]

/** Häufige deutsche Adverbien/Zeitwörter auf -en, die keine Verben im Infinitiv sind */
const NON_VERB_GERMAN_WORDS = new Set([
  'zusammen', 'morgen', 'gestern', 'übermorgen', 'oben', 'unten', 'innen', 'außen',
  'hinten', 'vorn', 'vorne', 'selten', 'neben', 'gegen', 'zwischen', 'wegen', 'während',
  'am meisten', 'am besten', 'mitternacht', 'weihnachten', 'ostern', 'ferien',
])

/** Unregelmäßige / häufige konjugierte Formen -> Grundform */
const KNOWN_CONJUGATED_BASES: Record<string, string> = {
  이에요: '이다',
  예요: '이다',
  입니다: '이다',
  가요: '가다',
  갑니다: '가다',
  와요: '오다',
  옵니다: '오다',
  봐요: '보다',
  봅니다: '보다',
  줘요: '주다',
  줍니다: '주다',
  써요: '쓰다',
  씁니다: '쓰다',
  커요: '크다',
  큽니다: '크다',
  예뻐요: '예쁘다',
  바빠요: '바쁘다',
  아파요: '아프다',
  배고파요: '배고프다',
  들어요: '듣다',
  걸어요: '걷다',
  물어요: '묻다',
  추워요: '춥다',
  더워요: '덥다',
  매워요: '맵다',
  쉬워요: '쉽다',
  어려워요: '어렵다',
  고마워요: '고맙다',
  반가워요: '반갑다',
  빨라요: '빠르다',
  몰라요: '모르다',
  달라요: '다르다',
  살아요: '살다',
  삽니다: '살다',
  만들어요: '만들다',
  만듭니다: '만들다',
  놀아요: '놀다',
  놉니다: '놀다',
  마셔요: '마시다',
  기다려요: '기다리다',
  보내요: '보내다',
  자요: '자다',
  일어나요: '일어나다',
  좋아요: '좋다',
  싫어요: '싫다',
  괜찮아요: '괜찮다',
  있어요: '있다',
  없어요: '없다',
  맛있어요: '맛있다',
  맛없어요: '맛없다',
  재미있어요: '재미있다',
  멋있어요: '멋있다',
  먹어요: '먹다',
  먹습니다: '먹다',
  읽어요: '읽다',
  읽습니다: '읽다',
  앉아요: '앉다',
  많아요: '많다',
  해요: '하다',
  합니다: '하다',
  드세요: '드시다',
  주무세요: '주무시다',
  계세요: '계시다',
}

function detectWhitespaceOrPunctuation(word: WordItem): HygieneSuggestion | null {
  const cleanText = (s: string, stripOuterPunct: boolean): string => {
    let out = s.normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\s{2,}/g, ' ').trim()
    if (stripOuterPunct) {
      out = out.replace(/^[.,!?;:·~…"'„“‘’()[\]{}]+/, '').replace(/[.,!;:,·~…"'„“‘’()[\]{}]+$/, '').trim()
    }
    return out
  }

  const cleanedKo = cleanText(word.korean, true)
  const cleanedDe = cleanText(word.german, false)
  // Bei Deutsch nur überflüssige Leerzeichen / Satzzeichen-Müll am Rand (Klammern wie „(Kopula)“ bleiben!)
  const cleanedDeStrict = cleanedDe.replace(/^[.,!?;:·~…]+/, '').replace(/[.,!?;:·~]+$/, '').trim()

  const koChanged = cleanedKo !== word.korean
  const deChanged = cleanedDeStrict !== word.german

  if (!koChanged && !deChanged) return null

  const fix: Partial<WordItem> = {}
  if (koChanged && cleanedKo) fix.korean = cleanedKo
  if (deChanged && cleanedDeStrict) fix.german = cleanedDeStrict

  return {
    wordId: word.id,
    issue: 'whitespace_punctuation',
    message: 'Überflüssige Leerzeichen, Steuerzeichen oder Satzzeichen gefunden.',
    ...(Object.keys(fix).length > 0 ? { fix } : {}),
  }
}

function detectMixedScript(word: WordItem): HygieneSuggestion | null {
  const ko = word.korean.trim()
  const de = word.german.trim()

  const hasHangul = (s: string) => /[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(s)
  const hasLatin = (s: string) => /[A-Za-zÄÖÜäöüß]/.test(s)
  const hasOtherScripts = (s: string) => /[\u3040-\u30FF\u4E00-\u9FFF\u0400-\u04FF]/.test(s)

  // Fall 1: Koreanisch-Feld und Deutsch-Feld offensichtlich vertauscht
  if (ko && de && !hasHangul(ko) && hasLatin(ko) && hasHangul(de) && !hasLatin(de)) {
    return {
      wordId: word.id,
      issue: 'mixed_script',
      message: 'Koreanisch- und Deutsch-Feld scheinen vertauscht zu sein.',
      fix: { korean: de, german: ko },
    }
  }

  // Fall 2: Gemischte Schriften im Koreanisch-Feld
  if (hasHangul(ko) && (hasLatin(ko) || hasOtherScripts(ko))) {
    const onlyHangulParts = ko
      .replace(/[A-Za-zÄÖÜäöüß0-9\u3040-\u30FF\u4E00-\u9FFF\u0400-\u04FF]+/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim()
    const canCleanFix = hasHangul(onlyHangulParts) && !/^[A-Za-z]-/.test(ko)
    return {
      wordId: word.id,
      issue: 'mixed_script',
      message: `Gemischte Schriften im koreanischen Eintrag „${ko}“.`,
      ...(canCleanFix ? { fix: { korean: onlyHangulParts } } : {}),
    }
  }

  // Fall 3: Hangul versehentlich im Deutsch-Feld
  if (hasHangul(de)) {
    return {
      wordId: word.id,
      issue: 'mixed_script',
      message: `Koreanische Zeichen im deutschen Bedeutungsfeld „${de}“.`,
    }
  }

  return null
}

function detectKnownTypo(word: WordItem, normalizedKo: string): HygieneSuggestion | null {
  const hit = KNOWN_TYPOS[normalizedKo]
  if (!hit) return null
  return {
    wordId: word.id,
    issue: 'typo',
    message: `Möglicher Tippfehler: „${normalizedKo}“ → „${hit.correction}“${hit.hint ? ` (${hit.hint})` : ''}.`,
    fix: { korean: hit.correction },
  }
}

function detectParticleRemnant(word: WordItem, normalizedKo: string): HygieneSuggestion | null {
  // Verben/Adjektive in Grundform auf -다 (z. B. "춤을 추다") nicht als Partikelrest werten
  if (
    (word.wordType === 'verb' || word.wordType === 'adjective') &&
    normalizedKo.endsWith('다')
  ) {
    return null
  }
  if (KNOWN_PARTICLE_NOUN_EXCEPTIONS.has(normalizedKo)) {
    return null
  }

  // 1. Kontextphrasen wie "친구와 함께", "가족과 같이"
  for (const pat of CONTEXT_PHRASE_PATTERNS) {
    const m = pat.re.exec(normalizedKo)
    if (m) {
      const stem = m[1].trim()
      if (stem && isHangulSyllable(stem.slice(-1))) {
        return {
          wordId: word.id,
          issue: 'particle_remnant',
          message: `Kontext-/Partikelrest ${pat.label} mitgespeichert. Grundform ohne Partikel: „${stem}“.`,
          fix: { korean: stem },
        }
      }
    }
  }

  // Mehrwort-Ausdruck auf -다 (z. B. "춤을 추다") nicht zerlegen
  if (normalizedKo.includes(' ') && normalizedKo.endsWith('다')) {
    return null
  }

  // 2. Eindeutige angehängte Partikeln (nur bei Einzelwörtern ohne Leerzeichen)
  if (!normalizedKo.includes(' ')) {
    for (const rule of UNAMBIGUOUS_SUFFIX_PARTICLES) {
      if (!normalizedKo.endsWith(rule.suffix)) continue
      const stem = normalizedKo.slice(0, -rule.suffix.length)
      if (stem.length < 1) continue
      const last = stem.slice(-1)
      if (!isHangulSyllable(last)) continue
      if (rule.requiresBatchim !== undefined && hasBatchim(last) !== rule.requiresBatchim) continue
      // Für '으로': nicht nach ㄹ-받침 (dort steht 로)
      if (rule.suffix === '으로' && splitSyllableCode(last)?.t === 8) continue
      return {
        wordId: word.id,
        issue: 'particle_remnant',
        message: `Vermutlich Partikel „-${rule.suffix}“ mitgespeichert. Stammform: „${stem}“.`,
        fix: { korean: stem },
      }
    }

    // 3. Mehrdeutige 1-Silben-Partikeln nur melden, wenn der Stamm eindeutig ist
    // oder bei 과/와/이/가 mit passendem 받침 und typischem Partikelmuster (Stamm >= 1 Silbe, nicht in Ausnahmeliste)
    for (const rule of AMBIGUOUS_SINGLE_PARTICLES) {
      if (!normalizedKo.endsWith(rule.suffix)) continue
      const stem = normalizedKo.slice(0, -rule.suffix.length)
      if (stem.length < 1) continue
      const last = stem.slice(-1)
      if (!isHangulSyllable(last)) continue
      // Bei 도/만 nur warnen, wenn es sich um einen längeren Stamm (>= 2 Silben) oder nicht mehrdeutigen Stamm handelt?
      // Für 과/와/이/가 gilt streng die 받침-Regel
      if (rule.suffix === '도' || rule.suffix === '만') {
        if (stem.length < 2) continue
        // Typische Endsilben echter Wörter mit 도/만 meiden
        if (KNOWN_PARTICLE_NOUN_EXCEPTIONS.has(normalizedKo)) continue
        // Nur für klar erkennbare Nomen mit angehängtem 도/만 (z. B. 친구도, 학교만, 한국도)
        if (word.wordType === 'noun' && (stem.endsWith('교') || stem.endsWith('국') || stem.endsWith('구') || stem.endsWith('집'))) {
          return {
            wordId: word.id,
            issue: 'particle_remnant',
            message: `Vermutlich Partikel „-${rule.suffix}“ mitgespeichert. Stammform: „${stem}“.`,
            fix: { korean: stem },
          }
        }
        continue
      }
      if (hasBatchim(last) !== rule.requiresBatchim) continue
      // Bei 이/가/와/과: wenn Wortart explizit Nomen ist und der Stamm mind. 1 Silbe hat,
      // aber bekannte Endungen von Wörtern wie 기/지/이 (bei ~가/이) nur mit strenger Prüfung:
      if (rule.suffix === '이' || rule.suffix === '가') {
        // Nur als Partikelrest flaggen, wenn kein typisches Nomen auf -이/-가 und Stamm >= 2 Silben oder typisches A1-Nomen
        const commonShortNouns = new Set(['물', '밥', '집', '책', '돈', '비', '눈', '손', '입', '귀', '코', '차', '빵', '개', '방', '역'])
        if (stem.length < 2 && !commonShortNouns.has(stem)) continue
        if (rule.suffix === '이' && (stem.endsWith('이') || stem.endsWith('볶') || stem.endsWith('놀'))) continue
      }
      return {
        wordId: word.id,
        issue: 'particle_remnant',
        message: `Vermutlich Partikel „-${rule.suffix}“ mitgespeichert. Stammform: „${stem}“.`,
        fix: { korean: stem },
      }
    }
  }

  return null
}

function hasBieupNidaEnding(korean: string): boolean {
  if (!korean.endsWith('니다') || korean.length < 3) return false
  const prev = korean.charAt(korean.length - 3)
  const parts = splitSyllableCode(prev)
  return parts !== null && parts.t === 17
}

function reconstructBaseForm(korean: string): string | undefined {
  const direct = KNOWN_CONJUGATED_BASES[korean]
  if (direct) return direct

  if (korean.endsWith('해요') && korean.length >= 3) {
    return korean.slice(0, -2) + '하다'
  }
  if (korean.endsWith('합니다') && korean.length >= 4) {
    return korean.slice(0, -3) + '하다'
  }
  if (korean.endsWith('했어요') && korean.length >= 4) {
    return korean.slice(0, -3) + '하다'
  }
  if (korean.endsWith('했습니다') && korean.length >= 5) {
    return korean.slice(0, -4) + '하다'
  }
  if ((korean.endsWith('아요') || korean.endsWith('어요')) && korean.length >= 3) {
    const stem = korean.slice(0, -2)
    const last = stem.slice(-1)
    if (hasBatchim(last)) return stem + '다'
  }
  if (korean.endsWith('습니다') && korean.length >= 4) {
    const stem = korean.slice(0, -3)
    const last = stem.slice(-1)
    if (hasBatchim(last)) return stem + '다'
  }
  if (hasBieupNidaEnding(korean)) {
    // Silbe vor 니다 hat ㅂ-받침 -> entfernen (z. B. 갑니다 -> 가다)
    const beforeNida = korean.slice(0, -2)
    const last = beforeNida.slice(-1)
    const parts = splitSyllableCode(last)
    if (parts && parts.t === 17) {
      return beforeNida.slice(0, -1) + composeSyllable(parts.l, parts.v, 0) + '다'
    }
  }
  return undefined
}

function looksLikeGermanInfinitive(german: string): boolean {
  const first = german.split(/[,;/(\[]/)[0]?.trim() ?? ''
  if (!first) return false
  const lower = first.toLowerCase()
  if (NON_VERB_GERMAN_WORDS.has(lower)) return false
  // Beginnt klein und endet auf Infinitiv-Endung oder "... sein"
  const startsLower = /^[a-zäöüß]/.test(first)
  if (!startsLower) return false
  if (/\bsein$/.test(lower)) return true
  if (/^(?:sich\s+)?[a-zäöüß]{2,}(?:en|ern|eln)$/.test(lower)) return true
  return false
}

function detectMissingDaBase(word: WordItem, normalizedKo: string): HygieneSuggestion | null {
  if (!normalizedKo) return null
  if (KNOWN_TYPOS[normalizedKo]) return null

  const isFormalConjugated = normalizedKo.endsWith('습니다') || hasBieupNidaEnding(normalizedKo)
  if (normalizedKo.endsWith('다') && !isFormalConjugated) return null

  const isVerbOrAdjType = word.wordType === 'verb' || word.wordType === 'adjective'
  const isGermanInfinitive = looksLikeGermanInfinitive(word.german)
  const isConjugatedEnding =
    isFormalConjugated || /(?:아요|어요|해요|여요|워요|세요)$/.test(normalizedKo)

  if (!isVerbOrAdjType && !(isGermanInfinitive && (word.wordType === 'other' || isConjugatedEnding))) {
    return null
  }

  const baseForm = reconstructBaseForm(normalizedKo)
  const fix: Partial<WordItem> | undefined = baseForm
    ? {
        korean: baseForm,
        ...(word.wordType === 'other' ? { wordType: 'verb' as const } : {}),
      }
    : undefined

  return {
    wordId: word.id,
    issue: 'missing_da_base',
    message: baseForm
      ? `Verb/Adjektiv nicht in -다-Grundform („${normalizedKo}“ → „${baseForm}“).`
      : `Verb/Adjektiv „${normalizedKo}“ endet nicht auf die -다-Grundform.`,
    ...(fix ? { fix } : {}),
  }
}

/** Prüft ein einzelnes Wörterbuch-Wort auf Qualitäts-, Tipp- und Importfehler. */
export function checkWordHygiene(word: WordItem): HygieneSuggestion[] {
  const suggestions: HygieneSuggestion[] = []

  const wsIssue = detectWhitespaceOrPunctuation(word)
  if (wsIssue) suggestions.push(wsIssue)

  const normalizedKo = word.korean
    .normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .replace(/^[.,!?;:·~…"'„“‘’()[\]{}]+/, '')
    .replace(/[.,!;:,·~…"'„“‘’()[\]{}]+$/, '')
    .trim()

  const mixedIssue = detectMixedScript(word)
  if (mixedIssue) suggestions.push(mixedIssue)

  const typoIssue = detectKnownTypo(word, normalizedKo)
  if (typoIssue) suggestions.push(typoIssue)

  // Wenn das Wort selbst bereits als Tippfehler erkannt wurde, keine doppelte Partikel/Verb-Meldung
  if (!typoIssue && !mixedIssue) {
    const missingDa = detectMissingDaBase(word, normalizedKo)
    if (missingDa) {
      suggestions.push(missingDa)
    } else {
      const particleIssue = detectParticleRemnant(word, normalizedKo)
      if (particleIssue) suggestions.push(particleIssue)
    }
  }

  return suggestions
}

/** Prüft alle Wörter im Wörterbuch und liefert eine flache Liste mit 1-Klick-Korrekturvorschlägen. */
export function checkDictHygiene(words: readonly WordItem[]): HygieneSuggestion[] {
  const out: HygieneSuggestion[] = []
  for (const w of words) {
    out.push(...checkWordHygiene(w))
  }
  return out
}

/** Wendet einen 1-Klick-Fix sauber auf ein WordItem an. */
export function applyHygieneFix(word: WordItem, suggestion: HygieneSuggestion, now = Date.now()): WordItem {
  if (!suggestion.fix) return word
  return {
    ...word,
    ...suggestion.fix,
    updatedAt: now,
  }
}
