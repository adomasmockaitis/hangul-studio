import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  KEY_LABELS,
  KEY_TO_JAMO,
  KEYBOARD_ROWS,
  canBeFinal,
  codeToJamo,
  composeJamo,
  createComposer,
  detectKeyboardLayout,
  getKeyLabel,
} from './dubeolsik'

describe('dubeolsik – Standard-2-Set-Silben-Assembler', () => {
  describe('Alltagswörter und Sätze', () => {
    it('komponiert 안녕하세요', () => {
      expect(composeJamo(['ㅇ', 'ㅏ', 'ㄴ', 'ㄴ', 'ㅕ', 'ㅇ', 'ㅎ', 'ㅏ', 'ㅅ', 'ㅔ', 'ㅇ', 'ㅛ'])).toBe('안녕하세요')
    })

    it('komponiert 한국어', () => {
      expect(composeJamo(['ㅎ', 'ㅏ', 'ㄴ', 'ㄱ', 'ㅜ', 'ㄱ', 'ㅇ', 'ㅓ'])).toBe('한국어')
    })

    it('komponiert 읽어요 (Doppel-Batchim ㄺ)', () => {
      expect(composeJamo(['ㅇ', 'ㅣ', 'ㄹ', 'ㄱ', 'ㅇ', 'ㅓ', 'ㅇ', 'ㅛ'])).toBe('읽어요')
    })

    it('komponiert 앉다 (Doppel-Batchim ㄵ)', () => {
      expect(composeJamo(['ㅇ', 'ㅏ', 'ㄴ', 'ㅈ', 'ㄷ', 'ㅏ'])).toBe('앉다')
    })

    it('komponiert 없어요 (Doppel-Batchim ㅄ)', () => {
      expect(composeJamo(['ㅇ', 'ㅓ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㅓ', 'ㅇ', 'ㅛ'])).toBe('없어요')
    })

    it('komponiert 꽃이 (Shift-Konsonant ㄲ + Batchim ㅊ)', () => {
      expect(composeJamo(['ㄲ', 'ㅗ', 'ㅊ', 'ㅇ', 'ㅣ'])).toBe('꽃이')
    })

    it('komponiert 왜 (zusammengesetzter Vokal ㅙ)', () => {
      expect(composeJamo(['ㅇ', 'ㅗ', 'ㅐ'])).toBe('왜')
    })

    it('komponiert 의사 (zusammengesetzter Vokal ㅢ)', () => {
      expect(composeJamo(['ㅇ', 'ㅡ', 'ㅣ', 'ㅅ', 'ㅏ'])).toBe('의사')
    })

    it('komponiert 쓰다 (Shift-Konsonant ㅆ)', () => {
      expect(composeJamo(['ㅆ', 'ㅡ', 'ㄷ', 'ㅏ'])).toBe('쓰다')
    })

    it('komponiert 빨리 (Shift-Konsonant ㅃ)', () => {
      expect(composeJamo(['ㅃ', 'ㅏ', 'ㄹ', 'ㄹ', 'ㅣ'])).toBe('빨리')
    })

    it('komponiert 괜찮아요 (ㅙ + ㄶ)', () => {
      expect(composeJamo(['ㄱ', 'ㅗ', 'ㅐ', 'ㄴ', 'ㅊ', 'ㅏ', 'ㄴ', 'ㅎ', 'ㅇ', 'ㅏ', 'ㅇ', 'ㅛ'])).toBe('괜찮아요')
    })

    it('verarbeitet Leerzeichen und Satzzeichen korrekt', () => {
      expect(composeJamo(['ㅇ', 'ㅏ', 'ㄴ', 'ㄴ', 'ㅕ', 'ㅇ', ' ', 'ㅎ', 'ㅏ', 'ㄴ', 'ㄱ', 'ㅜ', 'ㄱ', '!'])).toBe(
        '안녕 한국!',
      )
    })
  })

  describe('Übertragung des Endkonsonanten bei folgendem Vokal', () => {
    it('überträgt einfachen Endkonsonanten: 갑 + ㅏ -> 가바', () => {
      expect(composeJamo(['ㄱ', 'ㅏ', 'ㅂ', 'ㅏ'])).toBe('가바')
    })

    it('überträgt zweiten Teil eines Doppel-Batchim: 닭 + ㅣ -> 달기', () => {
      expect(composeJamo(['ㄷ', 'ㅏ', 'ㄹ', 'ㄱ', 'ㅣ'])).toBe('달기')
    })

    it('überträgt zweiten Teil von ㅄ: 없 + ㅓ -> 업서', () => {
      expect(composeJamo(['ㅇ', 'ㅓ', 'ㅂ', 'ㅅ', 'ㅓ'])).toBe('업서')
    })

    it('überträgt zweiten Teil von ㄵ: 앉 + ㅏ -> 안자', () => {
      expect(composeJamo(['ㅇ', 'ㅏ', 'ㄴ', 'ㅈ', 'ㅏ'])).toBe('안자')
    })
  })

  describe('Zusammengesetzte Vokale & Grenzfälle', () => {
    it('bildet alle 7 zusammengesetzten Vokale mit Anlaut ㅇ', () => {
      expect(composeJamo(['ㅇ', 'ㅗ', 'ㅏ'])).toBe('와')
      expect(composeJamo(['ㅇ', 'ㅗ', 'ㅐ'])).toBe('왜')
      expect(composeJamo(['ㅇ', 'ㅗ', 'ㅣ'])).toBe('외')
      expect(composeJamo(['ㅇ', 'ㅜ', 'ㅓ'])).toBe('워')
      expect(composeJamo(['ㅇ', 'ㅜ', 'ㅔ'])).toBe('웨')
      expect(composeJamo(['ㅇ', 'ㅜ', 'ㅣ'])).toBe('위')
      expect(composeJamo(['ㅇ', 'ㅡ', 'ㅣ'])).toBe('의')
    })

    it('kombiniert nicht-kombinierbare Vokale nicht: 오 + ㅓ -> 오ㅓ', () => {
      expect(composeJamo(['ㅇ', 'ㅗ', 'ㅓ'])).toBe('오ㅓ')
    })

    it('kombiniert keinen dritten Vokal auf bereits zusammengesetztem Vokal: 와 + ㅣ -> 와ㅣ', () => {
      expect(composeJamo(['ㅇ', 'ㅗ', 'ㅏ', 'ㅣ'])).toBe('와ㅣ')
    })

    it('kombiniert alleinstehende Vokale ohne Anlaut: ㅗ + ㅏ -> ㅘ', () => {
      expect(composeJamo(['ㅗ', 'ㅏ'])).toBe('ㅘ')
    })

    it('trennt alleinstehende nicht-kombinierbare Vokale: ㅏ + ㅓ -> ㅏㅓ', () => {
      expect(composeJamo(['ㅏ', 'ㅓ'])).toBe('ㅏㅓ')
    })

    it('unterstützt Shift-Vokale ㅒ und ㅖ', () => {
      expect(composeJamo(['ㅇ', 'ㅒ', 'ㄱ', 'ㅣ'])).toBe('얘기')
      expect(composeJamo(['ㅇ', 'ㅖ', 'ㅃ', 'ㅓ'])).toBe('예뻐')
    })
  })

  describe('Zusammengesetzte Batchim & Doppelkonsonanten-Regeln', () => {
    it('bildet alle 11 zusammengesetzten Batchim', () => {
      expect(composeJamo(['ㅁ', 'ㅗ', 'ㄱ', 'ㅅ'])).toBe('몫')
      expect(composeJamo(['ㅇ', 'ㅏ', 'ㄴ', 'ㅈ'])).toBe('앉')
      expect(composeJamo(['ㅁ', 'ㅏ', 'ㄴ', 'ㅎ'])).toBe('많')
      expect(composeJamo(['ㄷ', 'ㅏ', 'ㄹ', 'ㄱ'])).toBe('닭')
      expect(composeJamo(['ㅅ', 'ㅏ', 'ㄹ', 'ㅁ'])).toBe('삶')
      expect(composeJamo(['ㅇ', 'ㅕ', 'ㄷ', 'ㅓ', 'ㄹ', 'ㅂ'])).toBe('여덟')
      expect(composeJamo(['ㄱ', 'ㅗ', 'ㄹ', 'ㅅ'])).toBe('곬')
      expect(composeJamo(['ㅎ', 'ㅏ', 'ㄹ', 'ㅌ'])).toBe('핥')
      expect(composeJamo(['ㅇ', 'ㅡ', 'ㄹ', 'ㅍ'])).toBe('읊')
      expect(composeJamo(['ㅇ', 'ㅣ', 'ㄹ', 'ㅎ'])).toBe('잃')
      expect(composeJamo(['ㄱ', 'ㅏ', 'ㅂ', 'ㅅ'])).toBe('값')
    })

    it('erlaubt ㄲ und ㅆ als Batchim (닦다, 있다)', () => {
      expect(canBeFinal('ㄲ')).toBe(true)
      expect(canBeFinal('ㅆ')).toBe(true)
      expect(composeJamo(['ㄷ', 'ㅏ', 'ㄲ', 'ㄷ', 'ㅏ'])).toBe('닦다')
      expect(composeJamo(['ㅇ', 'ㅣ', 'ㅆ', 'ㄷ', 'ㅏ'])).toBe('있다')
    })

    it('verhindert ㄸ, ㅃ, ㅉ als Batchim und startet eine neue Silbe', () => {
      expect(canBeFinal('ㄸ')).toBe(false)
      expect(canBeFinal('ㅃ')).toBe(false)
      expect(canBeFinal('ㅉ')).toBe(false)
      expect(composeJamo(['ㄱ', 'ㅏ', 'ㄸ', 'ㅏ'])).toBe('가따')
      expect(composeJamo(['ㅇ', 'ㅏ', 'ㅃ', 'ㅏ'])).toBe('아빠')
      expect(composeJamo(['ㄱ', 'ㅏ', 'ㅉ', 'ㅏ'])).toBe('가짜')
    })

    it('lässt alleinstehende Konsonanten stehen ohne sie zu Doppelkonsonanten zu verschmelzen', () => {
      expect(composeJamo(['ㅋ', 'ㅋ', 'ㅋ'])).toBe('ㅋㅋㅋ')
      expect(composeJamo(['ㄱ', 'ㄱ'])).toBe('ㄱㄱ')
    })
  })

  describe('Jamo-genaues Backspace & Composer-API', () => {
    it('zerlegt 닭 schrittweise rückwärts: 닭 -> 달 -> 다 -> ㄷ -> leer', () => {
      const c = createComposer()
      for (const j of ['ㄷ', 'ㅏ', 'ㄹ', 'ㄱ']) c.input(j)
      expect(c.text).toBe('닭')
      expect(c.composing).toBe('닭')

      expect(c.backspace()).toBe('달')
      expect(c.backspace()).toBe('다')
      expect(c.backspace()).toBe('ㄷ')
      expect(c.backspace()).toBe('')
      expect(c.backspace()).toBe('')
    })

    it('zerlegt zusammengesetzten Vokal rückwärts: 왜 -> 오 -> ㅇ -> leer', () => {
      const c = createComposer()
      c.input('ㅇ')
      c.input('ㅗ')
      c.input('ㅐ')
      expect(c.text).toBe('왜')

      expect(c.backspace()).toBe('오')
      expect(c.backspace()).toBe('ㅇ')
      expect(c.backspace()).toBe('')
    })

    it('zerlegt alleinstehenden zusammengesetzten Vokal: ㅘ -> ㅗ -> leer', () => {
      const c = createComposer()
      c.input('ㅗ')
      c.input('ㅏ')
      expect(c.text).toBe('ㅘ')

      expect(c.backspace()).toBe('ㅗ')
      expect(c.backspace()).toBe('')
    })

    it('löscht nach commit() ganze fertige Silben', () => {
      const c = createComposer()
      for (const j of ['ㅎ', 'ㅏ', 'ㄴ', 'ㄱ', 'ㅜ', 'ㄱ']) c.input(j)
      expect(c.committed).toBe('한')
      expect(c.composing).toBe('국')

      // Erst offene Silbe 국 Jamo für Jamo abbauen
      expect(c.backspace()).toBe('한구')
      expect(c.backspace()).toBe('한ㄱ')
      expect(c.backspace()).toBe('한')
      expect(c.composing).toBe('')
      // Danach fertige Silbe 한 als Ganzes löschen
      expect(c.backspace()).toBe('')
    })

    it('commit() schließt Komposition ab und verhindert weitere Verschmelzung', () => {
      const c = createComposer()
      c.input('ㄱ')
      c.input('ㅏ')
      c.commit()
      expect(c.composing).toBe('')
      expect(c.committed).toBe('가')
      c.input('ㄴ')
      expect(c.text).toBe('가ㄴ')
    })

    it('reset() setzt den Zustand sauber zurück', () => {
      const c = createComposer('안녕')
      c.input('ㅎ')
      c.input('ㅏ')
      expect(c.text).toBe('안녕하')
      c.reset('한국')
      expect(c.text).toBe('한국')
      expect(c.composing).toBe('')
      expect(c.committed).toBe('한국')
    })
  })

  describe('Physische Tastencodes, Shift-Varianten & DE/EN-Beschriftung', () => {
    it('bildet alle 7 Shift-Varianten über codeToJamo korrekt ab', () => {
      expect(codeToJamo('KeyQ', false)).toBe('ㅂ')
      expect(codeToJamo('KeyQ', true)).toBe('ㅃ')
      expect(codeToJamo('KeyW', true)).toBe('ㅉ')
      expect(codeToJamo('KeyE', true)).toBe('ㄸ')
      expect(codeToJamo('KeyR', true)).toBe('ㄲ')
      expect(codeToJamo('KeyT', true)).toBe('ㅆ')
      expect(codeToJamo('KeyO', true)).toBe('ㅒ')
      expect(codeToJamo('KeyP', true)).toBe('ㅖ')
      // Tasten ohne Shift-Variante liefern normales Jamo
      expect(codeToJamo('KeyA', true)).toBe('ㅁ')
      // Unbekannte Codes liefern null
      expect(codeToJamo('Digit1', false)).toBeNull()
    })

    it('tippt Wörter über physische KeyboardEvent.code (inputCode)', () => {
      const c = createComposer()
      // 빨리 = Shift+Q (ㅃ), K (ㅏ), F (ㄹ), F (ㄹ), L (ㅣ)
      expect(c.inputCode('KeyQ', true)).toBe(true)
      expect(c.inputCode('KeyK', false)).toBe(true)
      expect(c.inputCode('KeyF', false)).toBe(true)
      expect(c.inputCode('KeyF', false)).toBe(true)
      expect(c.inputCode('KeyL', false)).toBe(true)
      expect(c.inputCode('Space', false)).toBe(false)
      expect(c.text).toBe('빨리')
    })

    it('unterscheidet Y/Z-Beschriftung zwischen DE (QWERTZ) und EN (QWERTY)', () => {
      expect(getKeyLabel('KeyY', 'de')).toBe('Z')
      expect(getKeyLabel('KeyZ', 'de')).toBe('Y')
      expect(getKeyLabel('KeyY', 'en')).toBe('Y')
      expect(getKeyLabel('KeyZ', 'en')).toBe('Z')
      // Physische Jamo-Zuordnung bleibt dabei identisch
      expect(codeToJamo('KeyY')).toBe('ㅛ')
      expect(codeToJamo('KeyZ')).toBe('ㅋ')
    })

    it('enthält vollständige 3 Reihen mit allen 26 Buchstabentasten', () => {
      const allCodes = KEYBOARD_ROWS.flat()
      expect(allCodes).toHaveLength(26)
      for (const code of allCodes) {
        expect(KEY_TO_JAMO[code]).toBeDefined()
        expect(KEY_LABELS.de[code]).toBeDefined()
        expect(KEY_LABELS.en[code]).toBeDefined()
      }
    })
  })

  describe('Layout-Erkennung (detectKeyboardLayout)', () => {
    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it('erkennt DE über navigator.keyboard.getLayoutMap() wenn KeyY === "z"', async () => {
      vi.stubGlobal('navigator', {
        language: 'en-US',
        keyboard: {
          getLayoutMap: async () => new Map([['KeyY', 'z']]),
        },
      })
      await expect(detectKeyboardLayout()).resolves.toBe('de')
    })

    it('erkennt EN über navigator.keyboard.getLayoutMap() wenn KeyY === "y"', async () => {
      vi.stubGlobal('navigator', {
        language: 'de-DE',
        keyboard: {
          getLayoutMap: async () => new Map([['KeyY', 'y']]),
        },
      })
      await expect(detectKeyboardLayout()).resolves.toBe('en')
    })

    it('fällt auf navigator.language zurück wenn keyboard API fehlt oder fehlschlägt', async () => {
      vi.stubGlobal('navigator', {
        language: 'de-AT',
        keyboard: {
          getLayoutMap: async () => {
            throw new Error('blocked')
          },
        },
      })
      await expect(detectKeyboardLayout()).resolves.toBe('de')

      vi.stubGlobal('navigator', { language: 'en-GB' })
      await expect(detectKeyboardLayout()).resolves.toBe('en')
    })

    it('läuft defensiv ohne Fehler wenn navigator undefined ist', async () => {
      vi.stubGlobal('navigator', undefined)
      await expect(detectKeyboardLayout()).resolves.toBe('en')
    })
  })
})
