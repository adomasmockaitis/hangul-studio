/**
 * Sechs Verwechslungs-Duelle (Klausur-Fokus) mit je 10 festen Sätzen (insgesamt 60 Sätze).
 */
import { chapterOf } from './content'
import { parseSentence, type ParticleId } from './forms'
import type { PoolSentence } from './pool'

export type DuelId =
  | 'duel-e-eseo'
  | 'duel-e-ege'
  | 'duel-eun-iga'
  | 'duel-eul-iga'
  | 'duel-do-man-eun'
  | 'duel-traps'

export interface ParticleDuel {
  id: DuelId
  title: string
  subtitle: string
  badge: string
  color: string
  particles: ParticleId[]
  sentences: PoolSentence[]
}

interface RawDuelSpec {
  id: DuelId
  title: string
  subtitle: string
  badge: string
  color: string
  particles: ParticleId[]
  raw: string
}

const RAW_DUELS: RawDuelSpec[] = [
  {
    id: 'duel-e-eseo',
    title: '에 vs. 에서',
    subtitle: 'Ort/Ziel/Zeit vs. Handlung/Herkunft',
    badge: '에 · 에서',
    color: '#5e5ce6',
    particles: ['e', 'eseo'],
    raw: `
1. 저는 지금 학생 식당{에} 가요. | Ich gehe jetzt zur Mensa. | [에서, 에게, 을] | Zielrichtung einer Bewegung (\`가요\`) → \`에\`.
2. 우리는 지금 호텔{에} 있어요. | Wir sind jetzt im Hotel. | [에서, 이, 은] | Aufenthaltsort mit \`있다\` (Zustand, keine Handlung) → \`에\`.
3. 우리는 집{에서} 한국 드라마를 봐요. | Wir schauen zu Hause koreanische Dramen. | [에, 에게, 이] | Handlungsort (\`보다\`) → \`에서\`.
4. 어디{에서} 일해요? 프랑크푸르트{에서} 일해요. | Wo arbeiten Sie? Ich arbeite in Frankfurt. | [에, 에게, 은] ; [에, 에게, 이] | Handlungsort (\`일하다\`) → \`에서\`.
5. 어느 나라{에서} 왔어요? 저는 독일{에서} 왔어요. | Woher kommen Sie? Ich komme aus Deutschland. | [에, 의, 을] ; [에, 의, 이] | Ort des Ursprungs / Herkunft (\`오다\`) → \`에서\`.
6. 저는 오늘 집{에} 있어요. | Ich bin heute zu Hause. | [에서, 에게, 을] | Aufenthaltsort mit \`있다\` → \`에\`.
7. 미니 씨, 오늘 저녁{에} 뭐 해요? | Mini, was machst du heute Abend? | [에서, 은, 을] | Zeitangabe (\`저녁\`) → \`에\`.
8. 저녁{에} 다름슈타트{에서} 친구를 만나요. | Abends treffe ich in Darmstadt einen Freund. | [에서, 을, 이] ; [에, 에게, 의] | Zeitangabe → \`에\`; Handlungsort (\`만나다\`) → \`에서\`.
9. 인삼은 건강{에} 좋아요. | Ginseng ist gut für die Gesundheit. | [에서, 을, 이] | „gut/schlecht für etwas“ (\`건강에 좋다\`) → \`에\`.
10. 우리 형은 오늘 집{에서} 한국어를 공부해요. | Mein älterer Bruder lernt heute zu Hause Koreanisch. | [에, 에게, 이] | Handlungsort (\`공부하다\`) → \`에서\`.
`,
  },
  {
    id: 'duel-e-ege',
    title: '에 vs. 에게/한테/께',
    subtitle: 'Ort vs. Person/Tier/Respekt',
    badge: '에 · 에게',
    color: '#a2845e',
    particles: ['e', 'ege'],
    raw: `
1. 저는 친구 집{에} 가요. | Ich gehe zum Haus meines Freundes. | [에게, 한테, 에서] | Ziel ist ein Ort (\`집\`), nicht die Person → \`에\`.
2. 저는 친구{에게|한테} 가요. | Ich gehe zu meinem Freund. | [에, 에서, 을] | Ziel ist eine Person → \`에게\` (umgangssprachlich auch \`한테\`).
3. 고양이{한테|에게} 우유를 줘요. | Ich gebe der Katze Milch. | [에, 에서, 께] | Empfänger ist ein Tier → typischerweise \`한테\` (\`에게\` geht auch).
4. 제 동생이 우리 언니{에게|한테} 이메일을 써요. | Mein jüngeres Geschwister schreibt meiner älteren Schwester eine E-Mail. | [에, 에서, 를] | Dativ-Empfänger (Person) → \`에게\` / \`한테\`.
5. 이 신발은 저{에게|한테} 너무 커요. | Diese Schuhe sind mir zu groß. | [에, 에서, 를] | „für jemanden zu groß“ (Person) → \`에게\` / \`한테\`.
6. 우리 어머니{께} 왓츠앱을 써요. | Ich schreibe meiner Mutter eine WhatsApp. | [에, 에서, 한테] | Honorativ-Dativ für Respektpersonen (\`어머니\`) → \`께\`.
7. 우리 오빠가 강아지{한테|에게} 밥을 줘요. | Mein älterer Bruder gibt dem Hund Futter. | [에, 에서, 께] | Tier als Empfänger → \`한테\` (oder \`에게\`).
8. 이 옷은 우리 언니{에게|한테} 너무 커요. | Dieses Kleidungsstück ist meiner älteren Schwester zu groß. | [에, 에서, 의] | „für jemanden“ (Person) → \`에게\` / \`한테\`.
9. 우리 오빠는 지금 서울{에} 있어요. | Mein älterer Bruder ist jetzt in Seoul. | [에게, 한테, 에서] | Ort (Stadt) + \`있다\` → \`에\`.
10. 저는 선생님{께} 이메일을 써요. | Ich schreibe der Lehrerin / dem Lehrer eine E-Mail. | [에, 에서, 한테] | Honorativ-Dativ für Respektpersonen (\`선생님\`) → \`께\`.
`,
  },
  {
    id: 'duel-eun-iga',
    title: '은/는 vs. 이/가',
    subtitle: 'Thema/Kontrast vs. Subjekt/Zustand',
    badge: '은/는 · 이/가',
    color: '#ff9f0a',
    particles: ['neun', 'ga'],
    raw: `
1. 오늘은 비{가} 와요. 날씨{가} 안 좋아요. | Heute regnet es. Das Wetter ist nicht gut. | [는, 이, 를] ; [는, 이, 를] | Wetter/Zustände stehen mit Subjektpartikel \`이/가\` (Vokal → \`가\`).
2. 빵{은} 싸요. 그렇지만 케이크{는} 비싸요. | Brot ist billig. Aber Kuchen ist teuer. | [이, 는, 을] ; [가, 은, 를] | Kontrast (\`그렇지만\`) → Thema-/Kontrastpartikel \`은/는\` (빵+은, 케이크+는).
3. 머리{가} 아파요. | Mein Kopf tut weh. | [는, 이, 를] | Körperteil/Zustand (\`아프다\`) → \`이/가\` (Vokal → \`가\`).
4. 저는 음악{은} 좋아해요. 그렇지만 영화{는} 안 좋아해요. | Musik mag ich. Aber Filme mag ich nicht. | [이, 는, 을] ; [가, 은, 를] | Kontrast mit \`그렇지만\` ersetzt hier sogar das Objekt → \`은/는\`.
5. 텔레비전{은} 비싸요. 그러나 라디오{는} 싸요. | Der Fernseher ist teuer. Jedoch ist das Radio billig. | [이, 는, 을] ; [가, 은, 를] | Kontrast (\`그러나\`) → \`은/는\` (텔레비전+은, 라디오+는).
6. 안녕하세요? 제 이름{은} 레나예요. | Hallo? Mein Name ist Lena. | [이, 는, 을] | Vorstellung/Thema des Satzes → \`은\` (nach Konsonant \`이름\`).
7. 나는 오늘 시간{이} 없어요. | Ich habe heute keine Zeit. | [은, 가, 을] | \`있다/없다\` verlangt das Subjekt mit \`이/가\` (시간+이).
8. 누가 와요? 친구{가} 와요. | Wer kommt? Ein Freund kommt. | [는, 이, 를] | Direkte Antwort auf „Wer?“ (\`누가\`) hebt das neue Subjekt hervor → \`가\`.
9. 한국의 수도{는} 서울이에요. | Die Hauptstadt Koreas ist Seoul. | [가, 은, 를] | Thema/Definition („Was die Hauptstadt angeht...“) → \`는\`.
10. 나는 피자{는} 좋아해요. 그렇지만 김치{는} 안 좋아해요. | Pizza mag ich. Aber Kimchi mag ich nicht. | [가, 은, 를] ; [가, 은, 를] | Klarer Kontrast (\`그렇지만\`) → \`는\` (nach Vokal).
`,
  },
  {
    id: 'duel-eul-iga',
    title: '을/를 vs. 이/가',
    subtitle: 'Objekt vs. Subjekt bei 좋아요/있어요',
    badge: '을/를 · 이/가',
    color: '#30d158',
    particles: ['reul', 'ga'],
    raw: `
1. 제 동생이 밥{을} 먹어요. | Mein jüngeres Geschwister isst Reis/Essen. | [이, 를, 가] | Handlungsverb \`먹다\` braucht ein Objekt → \`을\` (nach Konsonant).
2. 우리 선생님은 쇼핑{을} 좋아해요. | Unsere Lehrerin mag Shopping. | [이, 를, 가] | \`좋아하다\` (mögen) ist ein Handlungsverb → Objekt \`을\`.
3. 우리 어머니는 마음{이} 좋아요. | Meine Mutter ist gutherzig (hat ein gutes Herz). | [을, 가, 를] | \`좋다\` (gut sein) ist ein Adjektiv → Subjekt \`이\` (nicht \`을\`!).
4. 저는 오늘 시간{이} 있어요. | Ich habe heute Zeit. | [을, 가, 를] | \`있다\` verlangt Subjekt \`이/가\` (시간+이), kein Akkusativ!
5. 우리 언니는 BTS의 노래{를} 들어요. | Meine ältere Schwester hört BTS-Lieder. | [가, 을, 이] | Handlungsverb \`듣다\` → Objekt \`를\` (nach Vokal).
6. 스파게티와 빵{이} 맛있어요. | Spaghetti und Brot sind lecker. | [을, 가, 를] | \`맛있다\` ist ein Adjektiv → Subjekt \`이\` (nach Konsonant).
7. 우리는 집에서 피자{를} 만들어요. | Wir machen zu Hause Pizza. | [가, 을, 이] | Handlungsverb \`만들다\` → Objekt \`를\` (nach Vokal).
8. 저는 시간과 돈{이} 없어요. | Ich habe keine Zeit und kein Geld. | [을, 가, 를] | \`없다\` verlangt Subjekt \`이/가\` (돈+이).
9. 우리 언니가 아이스크림{을} 먹어요. | Meine ältere Schwester isst Eis. | [이, 를, 가] | Handlungsverb \`먹다\` → Objekt \`을\` (nach Konsonant).
10. 지금 무엇{을} 해요? 한국어{를} 공부해요. | Was machen Sie jetzt? Ich lerne Koreanisch. | [이, 를, 가] ; [가, 을, 이] | \`하다\` und \`공부하다\` sind Handlungsverben → \`을/를\`.
`,
  },
  {
    id: 'duel-do-man-eun',
    title: '도 vs. 만 vs. 은/는',
    subtitle: 'Kontext & Kontrast',
    badge: '도 · 만 · 은/는',
    color: '#ff375f',
    particles: ['do', 'man', 'neun'],
    raw: `
1. 내 동생은 물도 우유도 싫어해요. 주스{만} 좋아해요. | Mein Geschwister mag weder Wasser noch Milch. Es mag nur Saft. | [도, 는, 를] | Ausschluss der anderen Optionen → \`만\` („nur“).
2. 케이크는 맛있어요. 피자{도} 맛있어요. | Kuchen ist lecker. Pizza ist auch lecker. | [만, 는, 가] | Gleiche Aussage für ein zweites Element → \`도\` („auch“).
3. 저는 영어를 공부해요. 한국어{도} 공부해요. | Ich lerne Englisch. Ich lerne auch Koreanisch. | [만, 는, 를] | Ergänzung („auch“) → \`도\`.
4. 저는 커피{만} 마셔요. 다른 것은 안 마셔요. | Ich trinke nur Kaffee. Anderes trinke ich nicht. | [도, 는, 를] | Einschränkung auf genau eins → \`만\` („nur“).
5. 우리 언니는 재즈도 오페라도 안 좋아해요. 발라드{만} 좋아해요. | Meine ältere Schwester mag weder Jazz noch Oper. Sie mag nur Balladen. | [도, 는, 를] | Ausschluss → \`만\` („nur“).
6. 우리 어머니는 마음이 좋아요. 우리 언니{도} 마음이 좋아요. | Meine Mutter ist gutherzig. Meine ältere Schwester ist auch gutherzig. | [만, 는, 가] | Gleiche Eigenschaft wie im Vorsatz → \`도\` („auch“).
7. 저는 커피는 좋아해요. 그렇지만 차{는} 안 좋아해요. | Kaffee mag ich. Aber Tee mag ich nicht. | [도, 만, 은] | Gegenteiliger Kontrast (\`그렇지만\`) → \`는\`.
8. 저는 저녁에{만} TV를 봐요. 아침에는 안 봐요. | Ich schaue nur abends fern. Morgens schaue ich nicht. | [도, 는, 에서] | Zeitliche Einschränkung („nur abends“) → \`에만\`.
9. 우리 오빠는 마음{도} 좋아요. 그리고 얼굴{도} 잘생겼어요. | Mein älterer Bruder ist gutherzig. Und er sieht auch gut aus. | [만, 은, 이] ; [만, 은, 이] | Aufzählung „sowohl ... als auch ...“ → \`도 ... 도\`.
10. 스파게티와 빵이 맛있어요. 바나나{는} 안 맛있어요. | Spaghetti und Brot sind lecker. Bananen sind nicht lecker. | [도, 만, 가] | Kontrast zum vorherigen Satz → \`는\`.
`,
  },
  {
    id: 'duel-traps',
    title: 'Fallen-Check',
    subtitle: '내가/제가/제/네, kein 에 bei 오늘/내일, 과/와, 의',
    badge: 'Fallen',
    color: '#bf5af2',
    particles: ['ga', 'ui', 'e', 'gwa'],
    raw: `
1. 저는 오늘{∅} 학교에 가요. | Ich gehe heute zur Schule. | [에, 에서, 의] | An \`어제, 오늘, 내일, 모레\` wird KEIN \`에\` angehängt (\`∅\`).
2. 저는 내일{∅} 다름슈타트에서 레나를 만나요. | Ich treffe morgen in Darmstadt Lena. | [에, 에서, 을] | An \`내일\` wird KEIN \`에\` angehängt (\`∅\`).
3. 모레{∅} 친구를 만나요. | Übermorgen treffe ich einen Freund. | [에, 에서, 의] | An \`모레\` wird KEIN \`에\` angehängt (\`∅\`).
4. {제가} 커피를 마셔요. [저 + 가] | Ich trinke Kaffee. | [저가, 내가, 제] | \`저 + 가\` verschmilzt immer zu \`제가\` (nie \`저가\`).
5. {내가} 음악을 들어요. [나 + 가] | Ich höre Musik. | [나가, 제가, 내] | \`나 + 가\` verschmilzt immer zu \`내가\` (nie \`나가\`).
6. 이 사람은 {제} 친구예요. [저 + 의, Kurzform] | Diese Person ist mein Freund. | [제가, 내, 네] | \`저 + 의\` wird zu \`제\` (bescheiden, „mein“).
7. 저것은 {네} 핸드폰이에요. [너 + 의, Kurzform] | Das dort ist dein Handy. | [내, 제, 너가] | \`너 + 의\` wird zu \`네\` („dein“).
8. 마트에서 과자{와|하고} 초콜릿을 사요. | Im Supermarkt kaufe ich Snacks und Schokolade. | [과, 이, 를] | Nach Vokal (\`과자\`) steht \`와\` (alternativ \`하고\`), nie \`과\`.
9. 우리 어머니는 꽃{과|하고} 빵을 사요. | Meine Mutter kauft Blumen und Brot. | [와, 은, 에] | Nach Konsonant (\`꽃\`) steht \`과\` (alternativ \`하고\`), nie \`와\`.
10. 한국{의} 겨울은 정말 추워요. | Der Winter Koreas ist wirklich kalt. | [에, 에서, 이] | Genitiv/Zugehörigkeit zwischen zwei Nomen → \`의\`.
`,
  },
]

/** Spalten an | trennen, aber {a|b} innerhalb geschweifter Klammern zusammenlassen */
function splitColumns(line: string): string[] {
  const cols: string[] = []
  let depth = 0
  let cur = ''
  for (const ch of line) {
    if (ch === '{') depth++
    else if (ch === '}' && depth > 0) depth--
    if (ch === '|' && depth === 0) {
      cols.push(cur.trim())
      cur = ''
    } else {
      cur += ch
    }
  }
  cols.push(cur.trim())
  return cols
}

function parseDistractors(raw: string): string[][] {
  return raw
    .split(';')
    .map((group) =>
      group
        .trim()
        .replace(/^\[|\]$/g, '')
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
    )
    .filter((g) => g.length > 0)
}

function inferLesson(p: ParticleId, ko: string, answer: string, noun: string, hasBase: boolean): string {
  if (hasBase) return 'sonder'
  if (answer === '께') return 'honorativ'
  if (answer === '∅') return 'zeit'
  if (p === 'neun' && /그렇지만|그러나|안 맛있어요/.test(ko)) return 'kontrast'
  if (p === 'reul' && /좋아해요/.test(ko)) return 'verwechslung'
  if (p === 'e') {
    if (/좋아요|나빠요/.test(ko)) return 'gutschlecht'
    if (/저녁|아침|점심/.test(noun)) return 'zeit'
    if (/가요|와요/.test(ko)) return 'richtung'
    return 'ort'
  }
  if (p === 'eseo') return /왔어요/.test(ko) ? 'herkunft' : 'handlung'
  return chapterOf(p).lessons[0].id
}

function parseDuelSentences(spec: RawDuelSpec): PoolSentence[] {
  return spec.raw
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line, idx) => {
      const stripped = line.replace(/^\d+\.\s*/, '')
      const [rawKo, de, rawDist, explanation] = splitColumns(stripped)
      const hintMatch = rawKo.match(/^(.*?)\s*\[([^\]]+)\]\s*$/)
      const ko = hintMatch ? hintMatch[1].trim() : rawKo.trim()
      const contractionHint = hintMatch ? hintMatch[2].trim() : undefined
      const distractors = parseDistractors(rawDist)
      const parsed = parseSentence(ko, { distractors, contractionHint })
      const firstGap = parsed.gaps[0]
      const particle = firstGap.particle
      const lesson = inferLesson(particle, ko, firstGap.answer, firstGap.noun, !!firstGap.base)
      const accepted = firstGap.accepted
      const altNote = firstGap.altNote
      return {
        id: `${spec.id}-${idx + 1}`,
        duelId: spec.id,
        particle,
        lesson,
        level: 2,
        ko,
        de,
        contrast: spec.id === 'duel-eun-iga' || spec.id === 'duel-do-man-eun' ? true : undefined,
        source: 'duel' as const,
        ...(accepted?.length ? { accepted } : {}),
        ...(altNote ? { altNote } : {}),
        distractors,
        ...(contractionHint ? { contractionHint } : {}),
        explanation,
      }
    })
}

export const DUELS: ParticleDuel[] = RAW_DUELS.map((spec) => ({
  id: spec.id,
  title: spec.title,
  subtitle: spec.subtitle,
  badge: spec.badge,
  color: spec.color,
  particles: spec.particles,
  sentences: parseDuelSentences(spec),
}))

export const DUEL_SENTENCES: PoolSentence[] = DUELS.flatMap((d) => d.sentences)

export function duelById(id: string): ParticleDuel | undefined {
  return DUELS.find((d) => d.id === id)
}
