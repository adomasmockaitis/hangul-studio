export interface LocalizedText {
  ko: string
  de: string
}

export interface TokenPart {
  text: string
  gloss: string
}

export interface Token {
  /** Eojeol wie im Text, ohne nachfolgendes Satzzeichen */
  surface: string
  /** Nachfolgendes Satzzeichen (z. B. ".", "?", "!", ",") */
  punct?: string
  /** Grundform (z. B. "먹다", "도서관") */
  lemma: string
  /** Bedeutung im Kontext (Deutsch) */
  de: string
  /** Wortart (z. B. "Verb", "Nomen", "Adjektiv") */
  pos: string
  /** Hangul-Aussprache in eckigen Klammern, nur bei Abweichung von der Schreibung */
  pronunciation?: string
  /** Grammatische Zerlegung des Eojeols */
  parts: TokenPart[]
  /** Optionale Verweise auf IDs aus story.grammar */
  grammarIds?: string[]
}

export interface Sentence {
  ko: string
  de: string
  tokens: Token[]
}

export interface VocabEntry {
  ko: string
  de: string
  pos: string
  lemma: string
}

export interface GrammarExample {
  ko: string
  de: string
}

export interface GrammarRule {
  id: string
  title: string
  formula: string
  explanation: string
  examples: GrammarExample[]
}

export interface QuizQuestion {
  question: string
  options: string[]
  answerIndex: number
  feedback: string
}

export interface Story {
  id: string
  level: 1 | 2 | 3
  week: number
  title: LocalizedText
  topic: string
  sentences: Sentence[]
  vocab: VocabEntry[]
  grammar: GrammarRule[]
  quiz: QuizQuestion[]
  translation: string
}
