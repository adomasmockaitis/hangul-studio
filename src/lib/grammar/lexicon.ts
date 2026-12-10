/**
 * Semantisches Lexikon für den A1-Kernwortschatz + konservative Klassifikation
 * von Nutzer-Wörtern aus aktiven Ordnern.
 */
import { seenOnly } from '../seen'
import { activeOnly } from '../folders'
import type { Folder, WordItem } from '../../types'

export type SemanticCategory =
  | 'person'
  | 'person_honorific'
  | 'animal'
  | 'place_action'
  | 'place_dest'
  | 'city'
  | 'country'
  | 'food'
  | 'drink'
  | 'book'
  | 'media'
  | 'activity'
  | 'clothing'
  | 'time_e'
  | 'time_bare'
  | 'adj_price'
  | 'adj_size'
  | 'adj_weather'
  | 'adj_taste'
  | 'adj_feeling'

export const ALL_CATEGORIES: readonly SemanticCategory[] = [
  'person',
  'person_honorific',
  'animal',
  'place_action',
  'place_dest',
  'city',
  'country',
  'food',
  'drink',
  'book',
  'media',
  'activity',
  'clothing',
  'time_e',
  'time_bare',
  'adj_price',
  'adj_size',
  'adj_weather',
  'adj_taste',
  'adj_feeling',
] as const

export interface LexEntry {
  ko: string
  de: string
  deNom?: string
  deIndef?: string
  deAcc?: string
  deDat?: string
  deLoc?: string
  deDest?: string
  deGen?: string
  /** Feinfilter, z. B. 'read' | 'watch' | 'listen' | 'music_genre' | 'write' | 'close' | 'past' | 'present' | 'morning' | 'cheap' | 'expensive' | 'big' | 'small' | 'cold' | 'hot' | 'warm' | 'cool' | 'good' | 'bad' | 'spicy' */
  traits?: readonly string[]
  categories: readonly SemanticCategory[]
  source: 'core' | 'user'
  wordId?: string
}

/**
 * Semantische Verträglichkeitstabelle zwischen Tätigkeiten (Verben/Aktivitäten)
 * und Handlungsorten (`place_action`).
 */
export const PLACE_ACTIVITY_COMPAT: Readonly<Record<string, readonly string[]>> = {
  공부하다: ['학교', '대학교', '도서관', '집', '카페'],
  공부: ['학교', '대학교', '도서관', '집', '카페'],
  운동하다: ['헬스장', '공원', '학교'],
  운동: ['헬스장', '공원', '학교'],
  사다: ['마트', '시장', '가게'],
  쇼핑하다: ['마트', '시장', '가게'],
  쇼핑: ['마트', '시장', '가게'],
  읽다: ['집', '방', '도서관', '학교', '대학교', '카페', '커피숍', '공원', '교실'],
  먹다: ['집', '식당', '부엌', '카페', '커피숍', '호텔', '학교', '대학교', '공원'],
  마시다: ['집', '카페', '커피숍', '식당', '부엌', '호텔', '공원', '회사', '학교', '대학교'],
  보다: ['집', '방', '호텔'],
  일하다: ['회사', '집', '학교', '대학교', '식당', '카페', '커피숍', '마트', '호텔', '도서관', '가게', '은행', '우체국'],
  노래하다: ['노래방', '집', '방', '학교'],
  요리하다: ['부엌', '집', '식당'],
  요리: ['부엌', '집', '식당'],
  자다: ['집', '방', '호텔'],
  걷다: ['공원'],
  산책하다: ['공원'],
  산책: ['공원'],
  듣다: ['집', '방', '카페', '커피숍', '공원', '헬스장', '호텔'],
  쓰다: ['집', '방', '도서관', '학교', '대학교', '카페', '커피숍', '회사'],
  만들다: ['집', '부엌', '식당'],
  만나다: ['카페', '커피숍', '식당', '공원', '학교', '대학교', '집', '도서관', '호텔'],
}

export function isPlaceCompatibleWithActivity(placeKo: string, activity: string): boolean {
  const allowed = PLACE_ACTIVITY_COMPAT[activity]
  if (!allowed) return true
  return allowed.includes(placeKo)
}

export interface Lexicon {
  entries: readonly LexEntry[]
  byCategory: Readonly<Record<SemanticCategory, readonly LexEntry[]>>
  byKo: ReadonlyMap<string, LexEntry>
}

function core(
  ko: string,
  de: string,
  categories: readonly SemanticCategory[],
  forms: Omit<LexEntry, 'ko' | 'de' | 'categories' | 'source'> = {},
): LexEntry {
  return { ko, de, categories, source: 'core', ...forms }
}

export const CORE_LEXICON: readonly LexEntry[] = [
  // ---------- Personen (nicht-honorativ) ----------
  core('친구', 'Freund', ['person'], {
    deNom: 'mein Freund',
    deAcc: 'einen Freund',
    deDat: 'meinem Freund',
    deGen: 'meines Freundes',
    traits: ['close'],
  }),
  core('남동생', 'jüngerer Bruder', ['person'], {
    deNom: 'mein jüngerer Bruder',
    deAcc: 'meinen jüngeren Bruder',
    deDat: 'meinem jüngeren Bruder',
    deGen: 'meines jüngeren Bruders',
    traits: ['close'],
  }),
  core('여동생', 'jüngere Schwester', ['person'], {
    deNom: 'meine jüngere Schwester',
    deAcc: 'meine jüngere Schwester',
    deDat: 'meiner jüngeren Schwester',
    deGen: 'meiner jüngeren Schwester',
    traits: ['close'],
  }),
  core('동생', 'jüngeres Geschwisterkind', ['person'], {
    deNom: 'mein jüngeres Geschwisterkind',
    deAcc: 'mein jüngeres Geschwisterkind',
    deDat: 'meinem jüngeren Geschwisterkind',
    deGen: 'meines jüngeren Geschwisterkindes',
    traits: ['close'],
  }),
  core('오빠', 'älterer Bruder', ['person'], {
    deNom: 'mein älterer Bruder',
    deAcc: 'meinen älteren Bruder',
    deDat: 'meinem älteren Bruder',
    deGen: 'meines älteren Bruders',
    traits: ['close'],
  }),
  core('형', 'älterer Bruder', ['person'], {
    deNom: 'mein älterer Bruder',
    deAcc: 'meinen älteren Bruder',
    deDat: 'meinem älteren Bruder',
    deGen: 'meines älteren Bruders',
    traits: ['close'],
  }),
  core('언니', 'ältere Schwester', ['person'], {
    deNom: 'meine ältere Schwester',
    deAcc: 'meine ältere Schwester',
    deDat: 'meiner älteren Schwester',
    deGen: 'meiner älteren Schwester',
    traits: ['close'],
  }),
  core('누나', 'ältere Schwester', ['person'], {
    deNom: 'meine ältere Schwester',
    deAcc: 'meine ältere Schwester',
    deDat: 'meiner älteren Schwester',
    deGen: 'meiner älteren Schwester',
    traits: ['close'],
  }),
  core('대학생', 'Student', ['person'], {
    deNom: 'der Student',
    deAcc: 'den Studenten',
    deDat: 'dem Studenten',
    deGen: 'des Studenten',
  }),
  core('회사원', 'Büroangestellter', ['person'], {
    deNom: 'der Büroangestellte',
    deAcc: 'den Büroangestellten',
    deDat: 'dem Büroangestellten',
    deGen: 'des Büroangestellten',
  }),
  core('의사', 'Arzt', ['person'], {
    deNom: 'der Arzt',
    deAcc: 'den Arzt',
    deDat: 'dem Arzt',
    deGen: 'des Arztes',
  }),
  core('민수 씨', 'Minsu', ['person'], {
    deNom: 'Minsu',
    deAcc: 'Minsu',
    deDat: 'Minsu',
    deGen: 'Minsus',
    traits: ['close'],
  }),
  core('유미 씨', 'Yumi', ['person'], {
    deNom: 'Yumi',
    deAcc: 'Yumi',
    deDat: 'Yumi',
    deGen: 'Yumis',
    traits: ['close'],
  }),

  // ---------- Respektspersonen (Honorativ) ----------
  core('선생님', 'Lehrerin', ['person_honorific'], {
    deNom: 'die Lehrerin',
    deAcc: 'die Lehrerin',
    deDat: 'der Lehrerin',
    deGen: 'der Lehrerin',
  }),
  core('할머니', 'Großmutter', ['person_honorific'], {
    deNom: 'meine Großmutter',
    deAcc: 'meine Großmutter',
    deDat: 'meiner Großmutter',
    deGen: 'meiner Großmutter',
  }),
  core('할아버지', 'Großvater', ['person_honorific'], {
    deNom: 'mein Großvater',
    deAcc: 'meinen Großvater',
    deDat: 'meinem Großvater',
    deGen: 'meines Großvaters',
  }),
  core('어머니', 'Mutter', ['person_honorific'], {
    deNom: 'meine Mutter',
    deAcc: 'meine Mutter',
    deDat: 'meiner Mutter',
    deGen: 'meiner Mutter',
  }),
  core('아버지', 'Vater', ['person_honorific'], {
    deNom: 'mein Vater',
    deAcc: 'meinen Vater',
    deDat: 'meinem Vater',
    deGen: 'meines Vaters',
  }),
  core('교수님', 'Professor', ['person_honorific'], {
    deNom: 'der Professor',
    deAcc: 'den Professor',
    deDat: 'dem Professor',
    deGen: 'des Professors',
  }),
  core('부모님', 'Eltern', ['person_honorific'], {
    deNom: 'meine Eltern',
    deAcc: 'meine Eltern',
    deDat: 'meinen Eltern',
    deGen: 'meiner Eltern',
  }),

  // ---------- Tiere ----------
  core('개', 'Hund', ['animal'], {
    deNom: 'der Hund',
    deIndef: 'ein Hund',
    deAcc: 'den Hund',
    deDat: 'dem Hund',
    deGen: 'des Hundes',
  }),
  core('강아지', 'Welpe', ['animal'], {
    deNom: 'der Welpe',
    deIndef: 'ein Welpe',
    deAcc: 'den Welpen',
    deDat: 'dem Welpen',
    deGen: 'des Welpen',
  }),
  core('고양이', 'Katze', ['animal'], {
    deNom: 'die Katze',
    deIndef: 'eine Katze',
    deAcc: 'die Katze',
    deDat: 'der Katze',
    deGen: 'der Katze',
  }),
  core('토끼', 'Hase', ['animal'], {
    deNom: 'der Hase',
    deIndef: 'ein Hase',
    deAcc: 'den Hasen',
    deDat: 'dem Hasen',
    deGen: 'des Hasen',
  }),

  // ---------- Orte (Handlung & Ziel) ----------
  core('집', 'Haus', ['place_action', 'place_dest'], {
    deNom: 'das Haus',
    deLoc: 'zu Hause',
    deDest: 'nach Hause',
    deGen: 'des Hauses',
  }),
  core('학교', 'Schule', ['place_action', 'place_dest'], {
    deNom: 'die Schule',
    deLoc: 'in der Schule',
    deDest: 'zur Schule',
    deGen: 'der Schule',
  }),
  core('대학교', 'Universität', ['place_action', 'place_dest'], {
    deNom: 'die Universität',
    deLoc: 'an der Universität',
    deDest: 'zur Universität',
    deGen: 'der Universität',
  }),
  core('도서관', 'Bibliothek', ['place_action', 'place_dest'], {
    deNom: 'die Bibliothek',
    deLoc: 'in der Bibliothek',
    deDest: 'in die Bibliothek',
    deGen: 'der Bibliothek',
  }),
  core('병원', 'Krankenhaus', ['place_dest'], {
    deNom: 'das Krankenhaus',
    deLoc: 'im Krankenhaus',
    deDest: 'ins Krankenhaus',
    deGen: 'des Krankenhauses',
  }),
  core('회사', 'Firma', ['place_action', 'place_dest'], {
    deNom: 'die Firma',
    deLoc: 'in der Firma',
    deDest: 'zur Firma',
    deGen: 'der Firma',
  }),
  core('식당', 'Restaurant', ['place_action', 'place_dest'], {
    deNom: 'das Restaurant',
    deLoc: 'im Restaurant',
    deDest: 'ins Restaurant',
    deGen: 'des Restaurants',
  }),
  core('카페', 'Café', ['place_action', 'place_dest'], {
    deNom: 'das Café',
    deLoc: 'im Café',
    deDest: 'ins Café',
    deGen: 'des Cafés',
  }),
  core('커피숍', 'Coffeeshop', ['place_action', 'place_dest'], {
    deNom: 'der Coffeeshop',
    deLoc: 'im Coffeeshop',
    deDest: 'in den Coffeeshop',
    deGen: 'des Coffeeshops',
  }),
  core('마트', 'Supermarkt', ['place_action', 'place_dest'], {
    deNom: 'der Supermarkt',
    deLoc: 'im Supermarkt',
    deDest: 'in den Supermarkt',
    deGen: 'des Supermarkts',
  }),
  core('시장', 'Markt', ['place_action', 'place_dest'], {
    deNom: 'der Markt',
    deLoc: 'auf dem Markt',
    deDest: 'auf den Markt',
    deGen: 'des Marktes',
  }),
  core('가게', 'Geschäft', ['place_action', 'place_dest'], {
    deNom: 'das Geschäft',
    deLoc: 'im Geschäft',
    deDest: 'ins Geschäft',
    deGen: 'des Geschäfts',
  }),
  core('호텔', 'Hotel', ['place_action', 'place_dest'], {
    deNom: 'das Hotel',
    deLoc: 'im Hotel',
    deDest: 'ins Hotel',
    deGen: 'des Hotels',
  }),
  core('미장원', 'Friseursalon', ['place_dest'], {
    deNom: 'der Friseursalon',
    deLoc: 'im Friseursalon',
    deDest: 'zum Friseursalon',
  }),
  core('헬스장', 'Fitnessstudio', ['place_action', 'place_dest'], {
    deNom: 'das Fitnessstudio',
    deLoc: 'im Fitnessstudio',
    deDest: 'ins Fitnessstudio',
  }),
  core('노래방', 'Noraebang', ['place_action', 'place_dest'], {
    deNom: 'der Noraebang',
    deLoc: 'im Noraebang',
    deDest: 'in den Noraebang',
  }),
  core('방', 'Zimmer', ['place_action', 'place_dest'], {
    deNom: 'das Zimmer',
    deLoc: 'im Zimmer',
    deDest: 'ins Zimmer',
    deGen: 'des Zimmers',
  }),
  core('부엌', 'Küche', ['place_action'], {
    deNom: 'die Küche',
    deLoc: 'in der Küche',
    deDest: 'in die Küche',
  }),
  core('공원', 'Park', ['place_action', 'place_dest'], {
    deNom: 'der Park',
    deLoc: 'im Park',
    deDest: 'in den Park',
  }),
  core('역', 'Bahnhof', ['place_dest'], {
    deNom: 'der Bahnhof',
    deLoc: 'am Bahnhof',
    deDest: 'zum Bahnhof',
  }),

  // ---------- Städte ----------
  core('서울', 'Seoul', ['city'], { deLoc: 'in Seoul', deDest: 'nach Seoul', deGen: 'Seouls' }),
  core('베를린', 'Berlin', ['city'], { deLoc: 'in Berlin', deDest: 'nach Berlin', deGen: 'Berlins' }),
  core('프랑크푸르트', 'Frankfurt', ['city'], { deLoc: 'in Frankfurt', deDest: 'nach Frankfurt', deGen: 'Frankfurts' }),
  core('다름슈타트', 'Darmstadt', ['city'], { deLoc: 'in Darmstadt', deDest: 'nach Darmstadt', deGen: 'Darmstadts' }),
  core('부산', 'Busan', ['city'], { deLoc: 'in Busan', deDest: 'nach Busan', deGen: 'Busans' }),
  core('도쿄', 'Tokio', ['city'], { deLoc: 'in Tokio', deDest: 'nach Tokio', deGen: 'Tokios' }),

  // ---------- Länder ----------
  core('한국', 'Korea', ['country'], { deLoc: 'in Korea', deDest: 'nach Korea', deGen: 'Koreas' }),
  core('독일', 'Deutschland', ['country'], { deLoc: 'in Deutschland', deDest: 'nach Deutschland', deGen: 'Deutschlands' }),
  core('미국', 'USA', ['country'], { deLoc: 'in den USA', deDest: 'in die USA', deGen: 'der USA' }),
  core('일본', 'Japan', ['country'], { deLoc: 'in Japan', deDest: 'nach Japan', deGen: 'Japans' }),
  core('중국', 'China', ['country'], { deLoc: 'in China', deDest: 'nach China', deGen: 'Chinas' }),
  core('프랑스', 'Frankreich', ['country'], { deLoc: 'in Frankreich', deDest: 'nach Frankreich', deGen: 'Frankreichs' }),

  // ---------- Essen ----------
  core('밥', 'Reis', ['food'], { deNom: 'der Reis', deIndef: 'Reis', deAcc: 'Reis' }),
  core('빵', 'Brot', ['food'], { deNom: 'das Brot', deIndef: 'Brot', deAcc: 'Brot' }),
  core('케이크', 'Kuchen', ['food'], { deNom: 'der Kuchen', deIndef: 'ein Kuchen', deAcc: 'Kuchen' }),
  core('김치', 'Kimchi', ['food'], { deNom: 'das Kimchi', deIndef: 'Kimchi', deAcc: 'Kimchi', traits: ['spicy'] }),
  core('라면', 'Ramyeon', ['food'], { deNom: 'das Ramyeon', deIndef: 'Ramyeon', deAcc: 'Ramyeon', traits: ['spicy'] }),
  core('고기', 'Fleisch', ['food'], { deNom: 'das Fleisch', deIndef: 'Fleisch', deAcc: 'Fleisch' }),
  core('피자', 'Pizza', ['food'], { deNom: 'die Pizza', deIndef: 'Pizza', deAcc: 'Pizza' }),
  core('스파게티', 'Spaghetti', ['food'], { deNom: 'die Spaghetti', deIndef: 'Spaghetti', deAcc: 'Spaghetti' }),
  core('불고기', 'Bulgogi', ['food'], { deNom: 'das Bulgogi', deIndef: 'Bulgogi', deAcc: 'Bulgogi' }),
  core('비빔밥', 'Bibimbap', ['food'], { deNom: 'das Bibimbap', deIndef: 'Bibimbap', deAcc: 'Bibimbap' }),
  core('과일', 'Obst', ['food'], { deNom: 'das Obst', deIndef: 'Obst', deAcc: 'Obst' }),
  core('사과', 'Apfel', ['food'], { deNom: 'der Apfel', deIndef: 'ein Apfel', deAcc: 'einen Apfel' }),
  core('바나나', 'Banane', ['food'], { deNom: 'die Banane', deIndef: 'eine Banane', deAcc: 'eine Banane' }),
  core('수박', 'Wassermelone', ['food'], { deNom: 'die Wassermelone', deIndef: 'eine Wassermelone', deAcc: 'Wassermelone' }),
  core('딸기', 'Erdbeere', ['food'], { deNom: 'die Erdbeere', deIndef: 'eine Erdbeere', deAcc: 'Erdbeeren' }),
  core('아이스크림', 'Speiseeis', ['food'], { deNom: 'das Eis', deIndef: 'Eis', deAcc: 'Eis' }),
  core('생선', 'Fisch', ['food'], { deNom: 'der Fisch', deIndef: 'Fisch', deAcc: 'Fisch' }),
  core('야채', 'Gemüse', ['food'], { deNom: 'das Gemüse', deIndef: 'Gemüse', deAcc: 'Gemüse' }),

  // ---------- Getränke ----------
  core('물', 'Wasser', ['drink'], { deNom: 'das Wasser', deIndef: 'Wasser', deAcc: 'Wasser' }),
  core('우유', 'Milch', ['drink'], { deNom: 'die Milch', deIndef: 'Milch', deAcc: 'Milch' }),
  core('커피', 'Kaffee', ['drink'], { deNom: 'der Kaffee', deIndef: 'Kaffee', deAcc: 'Kaffee' }),
  core('차', 'Tee', ['drink'], { deNom: 'der Tee', deIndef: 'Tee', deAcc: 'Tee' }),
  core('주스', 'Saft', ['drink'], { deNom: 'der Saft', deIndef: 'Saft', deAcc: 'Saft' }),
  core('콜라', 'Cola', ['drink'], { deNom: 'die Cola', deIndef: 'Cola', deAcc: 'Cola' }),
  core('맥주', 'Bier', ['drink'], { deNom: 'das Bier', deIndef: 'Bier', deAcc: 'Bier' }),

  // ---------- Bücher & Lesestoff (nur für 읽다 / 쓰다) ----------
  core('책', 'Buch', ['book'], { deNom: 'das Buch', deIndef: 'ein Buch', deAcc: 'ein Buch', traits: ['read'] }),
  core('신문', 'Zeitung', ['book'], { deNom: 'die Zeitung', deIndef: 'eine Zeitung', deAcc: 'die Zeitung', traits: ['read'] }),
  core('편지', 'Brief', ['book'], { deNom: 'der Brief', deIndef: 'ein Brief', deAcc: 'einen Brief', traits: ['read', 'write'] }),
  core('이메일', 'E-Mail', ['book'], { deNom: 'die E-Mail', deIndef: 'eine E-Mail', deAcc: 'eine E-Mail', traits: ['read', 'write'] }),

  // ---------- Medien (sehen / hören, NICHT 읽다) ----------
  core('영화', 'Film', ['media'], { deNom: 'der Film', deIndef: 'ein Film', deAcc: 'einen Film', traits: ['watch'] }),
  core('드라마', 'Serie', ['media'], { deNom: 'die Serie', deIndef: 'eine Serie', deAcc: 'eine Serie', traits: ['watch'] }),
  core('텔레비전', 'Fernseher', ['media'], { deNom: 'der Fernseher', deIndef: 'ein Fernseher', deAcc: 'fern', traits: ['watch'] }),
  core('음악', 'Musik', ['media'], { deNom: 'die Musik', deIndef: 'Musik', deAcc: 'Musik', traits: ['listen'] }),
  core('노래', 'Lied', ['media'], { deNom: 'das Lied', deIndef: 'ein Lied', deAcc: 'ein Lied', traits: ['listen'] }),
  core('재즈', 'Jazz', ['media'], { deNom: 'Jazz', deIndef: 'Jazz', deAcc: 'Jazz', traits: ['listen', 'music_genre'] }),
  core('클래식', 'Klassik', ['media'], { deNom: 'klassische Musik', deIndef: 'klassische Musik', deAcc: 'klassische Musik', traits: ['listen', 'music_genre'] }),
  core('K-pop', 'K-Pop', ['media'], { deNom: 'K-Pop', deIndef: 'K-Pop', deAcc: 'K-Pop', traits: ['listen', 'music_genre'] }),
  core('발라드', 'Balladen', ['media'], { deNom: 'Balladen', deIndef: 'Balladen', deAcc: 'Balladen', traits: ['listen', 'music_genre'] }),

  // ---------- Aktivitäten ----------
  core('운동', 'Sport', ['activity'], { deNom: 'Sport', deAcc: 'Sport' }),
  core('쇼핑', 'Shopping', ['activity'], { deNom: 'Shopping', deAcc: 'Shopping' }),
  core('태권도', 'Taekwondo', ['activity'], { deNom: 'Taekwondo', deAcc: 'Taekwondo' }),
  core('축구', 'Fußball', ['activity'], { deNom: 'Fußball', deAcc: 'Fußball' }),
  core('조깅', 'Joggen', ['activity'], { deNom: 'Joggen', deAcc: 'Joggen' }),
  core('산책', 'Spaziergang', ['activity'], { deNom: 'der Spaziergang', deAcc: 'einen Spaziergang' }),
  core('테니스', 'Tennis', ['activity'], { deNom: 'Tennis', deAcc: 'Tennis' }),
  core('수영', 'Schwimmen', ['activity'], { deNom: 'Schwimmen', deAcc: 'Schwimmen' }),
  core('요리', 'Kochen', ['activity'], { deNom: 'Kochen', deAcc: 'Kochen' }),
  core('공부', 'Lernen', ['activity'], { deNom: 'das Lernen', deAcc: 'Lernen' }),

  // ---------- Kleidung ----------
  core('옷', 'Kleidung', ['clothing'], { deNom: 'die Kleidung', deIndef: 'Kleidung', deAcc: 'Kleidung' }),
  core('신발', 'Schuhe', ['clothing'], { deNom: 'die Schuhe', deIndef: 'ein Paar Schuhe', deAcc: 'Schuhe' }),
  core('구두', 'Lederschuhe', ['clothing'], { deNom: 'die Lederschuhe', deIndef: 'ein Paar Lederschuhe', deAcc: 'Lederschuhe' }),
  core('바지', 'Hose', ['clothing'], { deNom: 'die Hose', deIndef: 'eine Hose', deAcc: 'eine Hose' }),
  core('모자', 'Mütze', ['clothing'], { deNom: 'die Mütze', deIndef: 'eine Mütze', deAcc: 'eine Mütze' }),

  // ---------- Zeitwörter mit 에 ----------
  core('아침', 'Morgen', ['time_e'], { deLoc: 'am Morgen', traits: ['morning'] }),
  core('점심', 'Mittag', ['time_e'], { deLoc: 'am Mittag' }),
  core('저녁', 'Abend', ['time_e'], { deLoc: 'am Abend' }),
  core('밤', 'Nacht', ['time_e'], { deLoc: 'in der Nacht' }),
  core('주말', 'Wochenende', ['time_e'], { deLoc: 'am Wochenende' }),
  core('월요일', 'Montag', ['time_e'], { deLoc: 'am Montag' }),
  core('토요일', 'Samstag', ['time_e'], { deLoc: 'am Samstag' }),
  core('일요일', 'Sonntag', ['time_e'], { deLoc: 'am Sonntag' }),

  // ---------- Relative Zeitwörter ohne Partikel (Ø) ----------
  core('어제', 'gestern', ['time_bare'], { deLoc: 'gestern', traits: ['past'] }),
  core('오늘', 'heute', ['time_bare'], { deLoc: 'heute', traits: ['present'] }),
  core('내일', 'morgen', ['time_bare'], { deLoc: 'morgen', traits: ['present'] }),
  core('모레', 'übermorgen', ['time_bare'], { deLoc: 'übermorgen', traits: ['present'] }),
  core('지금', 'jetzt', ['time_bare'], { deLoc: 'jetzt', traits: ['present'] }),

  // ---------- Adjektive ----------
  core('싸다', 'billig', ['adj_price'], { traits: ['cheap'] }),
  core('비싸다', 'teuer', ['adj_price'], { traits: ['expensive'] }),
  core('크다', 'groß', ['adj_size'], { traits: ['big'] }),
  core('작다', 'klein', ['adj_size'], { traits: ['small'] }),
  core('춥다', 'kalt', ['adj_weather'], { traits: ['cold'] }),
  core('덥다', 'heiß', ['adj_weather'], { traits: ['hot'] }),
  core('따뜻하다', 'warm', ['adj_weather'], { traits: ['warm'] }),
  core('시원하다', 'kühl', ['adj_weather'], { traits: ['cool'] }),
  core('맛있다', 'lecker', ['adj_taste'], { traits: ['good'] }),
  core('맛없다', 'nicht lecker', ['adj_taste'], { traits: ['bad'] }),
  core('맵다', 'scharf', ['adj_taste'], { traits: ['spicy'] }),
  core('바쁘다', 'beschäftigt', ['adj_feeling'], { traits: ['busy'] }),
  core('피곤하다', 'müde', ['adj_feeling'], { traits: ['tired'] }),
  core('행복하다', 'glücklich', ['adj_feeling'], { traits: ['happy'] }),
  core('건강하다', 'gesund', ['adj_feeling'], { traits: ['healthy'] }),
  core('괜찮다', 'in Ordnung', ['adj_feeling'], { traits: ['ok'] }),
]

const CORE_BY_KO = new Map<string, LexEntry>(CORE_LEXICON.map((e) => [e.ko, e]))

/** Zusätzliche eindeutig zuordenbare A1-Lemmata über die Kernliste hinaus */
const EXTRA_KNOWN_LEMMAS: Readonly<Record<string, readonly SemanticCategory[]>> = {
  녹차: ['drink'],
  홍차: ['drink'],
  물고기: ['animal'],
  새: ['animal'],
  김밥: ['food'],
  떡볶이: ['food'],
  삼겹살: ['food'],
  만두: ['food'],
  계란: ['food'],
  치즈: ['food'],
  배: ['food'],
  포도: ['food'],
  오렌지: ['food'],
  초콜릿: ['food'],
  과자: ['food'],
  잡지: ['book'],
  소설: ['book'],
  교실: ['place_action', 'place_dest'],
  은행: ['place_action', 'place_dest'],
  우체국: ['place_action', 'place_dest'],
  백화점: ['place_action', 'place_dest'],
  시장: ['place_action', 'place_dest'],
  편의점: ['place_action', 'place_dest'],
  영화관: ['place_action', 'place_dest'],
  공항: ['place_dest'],
  치마: ['clothing'],
  셔츠: ['clothing'],
  티셔츠: ['clothing'],
  재킷: ['clothing'],
  코트: ['clothing'],
  안경: ['clothing'],
  가방: ['clothing'],
  화요일: ['time_e'],
  수요일: ['time_e'],
  목요일: ['time_e'],
  금요일: ['time_e'],
  학생: ['person'],
  직원: ['person'],
  사장님: ['person_honorific'],
  영국: ['country'],
  캐나다: ['country'],
  이탈리아: ['country'],
  파리: ['city'],
  런던: ['city'],
  뉴욕: ['city'],
  대구: ['city'],
  인천: ['city'],
}

const TAG_CATEGORY_MAP: Readonly<Record<string, readonly SemanticCategory[]>> = {
  '#person': ['person'],
  '#personen': ['person'],
  '#honorific': ['person_honorific'],
  '#respekt': ['person_honorific'],
  '#tier': ['animal'],
  '#tiere': ['animal'],
  '#animal': ['animal'],
  '#stadt': ['city'],
  '#städte': ['city'],
  '#city': ['city'],
  '#land': ['country'],
  '#länder': ['country'],
  '#country': ['country'],
  '#essen': ['food'],
  '#food': ['food'],
  '#speise': ['food'],
  '#getränk': ['drink'],
  '#getränke': ['drink'],
  '#drink': ['drink'],
  '#buch': ['book'],
  '#bücher': ['book'],
  '#book': ['book'],
  '#lesestoff': ['book'],
  '#medien': ['media'],
  '#media': ['media'],
  '#musik': ['media'],
  '#sport': ['activity'],
  '#aktivität': ['activity'],
  '#activity': ['activity'],
  '#hobby': ['activity'],
  '#kleidung': ['clothing'],
  '#clothing': ['clothing'],
  '#ort': ['place_action', 'place_dest'],
  '#place': ['place_action', 'place_dest'],
}

const GERMAN_RULES: readonly {
  wordTypes: readonly WordItem['wordType'][]
  categories: readonly SemanticCategory[]
  include: RegExp
  exclude?: RegExp
}[] = [
  {
    wordTypes: ['noun'],
    categories: ['drink'],
    include: /\b(wasser|milch|kaffee|tee|grüntee|saft|orangensaft|apfelsaft|cola|bier|wein|kakao|limonade)\b/i,
    exclude: /\b(tasse|kanne|glas|flasche|maschine|haus|shop|laden|kuchen)\b/i,
  },
  {
    wordTypes: ['noun'],
    categories: ['food'],
    include:
      /\b(reis|brot|kuchen|kimchi|ramyeon|nudeln|suppe|fleisch|pizza|spaghetti|bulgogi|bibimbap|obst|apfel|äpfel|banane|wassermelone|erdbeere|speiseeis|gemüse|käse|ei|eier|schokolade|keks|salat|fisch\s*\(als\s*essen\))\b/i,
    exclude: /\b(baum|saft|tee|laden|geschäft|restaurant|koch)\b/i,
  },
  {
    wordTypes: ['noun'],
    categories: ['animal'],
    include: /\b(hund|welpe|katze|kätzchen|hase|kaninchen|vogel|hamster|maus|pferd|kuh)\b/i,
    exclude: /\b(futter|essen|fleisch|spielzeug|haar)\b/i,
  },
  {
    wordTypes: ['noun'],
    categories: ['book'],
    include: /\b(buch|bücher|roman|zeitung|zeitschrift|magazin|brief|e-mail|lehrbuch|wörterbuch)\b/i,
    exclude: /\b(laden|regal|handlung|bibliothek|marke)\b/i,
  },
  {
    wordTypes: ['noun'],
    categories: ['media'],
    include: /\b(film|kino|serie|drama|fernseher|musik|lied|song|jazz|klassik|podcast)\b/i,
    exclude: /\b(theater|saal|geschäft|lehrer)\b/i,
  },
  {
    wordTypes: ['noun'],
    categories: ['clothing'],
    include: /\b(kleidung|kleid|hose|hemd|bluse|t-shirt|jacke|mantel|schuh|schuhe|mütze|hut|socken|rock)\b/i,
    exclude: /\b(laden|geschäft|schrank)\b/i,
  },
  {
    wordTypes: ['noun'],
    categories: ['city'],
    include: /\b(seoul|busan|incheon|berlin|frankfurt|darmstadt|münchen|hamburg|köln|tokio|paris|london|new york)\b/i,
  },
  {
    wordTypes: ['noun'],
    categories: ['country'],
    include: /\b(korea|südkorea|deutschland|usa|japan|china|frankreich|italien|spanien|england|österreich|schweiz)\b/i,
    exclude: /\b(sprache|koreanisch|deutsch|japanisch|chinesisch|französisch)\b/i,
  },
  {
    wordTypes: ['noun'],
    categories: ['place_action', 'place_dest'],
    include: /\b(bibliothek|schule|universität|uni|café|coffeeshop|restaurant|mensa|supermarkt|hotel|firma|büro|fitnessstudio|park|zimmer)\b/i,
  },
  {
    wordTypes: ['noun'],
    categories: ['person_honorific'],
    include: /\b(großmutter|oma|großvater|opa|lehrer|lehrerin|professor|professorin|mutter|vater|eltern)\b/i,
    exclude: /\b(sprache|tag)\b/i,
  },
  {
    wordTypes: ['noun'],
    categories: ['person'],
    include: /\b(freund|freundin|student|studentin|arzt|ärztin|bruder|schwester|geschwister|kommilitone|kollege)\b/i,
    exclude: /\b(haus|zimmer|freundschaft)\b/i,
  },
  {
    wordTypes: ['noun'],
    categories: ['activity'],
    include: /\b(fußball|tennis|basketball|schwimmen|joggen|spaziergang|sport|shopping|einkaufen|taekwondo)\b/i,
    exclude: /\b(platz|halle|schuhe|ball)\b/i,
  },
  {
    wordTypes: ['adjective'],
    categories: ['adj_price'],
    include: /\b(billig|günstig|teuer)\b/i,
  },
  {
    wordTypes: ['adjective'],
    categories: ['adj_size'],
    include: /\b(groß|klein)\b/i,
  },
  {
    wordTypes: ['adjective'],
    categories: ['adj_weather'],
    include: /\b(kalt|heiß|warm|kühl)\b/i,
    exclude: /\b(scharf|geschmack)\b/i,
  },
  {
    wordTypes: ['adjective'],
    categories: ['adj_taste'],
    include: /\b(lecker|schmackhaft|scharf)\b/i,
  },
  {
    wordTypes: ['adjective'],
    categories: ['adj_feeling'],
    include: /\b(müde|beschäftigt|glücklich|gesund)\b/i,
  },
]

function normalizeLemma(korean: string): string {
  return korean
    .normalize('NFC')
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/[.,!?…·"“”„'~]/g, ' ')
    .trim()
    .split(/[/,;]/)[0]
    ?.trim() ?? ''
}

function cleanGermanLabel(german: string): string {
  return german.replace(/\([^)]*\)/g, '').split(/[,;/]/)[0]?.trim() || german.trim()
}

/**
 * Ordnet einem Wörterbuch-Eintrag konservativ semantische Kategorien zu.
 * Gibt ein leeres Array zurück, wenn keine sichere Zuordnung möglich ist.
 */
export function classifyUserWord(word: Pick<WordItem, 'korean' | 'german' | 'wordType' | 'tags'>): SemanticCategory[] {
  const lemma = normalizeLemma(word.korean)
  if (!lemma || !/[가-힣]/.test(lemma)) return []

  const coreHit = CORE_BY_KO.get(lemma)
  if (coreHit) {
    // Typ-Schutz: Verben/Adjektive im Core nur übernehmen, wenn Wortart plausibel passt
    const isAdjCore = coreHit.categories.every((c) => c.startsWith('adj_'))
    if (isAdjCore && word.wordType === 'noun') return []
    if (!isAdjCore && (word.wordType === 'verb' || word.wordType === 'adjective')) return []
    return [...coreHit.categories]
  }

  const extraHit = EXTRA_KNOWN_LEMMAS[lemma]
  if (extraHit) {
    if (word.wordType === 'verb' || word.wordType === 'adjective') return []
    return [...extraHit]
  }

  // Konservative Tag-Zuordnung (nur explizite Einzel-Kategorie-Tags)
  const tagCats = new Set<SemanticCategory>()
  for (const rawTag of word.tags ?? []) {
    const t = rawTag.trim().toLowerCase()
    const normalized = t.startsWith('#') ? t : `#${t}`
    const hit = TAG_CATEGORY_MAP[normalized]
    if (hit) hit.forEach((c) => tagCats.add(c))
  }
  if (tagCats.size > 0) {
    // Keine Adjektiv- oder Verb-Fehlzuordnung über Nomen-Tags
    if (word.wordType === 'verb' || word.wordType === 'adjective') return []
    return [...tagCats]
  }

  // Konservative Zuordnung über deutsche Bedeutung
  const de = word.german.trim()
  if (!de) return []
  for (const rule of GERMAN_RULES) {
    if (!rule.wordTypes.includes(word.wordType)) continue
    if (word.wordType === 'adjective' && !lemma.endsWith('다')) continue
    if (rule.exclude && rule.exclude.test(de)) continue
    if (rule.include.test(de)) return [...rule.categories]
  }

  return []
}

function inferUserTraits(word: Pick<WordItem, 'korean' | 'german'>, cats: readonly SemanticCategory[]): string[] {
  const de = word.german.toLowerCase()
  const traits: string[] = []
  if (cats.includes('book')) {
    traits.push('read')
    if (/\b(brief|e-mail|notiz|tagebuch|nachricht)\b/i.test(de)) traits.push('write')
  }
  if (cats.includes('media')) {
    if (/\b(film|kino|serie|drama|fernseh)\b/i.test(de)) traits.push('watch')
    if (/\b(musik|lied|song|jazz|klassik|podcast|k-?pop|ballade)\b/i.test(de)) traits.push('listen')
    if (/\b(jazz|klassik|k-?pop|pop|rock|hip-?hop|ballade)\b/i.test(de)) traits.push('music_genre')
  }
  if (cats.includes('person')) {
    if (/\b(freund|freundin|bruder|schwester|geschwister)\b/i.test(de)) traits.push('close')
  }
  if (cats.includes('adj_price')) traits.push(/\b(billig|günstig)\b/i.test(de) ? 'cheap' : 'expensive')
  if (cats.includes('adj_size')) traits.push(/\bgroß\b/i.test(de) ? 'big' : 'small')
  if (cats.includes('adj_weather')) {
    if (/\bkalt\b/i.test(de)) traits.push('cold')
    else if (/\bheiß\b/i.test(de)) traits.push('hot')
    else if (/\bwarm\b/i.test(de)) traits.push('warm')
    else if (/\bkühl\b/i.test(de)) traits.push('cool')
  }
  if (cats.includes('adj_taste')) {
    if (/\bscharf\b/i.test(de)) traits.push('spicy')
    else traits.push(/\bnicht\b/i.test(de) ? 'bad' : 'good')
  }
  return traits
}

/**
 * Erstellt das kombinierte Lexikon aus A1-Kernwortschatz und sicher klassifizierten
 * Nutzer-Wörtern aus aktiven (nicht pausierten) Ordnern.
 */
export function buildLexicon(words: readonly WordItem[] = [], folders: readonly Folder[] = []): Lexicon {
  // Gesehen-Regel: nur Nutzer-Wörter, die schon einmal gelernt/abgefragt wurden
  const active = seenOnly(activeOnly([...words], [...folders]))
  const entriesByKo = new Map<string, LexEntry>()

  for (const e of CORE_LEXICON) {
    entriesByKo.set(e.ko, e)
  }

  for (const w of active) {
    const cats = classifyUserWord(w)
    if (!cats.length) continue
    const ko = normalizeLemma(w.korean)
    if (!ko) continue

    const existing = entriesByKo.get(ko)
    if (existing) {
      entriesByKo.set(ko, {
        ...existing,
        source: 'user',
        wordId: w.id,
      })
    } else {
      const label = cleanGermanLabel(w.german)
      const traits = inferUserTraits(w, cats)
      entriesByKo.set(ko, {
        ko,
        de: label,
        deNom: label,
        deAcc: label,
        deDat: label,
        deGen: label,
        ...(traits.length ? { traits } : {}),
        categories: cats,
        source: 'user',
        wordId: w.id,
      })
    }
  }

  const entries = [...entriesByKo.values()]
  const byCategory = {} as Record<SemanticCategory, LexEntry[]>
  for (const cat of ALL_CATEGORIES) byCategory[cat] = []
  for (const e of entries) {
    for (const c of e.categories) {
      byCategory[c].push(e)
    }
  }

  return {
    entries,
    byCategory,
    byKo: entriesByKo,
  }
}
