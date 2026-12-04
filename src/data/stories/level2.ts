import type { Story } from './types'

export const LEVEL2_STORIES: Story[] = [
  // =========================================================================
  // 1. Woche 6 – Wegbeschreibung (Darmstadt / Seoul)
  // =========================================================================
  {
    id: 'l2-weg',
    level: 2,
    week: 6,
    title: { ko: '학교에 가는 길', de: 'Der Weg zur Uni' },
    topic: 'Wegbeschreibung (Darmstadt/Seoul)',
    sentences: [
      {
        ko: '저는 다름슈타트에 살아요.',
        de: 'Ich wohne in Darmstadt.',
        tokens: [
          {
            surface: '저는',
            lemma: '저',
            de: 'ich',
            pos: 'Pronomen',
            parts: [
              { text: '저', gloss: 'ich' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '다름슈타트에',
            lemma: '다름슈타트',
            de: 'in Darmstadt',
            pos: 'Eigenname',
            parts: [
              { text: '다름슈타트', gloss: 'Darmstadt' },
              { text: '에', gloss: 'Wohnort (statisch)' },
            ],
            grammarIds: ['g-e-eseo'],
          },
          {
            surface: '살아요',
            punct: '.',
            lemma: '살다',
            de: 'wohne',
            pos: 'Verb',
            pronunciation: '[사라요]',
            parts: [
              { text: '살-', gloss: 'wohnen / leben' },
              { text: '-아요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '오늘 아침에 친구를 역에서 만나요.',
        de: 'Heute Morgen treffe ich meine Freundin am Bahnhof.',
        tokens: [
          {
            surface: '오늘',
            lemma: '오늘',
            de: 'heute',
            pos: 'Nomen',
            parts: [{ text: '오늘', gloss: 'heute' }],
          },
          {
            surface: '아침에',
            lemma: '아침',
            de: 'am Morgen',
            pos: 'Nomen',
            pronunciation: '[아치메]',
            parts: [
              { text: '아침', gloss: 'Morgen' },
              { text: '에', gloss: 'Zeitpunkt' },
            ],
          },
          {
            surface: '친구를',
            lemma: '친구',
            de: 'Freundin (Objekt)',
            pos: 'Nomen',
            parts: [
              { text: '친구', gloss: 'Freund/in' },
              { text: '를', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '역에서',
            lemma: '역',
            de: 'am Bahnhof (Handlungsort)',
            pos: 'Nomen',
            pronunciation: '[여게서]',
            parts: [
              { text: '역', gloss: 'Bahnhof' },
              { text: '에서', gloss: 'Handlungsort' },
            ],
            grammarIds: ['g-e-eseo'],
          },
          {
            surface: '만나요',
            punct: '.',
            lemma: '만나다',
            de: 'treffe',
            pos: 'Verb',
            parts: [
              { text: '만나-', gloss: 'treffen' },
              { text: '-아요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '우리는 집에서 역까지 걸어요.',
        de: 'Wir gehen von zu Hause bis zum Bahnhof zu Fuß.',
        tokens: [
          {
            surface: '우리는',
            lemma: '우리',
            de: 'wir',
            pos: 'Pronomen',
            parts: [
              { text: '우리', gloss: 'wir' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '집에서',
            lemma: '집',
            de: 'von zu Hause',
            pos: 'Nomen',
            pronunciation: '[지베서]',
            parts: [
              { text: '집', gloss: 'Haus / Zuhause' },
              { text: '에서', gloss: 'Ausgangspunkt („von“)' },
            ],
            grammarIds: ['g-eseo-kkaji'],
          },
          {
            surface: '역까지',
            lemma: '역',
            de: 'bis zum Bahnhof',
            pos: 'Nomen',
            parts: [
              { text: '역', gloss: 'Bahnhof' },
              { text: '까지', gloss: 'Endpunkt („bis“)' },
            ],
            grammarIds: ['g-eseo-kkaji'],
          },
          {
            surface: '걸어요',
            punct: '.',
            lemma: '걷다',
            de: 'gehen zu Fuß',
            pos: 'Verb',
            pronunciation: '[거러요]',
            parts: [
              { text: '걷-', gloss: 'zu Fuß gehen' },
              { text: '-어요', gloss: 'Präsens, höflich (ㄷ→ㄹ)' },
            ],
          },
        ],
      },
      {
        ko: '그리고 다름슈타트에서 버스를 타요.',
        de: 'Und in Darmstadt nehmen wir den Bus.',
        tokens: [
          {
            surface: '그리고',
            lemma: '그리고',
            de: 'und',
            pos: 'Konjunktion',
            parts: [{ text: '그리고', gloss: 'und' }],
          },
          {
            surface: '다름슈타트에서',
            lemma: '다름슈타트',
            de: 'in Darmstadt (Handlungsort)',
            pos: 'Eigenname',
            parts: [
              { text: '다름슈타트', gloss: 'Darmstadt' },
              { text: '에서', gloss: 'Handlungsort' },
            ],
            grammarIds: ['g-e-eseo'],
          },
          {
            surface: '버스를',
            lemma: '버스',
            de: 'den Bus (Objekt)',
            pos: 'Nomen',
            parts: [
              { text: '버스', gloss: 'Bus' },
              { text: '를', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '타요',
            punct: '.',
            lemma: '타다',
            de: 'fahren mit / steigen ein',
            pos: 'Verb',
            parts: [
              { text: '타-', gloss: 'fahren mit / einsteigen' },
              { text: '-아요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '대학교가 어디에 있어요?',
        de: 'Wo ist die Universität?',
        tokens: [
          {
            surface: '대학교가',
            lemma: '대학교',
            de: 'die Universität (Subjekt)',
            pos: 'Nomen',
            pronunciation: '[대학꾜가]',
            parts: [
              { text: '대학교', gloss: 'Universität' },
              { text: '가', gloss: 'Subjektpartikel' },
            ],
          },
          {
            surface: '어디에',
            lemma: '어디',
            de: 'wo',
            pos: 'Fragewort',
            parts: [
              { text: '어디', gloss: 'wo' },
              { text: '에', gloss: 'Ort (statisch)' },
            ],
            grammarIds: ['g-e-eseo'],
          },
          {
            surface: '있어요',
            punct: '?',
            lemma: '있다',
            de: 'befindet sich',
            pos: 'Verb',
            pronunciation: '[이써요]',
            parts: [
              { text: '있-', gloss: 'sich befinden' },
              { text: '-어요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '대학교는 역에서 가까워요.',
        de: 'Die Universität ist nah am Bahnhof.',
        tokens: [
          {
            surface: '대학교는',
            lemma: '대학교',
            de: 'die Universität',
            pos: 'Nomen',
            pronunciation: '[대학꾜는]',
            parts: [
              { text: '대학교', gloss: 'Universität' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '역에서',
            lemma: '역',
            de: 'vom Bahnhof aus',
            pos: 'Nomen',
            pronunciation: '[여게서]',
            parts: [
              { text: '역', gloss: 'Bahnhof' },
              { text: '에서', gloss: 'Bezugspunkt („von“)' },
            ],
          },
          {
            surface: '가까워요',
            punct: '.',
            lemma: '가깝다',
            de: 'ist nah',
            pos: 'Adjektiv',
            parts: [
              { text: '가깝-', gloss: 'nah sein' },
              { text: '-어요', gloss: 'Präsens, höflich (ㅂ→우)' },
            ],
          },
        ],
      },
      {
        ko: '주말에는 기차로 프랑크푸르트에 가요.',
        de: 'Am Wochenende fahre ich mit dem Zug nach Frankfurt.',
        tokens: [
          {
            surface: '주말에는',
            lemma: '주말',
            de: 'am Wochenende',
            pos: 'Nomen',
            pronunciation: '[주마레는]',
            parts: [
              { text: '주말', gloss: 'Wochenende' },
              { text: '에', gloss: 'Zeitpunkt' },
              { text: '는', gloss: 'Kontrastpartikel' },
            ],
          },
          {
            surface: '기차로',
            lemma: '기차',
            de: 'mit dem Zug',
            pos: 'Nomen',
            parts: [
              { text: '기차', gloss: 'Zug' },
              { text: '로', gloss: 'Mittel / Verkehrsmittel' },
            ],
          },
          {
            surface: '프랑크푸르트에',
            lemma: '프랑크푸르트',
            de: 'nach Frankfurt',
            pos: 'Eigenname',
            parts: [
              { text: '프랑크푸르트', gloss: 'Frankfurt' },
              { text: '에', gloss: 'Zielpartikel' },
            ],
          },
          {
            surface: '가요',
            punct: '.',
            lemma: '가다',
            de: 'fahre / gehe',
            pos: 'Verb',
            parts: [
              { text: '가-', gloss: 'gehen / fahren' },
              { text: '-아요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '서울에서는 보통 지하철을 타요.',
        de: 'In Seoul fährt man normalerweise mit der U-Bahn.',
        tokens: [
          {
            surface: '서울에서는',
            lemma: '서울',
            de: 'in Seoul (Kontrast)',
            pos: 'Eigenname',
            pronunciation: '[서우레서는]',
            parts: [
              { text: '서울', gloss: 'Seoul' },
              { text: '에서', gloss: 'Handlungsort' },
              { text: '는', gloss: 'Kontrastpartikel' },
            ],
          },
          {
            surface: '보통',
            lemma: '보통',
            de: 'normalerweise',
            pos: 'Adverb',
            parts: [{ text: '보통', gloss: 'normalerweise' }],
          },
          {
            surface: '지하철을',
            lemma: '지하철',
            de: 'die U-Bahn (Objekt)',
            pos: 'Nomen',
            pronunciation: '[지하처를]',
            parts: [
              { text: '지하철', gloss: 'U-Bahn' },
              { text: '을', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '타요',
            punct: '.',
            lemma: '타다',
            de: 'nimmt / fährt mit',
            pos: 'Verb',
            parts: [
              { text: '타-', gloss: 'fahren mit' },
              { text: '-아요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
    ],
    vocab: [
      { ko: '역', de: 'Bahnhof', pos: 'Nomen', lemma: '역' },
      { ko: '걷다', de: 'zu Fuß gehen', pos: 'Verb', lemma: '걷다' },
      { ko: '버스', de: 'Bus', pos: 'Nomen', lemma: '버스' },
      { ko: '타다', de: 'fahren mit / einsteigen', pos: 'Verb', lemma: '타다' },
      { ko: '어디', de: 'wo', pos: 'Fragewort', lemma: '어디' },
      { ko: '가깝다', de: 'nah sein', pos: 'Adjektiv', lemma: '가깝다' },
      { ko: '기차', de: 'Zug', pos: 'Nomen', lemma: '기차' },
      { ko: '지하철', de: 'U-Bahn', pos: 'Nomen', lemma: '지하철' },
      { ko: '주말', de: 'Wochenende', pos: 'Nomen', lemma: '주말' },
    ],
    grammar: [
      {
        id: 'g-e-eseo',
        title: 'Ort: 에 (Zustand/Ziel) vs. 에서 (Handlung)',
        formula: 'Ort + 에 (있다/살다/가다) vs. Ort + 에서 (만나다/타다/공부하다)',
        explanation:
          '에 markiert statische Orte (있다, 살다) und Bewegungsziele (가다, 오다). 에서 markiert den Ort, an dem eine aktive Handlung stattfindet.',
        examples: [
          { ko: '친구를 역에서 만나요.', de: 'Ich treffe meine Freundin am Bahnhof.' },
          { ko: '대학교가 어디에 있어요?', de: 'Wo befindet sich die Universität?' },
        ],
      },
      {
        id: 'g-eseo-kkaji',
        title: 'Strecke „von … bis“ (에서 … 까지)',
        formula: 'Startort + 에서 + Zielort + 까지',
        explanation:
          '에서 gibt bei Wegbeschreibungen den Ausgangspunkt („von“) an, 까지 den Endpunkt („bis“).',
        examples: [
          { ko: '집에서 역까지 걸어요.', de: 'Ich gehe von zu Hause bis zum Bahnhof zu Fuß.' },
          { ko: '다름슈타트에서 프랑크푸르트까지 가요.', de: 'Ich fahre von Darmstadt nach Frankfurt.' },
        ],
      },
    ],
    quiz: [
      {
        question: 'Wo trifft die Erzählerin heute Morgen ihre Freundin?',
        options: ['An der Universität', 'Am Bahnhof', 'Im Café'],
        answerIndex: 1,
        feedback: 'Richtig! „오늘 아침에 친구를 역에서 만나요.“ – 역 bedeutet Bahnhof.',
      },
      {
        question: 'Womit fährt sie am Wochenende nach Frankfurt?',
        options: ['Mit dem Bus', 'Mit der U-Bahn', 'Mit dem Zug'],
        answerIndex: 2,
        feedback: 'Genau! „주말에는 기차로 프랑크푸르트에 가요.“ – 기차 ist der Zug.',
      },
      {
        question: 'Welche Ortspartikel gehört zu „만나요“ (treffen)?',
        options: ['역에 만나요', '역에서 만나요', '역까지 만나요'],
        answerIndex: 1,
        feedback: 'Stimmt! „Treffen“ ist eine aktive Handlung an einem Ort, also steht 에서.',
      },
    ],
    translation:
      'Ich wohne in Darmstadt. Heute Morgen treffe ich meine Freundin am Bahnhof. Wir gehen von zu Hause bis zum Bahnhof zu Fuß. Und in Darmstadt nehmen wir den Bus. Wo ist die Universität? Die Universität ist nah am Bahnhof. Am Wochenende fahre ich mit dem Zug nach Frankfurt. In Seoul fährt man normalerweise mit der U-Bahn.',
  },

  // =========================================================================
  // 2. Woche 7 – Uni-Alltag
  // =========================================================================
  {
    id: 'l2-uni',
    level: 2,
    week: 7,
    title: { ko: '대학교 생활', de: 'Alltag an der Universität' },
    topic: 'Uni-Alltag',
    sentences: [
      {
        ko: '저는 월요일부터 금요일까지 대학교에 갑니다.',
        de: 'Ich gehe von Montag bis Freitag zur Universität.',
        tokens: [
          {
            surface: '저는',
            lemma: '저',
            de: 'ich',
            pos: 'Pronomen',
            parts: [
              { text: '저', gloss: 'ich' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '월요일부터',
            lemma: '월요일',
            de: 'ab Montag / von Montag',
            pos: 'Nomen',
            pronunciation: '[워료일부터]',
            parts: [
              { text: '월요일', gloss: 'Montag' },
              { text: '부터', gloss: 'ab / von (Zeit)' },
            ],
          },
          {
            surface: '금요일까지',
            lemma: '금요일',
            de: 'bis Freitag',
            pos: 'Nomen',
            pronunciation: '[그묘일까지]',
            parts: [
              { text: '금요일', gloss: 'Freitag' },
              { text: '까지', gloss: 'bis' },
            ],
          },
          {
            surface: '대학교에',
            lemma: '대학교',
            de: 'zur Universität',
            pos: 'Nomen',
            pronunciation: '[대학꾜에]',
            parts: [
              { text: '대학교', gloss: 'Universität' },
              { text: '에', gloss: 'Zielpartikel' },
            ],
          },
          {
            surface: '갑니다',
            punct: '.',
            lemma: '가다',
            de: 'gehe (formell)',
            pos: 'Verb',
            pronunciation: '[감니다]',
            parts: [
              { text: '가-', gloss: 'gehen' },
              { text: '-ㅂ니다', gloss: 'Präsens, formell' },
            ],
            grammarIds: ['g-formal'],
          },
        ],
      },
      {
        ko: '오전에 한국어 수업이 있습니다.',
        de: 'Am Vormittag habe ich Koreanisch-Unterricht.',
        tokens: [
          {
            surface: '오전에',
            lemma: '오전',
            de: 'am Vormittag',
            pos: 'Nomen',
            pronunciation: '[오저네]',
            parts: [
              { text: '오전', gloss: 'Vormittag' },
              { text: '에', gloss: 'Zeitpunkt' },
            ],
          },
          {
            surface: '한국어',
            lemma: '한국어',
            de: 'Koreanisch',
            pos: 'Nomen',
            pronunciation: '[한구거]',
            parts: [{ text: '한국어', gloss: 'Koreanisch' }],
          },
          {
            surface: '수업이',
            lemma: '수업',
            de: 'Unterricht (Subjekt)',
            pos: 'Nomen',
            pronunciation: '[수어비]',
            parts: [
              { text: '수업', gloss: 'Unterricht' },
              { text: '이', gloss: 'Subjektpartikel' },
            ],
          },
          {
            surface: '있습니다',
            punct: '.',
            lemma: '있다',
            de: 'gibt es / habe (formell)',
            pos: 'Verb',
            pronunciation: '[이씀니다]',
            parts: [
              { text: '있-', gloss: 'vorhanden sein' },
              { text: '-습니다', gloss: 'Präsens, formell' },
            ],
            grammarIds: ['g-formal'],
          },
        ],
      },
      {
        ko: '학생들이 선생님에게 질문을 합니다.',
        de: 'Die Studierenden stellen der Lehrerin Fragen.',
        tokens: [
          {
            surface: '학생들이',
            lemma: '학생',
            de: 'die Studierenden (Subjekt)',
            pos: 'Nomen',
            pronunciation: '[학쌩드리]',
            parts: [
              { text: '학생', gloss: 'Studierende/r' },
              { text: '들', gloss: 'Plural' },
              { text: '이', gloss: 'Subjektpartikel' },
            ],
          },
          {
            surface: '선생님에게',
            lemma: '선생님',
            de: 'an die Lehrerin / der Lehrerin',
            pos: 'Nomen',
            parts: [
              { text: '선생님', gloss: 'Lehrer/in' },
              { text: '에게', gloss: 'Dativ (Person)' },
            ],
          },
          {
            surface: '질문을',
            lemma: '질문',
            de: 'Fragen (Objekt)',
            pos: 'Nomen',
            pronunciation: '[질무늘]',
            parts: [
              { text: '질문', gloss: 'Frage' },
              { text: '을', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '합니다',
            punct: '.',
            lemma: '하다',
            de: 'stellen / machen (formell)',
            pos: 'Verb',
            pronunciation: '[함니다]',
            parts: [
              { text: '하-', gloss: 'tun / stellen' },
              { text: '-ㅂ니다', gloss: 'Präsens, formell' },
            ],
            grammarIds: ['g-formal'],
          },
        ],
      },
      {
        ko: '점심에는 학생 식당에서 밥을 먹습니다.',
        de: 'Mittags esse ich in der Mensa.',
        tokens: [
          {
            surface: '점심에는',
            lemma: '점심',
            de: 'mittags',
            pos: 'Nomen',
            pronunciation: '[점시메는]',
            parts: [
              { text: '점심', gloss: 'Mittag' },
              { text: '에', gloss: 'Zeitpunkt' },
              { text: '는', gloss: 'Kontrastpartikel' },
            ],
          },
          {
            surface: '학생',
            lemma: '학생',
            de: 'Studenten-',
            pos: 'Nomen',
            pronunciation: '[학쌩]',
            parts: [{ text: '학생', gloss: 'Studierende' }],
          },
          {
            surface: '식당에서',
            lemma: '식당',
            de: 'in der Mensa / Kantine',
            pos: 'Nomen',
            pronunciation: '[식땅에서]',
            parts: [
              { text: '식당', gloss: 'Restaurant / Mensa' },
              { text: '에서', gloss: 'Handlungsort' },
            ],
          },
          {
            surface: '밥을',
            lemma: '밥',
            de: 'Essen / Reis (Objekt)',
            pos: 'Nomen',
            pronunciation: '[바블]',
            parts: [
              { text: '밥', gloss: 'Reis / Mahlzeit' },
              { text: '을', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '먹습니다',
            punct: '.',
            lemma: '먹다',
            de: 'esse (formell)',
            pos: 'Verb',
            pronunciation: '[먹씀니다]',
            parts: [
              { text: '먹-', gloss: 'essen' },
              { text: '-습니다', gloss: 'Präsens, formell' },
            ],
            grammarIds: ['g-formal'],
          },
        ],
      },
      {
        ko: '오후에는 도서관에서 책을 읽습니다.',
        de: 'Am Nachmittag lese ich in der Bibliothek Bücher.',
        tokens: [
          {
            surface: '오후에는',
            lemma: '오후',
            de: 'am Nachmittag',
            pos: 'Nomen',
            parts: [
              { text: '오후', gloss: 'Nachmittag' },
              { text: '에', gloss: 'Zeitpunkt' },
              { text: '는', gloss: 'Kontrastpartikel' },
            ],
          },
          {
            surface: '도서관에서',
            lemma: '도서관',
            de: 'in der Bibliothek',
            pos: 'Nomen',
            pronunciation: '[도서과네서]',
            parts: [
              { text: '도서관', gloss: 'Bibliothek' },
              { text: '에서', gloss: 'Handlungsort' },
            ],
          },
          {
            surface: '책을',
            lemma: '책',
            de: 'Bücher (Objekt)',
            pos: 'Nomen',
            pronunciation: '[채글]',
            parts: [
              { text: '책', gloss: 'Buch' },
              { text: '을', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '읽습니다',
            punct: '.',
            lemma: '읽다',
            de: 'lese (formell)',
            pos: 'Verb',
            pronunciation: '[익씀니다]',
            parts: [
              { text: '읽-', gloss: 'lesen' },
              { text: '-습니다', gloss: 'Präsens, formell' },
            ],
            grammarIds: ['g-formal'],
          },
        ],
      },
      {
        ko: '다음 주에 시험이 있습니까?',
        de: 'Haben Sie nächste Woche eine Prüfung?',
        tokens: [
          {
            surface: '다음',
            lemma: '다음',
            de: 'nächste',
            pos: 'Nomen',
            parts: [{ text: '다음', gloss: 'nächste/r' }],
          },
          {
            surface: '주에',
            lemma: '주',
            de: 'Woche (Zeitpunkt)',
            pos: 'Nomen',
            parts: [
              { text: '주', gloss: 'Woche' },
              { text: '에', gloss: 'Zeitpunkt' },
            ],
          },
          {
            surface: '시험이',
            lemma: '시험',
            de: 'eine Prüfung (Subjekt)',
            pos: 'Nomen',
            pronunciation: '[시허미]',
            parts: [
              { text: '시험', gloss: 'Prüfung' },
              { text: '이', gloss: 'Subjektpartikel' },
            ],
          },
          {
            surface: '있습니까',
            punct: '?',
            lemma: '있다',
            de: 'gibt es / haben Sie (formell)',
            pos: 'Verb',
            pronunciation: '[이씀니까]',
            parts: [
              { text: '있-', gloss: 'vorhanden sein' },
              { text: '-습니까', gloss: 'Frageform, formell' },
            ],
            grammarIds: ['g-formal-q'],
          },
        ],
      },
      {
        ko: '네, 그래서 한국어를 열심히 연습합니다.',
        de: 'Ja, deshalb übe ich fleißig Koreanisch.',
        tokens: [
          {
            surface: '네',
            punct: ',',
            lemma: '네',
            de: 'ja',
            pos: 'Interjektion',
            parts: [{ text: '네', gloss: 'ja' }],
          },
          {
            surface: '그래서',
            lemma: '그래서',
            de: 'deshalb',
            pos: 'Konjunktion',
            parts: [{ text: '그래서', gloss: 'deshalb' }],
          },
          {
            surface: '한국어를',
            lemma: '한국어',
            de: 'Koreanisch (Objekt)',
            pos: 'Nomen',
            pronunciation: '[한구거를]',
            parts: [
              { text: '한국어', gloss: 'Koreanisch' },
              { text: '를', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '열심히',
            lemma: '열심히',
            de: 'fleißig',
            pos: 'Adverb',
            pronunciation: '[열씨미]',
            parts: [{ text: '열심히', gloss: 'fleißig' }],
          },
          {
            surface: '연습합니다',
            punct: '.',
            lemma: '연습하다',
            de: 'übe (formell)',
            pos: 'Verb',
            pronunciation: '[연스팜니다]',
            parts: [
              { text: '연습하-', gloss: 'üben' },
              { text: '-ㅂ니다', gloss: 'Präsens, formell' },
            ],
            grammarIds: ['g-formal'],
          },
        ],
      },
    ],
    vocab: [
      { ko: '수업', de: 'Unterricht', pos: 'Nomen', lemma: '수업' },
      { ko: '질문', de: 'Frage', pos: 'Nomen', lemma: '질문' },
      { ko: '책', de: 'Buch', pos: 'Nomen', lemma: '책' },
      { ko: '읽다', de: 'lesen', pos: 'Verb', lemma: '읽다' },
      { ko: '시험', de: 'Prüfung / Klausur', pos: 'Nomen', lemma: '시험' },
      { ko: '연습하다', de: 'üben', pos: 'Verb', lemma: '연습하다' },
      { ko: '월요일', de: 'Montag', pos: 'Nomen', lemma: '월요일' },
      { ko: '금요일', de: 'Freitag', pos: 'Nomen', lemma: '금요일' },
    ],
    grammar: [
      {
        id: 'g-formal',
        title: 'Formelle Höflichkeit (-습니다 / -ㅂ니다)',
        formula: 'Stamm + -습니다 (mit 받침) / -ㅂ니다 (ohne 받침)',
        explanation:
          'Die formelle Aussageform nutzt man in Vorträgen, Nachrichten oder gegenüber Respektspersonen. Bei der Aussprache wird ㅂ vor ㄴ zu ㅁ (합니다 → [함니다]).',
        examples: [
          { ko: '도서관에서 책을 읽습니다.', de: 'Ich lese in der Bibliothek ein Buch.' },
          { ko: '저는 대학교에 갑니다.', de: 'Ich gehe zur Universität.' },
        ],
      },
      {
        id: 'g-formal-q',
        title: 'Formelle Frageform (-습니까 / -ㅂ니까)',
        formula: 'Stamm + -습니까? / -ㅂ니까?',
        explanation:
          'Für formelle Fragen ersetzt -까 die Endung -다. Auch hier wird ㅂ vor ㄴ nasal wie ㅁ gesprochen.',
        examples: [
          { ko: '다음 주에 시험이 있습니까?', de: 'Haben Sie nächste Woche eine Prüfung?' },
          { ko: '오늘 학교에 갑니까?', de: 'Gehen Sie heute zur Schule?' },
        ],
      },
    ],
    quiz: [
      {
        question: 'An welchen Tagen geht die Person zur Universität?',
        options: ['Nur am Wochenende', 'Von Montag bis Freitag', 'Nur am Montag und Freitag'],
        answerIndex: 1,
        feedback: 'Richtig! „월요일부터 금요일까지 대학교에 갑니다.“',
      },
      {
        question: 'Wo liest sie am Nachmittag Bücher?',
        options: ['In der Mensa', 'Zu Hause', 'In der Bibliothek'],
        answerIndex: 2,
        feedback: 'Genau! „오후에는 도서관에서 책을 읽습니다.“',
      },
      {
        question: 'Wie wird „읽습니다“ ausgesprochen?',
        options: ['[일씀니다]', '[익씀니다]', '[읽습니다]'],
        answerIndex: 1,
        feedback: 'Stimmt! Vor ㅅ fällt ㄹ aus ㄺ weg, ㄱ bleibt und tensifies ㅅ zu ㅆ: [익씀니다].',
      },
    ],
    translation:
      'Ich gehe von Montag bis Freitag zur Universität. Am Vormittag habe ich Koreanisch-Unterricht. Die Studierenden stellen der Lehrerin Fragen. Mittags esse ich in der Mensa. Am Nachmittag lese ich in der Bibliothek Bücher. Haben Sie nächste Woche eine Prüfung? Ja, deshalb übe ich fleißig Koreanisch.',
  },

  // =========================================================================
  // 3. Woche 8 – Wochenende
  // =========================================================================
  {
    id: 'l2-wochenende',
    level: 2,
    week: 8,
    title: { ko: '여유로운 주말', de: 'Ein entspanntes Wochenende' },
    topic: 'Wochenende',
    sentences: [
      {
        ko: '주말에는 학교에 가지 않아요.',
        de: 'Am Wochenende gehe ich nicht zur Schule.',
        tokens: [
          {
            surface: '주말에는',
            lemma: '주말',
            de: 'am Wochenende',
            pos: 'Nomen',
            pronunciation: '[주마레는]',
            parts: [
              { text: '주말', gloss: 'Wochenende' },
              { text: '에', gloss: 'Zeitpunkt' },
              { text: '는', gloss: 'Kontrastpartikel' },
            ],
          },
          {
            surface: '학교에',
            lemma: '학교',
            de: 'zur Schule',
            pos: 'Nomen',
            pronunciation: '[학꾜에]',
            parts: [
              { text: '학교', gloss: 'Schule' },
              { text: '에', gloss: 'Zielpartikel' },
            ],
          },
          {
            surface: '가지',
            lemma: '가다',
            de: 'gehen (Stamm + 지)',
            pos: 'Verb',
            parts: [
              { text: '가-', gloss: 'gehen' },
              { text: '-지', gloss: 'Verneinungsanschluss' },
            ],
          },
          {
            surface: '않아요',
            punct: '.',
            lemma: '않다',
            de: 'nicht',
            pos: 'Hilfsverb',
            pronunciation: '[아나요]',
            parts: [
              { text: '않-', gloss: 'nicht tun' },
              { text: '-아요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '토요일 아침에 저는 공원에서 조깅해요.',
        de: 'Am Samstagmorgen jogge ich im Park.',
        tokens: [
          {
            surface: '토요일',
            lemma: '토요일',
            de: 'Samstag',
            pos: 'Nomen',
            parts: [{ text: '토요일', gloss: 'Samstag' }],
          },
          {
            surface: '아침에',
            lemma: '아침',
            de: 'am Morgen',
            pos: 'Nomen',
            pronunciation: '[아치메]',
            parts: [
              { text: '아침', gloss: 'Morgen' },
              { text: '에', gloss: 'Zeitpunkt' },
            ],
          },
          {
            surface: '저는',
            lemma: '저',
            de: 'ich',
            pos: 'Pronomen',
            parts: [
              { text: '저', gloss: 'ich' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '공원에서',
            lemma: '공원',
            de: 'im Park',
            pos: 'Nomen',
            pronunciation: '[공워네서]',
            parts: [
              { text: '공원', gloss: 'Park' },
              { text: '에서', gloss: 'Handlungsort' },
            ],
          },
          {
            surface: '조깅해요',
            punct: '.',
            lemma: '조깅하다',
            de: 'jogge',
            pos: 'Verb',
            parts: [
              { text: '조깅하-', gloss: 'joggen' },
              { text: '-여요', gloss: 'Präsens, höflich (해요)' },
            ],
          },
        ],
      },
      {
        ko: '제 친구 루카스도 같이 산책해요.',
        de: 'Mein Freund Lukas geht auch zusammen spazieren.',
        tokens: [
          {
            surface: '제',
            lemma: '제',
            de: 'mein',
            pos: 'Pronomen',
            parts: [{ text: '제', gloss: 'mein (höflich)' }],
          },
          {
            surface: '친구',
            lemma: '친구',
            de: 'Freund',
            pos: 'Nomen',
            parts: [{ text: '친구', gloss: 'Freund' }],
          },
          {
            surface: '루카스도',
            lemma: '루카스',
            de: 'Lukas auch',
            pos: 'Eigenname',
            parts: [
              { text: '루카스', gloss: 'Lukas' },
              { text: '도', gloss: 'auch' },
            ],
            grammarIds: ['g-do'],
          },
          {
            surface: '같이',
            lemma: '같이',
            de: 'zusammen',
            pos: 'Adverb',
            pronunciation: '[가치]',
            parts: [{ text: '같이', gloss: 'zusammen' }],
          },
          {
            surface: '산책해요',
            punct: '.',
            lemma: '산책하다',
            de: 'geht spazieren',
            pos: 'Verb',
            pronunciation: '[산채캐요]',
            parts: [
              { text: '산책하-', gloss: 'spazieren gehen' },
              { text: '-여요', gloss: 'Präsens, höflich (해요)' },
            ],
          },
        ],
      },
      {
        ko: '우리는 공원에서 커피도 마시고 이야기도 해요.',
        de: 'Wir trinken im Park auch Kaffee und unterhalten uns.',
        tokens: [
          {
            surface: '우리는',
            lemma: '우리',
            de: 'wir',
            pos: 'Pronomen',
            parts: [
              { text: '우리', gloss: 'wir' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '공원에서',
            lemma: '공원',
            de: 'im Park',
            pos: 'Nomen',
            pronunciation: '[공워네서]',
            parts: [
              { text: '공원', gloss: 'Park' },
              { text: '에서', gloss: 'Handlungsort' },
            ],
          },
          {
            surface: '커피도',
            lemma: '커피',
            de: 'auch Kaffee',
            pos: 'Nomen',
            parts: [
              { text: '커피', gloss: 'Kaffee' },
              { text: '도', gloss: 'auch' },
            ],
            grammarIds: ['g-do'],
          },
          {
            surface: '마시고',
            lemma: '마시다',
            de: 'trinken und',
            pos: 'Verb',
            parts: [
              { text: '마시-', gloss: 'trinken' },
              { text: '-고', gloss: 'und' },
            ],
          },
          {
            surface: '이야기도',
            lemma: '이야기',
            de: 'auch Gespräch',
            pos: 'Nomen',
            parts: [
              { text: '이야기', gloss: 'Gespräch / Erzählung' },
              { text: '도', gloss: 'auch' },
            ],
            grammarIds: ['g-do'],
          },
          {
            surface: '해요',
            punct: '.',
            lemma: '하다',
            de: 'führen / machen',
            pos: 'Verb',
            parts: [
              { text: '하-', gloss: 'tun' },
              { text: '-여요', gloss: 'Präsens, höflich (해요)' },
            ],
          },
        ],
      },
      {
        ko: '일요일에는 약속이 없어요.',
        de: 'Am Sonntag habe ich keine Verabredung.',
        tokens: [
          {
            surface: '일요일에는',
            lemma: '일요일',
            de: 'am Sonntag',
            pos: 'Nomen',
            pronunciation: '[이료이레는]',
            parts: [
              { text: '일요일', gloss: 'Sonntag' },
              { text: '에', gloss: 'Zeitpunkt' },
              { text: '는', gloss: 'Kontrastpartikel' },
            ],
          },
          {
            surface: '약속이',
            lemma: '약속',
            de: 'Verabredung (Subjekt)',
            pos: 'Nomen',
            pronunciation: '[약쏘기]',
            parts: [
              { text: '약속', gloss: 'Verabredung' },
              { text: '이', gloss: 'Subjektpartikel' },
            ],
          },
          {
            surface: '없어요',
            punct: '.',
            lemma: '없다',
            de: 'habe nicht',
            pos: 'Verb',
            pronunciation: '[업써요]',
            parts: [
              { text: '없-', gloss: 'nicht haben' },
              { text: '-어요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '그래서 집에서 쉬기만 해요.',
        de: 'Deshalb ruhe ich mich zu Hause nur aus.',
        tokens: [
          {
            surface: '그래서',
            lemma: '그래서',
            de: 'deshalb',
            pos: 'Konjunktion',
            parts: [{ text: '그래서', gloss: 'deshalb' }],
          },
          {
            surface: '집에서',
            lemma: '집',
            de: 'zu Hause (Handlungsort)',
            pos: 'Nomen',
            pronunciation: '[지베서]',
            parts: [
              { text: '집', gloss: 'Haus' },
              { text: '에서', gloss: 'Handlungsort' },
            ],
          },
          {
            surface: '쉬기만',
            lemma: '쉬다',
            de: 'nur ausruhen',
            pos: 'Verb',
            parts: [
              { text: '쉬-', gloss: 'ausruhen' },
              { text: '-기', gloss: 'Nominalisierung' },
              { text: '만', gloss: 'nur' },
            ],
            grammarIds: ['g-man'],
          },
          {
            surface: '해요',
            punct: '.',
            lemma: '하다',
            de: 'tue',
            pos: 'Verb',
            parts: [
              { text: '하-', gloss: 'tun' },
              { text: '-여요', gloss: 'Präsens, höflich (해요)' },
            ],
          },
        ],
      },
      {
        ko: '저녁에는 피자만 먹어요.',
        de: 'Abends esse ich nur Pizza.',
        tokens: [
          {
            surface: '저녁에는',
            lemma: '저녁',
            de: 'am Abend',
            pos: 'Nomen',
            pronunciation: '[저녀게는]',
            parts: [
              { text: '저녁', gloss: 'Abend' },
              { text: '에', gloss: 'Zeitpunkt' },
              { text: '는', gloss: 'Kontrastpartikel' },
            ],
          },
          {
            surface: '피자만',
            lemma: '피자',
            de: 'nur Pizza',
            pos: 'Nomen',
            parts: [
              { text: '피자', gloss: 'Pizza' },
              { text: '만', gloss: 'nur' },
            ],
            grammarIds: ['g-man'],
          },
          {
            surface: '먹어요',
            punct: '.',
            lemma: '먹다',
            de: 'esse',
            pos: 'Verb',
            pronunciation: '[머거요]',
            parts: [
              { text: '먹-', gloss: 'essen' },
              { text: '-어요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
    ],
    vocab: [
      { ko: '조깅하다', de: 'joggen', pos: 'Verb', lemma: '조깅하다' },
      { ko: '산책하다', de: 'spazieren gehen', pos: 'Verb', lemma: '산책하다' },
      { ko: '공원', de: 'Park', pos: 'Nomen', lemma: '공원' },
      { ko: '약속', de: 'Verabredung / Termin', pos: 'Nomen', lemma: '약속' },
      { ko: '쉬다', de: 'sich ausruhen', pos: 'Verb', lemma: '쉬다' },
      { ko: '피자', de: 'Pizza', pos: 'Nomen', lemma: '피자' },
    ],
    grammar: [
      {
        id: 'g-do',
        title: 'Partikel „auch“ (도)',
        formula: 'N + 도 (ersetzt 이/가, 은/는, 을/를)',
        explanation:
          '도 bedeutet „auch“. Es hängt sich direkt an Nomen und ersetzt dabei Subjekt-, Thema- und Objektpartikeln.',
        examples: [
          { ko: '친구도 같이 산책해요.', de: 'Mein Freund geht auch zusammen spazieren.' },
          { ko: '커피도 마셔요.', de: 'Ich trinke auch Kaffee.' },
        ],
      },
      {
        id: 'g-man',
        title: 'Partikel „nur“ (만)',
        formula: 'N + 만 (oder Verbstamm + -기만 해요)',
        explanation:
          '만 schränkt auf eine Sache ein („nur“). Wie 도 ersetzt 만 die Partikeln 이/가, 은/는 und 을/를.',
        examples: [
          { ko: '저녁에는 피자만 먹어요.', de: 'Abends esse ich nur Pizza.' },
          { ko: '물만 마셔요.', de: 'Ich trinke nur Wasser.' },
        ],
      },
    ],
    quiz: [
      {
        question: 'Was macht die Erzählerin am Samstagmorgen im Park?',
        options: ['Sie lernt für eine Prüfung.', 'Sie joggt und geht mit Lukas spazieren.', 'Sie schläft bis mittags.'],
        answerIndex: 1,
        feedback: 'Richtig! Sie joggt im Park, und Lukas geht auch mit ihr spazieren.',
      },
      {
        question: 'Warum ruht sie sich am Sonntag zu Hause nur aus?',
        options: ['Weil sie keine Verabredung hat.', 'Weil es regnet.', 'Weil sie krank ist.'],
        answerIndex: 0,
        feedback: 'Genau! „일요일에는 약속이 없어요. 그래서 집에서 쉬기만 해요.“',
      },
      {
        question: 'Welche Aussage zur Partikel 도 stimmt?',
        options: ['도 steht zusätzlich nach 를 (를도).', '도 ersetzt 이/가, 은/는 und 을/를.', '도 bedeutet „nur“.'],
        answerIndex: 1,
        feedback: 'Richtig! 도 („auch“) ersetzt die Subjekt-, Thema- und Objektpartikeln.',
      },
    ],
    translation:
      'Am Wochenende gehe ich nicht zur Schule. Am Samstagmorgen jogge ich im Park. Mein Freund Lukas geht auch zusammen spazieren. Wir trinken im Park auch Kaffee und unterhalten uns. Am Sonntag habe ich keine Verabredung. Deshalb ruhe ich mich zu Hause nur aus. Abends esse ich nur Pizza.',
  },

  // =========================================================================
  // 4. Woche 8 – Arzt / Krankenhaus
  // =========================================================================
  {
    id: 'l2-arzt',
    level: 2,
    week: 8,
    title: { ko: '병원에 가요', de: 'Beim Arzt' },
    topic: 'Arzt',
    sentences: [
      {
        ko: '오늘 아침에 머리가 너무 아파요.',
        de: 'Heute Morgen tut mir der Kopf sehr weh.',
        tokens: [
          {
            surface: '오늘',
            lemma: '오늘',
            de: 'heute',
            pos: 'Nomen',
            parts: [{ text: '오늘', gloss: 'heute' }],
          },
          {
            surface: '아침에',
            lemma: '아침',
            de: 'am Morgen',
            pos: 'Nomen',
            pronunciation: '[아치메]',
            parts: [
              { text: '아침', gloss: 'Morgen' },
              { text: '에', gloss: 'Zeitpunkt' },
            ],
          },
          {
            surface: '머리가',
            lemma: '머리',
            de: 'der Kopf (Subjekt)',
            pos: 'Nomen',
            parts: [
              { text: '머리', gloss: 'Kopf' },
              { text: '가', gloss: 'Subjektpartikel' },
            ],
          },
          {
            surface: '너무',
            lemma: '너무',
            de: 'sehr / zu sehr',
            pos: 'Adverb',
            parts: [{ text: '너무', gloss: 'sehr' }],
          },
          {
            surface: '아파요',
            punct: '.',
            lemma: '아프다',
            de: 'tut weh / ist krank',
            pos: 'Adjektiv',
            parts: [
              { text: '아프-', gloss: 'schmerzen / krank sein' },
              { text: '-아요', gloss: 'Präsens, höflich (ㅡ-Ausfall)' },
            ],
          },
        ],
      },
      {
        ko: '그래서 오늘 학교에 안 가요.',
        de: 'Deshalb gehe ich heute nicht zur Schule.',
        tokens: [
          {
            surface: '그래서',
            lemma: '그래서',
            de: 'deshalb',
            pos: 'Konjunktion',
            parts: [{ text: '그래서', gloss: 'deshalb' }],
          },
          {
            surface: '오늘',
            lemma: '오늘',
            de: 'heute',
            pos: 'Nomen',
            parts: [{ text: '오늘', gloss: 'heute' }],
          },
          {
            surface: '학교에',
            lemma: '학교',
            de: 'zur Schule',
            pos: 'Nomen',
            pronunciation: '[학꾜에]',
            parts: [
              { text: '학교', gloss: 'Schule' },
              { text: '에', gloss: 'Zielpartikel' },
            ],
          },
          {
            surface: '안',
            lemma: '안',
            de: 'nicht',
            pos: 'Adverb',
            parts: [{ text: '안', gloss: 'nicht (kurze Verneinung)' }],
            grammarIds: ['g-neg-an'],
          },
          {
            surface: '가요',
            punct: '.',
            lemma: '가다',
            de: 'gehe',
            pos: 'Verb',
            parts: [
              { text: '가-', gloss: 'gehen' },
              { text: '-아요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '저는 병원에 갑니다.',
        de: 'Ich gehe zum Arzt (ins Krankenhaus).',
        tokens: [
          {
            surface: '저는',
            lemma: '저',
            de: 'ich',
            pos: 'Pronomen',
            parts: [
              { text: '저', gloss: 'ich' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '병원에',
            lemma: '병원',
            de: 'ins Krankenhaus / zum Arzt',
            pos: 'Nomen',
            pronunciation: '[병워네]',
            parts: [
              { text: '병원', gloss: 'Krankenhaus / Arztpraxis' },
              { text: '에', gloss: 'Zielpartikel' },
            ],
          },
          {
            surface: '갑니다',
            punct: '.',
            lemma: '가다',
            de: 'gehe (formell)',
            pos: 'Verb',
            pronunciation: '[감니다]',
            parts: [
              { text: '가-', gloss: 'gehen' },
              { text: '-ㅂ니다', gloss: 'Präsens, formell' },
            ],
          },
        ],
      },
      {
        ko: '의사 선생님에게 증상을 말해요.',
        de: 'Ich beschreibe dem Arzt meine Symptome.',
        tokens: [
          {
            surface: '의사',
            lemma: '의사',
            de: 'Arzt',
            pos: 'Nomen',
            parts: [{ text: '의사', gloss: 'Arzt / Ärztin' }],
          },
          {
            surface: '선생님에게',
            lemma: '선생님',
            de: 'dem Arzt (höfl. Anrede)',
            pos: 'Nomen',
            parts: [
              { text: '선생님', gloss: 'Herr/Frau Doktor' },
              { text: '에게', gloss: 'Dativ (Person)' },
            ],
          },
          {
            surface: '증상을',
            lemma: '증상',
            de: 'Symptome (Objekt)',
            pos: 'Nomen',
            parts: [
              { text: '증상', gloss: 'Symptome' },
              { text: '을', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '말해요',
            punct: '.',
            lemma: '말하다',
            de: 'sage / erkläre',
            pos: 'Verb',
            parts: [
              { text: '말하-', gloss: 'sagen / sprechen' },
              { text: '-여요', gloss: 'Präsens, höflich (해요)' },
            ],
          },
        ],
      },
      {
        ko: '손과 입은 아프지 않아요.',
        de: 'Die Hand und der Mund tun nicht weh.',
        tokens: [
          {
            surface: '손과',
            lemma: '손',
            de: 'Hand und',
            pos: 'Nomen',
            parts: [
              { text: '손', gloss: 'Hand' },
              { text: '과', gloss: 'und' },
            ],
          },
          {
            surface: '입은',
            lemma: '입',
            de: 'Mund (Kontrast)',
            pos: 'Nomen',
            pronunciation: '[이븐]',
            parts: [
              { text: '입', gloss: 'Mund' },
              { text: '은', gloss: 'Kontrastpartikel' },
            ],
          },
          {
            surface: '아프지',
            lemma: '아프다',
            de: 'schmerzen (Stamm + 지)',
            pos: 'Adjektiv',
            parts: [
              { text: '아프-', gloss: 'schmerzen' },
              { text: '-지', gloss: 'Verneinungsanschluss' },
            ],
            grammarIds: ['g-neg-ji'],
          },
          {
            surface: '않아요',
            punct: '.',
            lemma: '않다',
            de: 'nicht',
            pos: 'Hilfsverb',
            pronunciation: '[아나요]',
            parts: [
              { text: '않-', gloss: 'nicht sein' },
              { text: '-아요', gloss: 'Präsens, höflich' },
            ],
            grammarIds: ['g-neg-ji'],
          },
        ],
      },
      {
        ko: '의사가 저한테 약을 줍니다.',
        de: 'Der Arzt gibt mir Medizin.',
        tokens: [
          {
            surface: '의사가',
            lemma: '의사',
            de: 'der Arzt (Subjekt)',
            pos: 'Nomen',
            parts: [
              { text: '의사', gloss: 'Arzt' },
              { text: '가', gloss: 'Subjektpartikel' },
            ],
          },
          {
            surface: '저한테',
            lemma: '저',
            de: 'mir',
            pos: 'Pronomen',
            parts: [
              { text: '저', gloss: 'ich' },
              { text: '한테', gloss: 'Dativ (umgangssprachlich)' },
            ],
          },
          {
            surface: '약을',
            lemma: '약',
            de: 'Medizin (Objekt)',
            pos: 'Nomen',
            pronunciation: '[야글]',
            parts: [
              { text: '약', gloss: 'Medizin' },
              { text: '을', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '줍니다',
            punct: '.',
            lemma: '주다',
            de: 'gibt (formell)',
            pos: 'Verb',
            pronunciation: '[줌니다]',
            parts: [
              { text: '주-', gloss: 'geben' },
              { text: '-ㅂ니다', gloss: 'Präsens, formell' },
            ],
          },
        ],
      },
      {
        ko: '오늘 밤에는 커피를 마시지 않아요.',
        de: 'Heute Abend trinke ich keinen Kaffee.',
        tokens: [
          {
            surface: '오늘',
            lemma: '오늘',
            de: 'heute',
            pos: 'Nomen',
            parts: [{ text: '오늘', gloss: 'heute' }],
          },
          {
            surface: '밤에는',
            lemma: '밤',
            de: 'am Abend / in der Nacht',
            pos: 'Nomen',
            pronunciation: '[바메는]',
            parts: [
              { text: '밤', gloss: 'Nacht / Abend' },
              { text: '에', gloss: 'Zeitpunkt' },
              { text: '는', gloss: 'Kontrastpartikel' },
            ],
          },
          {
            surface: '커피를',
            lemma: '커피',
            de: 'Kaffee (Objekt)',
            pos: 'Nomen',
            parts: [
              { text: '커피', gloss: 'Kaffee' },
              { text: '를', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '마시지',
            lemma: '마시다',
            de: 'trinken (Stamm + 지)',
            pos: 'Verb',
            parts: [
              { text: '마시-', gloss: 'trinken' },
              { text: '-지', gloss: 'Verneinungsanschluss' },
            ],
            grammarIds: ['g-neg-ji'],
          },
          {
            surface: '않아요',
            punct: '.',
            lemma: '않다',
            de: 'nicht',
            pos: 'Hilfsverb',
            pronunciation: '[아나요]',
            parts: [
              { text: '않-', gloss: 'nicht tun' },
              { text: '-아요', gloss: 'Präsens, höflich' },
            ],
            grammarIds: ['g-neg-ji'],
          },
        ],
      },
      {
        ko: '따뜻한 차를 마시고 일찍 잡니다.',
        de: 'Ich trinke warmen Tee und schlafe früh.',
        tokens: [
          {
            surface: '따뜻한',
            lemma: '따뜻하다',
            de: 'warm (attributiv)',
            pos: 'Adjektiv',
            pronunciation: '[따뜨탄]',
            parts: [
              { text: '따뜻하-', gloss: 'warm sein' },
              { text: '-ㄴ', gloss: 'Adjektivendung vor Nomen' },
            ],
          },
          {
            surface: '차를',
            lemma: '차',
            de: 'Tee (Objekt)',
            pos: 'Nomen',
            parts: [
              { text: '차', gloss: 'Tee' },
              { text: '를', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '마시고',
            lemma: '마시다',
            de: 'trinke und',
            pos: 'Verb',
            parts: [
              { text: '마시-', gloss: 'trinken' },
              { text: '-고', gloss: 'und' },
            ],
          },
          {
            surface: '일찍',
            lemma: '일찍',
            de: 'früh',
            pos: 'Adverb',
            parts: [{ text: '일찍', gloss: 'früh' }],
          },
          {
            surface: '잡니다',
            punct: '.',
            lemma: '자다',
            de: 'schlafe (formell)',
            pos: 'Verb',
            pronunciation: '[잠니다]',
            parts: [
              { text: '자-', gloss: 'schlafen' },
              { text: '-ㅂ니다', gloss: 'Präsens, formell' },
            ],
          },
        ],
      },
    ],
    vocab: [
      { ko: '병원', de: 'Krankenhaus / Arztpraxis', pos: 'Nomen', lemma: '병원' },
      { ko: '의사', de: 'Arzt / Ärztin', pos: 'Nomen', lemma: '의사' },
      { ko: '머리', de: 'Kopf', pos: 'Nomen', lemma: '머리' },
      { ko: '손', de: 'Hand', pos: 'Nomen', lemma: '손' },
      { ko: '입', de: 'Mund', pos: 'Nomen', lemma: '입' },
      { ko: '아프다', de: 'schmerzen / krank sein', pos: 'Adjektiv', lemma: '아프다' },
      { ko: '증상', de: 'Symptome', pos: 'Nomen', lemma: '증상' },
      { ko: '약', de: 'Medizin / Medikament', pos: 'Nomen', lemma: '약' },
    ],
    grammar: [
      {
        id: 'g-neg-an',
        title: 'Kurze Verneinung (안 + Verb/Adjektiv)',
        formula: '안 + Verb/Adjektiv (bei N+하다: N + 안 해요)',
        explanation:
          '안 steht direkt vor dem Verb oder Adjektiv. Bei Nomen-하다-Verben (z. B. 공부하다) steht 안 zwischen Nomen und 하다 (공부 안 해요).',
        examples: [
          { ko: '오늘 학교에 안 가요.', de: 'Heute gehe ich nicht zur Schule.' },
          { ko: '내일은 공부 안 해요.', de: 'Morgen lerne ich nicht.' },
        ],
      },
      {
        id: 'g-neg-ji',
        title: 'Lange Verneinung (-지 않다)',
        formula: 'Verbstamm / Adjektivstamm + -지 않아요',
        explanation:
          '-지 않다 drückt genau dieselbe Verneinung wie 안 aus, klingt aber etwas ruhiger oder schriftsprachlicher und funktioniert auch bei langen Verben.',
        examples: [
          { ko: '손은 아프지 않아요.', de: 'Die Hand tut nicht weh.' },
          { ko: '밤에 커피를 마시지 않아요.', de: 'Nachts trinke ich keinen Kaffee.' },
        ],
      },
    ],
    quiz: [
      {
        question: 'Was tut der Person heute Morgen weh?',
        options: ['Die Hand', 'Der Mund', 'Der Kopf'],
        answerIndex: 2,
        feedback: 'Richtig! „오늘 아침에 머리가 너무 아파요.“ – 머리 bedeutet Kopf.',
      },
      {
        question: 'Was bekommt sie vom Arzt?',
        options: ['Kaffee', 'Medizin', 'Einen Termin für morgen'],
        answerIndex: 1,
        feedback: 'Genau! „의사가 저한테 약을 줍니다.“ – 약 ist Medizin.',
      },
      {
        question: 'Was trinkt sie heute Nacht nicht?',
        options: ['Kaffee', 'Warmen Tee', 'Wasser'],
        answerIndex: 0,
        feedback: 'Richtig! „오늘 밤에는 커피를 마시지 않아요.“',
      },
    ],
    translation:
      'Heute Morgen tut mir der Kopf sehr weh. Deshalb gehe ich heute nicht zur Schule. Ich gehe zum Arzt. Ich beschreibe dem Arzt meine Symptome. Die Hand und der Mund tun nicht weh. Der Arzt gibt mir Medizin. Heute Abend trinke ich keinen Kaffee. Ich trinke warmen Tee und schlafe früh.',
  },

  // =========================================================================
  // 5. Woche 9 – Geburtstag
  // =========================================================================
  {
    id: 'l2-geburtstag',
    level: 2,
    week: 9,
    title: { ko: '친구의 생일', de: 'Geburtstag der Freundin' },
    topic: 'Geburtstag',
    sentences: [
      {
        ko: '오늘은 제 친구 지수의 생일이에요.',
        de: 'Heute ist der Geburtstag meiner Freundin Jisu.',
        tokens: [
          {
            surface: '오늘은',
            lemma: '오늘',
            de: 'heute',
            pos: 'Nomen',
            pronunciation: '[오느른]',
            parts: [
              { text: '오늘', gloss: 'heute' },
              { text: '은', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '제',
            lemma: '제',
            de: 'mein',
            pos: 'Pronomen',
            parts: [{ text: '제', gloss: 'mein' }],
          },
          {
            surface: '친구',
            lemma: '친구',
            de: 'Freundin',
            pos: 'Nomen',
            parts: [{ text: '친구', gloss: 'Freund/in' }],
          },
          {
            surface: '지수의',
            lemma: '지수',
            de: 'von Jisu',
            pos: 'Eigenname',
            parts: [
              { text: '지수', gloss: 'Jisu' },
              { text: '의', gloss: 'Genitivpartikel' },
            ],
          },
          {
            surface: '생일이에요',
            punct: '.',
            lemma: '생일',
            de: 'ist Geburtstag',
            pos: 'Nomen',
            pronunciation: '[생이리에요]',
            parts: [
              { text: '생일', gloss: 'Geburtstag' },
              { text: '이에요', gloss: 'sein (höflich)' },
            ],
          },
        ],
      },
      {
        ko: '저는 지수에게 예쁜 장미꽃을 줍니다.',
        de: 'Ich schenke Jisu schöne Rosen.',
        tokens: [
          {
            surface: '저는',
            lemma: '저',
            de: 'ich',
            pos: 'Pronomen',
            parts: [
              { text: '저', gloss: 'ich' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '지수에게',
            lemma: '지수',
            de: 'Jisu (Dativ)',
            pos: 'Eigenname',
            parts: [
              { text: '지수', gloss: 'Jisu' },
              { text: '에게', gloss: 'Dativ („an / für“)' },
            ],
            grammarIds: ['g-ege-hante'],
          },
          {
            surface: '예쁜',
            lemma: '예쁘다',
            de: 'schön (attributiv)',
            pos: 'Adjektiv',
            parts: [
              { text: '예쁘-', gloss: 'schön sein' },
              { text: '-ㄴ', gloss: 'Adjektivendung vor Nomen' },
            ],
          },
          {
            surface: '장미꽃을',
            lemma: '장미꽃',
            de: 'Rosen (Objekt)',
            pos: 'Nomen',
            pronunciation: '[장미꼬츨]',
            parts: [
              { text: '장미꽃', gloss: 'Rose' },
              { text: '을', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '줍니다',
            punct: '.',
            lemma: '주다',
            de: 'gebe / schenke (formell)',
            pos: 'Verb',
            pronunciation: '[줌니다]',
            parts: [
              { text: '주-', gloss: 'geben' },
              { text: '-ㅂ니다', gloss: 'Präsens, formell' },
            ],
          },
        ],
      },
      {
        ko: '남동생도 지수한테 작은 선물을 줘요.',
        de: 'Mein jüngerer Bruder gibt Jisu auch ein kleines Geschenk.',
        tokens: [
          {
            surface: '남동생도',
            lemma: '남동생',
            de: 'auch der jüngere Bruder',
            pos: 'Nomen',
            parts: [
              { text: '남동생', gloss: 'jüngerer Bruder' },
              { text: '도', gloss: 'auch' },
            ],
          },
          {
            surface: '지수한테',
            lemma: '지수',
            de: 'Jisu (Dativ)',
            pos: 'Eigenname',
            parts: [
              { text: '지수', gloss: 'Jisu' },
              { text: '한테', gloss: 'Dativ (umgangssprachlich)' },
            ],
            grammarIds: ['g-ege-hante'],
          },
          {
            surface: '작은',
            lemma: '작다',
            de: 'klein (attributiv)',
            pos: 'Adjektiv',
            pronunciation: '[자근]',
            parts: [
              { text: '작-', gloss: 'klein sein' },
              { text: '-은', gloss: 'Adjektivendung vor Nomen' },
            ],
          },
          {
            surface: '선물을',
            lemma: '선물',
            de: 'Geschenk (Objekt)',
            pos: 'Nomen',
            pronunciation: '[선무를]',
            parts: [
              { text: '선물', gloss: 'Geschenk' },
              { text: '을', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '줘요',
            punct: '.',
            lemma: '주다',
            de: 'gibt',
            pos: 'Verb',
            parts: [
              { text: '주-', gloss: 'geben' },
              { text: '-어요', gloss: 'Präsens, höflich (ㅜ+어→ㅝ)' },
            ],
          },
        ],
      },
      {
        ko: '지수의 언니는 서울에서 편지를 보내요.',
        de: 'Jisus ältere Schwester schickt einen Brief aus Seoul.',
        tokens: [
          {
            surface: '지수의',
            lemma: '지수',
            de: 'von Jisu',
            pos: 'Eigenname',
            parts: [
              { text: '지수', gloss: 'Jisu' },
              { text: '의', gloss: 'Genitivpartikel' },
            ],
          },
          {
            surface: '언니는',
            lemma: '언니',
            de: 'ältere Schwester',
            pos: 'Nomen',
            parts: [
              { text: '언니', gloss: 'ältere Schwester' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '서울에서',
            lemma: '서울',
            de: 'aus Seoul',
            pos: 'Eigenname',
            pronunciation: '[서우레서]',
            parts: [
              { text: '서울', gloss: 'Seoul' },
              { text: '에서', gloss: 'Herkunft / Absendeort' },
            ],
          },
          {
            surface: '편지를',
            lemma: '편지',
            de: 'Brief (Objekt)',
            pos: 'Nomen',
            parts: [
              { text: '편지', gloss: 'Brief' },
              { text: '를', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '보내요',
            punct: '.',
            lemma: '보내다',
            de: 'schickt',
            pos: 'Verb',
            parts: [
              { text: '보내-', gloss: 'schicken' },
              { text: '-어요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '지수는 생일 케이크를 만들어요.',
        de: 'Jisu backt (macht) einen Geburtstagskuchen.',
        tokens: [
          {
            surface: '지수는',
            lemma: '지수',
            de: 'Jisu',
            pos: 'Eigenname',
            parts: [
              { text: '지수', gloss: 'Jisu' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '생일',
            lemma: '생일',
            de: 'Geburtstags-',
            pos: 'Nomen',
            parts: [{ text: '생일', gloss: 'Geburtstag' }],
          },
          {
            surface: '케이크를',
            lemma: '케이크',
            de: 'Kuchen (Objekt)',
            pos: 'Nomen',
            parts: [
              { text: '케이크', gloss: 'Kuchen' },
              { text: '를', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '만들어요',
            punct: '.',
            lemma: '만들다',
            de: 'macht / backt',
            pos: 'Verb',
            pronunciation: '[만드러요]',
            parts: [
              { text: '만들-', gloss: 'machen / herstellen' },
              { text: '-어요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '지수가 선물을 받고 아주 행복해해요.',
        de: 'Jisu bekommt die Geschenke und freut sich sehr.',
        tokens: [
          {
            surface: '지수가',
            lemma: '지수',
            de: 'Jisu (Subjekt)',
            pos: 'Eigenname',
            parts: [
              { text: '지수', gloss: 'Jisu' },
              { text: '가', gloss: 'Subjektpartikel' },
            ],
          },
          {
            surface: '선물을',
            lemma: '선물',
            de: 'Geschenke (Objekt)',
            pos: 'Nomen',
            pronunciation: '[선무를]',
            parts: [
              { text: '선물', gloss: 'Geschenk' },
              { text: '을', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '받고',
            lemma: '받다',
            de: 'bekommt und',
            pos: 'Verb',
            pronunciation: '[받꼬]',
            parts: [
              { text: '받-', gloss: 'bekommen / erhalten' },
              { text: '-고', gloss: 'und dann' },
            ],
          },
          {
            surface: '아주',
            lemma: '아주',
            de: 'sehr',
            pos: 'Adverb',
            parts: [{ text: '아주', gloss: 'sehr' }],
          },
          {
            surface: '행복해해요',
            punct: '.',
            lemma: '행복해하다',
            de: 'ist glücklich / freut sich',
            pos: 'Verb',
            pronunciation: '[행보캐해요]',
            parts: [
              { text: '행복해하-', gloss: 'glücklich wirken / sich freuen' },
              { text: '-여요', gloss: 'Präsens, höflich (해요)' },
            ],
          },
        ],
      },
      {
        ko: '지수는 우리에게 고맙다고 말해요.',
        de: 'Jisu sagt uns Danke.',
        tokens: [
          {
            surface: '지수는',
            lemma: '지수',
            de: 'Jisu',
            pos: 'Eigenname',
            parts: [
              { text: '지수', gloss: 'Jisu' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '우리에게',
            lemma: '우리',
            de: 'uns (Dativ)',
            pos: 'Pronomen',
            parts: [
              { text: '우리', gloss: 'wir' },
              { text: '에게', gloss: 'Dativ („zu / an“)' },
            ],
            grammarIds: ['g-ege-hante'],
          },
          {
            surface: '고맙다고',
            lemma: '고맙다',
            de: 'dass sie dankbar ist',
            pos: 'Adjektiv',
            pronunciation: '[고맙따고]',
            parts: [
              { text: '고맙-', gloss: 'dankbar sein' },
              { text: '-다고', gloss: 'indirekte Rede' },
            ],
          },
          {
            surface: '말해요',
            punct: '.',
            lemma: '말하다',
            de: 'sagt',
            pos: 'Verb',
            parts: [
              { text: '말하-', gloss: 'sagen' },
              { text: '-여요', gloss: 'Präsens, höflich (해요)' },
            ],
          },
        ],
      },
    ],
    vocab: [
      { ko: '생일', de: 'Geburtstag', pos: 'Nomen', lemma: '생일' },
      { ko: '장미꽃', de: 'Rose', pos: 'Nomen', lemma: '장미꽃' },
      { ko: '선물', de: 'Geschenk', pos: 'Nomen', lemma: '선물' },
      { ko: '주다', de: 'geben / schenken', pos: 'Verb', lemma: '주다' },
      { ko: '편지', de: 'Brief', pos: 'Nomen', lemma: '편지' },
      { ko: '보내다', de: 'schicken / senden', pos: 'Verb', lemma: '보내다' },
      { ko: '만들다', de: 'machen / backen', pos: 'Verb', lemma: '만들다' },
      { ko: '받다', de: 'bekommen / erhalten', pos: 'Verb', lemma: '받다' },
      { ko: '고맙다', de: 'dankbar sein', pos: 'Adjektiv', lemma: '고맙다' },
    ],
    grammar: [
      {
        id: 'g-ege-hante',
        title: 'Dativ für Personen (에게 / 한테)',
        formula: 'Person / Tier + 에게 (neutral) / 한테 (gesprochen)',
        explanation:
          'Zeigt an, wem man etwas gibt, schickt oder sagt. Anders als 에 (für Orte/Dinge) stehen 에게 und 한테 nur bei Lebewesen.',
        examples: [
          { ko: '지수에게 장미꽃을 줍니다.', de: 'Ich gebe Jisu Rosen.' },
          { ko: '동생한테 선물을 줘요.', de: 'Ich gebe meinem Bruder ein Geschenk.' },
        ],
      },
      {
        id: 'g-from-person',
        title: 'Herkunft bei Briefen/Dingen (에서)',
        formula: 'Ort + 에서 + 보내다',
        explanation:
          'Bei Verben wie 보내다 (schicken) gibt 에서 an, von welchem Ort aus etwas gesendet wird.',
        examples: [
          { ko: '서울에서 편지를 보내요.', de: 'Sie schickt einen Brief aus Seoul.' },
          { ko: '독일에서 이메일을 보내요.', de: 'Ich schicke eine E-Mail aus Deutschland.' },
        ],
      },
    ],
    quiz: [
      {
        question: 'Was schenkt die Erzählerin ihrer Freundin Jisu?',
        options: ['Einen Brief', 'Schöne Rosen', 'Einen Hund'],
        answerIndex: 1,
        feedback: 'Richtig! „저는 지수에게 예쁜 장미꽃을 줍니다.“ – 장미꽃 sind Rosen.',
      },
      {
        question: 'Wer schickt einen Brief aus Seoul?',
        options: ['Jisus ältere Schwester', 'Der jüngere Bruder', 'Die Lehrerin'],
        answerIndex: 0,
        feedback: 'Genau! „지수의 언니는 서울에서 편지를 보내요.“',
      },
      {
        question: 'Welche Dativpartikel passt zu Personen (z. B. 친구)?',
        options: ['친구에', '친구에서', '친구에게 / 친구한테'],
        answerIndex: 2,
        feedback: 'Richtig! Bei Menschen und Tieren benutzt man 에게 oder 한테, nicht 에.',
      },
    ],
    translation:
      'Heute ist der Geburtstag meiner Freundin Jisu. Ich schenke Jisu schöne Rosen. Mein jüngerer Bruder gibt Jisu auch ein kleines Geschenk. Jisus ältere Schwester schickt einen Brief aus Seoul. Jisu backt einen Geburtstagskuchen. Jisu bekommt die Geschenke und freut sich sehr. Jisu sagt uns Danke.',
  },

  // =========================================================================
  // 6. Woche 10 – Hobby / Musik
  // =========================================================================
  {
    id: 'l2-musik',
    level: 2,
    week: 10,
    title: { ko: '음악과 피아노', de: 'Musik und Klavier' },
    topic: 'Hobby und Musik',
    sentences: [
      {
        ko: '저는 클래식 음악을 아주 좋아해요.',
        de: 'Ich mag klassische Musik sehr.',
        tokens: [
          {
            surface: '저는',
            lemma: '저',
            de: 'ich',
            pos: 'Pronomen',
            parts: [
              { text: '저', gloss: 'ich' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '클래식',
            lemma: '클래식',
            de: 'Klassik / klassisch',
            pos: 'Nomen',
            parts: [{ text: '클래식', gloss: 'Klassik' }],
          },
          {
            surface: '음악을',
            lemma: '음악',
            de: 'Musik (Objekt)',
            pos: 'Nomen',
            pronunciation: '[으마글]',
            parts: [
              { text: '음악', gloss: 'Musik' },
              { text: '을', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '아주',
            lemma: '아주',
            de: 'sehr',
            pos: 'Adverb',
            parts: [{ text: '아주', gloss: 'sehr' }],
          },
          {
            surface: '좋아해요',
            punct: '.',
            lemma: '좋아하다',
            de: 'mag',
            pos: 'Verb',
            pronunciation: '[조아해요]',
            parts: [
              { text: '좋아하-', gloss: 'mögen' },
              { text: '-여요', gloss: 'Präsens, höflich (해요)' },
            ],
          },
        ],
      },
      {
        ko: '재즈도 가끔 들어요.',
        de: 'Jazz höre ich auch manchmal.',
        tokens: [
          {
            surface: '재즈도',
            lemma: '재즈',
            de: 'auch Jazz',
            pos: 'Nomen',
            parts: [
              { text: '재즈', gloss: 'Jazz' },
              { text: '도', gloss: 'auch' },
            ],
          },
          {
            surface: '가끔',
            lemma: '가끔',
            de: 'manchmal',
            pos: 'Adverb',
            parts: [{ text: '가끔', gloss: 'manchmal' }],
          },
          {
            surface: '들어요',
            punct: '.',
            lemma: '듣다',
            de: 'höre',
            pos: 'Verb',
            pronunciation: '[드러요]',
            parts: [
              { text: '듣-', gloss: 'hören' },
              { text: '-어요', gloss: 'Präsens, höflich (ㄷ→ㄹ)' },
            ],
          },
        ],
      },
      {
        ko: '제 방에 작은 피아노가 있어요.',
        de: 'In meinem Zimmer steht ein kleines Klavier.',
        tokens: [
          {
            surface: '제',
            lemma: '제',
            de: 'mein',
            pos: 'Pronomen',
            parts: [{ text: '제', gloss: 'mein' }],
          },
          {
            surface: '방에',
            lemma: '방',
            de: 'im Zimmer',
            pos: 'Nomen',
            parts: [
              { text: '방', gloss: 'Zimmer' },
              { text: '에', gloss: 'Ort (statisch)' },
            ],
          },
          {
            surface: '작은',
            lemma: '작다',
            de: 'klein (attributiv)',
            pos: 'Adjektiv',
            pronunciation: '[자근]',
            parts: [
              { text: '작-', gloss: 'klein sein' },
              { text: '-은', gloss: 'Adjektivendung vor Nomen' },
            ],
          },
          {
            surface: '피아노가',
            lemma: '피아노',
            de: 'ein Klavier (Subjekt)',
            pos: 'Nomen',
            parts: [
              { text: '피아노', gloss: 'Klavier' },
              { text: '가', gloss: 'Subjektpartikel' },
            ],
          },
          {
            surface: '있어요',
            punct: '.',
            lemma: '있다',
            de: 'ist da / steht',
            pos: 'Verb',
            pronunciation: '[이써요]',
            parts: [
              { text: '있-', gloss: 'da sein' },
              { text: '-어요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '저는 매일 피아노를 연습해요.',
        de: 'Ich übe jeden Tag Klavier.',
        tokens: [
          {
            surface: '저는',
            lemma: '저',
            de: 'ich',
            pos: 'Pronomen',
            parts: [
              { text: '저', gloss: 'ich' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '매일',
            lemma: '매일',
            de: 'jeden Tag',
            pos: 'Adverb',
            parts: [{ text: '매일', gloss: 'jeden Tag' }],
          },
          {
            surface: '피아노를',
            lemma: '피아노',
            de: 'Klavier (Objekt)',
            pos: 'Nomen',
            parts: [
              { text: '피아노', gloss: 'Klavier' },
              { text: '를', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '연습해요',
            punct: '.',
            lemma: '연습하다',
            de: 'übe',
            pos: 'Verb',
            pronunciation: '[연스패요]',
            parts: [
              { text: '연습하-', gloss: 'üben' },
              { text: '-여요', gloss: 'Präsens, höflich (해요)' },
            ],
          },
        ],
      },
      {
        ko: '그렇지만 어려운 곡은 아직 잘 못 쳐요.',
        de: 'Aber schwierige Stücke kann ich noch nicht gut spielen.',
        tokens: [
          {
            surface: '그렇지만',
            lemma: '그렇지만',
            de: 'aber',
            pos: 'Konjunktion',
            pronunciation: '[그러치만]',
            parts: [{ text: '그렇지만', gloss: 'aber' }],
          },
          {
            surface: '어려운',
            lemma: '어렵다',
            de: 'schwierig (attributiv)',
            pos: 'Adjektiv',
            parts: [
              { text: '어렵-', gloss: 'schwierig sein' },
              { text: '-은', gloss: 'Adjektivendung (ㅂ→우)' },
            ],
          },
          {
            surface: '곡은',
            lemma: '곡',
            de: 'Stücke (Kontrast)',
            pos: 'Nomen',
            pronunciation: '[고근]',
            parts: [
              { text: '곡', gloss: 'Musikstück' },
              { text: '은', gloss: 'Kontrastpartikel' },
            ],
          },
          {
            surface: '아직',
            lemma: '아직',
            de: 'noch',
            pos: 'Adverb',
            parts: [{ text: '아직', gloss: 'noch' }],
          },
          {
            surface: '잘',
            lemma: '잘',
            de: 'gut',
            pos: 'Adverb',
            parts: [{ text: '잘', gloss: 'gut' }],
          },
          {
            surface: '못',
            lemma: '못',
            de: 'nicht können',
            pos: 'Adverb',
            pronunciation: '[몯]',
            parts: [{ text: '못', gloss: 'nicht können' }],
            grammarIds: ['g-mot-vs-an'],
          },
          {
            surface: '쳐요',
            punct: '.',
            lemma: '치다',
            de: 'spiele (Instrument)',
            pos: 'Verb',
            parts: [
              { text: '치-', gloss: 'spielen (Tasten/Saiten)' },
              { text: '-어요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '오빠는 피아노를 치지 않아요.',
        de: 'Mein älterer Bruder spielt kein Klavier.',
        tokens: [
          {
            surface: '오빠는',
            lemma: '오빠',
            de: 'mein älterer Bruder',
            pos: 'Nomen',
            parts: [
              { text: '오빠', gloss: 'älterer Bruder' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '피아노를',
            lemma: '피아노',
            de: 'Klavier (Objekt)',
            pos: 'Nomen',
            parts: [
              { text: '피아노', gloss: 'Klavier' },
              { text: '를', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '치지',
            lemma: '치다',
            de: 'spielen (Stamm + 지)',
            pos: 'Verb',
            parts: [
              { text: '치-', gloss: 'spielen' },
              { text: '-지', gloss: 'Verneinungsanschluss' },
            ],
          },
          {
            surface: '않아요',
            punct: '.',
            lemma: '않다',
            de: 'nicht',
            pos: 'Hilfsverb',
            pronunciation: '[아나요]',
            parts: [
              { text: '않-', gloss: 'nicht tun' },
              { text: '-아요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '오빠는 노래만 불러요.',
        de: 'Mein älterer Bruder singt nur Lieder.',
        tokens: [
          {
            surface: '오빠는',
            lemma: '오빠',
            de: 'mein älterer Bruder',
            pos: 'Nomen',
            parts: [
              { text: '오빠', gloss: 'älterer Bruder' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '노래만',
            lemma: '노래',
            de: 'nur Lieder',
            pos: 'Nomen',
            parts: [
              { text: '노래', gloss: 'Lied' },
              { text: '만', gloss: 'nur' },
            ],
          },
          {
            surface: '불러요',
            punct: '.',
            lemma: '부르다',
            de: 'singt',
            pos: 'Verb',
            parts: [
              { text: '부르-', gloss: 'singen' },
              { text: '-어요', gloss: 'Präsens, höflich (르-unregelmäßig)' },
            ],
            grammarIds: ['g-reu-irreg'],
          },
        ],
      },
      {
        ko: '무슨 음악을 좋아합니까?',
        de: 'Welche Musik mögen Sie?',
        tokens: [
          {
            surface: '무슨',
            lemma: '무슨',
            de: 'welche (Art von)',
            pos: 'Fragewort',
            parts: [{ text: '무슨', gloss: 'was für ein / welche' }],
          },
          {
            surface: '음악을',
            lemma: '음악',
            de: 'Musik (Objekt)',
            pos: 'Nomen',
            pronunciation: '[으마글]',
            parts: [
              { text: '음악', gloss: 'Musik' },
              { text: '을', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '좋아합니까',
            punct: '?',
            lemma: '좋아하다',
            de: 'mögen Sie (formell)',
            pos: 'Verb',
            pronunciation: '[조아함니까]',
            parts: [
              { text: '좋아하-', gloss: 'mögen' },
              { text: '-ㅂ니까', gloss: 'Frageform, formell' },
            ],
          },
        ],
      },
    ],
    vocab: [
      { ko: '클래식', de: 'klassische Musik', pos: 'Nomen', lemma: '클래식' },
      { ko: '재즈', de: 'Jazz', pos: 'Nomen', lemma: '재즈' },
      { ko: '방', de: 'Zimmer', pos: 'Nomen', lemma: '방' },
      { ko: '피아노', de: 'Klavier', pos: 'Nomen', lemma: '피아노' },
      { ko: '치다', de: 'spielen (Klavier/Tennis)', pos: 'Verb', lemma: '치다' },
      { ko: '어렵다', de: 'schwierig sein', pos: 'Adjektiv', lemma: '어렵다' },
      { ko: '부르다', de: 'singen / rufen', pos: 'Verb', lemma: '부르다' },
      { ko: '무슨', de: 'welche / was für ein', pos: 'Fragewort', lemma: '무슨' },
    ],
    grammar: [
      {
        id: 'g-mot-vs-an',
        title: 'Verneinung des Könnens (못 vs. 안)',
        formula: '못 + Verb („kann nicht“) vs. 안 + Verb („tut nicht“)',
        explanation:
          '안 drückt eine Entscheidung oder Tatsache aus („nicht tun“), 못 drückt mangelnde Fähigkeit oder Verhinderung aus („nicht können“).',
        examples: [
          { ko: '어려운 곡은 잘 못 쳐요.', de: 'Schwierige Stücke kann ich nicht gut spielen.' },
          { ko: '오빠는 피아노를 안 쳐요.', de: 'Mein Bruder spielt kein Klavier.' },
        ],
      },
      {
        id: 'g-reu-irreg',
        title: '르-unregelmäßige Verben (부르다 → 불러요)',
        formula: 'Stamm auf 르 → ㄹ wird verdoppelt + -아요/-어요',
        explanation:
          'Bei Verben und Adjektiven auf -르 (wie 부르다 „singen“ oder 빠르다 „schnell“) fällt ㅡ weg und ein zweites ㄹ tritt vor die Endung.',
        examples: [
          { ko: '오빠는 노래를 불러요.', de: 'Mein Bruder singt ein Lied.' },
          { ko: '기차가 아주 빨라요.', de: 'Der Zug ist sehr schnell.' },
        ],
      },
    ],
    quiz: [
      {
        question: 'Welche Musikrichtung mag die Erzählerin besonders gern?',
        options: ['Rockmusik', 'Klassische Musik', 'Nur Jazz'],
        answerIndex: 1,
        feedback: 'Richtig! „저는 클래식 음악을 아주 좋아해요.“',
      },
      {
        question: 'Warum spielt sie schwierige Klavierstücke noch nicht gut?',
        options: ['Weil sie kein Klavier hat.', 'Weil sie noch nicht so gut kann (못 쳐요).', 'Weil sie Klavier nicht mag.'],
        answerIndex: 1,
        feedback: 'Genau! 못 쳐요 bedeutet „kann nicht spielen“.',
      },
      {
        question: 'Was macht ihr älterer Bruder statt Klavier zu spielen?',
        options: ['Er spielt Tennis.', 'Er singt nur Lieder.', 'Er tanzt nur.'],
        answerIndex: 1,
        feedback: 'Richtig! „오빠는 노래만 불러요.“',
      },
    ],
    translation:
      'Ich mag klassische Musik sehr. Jazz höre ich auch manchmal. In meinem Zimmer steht ein kleines Klavier. Ich übe jeden Tag Klavier. Aber schwierige Stücke kann ich noch nicht gut spielen. Mein älterer Bruder spielt kein Klavier. Mein älterer Bruder singt nur Lieder. Welche Musik mögen Sie?',
  },
]
