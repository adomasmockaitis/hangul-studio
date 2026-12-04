import type { ModuleStatus } from '../types'

export type ContrastSetId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G'

export interface WeekRange {
  start: number
  end: number
  label: string
}

export interface LinkedContent {
  hangul: string[]
  contrastSets: ContrastSetId[]
  storyLevel: 1 | 2 | 3
  scenarioIds: string[]
}

export interface BossDuelSpec {
  id: 'b1' | 'b2'
  title: string
  description: string
  questionCount: number
  contrastSets: ContrastSetId[]
  passThreshold: number
}

export interface QuickTestPrompt {
  de: string
  ko: string
}

interface QuickTestQuestionBase {
  id: string
  prompt: QuickTestPrompt
  explanation: string
}

export interface QuickTestChoiceQuestion extends QuickTestQuestionBase {
  type: 'choice'
  options: string[]
  correctIndex: number
}

export interface QuickTestWriteQuestion extends QuickTestQuestionBase {
  type: 'write'
  acceptedAnswers: string[]
}

export type QuickTestQuestion = QuickTestChoiceQuestion | QuickTestWriteQuestion

export interface CurriculumModule {
  id: string
  number: number
  title: string
  subtitle: string
  weekRange: WeekRange
  learningGoals: string[]
  grammarTopicIds: string[]
  linkedContent: LinkedContent
  bossDuel?: BossDuelSpec
  quickTest: QuickTestQuestion[]
}

export interface MasteryRule {
  status: Exclude<ModuleStatus, 'new' | 'in_progress'>
  label: string
  description: string
}

export const MASTERY_RULES = {
  goldCheckpointThreshold: 0.75,
  goldQuickTestThreshold: 0.8,
  checkpointRequiresActiveOutput: true,
  rings: [
    {
      status: 'bronze',
      label: 'Bronze',
      description: 'Erklärung und Aufwärmen abgeschlossen',
    },
    {
      status: 'silver',
      label: 'Silber',
      description: 'Modulübungen vollständig bearbeitet',
    },
    {
      status: 'gold',
      label: 'Gold',
      description:
        'Checkpoint mit ≥ 75 % und aktivem Output bestanden oder „Ich kann das schon“-Schnelltest mit ≥ 80 % gemeistert',
    },
  ] satisfies readonly MasteryRule[],
} as const

export const VALID_CONTRAST_SETS: readonly ContrastSetId[] = [
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'G',
] as const

export const CURRICULUM_MODULES: readonly CurriculumModule[] = [
  {
    id: 'm0',
    number: 0,
    title: 'Modul 0: Hangul & Ausspracheregeln',
    subtitle: 'Grundbuchstaben, Doppelkonsonanten, zusammengesetzte Vokale, 받침 & Sound Changes',
    weekRange: { start: 1, end: 2, label: 'Woche 1–2' },
    learningGoals: [
      'Alle 14 Grundkonsonanten, 5 Doppelkonsonanten und 21 Vokale sicher lesen und schreiben',
      'Silbenblöcke (KV, KVK, KVKK) sauber aufbauen und zerlegen',
      'Endkonsonanten (받침) und zentrale Ausspracheregeln (Liaison, Nasalassimilation, Palatalisierung) anwenden',
    ],
    grammarTopicIds: ['hangul-basics', 'hangul-sound-changes'],
    linkedContent: {
      hangul: ['jamo:basic', 'jamo:double', 'vowels:compound', 'batchim:all', 'rules:sound-changes'],
      contrastSets: [],
      storyLevel: 1,
      scenarioIds: [],
    },
    quickTest: [
      {
        id: 'm0-q1',
        type: 'choice',
        prompt: {
          de: 'Welcher Konsonant wird stark aspiriert (mit deutlichem Luftstoß) gesprochen?',
          ko: 'ㄱ / ㄲ / ㅋ',
        },
        options: ['ㄱ', 'ㄲ', 'ㅋ', 'ㅇ'],
        correctIndex: 2,
        explanation: 'ㅋ ist der aspirierte Velarlaut [kʰ], während ㄱ weich/stimmhaft und ㄲ gespannt ist.',
      },
      {
        id: 'm0-q2',
        type: 'choice',
        prompt: {
          de: 'Welcher Vokal wird offen (ohne Lippenrundung, zwischen „o“ und „a“) gesprochen?',
          ko: 'ㅏ / ㅓ / ㅗ / ㅜ',
        },
        options: ['ㅏ', 'ㅓ', 'ㅗ', 'ㅜ'],
        correctIndex: 1,
        explanation: 'ㅓ wird mit offenem, ungerundetem Mund gesprochen; ㅗ hat deutlich gerundete Lippen.',
      },
      {
        id: 'm0-q3',
        type: 'write',
        prompt: {
          de: 'Setze diese Jamo zu einem einzigen Silbenblock zusammen (CVC):',
          ko: 'ㄴ + ㅗ + ㄴ',
        },
        acceptedAnswers: ['논'],
        explanation: 'Bei dem horizontalen Vokal ㅗ steht der Anlaut ㄴ oben, ㅗ darunter und das 받침 ㄴ ganz unten: 논.',
      },
      {
        id: 'm0-q4',
        type: 'choice',
        prompt: {
          de: 'Wie wird dieses Wort durch Hinüberziehen des 받침 (Liaison / 연음) gesprochen?',
          ko: '한국어',
        },
        options: ['[한국어]', '[한구거]', '[한쿠거]', '[한궁어]'],
        correctIndex: 1,
        explanation: 'Der Endkonsonant ㄱ wandert vor den stummen Vokalplatzhalter ㅇ der nächsten Silbe: [한구거].',
      },
      {
        id: 'm0-q5',
        type: 'choice',
        prompt: {
          de: 'Welche Aussprache entsteht hier durch Palatalisierung?',
          ko: '같이',
        },
        options: ['[가티]', '[가디]', '[가치]', '[가시]'],
        correctIndex: 2,
        explanation: 'Trifft das 받침 ㅌ auf 이, verschmilzt es zu [ㅊ]: 같이 → [가치].',
      },
      {
        id: 'm0-q6',
        type: 'write',
        prompt: {
          de: 'Wie klingt dieses Wort durch Nasalassimilation (in Hangul ohne Klammern eingeben)?',
          ko: '국물',
        },
        acceptedAnswers: ['궁물', '[궁물]'],
        explanation: 'Vor dem Nasal ㅁ wird das 받침 ㄱ zu ㅇ assimiliert: 국물 → [궁물].',
      },
    ],
  },
  {
    id: 'm1',
    number: 1,
    title: 'Modul 1: Vorstellung, 이다 & Basis-Fragewörter',
    subtitle: '이에요/예요 vs. 입니다/입니까, 아니다 und die wichtigsten W-Fragen',
    weekRange: { start: 2, end: 3, label: 'Woche 2–3' },
    learningGoals: [
      'Sich mit Namen, Herkunft und Beruf vorstellen',
      '이다 je nach 받침 korrekt als 이에요/예요 sowie formell als 입니다/입니까 bilden',
      'Sätze mit 이/가 아니다 verneinen und Basis-Fragewörter (누구, 뭐, 어디, 언제) nutzen',
    ],
    grammarTopicIds: ['ida-anida', 'question-words'],
    linkedContent: {
      hangul: ['rules:liaison'],
      contrastSets: [],
      storyLevel: 1,
      scenarioIds: ['kommilitonen'],
    },
    quickTest: [
      {
        id: 'm1-q1',
        type: 'choice',
        prompt: {
          de: 'Wähle die passende Form von 이다:',
          ko: '저는 학생(___).',
        },
        options: ['예요', '이에요', '있어요', '아니에요'],
        correctIndex: 1,
        explanation: '학생 endet auf das 받침 ㅇ, daher folgt 이에요.',
      },
      {
        id: 'm1-q2',
        type: 'write',
        prompt: {
          de: 'Ergänze die höfliche Form von 이다 (Achte auf den Auslaut von 민수):',
          ko: '제 이름은 민수(___).',
        },
        acceptedAnswers: ['예요'],
        explanation: '민수 endet auf den Vokal ㅜ (kein 받침), also steht 예요.',
      },
      {
        id: 'm1-q3',
        type: 'choice',
        prompt: {
          de: 'Verneine „Das ist ein Buch“ korrekt:',
          ko: '이것은 책이 (__).',
        },
        options: ['안이에요', '못이에요', '아니에요', '없어요'],
        correctIndex: 2,
        explanation: 'Das Gegenteil von 이다 ist 아니다 → höflich 아니에요 (mit 이/가 davor).',
      },
      {
        id: 'm1-q4',
        type: 'choice',
        prompt: {
          de: 'Welches Fragewort fragt nach einer Person („wer“)?',
          ko: '어디 / 언제 / 누구 / 무엇',
        },
        options: ['어디', '언제', '누구', '무엇'],
        correctIndex: 2,
        explanation: '누구 bedeutet „wer“, 어디 „wo“, 언제 „wann“ und 무엇 „was“.',
      },
      {
        id: 'm1-q5',
        type: 'write',
        prompt: {
          de: 'Ergänze das Fragewort für „wo“:',
          ko: '여기는 (___)예요?',
        },
        acceptedAnswers: ['어디'],
        explanation: '„Wo ist das hier?“ heißt auf Koreanisch 여기는 어디예요?.',
      },
      {
        id: 'm1-q6',
        type: 'choice',
        prompt: {
          de: 'Wähle die formelle Frageform von 이다:',
          ko: '독일 사람(___)?',
        },
        options: ['입니까', '이에요', '입니가', '예니까'],
        correctIndex: 0,
        explanation: 'Die formelle Frageform von 이다 lautet unabhängig vom 받침 immer -입니까?.',
      },
    ],
  },
  {
    id: 'm2',
    number: 2,
    title: 'Modul 2: Basis-Partikeln im Kontrast',
    subtitle: 'Subjekt (이/가) vs. Thema/Kontrast (은/는) vs. Objekt (을/를)',
    weekRange: { start: 3, end: 4, label: 'Woche 3–4' },
    learningGoals: [
      'Handlungsverben (을/를) sicher von Zustandsverben und 있다/없다 (이/가) unterscheiden',
      '은/는 gezielt für Thema und Gegensatz („aber“) einsetzen',
      'Alle Formen abhängig vom 받침 fehlerfrei anhängen',
    ],
    grammarTopicIds: ['particles-core'],
    linkedContent: {
      hangul: ['batchim:all'],
      contrastSets: ['A'],
      storyLevel: 1,
      scenarioIds: ['cafe', 'markt'],
    },
    quickTest: [
      {
        id: 'm2-q1',
        type: 'choice',
        prompt: {
          de: 'Welche Partikel braucht 사과 vor dem Handlungsverb 먹어요?',
          ko: '사과(___) 먹어요.',
        },
        options: ['가', '는', '를', '을'],
        correctIndex: 2,
        explanation: '먹다 ist ein transitives Handlungsverb (Objekt). 사과 hat kein 받침 → 를.',
      },
      {
        id: 'm2-q2',
        type: 'write',
        prompt: {
          de: 'Ergänze die passende Objektpartikel:',
          ko: '책(___) 읽어요.',
        },
        acceptedAnswers: ['을'],
        explanation: '책 endet auf das 받침 ㄱ, deshalb wird die Objektpartikel 을 angehängt.',
      },
      {
        id: 'm2-q3',
        type: 'choice',
        prompt: {
          de: 'Wähle die Themenpartikel für „Ich“:',
          ko: '저(___) 커피를 좋아해요.',
        },
        options: ['은', '는', '이', '을'],
        correctIndex: 1,
        explanation: '저 hat kein 받침; als Thema des Satzes steht 는 → 저는.',
      },
      {
        id: 'm2-q4',
        type: 'choice',
        prompt: {
          de: 'Welche Partikel passt vor dem Zustandsadjektiv 좋다?',
          ko: '날씨(___) 좋아요.',
        },
        options: ['가', '를', '을', '에서'],
        correctIndex: 0,
        explanation: 'Zustandsverben wie 좋다 verlangen das Subjekt mit 이/가; 날씨 hat kein 받침 → 가.',
      },
      {
        id: 'm2-q5',
        type: 'write',
        prompt: {
          de: 'Ergänze die Kontrastpartikel im zweiten Satz:',
          ko: '커피는 마셔요. 그렇지만 콜라(___) 안 마셔요.',
        },
        acceptedAnswers: ['는'],
        explanation: '그렇지만 signalisiert einen Gegensatz → Kontrastpartikel 은/는. 콜라 ohne 받침 → 는.',
      },
      {
        id: 'm2-q6',
        type: 'choice',
        prompt: {
          de: 'Achtung auf das Verb 없어요! Welche Partikel braucht 돈?',
          ko: '내 친구가 돈(___) 없어요.',
        },
        options: ['을', '를', '이', '가'],
        correctIndex: 2,
        explanation: '있다/없다 stehen mit der Subjektpartikel 이/가 (niemals 을/를). 돈 hat ein 받침 → 이.',
      },
    ],
  },
  {
    id: 'm3',
    number: 3,
    title: 'Modul 3: Ort & Zeit (에 vs. 에서 vs. Ø)',
    subtitle: 'Ziel und Aufenthalt (에), Handlungsort (에서) und zeitliche Null-Partikel (Ø)',
    weekRange: { start: 5, end: 6, label: 'Woche 5–6' },
    learningGoals: [
      'Bewegung/Aufenthalt (가다/오다/있다 + 에) von Handlungsorten (공부하다/일하다 + 에서) trennen',
      'Relative Zeitwörter (어제, 오늘, 내일, 모레, 지금) korrekt ohne Partikel (Ø) verwenden',
      'Konkrete Zeitangaben (Uhrzeit, Wochentag) richtig mit 에 markieren',
    ],
    grammarTopicIds: ['particles-place-time'],
    linkedContent: {
      hangul: [],
      contrastSets: ['B'],
      storyLevel: 1,
      scenarioIds: ['campus_weg', 'taxi_ubahn'],
    },
    quickTest: [
      {
        id: 'm3-q1',
        type: 'choice',
        prompt: {
          de: 'Welches Ortspartikel verlangt das Bewegungsverb 가요?',
          ko: '내일 학교(___) 가요.',
        },
        options: ['에', '에서', '을', '이'],
        correctIndex: 0,
        explanation: 'Bei Richtungs- und Bewegungszielen mit 가다/오다 steht immer 에.',
      },
      {
        id: 'm3-q2',
        type: 'write',
        prompt: {
          de: 'Ergänze die passende Ortspartikel für die Handlung 공부해요:',
          ko: '도서관(___) 공부해요.',
        },
        acceptedAnswers: ['에서'],
        explanation: 'In der Bibliothek findet eine aktive Handlung statt → Handlungsort mit 에서.',
      },
      {
        id: 'm3-q3',
        type: 'choice',
        prompt: {
          de: 'Wie heißt „Morgen treffe ich einen Freund“ richtig?',
          ko: '(___) 친구를 만나요.',
        },
        options: ['내일에', '내일에서', '내일', '내일을'],
        correctIndex: 2,
        explanation: 'Relative Zeitwörter wie 어제, 오늘, 내일, 모레, 지금 stehen ohne Partikel (Ø).',
      },
      {
        id: 'm3-q4',
        type: 'choice',
        prompt: {
          de: 'Welche Partikel folgt auf eine konkrete Uhrzeit?',
          ko: '아침 8시(___) 일어나요.',
        },
        options: ['에', '에서', '를', '와'],
        correctIndex: 0,
        explanation: 'Feste Zeitpunkte (Uhrzeiten, Wochentage, Monate) erhalten die Zeitpartikel 에.',
      },
      {
        id: 'm3-q5',
        type: 'write',
        prompt: {
          de: 'Ergänze die passende Partikel für „sich zu Hause ausruhen“:',
          ko: '어제 집(___) 쉬었어요.',
        },
        acceptedAnswers: ['에서'],
        explanation: '쉬다 (sich ausruhen) gilt als Handlung an einem Ort, daher 집에서.',
      },
      {
        id: 'm3-q6',
        type: 'choice',
        prompt: {
          de: 'Welches Ortspartikel steht beim reinen Aufenthalt mit 있어요?',
          ko: '유미 씨가 방(___) 있어요.',
        },
        options: ['에서', '에', '에게', '의'],
        correctIndex: 1,
        explanation: '있다/없다 drücken bloße Anwesenheit an einem Ort aus und verlangen 에.',
      },
    ],
  },
  {
    id: 'm4',
    number: 4,
    title: 'Modul 4: Personen, Besitz & Logik + Boss-Duell 1',
    subtitle: '에게/한테, 의 (내/제/네), 과/와/하고, 도, 만 + Zwischenklausur-Partikeln',
    weekRange: { start: 6, end: 7, label: 'Woche 6–7' },
    learningGoals: [
      'Empfänger-Partikeln (에게/한테/께) für Lebewesen sicher von 에 für Dinge/Orte unterscheiden',
      'Besitz mit 의 sowie die Kontraktionen 내/제/네 und 내가/제가/네가 beherrschen',
      'Aufzählung (과/와/하고), Zusatz (도) und Ausschluss (만) im Satzkontext richtig wählen',
    ],
    grammarTopicIds: ['particles-person-logic', 'particles-contractions'],
    linkedContent: {
      hangul: [],
      contrastSets: ['C', 'D'],
      storyLevel: 2,
      scenarioIds: ['restaurant', 'baeckerei'],
    },
    bossDuel: {
      id: 'b1',
      title: 'Boss-Duell 1: Zwischenklausur-Partikeln',
      description: '15 gemischte Schnelldurchgang-Aufgaben zu allen 10 Partikeln + Ø und Kontraktionen.',
      questionCount: 15,
      contrastSets: ['A', 'B', 'C', 'D'],
      passThreshold: 0.75,
    },
    quickTest: [
      {
        id: 'm4-q1',
        type: 'choice',
        prompt: {
          de: 'Wähle die passende Empfänger-Partikel für eine Person:',
          ko: '친구(___) 선물을 줘요.',
        },
        options: ['에', '에서', '에게', '의'],
        correctIndex: 2,
        explanation: 'Für Lebewesen (Menschen, Tiere) als Empfänger nutzt man 에게 oder 한테, nicht 에.',
      },
      {
        id: 'm4-q2',
        type: 'write',
        prompt: {
          de: 'Ergänze die Besitzpartikel („die Tasche des Lehrers“):',
          ko: '이것은 선생님(___) 가방이에요.',
        },
        acceptedAnswers: ['의'],
        explanation: 'Besitz und Zugehörigkeit werden mit 의 verbunden: 선생님의 가방.',
      },
      {
        id: 'm4-q3',
        type: 'choice',
        prompt: {
          de: 'Welche Aufzählungspartikel passt nach 빵 (mit 받침)?',
          ko: '빵(___) 우유를 사요.',
        },
        options: ['와', '하고', '를', '에'],
        correctIndex: 1,
        explanation: '와 steht nur ohne 받침; 하고 passt sowohl mit als auch ohne 받침 (alternativ 과).',
      },
      {
        id: 'm4-q4',
        type: 'choice',
        prompt: {
          de: 'Welche Logikpartikel drückt im zweiten Satz einen Ausschluss („nur“) aus?',
          ko: '콜라도 우유도 안 마셔요. 물(___) 마셔요.',
        },
        options: ['도', '만', '보다', '은'],
        correctIndex: 1,
        explanation: 'Auf zwei Verneinungen mit 도 folgt die Einschränkung mit 만 („nur Wasser“).',
      },
      {
        id: 'm4-q5',
        type: 'write',
        prompt: {
          de: 'Ergänze „auch“ nach 저 („Ich lerne auch Koreanisch“):',
          ko: '저(___) 한국어를 공부해요.',
        },
        acceptedAnswers: ['도'],
        explanation: '도 bedeutet „auch“ und ersetzt 은/는 bzw. 이/가.',
      },
      {
        id: 'm4-q6',
        type: 'choice',
        prompt: {
          de: 'Wie lautet die bescheidene Kontraktion von 저 + 의 („mein“)?',
          ko: '(___) 책은 책상 위에 있어요.',
        },
        options: ['내', '제', '네', '제가'],
        correctIndex: 1,
        explanation: '저 + 의 zieht sich zu 제 zusammen (나 + 의 → 내, 너 + 의 → 네).',
      },
    ],
  },
  {
    id: 'm5',
    number: 5,
    title: 'Modul 5: Verben & Konverbalform (-아요/-어요/-해요)',
    subtitle: 'Präsens informell-höflich sowie ㅂ-, ㄷ-, ㅡ- und ㄹ-Unregelmäßige',
    weekRange: { start: 8, end: 9, label: 'Woche 8–9' },
    learningGoals: [
      'Vokalharmonie (ㅏ/ㅗ → -아요, sonstige → -어요, 하다 → 해요) und Kontraktionen sicher anwenden',
      'Die vier zentralen unregelmäßigen Verbklassen (ㅂ→우, ㄷ→ㄹ, ㅡ-Ausfall, ㄹ-Wegfall) erkennen',
      'Alltagsverben und -adjektive flüssig in der Konverbalform bilden',
    ],
    grammarTopicIds: ['conjugation-haeyo', 'conjugation-irregular'],
    linkedContent: {
      hangul: ['rules:liaison'],
      contrastSets: ['F'],
      storyLevel: 2,
      scenarioIds: ['wochenende', 'wg'],
    },
    quickTest: [
      {
        id: 'm5-q1',
        type: 'choice',
        prompt: {
          de: 'Bilde die informell-höfliche Präsensform von 보다 (sehen):',
          ko: '보다 → (___)',
        },
        options: ['보아요', '봐요', '보어요', '뵈요'],
        correctIndex: 1,
        explanation: '보 + 아요 verschmelzen regulär zu 봐요.',
      },
      {
        id: 'm5-q2',
        type: 'write',
        prompt: {
          de: 'Konjugiere das ㄷ-unregelmäßige Verb 듣다 (hören) im Präsens (-아요/-어요):',
          ko: '듣다 → (___)',
        },
        acceptedAnswers: ['들어요'],
        explanation: 'Vor dem Vokal -어요 wird das ㄷ des Stammes 듣- zu ㄹ: 들 + 어요 → 들어요.',
      },
      {
        id: 'm5-q3',
        type: 'choice',
        prompt: {
          de: 'Wie lautet die ㅂ-unregelmäßige Form von 춥다 (kalt sein)?',
          ko: '춥다 → (___)',
        },
        options: ['춥어요', '추워요', '추와요', '춥아요'],
        correctIndex: 1,
        explanation: 'Das ㅂ fällt weg und wird zu 우; 우 + 어요 verschmilzt zu 워요 → 추워요.',
      },
      {
        id: 'm5-q4',
        type: 'choice',
        prompt: {
          de: 'Wie lautet die Form von 쓰다 (schreiben) mit ㅡ-Ausfall?',
          ko: '쓰다 → (___)',
        },
        options: ['쓰어요', '싸요', '써요', '쓰아요'],
        correctIndex: 2,
        explanation: 'ㅡ fällt vor -어요 aus; da kein weiterer Stammvokal existiert, bleibt -어요 → 써요.',
      },
      {
        id: 'm5-q5',
        type: 'write',
        prompt: {
          de: 'Konjugiere 바쁘다 (beschäftigt sein) im Präsens (-아요/-어요):',
          ko: '바쁘다 → (___)',
        },
        acceptedAnswers: ['바빠요'],
        explanation: 'ㅡ fällt aus; der vorherige Vokal ㅏ bestimmt die Harmonie → -아요: 바빠요.',
      },
      {
        id: 'm5-q6',
        type: 'choice',
        prompt: {
          de: 'Wie lautet die höfliche Präsensform von 공부하다?',
          ko: '공부하다 → (___)',
        },
        options: ['공부하요', '공부하여요', '공부해요', '공부했어요'],
        correctIndex: 2,
        explanation: 'Alle Verben auf 하다 werden im Präsens zu 해요 → 공부해요.',
      },
    ],
  },
  {
    id: 'm6',
    number: 6,
    title: 'Modul 6: Formelle Höflichkeit & Honorativ',
    subtitle: '-습니다/-ㅂ니다, -(으)세요 / -(으)시- und Sonderverben (드시다, 주무시다, 계시다)',
    weekRange: { start: 9, end: 10, label: 'Woche 9–10' },
    learningGoals: [
      'Formelle Aussagen (-습니다/-ㅂ니다) und Fragen (-습니까/-ㅂ니까) je nach 받침 korrekt bilden',
      'Den Honorativ -(으)세요 auch bei unregelmäßigen Stämmen (들으세요, 사세요, 추우세요) bilden',
      'Honorative Sonderverben (드시다, 주무시다, 계시다) und die Partikel 께/께서 richtig einsetzen',
    ],
    grammarTopicIds: ['conjugation-formal', 'honorifics'],
    linkedContent: {
      hangul: ['rules:nasalization'],
      contrastSets: ['F'],
      storyLevel: 2,
      scenarioIds: ['professor'],
    },
    quickTest: [
      {
        id: 'm6-q1',
        type: 'choice',
        prompt: {
          de: 'Wähle die formelle Aussageform (-습니다/-ㅂ니다) von 먹다:',
          ko: '먹다 → (___)',
        },
        options: ['먹ㅂ니다', '먹습니다', '먹으습니다', '먹어요'],
        correctIndex: 1,
        explanation: 'Der Stamm 먹- hat ein 받침 (ㄱ), daher wird -습니다 angehängt: 먹습니다.',
      },
      {
        id: 'm6-q2',
        type: 'write',
        prompt: {
          de: 'Bilde die formelle Aussageform (-습니다/-ㅂ니다) von 가다:',
          ko: '가다 → (___)',
        },
        acceptedAnswers: ['갑니다'],
        explanation: 'Der Stamm 가- hat kein 받침, daher verschmilzt ㅂ mit der Silbe zu 갑니다.',
      },
      {
        id: 'm6-q3',
        type: 'choice',
        prompt: {
          de: 'Wähle das passende honorative Sonderverb für „trinken/essen“:',
          ko: '선생님께서 커피를 (___).',
        },
        options: ['마셔요', '드세요', '먹어요', '주무세요'],
        correctIndex: 1,
        explanation: 'Für Respektspersonen ersetzt 드시다 die Verben 먹다 und 마시다 → 드세요.',
      },
      {
        id: 'm6-q4',
        type: 'choice',
        prompt: {
          de: 'Welches honorative Verb ersetzt 있다 („sich befinden“)?',
          ko: '할머니께서 집에 (___).',
        },
        options: ['있으세요', '주무세요', '계세요', '드시세요'],
        correctIndex: 2,
        explanation: 'Bei Anwesenheit einer Respektsperson verwendet man 계시다 → 계세요.',
      },
      {
        id: 'm6-q5',
        type: 'write',
        prompt: {
          de: 'Bilde den Honorativ -(으)세요 von 살다 (ㄹ-Wegfall vor ㅅ!):',
          ko: '살다 → (___)',
        },
        acceptedAnswers: ['사세요'],
        explanation: 'Vor -(으)세요 fällt das Stamm-ㄹ bei 살다 weg → 사세요.',
      },
      {
        id: 'm6-q6',
        type: 'choice',
        prompt: {
          de: 'Bilde den Honorativ -(으)세요 von 듣다 (ㄷ-unregelmäßig):',
          ko: '듣다 → (___)',
        },
        options: ['듣으세요', '들으세요', '듣세요', '들세요'],
        correctIndex: 1,
        explanation: 'Vor dem Vokal -(으)세요 wird ㄷ zu ㄹ: 듣 + 으세요 → 들으세요.',
      },
    ],
  },
  {
    id: 'm7',
    number: 7,
    title: 'Modul 7: Verneinung (안 vs. 못 & -지 않다/못하다)',
    subtitle: 'Wille vs. Können sowie Besonderheiten bei Nomen+하다 und qualitativen Verben',
    weekRange: { start: 11, end: 11, label: 'Woche 11' },
    learningGoals: [
      'Kurze Verneinung (안/못 vor dem Verb) von langer Verneinung (-지 않다/-지 못하다) unterscheiden',
      '안 (nicht wollen / einfach nicht tun) und 못 (nicht können) semantisch sauber trennen',
      'Nomen+하다-Verben (공부를 안 해요) und qualitative Verben (nur 안, nicht 못) fehlerfrei verneinen',
    ],
    grammarTopicIds: ['negation'],
    linkedContent: {
      hangul: [],
      contrastSets: ['E'],
      storyLevel: 2,
      scenarioIds: ['arzt', 'kleidung'],
    },
    quickTest: [
      {
        id: 'm7-q1',
        type: 'choice',
        prompt: {
          de: 'Aus Zeitmangel ist es nicht möglich – wähle die richtige Verneinung:',
          ko: '시간이 없어서 영화를 (___) 봐요.',
        },
        options: ['안', '못', '아니', '없'],
        correctIndex: 1,
        explanation: '못 drückt fehlende Möglichkeit oder Fähigkeit aus („kann nicht schauen“).',
      },
      {
        id: 'm7-q2',
        type: 'write',
        prompt: {
          de: 'Ergänze die Verneinung für eine persönliche Gewohnheit/Entscheidung („Ich esse kein Fleisch“):',
          ko: '저는 고기를 (___) 먹어요.',
        },
        acceptedAnswers: ['안'],
        explanation: 'Bei bewusstem Verzicht oder allgemeiner Verneinung ohne Unmöglichkeit steht 안.',
      },
      {
        id: 'm7-q3',
        type: 'choice',
        prompt: {
          de: 'Welche Verneinung ist bei dem Adjektiv/Zustandsverb 좋다 möglich?',
          ko: '날씨가 (___) 좋아요.',
        },
        options: ['못', '안', '아니', '하지'],
        correctIndex: 1,
        explanation: 'Qualitative Verben/Adjektive (wie 좋다) können nicht mit 못 verneint werden – hier steht 안.',
      },
      {
        id: 'm7-q4',
        type: 'choice',
        prompt: {
          de: 'Wo steht 안 bei zusammengesetzten Nomen+하다-Verben?',
          ko: '숙제를 하다 → (___)',
        },
        options: ['안 숙제를 해요', '숙제를 안 해요', '숙제 안를 해요', '숙제를 해요 안'],
        correctIndex: 1,
        explanation: 'Bei Nomen+하다 steht 안/못 direkt vor 해요: 숙제를 안 해요.',
      },
      {
        id: 'm7-q5',
        type: 'write',
        prompt: {
          de: 'Vervollständige die lange Verneinung mit -지 않다 im Präsens (-아요/-어요):',
          ko: '가다 → 가지 (___)',
        },
        acceptedAnswers: ['않아요'],
        explanation: 'Die lange Verneinung wird mit dem Stamm + -지 않다 gebildet: 가지 않아요.',
      },
      {
        id: 'm7-q6',
        type: 'choice',
        prompt: {
          de: 'Drücke „wegen Beinschmerzen nicht gehen können“ in der langen Form aus:',
          ko: '다리가 아파서 (___).',
        },
        options: ['가지 않아요', '가지 못해요', '안 가지요', '못 가요 않아'],
        correctIndex: 1,
        explanation: 'Physische Unmöglichkeit verlangt -지 못하다 → 가지 못해요.',
      },
    ],
  },
  {
    id: 'm8',
    number: 8,
    title: 'Modul 8: Vergangenheit + Boss-Duell 2',
    subtitle: 'Informell (-았/었/했어요), Formell (-았/었/했습니다), Honorativ (-셨어요) & Verb-Zeit-Mix',
    weekRange: { start: 12, end: 13, label: 'Woche 12–13' },
    learningGoals: [
      'Vergangenheitsformen im Präsens-Muster sicher ableiten (-았어요/-었어요/-했어요)',
      'Formelle Vergangenheit (-았습니다/-었습니다/-했습니다) und Honorativ (-셨어요/-셨습니다) bilden',
      '이다 in der Vergangenheit (이었어요/였어요) sowie unregelmäßige Stämme meistern',
    ],
    grammarTopicIds: ['past-tense', 'conjugation-irregular'],
    linkedContent: {
      hangul: ['rules:tensing'],
      contrastSets: ['E', 'F', 'G'],
      storyLevel: 3,
      scenarioIds: ['geburtstag', 'noraebang'],
    },
    bossDuel: {
      id: 'b2',
      title: 'Boss-Duell 2: Verb- & Zeit-Mix',
      description: '15 anspruchsvolle Aufgaben zu Verben, Unregelmäßigen, Verneinung, Honorativ und Vergangenheit.',
      questionCount: 15,
      contrastSets: ['E', 'F', 'G'],
      passThreshold: 0.75,
    },
    quickTest: [
      {
        id: 'm8-q1',
        type: 'choice',
        prompt: {
          de: 'Setze 만나다 in die informell-höfliche Vergangenheit:',
          ko: '어제 친구를 (___).',
        },
        options: ['만나요', '만났어요', '만나었어요', '만나했어요'],
        correctIndex: 1,
        explanation: '만나 + 았어요 verschmilzt zu 만났어요.',
      },
      {
        id: 'm8-q2',
        type: 'write',
        prompt: {
          de: 'Bilde die Vergangenheit (-았/었어요) von 먹다:',
          ko: '오늘 아침에 빵을 (___).',
        },
        acceptedAnswers: ['먹었어요'],
        explanation: 'Der Stammvokal ㅓ verlangt -었어요 → 먹었어요.',
      },
      {
        id: 'm8-q3',
        type: 'choice',
        prompt: {
          de: 'Wähle die formelle Vergangenheit von 공부하다:',
          ko: '어제 한국어를 (___).',
        },
        options: ['공부합니다', '공부했어요', '공부했습니다', '공부하었습니다'],
        correctIndex: 2,
        explanation: '하다 + 였습니다 wird formell zu 했습니다 → 공부했습니다.',
      },
      {
        id: 'm8-q4',
        type: 'choice',
        prompt: {
          de: 'Bilde den Honorativ Vergangenheit (informell) von 가다:',
          ko: '선생님께서 어제 서울에 (___).',
        },
        options: ['가세요', '갔어요', '가셨어요', '가시어요'],
        correctIndex: 2,
        explanation: 'Honorativstamm 가시- + 었어요 verschmilzt zu 가셨어요.',
      },
      {
        id: 'm8-q5',
        type: 'write',
        prompt: {
          de: 'Bilde die Vergangenheit (-았/었어요) des ㅂ-unregelmäßigen Adjektivs 춥다:',
          ko: '어제 날씨가 정말 (___).',
        },
        acceptedAnswers: ['추웠어요'],
        explanation: 'Aus 추워요 wird in der Vergangenheit 추웠어요.',
      },
      {
        id: 'm8-q6',
        type: 'choice',
        prompt: {
          de: 'Wie lautet 이다 in der Vergangenheit nach 금요일 (mit 받침)?',
          ko: '어제는 금요일(___).',
        },
        options: ['였어요', '이었어요', '예요', '있었어요'],
        correctIndex: 1,
        explanation: 'Nach 받침 steht 이었어요 (ohne 받침 steht 였어요).',
      },
    ],
  },
  {
    id: 'm9',
    number: 9,
    title: 'Modul 9: Komparativ, Superlativ & Abschluss-Call',
    subtitle: '보다, 더, 훨씬 더, 제일/가장, 중에서 sowie Alltagsausdrücke und Prüfungsvorbereitung',
    weekRange: { start: 13, end: 14, label: 'Woche 13–14' },
    learningGoals: [
      'Vergleiche mit Nomen + 보다 + (훨씬) 더 sicher formulieren',
      'Superlative mit 중에서 und 제일 / 가장 bilden',
      'Wichtige Alltags- und Höflichkeitsformeln souverän im Abschluss-Szenario nutzen',
    ],
    grammarTopicIds: ['comparative-superlative', 'everyday-expressions'],
    linkedContent: {
      hangul: ['rules:sound-changes'],
      contrastSets: ['G'],
      storyLevel: 3,
      scenarioIds: ['restaurant', 'wochenende', 'professor'],
    },
    quickTest: [
      {
        id: 'm9-q1',
        type: 'choice',
        prompt: {
          de: 'Welche Vergleichspartikel entspricht dem deutschen „als“?',
          ko: '사과가 바나나(___) 더 비싸요.',
        },
        options: ['보다', '부터', '처럼', '에서'],
        correctIndex: 0,
        explanation: '보다 wird an das Vergleichsobjekt angehängt: 바나나보다 더 비싸요 („teurer als Bananen“).',
      },
      {
        id: 'm9-q2',
        type: 'write',
        prompt: {
          de: 'Ergänze das Verstärkungswort für „viel (schneller)“:',
          ko: '비행기가 기차보다 (___) 더 빨라요.',
        },
        acceptedAnswers: ['훨씬'],
        explanation: '훨씬 더 bedeutet „viel/deutlich mehr“.',
      },
      {
        id: 'm9-q3',
        type: 'choice',
        prompt: {
          de: 'Welches Wort bildet den Superlativ („am liebsten“)?',
          ko: '과일 중에서 딸기를 (___) 좋아해요.',
        },
        options: ['보다', '제일', '더', '조금'],
        correctIndex: 1,
        explanation: '제일 oder 가장 markieren den Superlativ („am meisten / am besten“).',
      },
      {
        id: 'm9-q4',
        type: 'choice',
        prompt: {
          de: 'Vervollständige die klassische erste Begrüßung:',
          ko: '처음 뵙겠습니다. 만나서 (___).',
        },
        options: ['미안합니다', '반갑습니다', '주무세요', '실례합니다'],
        correctIndex: 1,
        explanation: '만나서 반갑습니다 bedeutet „Schön, Sie kennenzulernen“.',
      },
      {
        id: 'm9-q5',
        type: 'write',
        prompt: {
          de: 'Was sagt man vor dem Essen („Ich werde es mir schmecken lassen“)?',
          ko: '잘 (___)!',
        },
        acceptedAnswers: ['먹겠습니다'],
        explanation: 'Vor dem Essen sagt man 잘 먹겠습니다, nach dem Essen 잘 먹었습니다.',
      },
      {
        id: 'm9-q6',
        type: 'choice',
        prompt: {
          de: 'Was sagst du zu einer Person, die gerade geht (während du bleibst)?',
          ko: '떠나는 사람에게 하는 인사:',
        },
        options: ['안녕히 계세요', '안녕히 가세요', '안녕히 주무세요', '수고하세요'],
        correctIndex: 1,
        explanation: 'Zu demjenigen, der geht (가다), sagt man 안녕히 가세요.',
      },
    ],
  },
] as const
