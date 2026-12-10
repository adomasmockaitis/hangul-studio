export type ConsonantPlace = 'velar' | 'alveolar' | 'bilabial' | 'dental' | 'glottal'

export type JamoCategory =
  | 'basic_consonant'
  | 'double_consonant'
  | 'basic_vowel'
  | 'compound_vowel'

export type VowelPolarity = 'bright' | 'dark' | 'neutral'

export interface JamoExample {
  korean: string
  german: string
}

export interface JamoEntry {
  jamo: string
  name: string
  category: JamoCategory
  soundDe: string
  romanization: string
  example: JamoExample
  place?: ConsonantPlace
  derivationNote?: string
  polarity?: VowelPolarity
  components?: readonly [string, string]
}

export interface SejongConsonantGroup {
  id: ConsonantPlace
  title: string
  organDe: string
  chainLabel: string
  chain: readonly string[]
  explanation: string
}

export type SyllableBlockKind = 'KV_vertical' | 'KV_horizontal' | 'KVK' | 'KVKK'

export interface SyllableBlockExample {
  kind: SyllableBlockKind
  title: string
  pattern: string
  description: string
  examples: readonly {
    syllable: string
    parts: readonly string[]
    word: string
    german: string
  }[]
}

export interface RealBatchimSound {
  sound: string
  hangulLabel: string
  letters: readonly string[]
  descriptionDe: string
  examples: readonly { korean: string; pronunciation: string; german: string }[]
}

export interface CompoundBatchimEntry {
  jamo: string
  components: readonly [string, string]
  name: string
  codaSound: string
  soundDe: string
  example: {
    korean: string
    pronunciation: string
    german: string
  }
}

export interface MinimalPairItem {
  korean: string
  german: string
  focusJamo: string
  manner?: 'lenis' | 'tense' | 'aspirated' | 'vowel'
}

export interface MinimalPairSet {
  id: string
  kind: 'consonant' | 'vowel'
  title: string
  contrastNote: string
  items: readonly MinimalPairItem[]
}

/** 14 Grundkonsonanten nach König Sejongs Artikulationsorten */
export const BASIC_CONSONANTS: readonly JamoEntry[] = [
  {
    jamo: 'ㄱ',
    name: '기역',
    category: 'basic_consonant',
    place: 'velar',
    soundDe: 'weiches g am Wortanfang, k-ähnlich im Auslaut (zwischen g und k)',
    romanization: 'g / k',
    derivationNote: 'Grundform: Zungenrücken berührt den weichen Gaumen.',
    example: { korean: '가다', german: 'gehen' },
  },
  {
    jamo: 'ㄴ',
    name: '니은',
    category: 'basic_consonant',
    place: 'alveolar',
    soundDe: 'wie deutsches n',
    romanization: 'n',
    derivationNote: 'Grundform: Zungenspitze legt sich an den oberen Zahndamm.',
    example: { korean: '나라', german: 'Land' },
  },
  {
    jamo: 'ㄷ',
    name: '디귿',
    category: 'basic_consonant',
    place: 'alveolar',
    soundDe: 'weiches d am Wortanfang, t-ähnlich im Auslaut (zwischen d und t)',
    romanization: 'd / t',
    derivationNote: 'Abgeleitet von ㄴ durch oberen Querstrich (Verschlusslaut).',
    example: { korean: '도서관', german: 'Bibliothek' },
  },
  {
    jamo: 'ㄹ',
    name: '리을',
    category: 'basic_consonant',
    place: 'alveolar',
    soundDe: 'kurz angeschlagenes r zwischen Vokalen, l-Laut am Silbenende',
    romanization: 'r / l',
    derivationNote: 'Bewegung der Zungenspitze am Zahndamm.',
    example: { korean: '라면', german: 'Nudelsuppe' },
  },
  {
    jamo: 'ㅁ',
    name: '미음',
    category: 'basic_consonant',
    place: 'bilabial',
    soundDe: 'wie deutsches m',
    romanization: 'm',
    derivationNote: 'Grundform: geschlossener Mund / Lippen.',
    example: { korean: '물', german: 'Wasser' },
  },
  {
    jamo: 'ㅂ',
    name: '비읍',
    category: 'basic_consonant',
    place: 'bilabial',
    soundDe: 'weiches b am Wortanfang, p-ähnlich im Auslaut (zwischen b und p)',
    romanization: 'b / p',
    derivationNote: 'Abgeleitet von ㅁ durch zwei aufsteigende Striche (Lippenverschluss).',
    example: { korean: '밥', german: 'Reis / Mahlzeit' },
  },
  {
    jamo: 'ㅅ',
    name: '시옷',
    category: 'basic_consonant',
    place: 'dental',
    soundDe: 'stimmloses s, vor ㅣ/ㅑ/ㅕ/ㅛ/ㅠ leicht sch-ähnlich',
    romanization: 's',
    derivationNote: 'Grundform: Zahnform.',
    example: { korean: '사과', german: 'Apfel' },
  },
  {
    jamo: 'ㅇ',
    name: '이응',
    category: 'basic_consonant',
    place: 'glottal',
    soundDe: 'stumm am Silbenanfang, wie „ng“ in „lang“ am Silbenende',
    romanization: '- / ng',
    derivationNote: 'Grundform: offener Kehlkopf/Rachen.',
    example: { korean: '아이', german: 'Kind' },
  },
  {
    jamo: 'ㅈ',
    name: '지읒',
    category: 'basic_consonant',
    place: 'dental',
    soundDe: 'weiches dsch / tsch ohne Behauchung',
    romanization: 'j',
    derivationNote: 'Abgeleitet von ㅅ durch oberen Querstrich.',
    example: { korean: '자다', german: 'schlafen' },
  },
  {
    jamo: 'ㅊ',
    name: '치읓',
    category: 'basic_consonant',
    place: 'dental',
    soundDe: 'stark behauchtes tsch (mit Luftstoß)',
    romanization: 'ch',
    derivationNote: 'Abgeleitet von ㅈ durch zusätzlichen Strich (Aspiration).',
    example: { korean: '차', german: 'Tee' },
  },
  {
    jamo: 'ㅋ',
    name: '키읔',
    category: 'basic_consonant',
    place: 'velar',
    soundDe: 'stark behauchtes k (wie deutsches k in „Kaffee“)',
    romanization: 'k',
    derivationNote: 'Abgeleitet von ㄱ durch Mittelstrich (Aspiration).',
    example: { korean: '커피', german: 'Kaffee' },
  },
  {
    jamo: 'ㅌ',
    name: '티읕',
    category: 'basic_consonant',
    place: 'alveolar',
    soundDe: 'stark behauchtes t (wie deutsches t in „Tee“)',
    romanization: 't',
    derivationNote: 'Abgeleitet von ㄷ durch Mittelstrich (Aspiration).',
    example: { korean: '타다', german: 'fahren / einsteigen' },
  },
  {
    jamo: 'ㅍ',
    name: '피읖',
    category: 'basic_consonant',
    place: 'bilabial',
    soundDe: 'stark behauchtes p (wie deutsches p in „Pass“)',
    romanization: 'p',
    derivationNote: 'Abgeleitet von ㅂ (Lippen mit starkem Luftstoß).',
    example: { korean: '피자', german: 'Pizza' },
  },
  {
    jamo: 'ㅎ',
    name: '히읗',
    category: 'basic_consonant',
    place: 'glottal',
    soundDe: 'wie deutsches h (zwischen Vokalen oft sehr weich/stumm)',
    romanization: 'h',
    derivationNote: 'Abgeleitet von ㅇ durch zwei obere Striche (Reibung im Kehlkopf).',
    example: { korean: '하늘', german: 'Himmel' },
  },
]

/** 5 Doppelkonsonanten (gespannte Laute, 된소리) */
export const DOUBLE_CONSONANTS: readonly JamoEntry[] = [
  {
    jamo: 'ㄲ',
    name: '쌍기역',
    category: 'double_consonant',
    place: 'velar',
    soundDe: 'gespanntes, unbehauchtes k (hoher Stimmansatz)',
    romanization: 'kk',
    derivationNote: 'Verdoppelung von ㄱ.',
    example: { korean: '까다', german: 'schälen' },
  },
  {
    jamo: 'ㄸ',
    name: '쌍디귿',
    category: 'double_consonant',
    place: 'alveolar',
    soundDe: 'gespanntes, unbehauchtes t',
    romanization: 'tt',
    derivationNote: 'Verdoppelung von ㄷ.',
    example: { korean: '따다', german: 'pflücken' },
  },
  {
    jamo: 'ㅃ',
    name: '쌍비읍',
    category: 'double_consonant',
    place: 'bilabial',
    soundDe: 'gespanntes, unbehauchtes p',
    romanization: 'pp',
    derivationNote: 'Verdoppelung von ㅂ.',
    example: { korean: '빵', german: 'Brot' },
  },
  {
    jamo: 'ㅆ',
    name: '쌍시옷',
    category: 'double_consonant',
    place: 'dental',
    soundDe: 'scharfes, gespanntes s',
    romanization: 'ss',
    derivationNote: 'Verdoppelung von ㅅ.',
    example: { korean: '쓰다', german: 'schreiben' },
  },
  {
    jamo: 'ㅉ',
    name: '쌍지읒',
    category: 'double_consonant',
    place: 'dental',
    soundDe: 'gespanntes, unbehauchtes tsch',
    romanization: 'jj',
    derivationNote: 'Verdoppelung von ㅈ.',
    example: { korean: '짜다', german: 'salzig sein' },
  },
]

/** Sejong-Artikulationsgruppen inkl. Ableitungsketten gemäß SPEC 1.1 */
export const SEJONG_CONSONANT_GROUPS: readonly SejongConsonantGroup[] = [
  {
    id: 'velar',
    title: 'Velare (Rachen / Hinterzunge)',
    organDe: 'Zungenrücken am weichen Gaumen',
    chainLabel: 'ㄱ → ㅋ → ㄲ',
    chain: ['ㄱ', 'ㅋ', 'ㄲ'],
    explanation: 'Grundform ㄱ, mit Behauchungsstrich ㅋ, gespannt verdoppelt ㄲ.',
  },
  {
    id: 'alveolar',
    title: 'Alveolare (Zahndamm / Zungenspitze)',
    organDe: 'Zungenspitze am oberen Zahndamm',
    chainLabel: 'ㄴ → ㄷ → ㅌ → ㄸ (sowie ㄹ)',
    chain: ['ㄴ', 'ㄷ', 'ㅌ', 'ㄸ', 'ㄹ'],
    explanation: 'Von ㄴ über Verschluss ㄷ zur Aspiration ㅌ und Spannung ㄸ; ㄹ bildet den Zungenschlag.',
  },
  {
    id: 'bilabial',
    title: 'Bilabiale (Lippenlaute)',
    organDe: 'geschlossene Ober- und Unterlippe',
    chainLabel: 'ㅁ → ㅂ → ㅍ → ㅃ',
    chain: ['ㅁ', 'ㅂ', 'ㅍ', 'ㅃ'],
    explanation: 'Grundform ㅁ (Mund), Verschluss ㅂ, Aspiration ㅍ, Spannung ㅃ.',
  },
  {
    id: 'dental',
    title: 'Dentale / Sibilanten (Zahnlaute)',
    organDe: 'Zähne und vorderer Gaumen',
    chainLabel: 'ㅅ → ㅈ → ㅊ → ㅆ / ㅉ',
    chain: ['ㅅ', 'ㅈ', 'ㅊ', 'ㅆ', 'ㅉ'],
    explanation: 'Zahnform ㅅ erweitert zu ㅈ und behauchtem ㅊ; gespannt ㅆ und ㅉ.',
  },
  {
    id: 'glottal',
    title: 'Glottale (Kehllaute)',
    organDe: 'offener Kehlkopf',
    chainLabel: 'ㅇ → ㅎ',
    chain: ['ㅇ', 'ㅎ'],
    explanation: 'Kreis ㅇ (offener Hals), mit Strichen zu Reibelaut ㅎ.',
  },
]

/** 10 Grundvokale nach dem Cheonjiin-Prinzip (Himmel · Erde · Mensch) */
export const BASIC_VOWELS: readonly JamoEntry[] = [
  {
    jamo: 'ㅏ',
    name: '아',
    category: 'basic_vowel',
    polarity: 'bright',
    soundDe: 'klares, offenes a wie in „Vater“',
    romanization: 'a',
    derivationNote: 'Mensch (ㅣ) + Himmel (ㆍ) rechts außen → heller Vokal.',
    example: { korean: '가다', german: 'gehen' },
  },
  {
    jamo: 'ㅑ',
    name: '야',
    category: 'basic_vowel',
    polarity: 'bright',
    soundDe: 'ja wie in „Jahr“',
    romanization: 'ya',
    derivationNote: 'ㅏ mit zusätzlichem j-Anlautstrich (Himmel × 2).',
    example: { korean: '야구', german: 'Baseball' },
  },
  {
    jamo: 'ㅓ',
    name: '어',
    category: 'basic_vowel',
    polarity: 'dark',
    soundDe: 'offenes o/ö mit entspannten, nicht gerundeten Lippen',
    romanization: 'eo',
    derivationNote: 'Himmel (ㆍ) links von Mensch (ㅣ) → dunkler Vokal.',
    example: { korean: '어머니', german: 'Mutter' },
  },
  {
    jamo: 'ㅕ',
    name: '여',
    category: 'basic_vowel',
    polarity: 'dark',
    soundDe: 'jo mit entspannten Lippen (j + 어)',
    romanization: 'yeo',
    derivationNote: 'ㅓ mit zusätzlichem j-Anlautstrich.',
    example: { korean: '여름', german: 'Sommer' },
  },
  {
    jamo: 'ㅗ',
    name: '오',
    category: 'basic_vowel',
    polarity: 'bright',
    soundDe: 'geschlossenes, gerundetes o wie in „Boot“',
    romanization: 'o',
    derivationNote: 'Himmel (ㆍ) über der Erde (ㅡ) → heller Vokal.',
    example: { korean: '오다', german: 'kommen' },
  },
  {
    jamo: 'ㅛ',
    name: '요',
    category: 'basic_vowel',
    polarity: 'bright',
    soundDe: 'jo mit stark gerundeten Lippen',
    romanization: 'yo',
    derivationNote: 'ㅗ mit zusätzlichem j-Anlautstrich.',
    example: { korean: '요리', german: 'Kochen / Gericht' },
  },
  {
    jamo: 'ㅜ',
    name: '우',
    category: 'basic_vowel',
    polarity: 'dark',
    soundDe: 'gerundetes u wie in „Mut“',
    romanization: 'u',
    derivationNote: 'Himmel (ㆍ) unter der Erde (ㅡ) → dunkler Vokal.',
    example: { korean: '우유', german: 'Milch' },
  },
  {
    jamo: 'ㅠ',
    name: '유',
    category: 'basic_vowel',
    polarity: 'dark',
    soundDe: 'ju wie in „Juli“',
    romanization: 'yu',
    derivationNote: 'ㅜ mit zusätzlichem j-Anlautstrich.',
    example: { korean: '유리', german: 'Glas' },
  },
  {
    jamo: 'ㅡ',
    name: '으',
    category: 'basic_vowel',
    polarity: 'neutral',
    soundDe: 'flaches u/ü ohne Lippenrundung (Mundwinkel breit)',
    romanization: 'eu',
    derivationNote: 'Grundelement Erde (waagerechte Linie).',
    example: { korean: '이름', german: 'Name' },
  },
  {
    jamo: 'ㅣ',
    name: '이',
    category: 'basic_vowel',
    polarity: 'neutral',
    soundDe: 'helles i wie in „Igel“',
    romanization: 'i',
    derivationNote: 'Grundelement Mensch (senkrechte Linie).',
    example: { korean: '비', german: 'Regen' },
  },
]

/** 11 zusammengesetzte Vokale mit Bildungsformel */
export const COMPOUND_VOWELS: readonly JamoEntry[] = [
  {
    jamo: 'ㅐ',
    name: '애',
    category: 'compound_vowel',
    components: ['ㅏ', 'ㅣ'],
    soundDe: 'offenes ä/e (in moderner Alltagssprache fast wie ㅔ)',
    romanization: 'ae',
    derivationNote: 'ㅏ + ㅣ',
    example: { korean: '개', german: 'Hund' },
  },
  {
    jamo: 'ㅒ',
    name: '얘',
    category: 'compound_vowel',
    components: ['ㅑ', 'ㅣ'],
    soundDe: 'jä / je',
    romanization: 'yae',
    derivationNote: 'ㅑ + ㅣ',
    example: { korean: '얘기', german: 'Gespräch / Erzählung' },
  },
  {
    jamo: 'ㅔ',
    name: '에',
    category: 'compound_vowel',
    components: ['ㅓ', 'ㅣ'],
    soundDe: 'geschlossenes e wie in „See“',
    romanization: 'e',
    derivationNote: 'ㅓ + ㅣ',
    example: { korean: '네', german: 'ja' },
  },
  {
    jamo: 'ㅖ',
    name: '예',
    category: 'compound_vowel',
    components: ['ㅕ', 'ㅣ'],
    soundDe: 'je wie in „jetzt“',
    romanization: 'ye',
    derivationNote: 'ㅕ + ㅣ',
    example: { korean: '예쁘다', german: 'hübsch sein' },
  },
  {
    jamo: 'ㅘ',
    name: '와',
    category: 'compound_vowel',
    components: ['ㅗ', 'ㅏ'],
    soundDe: 'wa (kurzes o + a)',
    romanization: 'wa',
    derivationNote: 'ㅗ + ㅏ (nur helle Vokale kombiniert)',
    example: { korean: '과일', german: 'Obst' },
  },
  {
    jamo: 'ㅙ',
    name: '왜',
    category: 'compound_vowel',
    components: ['ㅗ', 'ㅐ'],
    soundDe: 'wä / we (kurzes o + ä)',
    romanization: 'wae',
    derivationNote: 'ㅗ + ㅐ',
    example: { korean: '왜', german: 'warum' },
  },
  {
    jamo: 'ㅚ',
    name: '외',
    category: 'compound_vowel',
    components: ['ㅗ', 'ㅣ'],
    soundDe: 'heute meist wie „we“ gesprochen (klassisch ö)',
    romanization: 'oe',
    derivationNote: 'ㅗ + ㅣ',
    example: { korean: '회사', german: 'Firma' },
  },
  {
    jamo: 'ㅝ',
    name: '워',
    category: 'compound_vowel',
    components: ['ㅜ', 'ㅓ'],
    soundDe: 'wo mit entspanntem o (kurzes u + 어)',
    romanization: 'wo',
    derivationNote: 'ㅜ + ㅓ (nur dunkle Vokale kombiniert)',
    example: { korean: '추워요', german: 'es ist kalt' },
  },
  {
    jamo: 'ㅞ',
    name: '웨',
    category: 'compound_vowel',
    components: ['ㅜ', 'ㅔ'],
    soundDe: 'we (kurzes u + e)',
    romanization: 'we',
    derivationNote: 'ㅜ + ㅔ',
    example: { korean: '스웨터', german: 'Pullover' },
  },
  {
    jamo: 'ㅟ',
    name: '위',
    category: 'compound_vowel',
    components: ['ㅜ', 'ㅣ'],
    soundDe: 'wi (kurzes u + i, oft wie englisches „we“)',
    romanization: 'wi',
    derivationNote: 'ㅜ + ㅣ',
    example: { korean: '귀', german: 'Ohr' },
  },
  {
    jamo: 'ㅢ',
    name: '의',
    category: 'compound_vowel',
    components: ['ㅡ', 'ㅣ'],
    soundDe: 'gleitendes üi/eui (als Partikel „에“, nach Konsonant oft „이“)',
    romanization: 'ui',
    derivationNote: 'ㅡ + ㅣ',
    example: { korean: '의사', german: 'Arzt / Ärztin' },
  },
]

export const ALL_JAMO: readonly JamoEntry[] = [
  ...BASIC_CONSONANTS,
  ...DOUBLE_CONSONANTS,
  ...BASIC_VOWELS,
  ...COMPOUND_VOWELS,
]

/** Vier Silbenblock-Typen für den interaktiven Silben-Baukasten (SPEC 1.2) */
export const SYLLABLE_BLOCKS: readonly SyllableBlockExample[] = [
  {
    kind: 'KV_vertical',
    title: 'KV (vertikaler Vokal rechts)',
    pattern: 'Anlaut links + Vokal rechts',
    description: 'Senkrechte Vokale (ㅏ, ㅑ, ㅓ, ㅕ, ㅣ, ㅐ, ㅔ) stehen rechts neben dem Anlaut.',
    examples: [
      { syllable: '가', parts: ['ㄱ', 'ㅏ'], word: '가다', german: 'gehen' },
      { syllable: '나', parts: ['ㄴ', 'ㅏ'], word: '나라', german: 'Land' },
      { syllable: '비', parts: ['ㅂ', 'ㅣ'], word: '비', german: 'Regen' },
    ],
  },
  {
    kind: 'KV_horizontal',
    title: 'KV (horizontaler Vokal unten)',
    pattern: 'Anlaut oben + Vokal darunter',
    description: 'Waagerechte Vokale (ㅗ, ㅛ, ㅜ, ㅠ, ㅡ) stehen unter dem Anlaut.',
    examples: [
      { syllable: '오', parts: ['ㅇ', 'ㅗ'], word: '오다', german: 'kommen' },
      { syllable: '우', parts: ['ㅇ', 'ㅜ'], word: '우유', german: 'Milch' },
      { syllable: '코', parts: ['ㅋ', 'ㅗ'], word: '코', german: 'Nase' },
    ],
  },
  {
    kind: 'KVK',
    title: 'KVK (mit einfachem 받침)',
    pattern: 'Anlaut + Vokal + Endlaut unten',
    description: 'Der Endkonsonant (받침) sitzt immer als Sockel ganz unten im Silbenblock.',
    examples: [
      { syllable: '밥', parts: ['ㅂ', 'ㅏ', 'ㅂ'], word: '밥', german: 'Reis' },
      { syllable: '집', parts: ['ㅈ', 'ㅣ', 'ㅂ'], word: '집', german: 'Haus' },
      { syllable: '국', parts: ['ㄱ', 'ㅜ', 'ㄱ'], word: '한국', german: 'Südkorea' },
    ],
  },
  {
    kind: 'KVKK',
    title: 'KVKK (mit Doppel-받침)',
    pattern: 'Anlaut + Vokal + zwei Endlaute unten',
    description: 'Bei zusammengesetzten 받침 teilen sich zwei Konsonanten nebeneinander die untere Zone.',
    examples: [
      { syllable: '읽', parts: ['ㅇ', 'ㅣ', 'ㄺ'], word: '읽다', german: 'lesen' },
      { syllable: '없', parts: ['ㅇ', 'ㅓ', 'ㅄ'], word: '없다', german: 'nicht haben' },
      { syllable: '앉', parts: ['ㅇ', 'ㅏ', 'ㄵ'], word: '앉다', german: 'sitzen' },
    ],
  },
]

/** Die 7 realisierten Auslautkonsonanten (받침 대표음) */
export const REAL_BATCHIM_SOUNDS: readonly RealBatchimSound[] = [
  {
    sound: 'k',
    hangulLabel: '[ㄱ]',
    letters: ['ㄱ', 'ㅋ', 'ㄲ'],
    descriptionDe: 'unhörbar gelöster k-Verschluss (ohne Luftstoß)',
    examples: [
      { korean: '한국', pronunciation: '한국', german: 'Südkorea' },
      { korean: '부엌', pronunciation: '부억', german: 'Küche' },
      { korean: '밖', pronunciation: '박', german: 'draußen' },
    ],
  },
  {
    sound: 'n',
    hangulLabel: '[ㄴ]',
    letters: ['ㄴ'],
    descriptionDe: 'klingendes n mit Zungenspitze am Zahndamm',
    examples: [
      { korean: '눈', pronunciation: '눈', german: 'Auge / Schnee' },
      { korean: '산', pronunciation: '산', german: 'Berg' },
    ],
  },
  {
    sound: 't',
    hangulLabel: '[ㄷ]',
    letters: ['ㄷ', 'ㅌ', 'ㅅ', 'ㅆ', 'ㅈ', 'ㅊ', 'ㅎ'],
    descriptionDe: 'unhörbar gelöster t-Verschluss (auch bei ㅅ, ㅆ, ㅈ, ㅊ, ㅎ)',
    examples: [
      { korean: '옷', pronunciation: '옫', german: 'Kleidung' },
      { korean: '꽃', pronunciation: '꼳', german: 'Blume' },
      { korean: '있다', pronunciation: '읻따', german: 'existieren' },
    ],
  },
  {
    sound: 'l',
    hangulLabel: '[ㄹ]',
    letters: ['ㄹ'],
    descriptionDe: 'klares l am Silbenende',
    examples: [
      { korean: '물', pronunciation: '물', german: 'Wasser' },
      { korean: '독일', pronunciation: '독일', german: 'Deutschland' },
    ],
  },
  {
    sound: 'm',
    hangulLabel: '[ㅁ]',
    letters: ['ㅁ'],
    descriptionDe: 'klingendes m mit geschlossenen Lippen',
    examples: [
      { korean: '밤', pronunciation: '밤', german: 'Nacht' },
      { korean: '마음', pronunciation: '마음', german: 'Herz / Gemüt' },
    ],
  },
  {
    sound: 'p',
    hangulLabel: '[ㅂ]',
    letters: ['ㅂ', 'ㅍ'],
    descriptionDe: 'unhörbar gelöster p-Verschluss (geschlossene Lippen)',
    examples: [
      { korean: '밥', pronunciation: '밥', german: 'Reis' },
      { korean: '앞', pronunciation: '압', german: 'vor / Vorderseite' },
    ],
  },
  {
    sound: 'ng',
    hangulLabel: '[ㅇ]',
    letters: ['ㅇ'],
    descriptionDe: 'nasales ng wie in „lang“',
    examples: [
      { korean: '방', pronunciation: '방', german: 'Zimmer' },
      { korean: '빵', pronunciation: '빵', german: 'Brot' },
    ],
  },
]

/** Die 11 zusammengesetzten Auslautkonsonanten (겹받침) mit Beispielwörtern aus SPEC 1.2 */
export const COMPOUND_BATCHIM: readonly CompoundBatchimEntry[] = [
  {
    jamo: 'ㄳ',
    components: ['ㄱ', 'ㅅ'],
    name: '기역 시옷',
    codaSound: 'ㄱ',
    soundDe: 'vor Konsonant/Pause wie [ㄱ], vor Vokal wandert ㅅ als [ㅆ] hinüber',
    example: { korean: '몫', pronunciation: '목', german: 'Anteil / Portion' },
  },
  {
    jamo: 'ㄵ',
    components: ['ㄴ', 'ㅈ'],
    name: '니은 지읒',
    codaSound: 'ㄴ',
    soundDe: 'vor Konsonant wie [ㄴ], vor Vokal wird ㅈ hinübergezogen (앉아요 → 안자요)',
    example: { korean: '앉다', pronunciation: '안따', german: 'sitzen' },
  },
  {
    jamo: 'ㄶ',
    components: ['ㄴ', 'ㅎ'],
    name: '니은 히읗',
    codaSound: 'ㄴ',
    soundDe: 'ㅎ verschmilzt mit ㄱ/ㄷ/ㅈ zur Aspiration oder fällt vor Vokal aus',
    example: { korean: '많다', pronunciation: '만타', german: 'viel sein' },
  },
  {
    jamo: 'ㄺ',
    components: ['ㄹ', 'ㄱ'],
    name: '리을 기역',
    codaSound: 'ㄱ',
    soundDe: 'vor Konsonant meist [ㄱ] (읽다 → 익따), vor Vokal Liaison (읽어요 → 일거요)',
    example: { korean: '읽다', pronunciation: '익따', german: 'lesen' },
  },
  {
    jamo: 'ㄻ',
    components: ['ㄹ', 'ㅁ'],
    name: '리을 미음',
    codaSound: 'ㅁ',
    soundDe: 'vor Konsonant wie [ㅁ], vor Vokal wandert ㅁ hinüber',
    example: { korean: '젊다', pronunciation: '점따', german: 'jung sein' },
  },
  {
    jamo: 'ㄼ',
    components: ['ㄹ', 'ㅂ'],
    name: '리을 비읍',
    codaSound: 'ㄹ',
    soundDe: 'meist wie [ㄹ] gesprochen (짧다 → 짤따; Ausnahme 밟다 → 밥따)',
    example: { korean: '짧다', pronunciation: '짤따', german: 'kurz sein' },
  },
  {
    jamo: 'ㄽ',
    components: ['ㄹ', 'ㅅ'],
    name: '리을 시옷',
    codaSound: 'ㄹ',
    soundDe: 'vor Konsonant wie [ㄹ], vor Vokal Liaison',
    example: { korean: '외곬', pronunciation: '외골', german: 'Einseitigkeit / Sturheit' },
  },
  {
    jamo: 'ㄾ',
    components: ['ㄹ', 'ㅌ'],
    name: '리을 티읕',
    codaSound: 'ㄹ',
    soundDe: 'vor Konsonant wie [ㄹ], vor Vokal wandert ㅌ hinüber',
    example: { korean: '핥다', pronunciation: '할따', german: 'lecken' },
  },
  {
    jamo: 'ㄿ',
    components: ['ㄹ', 'ㅍ'],
    name: '리을 피읖',
    codaSound: 'ㅂ',
    soundDe: 'vor Konsonant wie [ㅂ] (읊다 → 읍따), vor Vokal wandert ㅍ hinüber',
    example: { korean: '읊다', pronunciation: '읍따', german: 'rezitieren' },
  },
  {
    jamo: 'ㅀ',
    components: ['ㄹ', 'ㅎ'],
    name: '리을 히읗',
    codaSound: 'ㄹ',
    soundDe: 'ㅎ aspiriert folgenden Konsonanten (잃다 → 일타) oder fällt vor Vokal aus',
    example: { korean: '잃다', pronunciation: '일타', german: 'verlieren' },
  },
  {
    jamo: 'ㅄ',
    components: ['ㅂ', 'ㅅ'],
    name: '비읍 시옷',
    codaSound: 'ㅂ',
    soundDe: 'vor Konsonant wie [ㅂ] (없다 → 업따), vor Vokal wird ㅅ als [ㅆ] gebunden',
    example: { korean: '없다', pronunciation: '업따', german: 'nicht haben' },
  },
]

/** Minimalpaar-Sets für Hör-Kontrast-Drills gemäß SPEC 1.3 */
export const MINIMAL_PAIR_SETS: readonly MinimalPairSet[] = [
  {
    id: 'mp-velar',
    kind: 'consonant',
    title: 'Velare: locker · gespannt · behaucht',
    contrastNote: 'ㄱ (weich/stimmhaft) vs. ㄲ (gespannt, ohne Luft) vs. ㅋ (starker Luftstoß)',
    items: [
      { korean: '가다', german: 'gehen', focusJamo: 'ㄱ', manner: 'lenis' },
      { korean: '까다', german: 'schälen', focusJamo: 'ㄲ', manner: 'tense' },
      { korean: '카', german: 'Ka (Silbe)', focusJamo: 'ㅋ', manner: 'aspirated' },
    ],
  },
  {
    id: 'mp-alveolar',
    kind: 'consonant',
    title: 'Alveolare: locker · gespannt · behaucht',
    contrastNote: 'ㄷ (weich) vs. ㄸ (gespannt) vs. ㅌ (behaucht)',
    items: [
      { korean: '다리', german: 'Bein / Brücke', focusJamo: 'ㄷ', manner: 'lenis' },
      { korean: '따다', german: 'pflücken', focusJamo: 'ㄸ', manner: 'tense' },
      { korean: '타다', german: 'fahren', focusJamo: 'ㅌ', manner: 'aspirated' },
    ],
  },
  {
    id: 'mp-bilabial',
    kind: 'consonant',
    title: 'Bilabiale: locker · gespannt · behaucht',
    contrastNote: 'ㅂ (weich) vs. ㅃ (gespannt) vs. ㅍ (behaucht)',
    items: [
      { korean: '바다', german: 'Meer', focusJamo: 'ㅂ', manner: 'lenis' },
      { korean: '빠루', german: 'Brecheisen', focusJamo: 'ㅃ', manner: 'tense' },
      { korean: '파', german: 'Frühlingszwiebel', focusJamo: 'ㅍ', manner: 'aspirated' },
    ],
  },
  {
    id: 'mp-sibilant',
    kind: 'consonant',
    title: 'S-Laute: locker · gespannt',
    contrastNote: 'ㅅ (leicht behaucht) vs. ㅆ (scharf gespannt)',
    items: [
      { korean: '사다', german: 'kaufen', focusJamo: 'ㅅ', manner: 'lenis' },
      { korean: '싸다', german: 'günstig sein', focusJamo: 'ㅆ', manner: 'tense' },
    ],
  },
  {
    id: 'mp-affricate',
    kind: 'consonant',
    title: 'Affrikaten: locker · gespannt · behaucht',
    contrastNote: 'ㅈ (weich) vs. ㅉ (gespannt) vs. ㅊ (behaucht)',
    items: [
      { korean: '자다', german: 'schlafen', focusJamo: 'ㅈ', manner: 'lenis' },
      { korean: '짜다', german: 'salzig sein', focusJamo: 'ㅉ', manner: 'tense' },
      { korean: '차다', german: 'kalt sein / treten', focusJamo: 'ㅊ', manner: 'aspirated' },
    ],
  },
  {
    id: 'mp-tense-words',
    kind: 'consonant',
    title: 'Gespannte Laute im Wortkontrast',
    contrastNote: 'Typische A1-Wörter mit ㅆ und ㅉ sicher unterscheiden.',
    items: [
      { korean: '비싸다', german: 'teuer sein', focusJamo: 'ㅆ', manner: 'tense' },
      { korean: '가짜', german: 'Fälschung / unecht', focusJamo: 'ㅉ', manner: 'tense' },
      { korean: '진짜', german: 'echt / wirklich', focusJamo: 'ㅉ', manner: 'tense' },
    ],
  },
  {
    id: 'mp-eo-o',
    kind: 'vowel',
    title: 'Vokal-Kontrast: 어 vs. 오',
    contrastNote: '어 (entspannte, offene Lippen) vs. 오 (kleiner, gerundeter Mund)',
    items: [
      { korean: '어', german: 'eo (offen)', focusJamo: 'ㅓ', manner: 'vowel' },
      { korean: '오', german: 'o (gerundet)', focusJamo: 'ㅗ', manner: 'vowel' },
    ],
  },
  {
    id: 'mp-u-eu',
    kind: 'vowel',
    title: 'Vokal-Kontrast: 우 vs. 으',
    contrastNote: '우 (vorgestülpte, runde Lippen) vs. 으 (breite, flache Lippen)',
    items: [
      { korean: '우', german: 'u (gerundet)', focusJamo: 'ㅜ', manner: 'vowel' },
      { korean: '으', german: 'eu (ungespannt flach)', focusJamo: 'ㅡ', manner: 'vowel' },
    ],
  },
  {
    id: 'mp-ae-e',
    kind: 'vowel',
    title: 'Vokal-Kontrast: 애 vs. 에',
    contrastNote: '애 (Kiefer etwas weiter geöffnet) vs. 에 (geschlossener; heute im Alltag ähnlich)',
    items: [
      { korean: '애', german: 'ae', focusJamo: 'ㅐ', manner: 'vowel' },
      { korean: '에', german: 'e', focusJamo: 'ㅔ', manner: 'vowel' },
    ],
  },
]
