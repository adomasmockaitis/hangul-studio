import type { Story } from './types'

export const LEVEL3_STORIES: Story[] = [
  // =========================================================================
  // 1. Woche 11 – Gestern (Vergangenheit informell-höflich)
  // =========================================================================
  {
    id: 'l3-gestern',
    level: 3,
    week: 11,
    title: { ko: '어제 하루', de: 'Mein Tag gestern' },
    topic: 'Gestern (Vergangenheit)',
    sentences: [
      {
        ko: '어제는 수요일이었어요.',
        de: 'Gestern war Mittwoch.',
        tokens: [
          {
            surface: '어제는',
            lemma: '어제',
            de: 'gestern',
            pos: 'Nomen',
            parts: [
              { text: '어제', gloss: 'gestern (ohne 에)' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '수요일이었어요',
            punct: '.',
            lemma: '수요일',
            de: 'war Mittwoch',
            pos: 'Nomen',
            pronunciation: '[수요이리어써요]',
            parts: [
              { text: '수요일', gloss: 'Mittwoch' },
              { text: '이었어요', gloss: 'sein (Vergangenheit, mit 받침)' },
            ],
            grammarIds: ['g-past-ida'],
          },
        ],
      },
      {
        ko: '어제 날씨가 정말 좋았어요.',
        de: 'Gestern war das Wetter wirklich schön.',
        tokens: [
          {
            surface: '어제',
            lemma: '어제',
            de: 'gestern',
            pos: 'Nomen',
            parts: [{ text: '어제', gloss: 'gestern' }],
          },
          {
            surface: '날씨가',
            lemma: '날씨',
            de: 'das Wetter (Subjekt)',
            pos: 'Nomen',
            parts: [
              { text: '날씨', gloss: 'Wetter' },
              { text: '가', gloss: 'Subjektpartikel' },
            ],
          },
          {
            surface: '정말',
            lemma: '정말',
            de: 'wirklich',
            pos: 'Adverb',
            parts: [{ text: '정말', gloss: 'wirklich' }],
          },
          {
            surface: '좋았어요',
            punct: '.',
            lemma: '좋다',
            de: 'war gut / schön',
            pos: 'Adjektiv',
            pronunciation: '[조아써요]',
            parts: [
              { text: '좋-', gloss: 'gut sein' },
              { text: '-았어요', gloss: 'Vergangenheit, höflich' },
            ],
            grammarIds: ['g-past-polite'],
          },
        ],
      },
      {
        ko: '저는 오전부터 도서관에서 공부했어요.',
        de: 'Ich habe ab dem Vormittag in der Bibliothek gelernt.',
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
            surface: '오전부터',
            lemma: '오전',
            de: 'ab dem Vormittag',
            pos: 'Nomen',
            parts: [
              { text: '오전', gloss: 'Vormittag' },
              { text: '부터', gloss: 'ab / seit' },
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
            surface: '공부했어요',
            punct: '.',
            lemma: '공부하다',
            de: 'habe gelernt',
            pos: 'Verb',
            pronunciation: '[공부해써요]',
            parts: [
              { text: '공부하-', gloss: 'lernen' },
              { text: '-였어요', gloss: 'Vergangenheit, höflich (했어요)' },
            ],
            grammarIds: ['g-past-polite'],
          },
        ],
      },
      {
        ko: '점심에 친구를 만나서 같이 밥을 먹었어요.',
        de: 'Mittags habe ich eine Freundin getroffen und zusammen gegessen.',
        tokens: [
          {
            surface: '점심에',
            lemma: '점심',
            de: 'mittags',
            pos: 'Nomen',
            pronunciation: '[점시메]',
            parts: [
              { text: '점심', gloss: 'Mittag' },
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
            surface: '만나서',
            lemma: '만나다',
            de: 'getroffen und dann',
            pos: 'Verb',
            parts: [
              { text: '만나-', gloss: 'treffen' },
              { text: '-아서', gloss: 'zeitliche Abfolge' },
            ],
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
            surface: '밥을',
            lemma: '밥',
            de: 'Essen (Objekt)',
            pos: 'Nomen',
            pronunciation: '[바블]',
            parts: [
              { text: '밥', gloss: 'Reis / Essen' },
              { text: '을', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '먹었어요',
            punct: '.',
            lemma: '먹다',
            de: 'habe gegessen / haben gegessen',
            pos: 'Verb',
            pronunciation: '[머거써요]',
            parts: [
              { text: '먹-', gloss: 'essen' },
              { text: '-었어요', gloss: 'Vergangenheit, höflich' },
            ],
            grammarIds: ['g-past-polite'],
          },
        ],
      },
      {
        ko: '오후에는 카페에서 시원한 주스를 마셨어요.',
        de: 'Am Nachmittag habe ich im Café kühlen Saft getrunken.',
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
            surface: '카페에서',
            lemma: '카페',
            de: 'im Café',
            pos: 'Nomen',
            parts: [
              { text: '카페', gloss: 'Café' },
              { text: '에서', gloss: 'Handlungsort' },
            ],
          },
          {
            surface: '시원한',
            lemma: '시원하다',
            de: 'kühl (attributiv)',
            pos: 'Adjektiv',
            parts: [
              { text: '시원하-', gloss: 'kühl sein' },
              { text: '-ㄴ', gloss: 'Adjektivendung vor Nomen' },
            ],
          },
          {
            surface: '주스를',
            lemma: '주스',
            de: 'Saft (Objekt)',
            pos: 'Nomen',
            parts: [
              { text: '주스', gloss: 'Saft' },
              { text: '를', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '마셨어요',
            punct: '.',
            lemma: '마시다',
            de: 'habe getrunken',
            pos: 'Verb',
            pronunciation: '[마셔써요]',
            parts: [
              { text: '마시-', gloss: 'trinken' },
              { text: '-었어요', gloss: 'Vergangenheit, höflich (ㅣ+었→ㅕㅆ)' },
            ],
            grammarIds: ['g-past-polite'],
          },
        ],
      },
      {
        ko: '저녁에 집에 늦게 왔어요.',
        de: 'Abends bin ich spät nach Hause gekommen.',
        tokens: [
          {
            surface: '저녁에',
            lemma: '저녁',
            de: 'am Abend',
            pos: 'Nomen',
            pronunciation: '[저녀게]',
            parts: [
              { text: '저녁', gloss: 'Abend' },
              { text: '에', gloss: 'Zeitpunkt' },
            ],
          },
          {
            surface: '집에',
            lemma: '집',
            de: 'nach Hause',
            pos: 'Nomen',
            pronunciation: '[지베]',
            parts: [
              { text: '집', gloss: 'Haus' },
              { text: '에', gloss: 'Zielpartikel' },
            ],
          },
          {
            surface: '늦게',
            lemma: '늦다',
            de: 'spät',
            pos: 'Adverb',
            pronunciation: '[늗께]',
            parts: [
              { text: '늦-', gloss: 'spät sein' },
              { text: '-게', gloss: 'Adverbialendung' },
            ],
          },
          {
            surface: '왔어요',
            punct: '.',
            lemma: '오다',
            de: 'bin gekommen',
            pos: 'Verb',
            pronunciation: '[와써요]',
            parts: [
              { text: '오-', gloss: 'kommen' },
              { text: '-았어요', gloss: 'Vergangenheit, höflich (ㅗ+았→왔)' },
            ],
            grammarIds: ['g-past-polite'],
          },
        ],
      },
      {
        ko: '조금 피곤했지만 재미있었어요.',
        de: 'Es war ein wenig anstrengend (müde), aber es hat Spaß gemacht.',
        tokens: [
          {
            surface: '조금',
            lemma: '조금',
            de: 'ein wenig',
            pos: 'Adverb',
            parts: [{ text: '조금', gloss: 'ein wenig' }],
          },
          {
            surface: '피곤했지만',
            lemma: '피곤하다',
            de: 'war müde, aber',
            pos: 'Adjektiv',
            pronunciation: '[피곤해찌만]',
            parts: [
              { text: '피곤하-', gloss: 'müde sein' },
              { text: '-였-', gloss: 'Vergangenheit' },
              { text: '-지만', gloss: 'aber / obwohl' },
            ],
          },
          {
            surface: '재미있었어요',
            punct: '.',
            lemma: '재미있다',
            de: 'war spannend / schön',
            pos: 'Adjektiv',
            pronunciation: '[재미이써써요]',
            parts: [
              { text: '재미있-', gloss: 'interessant sein' },
              { text: '-었어요', gloss: 'Vergangenheit, höflich' },
            ],
            grammarIds: ['g-past-polite'],
          },
        ],
      },
    ],
    vocab: [
      { ko: '어제', de: 'gestern', pos: 'Nomen', lemma: '어제' },
      { ko: '수요일', de: 'Mittwoch', pos: 'Nomen', lemma: '수요일' },
      { ko: '주스', de: 'Saft', pos: 'Nomen', lemma: '주스' },
      { ko: '늦게', de: 'spät (Adverb)', pos: 'Adverb', lemma: '늦게' },
      { ko: '오다', de: 'kommen', pos: 'Verb', lemma: '오다' },
    ],
    grammar: [
      {
        id: 'g-past-polite',
        title: 'Vergangenheit – Höflich (-았어요 / -었어요 / -했어요)',
        formula: '아/오 → -았어요 · sonst → -었어요 · 하다 → 했어요',
        explanation:
          'Die Vergangenheit wird genau nach der Vokalharmonie wie das Präsens gebildet, nur mit dem Vergangenheitsmarker -ㅆ- vor -어요.',
        examples: [
          { ko: '어제 도서관에서 공부했어요.', de: 'Gestern habe ich in der Bibliothek gelernt.' },
          { ko: '친구와 밥을 먹었어요.', de: 'Ich habe mit einer Freundin gegessen.' },
        ],
      },
      {
        id: 'g-past-ida',
        title: 'Vergangenheit von 이다 (이었어요 / 였어요)',
        formula: 'N + 이었어요 (mit 받침) / 였어요 (ohne 받침)',
        explanation:
          '„War / waren“ bei Nomen bildet man mit 이었어요 (nach Konsonant) oder 였어요 (nach Vokal).',
        examples: [
          { ko: '어제는 수요일이었어요.', de: 'Gestern war Mittwoch.' },
          { ko: '어제는 제 생일이었어요.', de: 'Gestern war mein Geburtstag.' },
        ],
      },
    ],
    quiz: [
      {
        question: 'Welcher Wochentag war gestern?',
        options: ['Montag', 'Mittwoch', 'Freitag'],
        answerIndex: 1,
        feedback: 'Richtig! „어제는 수요일이었어요.“ – 수요일 ist Mittwoch.',
      },
      {
        question: 'Was hat die Person am Nachmittag im Café getrunken?',
        options: ['Kaffee', 'Kühlen Saft', 'Grünen Tee'],
        answerIndex: 1,
        feedback: 'Genau! „오후에는 카페에서 시원한 주스를 마셨어요.“',
      },
      {
        question: 'Wie lautet die Vergangenheitsform von „오다“ (kommen)?',
        options: ['오었어요', '왔어요', '오았어요'],
        answerIndex: 1,
        feedback: 'Richtig! ㅗ + 았어요 verschmilzt zu 왔어요.',
      },
    ],
    translation:
      'Gestern war Mittwoch. Gestern war das Wetter wirklich schön. Ich habe ab dem Vormittag in der Bibliothek gelernt. Mittags habe ich eine Freundin getroffen und zusammen gegessen. Am Nachmittag habe ich im Café kühlen Saft getrunken. Abends bin ich spät nach Hause gekommen. Ich war ein wenig müde, aber es hat Spaß gemacht.',
  },

  // =========================================================================
  // 2. Woche 12 – Urlaub (Formelle Vergangenheit)
  // =========================================================================
  {
    id: 'l3-urlaub',
    level: 3,
    week: 12,
    title: { ko: '여름 서울 여행', de: 'Sommerreise nach Seoul' },
    topic: 'Urlaub (Vergangenheit formell)',
    sentences: [
      {
        ko: '지난 여름에 저는 한국에 갔습니다.',
        de: 'Im letzten Sommer bin ich nach Korea gereist.',
        tokens: [
          {
            surface: '지난',
            lemma: '지나다',
            de: 'letzte/r (vergangen)',
            pos: 'Adjektiv',
            parts: [{ text: '지난', gloss: 'vergangen / letzte' }],
          },
          {
            surface: '여름에',
            lemma: '여름',
            de: 'im Sommer',
            pos: 'Nomen',
            pronunciation: '[여르메]',
            parts: [
              { text: '여름', gloss: 'Sommer' },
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
            surface: '한국에',
            lemma: '한국',
            de: 'nach Korea',
            pos: 'Nomen',
            pronunciation: '[한구게]',
            parts: [
              { text: '한국', gloss: 'Korea' },
              { text: '에', gloss: 'Zielpartikel' },
            ],
          },
          {
            surface: '갔습니다',
            punct: '.',
            lemma: '가다',
            de: 'bin gereist / gegangen (formell)',
            pos: 'Verb',
            pronunciation: '[가씀니다]',
            parts: [
              { text: '가-', gloss: 'gehen / fahren' },
              { text: '-았-', gloss: 'Vergangenheit' },
              { text: '-습니다', gloss: 'formell' },
            ],
            grammarIds: ['g-past-formal'],
          },
        ],
      },
      {
        ko: '서울의 큰 호텔에서 지냈습니다.',
        de: 'Ich habe in einem großen Hotel in Seoul gewohnt.',
        tokens: [
          {
            surface: '서울의',
            lemma: '서울',
            de: 'von Seoul',
            pos: 'Eigenname',
            pronunciation: '[서우릐]',
            parts: [
              { text: '서울', gloss: 'Seoul' },
              { text: '의', gloss: 'Genitivpartikel' },
            ],
          },
          {
            surface: '큰',
            lemma: '크다',
            de: 'groß (attributiv)',
            pos: 'Adjektiv',
            parts: [
              { text: '크-', gloss: 'groß sein' },
              { text: '-ㄴ', gloss: 'Adjektivendung vor Nomen' },
            ],
          },
          {
            surface: '호텔에서',
            lemma: '호텔',
            de: 'im Hotel',
            pos: 'Nomen',
            pronunciation: '[호테레서]',
            parts: [
              { text: '호텔', gloss: 'Hotel' },
              { text: '에서', gloss: 'Handlungsort' },
            ],
          },
          {
            surface: '지냈습니다',
            punct: '.',
            lemma: '지내다',
            de: 'habe verbracht / gewohnt (formell)',
            pos: 'Verb',
            pronunciation: '[지내씀니다]',
            parts: [
              { text: '지내-', gloss: 'Zeit verbringen / wohnen' },
              { text: '-ㅆ-', gloss: 'Vergangenheit' },
              { text: '-습니다', gloss: 'formell' },
            ],
            grammarIds: ['g-past-formal'],
          },
        ],
      },
      {
        ko: '날씨가 조금 더웠지만 정말 좋았습니다.',
        de: 'Das Wetter war etwas heiß, aber wirklich schön.',
        tokens: [
          {
            surface: '날씨가',
            lemma: '날씨',
            de: 'das Wetter (Subjekt)',
            pos: 'Nomen',
            parts: [
              { text: '날씨', gloss: 'Wetter' },
              { text: '가', gloss: 'Subjektpartikel' },
            ],
          },
          {
            surface: '조금',
            lemma: '조금',
            de: 'ein wenig',
            pos: 'Adverb',
            parts: [{ text: '조금', gloss: 'ein wenig' }],
          },
          {
            surface: '더웠지만',
            lemma: '덥다',
            de: 'war heiß, aber',
            pos: 'Adjektiv',
            pronunciation: '[더웓찌만]',
            parts: [
              { text: '덥-', gloss: 'heiß sein (ㅂ→우)' },
              { text: '-었-', gloss: 'Vergangenheit' },
              { text: '-지만', gloss: 'aber' },
            ],
          },
          {
            surface: '정말',
            lemma: '정말',
            de: 'wirklich',
            pos: 'Adverb',
            parts: [{ text: '정말', gloss: 'wirklich' }],
          },
          {
            surface: '좋았습니다',
            punct: '.',
            lemma: '좋다',
            de: 'war gut (formell)',
            pos: 'Adjektiv',
            pronunciation: '[조아씀니다]',
            parts: [
              { text: '좋-', gloss: 'gut sein' },
              { text: '-았-', gloss: 'Vergangenheit' },
              { text: '-습니다', gloss: 'formell' },
            ],
            grammarIds: ['g-past-formal'],
          },
        ],
      },
      {
        ko: '저는 한국 친구와 함께 시장에 갔습니다.',
        de: 'Ich bin zusammen mit einem koreanischen Freund auf den Markt gegangen.',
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
            surface: '한국',
            lemma: '한국',
            de: 'koreanisch',
            pos: 'Nomen',
            parts: [{ text: '한국', gloss: 'Korea' }],
          },
          {
            surface: '친구와',
            lemma: '친구',
            de: 'mit Freund',
            pos: 'Nomen',
            parts: [
              { text: '친구', gloss: 'Freund/in' },
              { text: '와', gloss: 'mit' },
            ],
          },
          {
            surface: '함께',
            lemma: '함께',
            de: 'zusammen',
            pos: 'Adverb',
            parts: [{ text: '함께', gloss: 'zusammen' }],
          },
          {
            surface: '시장에',
            lemma: '시장',
            de: 'auf den Markt',
            pos: 'Nomen',
            parts: [
              { text: '시장', gloss: 'Markt' },
              { text: '에', gloss: 'Zielpartikel' },
            ],
          },
          {
            surface: '갔습니다',
            punct: '.',
            lemma: '가다',
            de: 'bin gegangen (formell)',
            pos: 'Verb',
            pronunciation: '[가씀니다]',
            parts: [
              { text: '가-', gloss: 'gehen' },
              { text: '-았-', gloss: 'Vergangenheit' },
              { text: '-습니다', gloss: 'formell' },
            ],
            grammarIds: ['g-past-formal'],
          },
        ],
      },
      {
        ko: '시장에서 맛있는 과일을 많이 샀습니다.',
        de: 'Auf dem Markt habe ich viel leckeres Obst gekauft.',
        tokens: [
          {
            surface: '시장에서',
            lemma: '시장',
            de: 'auf dem Markt',
            pos: 'Nomen',
            parts: [
              { text: '시장', gloss: 'Markt' },
              { text: '에서', gloss: 'Handlungsort' },
            ],
          },
          {
            surface: '맛있는',
            lemma: '맛있다',
            de: 'lecker (attributiv)',
            pos: 'Adjektiv',
            pronunciation: '[마신는]',
            parts: [
              { text: '맛있-', gloss: 'lecker sein' },
              { text: '-는', gloss: 'Adjektivendung vor Nomen' },
            ],
          },
          {
            surface: '과일을',
            lemma: '과일',
            de: 'Obst (Objekt)',
            pos: 'Nomen',
            pronunciation: '[과이를]',
            parts: [
              { text: '과일', gloss: 'Obst' },
              { text: '을', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '많이',
            lemma: '많이',
            de: 'viel',
            pos: 'Adverb',
            pronunciation: '[마니]',
            parts: [{ text: '많이', gloss: 'viel' }],
          },
          {
            surface: '샀습니다',
            punct: '.',
            lemma: '사다',
            de: 'habe gekauft (formell)',
            pos: 'Verb',
            pronunciation: '[사씀니다]',
            parts: [
              { text: '사-', gloss: 'kaufen' },
              { text: '-았-', gloss: 'Vergangenheit' },
              { text: '-습니다', gloss: 'formell' },
            ],
            grammarIds: ['g-past-formal'],
          },
        ],
      },
      {
        ko: '저녁에는 불고기와 김치를 먹었습니다.',
        de: 'Abends habe ich Bulgogi und Kimchi gegessen.',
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
            surface: '불고기와',
            lemma: '불고기',
            de: 'Bulgogi und',
            pos: 'Nomen',
            parts: [
              { text: '불고기', gloss: 'Bulgogi' },
              { text: '와', gloss: 'und' },
            ],
          },
          {
            surface: '김치를',
            lemma: '김치',
            de: 'Kimchi (Objekt)',
            pos: 'Nomen',
            parts: [
              { text: '김치', gloss: 'Kimchi' },
              { text: '를', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '먹었습니다',
            punct: '.',
            lemma: '먹다',
            de: 'habe gegessen (formell)',
            pos: 'Verb',
            pronunciation: '[머거씀니다]',
            parts: [
              { text: '먹-', gloss: 'essen' },
              { text: '-었-', gloss: 'Vergangenheit' },
              { text: '-습니다', gloss: 'formell' },
            ],
            grammarIds: ['g-past-formal'],
          },
        ],
      },
      {
        ko: '한국 여행이 정말 행복했습니다.',
        de: 'Die Korea-Reise hat mich wirklich glücklich gemacht.',
        tokens: [
          {
            surface: '한국',
            lemma: '한국',
            de: 'Korea',
            pos: 'Nomen',
            parts: [{ text: '한국', gloss: 'Korea' }],
          },
          {
            surface: '여행이',
            lemma: '여행',
            de: 'die Reise (Subjekt)',
            pos: 'Nomen',
            parts: [
              { text: '여행', gloss: 'Reise' },
              { text: '이', gloss: 'Subjektpartikel' },
            ],
          },
          {
            surface: '정말',
            lemma: '정말',
            de: 'wirklich',
            pos: 'Adverb',
            parts: [{ text: '정말', gloss: 'wirklich' }],
          },
          {
            surface: '행복했습니다',
            punct: '.',
            lemma: '행복하다',
            de: 'war glücklich (formell)',
            pos: 'Adjektiv',
            pronunciation: '[행보캐씀니다]',
            parts: [
              { text: '행복하-', gloss: 'glücklich sein' },
              { text: '-였-', gloss: 'Vergangenheit (했)' },
              { text: '-습니다', gloss: 'formell' },
            ],
            grammarIds: ['g-past-formal'],
          },
        ],
      },
    ],
    vocab: [
      { ko: '여름', de: 'Sommer', pos: 'Nomen', lemma: '여름' },
      { ko: '호텔', de: 'Hotel', pos: 'Nomen', lemma: '호텔' },
      { ko: '지내다', de: 'Zeit verbringen / wohnen', pos: 'Verb', lemma: '지내다' },
      { ko: '함께', de: 'zusammen', pos: 'Adverb', lemma: '함께' },
      { ko: '과일', de: 'Obst', pos: 'Nomen', lemma: '과일' },
      { ko: '여행', de: 'Reise', pos: 'Nomen', lemma: '여행' },
      { ko: '행복하다', de: 'glücklich sein', pos: 'Adjektiv', lemma: '행복하다' },
    ],
    grammar: [
      {
        id: 'g-past-formal',
        title: 'Formelle Vergangenheit (-았습니다 / -었습니다 / -했습니다)',
        formula: 'Stamm + -았/었/했 + -습니다',
        explanation:
          'Für Berichte und formelle Erzählungen ersetzt -습니다 das informelle -어요 an den Vergangenheitsstamm (-았/었/했). Ausgesprochen wird -씀니다.',
        examples: [
          { ko: '지난 여름에 한국에 갔습니다.', de: 'Letzten Sommer bin ich nach Korea gereist.' },
          { ko: '불고기를 먹었습니다.', de: 'Ich habe Bulgogi gegessen.' },
        ],
      },
      {
        id: 'g-b-past',
        title: 'ㅂ-Unregelmäßige in der Vergangenheit (덥다 → 더웠습니다)',
        formula: '덥다 → 더웠어요 / 더웠습니다',
        explanation:
          'Auch in der Vergangenheit wandelt sich ㅂ zu 우, sodass 덥다 + -었- zu 더웠- wird.',
        examples: [
          { ko: '날씨가 조금 더웠습니다.', de: 'Das Wetter war etwas heiß.' },
          { ko: '어제 날씨가 아주 추웠어요.', de: 'Gestern war das Wetter sehr kalt.' },
        ],
      },
    ],
    quiz: [
      {
        question: 'Wann ist die erzählende Person nach Korea gereist?',
        options: ['Im letzten Winter', 'Im letzten Sommer', 'Letzte Woche'],
        answerIndex: 1,
        feedback: 'Richtig! „지난 여름에 저는 한국에 갔습니다.“ – 여름 bedeutet Sommer.',
      },
      {
        question: 'Was hat sie auf dem Markt gekauft?',
        options: ['Kleidung und Schuhe', 'Viel leckeres Obst', 'Blumen'],
        answerIndex: 1,
        feedback: 'Genau! „시장에서 맛있는 과일을 많이 샀습니다.“',
      },
      {
        question: 'Wie wird „갔습니다“ ausgesprochen?',
        options: ['[갔습니다]', '[가씀니다]', '[간씀니다]'],
        answerIndex: 1,
        feedback: 'Richtig! ㅆ vor ㅅ tensifies und ㅂ vor ㄴ wird zu ㅁ: [가씀니다].',
      },
    ],
    translation:
      'Im letzten Sommer bin ich nach Korea gereist. Ich habe in einem großen Hotel in Seoul gewohnt. Das Wetter war etwas heiß, aber wirklich schön. Ich bin zusammen mit einem koreanischen Freund auf den Markt gegangen. Auf dem Markt habe ich viel leckeres Obst gekauft. Abends habe ich Bulgogi und Kimchi gegessen. Die Korea-Reise hat mich wirklich glücklich gemacht.',
  },

  // =========================================================================
  // 3. Woche 13 – Vergleiche (보다 / 더 / 제일)
  // =========================================================================
  {
    id: 'l3-vergleich',
    level: 3,
    week: 13,
    title: { ko: '무엇이 더 좋아요?', de: 'Was gefällt dir besser?' },
    topic: 'Vergleiche (보다 / 더 / 제일)',
    sentences: [
      {
        ko: '독일의 겨울은 여름보다 훨씬 더 추워요.',
        de: 'Der Winter in Deutschland ist viel kälter als der Sommer.',
        tokens: [
          {
            surface: '독일의',
            lemma: '독일',
            de: 'von Deutschland',
            pos: 'Nomen',
            pronunciation: '[도기릐]',
            parts: [
              { text: '독일', gloss: 'Deutschland' },
              { text: '의', gloss: 'Genitivpartikel' },
            ],
          },
          {
            surface: '겨울은',
            lemma: '겨울',
            de: 'der Winter',
            pos: 'Nomen',
            pronunciation: '[겨우른]',
            parts: [
              { text: '겨울', gloss: 'Winter' },
              { text: '은', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '여름보다',
            lemma: '여름',
            de: 'als der Sommer',
            pos: 'Nomen',
            parts: [
              { text: '여름', gloss: 'Sommer' },
              { text: '보다', gloss: 'als (Vergleichspartikel)' },
            ],
            grammarIds: ['g-comp'],
          },
          {
            surface: '훨씬',
            lemma: '훨씬',
            de: 'viel / bei Weitem',
            pos: 'Adverb',
            parts: [{ text: '훨씬', gloss: 'weitaus / viel' }],
            grammarIds: ['g-comp'],
          },
          {
            surface: '더',
            lemma: '더',
            de: 'mehr / -er (Steigerung)',
            pos: 'Adverb',
            parts: [{ text: '더', gloss: 'mehr' }],
            grammarIds: ['g-comp'],
          },
          {
            surface: '추워요',
            punct: '.',
            lemma: '춥다',
            de: 'ist kalt',
            pos: 'Adjektiv',
            parts: [
              { text: '춥-', gloss: 'kalt sein' },
              { text: '-어요', gloss: 'Präsens, höflich (ㅂ→우)' },
            ],
          },
        ],
      },
      {
        ko: '과일 중에서 수박이 제일 크고 맛있어요.',
        de: 'Unter den Obstsorten ist die Wassermelone am größten und leckersten.',
        tokens: [
          {
            surface: '과일',
            lemma: '과일',
            de: 'Obst',
            pos: 'Nomen',
            parts: [{ text: '과일', gloss: 'Obst' }],
          },
          {
            surface: '중에서',
            lemma: '중에서',
            de: 'unter / von allen',
            pos: 'Ausdruck',
            parts: [
              { text: '중', gloss: 'Mitte / Auswahl' },
              { text: '에서', gloss: 'Bereich' },
            ],
            grammarIds: ['g-super'],
          },
          {
            surface: '수박이',
            lemma: '수박',
            de: 'Wassermelone (Subjekt)',
            pos: 'Nomen',
            pronunciation: '[수바기]',
            parts: [
              { text: '수박', gloss: 'Wassermelone' },
              { text: '이', gloss: 'Subjektpartikel' },
            ],
          },
          {
            surface: '제일',
            lemma: '제일',
            de: 'am meisten / am -sten',
            pos: 'Adverb',
            parts: [{ text: '제일', gloss: 'am meisten (Superlativ)' }],
            grammarIds: ['g-super'],
          },
          {
            surface: '크고',
            lemma: '크다',
            de: 'groß und',
            pos: 'Adjektiv',
            parts: [
              { text: '크-', gloss: 'groß sein' },
              { text: '-고', gloss: 'und' },
            ],
          },
          {
            surface: '맛있어요',
            punct: '.',
            lemma: '맛있다',
            de: 'ist lecker',
            pos: 'Adjektiv',
            pronunciation: '[마시써요]',
            parts: [
              { text: '맛있-', gloss: 'lecker sein' },
              { text: '-어요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '그렇지만 사과와 딸기 중에서 무엇을 더 좋아해요?',
        de: 'Aber was magst du lieber, Äpfel oder Erdbeeren?',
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
            surface: '사과와',
            lemma: '사과',
            de: 'Äpfel und',
            pos: 'Nomen',
            parts: [
              { text: '사과', gloss: 'Apfel' },
              { text: '와', gloss: 'und' },
            ],
          },
          {
            surface: '딸기',
            lemma: '딸기',
            de: 'Erdbeere',
            pos: 'Nomen',
            parts: [{ text: '딸기', gloss: 'Erdbeere' }],
          },
          {
            surface: '중에서',
            lemma: '중에서',
            de: 'unter / zwischen',
            pos: 'Ausdruck',
            parts: [{ text: '중에서', gloss: 'unter / von' }],
            grammarIds: ['g-super'],
          },
          {
            surface: '무엇을',
            lemma: '무엇',
            de: 'was (Objekt)',
            pos: 'Fragewort',
            pronunciation: '[무어슬]',
            parts: [
              { text: '무엇', gloss: 'was' },
              { text: '을', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '더',
            lemma: '더',
            de: 'mehr / lieber',
            pos: 'Adverb',
            parts: [{ text: '더', gloss: 'mehr' }],
            grammarIds: ['g-comp'],
          },
          {
            surface: '좋아해요',
            punct: '?',
            lemma: '좋아하다',
            de: 'magst',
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
        ko: '저는 딸기를 사과보다 더 좋아해요.',
        de: 'Ich mag Erdbeeren lieber als Äpfel.',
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
            surface: '딸기를',
            lemma: '딸기',
            de: 'Erdbeeren (Objekt)',
            pos: 'Nomen',
            parts: [
              { text: '딸기', gloss: 'Erdbeere' },
              { text: '를', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '사과보다',
            lemma: '사과',
            de: 'als Äpfel',
            pos: 'Nomen',
            parts: [
              { text: '사과', gloss: 'Apfel' },
              { text: '보다', gloss: 'als' },
            ],
            grammarIds: ['g-comp'],
          },
          {
            surface: '더',
            lemma: '더',
            de: 'mehr / lieber',
            pos: 'Adverb',
            parts: [{ text: '더', gloss: 'mehr' }],
            grammarIds: ['g-comp'],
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
        ko: '기차는 버스보다 훨씬 더 빨라요.',
        de: 'Der Zug ist viel schneller als der Bus.',
        tokens: [
          {
            surface: '기차는',
            lemma: '기차',
            de: 'der Zug',
            pos: 'Nomen',
            parts: [
              { text: '기차', gloss: 'Zug' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '버스보다',
            lemma: '버스',
            de: 'als der Bus',
            pos: 'Nomen',
            parts: [
              { text: '버스', gloss: 'Bus' },
              { text: '보다', gloss: 'als' },
            ],
            grammarIds: ['g-comp'],
          },
          {
            surface: '훨씬',
            lemma: '훨씬',
            de: 'viel',
            pos: 'Adverb',
            parts: [{ text: '훨씬', gloss: 'weitaus / viel' }],
          },
          {
            surface: '더',
            lemma: '더',
            de: 'mehr',
            pos: 'Adverb',
            parts: [{ text: '더', gloss: 'mehr' }],
          },
          {
            surface: '빨라요',
            punct: '.',
            lemma: '빠르다',
            de: 'ist schnell',
            pos: 'Adjektiv',
            parts: [
              { text: '빠르-', gloss: 'schnell sein' },
              { text: '-아요', gloss: 'Präsens, höflich (르-unregelmäßig)' },
            ],
          },
        ],
      },
      {
        ko: '한국어와 영어 중에서 어느 것이 더 쉬워요?',
        de: 'Was ist leichter, Koreanisch oder Englisch?',
        tokens: [
          {
            surface: '한국어와',
            lemma: '한국어',
            de: 'Koreanisch und',
            pos: 'Nomen',
            pronunciation: '[한구거와]',
            parts: [
              { text: '한국어', gloss: 'Koreanisch' },
              { text: '와', gloss: 'und' },
            ],
          },
          {
            surface: '영어',
            lemma: '영어',
            de: 'Englisch',
            pos: 'Nomen',
            parts: [{ text: '영어', gloss: 'Englisch' }],
          },
          {
            surface: '중에서',
            lemma: '중에서',
            de: 'zwischen / unter',
            pos: 'Ausdruck',
            parts: [{ text: '중에서', gloss: 'unter / von' }],
          },
          {
            surface: '어느',
            lemma: '어느',
            de: 'welches',
            pos: 'Fragewort',
            parts: [{ text: '어느', gloss: 'welches (Auswahl)' }],
          },
          {
            surface: '것이',
            lemma: '것',
            de: 'Sache / Ding (Subjekt)',
            pos: 'Nomen',
            pronunciation: '[거시]',
            parts: [
              { text: '것', gloss: 'Ding / Sache' },
              { text: '이', gloss: 'Subjektpartikel' },
            ],
          },
          {
            surface: '더',
            lemma: '더',
            de: 'mehr',
            pos: 'Adverb',
            parts: [{ text: '더', gloss: 'mehr' }],
          },
          {
            surface: '쉬워요',
            punct: '?',
            lemma: '쉽다',
            de: 'ist leicht',
            pos: 'Adjektiv',
            parts: [
              { text: '쉽-', gloss: 'leicht sein' },
              { text: '-어요', gloss: 'Präsens, höflich (ㅂ→우)' },
            ],
          },
        ],
      },
      {
        ko: '한국어가 조금 더 어렵지만 가장 재미있어요.',
        de: 'Koreanisch ist etwas schwieriger, aber am spannendsten.',
        tokens: [
          {
            surface: '한국어가',
            lemma: '한국어',
            de: 'Koreanisch (Subjekt)',
            pos: 'Nomen',
            pronunciation: '[한구거가]',
            parts: [
              { text: '한국어', gloss: 'Koreanisch' },
              { text: '가', gloss: 'Subjektpartikel' },
            ],
          },
          {
            surface: '조금',
            lemma: '조금',
            de: 'ein wenig',
            pos: 'Adverb',
            parts: [{ text: '조금', gloss: 'ein wenig' }],
          },
          {
            surface: '더',
            lemma: '더',
            de: 'mehr',
            pos: 'Adverb',
            parts: [{ text: '더', gloss: 'mehr' }],
          },
          {
            surface: '어렵지만',
            lemma: '어렵다',
            de: 'ist schwierig, aber',
            pos: 'Adjektiv',
            pronunciation: '[어렵찌만]',
            parts: [
              { text: '어렵-', gloss: 'schwierig sein' },
              { text: '-지만', gloss: 'aber' },
            ],
          },
          {
            surface: '가장',
            lemma: '가장',
            de: 'am meisten',
            pos: 'Adverb',
            parts: [{ text: '가장', gloss: 'am meisten (Superlativ)' }],
            grammarIds: ['g-super'],
          },
          {
            surface: '재미있어요',
            punct: '.',
            lemma: '재미있다',
            de: 'ist spannend',
            pos: 'Adjektiv',
            pronunciation: '[재미이써요]',
            parts: [
              { text: '재미있-', gloss: 'spannend sein' },
              { text: '-어요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
    ],
    vocab: [
      { ko: '겨울', de: 'Winter', pos: 'Nomen', lemma: '겨울' },
      { ko: '훨씬 더', de: 'viel mehr / weitaus', pos: 'Adverb', lemma: '훨씬 더' },
      { ko: '제일', de: 'am meisten (Superlativ)', pos: 'Adverb', lemma: '제일' },
      { ko: '가장', de: 'am meisten (Superlativ)', pos: 'Adverb', lemma: '가장' },
      { ko: '빠르다', de: 'schnell sein', pos: 'Adjektiv', lemma: '빠르다' },
      { ko: '쉽다', de: 'leicht sein', pos: 'Adjektiv', lemma: '쉽다' },
      { ko: '어느', de: 'welcher/welche/welches', pos: 'Fragewort', lemma: '어느' },
    ],
    grammar: [
      {
        id: 'g-comp',
        title: 'Komparativ (보다 / 더 / 훨씬 더)',
        formula: 'A 은/는 B + 보다 + (훨씬) 더 + Adjektiv/Verb',
        explanation:
          '보다 steht hinter dem Vergleichsobjekt („als“). 더 bedeutet „mehr“, 훨씬 더 verstärkt den Vergleich zu „viel mehr“.',
        examples: [
          { ko: '겨울은 여름보다 훨씬 더 추워요.', de: 'Der Winter ist viel kälter als der Sommer.' },
          { ko: '기차가 버스보다 더 빨라요.', de: 'Der Zug ist schneller als der Bus.' },
        ],
      },
      {
        id: 'g-super',
        title: 'Superlativ (중에서 / 제일 / 가장)',
        formula: 'Gruppe + 중에서 + 제일 / 가장 + Adjektiv/Verb',
        explanation:
          'Mit 중에서 („unter / von allen“) grenzt man die Auswahl ein. 제일 und 가장 bilden den Superlativ („am meisten / am -sten“).',
        examples: [
          { ko: '과일 중에서 수박이 제일 커요.', de: 'Unter dem Obst ist die Wassermelone am größten.' },
          { ko: '한국어가 가장 재미있어요.', de: 'Koreanisch ist am spannendsten.' },
        ],
      },
    ],
    quiz: [
      {
        question: 'Welche Obstsorte ist laut Text am größten und leckersten?',
        options: ['Der Apfel', 'Die Erdbeere', 'Die Wassermelone'],
        answerIndex: 2,
        feedback: 'Richtig! „과일 중에서 수박이 제일 크고 맛있어요.“',
      },
      {
        question: 'Welches Verkehrsmittel ist viel schneller als der Bus?',
        options: ['Das Fahrrad', 'Der Zug', 'Zu Fuß gehen'],
        answerIndex: 1,
        feedback: 'Genau! „기차는 버스보다 훨씬 더 빨라요.“',
      },
      {
        question: 'Hinter welchem Wort steht die Partikel 보다?',
        options: ['Hinter dem Adjektiv', 'Hinter dem Vergleichsmaßstab („als …“)', 'Am Satzanfang'],
        answerIndex: 1,
        feedback: 'Richtig! 사과보다 bedeutet „als Äpfel“.',
      },
    ],
    translation:
      'Der Winter in Deutschland ist viel kälter als der Sommer. Unter den Obstsorten ist die Wassermelone am größten und leckersten. Aber was magst du lieber, Äpfel oder Erdbeeren? Ich mag Erdbeeren lieber als Äpfel. Der Zug ist viel schneller als der Bus. Was ist leichter, Koreanisch oder Englisch? Koreanisch ist etwas schwieriger, aber am spannendsten.',
  },

  // =========================================================================
  // 4. Woche 14 – Höfliches Gespräch mit Lehrer / Älteren (Honorativ)
  // =========================================================================
  {
    id: 'l3-honorativ',
    level: 3,
    week: 14,
    title: { ko: '선생님과 할머니', de: 'Die Lehrerin und meine Großmutter' },
    topic: 'Höfliches Gespräch (Honorativ)',
    sentences: [
      {
        ko: '우리 할아버지와 할머니는 서울에 사세요.',
        de: 'Mein Großvater und meine Großmutter wohnen in Seoul.',
        tokens: [
          {
            surface: '우리',
            lemma: '우리',
            de: 'unser / mein',
            pos: 'Pronomen',
            parts: [{ text: '우리', gloss: 'unser' }],
          },
          {
            surface: '할아버지와',
            lemma: '할아버지',
            de: 'Großvater und',
            pos: 'Nomen',
            pronunciation: '[하라버지와]',
            parts: [
              { text: '할아버지', gloss: 'Großvater' },
              { text: '와', gloss: 'und' },
            ],
          },
          {
            surface: '할머니는',
            lemma: '할머니',
            de: 'Großmutter',
            pos: 'Nomen',
            parts: [
              { text: '할머니', gloss: 'Großmutter' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '서울에',
            lemma: '서울',
            de: 'in Seoul',
            pos: 'Eigenname',
            pronunciation: '[서우레]',
            parts: [
              { text: '서울', gloss: 'Seoul' },
              { text: '에', gloss: 'Ort (statisch)' },
            ],
          },
          {
            surface: '사세요',
            punct: '.',
            lemma: '살다',
            de: 'leben / wohnen (Honorativ)',
            pos: 'Verb',
            parts: [
              { text: '살-', gloss: 'leben (ㄹ-Ausfall)' },
              { text: '-세요', gloss: 'Honorativ, höflich' },
            ],
            grammarIds: ['g-honor-seyo'],
          },
        ],
      },
      {
        ko: '지금 할아버지께서 집에 계세요.',
        de: 'Jetzt ist mein Großvater zu Hause.',
        tokens: [
          {
            surface: '지금',
            lemma: '지금',
            de: 'jetzt',
            pos: 'Adverb',
            parts: [{ text: '지금', gloss: 'jetzt' }],
          },
          {
            surface: '할아버지께서',
            lemma: '할아버지',
            de: 'Großvater (Honorativ-Subjekt)',
            pos: 'Nomen',
            pronunciation: '[하라버지께서]',
            parts: [
              { text: '할아버지', gloss: 'Großvater' },
              { text: '께서', gloss: 'Subjektpartikel (Honorativ)' },
            ],
            grammarIds: ['g-honor-special'],
          },
          {
            surface: '집에',
            lemma: '집',
            de: 'zu Hause',
            pos: 'Nomen',
            pronunciation: '[지베]',
            parts: [
              { text: '집', gloss: 'Haus' },
              { text: '에', gloss: 'Ort (statisch)' },
            ],
          },
          {
            surface: '계세요',
            punct: '.',
            lemma: '계시다',
            de: 'ist da / befindet sich (Honorativ)',
            pos: 'Verb',
            parts: [
              { text: '계시-', gloss: 'sich befinden (Honorativ von 있다)' },
              { text: '-어요', gloss: 'höflich (세요)' },
            ],
            grammarIds: ['g-honor-special'],
          },
        ],
      },
      {
        ko: '할머니께서는 아침에 따뜻한 차를 드세요.',
        de: 'Meine Großmutter trinkt morgens warmen Tee.',
        tokens: [
          {
            surface: '할머니께서는',
            lemma: '할머니',
            de: 'Großmutter (Honorativ)',
            pos: 'Nomen',
            parts: [
              { text: '할머니', gloss: 'Großmutter' },
              { text: '께서', gloss: 'Subjekt (Honorativ)' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '아침에',
            lemma: '아침',
            de: 'morgens',
            pos: 'Nomen',
            pronunciation: '[아치메]',
            parts: [
              { text: '아침', gloss: 'Morgen' },
              { text: '에', gloss: 'Zeitpunkt' },
            ],
          },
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
            surface: '드세요',
            punct: '.',
            lemma: '드시다',
            de: 'trinkt / nimmt zu sich (Honorativ)',
            pos: 'Verb',
            parts: [
              { text: '드시-', gloss: 'essen/trinken (Honorativ)' },
              { text: '-어요', gloss: 'höflich (세요)' },
            ],
            grammarIds: ['g-honor-special'],
          },
        ],
      },
      {
        ko: '할머니, 어젯밤에 잘 주무셨어요?',
        de: 'Oma, hast du letzte Nacht gut geschlafen?',
        tokens: [
          {
            surface: '할머니',
            punct: ',',
            lemma: '할머니',
            de: 'Oma / Großmutter',
            pos: 'Nomen',
            parts: [{ text: '할머니', gloss: 'Großmutter' }],
          },
          {
            surface: '어젯밤에',
            lemma: '어젯밤',
            de: 'letzte Nacht',
            pos: 'Nomen',
            pronunciation: '[어젣빠메]',
            parts: [
              { text: '어젯밤', gloss: 'gestern Nacht' },
              { text: '에', gloss: 'Zeitpunkt' },
            ],
          },
          {
            surface: '잘',
            lemma: '잘',
            de: 'gut',
            pos: 'Adverb',
            parts: [{ text: '잘', gloss: 'gut' }],
          },
          {
            surface: '주무셨어요',
            punct: '?',
            lemma: '주무시다',
            de: 'haben geschlafen (Honorativ)',
            pos: 'Verb',
            pronunciation: '[주무셔써요]',
            parts: [
              { text: '주무시-', gloss: 'schlafen (Honorativ von 자다)' },
              { text: '-었어요', gloss: 'Vergangenheit, höflich' },
            ],
            grammarIds: ['g-honor-special'],
          },
        ],
      },
      {
        ko: '학교에서 저는 김 선생님께 질문해요.',
        de: 'In der Schule stelle ich Lehrerin Kim eine Frage.',
        tokens: [
          {
            surface: '학교에서',
            lemma: '학교',
            de: 'in der Schule',
            pos: 'Nomen',
            pronunciation: '[학꾜에서]',
            parts: [
              { text: '학교', gloss: 'Schule' },
              { text: '에서', gloss: 'Handlungsort' },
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
            surface: '김',
            lemma: '김',
            de: 'Kim (Nachname)',
            pos: 'Eigenname',
            parts: [{ text: '김', gloss: 'Kim' }],
          },
          {
            surface: '선생님께',
            lemma: '선생님',
            de: 'Lehrerin (Honorativ-Dativ)',
            pos: 'Nomen',
            parts: [
              { text: '선생님', gloss: 'Lehrer/in' },
              { text: '께', gloss: 'Dativ (Honorativ)' },
            ],
            grammarIds: ['g-honor-special'],
          },
          {
            surface: '질문해요',
            punct: '.',
            lemma: '질문하다',
            de: 'stelle eine Frage',
            pos: 'Verb',
            parts: [
              { text: '질문하-', gloss: 'fragen' },
              { text: '-여요', gloss: 'Präsens, höflich (해요)' },
            ],
          },
        ],
      },
      {
        ko: '선생님, 보통 무슨 음악을 들으세요?',
        de: 'Lehrerin, welche Musik hören Sie normalerweise?',
        tokens: [
          {
            surface: '선생님',
            punct: ',',
            lemma: '선생님',
            de: 'Frau/Herr Lehrer/in',
            pos: 'Nomen',
            parts: [{ text: '선생님', gloss: 'Lehrer/in' }],
          },
          {
            surface: '보통',
            lemma: '보통',
            de: 'normalerweise',
            pos: 'Adverb',
            parts: [{ text: '보통', gloss: 'normalerweise' }],
          },
          {
            surface: '무슨',
            lemma: '무슨',
            de: 'welche',
            pos: 'Fragewort',
            parts: [{ text: '무슨', gloss: 'welche (Art von)' }],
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
            surface: '들으세요',
            punct: '?',
            lemma: '듣다',
            de: 'hören Sie (Honorativ)',
            pos: 'Verb',
            pronunciation: '[드르세요]',
            parts: [
              { text: '듣-', gloss: 'hören (ㄷ→ㄹ)' },
              { text: '-으세요', gloss: 'Honorativ, höflich' },
            ],
            grammarIds: ['g-honor-seyo'],
          },
        ],
      },
      {
        ko: '선생님께서도 클래식 음악을 좋아하세요.',
        de: 'Die Lehrerin mag auch klassische Musik.',
        tokens: [
          {
            surface: '선생님께서도',
            lemma: '선생님',
            de: 'auch die Lehrerin (Honorativ)',
            pos: 'Nomen',
            parts: [
              { text: '선생님', gloss: 'Lehrer/in' },
              { text: '께서', gloss: 'Subjekt (Honorativ)' },
              { text: '도', gloss: 'auch' },
            ],
          },
          {
            surface: '클래식',
            lemma: '클래식',
            de: 'Klassik',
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
            surface: '좋아하세요',
            punct: '.',
            lemma: '좋아하다',
            de: 'mag (Honorativ)',
            pos: 'Verb',
            pronunciation: '[조아하세요]',
            parts: [
              { text: '좋아하-', gloss: 'mögen' },
              { text: '-세요', gloss: 'Honorativ, höflich' },
            ],
            grammarIds: ['g-honor-seyo'],
          },
        ],
      },
    ],
    vocab: [
      { ko: '할아버지', de: 'Großvater', pos: 'Nomen', lemma: '할아버지' },
      { ko: '할머니', de: 'Großmutter', pos: 'Nomen', lemma: '할머니' },
      { ko: '계시다', de: 'da sein (Honorativ)', pos: 'Verb', lemma: '계시다' },
      { ko: '드시다', de: 'essen / trinken (Honorativ)', pos: 'Verb', lemma: '드시다' },
      { ko: '주무시다', de: 'schlafen (Honorativ)', pos: 'Verb', lemma: '주무시다' },
      { ko: '께서 / 께', de: 'Honorativ-Subjekt / -Dativ', pos: 'Partikel', lemma: '께서' },
    ],
    grammar: [
      {
        id: 'g-honor-seyo',
        title: 'Honorativ mit -(으)세요',
        formula: 'Stamm + -으세요 (mit 받침) / -세요 (ohne 받침)',
        explanation:
          'Zeigt Respekt gegenüber der handelnden Person (Lehrer, Großeltern, Ältere). Bei ㄹ-Stämmen fällt ㄹ weg (살다 → 사세요); bei ㄷ-Verben wird ㄷ zu ㄹ (듣다 → 들으세요).',
        examples: [
          { ko: '할머니는 서울에 사세요.', de: 'Meine Großmutter wohnt in Seoul.' },
          { ko: '무슨 음악을 들으세요?', de: 'Welche Musik hören Sie?' },
        ],
      },
      {
        id: 'g-honor-special',
        title: 'Honorativ-Sonderverben & -Partikeln',
        formula: '먹다/마시다 → 드시다 · 자다 → 주무시다 · 있다 → 계시다 · 에게 → 께',
        explanation:
          'Für Grundhandlungen von Respektspersonen verwendet das Koreanische eigene Verben sowie 께서 (Subjekt) und 께 (Dativ).',
        examples: [
          { ko: '할아버지께서 집에 계세요.', de: 'Mein Großvater ist zu Hause.' },
          { ko: '할머니께서 차를 드세요.', de: 'Meine Großmutter trinkt Tee.' },
        ],
      },
    ],
    quiz: [
      {
        question: 'Wo wohnen Großvater und Großmutter?',
        options: ['In Darmstadt', 'In Berlin', 'In Seoul'],
        answerIndex: 2,
        feedback: 'Richtig! „우리 할아버지와 할머니는 서울에 사세요.“',
      },
      {
        question: 'Welches Honorativ-Verb gehört zu „자다“ (schlafen)?',
        options: ['드시다', '주무시다', '계시다'],
        answerIndex: 1,
        feedback: 'Genau! 주무시다 ist die respektvolle Form von 자다 (schlafen).',
      },
      {
        question: 'Welche Musik mag Lehrerin Kim?',
        options: ['Klassische Musik', 'Nur Jazz', 'Sie hört keine Musik'],
        answerIndex: 0,
        feedback: 'Richtig! „선생님께서도 클래식 음악을 좋아하세요.“',
      },
    ],
    translation:
      'Mein Großvater und meine Großmutter wohnen in Seoul. Jetzt ist mein Großvater zu Hause. Meine Großmutter trinkt morgens warmen Tee. Oma, hast du letzte Nacht gut geschlafen? In der Schule stelle ich Lehrerin Kim eine Frage. Frau Lehrerin, welche Musik hören Sie normalerweise? Die Lehrerin mag auch klassische Musik.',
  },
]
