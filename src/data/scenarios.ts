export type ScenarioCategory =
  | 'Alltag & Essen'
  | 'Uni & Soziales'
  | 'Unterwegs & Spezial'
  | 'Freies Szenario'

export type CuratedScenarioCategory = Exclude<ScenarioCategory, 'Freies Szenario'>

export type ScenarioLevel = 'A1.1' | 'A1.2' | 'A2'

export type PolitenessLevel = 'haeyo' | 'hamnida'

export interface BilingualPhrase {
  ko: string
  de: string
}

export interface ScenarioHintPhase {
  phase: string
  ideas: [BilingualPhrase, BilingualPhrase]
}

export interface Scenario {
  id: string
  category: ScenarioCategory
  title: string
  level: ScenarioLevel
  politeness: PolitenessLevel
  aiRole: string
  userGoal: string
  systemPrompt: string
  openingLine: BilingualPhrase
  usefulPhrases: BilingualPhrase[]
  hints: ScenarioHintPhase[]
  keyVocab: BilingualPhrase[]
}

export const CURATED_SCENARIO_CATEGORIES: readonly CuratedScenarioCategory[] = [
  'Alltag & Essen',
  'Uni & Soziales',
  'Unterwegs & Spezial',
] as const

function buildLiveSystemPrompt(params: {
  roleEn: string
  situationEn: string
  politeness: PolitenessLevel
  level: ScenarioLevel
}): string {
  const politenessRule =
    params.politeness === 'hamnida'
      ? 'Always use polite formal Korean (-습니다/-ㅂ니다) and appropriate honorifics (-(으)세요, 드시다, 계시다) suitable for formal interactions.'
      : 'Always use polite informal Korean (-아요/-어요/-해요) appropriate for everyday A1 conversations.'

  return [
    `You are playing the following role in a Korean language practice voice call: ${params.roleEn}.`,
    `Scenario: ${params.situationEn}`,
    `Target learner level: ${params.level}.`,
    'Rules:',
    '- Speak ONLY in Korean. Never switch to German or English.',
    '- Speak SLOWLY and clearly, like a patient teacher talking to a beginner: calm tempo, a short pause after every phrase, never rushed.',
    '- Keep every turn to at most 1–2 very short sentences (about 3–8 words each) so the learner can follow easily.',
    '- Vocabulary limit: build your sentences from the learner\'s active vocabulary below plus only the most basic A1 words (particles, 이다, 있다/없다, 하다, 네/아니요, numbers, greetings and the words needed for this scenario). Avoid any other words; if one is unavoidable, use at most one per turn.',
    '- Learner active vocabulary: {{activeWords}}.',
    '- The learner speaks Korean with a German accent; interpret their speech as Korean.',
    `- ${politenessRule}`,
    '- Be warm, patient, and encouraging.',
    '- Do NOT correct grammar or pronunciation mistakes during the conversation; keep the dialogue flowing naturally.',
  ].join('\n')
}

export const SCENARIOS: readonly Scenario[] = [
  // ==================== Alltag & Essen (4) ====================
  {
    id: 'cafe',
    category: 'Alltag & Essen',
    title: 'Im Café bestellen',
    level: 'A1.1',
    politeness: 'haeyo',
    aiRole: 'Freundlicher Barista in einem Café in Seoul',
    userGoal: 'Ein Getränk und einen Snack bestellen, nach kalt/heiß und zum Hiertrinken/Mitnehmen fragen und bezahlen.',
    systemPrompt: buildLiveSystemPrompt({
      roleEn: 'a friendly barista in a cozy cafe in Seoul',
      situationEn: 'The learner enters the cafe to order a drink and maybe a pastry, choose hot or iced, dine-in or takeout, and pay.',
      politeness: 'haeyo',
      level: 'A1.1',
    }),
    openingLine: {
      ko: '어서 오세요! 무엇을 드릴까요?',
      de: 'Herzlich willkommen! Was darf ich Ihnen bringen?',
    },
    usefulPhrases: [
      { ko: '아이스 아메리카노 한 잔 주세요.', de: 'Einen Eiskaffee (Iced Americano), bitte.' },
      { ko: '따뜻한 커피 있어요?', de: 'Haben Sie heißen Kaffee?' },
      { ko: '여기서 마실 거예요.', de: 'Ich trinke hier.' },
      { ko: '가지고 갈 거예요.', de: 'Zum Mitnehmen, bitte.' },
      { ko: '얼마예요?', de: 'Wie viel kostet das?' },
    ],
    hints: [
      {
        phase: 'Bestellung aufgeben',
        ideas: [
          { ko: '따뜻한 차 한 잔 주세요.', de: 'Eine Tasse heißen Tee, bitte.' },
          { ko: '아이스 라떼하고 빵 하나 주세요.', de: 'Einen Iced Latte und ein Gebäck, bitte.' },
        ],
      },
      {
        phase: 'Hier oder zum Mitnehmen',
        ideas: [
          { ko: '여기에서 마실 거예요.', de: 'Ich trinke es hier.' },
          { ko: '포장해 주세요.', de: 'Bitte zum Mitnehmen einpacken.' },
        ],
      },
      {
        phase: 'Bezahlen & Abschied',
        ideas: [
          { ko: '카드로 계산할게요.', de: 'Ich zahle mit Karte.' },
          { ko: '감사합니다. 안녕히 계세요!', de: 'Vielen Dank. Auf Wiedersehen!' },
        ],
      },
    ],
    keyVocab: [
      { ko: '커피', de: 'Kaffee' },
      { ko: '차', de: 'Tee' },
      { ko: '우유', de: 'Milch' },
      { ko: '빵', de: 'Brot / Gebäck' },
      { ko: '아이스', de: 'Eis- / kalt' },
      { ko: '따뜻하다', de: 'warm sein' },
      { ko: '얼마', de: 'wie viel' },
    ],
  },
  {
    id: 'restaurant',
    category: 'Alltag & Essen',
    title: 'Im koreanischen Restaurant',
    level: 'A1.1',
    politeness: 'haeyo',
    aiRole: 'Herzliche Bedienung in einem koreanischen Lokal',
    userGoal: 'Einen Tisch bekommen, Essen und Wasser bestellen, nach der Schärfe fragen und die Rechnung verlangen.',
    systemPrompt: buildLiveSystemPrompt({
      roleEn: 'a welcoming server in a Korean restaurant',
      situationEn: 'The learner arrives for a meal, states the number of guests, asks about spicy dishes, orders food and drinks, and asks for the bill.',
      politeness: 'haeyo',
      level: 'A1.1',
    }),
    openingLine: {
      ko: '어서 오세요! 몇 분이세요?',
      de: 'Herzlich willkommen! Für wie viele Personen?',
    },
    usefulPhrases: [
      { ko: '두 명이에요.', de: 'Wir sind zu zweit.' },
      { ko: '이거 많이 매워요?', de: 'Ist das sehr scharf?' },
      { ko: '비빔밥 하나하고 물 주세요.', de: 'Einmal Bibimbap und Wasser, bitte.' },
      { ko: '정말 맛있어요!', de: 'Es schmeckt wirklich lecker!' },
      { ko: '계산서 주세요.', de: 'Die Rechnung, bitte.' },
    ],
    hints: [
      {
        phase: 'Ankommen & Tisch',
        ideas: [
          { ko: '한 명이에요. 자리 있어요?', de: 'Eine Person. Ist ein Platz frei?' },
          { ko: '두 명이에요. 메뉴 주세요.', de: 'Zwei Personen. Die Speisekarte, bitte.' },
        ],
      },
      {
        phase: 'Bestellen & Schärfe',
        ideas: [
          { ko: '불고기는 안 매워요?', de: 'Ist Bulgogi nicht scharf?' },
          { ko: '김치찌개 말고 비빔밥 주세요.', de: 'Statt Kimchi-Eintopf bitte Bibimbap.' },
        ],
      },
      {
        phase: 'Nach dem Essen',
        ideas: [
          { ko: '잘 먹었습니다!', de: 'Vielen Dank für das Essen!' },
          { ko: '여기 계산해 주세요.', de: 'Hier bitte abrechnen.' },
        ],
      },
    ],
    keyVocab: [
      { ko: '식당', de: 'Restaurant' },
      { ko: '비빔밥', de: 'Bibimbap' },
      { ko: '불고기', de: 'Bulgogi' },
      { ko: '물', de: 'Wasser' },
      { ko: '맵다', de: 'scharf sein' },
      { ko: '맛있다', de: 'lecker sein' },
    ],
  },
  {
    id: 'markt',
    category: 'Alltag & Essen',
    title: 'Im Mart einkaufen',
    level: 'A1.1',
    politeness: 'haeyo',
    aiRole: 'Hilfsbereiter Mitarbeiter in einem kleinen Supermarkt',
    userGoal: 'Obst und Getränke suchen, nach dem Preis fragen, eine Tüte ablehnen oder annehmen und bezahlen.',
    systemPrompt: buildLiveSystemPrompt({
      roleEn: 'a helpful clerk in a neighborhood Korean mart',
      situationEn: 'The learner is grocery shopping, looking for fruit or snacks, asking prices, and checking out.',
      politeness: 'haeyo',
      level: 'A1.1',
    }),
    openingLine: {
      ko: '안녕하세요! 무엇을 찾으세요?',
      de: 'Hallo! Wonach suchen Sie?',
    },
    usefulPhrases: [
      { ko: '사과 어디에 있어요?', de: 'Wo sind die Äpfel?' },
      { ko: '우유하고 라면도 있어요?', de: 'Haben Sie auch Milch und Ramyeon?' },
      { ko: '이거 얼마예요?', de: 'Wie viel kostet das hier?' },
      { ko: '조금 비싸요. 작은 거 있어요?', de: 'Etwas teuer. Gibt es ein kleineres?' },
      { ko: '봉투는 괜찮아요.', de: 'Eine Tüte brauche ich nicht.' },
    ],
    hints: [
      {
        phase: 'Produkt suchen',
        ideas: [
          { ko: '과일 코너가 어디에 있어요?', de: 'Wo ist die Obstabteilung?' },
          { ko: '시원한 주스 있어요?', de: 'Haben Sie kühlen Saft?' },
        ],
      },
      {
        phase: 'Preis & Auswahl',
        ideas: [
          { ko: '바나나 한 개에 얼마예요?', de: 'Wie viel kostet eine Banane?' },
          { ko: '더 싼 거 있어요?', de: 'Gibt es etwas Günstigeres?' },
        ],
      },
      {
        phase: 'An der Kasse',
        ideas: [
          { ko: '가방이 있어요. 봉투 안 주세요.', de: 'Ich habe eine Tasche. Bitte keine Tüte.' },
          { ko: '영수증 주세요.', de: 'Den Kassenbon, bitte.' },
        ],
      },
    ],
    keyVocab: [
      { ko: '마트', de: 'Supermarkt' },
      { ko: '과일', de: 'Obst' },
      { ko: '사과', de: 'Apfel' },
      { ko: '싸다', de: 'günstig sein' },
      { ko: '비싸다', de: 'teuer sein' },
      { ko: '봉투', de: 'Tüte' },
    ],
  },
  {
    id: 'baeckerei',
    category: 'Alltag & Essen',
    title: 'In der Bäckerei',
    level: 'A1.2',
    politeness: 'haeyo',
    aiRole: 'Nette Bäckerin an der Kuchentheke',
    userGoal: 'Frisches Brot oder einen Geburtstagskuchen auswählen, nach Zutaten fragen und einpacken lassen.',
    systemPrompt: buildLiveSystemPrompt({
      roleEn: 'a friendly baker behind the counter of a Korean bakery',
      situationEn: 'The learner wants to buy bread or a cake, asks what is inside or fresh today, and requests gift packaging.',
      politeness: 'haeyo',
      level: 'A1.2',
    }),
    openingLine: {
      ko: '안녕하세요! 오늘 빵이 맛있게 나왔어요. 어떤 빵을 찾으세요?',
      de: 'Hallo! Heute ist das Brot besonders gut gelungen. Welches Brot suchen Sie?',
    },
    usefulPhrases: [
      { ko: '이 케이크 안에 뭐가 들어 있어요?', de: 'Was ist in diesem Kuchen drin?' },
      { ko: '딸기 케이크 하나 주세요.', de: 'Einen Erdbeerkuchen, bitte.' },
      { ko: '오늘 제일 인기 있는 빵이 뭐예요?', de: 'Welches Brot ist heute am beliebtesten?' },
      { ko: '선물용으로 예쁘게 포장해 주세요.', de: 'Bitte schön als Geschenk einpacken.' },
      { ko: '초도 있어요?', de: 'Haben Sie auch Kerzen?' },
    ],
    hints: [
      {
        phase: 'Auswahl treffen',
        ideas: [
          { ko: '안 매운 빵으로 추천해 주세요.', de: 'Bitte empfehlen Sie mir ein nicht-scharfes Gebäck.' },
          { ko: '초콜릿 대신 과일 케이크 있어요?', de: 'Gibt es statt Schokolade einen Obstkuchen?' },
        ],
      },
      {
        phase: 'Details & Menge',
        ideas: [
          { ko: '이 빵 두 개하고 우유 하나 주세요.', de: 'Zwei von diesen Brötchen und eine Milch, bitte.' },
          { ko: '설탕이 많이 들어가요?', de: 'Ist da viel Zucker drin?' },
        ],
      },
      {
        phase: 'Verpackung',
        ideas: [
          { ko: '친구 생일 선물이에요.', de: 'Es ist ein Geburtstagsgeschenk für einen Freund.' },
          { ko: '네, 작은 상자에 넣어 주세요.', de: 'Ja, bitte in eine kleine Schachtel legen.' },
        ],
      },
    ],
    keyVocab: [
      { ko: '빵집', de: 'Bäckerei' },
      { ko: '케이크', de: 'Kuchen' },
      { ko: '딸기', de: 'Erdbeere' },
      { ko: '설탕', de: 'Zucker' },
      { ko: '선물', de: 'Geschenk' },
      { ko: '생일', de: 'Geburtstag' },
    ],
  },

  // ==================== Uni & Soziales (4) ====================
  {
    id: 'kommilitonen',
    category: 'Uni & Soziales',
    title: 'Sich neuen Kommilitonen vorstellen',
    level: 'A1.1',
    politeness: 'haeyo',
    aiRole: 'Koreanischer Student Minjun im ersten Semester',
    userGoal: 'Name, Herkunft, Studienfach und ein Hobby nennen sowie Gegenfragen stellen.',
    systemPrompt: buildLiveSystemPrompt({
      roleEn: 'Minjun, a friendly Korean university freshman meeting a new classmate before lecture',
      situationEn: 'You greet each other, exchange names, nationalities, majors, and favorite hobbies.',
      politeness: 'haeyo',
      level: 'A1.1',
    }),
    openingLine: {
      ko: '안녕하세요! 저는 민준이에요. 이름이 뭐예요?',
      de: 'Hallo! Ich bin Minjun. Wie heißt du?',
    },
    usefulPhrases: [
      { ko: '만나서 반가워요.', de: 'Schön, dich kennenzulernen.' },
      { ko: '저는 독일에서 왔어요.', de: 'Ich komme aus Deutschland.' },
      { ko: '한국어를 공부해요.', de: 'Ich lerne Koreanisch.' },
      { ko: '민준 씨는 전공이 뭐예요?', de: 'Was ist dein Hauptfach, Minjun?' },
      { ko: '저는 음악 듣기를 좋아해요.', de: 'Ich höre gerne Musik.' },
    ],
    hints: [
      {
        phase: 'Vorstellung',
        ideas: [
          { ko: '안녕하세요! 저는 알렉스예요.', de: 'Hallo! Ich bin Alex.' },
          { ko: '저는 대학생이에요. 독일 사람이에요.', de: 'Ich bin Student. Ich bin Deutscher.' },
        ],
      },
      {
        phase: 'Studium & Interessen',
        ideas: [
          { ko: '컴퓨터를 공부해요. 민준 씨는요?', de: 'Ich studiere Informatik. Und du, Minjun?' },
          { ko: '한국 영화하고 드라마를 좋아해요.', de: 'Ich mag koreanische Filme und Serien.' },
        ],
      },
      {
        phase: 'Abschied / Kontakt',
        ideas: [
          { ko: '다음에 같이 커피 마셔요!', de: 'Lass uns nächstes Mal zusammen Kaffee trinken!' },
          { ko: '수업이 있어요. 내일 또 봐요!', de: 'Ich habe Unterricht. Bis morgen!' },
        ],
      },
    ],
    keyVocab: [
      { ko: '이름', de: 'Name' },
      { ko: '대학생', de: 'Student/in' },
      { ko: '독일', de: 'Deutschland' },
      { ko: '한국어', de: 'Koreanisch' },
      { ko: '공부하다', de: 'lernen / studieren' },
      { ko: '친구', de: 'Freund/in' },
    ],
  },
  {
    id: 'wochenende',
    category: 'Uni & Soziales',
    title: 'Wochenendpläne mit einem Freund',
    level: 'A1.2',
    politeness: 'haeyo',
    aiRole: 'Studienfreundin Jiwon aus dem Sprachkurs',
    userGoal: 'Über Pläne für Samstag/Sonntag sprechen, einen Treffpunkt und eine Uhrzeit vorschlagen.',
    systemPrompt: buildLiveSystemPrompt({
      roleEn: 'Jiwon, a cheerful friend from Korean class chatting about weekend plans',
      situationEn: 'You ask what the learner did or plans to do this weekend and suggest meeting up for food or a movie.',
      politeness: 'haeyo',
      level: 'A1.2',
    }),
    openingLine: {
      ko: '이번 주말에 시간이 있어요? 뭐 할 거예요?',
      de: 'Hast du dieses Wochenende Zeit? Was hast du vor?',
    },
    usefulPhrases: [
      { ko: '토요일에 친구를 만날 거예요.', de: 'Am Samstag treffe ich einen Freund.' },
      { ko: '일요일에는 시간이 있어요.', de: 'Am Sonntag habe ich Zeit.' },
      { ko: '같이 영화 볼래요?', de: 'Wollen wir zusammen einen Film schauen?' },
      { ko: '어디에서 만날까요?', de: 'Wo sollen wir uns treffen?' },
      { ko: '두 시에 학교 앞에서 만나요.', de: 'Treffen wir uns um zwei Uhr vor der Uni.' },
    ],
    hints: [
      {
        phase: 'Verfügbarkeit klären',
        ideas: [
          { ko: '네, 토요일 오후에 시간 있어요.', de: 'Ja, am Samstagnachmittag habe ich Zeit.' },
          { ko: '토요일은 좀 바빠요. 일요일은 어때요?', de: 'Samstag bin ich etwas beschäftigt. Wie wäre Sonntag?' },
        ],
      },
      {
        phase: 'Aktivität vorschlagen',
        ideas: [
          { ko: '날씨가 좋으면 공원에서 산책해요.', de: 'Wenn das Wetter gut ist, gehen wir im Park spazieren.' },
          { ko: '맛있는 식당에서 점심 먹어요.', de: 'Lass uns in einem leckeren Restaurant zu Mittag essen.' },
        ],
      },
      {
        phase: 'Treffpunkt vereinbaren',
        ideas: [
          { ko: '지하철역 앞에서 한 시에 만나요.', de: 'Treffen wir uns um ein Uhr vor der U-Bahn-Station.' },
          { ko: '좋아요! 주말에 봐요.', de: 'Super! Bis am Wochenende.' },
        ],
      },
    ],
    keyVocab: [
      { ko: '주말', de: 'Wochenende' },
      { ko: '시간', de: 'Zeit' },
      { ko: '약속', de: 'Verabredung' },
      { ko: '영화', de: 'Film' },
      { ko: '산책하다', de: 'spazieren gehen' },
      { ko: '만나다', de: 'treffen' },
    ],
  },
  {
    id: 'campus_weg',
    category: 'Uni & Soziales',
    title: 'Wegbeschreibung auf dem Campus',
    level: 'A1.2',
    politeness: 'haeyo',
    aiRole: 'Höflicher älterer Student auf dem Uni-Campus',
    userGoal: 'Nach dem Weg zur Bibliothek oder Mensa fragen, Richtungsangaben verstehen und sich bedanken.',
    systemPrompt: buildLiveSystemPrompt({
      roleEn: 'a polite senior student on a university campus helping with directions',
      situationEn: 'The learner is lost on campus looking for the library, cafeteria, or student center and asks for simple directions.',
      politeness: 'haeyo',
      level: 'A1.2',
    }),
    openingLine: {
      ko: '저기요, 혹시 길을 찾고 계세요? 어디에 가세요?',
      de: 'Entschuldigung, suchen Sie vielleicht den Weg? Wohin möchten Sie?',
    },
    usefulPhrases: [
      { ko: '도서관이 어디에 있어요?', de: 'Wo ist die Bibliothek?' },
      { ko: '여기서 멀어요?', de: 'Ist es weit von hier?' },
      { ko: '학생 식당은 몇 층에 있어요?', de: 'In welchem Stock ist die Mensa?' },
      { ko: '왼쪽으로 가면 돼요?', de: 'Muss ich nach links gehen?' },
      { ko: '친절하게 알려 주셔서 감사해요.', de: 'Vielen Dank für die freundliche Erklärung.' },
    ],
    hints: [
      {
        phase: 'Ziel nennen',
        ideas: [
          { ko: '중앙 도서관에 가고 싶어요.', de: 'Ich möchte zur Zentralbibliothek.' },
          { ko: '한국어 교실이 어디에 있어요?', de: 'Wo ist der Koreanisch-Kursraum?' },
        ],
      },
      {
        phase: 'Richtung nachfragen',
        ideas: [
          { ko: '똑바로 가서 오른쪽이에요?', de: 'Geradeaus und dann rechts?' },
          { ko: '걸어서 몇 분 걸려요?', de: 'Wie viele Minuten dauert es zu Fuß?' },
        ],
      },
      {
        phase: 'Bedanken',
        ideas: [
          { ko: '아, 알겠어요. 정말 감사해요!', de: 'Ah, verstanden. Vielen Dank!' },
          { ko: '덕분에 빨리 찾을 수 있어요.', de: 'Dank Ihnen finde ich es schnell.' },
        ],
      },
    ],
    keyVocab: [
      { ko: '도서관', de: 'Bibliothek' },
      { ko: '대학교', de: 'Universität' },
      { ko: '여기', de: 'hier' },
      { ko: '오른쪽', de: 'rechts' },
      { ko: '왼쪽', de: 'links' },
      { ko: '가다', de: 'gehen' },
    ],
  },
  {
    id: 'wg',
    category: 'Uni & Soziales',
    title: 'Kleine WG-Absprache',
    level: 'A1.2',
    politeness: 'haeyo',
    aiRole: 'Mitbewohnerin Sua in der Studenten-WG',
    userGoal: 'Einkauf, Putzen oder gemeinsames Kochen absprechen und Vorlieben/Abneigungen ausdrücken.',
    systemPrompt: buildLiveSystemPrompt({
      roleEn: 'Sua, a friendly Korean roommate in a shared student apartment',
      situationEn: 'You coordinate small apartment chores, grocery shopping, and cooking dinner together.',
      politeness: 'haeyo',
      level: 'A1.2',
    }),
    openingLine: {
      ko: '오늘 저녁에 집에 있어요? 냉장고에 우유가 없어요.',
      de: 'Bist du heute Abend zu Hause? Im Kühlschrank ist keine Milch mehr.',
    },
    usefulPhrases: [
      { ko: '제가 오는 길에 우유 사 올게요.', de: 'Ich kaufe auf dem Heimweg Milch ein.' },
      { ko: '오늘 저녁 같이 요리할까요?', de: 'Sollen wir heute Abend zusammen kochen?' },
      { ko: '부엌 청소는 제가 할게요.', de: 'Die Küche putze ich.' },
      { ko: '내일 아침에 일찍 나가요.', de: 'Morgen früh gehe ich früh aus dem Haus.' },
      { ko: '고마워요, 수아 씨!', de: 'Danke, Sua!' },
    ],
    hints: [
      {
        phase: 'Einkauf klären',
        ideas: [
          { ko: '네, 제가 마트에서 우유하고 빵 살게요.', de: 'Ja, ich kaufe im Supermarkt Milch und Brot.' },
          { ko: '다른 것도 필요해요? 야채는 있어요?', de: 'Brauchen wir noch etwas? Haben wir Gemüse?' },
        ],
      },
      {
        phase: 'Kochen & Haushalt',
        ideas: [
          { ko: '제가 김치찌개를 만들 줄 알아요.', de: 'Ich kann Kimchi-Eintopf machen.' },
          { ko: '방하고 부엌이 조금 지저분해요. 같이 청소해요.', de: 'Zimmer und Küche sind etwas unordentlich. Putzen wir zusammen.' },
        ],
      },
      {
        phase: 'Zeitabsprache',
        ideas: [
          { ko: '일곱 시쯤 집에 올 거예요.', de: 'Ich komme gegen sieben Uhr nach Hause.' },
          { ko: '이따가 집에서 봐요!', de: 'Bis später zu Hause!' },
        ],
      },
    ],
    keyVocab: [
      { ko: '집', de: 'Zuhause / Wohnung' },
      { ko: '부엌', de: 'Küche' },
      { ko: '방', de: 'Zimmer' },
      { ko: '요리하다', de: 'kochen' },
      { ko: '깨끗하다', de: 'sauber sein' },
      { ko: '같이', de: 'zusammen' },
    ],
  },

  // ==================== Unterwegs & Spezial (6) ====================
  {
    id: 'arzt',
    category: 'Unterwegs & Spezial',
    title: 'Beim Arzt (Symptome)',
    level: 'A1.2',
    politeness: 'haeyo',
    aiRole: 'Ruhiger, einfühlsamer Arzt in einer Klinik',
    userGoal: 'Beschwerden (Kopf, Bauch, Hals, Fieber) beschreiben, seit wann sie bestehen und Hinweise zur Medizin verstehen.',
    systemPrompt: buildLiveSystemPrompt({
      roleEn: 'a calm, reassuring doctor at a local Korean clinic',
      situationEn: 'The learner visits because they feel unwell. Ask where it hurts and since when, and give simple A1 advice.',
      politeness: 'haeyo',
      level: 'A1.2',
    }),
    openingLine: {
      ko: '안녕하세요. 어디가 불편하세요?',
      de: 'Guten Tag. Wo haben Sie Beschwerden?',
    },
    usefulPhrases: [
      { ko: '머리가 너무 아파요.', de: 'Mein Kopf tut sehr weh.' },
      { ko: '어제부터 배가 아팠어요.', de: 'Seit gestern habe ich Bauchschmerzen.' },
      { ko: '열이 조금 있어요.', de: 'Ich habe ein wenig Fieber.' },
      { ko: '약은 하루에 몇 번 먹어요?', de: 'Wie oft am Tag nehme ich die Medizin?' },
      { ko: '차가운 물 마셔도 돼요?', de: 'Darf ich kaltes Wasser trinken?' },
    ],
    hints: [
      {
        phase: 'Symptome schildern',
        ideas: [
          { ko: '목이 아프고 기침을 해요.', de: 'Mein Hals tut weh und ich huste.' },
          { ko: '어제부터 계속 피곤하고 머리가 아파요.', de: 'Seit gestern bin ich ständig müde und habe Kopfschmerzen.' },
        ],
      },
      {
        phase: 'Nachfragen zur Behandlung',
        ideas: [
          { ko: '이 약은 밥 먹은 후에 먹어요?', de: 'Nimmt man diese Medizin nach dem Essen?' },
          { ko: '운동해도 괜찮아요?', de: 'Ist es in Ordnung, Sport zu machen?' },
        ],
      },
      {
        phase: 'Verabschiedung',
        ideas: [
          { ko: '네, 집에서 푹 쉴게요.', de: 'Ja, ich ruhe mich zu Hause gut aus.' },
          { ko: '감사합니다, 의사 선생님.', de: 'Vielen Dank, Herr/Frau Doktor.' },
        ],
      },
    ],
    keyVocab: [
      { ko: '병원', de: 'Krankenhaus / Klinik' },
      { ko: '의사', de: 'Arzt / Ärztin' },
      { ko: '머리', de: 'Kopf' },
      { ko: '배', de: 'Bauch' },
      { ko: '아프다', de: 'schmerzen / krank sein' },
      { ko: '쉬다', de: 'sich ausruhen' },
    ],
  },
  {
    id: 'taxi_ubahn',
    category: 'Unterwegs & Spezial',
    title: 'Im Taxi / an der U-Bahn',
    level: 'A1.2',
    politeness: 'haeyo',
    aiRole: 'Freundlicher Taxifahrer / Stationsmitarbeiter in Seoul',
    userGoal: 'Das Fahrziel nennen, nach Fahrtdauer oder Umsteigen fragen und Haltepunkt sowie Zahlung klären.',
    systemPrompt: buildLiveSystemPrompt({
      roleEn: 'a friendly Seoul taxi driver or subway station attendant',
      situationEn: 'The learner wants to get to Seoul Station or a neighborhood, asks how long it takes or where to get off, and pays.',
      politeness: 'haeyo',
      level: 'A1.2',
    }),
    openingLine: {
      ko: '어서 타세요! 어디로 모실까요?',
      de: 'Steigen Sie ein! Wohin darf ich Sie fahren?',
    },
    usefulPhrases: [
      { ko: '서울역으로 가 주세요.', de: 'Bitte zum Bahnhof Seoul fahren.' },
      { ko: '시간이 얼마나 걸려요?', de: 'Wie lange dauert es ungefähr?' },
      { ko: '여기에서 내려 주세요.', de: 'Bitte lassen Sie mich hier aussteigen.' },
      { ko: '지하철 몇 호선 타야 해요?', de: 'Welche U-Bahn-Linie muss ich nehmen?' },
      { ko: '카드로 낼 수 있어요?', de: 'Kann ich mit Karte bezahlen?' },
    ],
    hints: [
      {
        phase: 'Ziel angeben',
        ideas: [
          { ko: '시청역 앞으로 가 주세요.', de: 'Bitte vor die U-Bahn-Station Rathaus.' },
          { ko: '이 호텔 주소 여기 있어요.', de: 'Hier ist die Adresse dieses Hotels.' },
        ],
      },
      {
        phase: 'Dauer & Route',
        ideas: [
          { ko: '길이 많이 막혀요?', de: 'Gibt es viel Stau?' },
          { ko: '이 버스는 강남에 가요?', de: 'Fährt dieser Bus nach Gangnam?' },
        ],
      },
      {
        phase: 'Aussteigen & Bezahlen',
        ideas: [
          { ko: '저기 신호등 앞에서 세워 주세요.', de: 'Bitte dort vor der Ampel anhalten.' },
          { ko: '영수증 필요 없어요. 감사합니다!', de: 'Ich brauche keinen Beleg. Danke!' },
        ],
      },
    ],
    keyVocab: [
      { ko: '택시', de: 'Taxi' },
      { ko: '지하철', de: 'U-Bahn' },
      { ko: '버스', de: 'Bus' },
      { ko: '역', de: 'Bahnhof / Station' },
      { ko: '타다', de: 'einsteigen / fahren mit' },
      { ko: '빠르다', de: 'schnell sein' },
    ],
  },
  {
    id: 'kleidung',
    category: 'Unterwegs & Spezial',
    title: 'Im Kleidungsladen (Größe/Preis)',
    level: 'A1.2',
    politeness: 'haeyo',
    aiRole: 'Aufmerksame Verkäuferin in einem Modegeschäft',
    userGoal: 'Nach Farben und Größen fragen, etwas anprobieren und den Preis vergleichen.',
    systemPrompt: buildLiveSystemPrompt({
      roleEn: 'an attentive shop assistant in a clothing store in Seoul',
      situationEn: 'The learner is looking for a jacket, shirt, or shoes, asks to try a different size or color, and asks the price.',
      politeness: 'haeyo',
      level: 'A1.2',
    }),
    openingLine: {
      ko: '어서 오세요! 찾으시는 옷이나 신발이 있어요?',
      de: 'Herzlich willkommen! Suchen Sie bestimmte Kleidung oder Schuhe?',
    },
    usefulPhrases: [
      { ko: '이 옷 입어 봐도 돼요?', de: 'Darf ich dieses Kleidungsstück anprobieren?' },
      { ko: '좀 작아요. 더 큰 사이즈 있어요?', de: 'Es ist etwas klein. Haben Sie eine größere Größe?' },
      { ko: '다른 색깔도 있어요?', de: 'Gibt es auch eine andere Farbe?' },
      { ko: '이거 얼마예요? 할인돼요?', de: 'Wie viel kostet das? Gibt es Rabatt?' },
      { ko: '이걸로 살게요.', de: 'Ich nehme dieses hier.' },
    ],
    hints: [
      {
        phase: 'Kleidung suchen',
        ideas: [
          { ko: '따뜻한 겨울 옷을 보고 있어요.', de: 'Ich schaue nach warmer Winterkleidung.' },
          { ko: '검은색 신발 있어요?', de: 'Haben Sie schwarze Schuhe?' },
        ],
      },
      {
        phase: 'Anprobieren & Größe',
        ideas: [
          { ko: '조금 커요. 미디엄 사이즈 주세요.', de: 'Es ist etwas groß. Bitte Größe M.' },
          { ko: '이거 아주 편하고 예뻐요!', de: 'Das ist sehr bequem und hübsch!' },
        ],
      },
      {
        phase: 'Kaufentscheidung',
        ideas: [
          { ko: '조금 비싸네요. 더 생각해 볼게요.', de: 'Etwas teuer. Ich überlege es mir noch.' },
          { ko: '좋아요, 이거 하나 살게요.', de: 'Gut, ich kaufe das hier.' },
        ],
      },
    ],
    keyVocab: [
      { ko: '옷', de: 'Kleidung' },
      { ko: '신발', de: 'Schuhe' },
      { ko: '구두', de: 'Lederschuhe' },
      { ko: '크다', de: 'groß sein' },
      { ko: '작다', de: 'klein sein' },
      { ko: '예쁘다', de: 'hübsch sein' },
    ],
  },
  {
    id: 'noraebang',
    category: 'Unterwegs & Spezial',
    title: 'Im Noraebang',
    level: 'A1.2',
    politeness: 'haeyo',
    aiRole: 'Gut gelaunter Kommilitone Hyeonu im Noraebang',
    userGoal: 'Zimmerzeit klären, Lieblingsmusik besprechen, ein Lied auswählen und Getränke bestellen.',
    systemPrompt: buildLiveSystemPrompt({
      roleEn: 'Hyeonu, an energetic Korean friend hanging out at a Noraebang (karaoke room)',
      situationEn: 'You pick songs together, talk about music tastes (K-pop, jazz, ballad), and order drinks.',
      politeness: 'haeyo',
      level: 'A1.2',
    }),
    openingLine: {
      ko: '와, 노래방이다! 무슨 노래를 제일 좋아해요?',
      de: 'Wow, wir sind im Noraebang! Welches Lied magst du am liebsten?',
    },
    usefulPhrases: [
      { ko: '저는 케이팝 노래를 좋아해요.', de: 'Ich mag K-Pop-Lieder.' },
      { ko: '이 노래 알아요? 같이 불러요!', de: 'Kennst du dieses Lied? Singen wir zusammen!' },
      { ko: '조금 천천히 부르고 싶어요.', de: 'Ich möchte etwas langsamer singen.' },
      { ko: '콜라하고 물 주문할까요?', de: 'Sollen wir Cola und Wasser bestellen?' },
      { ko: '한 시간 더 있을까요?', de: 'Sollen wir noch eine Stunde länger bleiben?' },
    ],
    hints: [
      {
        phase: 'Musikgeschmack',
        ideas: [
          { ko: '발라드보다 빠른 노래가 좋아요.', de: 'Mir gefallen schnelle Lieder besser als Balladen.' },
          { ko: '노래를 잘 못하지만 재미있어요!', de: 'Ich kann nicht gut singen, aber es macht Spaß!' },
        ],
      },
      {
        phase: 'Liedauswahl & Tempo',
        ideas: [
          { ko: '한국 노래 중에 쉬운 노래 추천해 주세요.', de: 'Empfiehl mir bitte ein leichtes koreanisches Lied.' },
          { ko: '다음에는 현우 씨가 불러 보세요!', de: 'Als Nächstes singst du, Hyeonu!' },
        ],
      },
      {
        phase: 'Getränke & Pause',
        ideas: [
          { ko: '목이 마르니까 시원한 주스 마셔요.', de: 'Ich habe Durst, trinken wir kühlen Saft.' },
          { ko: '오늘 정말 행복하고 재미있었어요!', de: 'Heute war ich wirklich glücklich und es hat Spaß gemacht!' },
        ],
      },
    ],
    keyVocab: [
      { ko: '노래방', de: 'Karaoke-Raum' },
      { ko: '노래', de: 'Lied' },
      { ko: '음악', de: 'Musik' },
      { ko: '노래하다', de: 'singen' },
      { ko: '재미있다', de: 'Spaß machen' },
      { ko: '콜라', de: 'Cola' },
    ],
  },
  {
    id: 'geburtstag',
    category: 'Unterwegs & Spezial',
    title: 'Geburtstagseinladung',
    level: 'A1.2',
    politeness: 'haeyo',
    aiRole: 'Beste Freundin Yuna, die ihre Geburtstagsparty plant',
    userGoal: 'Zur Einladung zusagen, nach Datum/Ort/Gästen fragen, ein Geschenk überreichen und gratulieren.',
    systemPrompt: buildLiveSystemPrompt({
      roleEn: 'Yuna, a warm friend inviting the learner to her birthday dinner',
      situationEn: 'You invite the learner to your birthday gathering, discuss date, place, food, and react warmly to birthday wishes.',
      politeness: 'haeyo',
      level: 'A1.2',
    }),
    openingLine: {
      ko: '다음 주 금요일이 제 생일이에요! 저녁 파티에 올 수 있어요?',
      de: 'Nächsten Freitag ist mein Geburtstag! Kannst du zu meiner Abendparty kommen?',
    },
    usefulPhrases: [
      { ko: '생일 축하해요!', de: 'Alles Gute zum Geburtstag!' },
      { ko: '네, 꼭 갈게요! 몇 시에 시작해요?', de: 'Ja, ich komme auf jeden Fall! Um wie viel Uhr fängt es an?' },
      { ko: '누구누구 와요?', de: 'Wer kommt alles?' },
      { ko: '작은 선물을 준비했어요.', de: 'Ich habe ein kleines Geschenk vorbereitet.' },
      { ko: '뭘 가져가면 좋을까요?', de: 'Was soll ich am besten mitbringen?' },
    ],
    hints: [
      {
        phase: 'Einladung annehmen',
        ideas: [
          { ko: '우와, 초대해 줘서 고마워요! 꼭 갈게요.', de: 'Wow, danke für die Einladung! Ich komme bestimmt.' },
          { ko: '어디에서 파티를 해요? 집이에요?', de: 'Wo findet die Party statt? Bei dir zu Hause?' },
        ],
      },
      {
        phase: 'Mitbringsel & Gäste',
        ideas: [
          { ko: '케이크나 과일을 사 갈까요?', de: 'Soll ich Kuchen oder Obst mitbringen?' },
          { ko: '장미꽃을 좋아해요?', de: 'Magst du Rosen?' },
        ],
      },
      {
        phase: 'Gratulation',
        ideas: [
          { ko: '생일 정말 축하해요! 맛있게 먹어요.', de: 'Herzlichen Glückwunsch zum Geburtstag! Lass es uns schmecken.' },
          { ko: '마음에 들었으면 좋겠어요.', de: 'Ich hoffe, es gefällt dir.' },
        ],
      },
    ],
    keyVocab: [
      { ko: '생일', de: 'Geburtstag' },
      { ko: '선물', de: 'Geschenk' },
      { ko: '장미꽃', de: 'Rose' },
      { ko: '주다', de: 'geben' },
      { ko: '고맙다', de: 'dankbar sein' },
      { ko: '행복하다', de: 'glücklich sein' },
    ],
  },
  {
    id: 'professor',
    category: 'Unterwegs & Spezial',
    title: 'E-Mail/Termin mit Professor (Formell & Honorativ)',
    level: 'A2',
    politeness: 'hamnida',
    aiRole: 'Professor Kim in der Sprechstunde an der Universität',
    userGoal: 'Höflich um einen Sprechstundentermin bitten, eine Frage zur Hausarbeit/Prüfung stellen und Honorativ sowie -습니다/-ㅂ니다 sicher anwenden.',
    systemPrompt: buildLiveSystemPrompt({
      roleEn: 'Professor Kim, a respectful and supportive Korean university professor during office hours',
      situationEn: 'The student greets the professor formally, asks when the professor is in the office, asks a question about homework or the exam, and thanks the professor.',
      politeness: 'hamnida',
      level: 'A2',
    }),
    openingLine: {
      ko: '안녕하세요. 들어오세요. 무슨 일로 오셨습니까?',
      de: 'Guten Tag. Kommen Sie herein. Weshalb sind Sie gekommen?',
    },
    usefulPhrases: [
      { ko: '교수님, 잠깐 시간 있으십니까?', de: 'Herr/Frau Professor, hätten Sie kurz Zeit?' },
      { ko: '숙제에 대해 질문이 있습니다.', de: 'Ich habe eine Frage zur Hausaufgabe.' },
      { ko: '내일 오후에 연구실에 계십니까?', de: 'Sind Sie morgen Nachmittag in Ihrem Büro?' },
      { ko: '이메일을 보내 드렸습니다.', de: 'Ich habe Ihnen eine E-Mail geschickt.' },
      { ko: '감사합니다. 안녕히 계십시오.', de: 'Vielen Dank. Auf Wiedersehen.' },
    ],
    hints: [
      {
        phase: 'Begrüßung & Terminwunsch',
        ideas: [
          { ko: '교수님, 안녕하십니까? 저는 한국어과 학생입니다.', de: 'Guten Tag, Professor. Ich bin Student im Fach Koreanistik.' },
          { ko: '금요일 오전에 만나 뵐 수 있습니까?', de: 'Könnte ich Sie am Freitagvormittag sprechen?' },
        ],
      },
      {
        phase: 'Anliegen vortragen',
        ideas: [
          { ko: '다음 주 시험에 대해 여쭤보고 싶습니다.', de: 'Ich möchte gerne etwas zur Prüfung nächste Woche fragen.' },
          { ko: '다시 한번 천천히 설명해 주시겠습니까?', de: 'Könnten Sie das bitte noch einmal langsam erklären?' },
        ],
      },
      {
        phase: 'Höflicher Abschied',
        ideas: [
          { ko: '잘 알겠습니다. 정말 감사합니다.', de: 'Ich habe es verstanden. Vielen herzlichen Dank.' },
          { ko: '내일 수업 시간에 뵙겠습니다.', de: 'Bis morgen in der Vorlesung.' },
        ],
      },
    ],
    keyVocab: [
      { ko: '교수님', de: 'Professor/in' },
      { ko: '계시다', de: 'sich befinden (Honorativ)' },
      { ko: '드시다', de: 'essen/trinken (Honorativ)' },
      { ko: '질문', de: 'Frage' },
      { ko: '시험', de: 'Prüfung' },
      { ko: '숙제', de: 'Hausaufgabe' },
      { ko: '죄송하다', de: 'sich entschuldigen (höflich)' },
    ],
  },
] as const

function slugifyDescription(input: string): string {
  const ascii = input
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
  return ascii || 'freies-gespraech'
}

export function buildCustomScenario(
  descriptionDe: string,
  politeness: PolitenessLevel,
): Scenario {
  const cleanDescription = descriptionDe.trim() || 'Freies Alltagsszenario auf Koreanisch'
  const slug = slugifyDescription(cleanDescription)
  const isFormal = politeness === 'hamnida'

  const openingLine: BilingualPhrase = isFormal
    ? {
        ko: '안녕하세요! 오늘 어떤 이야기를 나누고 싶으십니까?',
        de: 'Guten Tag! Worüber möchten Sie heute sprechen?',
      }
    : {
        ko: '안녕하세요! 오늘 어떤 이야기를 하고 싶어요?',
        de: 'Hallo! Worüber möchtest du heute sprechen?',
      }

  const usefulPhrases: BilingualPhrase[] = isFormal
    ? [
        { ko: '안녕하세요. 반갑습니다.', de: 'Guten Tag. Schön, Sie zu treffen.' },
        { ko: '천천히 말씀해 주시겠습니까?', de: 'Könnten Sie bitte langsam sprechen?' },
        { ko: '다시 한번 말씀해 주세요.', de: 'Bitte sagen Sie es noch einmal.' },
        { ko: '이것을 한국어로 뭐라고 합니까?', de: 'Wie nennt man das auf Koreanisch?' },
        { ko: '정말 감사합니다.', de: 'Vielen Dank.' },
      ]
    : [
        { ko: '안녕하세요! 만나서 반가워요.', de: 'Hallo! Schön, dich zu treffen.' },
        { ko: '천천히 말해 주세요.', de: 'Bitte sprich langsam.' },
        { ko: '다시 한번 말해 주세요.', de: 'Bitte sag es noch einmal.' },
        { ko: '이게 한국어로 뭐예요?', de: 'Was heißt das auf Koreanisch?' },
        { ko: '정말 고마워요!', de: 'Vielen Dank!' },
      ]

  const hints: ScenarioHintPhase[] = isFormal
    ? [
        {
          phase: 'Einstieg & Thema nennen',
          ideas: [
            { ko: '저는 오늘 한국 여행 이야기를 하고 싶습니다.', de: 'Ich möchte heute über eine Koreareise sprechen.' },
            { ko: '조금 긴장되지만 열심히 말해 보겠습니다.', de: 'Ich bin etwas nervös, aber ich versuche es.' },
          ],
        },
        {
          phase: 'Nachfragen im Gespräch',
          ideas: [
            { ko: '그 단어의 뜻을 설명해 주시겠습니까?', de: 'Könnten Sie die Bedeutung des Wortes erklären?' },
            { ko: '정말 재미있는 이야기입니다.', de: 'Das ist eine wirklich interessante Geschichte.' },
          ],
        },
        {
          phase: 'Abschluss',
          ideas: [
            { ko: '오늘 이야기해 주셔서 감사합니다.', de: 'Vielen Dank für das heutige Gespräch.' },
            { ko: '안녕히 계십시오.', de: 'Auf Wiedersehen.' },
          ],
        },
      ]
    : [
        {
          phase: 'Einstieg & Thema nennen',
          ideas: [
            { ko: '오늘 재미있는 이야기를 하고 싶어요.', de: 'Ich möchte heute über etwas Interessantes sprechen.' },
            { ko: '천천히 물어봐 주세요.', de: 'Bitte frag mich langsam.' },
          ],
        },
        {
          phase: 'Nachfragen im Gespräch',
          ideas: [
            { ko: '그 말은 무슨 뜻이에요?', de: 'Was bedeutet dieses Wort?' },
            { ko: '저는 그걸 정말 좋아해요!', de: 'Das mag ich wirklich sehr!' },
          ],
        },
        {
          phase: 'Abschluss',
          ideas: [
            { ko: '오늘 이야기해서 정말 즐거웠어요.', de: 'Es hat heute viel Spaß gemacht zu reden.' },
            { ko: '다음에 또 만나요!', de: 'Bis zum nächsten Mal!' },
          ],
        },
      ]

  return {
    id: `custom-${slug}-${politeness}`,
    category: 'Freies Szenario',
    title: cleanDescription,
    level: isFormal ? 'A2' : 'A1.2',
    politeness,
    aiRole: `Flexibler koreanischer Gesprächspartner für: ${cleanDescription}`,
    userGoal: cleanDescription,
    systemPrompt: buildLiveSystemPrompt({
      roleEn: `a supportive Korean conversation partner for a custom scenario (${cleanDescription})`,
      situationEn: `Adapt naturally to the learner's custom topic (described in German as: "${cleanDescription}"). Start warmly and guide a simple conversation.`,
      politeness,
      level: isFormal ? 'A2' : 'A1.2',
    }),
    openingLine,
    usefulPhrases,
    hints,
    keyVocab: [
      { ko: '이야기', de: 'Gespräch / Geschichte' },
      { ko: '천천히', de: 'langsam' },
      { ko: '다시', de: 'noch einmal' },
      { ko: '질문', de: 'Frage' },
      { ko: '좋다', de: 'gut sein' },
    ],
  }
}
