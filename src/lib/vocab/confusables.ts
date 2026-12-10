import type { WordItem } from '../../types'

export interface ConfusableEntry {
  korean: string
  german: string
  /** Kurzer Unterscheidungshinweis auf Deutsch */
  hint: string
  /** Lückensatz mit `___` */
  clozeKo: string
  /** Vollständiger Beispielsatz */
  exampleKo: string
  /** Deutsche Übersetzung des Beispielsatzes */
  exampleDe: string
  /** Erwartete Lücken-Antwort (oft gebeugt oder Grundform) */
  answerKo: string
}

export interface ConfusableGroup {
  id: string
  title: string
  /** Kurze Entscheidungsregel für die Kontrast-Karte */
  rule: string
  entries: ConfusableEntry[]
}

export interface ContrastCard {
  id: string
  groupId: string
  groupTitle: string
  rule: string
  entry: ConfusableEntry
  /** Alle Wörter der Gruppe als Antwort-Optionen */
  options: ConfusableEntry[]
  /** Passendes Wort aus dem persönlichen Wörterbuch, falls vorhanden */
  word?: WordItem
}

/**
 * Typische Verwechslungspaare aus SPEC-v3 (Abschnitt 4.2) plus zentrale A1-Kontraste.
 */
export const CONFUSABLE_GROUPS: ConfusableGroup[] = [
  {
    id: 'jota-joahada',
    title: '좋다 vs. 좋아하다',
    rule: '좋다 = Adjektiv („gut sein“ → Subjekt mit 이/가). 좋아하다 = Verb („mögen“ → Objekt mit 을/를).',
    entries: [
      {
        korean: '좋다',
        german: 'gut sein',
        hint: 'Zustand/Eigenschaft → Subjektpartikel 이/가 (날씨가 좋아요)',
        clozeKo: '오늘 날씨가 정말 ___.',
        exampleKo: '오늘 날씨가 정말 좋아요.',
        exampleDe: 'Heute ist das Wetter wirklich gut.',
        answerKo: '좋아요',
      },
      {
        korean: '좋아하다',
        german: 'mögen, gern haben',
        hint: 'Aktive Vorliebe → Objektpartikel 을/를 (커피를 좋아해요)',
        clozeKo: '저는 따뜻한 커피를 ___.',
        exampleKo: '저는 따뜻한 커피를 좋아해요.',
        exampleDe: 'Ich mag warmen Kaffee.',
        answerKo: '좋아해요',
      },
    ],
  },
  {
    id: 'siblings',
    title: '오빠 · 형 · 언니 · 누나',
    rule: 'Abhängig vom eigenen Geschlecht: Frauen sagen 오빠 (Bruder) / 언니 (Schwester), Männer sagen 형 (Bruder) / 누나 (Schwester).',
    entries: [
      {
        korean: '오빠',
        german: 'älterer Bruder (für eine Frau)',
        hint: 'Sprecherin weiblich → älterer Bruder',
        clozeKo: '민지(여): 우리 ___는 대학생이에요.',
        exampleKo: '우리 오빠는 대학생이에요.',
        exampleDe: 'Mein älterer Bruder ist Student (Sprecherin: weiblich).',
        answerKo: '오빠',
      },
      {
        korean: '형',
        german: 'älterer Bruder (für einen Mann)',
        hint: 'Sprecher männlich → älterer Bruder',
        clozeKo: '민수(남): 우리 ___은 회사원이에요.',
        exampleKo: '우리 형은 회사원이에요.',
        exampleDe: 'Mein älterer Bruder ist Büroangestellter (Sprecher: männlich).',
        answerKo: '형',
      },
      {
        korean: '언니',
        german: 'ältere Schwester (für eine Frau)',
        hint: 'Sprecherin weiblich → ältere Schwester',
        clozeKo: '지영(여): 우리 ___는 요리를 잘해요.',
        exampleKo: '우리 언니는 요리를 잘해요.',
        exampleDe: 'Meine ältere Schwester kocht gut (Sprecherin: weiblich).',
        answerKo: '언니',
      },
      {
        korean: '누나',
        german: 'ältere Schwester (für einen Mann)',
        hint: 'Sprecher männlich → ältere Schwester',
        clozeKo: '준호(남): 우리 ___는 서울에 살아요.',
        exampleKo: '우리 누나는 서울에 살아요.',
        exampleDe: 'Meine ältere Schwester wohnt in Seoul (Sprecher: männlich).',
        answerKo: '누나',
      },
    ],
  },
  {
    id: 'itta-eopda',
    title: '있다 vs. 없다',
    rule: '있다 = existieren / haben („da sein“). 없다 = nicht existieren / nicht haben.',
    entries: [
      {
        korean: '있다',
        german: 'da sein, haben',
        hint: 'Positiv: vorhanden oder besitzen (시간이 있어요)',
        clozeKo: '오늘 오후에 시간이 ___. 만나요!',
        exampleKo: '오늘 오후에 시간이 있어요.',
        exampleDe: 'Heute Nachmittag habe ich Zeit.',
        answerKo: '있어요',
      },
      {
        korean: '없다',
        german: 'nicht da sein, nicht haben',
        hint: 'Negativ: fehlt oder ist nicht da (돈이 없어요)',
        clozeKo: '지금 가방에 돈이 하나도 ___.',
        exampleKo: '지금 가방에 돈이 하나도 없어요.',
        exampleDe: 'Jetzt habe ich überhaupt kein Geld in der Tasche.',
        answerKo: '없어요',
      },
    ],
  },
  {
    id: 'ssada-bissada',
    title: '싸다 vs. 비싸다',
    rule: '싸다 = günstig/billig. 비싸다 = teuer (mit Vorsilbe 비-).',
    entries: [
      {
        korean: '싸다',
        german: 'billig, günstig',
        hint: 'Niedriger Preis (값이 싸요)',
        clozeKo: '이 식당은 음식이 맛있고 값이 ___.',
        exampleKo: '이 식당은 음식이 맛있고 값이 싸요.',
        exampleDe: 'In diesem Restaurant ist das Essen lecker und günstig.',
        answerKo: '싸요',
      },
      {
        korean: '비싸다',
        german: 'teuer',
        hint: 'Hoher Preis (너무 비싸요)',
        clozeKo: '이 가방은 예쁘지만 너무 ___.',
        exampleKo: '이 가방은 예쁘지만 너무 비싸요.',
        exampleDe: 'Diese Tasche ist schön, aber viel zu teuer.',
        answerKo: '비싸요',
      },
    ],
  },
  {
    id: 'keuda-jakda',
    title: '크다 vs. 작다',
    rule: '크다 = groß (ㅡ fällt bei -어요 weg → 커요). 작다 = klein (mit 받침 ㄱ → 작아요).',
    entries: [
      {
        korean: '크다',
        german: 'groß',
        hint: 'Unregelmäßig auf ㅡ: 크다 → 커요',
        clozeKo: '우리 학교 도서관은 아주 ___.',
        exampleKo: '우리 학교 도서관은 아주 커요.',
        exampleDe: 'Unsere Schulbibliothek ist sehr groß.',
        answerKo: '커요',
      },
      {
        korean: '작다',
        german: 'klein',
        hint: 'Regelmäßig mit hellem Vokal ㅏ: 작다 → 작아요',
        clozeKo: '제 방은 조금 ___ 하지만 깨끗해요.',
        exampleKo: '제 방은 조금 작지만 깨끗해요.',
        exampleDe: 'Mein Zimmer ist etwas klein, aber sauber.',
        answerKo: '작아요',
      },
    ],
  },
  {
    id: 'gongbuhada-baeuda',
    title: '공부하다 vs. 배우다',
    rule: '공부하다 = selbstständig lernen/studieren (für Fach oder Prüfung). 배우다 = etwas von jemandem erlernen (Fähigkeit, Sprache, Sport).',
    entries: [
      {
        korean: '공부하다',
        german: 'lernen, studieren',
        hint: 'Eigenes Lernen / Büffeln (시험을 공부해요)',
        clozeKo: '내일 시험이 있어서 집에서 열심히 ___.',
        exampleKo: '내일 시험이 있어서 집에서 열심히 공부해요.',
        exampleDe: 'Weil morgen eine Prüfung ist, lerne ich zu Hause fleißig.',
        answerKo: '공부해요',
      },
      {
        korean: '배우다',
        german: 'erlernen (von jemandem)',
        hint: 'Unterricht / neue Fähigkeit (선생님께 배워요)',
        clozeKo: '선생님께 한국어와 태권도를 ___.',
        exampleKo: '선생님께 한국어와 태권도를 배워요.',
        exampleDe: 'Ich lerne beim Lehrer Koreanisch und Taekwondo.',
        answerKo: '배워요',
      },
    ],
  },
  {
    id: 'gada-oda',
    title: '가다 vs. 오다',
    rule: '가다 = weg vom Sprecher gehen/fahren. 오다 = zum Sprecher hin kommen.',
    entries: [
      {
        korean: '가다',
        german: 'gehen, fahren (hin)',
        hint: 'Bewegung weg vom aktuellen Ort (학교에 가요)',
        clozeKo: '아침 8시에 집에서 학교에 ___.',
        exampleKo: '아침 8시에 집에서 학교에 가요.',
        exampleDe: 'Morgens um 8 Uhr gehe ich von zu Hause zur Schule.',
        answerKo: '가요',
      },
      {
        korean: '오다',
        german: 'kommen (her)',
        hint: 'Bewegung zum Sprecher oder Regen/Schnee (비가 와요)',
        clozeKo: '친구가 오늘 우리 집에 ___.',
        exampleKo: '친구가 오늘 우리 집에 와요.',
        exampleDe: 'Mein Freund kommt heute zu uns nach Hause.',
        answerKo: '와요',
      },
    ],
  },
  {
    id: 'masitta-maseopda',
    title: '맛있다 vs. 맛없다',
    rule: '맛 (Geschmack) + 있다 = lecker. 맛 + 없다 = schmeckt nicht.',
    entries: [
      {
        korean: '맛있다',
        german: 'lecker sein',
        hint: 'Positiver Geschmack (불고기가 맛있어요)',
        clozeKo: '이 집 비빔밥이 진짜 ___.',
        exampleKo: '이 집 비빔밥이 진짜 맛있어요.',
        exampleDe: 'Das Bibimbap in diesem Lokal ist wirklich lecker.',
        answerKo: '맛있어요',
      },
      {
        korean: '맛없다',
        german: 'nicht schmecken',
        hint: 'Negativer Geschmack (커피가 맛없어요)',
        clozeKo: '우유가 너무 오래돼서 ___.',
        exampleKo: '우유가 너무 오래돼서 맛없어요.',
        exampleDe: 'Die Milch ist zu alt und schmeckt nicht.',
        answerKo: '맛없어요',
      },
    ],
  },
  {
    id: 'chupda-deopda',
    title: '춥다 vs. 덥다',
    rule: 'Beide sind ㅂ-unregelmäßig (ㅂ → 우): 춥다 → 추워요 (kalt), 덥다 → 더워요 (heiß).',
    entries: [
      {
        korean: '춥다',
        german: 'kalt sein (Wetter/Empfinden)',
        hint: 'Winter / Kälte → 추워요',
        clozeKo: '겨울에는 눈이 오고 아주 ___.',
        exampleKo: '겨울에는 눈이 오고 아주 추워요.',
        exampleDe: 'Im Winter schneit es und es ist sehr kalt.',
        answerKo: '추워요',
      },
      {
        korean: '덥다',
        german: 'heiß sein (Wetter/Empfinden)',
        hint: 'Sommer / Hitze → 더워요',
        clozeKo: '여름에는 날씨가 정말 ___.',
        exampleKo: '여름에는 날씨가 정말 더워요.',
        exampleDe: 'Im Sommer ist das Wetter wirklich heiß.',
        answerKo: '더워요',
      },
    ],
  },
  {
    id: 'swipda-eoryeopda',
    title: '쉽다 vs. 어렵다',
    rule: 'Beide sind ㅂ-unregelmäßig: 쉽다 → 쉬워요 (leicht), 어렵다 → 어려워요 (schwierig).',
    entries: [
      {
        korean: '쉽다',
        german: 'einfach, leicht',
        hint: 'Ohne Mühe zu lösen → 쉬워요',
        clozeKo: '오늘 숙제는 생각보다 ___.',
        exampleKo: '오늘 숙제는 생각보다 쉬워요.',
        exampleDe: 'Die heutige Hausaufgabe ist leichter als gedacht.',
        answerKo: '쉬워요',
      },
      {
        korean: '어렵다',
        german: 'schwierig, schwer',
        hint: 'Anspruchsvoll → 어려워요',
        clozeKo: '이번 한국어 시험이 조금 ___.',
        exampleKo: '이번 한국어 시험이 조금 어려워요.',
        exampleDe: 'Diese Koreanisch-Prüfung ist ein bisschen schwierig.',
        answerKo: '어려워요',
      },
    ],
  },
]

function shuffleArray<T>(list: T[]): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Findet die Verwechslungsgruppe zu einem koreanischen Grundwort. */
export function findConfusableGroup(korean: string): ConfusableGroup | undefined {
  const clean = korean.trim()
  return CONFUSABLE_GROUPS.find((g) => g.entries.some((e) => e.korean === clean))
}

/**
 * Erstellt Kontrast-Karten aus den Verwechslungsgruppen und verknüpft sie optional
 * mit passenden Einträgen aus dem persönlichen Wörterbuch (`words`).
 */
export function buildContrastCards(
  groups: ConfusableGroup[] = CONFUSABLE_GROUPS,
  opts: { words?: WordItem[]; onlyKnown?: boolean; shuffle?: boolean } = {},
): ContrastCard[] {
  const byKorean = new Map((opts.words ?? []).map((w) => [w.korean.trim(), w]))
  const cards: ContrastCard[] = []

  for (const g of groups) {
    const hasAnyKnown = g.entries.some((e) => byKorean.has(e.korean))
    if (opts.onlyKnown && !hasAnyKnown) continue

    for (const entry of g.entries) {
      cards.push({
        id: `${g.id}:${entry.korean}`,
        groupId: g.id,
        groupTitle: g.title,
        rule: g.rule,
        entry,
        options: g.entries,
        word: byKorean.get(entry.korean),
      })
    }
  }

  return opts.shuffle ? shuffleArray(cards) : cards
}
