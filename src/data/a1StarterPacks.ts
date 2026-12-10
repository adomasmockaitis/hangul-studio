import type { Folder, WordItem, WordType } from '../types'

export type StarterPackId = 'a1-part1' | 'a1-part2'

export type StarterWordType =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'expression'
  | 'question'
  | 'connector'

export interface StarterWordEntry {
  korean: string
  german: string
  wordType: StarterWordType
  category: string
  pronunciation?: string
  week: number
}

export interface StarterPack {
  id: StarterPackId
  folderName: string
  title: string
  subtitle: string
  weeks: string
  words: StarterWordEntry[]
}

export const STARTER_FOLDER_NAMES: Record<StarterPackId, string> = {
  'a1-part1': 'A1 · Teil 1 (Woche 1–7)',
  'a1-part2': 'A1 · Teil 2 (Woche 8–14)',
}

const PACK_TAG_BY_ID: Record<StarterPackId, string> = {
  'a1-part1': 'A1-Teil-1',
  'a1-part2': 'A1-Teil-2',
}

/** Normalisiert koreanische Ausdrücke für den Dubletten-Abgleich (NFC, ohne Leer- und Satzzeichen). */
export function normalizeKoreanForStarter(text: string): string {
  return text.normalize('NFC').replace(/[\s.,!?~\-_'"`´‘’“”()[\]{}·…]/g, '')
}

/** Bildet die feingranulare Starter-Wortart auf das in WordItem verwendete WordType-Feld ab. */
export function mapStarterWordType(wordType: StarterWordType): WordType {
  if (wordType === 'noun' || wordType === 'verb' || wordType === 'adjective') {
    return wordType
  }
  return 'other'
}

const A1_PART_1_WORDS: StarterWordEntry[] = [
  // Familie & Personen (16)
  { korean: '할머니', german: 'Großmutter', wordType: 'noun', category: 'Familie & Personen', week: 2 },
  { korean: '할아버지', german: 'Großvater', wordType: 'noun', category: 'Familie & Personen', pronunciation: '하라버지', week: 2 },
  { korean: '어머니', german: 'Mutter', wordType: 'noun', category: 'Familie & Personen', week: 2 },
  { korean: '아버지', german: 'Vater', wordType: 'noun', category: 'Familie & Personen', week: 2 },
  { korean: '오빠', german: 'älterer Bruder (einer Frau)', wordType: 'noun', category: 'Familie & Personen', week: 2 },
  { korean: '형', german: 'älterer Bruder (eines Mannes)', wordType: 'noun', category: 'Familie & Personen', week: 2 },
  { korean: '언니', german: 'ältere Schwester (einer Frau)', wordType: 'noun', category: 'Familie & Personen', week: 2 },
  { korean: '누나', german: 'ältere Schwester (eines Mannes)', wordType: 'noun', category: 'Familie & Personen', week: 2 },
  { korean: '남동생', german: 'jüngerer Bruder', wordType: 'noun', category: 'Familie & Personen', week: 2 },
  { korean: '여동생', german: 'jüngere Schwester', wordType: 'noun', category: 'Familie & Personen', week: 2 },
  { korean: '친구', german: 'Freund / Freundin', wordType: 'noun', category: 'Familie & Personen', week: 2 },
  { korean: '사람', german: 'Mensch / Person', wordType: 'noun', category: 'Familie & Personen', week: 1 },
  { korean: '대학생', german: 'Student / Studentin', wordType: 'noun', category: 'Familie & Personen', pronunciation: '대학쌩', week: 2 },
  { korean: '선생님', german: 'Lehrer / Lehrerin', wordType: 'noun', category: 'Familie & Personen', week: 2 },
  { korean: '회사원', german: 'Büroangestellte(r)', wordType: 'noun', category: 'Familie & Personen', week: 2 },
  { korean: '의사', german: 'Arzt / Ärztin', wordType: 'noun', category: 'Familie & Personen', week: 2 },

  // Orte & Länder (26)
  { korean: '집', german: 'Haus / Zuhause', wordType: 'noun', category: 'Orte & Länder', week: 2 },
  { korean: '학교', german: 'Schule', wordType: 'noun', category: 'Orte & Länder', pronunciation: '학꾜', week: 2 },
  { korean: '대학교', german: 'Universität', wordType: 'noun', category: 'Orte & Länder', pronunciation: '대학꾜', week: 2 },
  { korean: '도서관', german: 'Bibliothek', wordType: 'noun', category: 'Orte & Länder', week: 3 },
  { korean: '병원', german: 'Krankenhaus / Arztpraxis', wordType: 'noun', category: 'Orte & Länder', week: 4 },
  { korean: '회사', german: 'Firma / Unternehmen', wordType: 'noun', category: 'Orte & Länder', week: 3 },
  { korean: '식당', german: 'Restaurant / Mensa', wordType: 'noun', category: 'Orte & Länder', pronunciation: '식땅', week: 3 },
  { korean: '카페', german: 'Café', wordType: 'noun', category: 'Orte & Länder', week: 3 },
  { korean: '커피숍', german: 'Coffeeshop', wordType: 'noun', category: 'Orte & Länder', week: 3 },
  { korean: '마트', german: 'Supermarkt', wordType: 'noun', category: 'Orte & Länder', week: 4 },
  { korean: '호텔', german: 'Hotel', wordType: 'noun', category: 'Orte & Länder', week: 4 },
  { korean: '미장원', german: 'Friseursalon', wordType: 'noun', category: 'Orte & Länder', week: 5 },
  { korean: '헬스장', german: 'Fitnessstudio', wordType: 'noun', category: 'Orte & Länder', pronunciation: '헬쓰장', week: 5 },
  { korean: '노래방', german: 'Karaoke-Raum (Noraebang)', wordType: 'noun', category: 'Orte & Länder', week: 5 },
  { korean: '나라', german: 'Land', wordType: 'noun', category: 'Orte & Länder', week: 1 },
  { korean: '수도', german: 'Hauptstadt', wordType: 'noun', category: 'Orte & Länder', week: 2 },
  { korean: '한국', german: 'Südkorea', wordType: 'noun', category: 'Orte & Länder', week: 1 },
  { korean: '독일', german: 'Deutschland', wordType: 'noun', category: 'Orte & Länder', pronunciation: '도길', week: 1 },
  { korean: '미국', german: 'USA', wordType: 'noun', category: 'Orte & Länder', week: 2 },
  { korean: '일본', german: 'Japan', wordType: 'noun', category: 'Orte & Länder', week: 2 },
  { korean: '중국', german: 'China', wordType: 'noun', category: 'Orte & Länder', week: 2 },
  { korean: '프랑스', german: 'Frankreich', wordType: 'noun', category: 'Orte & Länder', week: 2 },
  { korean: '서울', german: 'Seoul', wordType: 'noun', category: 'Orte & Länder', week: 2 },
  { korean: '베를린', german: 'Berlin', wordType: 'noun', category: 'Orte & Länder', week: 2 },
  { korean: '프랑크푸르트', german: 'Frankfurt', wordType: 'noun', category: 'Orte & Länder', week: 2 },
  { korean: '다름슈타트', german: 'Darmstadt', wordType: 'noun', category: 'Orte & Länder', week: 2 },

  // Essen & Trinken (24)
  { korean: '밥', german: 'gekochter Reis / Mahlzeit', wordType: 'noun', category: 'Essen & Trinken', week: 3 },
  { korean: '빵', german: 'Brot / Gebäck', wordType: 'noun', category: 'Essen & Trinken', week: 3 },
  { korean: '케이크', german: 'Kuchen', wordType: 'noun', category: 'Essen & Trinken', week: 4 },
  { korean: '김치', german: 'Kimchi', wordType: 'noun', category: 'Essen & Trinken', week: 3 },
  { korean: '라면', german: 'Instant-Nudelsuppe (Ramyeon)', wordType: 'noun', category: 'Essen & Trinken', week: 3 },
  { korean: '고기', german: 'Fleisch', wordType: 'noun', category: 'Essen & Trinken', week: 4 },
  { korean: '피자', german: 'Pizza', wordType: 'noun', category: 'Essen & Trinken', week: 3 },
  { korean: '스파게티', german: 'Spaghetti', wordType: 'noun', category: 'Essen & Trinken', week: 4 },
  { korean: '불고기', german: 'Bulgogi (mariniertes Rindfleisch)', wordType: 'noun', category: 'Essen & Trinken', week: 4 },
  { korean: '비빔밥', german: 'Bibimbap (Reisgericht)', wordType: 'noun', category: 'Essen & Trinken', pronunciation: '비빔빱', week: 4 },
  { korean: '과일', german: 'Obst', wordType: 'noun', category: 'Essen & Trinken', week: 4 },
  { korean: '사과', german: 'Apfel', wordType: 'noun', category: 'Essen & Trinken', week: 4 },
  { korean: '바나나', german: 'Banane', wordType: 'noun', category: 'Essen & Trinken', week: 4 },
  { korean: '수박', german: 'Wassermelone', wordType: 'noun', category: 'Essen & Trinken', week: 4 },
  { korean: '딸기', german: 'Erdbeere', wordType: 'noun', category: 'Essen & Trinken', week: 4 },
  { korean: '아이스크림', german: 'Speiseeis', wordType: 'noun', category: 'Essen & Trinken', week: 4 },
  { korean: '설탕', german: 'Zucker', wordType: 'noun', category: 'Essen & Trinken', week: 5 },
  { korean: '소금', german: 'Salz', wordType: 'noun', category: 'Essen & Trinken', week: 5 },
  { korean: '물', german: 'Wasser', wordType: 'noun', category: 'Essen & Trinken', week: 3 },
  { korean: '우유', german: 'Milch', wordType: 'noun', category: 'Essen & Trinken', week: 3 },
  { korean: '커피', german: 'Kaffee', wordType: 'noun', category: 'Essen & Trinken', week: 3 },
  { korean: '차', german: 'Tee', wordType: 'noun', category: 'Essen & Trinken', week: 3 },
  { korean: '주스', german: 'Saft', wordType: 'noun', category: 'Essen & Trinken', week: 3 },
  { korean: '콜라', german: 'Cola', wordType: 'noun', category: 'Essen & Trinken', week: 3 },

  // Zeit & Wetter (14)
  { korean: '시간', german: 'Zeit / Stunde', wordType: 'noun', category: 'Zeit & Wetter', week: 5 },
  { korean: '지금', german: 'jetzt', wordType: 'adverb', category: 'Zeit & Wetter', week: 3 },
  { korean: '어제', german: 'gestern', wordType: 'noun', category: 'Zeit & Wetter', week: 4 },
  { korean: '오늘', german: 'heute', wordType: 'noun', category: 'Zeit & Wetter', week: 4 },
  { korean: '내일', german: 'morgen', wordType: 'noun', category: 'Zeit & Wetter', week: 4 },
  { korean: '모레', german: 'übermorgen', wordType: 'noun', category: 'Zeit & Wetter', week: 5 },
  { korean: '아침', german: 'Morgen / Frühstück', wordType: 'noun', category: 'Zeit & Wetter', week: 4 },
  { korean: '점심', german: 'Mittag / Mittagessen', wordType: 'noun', category: 'Zeit & Wetter', week: 4 },
  { korean: '저녁', german: 'Abend / Abendessen', wordType: 'noun', category: 'Zeit & Wetter', week: 4 },
  { korean: '밤', german: 'Nacht', wordType: 'noun', category: 'Zeit & Wetter', week: 5 },
  { korean: '생일', german: 'Geburtstag', wordType: 'noun', category: 'Zeit & Wetter', week: 5 },
  { korean: '날씨', german: 'Wetter', wordType: 'noun', category: 'Zeit & Wetter', week: 5 },
  { korean: '비', german: 'Regen', wordType: 'noun', category: 'Zeit & Wetter', week: 5 },
  { korean: '눈', german: 'Schnee / Auge', wordType: 'noun', category: 'Zeit & Wetter', week: 5 },

  // Alltag, Körper & Hobbys (32)
  { korean: '이름', german: 'Name', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 2 },
  { korean: '직업', german: 'Beruf', wordType: 'noun', category: 'Alltag, Körper & Hobbys', pronunciation: '지겁', week: 2 },
  { korean: '책', german: 'Buch', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 3 },
  { korean: '신문', german: 'Zeitung', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 4 },
  { korean: '편지', german: 'Brief', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 5 },
  { korean: '이메일', german: 'E-Mail', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 5 },
  { korean: '숙제', german: 'Hausaufgabe', wordType: 'noun', category: 'Alltag, Körper & Hobbys', pronunciation: '숙쩨', week: 4 },
  { korean: '돈', german: 'Geld', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 4 },
  { korean: '핸드폰', german: 'Handy / Smartphone', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 4 },
  { korean: '컴퓨터', german: 'Computer', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 4 },
  { korean: '텔레비전', german: 'Fernseher', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 4 },
  { korean: '영화', german: 'Film', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 4 },
  { korean: '드라마', german: 'Serie / Drama', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 4 },
  { korean: '음악', german: 'Musik', wordType: 'noun', category: 'Alltag, Körper & Hobbys', pronunciation: '으막', week: 1 },
  { korean: '노래', german: 'Lied', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 4 },
  { korean: '춤', german: 'Tanz', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 5 },
  { korean: '태권도', german: 'Taekwondo', wordType: 'noun', category: 'Alltag, Körper & Hobbys', pronunciation: '태꿘도', week: 5 },
  { korean: '쇼핑', german: 'Einkaufen / Shopping', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 5 },
  { korean: '운동', german: 'Sport / Bewegung', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 5 },
  { korean: '개', german: 'Hund', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 3 },
  { korean: '강아지', german: 'Welpe / kleiner Hund', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 5 },
  { korean: '고양이', german: 'Katze', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 3 },
  { korean: '옷', german: 'Kleidung', wordType: 'noun', category: 'Alltag, Körper & Hobbys', pronunciation: '옫', week: 5 },
  { korean: '신발', german: 'Schuhe', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 6 },
  { korean: '구두', german: 'Lederschuhe / Halbschuhe', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 6 },
  { korean: '머리', german: 'Kopf / Haar', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 6 },
  { korean: '얼굴', german: 'Gesicht', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 6 },
  { korean: '마음', german: 'Herz / Gemüt', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 6 },
  { korean: '손', german: 'Hand', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 6 },
  { korean: '입', german: 'Mund', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 6 },
  { korean: '귀', german: 'Ohr', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 6 },
  { korean: '코', german: 'Nase', wordType: 'noun', category: 'Alltag, Körper & Hobbys', week: 6 },

  // Basis-Verben & Adjektive (51)
  { korean: '이다', german: 'sein (Kopula)', wordType: 'verb', category: 'Basis-Verben & Adjektive', week: 2 },
  { korean: '있다', german: 'existieren / da sein / haben', wordType: 'verb', category: 'Basis-Verben & Adjektive', pronunciation: '읻따', week: 3 },
  { korean: '없다', german: 'nicht da sein / nicht haben', wordType: 'verb', category: 'Basis-Verben & Adjektive', pronunciation: '업따', week: 3 },
  { korean: '가다', german: 'gehen / fahren', wordType: 'verb', category: 'Basis-Verben & Adjektive', week: 3 },
  { korean: '오다', german: 'kommen', wordType: 'verb', category: 'Basis-Verben & Adjektive', week: 3 },
  { korean: '살다', german: 'leben / wohnen', wordType: 'verb', category: 'Basis-Verben & Adjektive', week: 4 },
  { korean: '먹다', german: 'essen', wordType: 'verb', category: 'Basis-Verben & Adjektive', pronunciation: '먹따', week: 3 },
  { korean: '마시다', german: 'trinken', wordType: 'verb', category: 'Basis-Verben & Adjektive', week: 3 },
  { korean: '보다', german: 'sehen / schauen', wordType: 'verb', category: 'Basis-Verben & Adjektive', week: 4 },
  { korean: '듣다', german: 'hören / zuhören', wordType: 'verb', category: 'Basis-Verben & Adjektive', pronunciation: '듣따', week: 5 },
  { korean: '읽다', german: 'lesen', wordType: 'verb', category: 'Basis-Verben & Adjektive', pronunciation: '익따', week: 5 },
  { korean: '쓰다', german: 'schreiben / benutzen', wordType: 'verb', category: 'Basis-Verben & Adjektive', week: 5 },
  { korean: '사다', german: 'kaufen', wordType: 'verb', category: 'Basis-Verben & Adjektive', week: 4 },
  { korean: '만들다', german: 'herstellen / machen / kochen', wordType: 'verb', category: 'Basis-Verben & Adjektive', week: 6 },
  { korean: '하다', german: 'machen / tun', wordType: 'verb', category: 'Basis-Verben & Adjektive', week: 3 },
  { korean: '공부하다', german: 'lernen / studieren', wordType: 'verb', category: 'Basis-Verben & Adjektive', week: 3 },
  { korean: '배우다', german: 'lernen (etwas Neues)', wordType: 'verb', category: 'Basis-Verben & Adjektive', week: 4 },
  { korean: '일하다', german: 'arbeiten', wordType: 'verb', category: 'Basis-Verben & Adjektive', week: 4 },
  { korean: '요리하다', german: 'kochen', wordType: 'verb', category: 'Basis-Verben & Adjektive', week: 5 },
  { korean: '노래하다', german: 'singen', wordType: 'verb', category: 'Basis-Verben & Adjektive', week: 5 },
  { korean: '쇼핑하다', german: 'einkaufen / shoppen', wordType: 'verb', category: 'Basis-Verben & Adjektive', week: 5 },
  { korean: '사랑하다', german: 'lieben', wordType: 'verb', category: 'Basis-Verben & Adjektive', week: 5 },
  { korean: '좋아하다', german: 'mögen', wordType: 'verb', category: 'Basis-Verben & Adjektive', pronunciation: '조아하다', week: 4 },
  { korean: '싫어하다', german: 'nicht mögen / hassen', wordType: 'verb', category: 'Basis-Verben & Adjektive', pronunciation: '시러하다', week: 4 },
  { korean: '만나다', german: 'treffen', wordType: 'verb', category: 'Basis-Verben & Adjektive', week: 4 },
  { korean: '기다리다', german: 'warten', wordType: 'verb', category: 'Basis-Verben & Adjektive', week: 6 },
  { korean: '주다', german: 'geben', wordType: 'verb', category: 'Basis-Verben & Adjektive', week: 5 },
  { korean: '보내다', german: 'senden / schicken', wordType: 'verb', category: 'Basis-Verben & Adjektive', week: 6 },
  { korean: '자다', german: 'schlafen', wordType: 'verb', category: 'Basis-Verben & Adjektive', week: 5 },
  { korean: '일어나다', german: 'aufstehen / aufwachen', wordType: 'verb', category: 'Basis-Verben & Adjektive', pronunciation: '이러나다', week: 5 },
  { korean: '춤을 추다', german: 'tanzen', wordType: 'verb', category: 'Basis-Verben & Adjektive', pronunciation: '추믈 추다', week: 6 },
  { korean: '좋다', german: 'gut sein / gefallen', wordType: 'adjective', category: 'Basis-Verben & Adjektive', pronunciation: '조타', week: 4 },
  { korean: '싫다', german: 'unangenehm sein / nicht wollen', wordType: 'adjective', category: 'Basis-Verben & Adjektive', pronunciation: '실타', week: 5 },
  { korean: '맛있다', german: 'lecker sein', wordType: 'adjective', category: 'Basis-Verben & Adjektive', pronunciation: '마싣따', week: 4 },
  { korean: '맛없다', german: 'nicht schmecken', wordType: 'adjective', category: 'Basis-Verben & Adjektive', pronunciation: '마덥따', week: 5 },
  { korean: '재미있다', german: 'interessant / lustig sein', wordType: 'adjective', category: 'Basis-Verben & Adjektive', pronunciation: '재미읻따', week: 5 },
  { korean: '예쁘다', german: 'hübsch / schön sein', wordType: 'adjective', category: 'Basis-Verben & Adjektive', week: 5 },
  { korean: '멋있다', german: 'cool / schick sein', wordType: 'adjective', category: 'Basis-Verben & Adjektive', pronunciation: '머싣따', week: 6 },
  { korean: '귀엽다', german: 'niedlich / süß sein', wordType: 'adjective', category: 'Basis-Verben & Adjektive', pronunciation: '귀엽따', week: 6 },
  { korean: '크다', german: 'groß sein', wordType: 'adjective', category: 'Basis-Verben & Adjektive', week: 5 },
  { korean: '작다', german: 'klein sein', wordType: 'adjective', category: 'Basis-Verben & Adjektive', pronunciation: '작따', week: 5 },
  { korean: '싸다', german: 'günstig / billig sein', wordType: 'adjective', category: 'Basis-Verben & Adjektive', week: 6 },
  { korean: '비싸다', german: 'teuer sein', wordType: 'adjective', category: 'Basis-Verben & Adjektive', week: 6 },
  { korean: '아프다', german: 'krank sein / wehtun', wordType: 'adjective', category: 'Basis-Verben & Adjektive', week: 6 },
  { korean: '춥다', german: 'kalt sein (Wetter)', wordType: 'adjective', category: 'Basis-Verben & Adjektive', pronunciation: '춥따', week: 6 },
  { korean: '덥다', german: 'heiß sein (Wetter)', wordType: 'adjective', category: 'Basis-Verben & Adjektive', pronunciation: '덥따', week: 6 },
  { korean: '따뜻하다', german: 'warm sein', wordType: 'adjective', category: 'Basis-Verben & Adjektive', pronunciation: '따뜨타다', week: 7 },
  { korean: '맵다', german: 'scharf sein (Geschmack)', wordType: 'adjective', category: 'Basis-Verben & Adjektive', pronunciation: '맵따', week: 6 },
  { korean: '바쁘다', german: 'beschäftigt sein', wordType: 'adjective', category: 'Basis-Verben & Adjektive', week: 6 },
  { korean: '피곤하다', german: 'müde sein', wordType: 'adjective', category: 'Basis-Verben & Adjektive', week: 7 },
  { korean: '괜찮다', german: 'in Ordnung sein / okay sein', wordType: 'adjective', category: 'Basis-Verben & Adjektive', pronunciation: '괜찬타', week: 7 },
]

const A1_PART_2_WORDS: StarterWordEntry[] = [
  // Nomen & Transport (27)
  { korean: '버스', german: 'Bus', wordType: 'noun', category: 'Nomen & Transport', week: 8 },
  { korean: '기차', german: 'Zug', wordType: 'noun', category: 'Nomen & Transport', week: 8 },
  { korean: '지하철', german: 'U-Bahn', wordType: 'noun', category: 'Nomen & Transport', week: 8 },
  { korean: '택시', german: 'Taxi', wordType: 'noun', category: 'Nomen & Transport', week: 8 },
  { korean: '자전거', german: 'Fahrrad', wordType: 'noun', category: 'Nomen & Transport', week: 8 },
  { korean: '역', german: 'Bahnhof / Station', wordType: 'noun', category: 'Nomen & Transport', week: 8 },
  { korean: '방', german: 'Zimmer', wordType: 'noun', category: 'Nomen & Transport', week: 9 },
  { korean: '부엌', german: 'Küche', wordType: 'noun', category: 'Nomen & Transport', pronunciation: '부억', week: 9 },
  { korean: '주말', german: 'Wochenende', wordType: 'noun', category: 'Nomen & Transport', week: 8 },
  { korean: '약속', german: 'Verabredung / Versprechen', wordType: 'noun', category: 'Nomen & Transport', pronunciation: '약쏙', week: 9 },
  { korean: '시험', german: 'Prüfung / Klausur', wordType: 'noun', category: 'Nomen & Transport', week: 9 },
  { korean: '축구', german: 'Fußball', wordType: 'noun', category: 'Nomen & Transport', pronunciation: '축꾸', week: 9 },
  { korean: '조깅', german: 'Joggen', wordType: 'noun', category: 'Nomen & Transport', week: 9 },
  { korean: '산책', german: 'Spaziergang', wordType: 'noun', category: 'Nomen & Transport', week: 9 },
  { korean: '피아노', german: 'Klavier', wordType: 'noun', category: 'Nomen & Transport', week: 10 },
  { korean: '테니스', german: 'Tennis', wordType: 'noun', category: 'Nomen & Transport', week: 10 },
  { korean: '수영', german: 'Schwimmen', wordType: 'noun', category: 'Nomen & Transport', week: 10 },
  { korean: '재즈', german: 'Jazz', wordType: 'noun', category: 'Nomen & Transport', week: 10 },
  { korean: '클래식', german: 'Klassik / klassische Musik', wordType: 'noun', category: 'Nomen & Transport', week: 10 },
  { korean: '여름', german: 'Sommer', wordType: 'noun', category: 'Nomen & Transport', week: 11 },
  { korean: '겨울', german: 'Winter', wordType: 'noun', category: 'Nomen & Transport', week: 11 },
  { korean: '생선', german: 'Fisch (als Essen)', wordType: 'noun', category: 'Nomen & Transport', week: 10 },
  { korean: '야채', german: 'Gemüse', wordType: 'noun', category: 'Nomen & Transport', week: 10 },
  { korean: '맥주', german: 'Bier', wordType: 'noun', category: 'Nomen & Transport', pronunciation: '맥쭈', week: 10 },
  { korean: '얼음', german: 'Eis (gefroren)', wordType: 'noun', category: 'Nomen & Transport', pronunciation: '어름', week: 11 },
  { korean: '장미꽃', german: 'Rose', wordType: 'noun', category: 'Nomen & Transport', pronunciation: '장미꼳', week: 11 },
  { korean: '선물', german: 'Geschenk', wordType: 'noun', category: 'Nomen & Transport', week: 10 },

  // Verben, Adjektive & Honorativ (28)
  { korean: '타다', german: 'fahren / einsteigen (Verkehrsmittel)', wordType: 'verb', category: 'Verben, Adjektive & Honorativ', week: 8 },
  { korean: '걷다', german: 'zu Fuß gehen', wordType: 'verb', category: 'Verben, Adjektive & Honorativ', pronunciation: '걷따', week: 8 },
  { korean: '묻다', german: 'fragen', wordType: 'verb', category: 'Verben, Adjektive & Honorativ', pronunciation: '묻따', week: 9 },
  { korean: '받다', german: 'bekommen / erhalten', wordType: 'verb', category: 'Verben, Adjektive & Honorativ', pronunciation: '받따', week: 10 },
  { korean: '치다', german: 'spielen (Instrument / Tennis)', wordType: 'verb', category: 'Verben, Adjektive & Honorativ', week: 10 },
  { korean: '쉬다', german: 'sich ausruhen', wordType: 'verb', category: 'Verben, Adjektive & Honorativ', week: 9 },
  { korean: '놀다', german: 'spielen / sich amüsieren', wordType: 'verb', category: 'Verben, Adjektive & Honorativ', week: 9 },
  { korean: '넣다', german: 'hineinlegen / hineintun', wordType: 'verb', category: 'Verben, Adjektive & Honorativ', pronunciation: '너타', week: 11 },
  { korean: '깨다', german: 'zerbrechen / aufwachen', wordType: 'verb', category: 'Verben, Adjektive & Honorativ', week: 11 },
  { korean: '산책하다', german: 'spazieren gehen', wordType: 'verb', category: 'Verben, Adjektive & Honorativ', week: 9 },
  { korean: '조깅하다', german: 'joggen', wordType: 'verb', category: 'Verben, Adjektive & Honorativ', week: 9 },
  { korean: '운동하다', german: 'Sport treiben', wordType: 'verb', category: 'Verben, Adjektive & Honorativ', week: 9 },
  { korean: '전화하다', german: 'anrufen / telefonieren', wordType: 'verb', category: 'Verben, Adjektive & Honorativ', week: 9 },
  { korean: '연습하다', german: 'üben / trainieren', wordType: 'verb', category: 'Verben, Adjektive & Honorativ', pronunciation: '연스파다', week: 10 },
  { korean: '깨끗하다', german: 'sauber sein', wordType: 'adjective', category: 'Verben, Adjektive & Honorativ', pronunciation: '깨끄타다', week: 10 },
  { korean: '시원하다', german: 'kühl / erfrischend sein', wordType: 'adjective', category: 'Verben, Adjektive & Honorativ', week: 11 },
  { korean: '행복하다', german: 'glücklich sein', wordType: 'adjective', category: 'Verben, Adjektive & Honorativ', pronunciation: '행보카다', week: 11 },
  { korean: '건강하다', german: 'gesund sein', wordType: 'adjective', category: 'Verben, Adjektive & Honorativ', week: 11 },
  { korean: '빠르다', german: 'schnell sein', wordType: 'adjective', category: 'Verben, Adjektive & Honorativ', week: 12 },
  { korean: '쉽다', german: 'leicht / einfach sein', wordType: 'adjective', category: 'Verben, Adjektive & Honorativ', pronunciation: '쉽따', week: 12 },
  { korean: '어렵다', german: 'schwierig sein', wordType: 'adjective', category: 'Verben, Adjektive & Honorativ', pronunciation: '어렵따', week: 12 },
  { korean: '고맙다', german: 'dankbar sein', wordType: 'adjective', category: 'Verben, Adjektive & Honorativ', pronunciation: '고맙따', week: 10 },
  { korean: '반갑다', german: 'erfreut sein (Kennenlernen)', wordType: 'adjective', category: 'Verben, Adjektive & Honorativ', pronunciation: '반갑따', week: 10 },
  { korean: '미안하다', german: 'leidtun / sich entschuldigen', wordType: 'adjective', category: 'Verben, Adjektive & Honorativ', week: 10 },
  { korean: '죄송하다', german: 'aufrichtig leidtun (höflich)', wordType: 'adjective', category: 'Verben, Adjektive & Honorativ', week: 11 },
  { korean: '드시다', german: 'essen / trinken (Honorativ)', wordType: 'verb', category: 'Verben, Adjektive & Honorativ', week: 11 },
  { korean: '주무시다', german: 'schlafen (Honorativ)', wordType: 'verb', category: 'Verben, Adjektive & Honorativ', week: 11 },
  { korean: '계시다', german: 'da sein / sich aufhalten (Honorativ)', wordType: 'verb', category: 'Verben, Adjektive & Honorativ', week: 11 },

  // Konnektoren, Fragewörter & Adverbien (30)
  { korean: '그리고', german: 'und / außerdem', wordType: 'connector', category: 'Konnektoren, Fragewörter & Adverbien', week: 8 },
  { korean: '그렇지만', german: 'aber / jedoch', wordType: 'connector', category: 'Konnektoren, Fragewörter & Adverbien', pronunciation: '그러치만', week: 8 },
  { korean: '그러나', german: 'jedoch (schriftsprachlich)', wordType: 'connector', category: 'Konnektoren, Fragewörter & Adverbien', week: 12 },
  { korean: '그래서', german: 'deshalb / also', wordType: 'connector', category: 'Konnektoren, Fragewörter & Adverbien', week: 8 },
  { korean: '정말', german: 'wirklich', wordType: 'adverb', category: 'Konnektoren, Fragewörter & Adverbien', week: 8 },
  { korean: '아주', german: 'sehr', wordType: 'adverb', category: 'Konnektoren, Fragewörter & Adverbien', week: 8 },
  { korean: '너무', german: 'zu sehr / sehr', wordType: 'adverb', category: 'Konnektoren, Fragewörter & Adverbien', week: 8 },
  { korean: '많이', german: 'viel / oft', wordType: 'adverb', category: 'Konnektoren, Fragewörter & Adverbien', pronunciation: '마니', week: 8 },
  { korean: '잘', german: 'gut', wordType: 'adverb', category: 'Konnektoren, Fragewörter & Adverbien', week: 8 },
  { korean: '보통', german: 'gewöhnlich / meistens', wordType: 'adverb', category: 'Konnektoren, Fragewörter & Adverbien', week: 9 },
  { korean: '일찍', german: 'früh', wordType: 'adverb', category: 'Konnektoren, Fragewörter & Adverbien', week: 9 },
  { korean: '늦게', german: 'spät', wordType: 'adverb', category: 'Konnektoren, Fragewörter & Adverbien', pronunciation: '늗께', week: 9 },
  { korean: '빨리', german: 'schnell', wordType: 'adverb', category: 'Konnektoren, Fragewörter & Adverbien', week: 9 },
  { korean: '열심히', german: 'fleißig / eifrig', wordType: 'adverb', category: 'Konnektoren, Fragewörter & Adverbien', pronunciation: '열씨미', week: 10 },
  { korean: '함께', german: 'zusammen / miteinander', wordType: 'adverb', category: 'Konnektoren, Fragewörter & Adverbien', week: 10 },
  { korean: '같이', german: 'zusammen / gemeinsam', wordType: 'adverb', category: 'Konnektoren, Fragewörter & Adverbien', pronunciation: '가치', week: 10 },
  { korean: '더', german: 'mehr', wordType: 'adverb', category: 'Konnektoren, Fragewörter & Adverbien', week: 12 },
  { korean: '훨씬 더', german: 'noch viel mehr', wordType: 'adverb', category: 'Konnektoren, Fragewörter & Adverbien', week: 12 },
  { korean: '제일', german: 'am meisten / am besten', wordType: 'adverb', category: 'Konnektoren, Fragewörter & Adverbien', week: 13 },
  { korean: '가장', german: 'am meisten (gehoben)', wordType: 'adverb', category: 'Konnektoren, Fragewörter & Adverbien', week: 13 },
  { korean: '누구', german: 'wer', wordType: 'question', category: 'Konnektoren, Fragewörter & Adverbien', week: 8 },
  { korean: '무엇', german: 'was', wordType: 'question', category: 'Konnektoren, Fragewörter & Adverbien', pronunciation: '무얻', week: 8 },
  { korean: '뭐', german: 'was (umgangssprachlich)', wordType: 'question', category: 'Konnektoren, Fragewörter & Adverbien', week: 8 },
  { korean: '어디', german: 'wo / wohin', wordType: 'question', category: 'Konnektoren, Fragewörter & Adverbien', week: 8 },
  { korean: '언제', german: 'wann', wordType: 'question', category: 'Konnektoren, Fragewörter & Adverbien', week: 9 },
  { korean: '어느', german: 'welche(r/s)', wordType: 'question', category: 'Konnektoren, Fragewörter & Adverbien', week: 9 },
  { korean: '왜', german: 'warum', wordType: 'question', category: 'Konnektoren, Fragewörter & Adverbien', week: 10 },
  { korean: '얼마', german: 'wie viel', wordType: 'question', category: 'Konnektoren, Fragewörter & Adverbien', week: 10 },
  { korean: '무슨', german: 'was für ein / welche(r/s)', wordType: 'question', category: 'Konnektoren, Fragewörter & Adverbien', week: 11 },
  { korean: '몇', german: 'wie viele', wordType: 'question', category: 'Konnektoren, Fragewörter & Adverbien', pronunciation: '멷', week: 11 },
]

export const A1_PART_1: StarterPack = {
  id: 'a1-part1',
  folderName: STARTER_FOLDER_NAMES['a1-part1'],
  title: 'A1 · Teil 1',
  subtitle: 'Basiswortschatz: Familie, Orte, Essen, Alltag & Grundverben',
  weeks: 'Woche 1–7',
  words: A1_PART_1_WORDS,
}

export const A1_PART_2: StarterPack = {
  id: 'a1-part2',
  folderName: STARTER_FOLDER_NAMES['a1-part2'],
  title: 'A1 · Teil 2',
  subtitle: 'Aufbauwortschatz: Transport, Honorativ, Konnektoren & Fragewörter',
  weeks: 'Woche 8–14',
  words: A1_PART_2_WORDS,
}

export const A1_STARTER_PACKS: readonly StarterPack[] = [A1_PART_1, A1_PART_2]

export function getStarterPack(packOrId: StarterPack | StarterPackId): StarterPack {
  if (typeof packOrId !== 'string') return packOrId
  return packOrId === 'a1-part1' ? A1_PART_1 : A1_PART_2
}

/** Wandelt einen Starter-Eintrag in ein vollständiges WordItem für das Wörterbuch um. */
export function starterEntryToWordItem(
  entry: StarterWordEntry,
  options: {
    folderId?: string
    id?: string
    now?: number
    packId?: StarterPackId
  } = {},
): WordItem {
  const now = options.now ?? Date.now()
  const mappedType = mapStarterWordType(entry.wordType)
  const tags = [entry.category, `Woche ${entry.week}`]
  if (options.packId) tags.unshift(PACK_TAG_BY_ID[options.packId])
  if (mappedType === 'other') {
    tags.push(entry.wordType)
  }

  return {
    id: options.id ?? crypto.randomUUID(),
    korean: entry.korean,
    german: entry.german,
    ...(entry.pronunciation ? { pronunciation: entry.pronunciation } : {}),
    wordType: mappedType,
    tags,
    createdAt: now,
    updatedAt: now,
    ...(options.folderId ? { folderId: options.folderId } : {}),
    stats: {
      correctCount: 0,
      wrongCount: 0,
      lastReviewed: null,
      streak: 0,
      easeFactor: 2.5,
    },
  }
}

export interface StarterImportOptions {
  existingFolders?: readonly Folder[]
  now?: number
  newId?: () => string
}

export interface StarterImportPlan {
  folder: Folder
  newFolders: Folder[]
  newWords: WordItem[]
  skipped: StarterWordEntry[]
}

/**
 * Plant den Import eines Starter-Pakets:
 * - Legt den Zielordner auf oberster Ebene an (oder nutzt einen gleichnamigen bestehenden Ordner).
 * - Überspringt bereits vorhandene Wörter (Vergleich über normalisiertes Koreanisch).
 */
export function planStarterImport(
  existingWords: readonly Pick<WordItem, 'korean'>[],
  packOrId: StarterPack | StarterPackId,
  options: StarterImportOptions = {},
): StarterImportPlan {
  const pack = getStarterPack(packOrId)
  const now = options.now ?? Date.now()
  const newId = options.newId ?? (() => crypto.randomUUID())

  const existingFolder = options.existingFolders?.find(
    (f) => f.parentId === null && f.name === pack.folderName,
  )
  const folder: Folder = existingFolder ?? {
    id: newId(),
    name: pack.folderName,
    parentId: null,
    createdAt: now,
    updatedAt: now,
  }

  const seen = new Set(existingWords.map((w) => normalizeKoreanForStarter(w.korean)))
  const newWords: WordItem[] = []
  const skipped: StarterWordEntry[] = []

  for (const entry of pack.words) {
    const norm = normalizeKoreanForStarter(entry.korean)
    if (seen.has(norm)) {
      skipped.push(entry)
      continue
    }
    seen.add(norm)
    newWords.push(
      starterEntryToWordItem(entry, {
        folderId: folder.id,
        id: newId(),
        now,
        packId: pack.id,
      }),
    )
  }

  return {
    folder,
    newFolders: existingFolder ? [] : [folder],
    newWords,
    skipped,
  }
}
