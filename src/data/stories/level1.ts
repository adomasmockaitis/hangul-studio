import type { Story } from './types'

export const LEVEL1_STORIES: Story[] = [
  // =========================================================================
  // 1. Woche 1 – Vorstellung
  // =========================================================================
  {
    id: 'l1-intro',
    level: 1,
    week: 1,
    title: { ko: '안녕하세요, 레나예요', de: 'Hallo, ich bin Lena' },
    topic: 'Vorstellung',
    sentences: [
      {
        ko: '안녕하세요?',
        de: 'Hallo!',
        tokens: [
          {
            surface: '안녕하세요',
            punct: '?',
            lemma: '안녕하세요',
            de: 'Hallo / Guten Tag',
            pos: 'Ausdruck',
            parts: [{ text: '안녕하세요', gloss: 'Grußformel (höflich)' }],
          },
        ],
      },
      {
        ko: '제 이름은 레나예요.',
        de: 'Mein Name ist Lena.',
        tokens: [
          {
            surface: '제',
            lemma: '제',
            de: 'mein (bescheiden)',
            pos: 'Pronomen',
            parts: [{ text: '제', gloss: 'mein (저 + 의)' }],
          },
          {
            surface: '이름은',
            lemma: '이름',
            de: 'der Name',
            pos: 'Nomen',
            pronunciation: '[이르믄]',
            parts: [
              { text: '이름', gloss: 'Name' },
              { text: '은', gloss: 'Themapartikel' },
            ],
            grammarIds: ['g-topic'],
          },
          {
            surface: '레나예요',
            punct: '.',
            lemma: '이다',
            de: 'ist Lena',
            pos: 'Kopula',
            parts: [
              { text: '레나', gloss: 'Lena' },
              { text: '예요', gloss: 'sein (ohne 받침, höflich)' },
            ],
            grammarIds: ['g-ida'],
          },
        ],
      },
      {
        ko: '저는 독일 사람이에요.',
        de: 'Ich bin Deutsche.',
        tokens: [
          {
            surface: '저는',
            lemma: '저',
            de: 'ich (höflich)',
            pos: 'Pronomen',
            parts: [
              { text: '저', gloss: 'ich (höflich)' },
              { text: '는', gloss: 'Themapartikel' },
            ],
            grammarIds: ['g-topic'],
          },
          {
            surface: '독일',
            lemma: '독일',
            de: 'Deutschland',
            pos: 'Nomen',
            pronunciation: '[도길]',
            parts: [{ text: '독일', gloss: 'Deutschland' }],
          },
          {
            surface: '사람이에요',
            punct: '.',
            lemma: '사람',
            de: 'bin Mensch/Staatsangehörige',
            pos: 'Nomen',
            pronunciation: '[사라미에요]',
            parts: [
              { text: '사람', gloss: 'Person' },
              { text: '이에요', gloss: 'sein (mit 받침, höflich)' },
            ],
            grammarIds: ['g-ida'],
          },
        ],
      },
      {
        ko: '다름슈타트 대학교 대학생이에요.',
        de: 'Ich bin Studentin an der Universität Darmstadt.',
        tokens: [
          {
            surface: '다름슈타트',
            lemma: '다름슈타트',
            de: 'Darmstadt',
            pos: 'Eigenname',
            parts: [{ text: '다름슈타트', gloss: 'Darmstadt' }],
          },
          {
            surface: '대학교',
            lemma: '대학교',
            de: 'Universität',
            pos: 'Nomen',
            pronunciation: '[대학꾜]',
            parts: [{ text: '대학교', gloss: 'Universität' }],
          },
          {
            surface: '대학생이에요',
            punct: '.',
            lemma: '대학생',
            de: 'bin Studentin',
            pos: 'Nomen',
            pronunciation: '[대학쌩이에요]',
            parts: [
              { text: '대학생', gloss: 'Student/in' },
              { text: '이에요', gloss: 'sein (mit 받침, höflich)' },
            ],
            grammarIds: ['g-ida'],
          },
        ],
      },
      {
        ko: '저는 한국어를 공부해요.',
        de: 'Ich lerne Koreanisch.',
        tokens: [
          {
            surface: '저는',
            lemma: '저',
            de: 'ich',
            pos: 'Pronomen',
            parts: [
              { text: '저', gloss: 'ich (höflich)' },
              { text: '는', gloss: 'Themapartikel' },
            ],
            grammarIds: ['g-topic'],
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
            surface: '공부해요',
            punct: '.',
            lemma: '공부하다',
            de: 'lerne / studiere',
            pos: 'Verb',
            parts: [
              { text: '공부', gloss: 'Lernen' },
              { text: '해요', gloss: 'tun (Präsens, höflich)' },
            ],
            grammarIds: ['g-present'],
          },
        ],
      },
      {
        ko: '만나서 반가워요.',
        de: 'Schön, Sie kennenzulernen.',
        tokens: [
          {
            surface: '만나서',
            lemma: '만나다',
            de: 'weil man sich trifft',
            pos: 'Verb',
            parts: [
              { text: '만나-', gloss: 'treffen' },
              { text: '-아서', gloss: 'Grund / Abfolge' },
            ],
          },
          {
            surface: '반가워요',
            punct: '.',
            lemma: '반갑다',
            de: 'es freut mich',
            pos: 'Adjektiv',
            parts: [
              { text: '반갑-', gloss: 'erfreut sein' },
              { text: '-어요', gloss: 'Präsens, höflich (ㅂ→우)' },
            ],
          },
        ],
      },
    ],
    vocab: [
      { ko: '이름', de: 'Name', pos: 'Nomen', lemma: '이름' },
      { ko: '독일', de: 'Deutschland', pos: 'Nomen', lemma: '독일' },
      { ko: '사람', de: 'Mensch / Person', pos: 'Nomen', lemma: '사람' },
      { ko: '대학교', de: 'Universität', pos: 'Nomen', lemma: '대학교' },
      { ko: '대학생', de: 'Student/in', pos: 'Nomen', lemma: '대학생' },
      { ko: '한국어', de: 'koreanische Sprache', pos: 'Nomen', lemma: '한국어' },
      { ko: '공부하다', de: 'lernen / studieren', pos: 'Verb', lemma: '공부하다' },
      { ko: '반갑다', de: 'erfreut sein', pos: 'Adjektiv', lemma: '반갑다' },
    ],
    grammar: [
      {
        id: 'g-ida',
        title: 'Kopula „sein“ (이에요 / 예요)',
        formula: 'N + 이에요 (mit 받침) / 예요 (ohne 받침)',
        explanation:
          'Entspricht dem deutschen „sein“ bei Nomen. Endet das Nomen auf einen Konsonanten (받침), steht 이에요; endet es auf einen Vokal, steht 예요.',
        examples: [
          { ko: '저는 대학생이에요.', de: 'Ich bin Studentin.' },
          { ko: '제 이름은 레나예요.', de: 'Mein Name ist Lena.' },
        ],
      },
      {
        id: 'g-topic',
        title: 'Themapartikel (은 / 는)',
        formula: 'N + 은 (mit 받침) / 는 (ohne 받침)',
        explanation:
          'Markiert das Thema des Satzes („was … betrifft“). Nach einem Konsonanten steht 은, nach einem Vokal steht 는.',
        examples: [
          { ko: '저는 독일 사람이에요.', de: 'Ich bin Deutsche.' },
          { ko: '제 이름은 민수예요.', de: 'Mein Name ist Minsu.' },
        ],
      },
      {
        id: 'g-present',
        title: 'Höfliches Präsens (-아요 / -어요 / -해요)',
        formula: 'Verbstamm + -아요 / -어요 / 하다 → 해요',
        explanation:
          'Die Standard-Höflichkeitsform im Alltag. Verben auf 하다 werden im Präsens immer zu 해요 konjugiert.',
        examples: [
          { ko: '한국어를 공부해요.', de: 'Ich lerne Koreanisch.' },
          { ko: '오늘 요리해요.', de: 'Heute koche ich.' },
        ],
      },
    ],
    quiz: [
      {
        question: 'Woher kommt Lena?',
        options: ['Aus Korea', 'Aus Deutschland', 'Aus Japan'],
        answerIndex: 1,
        feedback: 'Richtig! „저는 독일 사람이에요.“ bedeutet „Ich bin Deutsche.“',
      },
      {
        question: 'Was macht Lena an der Universität Darmstadt?',
        options: ['Sie arbeitet als Ärztin.', 'Sie ist Studentin und lernt Koreanisch.', 'Sie unterrichtet Deutsch.'],
        answerIndex: 1,
        feedback: 'Genau! Sie stellt sich als 대학생 (Studentin) vor und lernt 한국어 (Koreanisch).',
      },
      {
        question: 'Warum heißt es „레나예요“, aber „사람이에요“?',
        options: [
          'Bei Namen benutzt man immer 예요.',
          '레나 endet auf einen Vokal, 사람 auf einen Konsonanten (ㅁ).',
          '사람 ist ein Adjektiv.',
        ],
        answerIndex: 1,
        feedback: 'Stimmt! Ohne 받침 steht 예요, mit 받침 steht 이에요.',
      },
    ],
    translation:
      'Hallo! Mein Name ist Lena. Ich bin Deutsche. Ich bin Studentin an der Universität Darmstadt. Ich lerne Koreanisch. Schön, Sie kennenzulernen.',
  },

  // =========================================================================
  // 2. Woche 2 – Familie
  // =========================================================================
  {
    id: 'l1-familie',
    level: 1,
    week: 2,
    title: { ko: '우리 가족', de: 'Meine Familie' },
    topic: 'Familie',
    sentences: [
      {
        ko: '우리 집은 베를린에 있어요.',
        de: 'Unser Haus ist in Berlin.',
        tokens: [
          {
            surface: '우리',
            lemma: '우리',
            de: 'unser / mein',
            pos: 'Pronomen',
            parts: [{ text: '우리', gloss: 'unser' }],
          },
          {
            surface: '집은',
            lemma: '집',
            de: 'das Haus / Zuhause',
            pos: 'Nomen',
            pronunciation: '[지븐]',
            parts: [
              { text: '집', gloss: 'Haus / Zuhause' },
              { text: '은', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '베를린에',
            lemma: '베를린',
            de: 'in Berlin',
            pos: 'Eigenname',
            pronunciation: '[베를리네]',
            parts: [
              { text: '베를린', gloss: 'Berlin' },
              { text: '에', gloss: 'Ort (statisch)' },
            ],
          },
          {
            surface: '있어요',
            punct: '.',
            lemma: '있다',
            de: 'ist / befindet sich',
            pos: 'Verb',
            pronunciation: '[이써요]',
            parts: [
              { text: '있-', gloss: 'sich befinden' },
              { text: '-어요', gloss: 'Präsens, höflich' },
            ],
            grammarIds: ['g-itta'],
          },
        ],
      },
      {
        ko: '어머니는 선생님이에요.',
        de: 'Meine Mutter ist Lehrerin.',
        tokens: [
          {
            surface: '어머니는',
            lemma: '어머니',
            de: 'Mutter',
            pos: 'Nomen',
            parts: [
              { text: '어머니', gloss: 'Mutter' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '선생님이에요',
            punct: '.',
            lemma: '선생님',
            de: 'ist Lehrerin',
            pos: 'Nomen',
            pronunciation: '[선생니미에요]',
            parts: [
              { text: '선생님', gloss: 'Lehrer/in' },
              { text: '이에요', gloss: 'sein (höflich)' },
            ],
          },
        ],
      },
      {
        ko: '아버지는 회사원이에요.',
        de: 'Mein Vater ist Büroangestellter.',
        tokens: [
          {
            surface: '아버지는',
            lemma: '아버지',
            de: 'Vater',
            pos: 'Nomen',
            parts: [
              { text: '아버지', gloss: 'Vater' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '회사원이에요',
            punct: '.',
            lemma: '회사원',
            de: 'ist Büroangestellter',
            pos: 'Nomen',
            pronunciation: '[회사워니에요]',
            parts: [
              { text: '회사원', gloss: 'Büroangestellter' },
              { text: '이에요', gloss: 'sein (höflich)' },
            ],
          },
        ],
      },
      {
        ko: '저는 언니하고 남동생이 있어요.',
        de: 'Ich habe eine ältere Schwester und einen jüngeren Bruder.',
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
            surface: '언니하고',
            lemma: '언니',
            de: 'ältere Schwester (einer Frau) und',
            pos: 'Nomen',
            parts: [
              { text: '언니', gloss: 'ältere Schwester' },
              { text: '하고', gloss: 'und (umgangssprachlich)' },
            ],
            grammarIds: ['g-hago'],
          },
          {
            surface: '남동생이',
            lemma: '남동생',
            de: 'jüngerer Bruder (Subjekt)',
            pos: 'Nomen',
            parts: [
              { text: '남동생', gloss: 'jüngerer Bruder' },
              { text: '이', gloss: 'Subjektpartikel' },
            ],
            grammarIds: ['g-subject'],
          },
          {
            surface: '있어요',
            punct: '.',
            lemma: '있다',
            de: 'habe / sind da',
            pos: 'Verb',
            pronunciation: '[이써요]',
            parts: [
              { text: '있-', gloss: 'haben / existieren' },
              { text: '-어요', gloss: 'Präsens, höflich' },
            ],
            grammarIds: ['g-itta'],
          },
        ],
      },
      {
        ko: '남동생은 강아지가 없어요.',
        de: 'Mein jüngerer Bruder hat keinen Hund.',
        tokens: [
          {
            surface: '남동생은',
            lemma: '남동생',
            de: 'der jüngere Bruder',
            pos: 'Nomen',
            parts: [
              { text: '남동생', gloss: 'jüngerer Bruder' },
              { text: '은', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '강아지가',
            lemma: '강아지',
            de: 'Hund / Welpe (Subjekt)',
            pos: 'Nomen',
            parts: [
              { text: '강아지', gloss: 'Welpe / Hund' },
              { text: '가', gloss: 'Subjektpartikel' },
            ],
            grammarIds: ['g-subject'],
          },
          {
            surface: '없어요',
            punct: '.',
            lemma: '없다',
            de: 'hat nicht / ist nicht da',
            pos: 'Verb',
            pronunciation: '[업써요]',
            parts: [
              { text: '없-', gloss: 'nicht haben / nicht da sein' },
              { text: '-어요', gloss: 'Präsens, höflich' },
            ],
            grammarIds: ['g-itta'],
          },
        ],
      },
      {
        ko: '그렇지만 우리 집에 고양이가 있어요.',
        de: 'Aber in unserem Haus gibt es eine Katze.',
        tokens: [
          {
            surface: '그렇지만',
            lemma: '그렇지만',
            de: 'aber / jedoch',
            pos: 'Konjunktion',
            pronunciation: '[그러치만]',
            parts: [{ text: '그렇지만', gloss: 'aber' }],
          },
          {
            surface: '우리',
            lemma: '우리',
            de: 'unser',
            pos: 'Pronomen',
            parts: [{ text: '우리', gloss: 'unser' }],
          },
          {
            surface: '집에',
            lemma: '집',
            de: 'zu Hause / im Haus',
            pos: 'Nomen',
            pronunciation: '[지베]',
            parts: [
              { text: '집', gloss: 'Haus' },
              { text: '에', gloss: 'Ort (statisch)' },
            ],
          },
          {
            surface: '고양이가',
            lemma: '고양이',
            de: 'eine Katze (Subjekt)',
            pos: 'Nomen',
            parts: [
              { text: '고양이', gloss: 'Katze' },
              { text: '가', gloss: 'Subjektpartikel' },
            ],
            grammarIds: ['g-subject'],
          },
          {
            surface: '있어요',
            punct: '.',
            lemma: '있다',
            de: 'gibt es / ist da',
            pos: 'Verb',
            pronunciation: '[이써요]',
            parts: [
              { text: '있-', gloss: 'da sein' },
              { text: '-어요', gloss: 'Präsens, höflich' },
            ],
            grammarIds: ['g-itta'],
          },
        ],
      },
      {
        ko: '고양이가 아주 귀여워요.',
        de: 'Die Katze ist sehr süß.',
        tokens: [
          {
            surface: '고양이가',
            lemma: '고양이',
            de: 'die Katze (Subjekt)',
            pos: 'Nomen',
            parts: [
              { text: '고양이', gloss: 'Katze' },
              { text: '가', gloss: 'Subjektpartikel' },
            ],
            grammarIds: ['g-subject'],
          },
          {
            surface: '아주',
            lemma: '아주',
            de: 'sehr',
            pos: 'Adverb',
            parts: [{ text: '아주', gloss: 'sehr' }],
          },
          {
            surface: '귀여워요',
            punct: '.',
            lemma: '귀엽다',
            de: 'ist süß / niedlich',
            pos: 'Adjektiv',
            parts: [
              { text: '귀엽-', gloss: 'niedlich sein' },
              { text: '-어요', gloss: 'Präsens, höflich (ㅂ→우)' },
            ],
          },
        ],
      },
    ],
    vocab: [
      { ko: '집', de: 'Haus / Zuhause', pos: 'Nomen', lemma: '집' },
      { ko: '어머니', de: 'Mutter', pos: 'Nomen', lemma: '어머니' },
      { ko: '아버지', de: 'Vater', pos: 'Nomen', lemma: '아버지' },
      { ko: '선생님', de: 'Lehrer/in', pos: 'Nomen', lemma: '선생님' },
      { ko: '회사원', de: 'Büroangestellte/r', pos: 'Nomen', lemma: '회사원' },
      { ko: '언니', de: 'ältere Schwester (einer Frau)', pos: 'Nomen', lemma: '언니' },
      { ko: '남동생', de: 'jüngerer Bruder', pos: 'Nomen', lemma: '남동생' },
      { ko: '고양이', de: 'Katze', pos: 'Nomen', lemma: '고양이' },
      { ko: '있다', de: 'haben / da sein', pos: 'Verb', lemma: '있다' },
      { ko: '없다', de: 'nicht haben / nicht da sein', pos: 'Verb', lemma: '없다' },
    ],
    grammar: [
      {
        id: 'g-subject',
        title: 'Subjektpartikel (이 / 가)',
        formula: 'N + 이 (mit 받침) / 가 (ohne 받침)',
        explanation:
          'Markiert das grammatische Subjekt, besonders vor Adjektiven sowie vor 있다 und 없다.',
        examples: [
          { ko: '고양이가 귀여워요.', de: 'Die Katze ist süß.' },
          { ko: '남동생이 있어요.', de: 'Ich habe einen jüngeren Bruder.' },
        ],
      },
      {
        id: 'g-itta',
        title: 'Haben & Existenz (있다 / 없다)',
        formula: 'N + 이/가 있어요 / 없어요',
        explanation:
          'Drückt sowohl Besitz („haben“) als auch Anwesenheit („da sein / es gibt“) aus. Das Gezählte oder Besessene steht mit 이/가, nicht mit 을/를!',
        examples: [
          { ko: '우리 집에 고양이가 있어요.', de: 'Bei uns zu Hause gibt es eine Katze.' },
          { ko: '강아지가 없어요.', de: 'Es gibt keinen Hund / Ich habe keinen Hund.' },
        ],
      },
      {
        id: 'g-hago',
        title: 'Aufzählung „und“ (하고)',
        formula: 'N₁ + 하고 + N₂',
        explanation:
          'Verbindet zwei Nomen im gesprochenen Alltag. Anders als 와/과 ändert sich 하고 unabhängig vom 받침 nicht.',
        examples: [
          { ko: '언니하고 남동생이 있어요.', de: 'Ich habe eine ältere Schwester und einen jüngeren Bruder.' },
          { ko: '빵하고 우유를 먹어요.', de: 'Ich esse Brot und trinke Milch.' },
        ],
      },
    ],
    quiz: [
      {
        question: 'Welchen Beruf hat der Vater in der Geschichte?',
        options: ['Lehrer', 'Arzt', 'Büroangestellter'],
        answerIndex: 2,
        feedback: 'Richtig! „아버지는 회사원이에요.“ – 회사원 bedeutet Büroangestellter.',
      },
      {
        question: 'Welches Haustier gibt es in der Familie?',
        options: ['Einen Hund (강아지)', 'Eine Katze (고양이)', 'Kein Haustier'],
        answerIndex: 1,
        feedback: 'Stimmt! Sie haben keinen Hund, aber eine süße Katze zu Hause.',
      },
      {
        question: 'Welche Partikel steht in „남동생이 있어요“ vor 있어요?',
        options: ['을/를 (Objekt)', '이/가 (Subjekt)', '은/는 (Thema)'],
        answerIndex: 1,
        feedback: 'Genau! Vor 있다/없다 steht das Vorhandene immer mit der Subjektpartikel 이/가.',
      },
    ],
    translation:
      'Unser Haus ist in Berlin. Meine Mutter ist Lehrerin. Mein Vater ist Büroangestellter. Ich habe eine ältere Schwester und einen jüngeren Bruder. Mein jüngerer Bruder hat keinen Hund. Aber bei uns zu Hause gibt es eine Katze. Die Katze ist sehr süß.',
  },

  // =========================================================================
  // 3. Woche 2 – Café
  // =========================================================================
  {
    id: 'l1-cafe',
    level: 1,
    week: 2,
    title: { ko: '카페에 가요', de: 'Ins Café gehen' },
    topic: 'Café',
    sentences: [
      {
        ko: '오늘 저는 친구하고 카페에 가요.',
        de: 'Heute gehe ich mit einer Freundin ins Café.',
        tokens: [
          {
            surface: '오늘',
            lemma: '오늘',
            de: 'heute',
            pos: 'Adverb',
            parts: [{ text: '오늘', gloss: 'heute (ohne Partikel)' }],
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
            surface: '친구하고',
            lemma: '친구',
            de: 'mit einer Freundin',
            pos: 'Nomen',
            parts: [
              { text: '친구', gloss: 'Freund/in' },
              { text: '하고', gloss: 'mit / zusammen mit' },
            ],
          },
          {
            surface: '카페에',
            lemma: '카페',
            de: 'ins Café',
            pos: 'Nomen',
            parts: [
              { text: '카페', gloss: 'Café' },
              { text: '에', gloss: 'Zielpartikel' },
            ],
            grammarIds: ['g-e-dest'],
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
        ko: '이 카페는 아주 예뻐요.',
        de: 'Dieses Café ist sehr schön.',
        tokens: [
          {
            surface: '이',
            lemma: '이',
            de: 'dieses',
            pos: 'Pronomen',
            parts: [{ text: '이', gloss: 'dieser/dieses' }],
          },
          {
            surface: '카페는',
            lemma: '카페',
            de: 'Café',
            pos: 'Nomen',
            parts: [
              { text: '카페', gloss: 'Café' },
              { text: '는', gloss: 'Themapartikel' },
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
            surface: '예뻐요',
            punct: '.',
            lemma: '예쁘다',
            de: 'ist schön / hübsch',
            pos: 'Adjektiv',
            parts: [
              { text: '예쁘-', gloss: 'hübsch sein' },
              { text: '-어요', gloss: 'Präsens, höflich (ㅡ-Ausfall)' },
            ],
          },
        ],
      },
      {
        ko: '저는 따뜻한 커피를 마셔요.',
        de: 'Ich trinke einen warmen Kaffee.',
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
            surface: '커피를',
            lemma: '커피',
            de: 'Kaffee (Objekt)',
            pos: 'Nomen',
            parts: [
              { text: '커피', gloss: 'Kaffee' },
              { text: '를', gloss: 'Objektpartikel' },
            ],
            grammarIds: ['g-object'],
          },
          {
            surface: '마셔요',
            punct: '.',
            lemma: '마시다',
            de: 'trinke',
            pos: 'Verb',
            parts: [
              { text: '마시-', gloss: 'trinken' },
              { text: '-어요', gloss: 'Präsens, höflich (ㅣ+어→ㅕ)' },
            ],
            grammarIds: ['g-ayo-eoyo'],
          },
        ],
      },
      {
        ko: '친구는 차와 케이크를 좋아해요.',
        de: 'Meine Freundin mag Tee und Kuchen.',
        tokens: [
          {
            surface: '친구는',
            lemma: '친구',
            de: 'die Freundin',
            pos: 'Nomen',
            parts: [
              { text: '친구', gloss: 'Freund/in' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '차와',
            lemma: '차',
            de: 'Tee und',
            pos: 'Nomen',
            parts: [
              { text: '차', gloss: 'Tee' },
              { text: '와', gloss: 'und (ohne 받침)' },
            ],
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
            grammarIds: ['g-object'],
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
        ko: '우리는 딸기 케이크를 먹어요.',
        de: 'Wir essen Erdbeerkuchen.',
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
            surface: '딸기',
            lemma: '딸기',
            de: 'Erdbeere',
            pos: 'Nomen',
            parts: [{ text: '딸기', gloss: 'Erdbeere' }],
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
            grammarIds: ['g-object'],
          },
          {
            surface: '먹어요',
            punct: '.',
            lemma: '먹다',
            de: 'essen',
            pos: 'Verb',
            pronunciation: '[머거요]',
            parts: [
              { text: '먹-', gloss: 'essen' },
              { text: '-어요', gloss: 'Präsens, höflich' },
            ],
            grammarIds: ['g-ayo-eoyo'],
          },
        ],
      },
      {
        ko: '케이크가 정말 맛있어요!',
        de: 'Der Kuchen ist wirklich lecker!',
        tokens: [
          {
            surface: '케이크가',
            lemma: '케이크',
            de: 'der Kuchen (Subjekt)',
            pos: 'Nomen',
            parts: [
              { text: '케이크', gloss: 'Kuchen' },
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
            surface: '맛있어요',
            punct: '!',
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
        ko: '커피는 아주 싸요.',
        de: 'Der Kaffee ist sehr günstig.',
        tokens: [
          {
            surface: '커피는',
            lemma: '커피',
            de: 'der Kaffee',
            pos: 'Nomen',
            parts: [
              { text: '커피', gloss: 'Kaffee' },
              { text: '는', gloss: 'Themapartikel' },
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
            surface: '싸요',
            punct: '.',
            lemma: '싸다',
            de: 'ist günstig',
            pos: 'Adjektiv',
            parts: [
              { text: '싸-', gloss: 'günstig sein' },
              { text: '-아요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
    ],
    vocab: [
      { ko: '카페', de: 'Café', pos: 'Nomen', lemma: '카페' },
      { ko: '친구', de: 'Freund/in', pos: 'Nomen', lemma: '친구' },
      { ko: '커피', de: 'Kaffee', pos: 'Nomen', lemma: '커피' },
      { ko: '차', de: 'Tee', pos: 'Nomen', lemma: '차' },
      { ko: '케이크', de: 'Kuchen', pos: 'Nomen', lemma: '케이크' },
      { ko: '딸기', de: 'Erdbeere', pos: 'Nomen', lemma: '딸기' },
      { ko: '마시다', de: 'trinken', pos: 'Verb', lemma: '마시다' },
      { ko: '좋아하다', de: 'mögen', pos: 'Verb', lemma: '좋아하다' },
      { ko: '맛있다', de: 'lecker sein', pos: 'Adjektiv', lemma: '맛있다' },
      { ko: '싸다', de: 'billig / günstig sein', pos: 'Adjektiv', lemma: '싸다' },
    ],
    grammar: [
      {
        id: 'g-object',
        title: 'Objektpartikel (을 / 를)',
        formula: 'N + 을 (mit 받침) / 를 (ohne 받침)',
        explanation:
          'Kennzeichnet das direkte Objekt bei Handlungsverben wie 먹다 (essen), 마시다 (trinken) oder 좋아하다 (mögen).',
        examples: [
          { ko: '커피를 마셔요.', de: 'Ich trinke Kaffee.' },
          { ko: '빵을 먹어요.', de: 'Ich esse Brot.' },
        ],
      },
      {
        id: 'g-e-dest',
        title: 'Zielpartikel (에)',
        formula: 'Ort + 에 + 가다 / 오다',
        explanation:
          'Bei Bewegungsverben wie 가다 (gehen) und 오다 (kommen) gibt 에 das Ziel („wohin?“) an.',
        examples: [
          { ko: '카페에 가요.', de: 'Ich gehe ins Café.' },
          { ko: '학교에 와요.', de: 'Ich komme zur Schule.' },
        ],
      },
      {
        id: 'g-ayo-eoyo',
        title: 'Vokalharmonie bei -아요 / -어요',
        formula: '아/오 → -아요 · andere Vokale → -어요 · 이+어 → 여',
        explanation:
          'Endet die letzte Stammsilbe auf ㅏ oder ㅗ, folgt -아요; sonst -어요. Bei Verben auf -ㅣ (wie 마시다) verschmilzt ㅣ + 어 zu ㅕ.',
        examples: [
          { ko: '주스를 마셔요.', de: 'Ich trinke Saft.' },
          { ko: '김치를 먹어요.', de: 'Ich esse Kimchi.' },
        ],
      },
    ],
    quiz: [
      {
        question: 'Was trinkt die Erzählerin im Café?',
        options: ['Kalten Saft', 'Warmen Kaffee', 'Grünen Tee'],
        answerIndex: 1,
        feedback: 'Richtig! „저는 따뜻한 커피를 마셔요.“ – Sie trinkt warmen Kaffee.',
      },
      {
        question: 'Welchen Kuchen essen die beiden zusammen?',
        options: ['Schokoladenkuchen', 'Apfelkuchen', 'Erdbeerkuchen'],
        answerIndex: 2,
        feedback: 'Genau! 딸기 케이크 ist Erdbeerkuchen.',
      },
      {
        question: 'Wie ist der Preis für den Kaffee?',
        options: ['Sehr teuer', 'Sehr günstig', 'Kostenlos'],
        answerIndex: 1,
        feedback: 'Richtig! „아주 싸요“ bedeutet „ist sehr günstig“.',
      },
    ],
    translation:
      'Heute gehe ich mit meiner Freundin ins Café. Dieses Café ist sehr schön. Ich trinke einen warmen Kaffee. Meine Freundin mag Tee und Kuchen. Wir essen Erdbeerkuchen. Der Kuchen ist wirklich lecker! Der Kaffee ist sehr günstig.',
  },

  // =========================================================================
  // 4. Woche 3 – Wetter
  // =========================================================================
  {
    id: 'l1-wetter',
    level: 1,
    week: 3,
    title: { ko: '오늘 날씨', de: 'Das Wetter heute' },
    topic: 'Wetter',
    sentences: [
      {
        ko: '오늘 날씨가 아주 좋아요.',
        de: 'Heute ist das Wetter sehr schön.',
        tokens: [
          {
            surface: '오늘',
            lemma: '오늘',
            de: 'heute',
            pos: 'Adverb',
            parts: [{ text: '오늘', gloss: 'heute' }],
            grammarIds: ['g-time-zero'],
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
            surface: '아주',
            lemma: '아주',
            de: 'sehr',
            pos: 'Adverb',
            parts: [{ text: '아주', gloss: 'sehr' }],
          },
          {
            surface: '좋아요',
            punct: '.',
            lemma: '좋다',
            de: 'ist gut / schön',
            pos: 'Adjektiv',
            pronunciation: '[조아요]',
            parts: [
              { text: '좋-', gloss: 'gut sein' },
              { text: '-아요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '아침에는 조금 추워요.',
        de: 'Am Morgen ist es ein wenig kalt.',
        tokens: [
          {
            surface: '아침에는',
            lemma: '아침',
            de: 'am Morgen (Kontrast)',
            pos: 'Nomen',
            pronunciation: '[아치메는]',
            parts: [
              { text: '아침', gloss: 'Morgen' },
              { text: '에', gloss: 'Zeitpunkt' },
              { text: '는', gloss: 'Kontrastpartikel' },
            ],
          },
          {
            surface: '조금',
            lemma: '조금',
            de: 'ein wenig',
            pos: 'Adverb',
            parts: [{ text: '조금', gloss: 'ein bisschen' }],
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
            grammarIds: ['g-b-irreg'],
          },
        ],
      },
      {
        ko: '그렇지만 낮에는 따뜻해요.',
        de: 'Aber tagsüber ist es warm.',
        tokens: [
          {
            surface: '그렇지만',
            lemma: '그렇지만',
            de: 'aber',
            pos: 'Konjunktion',
            pronunciation: '[그러치만]',
            parts: [{ text: '그렇지만', gloss: 'aber' }],
            grammarIds: ['g-conj'],
          },
          {
            surface: '낮에는',
            lemma: '낮',
            de: 'tagsüber',
            pos: 'Nomen',
            pronunciation: '[나제는]',
            parts: [
              { text: '낮', gloss: 'Tag / Tageszeit' },
              { text: '에', gloss: 'Zeitpunkt' },
              { text: '는', gloss: 'Kontrastpartikel' },
            ],
          },
          {
            surface: '따뜻해요',
            punct: '.',
            lemma: '따뜻하다',
            de: 'ist warm',
            pos: 'Adjektiv',
            pronunciation: '[따뜨태요]',
            parts: [
              { text: '따뜻하-', gloss: 'warm sein' },
              { text: '-여요', gloss: 'Präsens, höflich (해요)' },
            ],
          },
        ],
      },
      {
        ko: '지금 비가 와요.',
        de: 'Jetzt regnet es.',
        tokens: [
          {
            surface: '지금',
            lemma: '지금',
            de: 'jetzt',
            pos: 'Adverb',
            parts: [{ text: '지금', gloss: 'jetzt' }],
            grammarIds: ['g-time-zero'],
          },
          {
            surface: '비가',
            lemma: '비',
            de: 'Regen (Subjekt)',
            pos: 'Nomen',
            parts: [
              { text: '비', gloss: 'Regen' },
              { text: '가', gloss: 'Subjektpartikel' },
            ],
          },
          {
            surface: '와요',
            punct: '.',
            lemma: '오다',
            de: 'kommt (fällt)',
            pos: 'Verb',
            parts: [
              { text: '오-', gloss: 'kommen' },
              { text: '-아요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '그래서 저는 집에 있어요.',
        de: 'Deshalb bin ich zu Hause.',
        tokens: [
          {
            surface: '그래서',
            lemma: '그래서',
            de: 'deshalb',
            pos: 'Konjunktion',
            parts: [{ text: '그래서', gloss: 'deshalb' }],
            grammarIds: ['g-conj'],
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
            surface: '있어요',
            punct: '.',
            lemma: '있다',
            de: 'bin',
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
        ko: '집이 따뜻하고 편안해요.',
        de: 'Zu Hause ist es warm und gemütlich.',
        tokens: [
          {
            surface: '집이',
            lemma: '집',
            de: 'das Zuhause (Subjekt)',
            pos: 'Nomen',
            pronunciation: '[지비]',
            parts: [
              { text: '집', gloss: 'Zuhause' },
              { text: '이', gloss: 'Subjektpartikel' },
            ],
          },
          {
            surface: '따뜻하고',
            lemma: '따뜻하다',
            de: 'warm und',
            pos: 'Adjektiv',
            pronunciation: '[따뜨타고]',
            parts: [
              { text: '따뜻하-', gloss: 'warm sein' },
              { text: '-고', gloss: 'und (Verbindung)' },
            ],
          },
          {
            surface: '편안해요',
            punct: '.',
            lemma: '편안하다',
            de: 'ist gemütlich / angenehm',
            pos: 'Adjektiv',
            pronunciation: '[펴난해요]',
            parts: [
              { text: '편안하-', gloss: 'angenehm sein' },
              { text: '-여요', gloss: 'Präsens, höflich (해요)' },
            ],
          },
        ],
      },
      {
        ko: '내일은 날씨가 더워요.',
        de: 'Morgen wird es heiß.',
        tokens: [
          {
            surface: '내일은',
            lemma: '내일',
            de: 'morgen (Kontrast)',
            pos: 'Nomen',
            pronunciation: '[내이른]',
            parts: [
              { text: '내일', gloss: 'morgen' },
              { text: '은', gloss: 'Kontrastpartikel' },
            ],
            grammarIds: ['g-time-zero'],
          },
          {
            surface: '날씨가',
            lemma: '날씨',
            de: 'das Wetter',
            pos: 'Nomen',
            parts: [
              { text: '날씨', gloss: 'Wetter' },
              { text: '가', gloss: 'Subjektpartikel' },
            ],
          },
          {
            surface: '더워요',
            punct: '.',
            lemma: '덥다',
            de: 'ist heiß',
            pos: 'Adjektiv',
            parts: [
              { text: '덥-', gloss: 'heiß sein' },
              { text: '-어요', gloss: 'Präsens, höflich (ㅂ→우)' },
            ],
            grammarIds: ['g-b-irreg'],
          },
        ],
      },
    ],
    vocab: [
      { ko: '오늘', de: 'heute', pos: 'Nomen', lemma: '오늘' },
      { ko: '내일', de: 'morgen', pos: 'Nomen', lemma: '내일' },
      { ko: '지금', de: 'jetzt', pos: 'Adverb', lemma: '지금' },
      { ko: '날씨', de: 'Wetter', pos: 'Nomen', lemma: '날씨' },
      { ko: '비', de: 'Regen', pos: 'Nomen', lemma: '비' },
      { ko: '춥다', de: 'kalt sein', pos: 'Adjektiv', lemma: '춥다' },
      { ko: '덥다', de: 'heiß sein', pos: 'Adjektiv', lemma: '덥다' },
      { ko: '따뜻하다', de: 'warm sein', pos: 'Adjektiv', lemma: '따뜻하다' },
      { ko: '그렇지만', de: 'aber', pos: 'Konjunktion', lemma: '그렇지만' },
      { ko: '그래서', de: 'deshalb', pos: 'Konjunktion', lemma: '그래서' },
    ],
    grammar: [
      {
        id: 'g-b-irreg',
        title: 'ㅂ-unregelmäßige Adjektive (춥다 / 덥다)',
        formula: 'Stamm auf ㅂ → 우 + -어요 = -워요',
        explanation:
          'Bei vielen Adjektiven auf ㅂ fällt das ㅂ vor Vokalen weg und wird zu 우. Zusammen mit -어요 entsteht -워요 (춥다 → 추워요, 덥다 → 더워요).',
        examples: [
          { ko: '아침에는 추워요.', de: 'Am Morgen ist es kalt.' },
          { ko: '내일은 더워요.', de: 'Morgen ist es heiß.' },
        ],
      },
      {
        id: 'g-time-zero',
        title: 'Relative Zeitwörter ohne Partikel (Ø)',
        formula: '오늘 / 내일 / 지금 + Ø (kein 에!)',
        explanation:
          'Relative Zeitangaben wie 오늘 (heute), 내일 (morgen) oder 지금 (jetzt) stehen niemals mit der Zeitpartikel 에.',
        examples: [
          { ko: '오늘 날씨가 좋아요.', de: 'Heute ist das Wetter schön.' },
          { ko: '지금 비가 와요.', de: 'Jetzt regnet es.' },
        ],
      },
      {
        id: 'g-conj',
        title: 'Satzverknüpfung (그렇지만 / 그래서)',
        formula: 'Satz 1. 그렇지만 / 그래서 Satz 2.',
        explanation:
          '그렇지만 leitet einen Gegensatz ein („aber“), 그래서 eine Folge („deshalb“).',
        examples: [
          { ko: '추워요. 그렇지만 집은 따뜻해요.', de: 'Es ist kalt. Aber zu Hause ist es warm.' },
          { ko: '비가 와요. 그래서 집에 있어요.', de: 'Es regnet. Deshalb bin ich zu Hause.' },
        ],
      },
    ],
    quiz: [
      {
        question: 'Wie ist das Wetter am Morgen?',
        options: ['Sehr heiß', 'Ein wenig kalt', 'Es schneit'],
        answerIndex: 1,
        feedback: 'Richtig! „아침에는 조금 추워요.“ – Morgens ist es ein bisschen kalt.',
      },
      {
        question: 'Warum bleibt die Person jetzt zu Hause?',
        options: ['Weil es regnet.', 'Weil es zu heiß ist.', 'Weil sie arbeitet.'],
        answerIndex: 0,
        feedback: 'Genau! „지금 비가 와요. 그래서 저는 집에 있어요.“',
      },
      {
        question: 'Welcher Satz ist grammatisch richtig?',
        options: ['오늘에 날씨가 좋아요.', '오늘 날씨가 좋아요.', '오늘를 날씨가 좋아요.'],
        answerIndex: 1,
        feedback: 'Richtig! Nach 오늘, 내일, 지금 steht niemals 에.',
      },
    ],
    translation:
      'Heute ist das Wetter sehr schön. Am Morgen ist es ein wenig kalt. Aber tagsüber ist es warm. Jetzt regnet es. Deshalb bin ich zu Hause. Zu Hause ist es warm und gemütlich. Morgen wird es heiß.',
  },

  // =========================================================================
  // 5. Woche 3 – Essen
  // =========================================================================
  {
    id: 'l1-essen',
    level: 1,
    week: 3,
    title: { ko: '맛있는 점심', de: 'Leckeres Mittagessen' },
    topic: 'Essen',
    sentences: [
      {
        ko: '점심 시간이에요.',
        de: 'Es ist Mittagszeit.',
        tokens: [
          {
            surface: '점심',
            lemma: '점심',
            de: 'Mittagessen / Mittag',
            pos: 'Nomen',
            parts: [{ text: '점심', gloss: 'Mittag' }],
          },
          {
            surface: '시간이에요',
            punct: '.',
            lemma: '시간',
            de: 'ist Zeit',
            pos: 'Nomen',
            pronunciation: '[시가니에요]',
            parts: [
              { text: '시간', gloss: 'Zeit' },
              { text: '이에요', gloss: 'sein (höflich)' },
            ],
          },
        ],
      },
      {
        ko: '저는 민수하고 한국 식당에 가요.',
        de: 'Ich gehe mit Minsu in ein koreanisches Restaurant.',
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
            surface: '민수하고',
            lemma: '민수',
            de: 'mit Minsu',
            pos: 'Eigenname',
            parts: [
              { text: '민수', gloss: 'Minsu' },
              { text: '하고', gloss: 'mit' },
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
            surface: '식당에',
            lemma: '식당',
            de: 'ins Restaurant',
            pos: 'Nomen',
            pronunciation: '[식땅에]',
            parts: [
              { text: '식당', gloss: 'Restaurant' },
              { text: '에', gloss: 'Zielpartikel' },
            ],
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
        ko: '이 식당은 불고기가 유명해요.',
        de: 'Dieses Restaurant ist berühmt für Bulgogi.',
        tokens: [
          {
            surface: '이',
            lemma: '이',
            de: 'dieses',
            pos: 'Pronomen',
            parts: [{ text: '이', gloss: 'dieses' }],
          },
          {
            surface: '식당은',
            lemma: '식당',
            de: 'das Restaurant',
            pos: 'Nomen',
            pronunciation: '[식땅은]',
            parts: [
              { text: '식당', gloss: 'Restaurant' },
              { text: '은', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '불고기가',
            lemma: '불고기',
            de: 'Bulgogi (Subjekt)',
            pos: 'Nomen',
            parts: [
              { text: '불고기', gloss: 'Bulgogi (mariniertes Rindfleisch)' },
              { text: '가', gloss: 'Subjektpartikel' },
            ],
          },
          {
            surface: '유명해요',
            punct: '.',
            lemma: '유명하다',
            de: 'ist berühmt',
            pos: 'Adjektiv',
            parts: [
              { text: '유명하-', gloss: 'berühmt sein' },
              { text: '-여요', gloss: 'Präsens, höflich (해요)' },
            ],
          },
        ],
      },
      {
        ko: '저는 불고기와 밥을 먹어요.',
        de: 'Ich esse Bulgogi und Reis.',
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
            surface: '불고기와',
            lemma: '불고기',
            de: 'Bulgogi und',
            pos: 'Nomen',
            parts: [
              { text: '불고기', gloss: 'Bulgogi' },
              { text: '와', gloss: 'und (ohne 받침)' },
            ],
            grammarIds: ['g-wa-gwa'],
          },
          {
            surface: '밥을',
            lemma: '밥',
            de: 'Reis (Objekt)',
            pos: 'Nomen',
            pronunciation: '[바블]',
            parts: [
              { text: '밥', gloss: 'gekochter Reis' },
              { text: '을', gloss: 'Objektpartikel' },
            ],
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
      {
        ko: '민수는 라면과 김치를 먹어요.',
        de: 'Minsu isst Ramen und Kimchi.',
        tokens: [
          {
            surface: '민수는',
            lemma: '민수',
            de: 'Minsu',
            pos: 'Eigenname',
            parts: [
              { text: '민수', gloss: 'Minsu' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '라면과',
            lemma: '라면',
            de: 'Ramen und',
            pos: 'Nomen',
            parts: [
              { text: '라면', gloss: 'Ramen (Nudelsuppe)' },
              { text: '과', gloss: 'und (mit 받침)' },
            ],
            grammarIds: ['g-wa-gwa'],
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
            surface: '먹어요',
            punct: '.',
            lemma: '먹다',
            de: 'isst',
            pos: 'Verb',
            pronunciation: '[머거요]',
            parts: [
              { text: '먹-', gloss: 'essen' },
              { text: '-어요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '라면이 조금 매워요.',
        de: 'Die Ramen sind ein bisschen scharf.',
        tokens: [
          {
            surface: '라면이',
            lemma: '라면',
            de: 'die Ramen (Subjekt)',
            pos: 'Nomen',
            pronunciation: '[라며니]',
            parts: [
              { text: '라면', gloss: 'Ramen' },
              { text: '이', gloss: 'Subjektpartikel' },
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
            surface: '매워요',
            punct: '.',
            lemma: '맵다',
            de: 'sind scharf',
            pos: 'Adjektiv',
            parts: [
              { text: '맵-', gloss: 'scharf sein' },
              { text: '-어요', gloss: 'Präsens, höflich (ㅂ→우)' },
            ],
            grammarIds: ['g-maepda'],
          },
        ],
      },
      {
        ko: '그래서 민수는 시원한 물을 마셔요.',
        de: 'Deshalb trinkt Minsu kühles Wasser.',
        tokens: [
          {
            surface: '그래서',
            lemma: '그래서',
            de: 'deshalb',
            pos: 'Konjunktion',
            parts: [{ text: '그래서', gloss: 'deshalb' }],
          },
          {
            surface: '민수는',
            lemma: '민수',
            de: 'Minsu',
            pos: 'Eigenname',
            parts: [
              { text: '민수', gloss: 'Minsu' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '시원한',
            lemma: '시원하다',
            de: 'kühl / erfrischend',
            pos: 'Adjektiv',
            parts: [
              { text: '시원하-', gloss: 'kühl/erfrischend sein' },
              { text: '-ㄴ', gloss: 'Adjektivendung vor Nomen' },
            ],
          },
          {
            surface: '물을',
            lemma: '물',
            de: 'Wasser (Objekt)',
            pos: 'Nomen',
            pronunciation: '[무를]',
            parts: [
              { text: '물', gloss: 'Wasser' },
              { text: '을', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '마셔요',
            punct: '.',
            lemma: '마시다',
            de: 'trinkt',
            pos: 'Verb',
            parts: [
              { text: '마시-', gloss: 'trinken' },
              { text: '-어요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
    ],
    vocab: [
      { ko: '점심', de: 'Mittagessen', pos: 'Nomen', lemma: '점심' },
      { ko: '식당', de: 'Restaurant', pos: 'Nomen', lemma: '식당' },
      { ko: '불고기', de: 'Bulgogi (mariniertes Rindfleisch)', pos: 'Nomen', lemma: '불고기' },
      { ko: '밥', de: 'gekochter Reis / Mahlzeit', pos: 'Nomen', lemma: '밥' },
      { ko: '라면', de: 'Ramen (Nudelsuppe)', pos: 'Nomen', lemma: '라면' },
      { ko: '김치', de: 'Kimchi', pos: 'Nomen', lemma: '김치' },
      { ko: '물', de: 'Wasser', pos: 'Nomen', lemma: '물' },
      { ko: '맵다', de: 'scharf sein', pos: 'Adjektiv', lemma: '맵다' },
      { ko: '시원하다', de: 'kühl / erfrischend sein', pos: 'Adjektiv', lemma: '시원하다' },
    ],
    grammar: [
      {
        id: 'g-wa-gwa',
        title: 'Aufzählung (와 / 과)',
        formula: 'N₁ + 과 (mit 받침) / 와 (ohne 받침) + N₂',
        explanation:
          'Verbindet Nomen („und“), besonders in geschriebenen Texten. Nach einem Konsonanten steht 과, nach einem Vokal 와.',
        examples: [
          { ko: '불고기와 밥을 먹어요.', de: 'Ich esse Bulgogi und Reis.' },
          { ko: '라면과 김치를 먹어요.', de: 'Ich esse Ramen und Kimchi.' },
        ],
      },
      {
        id: 'g-maepda',
        title: 'Geschmack mit ㅂ-Unregelmäßigkeit (맵다)',
        formula: '맵다 → 매워요',
        explanation:
          'Wie 춥다 und 덥다 wandelt sich auch 맵다 (scharf sein) im Präsens über ㅂ → 우 zu 매워요.',
        examples: [
          { ko: '김치가 매워요.', de: 'Das Kimchi ist scharf.' },
          { ko: '라면이 조금 매워요.', de: 'Die Ramen sind ein bisschen scharf.' },
        ],
      },
    ],
    quiz: [
      {
        question: 'Wofür ist das Restaurant berühmt?',
        options: ['Für Pizza', 'Für Bulgogi', 'Für Kuchen'],
        answerIndex: 1,
        feedback: 'Richtig! „이 식당은 불고기가 유명해요.“',
      },
      {
        question: 'Was isst Minsu?',
        options: ['Bulgogi und Reis', 'Brot und Obst', 'Ramen und Kimchi'],
        answerIndex: 2,
        feedback: 'Genau! Minsu isst 라면 (Ramen) und 김치 (Kimchi).',
      },
      {
        question: 'Warum trinkt Minsu kühles Wasser?',
        options: ['Weil die Ramen scharf sind.', 'Weil es sehr heiß draußen ist.', 'Weil er keinen Kaffee mag.'],
        answerIndex: 0,
        feedback: 'Stimmt! „라면이 조금 매워요. 그래서 민수는 시원한 물을 마셔요.“',
      },
    ],
    translation:
      'Es ist Mittagszeit. Ich gehe mit Minsu in ein koreanisches Restaurant. Dieses Restaurant ist berühmt für Bulgogi. Ich esse Bulgogi und Reis. Minsu isst Ramen und Kimchi. Die Ramen sind ein bisschen scharf. Deshalb trinkt Minsu kühles Wasser.',
  },

  // =========================================================================
  // 6. Woche 4 – Einkaufen
  // =========================================================================
  {
    id: 'l1-einkaufen',
    level: 1,
    week: 4,
    title: { ko: '마트에서 쇼핑해요', de: 'Einkaufen im Supermarkt' },
    topic: 'Einkaufen',
    sentences: [
      {
        ko: '토요일 오후에 마트에 가요.',
        de: 'Am Samstagnachmittag gehe ich in den Supermarkt.',
        tokens: [
          {
            surface: '토요일',
            lemma: '토요일',
            de: 'Samstag',
            pos: 'Nomen',
            parts: [{ text: '토요일', gloss: 'Samstag' }],
          },
          {
            surface: '오후에',
            lemma: '오후',
            de: 'am Nachmittag',
            pos: 'Nomen',
            parts: [
              { text: '오후', gloss: 'Nachmittag' },
              { text: '에', gloss: 'Zeitpunkt' },
            ],
          },
          {
            surface: '마트에',
            lemma: '마트',
            de: 'in den Supermarkt',
            pos: 'Nomen',
            parts: [
              { text: '마트', gloss: 'Supermarkt' },
              { text: '에', gloss: 'Zielpartikel' },
            ],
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
        ko: '사과하고 바나나가 아주 신선해요.',
        de: 'Die Äpfel und Bananen sind sehr frisch.',
        tokens: [
          {
            surface: '사과하고',
            lemma: '사과',
            de: 'Äpfel und',
            pos: 'Nomen',
            parts: [
              { text: '사과', gloss: 'Apfel' },
              { text: '하고', gloss: 'und' },
            ],
          },
          {
            surface: '바나나가',
            lemma: '바나나',
            de: 'Bananen (Subjekt)',
            pos: 'Nomen',
            parts: [
              { text: '바나나', gloss: 'Banane' },
              { text: '가', gloss: 'Subjektpartikel' },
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
            surface: '신선해요',
            punct: '.',
            lemma: '신선하다',
            de: 'sind frisch',
            pos: 'Adjektiv',
            parts: [
              { text: '신선하-', gloss: 'frisch sein' },
              { text: '-여요', gloss: 'Präsens, höflich (해요)' },
            ],
          },
        ],
      },
      {
        ko: '이 수박은 얼마예요?',
        de: 'Wie viel kostet diese Wassermelone?',
        tokens: [
          {
            surface: '이',
            lemma: '이',
            de: 'diese',
            pos: 'Pronomen',
            parts: [{ text: '이', gloss: 'diese/r/s' }],
          },
          {
            surface: '수박은',
            lemma: '수박',
            de: 'Wassermelone',
            pos: 'Nomen',
            pronunciation: '[수바근]',
            parts: [
              { text: '수박', gloss: 'Wassermelone' },
              { text: '은', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '얼마예요',
            punct: '?',
            lemma: '얼마',
            de: 'wie viel ist',
            pos: 'Fragewort',
            parts: [
              { text: '얼마', gloss: 'wie viel' },
              { text: '예요', gloss: 'sein (Frage)' },
            ],
            grammarIds: ['g-eolma'],
          },
        ],
      },
      {
        ko: '수박이 크고 비싸요.',
        de: 'Die Wassermelone ist groß und teuer.',
        tokens: [
          {
            surface: '수박이',
            lemma: '수박',
            de: 'die Wassermelone (Subjekt)',
            pos: 'Nomen',
            pronunciation: '[수바기]',
            parts: [
              { text: '수박', gloss: 'Wassermelone' },
              { text: '이', gloss: 'Subjektpartikel' },
            ],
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
            grammarIds: ['g-eu-drop'],
          },
          {
            surface: '비싸요',
            punct: '.',
            lemma: '비싸다',
            de: 'ist teuer',
            pos: 'Adjektiv',
            parts: [
              { text: '비싸-', gloss: 'teuer sein' },
              { text: '-아요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '그렇지만 저 사과는 작고 싸요.',
        de: 'Aber jene Äpfel sind klein und günstig.',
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
            surface: '저',
            lemma: '저',
            de: 'jene (dort drüben)',
            pos: 'Pronomen',
            parts: [{ text: '저', gloss: 'jener/jene/jenes' }],
          },
          {
            surface: '사과는',
            lemma: '사과',
            de: 'die Äpfel (Kontrast)',
            pos: 'Nomen',
            parts: [
              { text: '사과', gloss: 'Apfel' },
              { text: '는', gloss: 'Kontrastpartikel' },
            ],
          },
          {
            surface: '작고',
            lemma: '작다',
            de: 'klein und',
            pos: 'Adjektiv',
            pronunciation: '[작꼬]',
            parts: [
              { text: '작-', gloss: 'klein sein' },
              { text: '-고', gloss: 'und' },
            ],
          },
          {
            surface: '싸요',
            punct: '.',
            lemma: '싸다',
            de: 'sind günstig',
            pos: 'Adjektiv',
            parts: [
              { text: '싸-', gloss: 'günstig sein' },
              { text: '-아요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '저는 사과와 우유를 사요.',
        de: 'Ich kaufe Äpfel und Milch.',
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
            surface: '우유를',
            lemma: '우유',
            de: 'Milch (Objekt)',
            pos: 'Nomen',
            parts: [
              { text: '우유', gloss: 'Milch' },
              { text: '를', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '사요',
            punct: '.',
            lemma: '사다',
            de: 'kaufe',
            pos: 'Verb',
            parts: [
              { text: '사-', gloss: 'kaufen' },
              { text: '-아요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '그리고 예쁜 옷을 봐요.',
        de: 'Und ich schaue mir hübsche Kleidung an.',
        tokens: [
          {
            surface: '그리고',
            lemma: '그리고',
            de: 'und (Satzanfang)',
            pos: 'Konjunktion',
            parts: [{ text: '그리고', gloss: 'und' }],
          },
          {
            surface: '예쁜',
            lemma: '예쁘다',
            de: 'hübsch (attributiv)',
            pos: 'Adjektiv',
            parts: [
              { text: '예쁘-', gloss: 'hübsch sein' },
              { text: '-ㄴ', gloss: 'Adjektivendung vor Nomen' },
            ],
            grammarIds: ['g-eu-drop'],
          },
          {
            surface: '옷을',
            lemma: '옷',
            de: 'Kleidung (Objekt)',
            pos: 'Nomen',
            pronunciation: '[오슬]',
            parts: [
              { text: '옷', gloss: 'Kleidung' },
              { text: '을', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '봐요',
            punct: '.',
            lemma: '보다',
            de: 'schaue an',
            pos: 'Verb',
            parts: [
              { text: '보-', gloss: 'sehen / anschauen' },
              { text: '-아요', gloss: 'Präsens, höflich (ㅗ+아→ㅘ)' },
            ],
          },
        ],
      },
    ],
    vocab: [
      { ko: '마트', de: 'Supermarkt', pos: 'Nomen', lemma: '마트' },
      { ko: '사과', de: 'Apfel', pos: 'Nomen', lemma: '사과' },
      { ko: '바나나', de: 'Banane', pos: 'Nomen', lemma: '바나나' },
      { ko: '수박', de: 'Wassermelone', pos: 'Nomen', lemma: '수박' },
      { ko: '우유', de: 'Milch', pos: 'Nomen', lemma: '우유' },
      { ko: '얼마', de: 'wie viel (Preis)', pos: 'Fragewort', lemma: '얼마' },
      { ko: '크다', de: 'groß sein', pos: 'Adjektiv', lemma: '크다' },
      { ko: '작다', de: 'klein sein', pos: 'Adjektiv', lemma: '작다' },
      { ko: '비싸다', de: 'teuer sein', pos: 'Adjektiv', lemma: '비싸다' },
      { ko: '사다', de: 'kaufen', pos: 'Verb', lemma: '사다' },
    ],
    grammar: [
      {
        id: 'g-eolma',
        title: 'Nach dem Preis fragen (얼마예요?)',
        formula: 'N + 은/는 얼마예요?',
        explanation:
          'Mit 얼마 („wie viel“) und 예요 fragt man beim Einkaufen höflich nach dem Preis eines Produkts.',
        examples: [
          { ko: '이 수박은 얼마예요?', de: 'Wie viel kostet diese Wassermelone?' },
          { ko: '사과는 얼마예요?', de: 'Wie viel kosten die Äpfel?' },
        ],
      },
      {
        id: 'g-eu-drop',
        title: 'ㅡ-Ausfall (크다 / 예쁘다)',
        formula: '크다 → 커요 · 예쁘다 → 예뻐요',
        explanation:
          'Endet ein Stamm auf ㅡ, fällt ㅡ vor -아요/-어요 aus. Vor -고 bleibt ㅡ dagegen erhalten (크고).',
        examples: [
          { ko: '이 신발은 커요.', de: 'Diese Schuhe sind groß.' },
          { ko: '수박이 크고 비싸요.', de: 'Die Wassermelone ist groß und teuer.' },
        ],
      },
    ],
    quiz: [
      {
        question: 'Wann geht die Person in den Supermarkt?',
        options: ['Am Sonntagmorgen', 'Am Samstagnachmittag', 'Am Montagabend'],
        answerIndex: 1,
        feedback: 'Richtig! „토요일 오후에 마트에 가요.“ – Samstagnachmittag.',
      },
      {
        question: 'Warum kauft sie Äpfel statt der Wassermelone?',
        options: [
          'Die Wassermelone ist groß und teuer, die Äpfel sind klein und günstig.',
          'Sie mag keine Wassermelonen.',
          'Der Supermarkt hat keine Wassermelonen.',
        ],
        answerIndex: 0,
        feedback: 'Genau! „수박이 크고 비싸요. 그렇지만 저 사과는 작고 싸요.“',
      },
      {
        question: 'Was kauft sie im Supermarkt?',
        options: ['Bananen und Kaffee', 'Äpfel und Milch', 'Brot und Käse'],
        answerIndex: 1,
        feedback: 'Richtig! „저는 사과와 우유를 사요.“',
      },
    ],
    translation:
      'Am Samstagnachmittag gehe ich in den Supermarkt. Die Äpfel und Bananen sind sehr frisch. Wie viel kostet diese Wassermelone? Die Wassermelone ist groß und teuer. Aber jene Äpfel sind klein und günstig. Ich kaufe Äpfel und Milch. Und ich schaue mir hübsche Kleidung an.',
  },

  // =========================================================================
  // 7. Woche 4 – Tagesablauf
  // =========================================================================
  {
    id: 'l1-tagesablauf',
    level: 1,
    week: 4,
    title: { ko: '나의 하루', de: 'Mein Tag' },
    topic: 'Tagesablauf',
    sentences: [
      {
        ko: '저는 아침 일찍 일어나요.',
        de: 'Ich stehe morgens früh auf.',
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
            surface: '아침',
            lemma: '아침',
            de: 'morgens',
            pos: 'Nomen',
            parts: [{ text: '아침', gloss: 'Morgen' }],
          },
          {
            surface: '일찍',
            lemma: '일찍',
            de: 'früh',
            pos: 'Adverb',
            parts: [{ text: '일찍', gloss: 'früh' }],
          },
          {
            surface: '일어나요',
            punct: '.',
            lemma: '일어나다',
            de: 'stehe auf',
            pos: 'Verb',
            pronunciation: '[이러나요]',
            parts: [
              { text: '일어나-', gloss: 'aufstehen' },
              { text: '-아요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '아침에 빵과 우유를 먹어요.',
        de: 'Zum Frühstück esse ich Brot und trinke Milch.',
        tokens: [
          {
            surface: '아침에',
            lemma: '아침',
            de: 'am Morgen / zum Frühstück',
            pos: 'Nomen',
            pronunciation: '[아치메]',
            parts: [
              { text: '아침', gloss: 'Morgen' },
              { text: '에', gloss: 'Zeitpunkt' },
            ],
            grammarIds: ['g-time-e'],
          },
          {
            surface: '빵과',
            lemma: '빵',
            de: 'Brot und',
            pos: 'Nomen',
            parts: [
              { text: '빵', gloss: 'Brot' },
              { text: '과', gloss: 'und' },
            ],
          },
          {
            surface: '우유를',
            lemma: '우유',
            de: 'Milch (Objekt)',
            pos: 'Nomen',
            parts: [
              { text: '우유', gloss: 'Milch' },
              { text: '를', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '먹어요',
            punct: '.',
            lemma: '먹다',
            de: 'esse / nehme zu mir',
            pos: 'Verb',
            pronunciation: '[머거요]',
            parts: [
              { text: '먹-', gloss: 'essen' },
              { text: '-어요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '그리고 학교에 가요.',
        de: 'Und dann gehe ich zur Schule.',
        tokens: [
          {
            surface: '그리고',
            lemma: '그리고',
            de: 'und / danach',
            pos: 'Konjunktion',
            parts: [{ text: '그리고', gloss: 'und dann' }],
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
        ko: '오후에는 도서관에 가요.',
        de: 'Am Nachmittag gehe ich in die Bibliothek.',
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
            grammarIds: ['g-time-e'],
          },
          {
            surface: '도서관에',
            lemma: '도서관',
            de: 'in die Bibliothek',
            pos: 'Nomen',
            pronunciation: '[도서과네]',
            parts: [
              { text: '도서관', gloss: 'Bibliothek' },
              { text: '에', gloss: 'Zielpartikel' },
            ],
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
        ko: '저는 숙제를 열심히 해요.',
        de: 'Ich mache fleißig meine Hausaufgaben.',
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
            surface: '숙제를',
            lemma: '숙제',
            de: 'Hausaufgaben (Objekt)',
            pos: 'Nomen',
            pronunciation: '[숙쩨를]',
            parts: [
              { text: '숙제', gloss: 'Hausaufgaben' },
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
            surface: '해요',
            punct: '.',
            lemma: '하다',
            de: 'mache',
            pos: 'Verb',
            parts: [
              { text: '하-', gloss: 'tun / machen' },
              { text: '-여요', gloss: 'Präsens, höflich (해요)' },
            ],
          },
        ],
      },
      {
        ko: '요즘 저는 아주 바빠요.',
        de: 'In letzter Zeit bin ich sehr beschäftigt.',
        tokens: [
          {
            surface: '요즘',
            lemma: '요즘',
            de: 'in letzter Zeit',
            pos: 'Adverb',
            parts: [{ text: '요즘', gloss: 'heutzutage / in letzter Zeit' }],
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
            surface: '아주',
            lemma: '아주',
            de: 'sehr',
            pos: 'Adverb',
            parts: [{ text: '아주', gloss: 'sehr' }],
          },
          {
            surface: '바빠요',
            punct: '.',
            lemma: '바쁘다',
            de: 'bin beschäftigt',
            pos: 'Adjektiv',
            parts: [
              { text: '바쁘-', gloss: 'beschäftigt sein' },
              { text: '-아요', gloss: 'Präsens, höflich (ㅡ-Ausfall)' },
            ],
            grammarIds: ['g-bappeuda'],
          },
        ],
      },
      {
        ko: '밤에 조금 피곤해요.',
        de: 'Am Abend/in der Nacht bin ich ein bisschen müde.',
        tokens: [
          {
            surface: '밤에',
            lemma: '밤',
            de: 'in der Nacht',
            pos: 'Nomen',
            pronunciation: '[바메]',
            parts: [
              { text: '밤', gloss: 'Nacht' },
              { text: '에', gloss: 'Zeitpunkt' },
            ],
            grammarIds: ['g-time-e'],
          },
          {
            surface: '조금',
            lemma: '조금',
            de: 'ein wenig',
            pos: 'Adverb',
            parts: [{ text: '조금', gloss: 'ein wenig' }],
          },
          {
            surface: '피곤해요',
            punct: '.',
            lemma: '피곤하다',
            de: 'bin müde',
            pos: 'Adjektiv',
            parts: [
              { text: '피곤하-', gloss: 'müde sein' },
              { text: '-여요', gloss: 'Präsens, höflich (해요)' },
            ],
          },
        ],
      },
      {
        ko: '그래서 일찍 자요.',
        de: 'Deshalb gehe ich früh schlafen.',
        tokens: [
          {
            surface: '그래서',
            lemma: '그래서',
            de: 'deshalb',
            pos: 'Konjunktion',
            parts: [{ text: '그래서', gloss: 'deshalb' }],
          },
          {
            surface: '일찍',
            lemma: '일찍',
            de: 'früh',
            pos: 'Adverb',
            parts: [{ text: '일찍', gloss: 'früh' }],
          },
          {
            surface: '자요',
            punct: '.',
            lemma: '자다',
            de: 'schlafe',
            pos: 'Verb',
            parts: [
              { text: '자-', gloss: 'schlafen' },
              { text: '-아요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
    ],
    vocab: [
      { ko: '일어나다', de: 'aufstehen', pos: 'Verb', lemma: '일어나다' },
      { ko: '아침', de: 'Morgen / Frühstück', pos: 'Nomen', lemma: '아침' },
      { ko: '빵', de: 'Brot', pos: 'Nomen', lemma: '빵' },
      { ko: '학교', de: 'Schule', pos: 'Nomen', lemma: '학교' },
      { ko: '도서관', de: 'Bibliothek', pos: 'Nomen', lemma: '도서관' },
      { ko: '숙제', de: 'Hausaufgaben', pos: 'Nomen', lemma: '숙제' },
      { ko: '열심히', de: 'fleißig', pos: 'Adverb', lemma: '열심히' },
      { ko: '바쁘다', de: 'beschäftigt sein', pos: 'Adjektiv', lemma: '바쁘다' },
      { ko: '피곤하다', de: 'müde sein', pos: 'Adjektiv', lemma: '피곤하다' },
      { ko: '자다', de: 'schlafen', pos: 'Verb', lemma: '자다' },
    ],
    grammar: [
      {
        id: 'g-time-e',
        title: 'Zeitpartikel (에)',
        formula: 'Tageszeit / Wochentag + 에',
        explanation:
          'Anders als 오늘/내일/지금 brauchen feste Tageszeiten und Wochentage wie 아침에 (morgens), 오후에 (nachmittags) oder 밤에 (nachts) die Partikel 에.',
        examples: [
          { ko: '아침에 빵을 먹어요.', de: 'Morgens esse ich Brot.' },
          { ko: '밤에 일찍 자요.', de: 'Nachts schlafe ich früh.' },
        ],
      },
      {
        id: 'g-bappeuda',
        title: 'ㅡ-Ausfall mit ㅏ-Vokalharmonie (바쁘다)',
        formula: '바쁘다 → 바빠요',
        explanation:
          'Wenn ㅡ ausfällt, richtet sich die Endung nach dem Vokal davor: Da 바 einen ㅏ-Laut hat, folgt -아요 (바빠요).',
        examples: [
          { ko: '요즘 아주 바빠요.', de: 'In letzter Zeit bin ich sehr beschäftigt.' },
          { ko: '아침에는 바빠요.', de: 'Morgens bin ich beschäftigt.' },
        ],
      },
    ],
    quiz: [
      {
        question: 'Was isst und trinkt die Person morgens?',
        options: ['Reis und Suppe', 'Brot und Milch', 'Kuchen und Kaffee'],
        answerIndex: 1,
        feedback: 'Richtig! „아침에 빵과 우유를 먹어요.“',
      },
      {
        question: 'Wohin geht sie am Nachmittag?',
        options: ['In den Supermarkt', 'Ins Café', 'In die Bibliothek'],
        answerIndex: 2,
        feedback: 'Genau! „오후에는 도서관에 가요.“ – 도서관 bedeutet Bibliothek.',
      },
      {
        question: 'Warum geht sie früh schlafen?',
        options: ['Weil sie müde ist.', 'Weil es regnet.', 'Weil sie morgen frei hat.'],
        answerIndex: 0,
        feedback: 'Richtig! „밤에 조금 피곤해요. 그래서 일찍 자요.“',
      },
    ],
    translation:
      'Ich stehe morgens früh auf. Morgens esse ich Brot und trinke Milch. Und dann gehe ich zur Schule. Am Nachmittag gehe ich in die Bibliothek. Ich mache fleißig meine Hausaufgaben. In letzter Zeit bin ich sehr beschäftigt. Nachts bin ich ein bisschen müde. Deshalb gehe ich früh schlafen.',
  },

  // =========================================================================
  // 8. Woche 5 – Freizeit
  // =========================================================================
  {
    id: 'l1-freizeit',
    level: 1,
    week: 5,
    title: { ko: '재미있는 취미', de: 'Spannende Hobbys' },
    topic: 'Freizeit',
    sentences: [
      {
        ko: '일요일에 저는 시간이 많아요.',
        de: 'Am Sonntag habe ich viel Zeit.',
        tokens: [
          {
            surface: '일요일에',
            lemma: '일요일',
            de: 'am Sonntag',
            pos: 'Nomen',
            pronunciation: '[이료이레]',
            parts: [
              { text: '일요일', gloss: 'Sonntag' },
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
            surface: '시간이',
            lemma: '시간',
            de: 'Zeit (Subjekt)',
            pos: 'Nomen',
            pronunciation: '[시가니]',
            parts: [
              { text: '시간', gloss: 'Zeit' },
              { text: '이', gloss: 'Subjektpartikel' },
            ],
          },
          {
            surface: '많아요',
            punct: '.',
            lemma: '많다',
            de: 'ist viel / habe viel',
            pos: 'Adjektiv',
            pronunciation: '[마나요]',
            parts: [
              { text: '많-', gloss: 'viel sein' },
              { text: '-아요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '보통 한국 음악을 들어요.',
        de: 'Normalerweise höre ich koreanische Musik.',
        tokens: [
          {
            surface: '보통',
            lemma: '보통',
            de: 'normalerweise',
            pos: 'Adverb',
            parts: [{ text: '보통', gloss: 'normalerweise' }],
          },
          {
            surface: '한국',
            lemma: '한국',
            de: 'koreanisch',
            pos: 'Nomen',
            parts: [{ text: '한국', gloss: 'Korea' }],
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
            grammarIds: ['g-d-irreg'],
          },
        ],
      },
      {
        ko: '한국 노래가 아주 좋아요.',
        de: 'Koreanische Lieder sind sehr schön.',
        tokens: [
          {
            surface: '한국',
            lemma: '한국',
            de: 'koreanisch',
            pos: 'Nomen',
            parts: [{ text: '한국', gloss: 'Korea' }],
          },
          {
            surface: '노래가',
            lemma: '노래',
            de: 'Lied (Subjekt)',
            pos: 'Nomen',
            parts: [
              { text: '노래', gloss: 'Lied' },
              { text: '가', gloss: 'Subjektpartikel' },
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
            surface: '좋아요',
            punct: '.',
            lemma: '좋다',
            de: 'sind gut / schön',
            pos: 'Adjektiv',
            pronunciation: '[조아요]',
            parts: [
              { text: '좋-', gloss: 'gut sein' },
              { text: '-아요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '오빠는 태권도를 배워요.',
        de: 'Mein älterer Bruder lernt Taekwondo.',
        tokens: [
          {
            surface: '오빠는',
            lemma: '오빠',
            de: 'älterer Bruder',
            pos: 'Nomen',
            parts: [
              { text: '오빠', gloss: 'älterer Bruder (einer Frau)' },
              { text: '는', gloss: 'Themapartikel' },
            ],
          },
          {
            surface: '태권도를',
            lemma: '태권도',
            de: 'Taekwondo (Objekt)',
            pos: 'Nomen',
            pronunciation: '[태꿘도를]',
            parts: [
              { text: '태권도', gloss: 'Taekwondo' },
              { text: '를', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '배워요',
            punct: '.',
            lemma: '배우다',
            de: 'lernt',
            pos: 'Verb',
            parts: [
              { text: '배우-', gloss: 'lernen' },
              { text: '-어요', gloss: 'Präsens, höflich (ㅜ+어→ㅝ)' },
            ],
          },
        ],
      },
      {
        ko: '태권도가 정말 멋있어요.',
        de: 'Taekwondo ist wirklich cool.',
        tokens: [
          {
            surface: '태권도가',
            lemma: '태권도',
            de: 'Taekwondo (Subjekt)',
            pos: 'Nomen',
            pronunciation: '[태꿘도가]',
            parts: [
              { text: '태권도', gloss: 'Taekwondo' },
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
            surface: '멋있어요',
            punct: '.',
            lemma: '멋있다',
            de: 'ist cool / toll',
            pos: 'Adjektiv',
            pronunciation: '[머시써요]',
            parts: [
              { text: '멋있-', gloss: 'cool sein' },
              { text: '-어요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '저녁에 우리는 같이 영화를 봐요.',
        de: 'Abends schauen wir zusammen einen Film.',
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
            surface: '같이',
            lemma: '같이',
            de: 'zusammen',
            pos: 'Adverb',
            pronunciation: '[가치]',
            parts: [{ text: '같이', gloss: 'zusammen' }],
          },
          {
            surface: '영화를',
            lemma: '영화',
            de: 'Film (Objekt)',
            pos: 'Nomen',
            parts: [
              { text: '영화', gloss: 'Film' },
              { text: '를', gloss: 'Objektpartikel' },
            ],
          },
          {
            surface: '봐요',
            punct: '.',
            lemma: '보다',
            de: 'schauen',
            pos: 'Verb',
            parts: [
              { text: '보-', gloss: 'schauen' },
              { text: '-아요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
      {
        ko: '한국 영화는 아주 재미있어요.',
        de: 'Koreanische Filme sind sehr spannend.',
        tokens: [
          {
            surface: '한국',
            lemma: '한국',
            de: 'koreanisch',
            pos: 'Nomen',
            parts: [{ text: '한국', gloss: 'Korea' }],
          },
          {
            surface: '영화는',
            lemma: '영화',
            de: 'Filme',
            pos: 'Nomen',
            parts: [
              { text: '영화', gloss: 'Film' },
              { text: '는', gloss: 'Themapartikel' },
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
            surface: '재미있어요',
            punct: '.',
            lemma: '재미있다',
            de: 'sind interessant / spannend',
            pos: 'Adjektiv',
            pronunciation: '[재미이써요]',
            parts: [
              { text: '재미있-', gloss: 'interessant sein' },
              { text: '-어요', gloss: 'Präsens, höflich' },
            ],
          },
        ],
      },
    ],
    vocab: [
      { ko: '보통', de: 'normalerweise', pos: 'Adverb', lemma: '보통' },
      { ko: '음악', de: 'Musik', pos: 'Nomen', lemma: '음악' },
      { ko: '노래', de: 'Lied', pos: 'Nomen', lemma: '노래' },
      { ko: '듣다', de: 'hören', pos: 'Verb', lemma: '듣다' },
      { ko: '오빠', de: 'älterer Bruder (einer Frau)', pos: 'Nomen', lemma: '오빠' },
      { ko: '태권도', de: 'Taekwondo', pos: 'Nomen', lemma: '태권도' },
      { ko: '배우다', de: 'lernen (Fähigkeit)', pos: 'Verb', lemma: '배우다' },
      { ko: '멋있다', de: 'cool / toll sein', pos: 'Adjektiv', lemma: '멋있다' },
      { ko: '같이', de: 'zusammen', pos: 'Adverb', lemma: '같이' },
      { ko: '영화', de: 'Film', pos: 'Nomen', lemma: '영화' },
      { ko: '재미있다', de: 'interessant / spannend sein', pos: 'Adjektiv', lemma: '재미있다' },
    ],
    grammar: [
      {
        id: 'g-d-irreg',
        title: 'ㄷ-unregelmäßige Verben (듣다 → 들어요)',
        formula: 'Stamm auf ㄷ → ㄹ + -어요',
        explanation:
          'Bei ㄷ-unregelmäßigen Verben wie 듣다 (hören) oder 걷다 (gehen) verwandelt sich ㄷ vor einem Vokal in ㄹ.',
        examples: [
          { ko: '한국 음악을 들어요.', de: 'Ich höre koreanische Musik.' },
          { ko: '라디오를 들어요.', de: 'Ich höre Radio.' },
        ],
      },
      {
        id: 'g-jota-joahada',
        title: '좋다 (gut sein) vs. 좋아하다 (mögen)',
        formula: 'N + 이/가 좋아요 vs. N + 을/를 좋아해요',
        explanation:
          '좋다 ist ein Adjektiv („etwas ist gut“) und steht mit 이/가. 좋아하다 ist ein Verb („etwas mögen“) und verlangt 을/를.',
        examples: [
          { ko: '한국 노래가 좋아요.', de: 'Koreanische Lieder sind gut.' },
          { ko: '저는 한국 노래를 좋아해요.', de: 'Ich mag koreanische Lieder.' },
        ],
      },
    ],
    quiz: [
      {
        question: 'Was macht die Erzählerin normalerweise sonntags?',
        options: ['Sie liest Zeitung.', 'Sie hört koreanische Musik.', 'Sie kocht Bulgogi.'],
        answerIndex: 1,
        feedback: 'Richtig! „보통 한국 음악을 들어요.“',
      },
      {
        question: 'Welchen Sport lernt ihr älterer Bruder?',
        options: ['Fußball', 'Schwimmen', 'Taekwondo'],
        answerIndex: 2,
        feedback: 'Genau! „오빠는 태권도를 배워요.“',
      },
      {
        question: 'Wie wird „같이“ ausgesprochen?',
        options: ['[가티]', '[가치]', '[같이]'],
        answerIndex: 1,
        feedback: 'Richtig! Durch Palatalisierung wird ㅌ vor ㅣ zu ㅊ: [가치].',
      },
    ],
    translation:
      'Am Sonntag habe ich viel Zeit. Normalerweise höre ich koreanische Musik. Koreanische Lieder sind sehr schön. Mein älterer Bruder lernt Taekwondo. Taekwondo ist wirklich cool. Abends schauen wir zusammen einen Film. Koreanische Filme sind sehr spannend.',
  },
]
