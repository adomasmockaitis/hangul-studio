import type { Story } from './types'

const TRAILING_PUNCT_RE = /[.,!?…]$/
const PRONUNCIATION_RE = /^\[[^\]]+\]$/

function isBlank(value: string | undefined | null): boolean {
  return typeof value !== 'string' || value.trim().length === 0
}

/**
 * Validiert eine Geschichte gegen alle Schema- und Konsistenzregeln.
 * Gibt eine Liste von Fehlermeldungen zurück (leer = gültig).
 */
export function validateStory(s: Story): string[] {
  const errors: string[] = []
  const prefix = s?.id ? `[${s.id}]` : '[unknown]'

  if (isBlank(s.id)) {
    errors.push(`${prefix} Pflichtfeld "id" darf nicht leer sein.`)
  }
  if (s.level !== 1 && s.level !== 2 && s.level !== 3) {
    errors.push(`${prefix} "level" muss 1, 2 oder 3 sein (erhalten: ${String(s.level)}).`)
  }
  if (!Number.isInteger(s.week) || s.week < 1 || s.week > 14) {
    errors.push(`${prefix} "week" muss eine ganze Zahl zwischen 1 und 14 sein (erhalten: ${String(s.week)}).`)
  }
  if (!s.title || isBlank(s.title.ko) || isBlank(s.title.de)) {
    errors.push(`${prefix} "title.ko" und "title.de" dürfen nicht leer sein.`)
  }
  if (isBlank(s.topic)) {
    errors.push(`${prefix} "topic" darf nicht leer sein.`)
  }
  if (isBlank(s.translation)) {
    errors.push(`${prefix} "translation" darf nicht leer sein.`)
  }

  // Grammatikregeln sammeln und prüfen
  const grammarIds = new Set<string>()
  if (!Array.isArray(s.grammar) || s.grammar.length === 0) {
    errors.push(`${prefix} "grammar" muss mindestens eine Regel enthalten.`)
  } else {
    s.grammar.forEach((rule, gi) => {
      if (isBlank(rule.id)) {
        errors.push(`${prefix} grammar[${gi}].id darf nicht leer sein.`)
      } else if (grammarIds.has(rule.id)) {
        errors.push(`${prefix} Doppelte grammar-ID "${rule.id}".`)
      } else {
        grammarIds.add(rule.id)
      }
      if (isBlank(rule.title)) {
        errors.push(`${prefix} grammar[${gi}].title darf nicht leer sein.`)
      }
      if (isBlank(rule.formula)) {
        errors.push(`${prefix} grammar[${gi}].formula darf nicht leer sein.`)
      }
      if (isBlank(rule.explanation)) {
        errors.push(`${prefix} grammar[${gi}].explanation darf nicht leer sein.`)
      }
      if (!Array.isArray(rule.examples) || rule.examples.length !== 2) {
        errors.push(`${prefix} grammar[${gi}] (${rule.id}) muss genau 2 Beispiele enthalten.`)
      } else {
        rule.examples.forEach((ex, ei) => {
          if (isBlank(ex.ko) || isBlank(ex.de)) {
            errors.push(`${prefix} grammar[${gi}].examples[${ei}] braucht nicht-leeres ko und de.`)
          }
        })
      }
    })
  }

  // Vokabeln prüfen
  if (!Array.isArray(s.vocab) || s.vocab.length === 0) {
    errors.push(`${prefix} "vocab" muss mindestens einen Eintrag enthalten.`)
  } else {
    s.vocab.forEach((v, vi) => {
      if (isBlank(v.ko) || isBlank(v.de) || isBlank(v.pos) || isBlank(v.lemma)) {
        errors.push(`${prefix} vocab[${vi}] hat leere Pflichtfelder (ko, de, pos, lemma).`)
      }
    })
  }

  // Satzanzahl und Tokenisierung prüfen
  if (!Array.isArray(s.sentences) || s.sentences.length < 5 || s.sentences.length > 10) {
    errors.push(
      `${prefix} Satzanzahl muss zwischen 5 und 10 liegen (erhalten: ${Array.isArray(s.sentences) ? s.sentences.length : 0}).`,
    )
  } else {
    s.sentences.forEach((sentence, si) => {
      if (isBlank(sentence.ko)) {
        errors.push(`${prefix} sentences[${si}].ko darf nicht leer sein.`)
      }
      if (isBlank(sentence.de)) {
        errors.push(`${prefix} sentences[${si}].de darf nicht leer sein.`)
      }
      if (!Array.isArray(sentence.tokens) || sentence.tokens.length === 0) {
        errors.push(`${prefix} sentences[${si}].tokens darf nicht leer sein.`)
        return
      }

      const reconstructed = sentence.tokens
        .map((t) => `${t.surface}${t.punct ?? ''}`)
        .join(' ')

      if (reconstructed !== sentence.ko) {
        errors.push(
          `${prefix} sentences[${si}] Token-Rekonstruktion stimmt nicht mit sentence.ko überein: "${reconstructed}" !== "${sentence.ko}".`,
        )
      }

      sentence.tokens.forEach((tok, ti) => {
        const tRef = `${prefix} sentences[${si}].tokens[${ti}] ("${tok.surface}")`
        if (isBlank(tok.surface)) {
          errors.push(`${tRef} surface darf nicht leer sein.`)
        } else {
          if (/\s/.test(tok.surface)) {
            errors.push(`${tRef} surface darf keine Leerzeichen enthalten.`)
          }
          if (TRAILING_PUNCT_RE.test(tok.surface)) {
            errors.push(`${tRef} surface darf nicht mit Satzzeichen enden (gehört in punct).`)
          }
        }
        if (tok.punct !== undefined && tok.punct.length === 0) {
          errors.push(`${tRef} punct darf nicht ein leerer String sein (bei Bedarf weglassen).`)
        }
        if (isBlank(tok.lemma)) {
          errors.push(`${tRef} lemma darf nicht leer sein.`)
        }
        if (isBlank(tok.de)) {
          errors.push(`${tRef} de darf nicht leer sein.`)
        }
        if (isBlank(tok.pos)) {
          errors.push(`${tRef} pos darf nicht leer sein.`)
        }
        if (tok.pronunciation !== undefined) {
          if (!PRONUNCIATION_RE.test(tok.pronunciation) || tok.pronunciation.slice(1, -1).trim().length === 0) {
            errors.push(`${tRef} pronunciation muss Hangul in eckigen Klammern sein, z. B. "[도서과네서]".`)
          }
        }
        if (!Array.isArray(tok.parts) || tok.parts.length === 0) {
          errors.push(`${tRef} parts muss mindestens einen Eintrag enthalten.`)
        } else {
          tok.parts.forEach((p, pi) => {
            if (isBlank(p.text) || isBlank(p.gloss)) {
              errors.push(`${tRef} parts[${pi}] braucht nicht-leeres text und gloss.`)
            }
          })
        }
        if (tok.grammarIds) {
          tok.grammarIds.forEach((gid) => {
            if (!grammarIds.has(gid)) {
              errors.push(`${tRef} verweist auf unbekannte grammarId "${gid}".`)
            }
          })
        }
      })
    })
  }

  // Quiz prüfen
  if (!Array.isArray(s.quiz) || s.quiz.length !== 3) {
    errors.push(
      `${prefix} "quiz" muss genau 3 Fragen enthalten (erhalten: ${Array.isArray(s.quiz) ? s.quiz.length : 0}).`,
    )
  } else {
    s.quiz.forEach((q, qi) => {
      const qRef = `${prefix} quiz[${qi}]`
      if (isBlank(q.question)) {
        errors.push(`${qRef}.question darf nicht leer sein.`)
      }
      if (isBlank(q.feedback)) {
        errors.push(`${qRef}.feedback darf nicht leer sein.`)
      }
      if (!Array.isArray(q.options) || q.options.length < 3 || q.options.length > 4) {
        errors.push(`${qRef}.options muss 3 bis 4 Antworten enthalten.`)
      } else {
        q.options.forEach((opt, oi) => {
          if (isBlank(opt)) {
            errors.push(`${qRef}.options[${oi}] darf nicht leer sein.`)
          }
        })
      }
      if (
        !Number.isInteger(q.answerIndex) ||
        q.answerIndex < 0 ||
        !Array.isArray(q.options) ||
        q.answerIndex >= q.options.length
      ) {
        errors.push(`${qRef}.answerIndex (${String(q.answerIndex)}) ist kein gültiger Index in options.`)
      }
    })
  }

  return errors
}
