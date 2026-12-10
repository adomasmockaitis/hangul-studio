import { describe, expect, it } from 'vitest'
import { parseWav } from './geminiAudio'
import {
  READ_ALOUD_INSTRUCTION, SLOW_INSTRUCTION, SLOW_NATURAL_INSTRUCTION, SLOW_STEP_INSTRUCTION, SLOW_TEXT_INSTRUCTION,
  TAIL_CUT_RATIO, analyzeSlow, bytesToBase64, collapseRepeat, int16ToBase64, isVerbatim, joinPcm,
  pcmChunksToWav, resampleTo16k, slowLengthOk, stepText, syllableCount, tailCheck, withFinalStop,
} from './ttsText'

const RATE = 24000
const tone = (ms: number, rate = RATE) =>
  Int16Array.from({ length: Math.round((rate * ms) / 1000) }, (_, i) => Math.round(8000 * Math.sin(i / 5)))
const silence = (ms: number, rate = RATE) => new Int16Array(Math.round((rate * ms) / 1000))

describe('ttsText: Anweisungen & Text-Helfer', () => {
  it('exportiert alle Vorlese-Anweisungen als nicht-leere Texte', () => {
    for (const s of [READ_ALOUD_INSTRUCTION, SLOW_INSTRUCTION, SLOW_STEP_INSTRUCTION, SLOW_TEXT_INSTRUCTION, SLOW_NATURAL_INSTRUCTION]) {
      expect(typeof s).toBe('string')
      expect(s.length).toBeGreaterThan(50)
    }
    expect(TAIL_CUT_RATIO).toBe(0.15)
  })

  it('stepText teilt Wörter in Silben und Sätze in Wörter', () => {
    expect(stepText('학생', '-')).toBe('학-생')
    expect(stepText('감사합니다', '·')).toBe('감·사·합·니·다')
    expect(stepText('학교에 가요.', '-')).toBe('학교에 - 가요')
    expect(stepText('학교에 가요', ',')).toBe('학교에, 가요')
    expect(stepText('3시', '-')).toBe('3-시')
  })

  it('syllableCount und slowLengthOk prüfen koreanische Silben', () => {
    expect(syllableCount('안녕하세요!')).toBe(5)
    expect(syllableCount('Hallo')).toBe(0)
    expect(slowLengthOk('읽다', 700)).toBe(true)
    expect(slowLengthOk('읽다', 500)).toBe(false)
    expect(slowLengthOk('감사합니다', 1200)).toBe(false)
    expect(slowLengthOk('Danke', 300)).toBe(true)
  })

  it('withFinalStop ergänzt fehlende Schlusszeichen', () => {
    expect(withFinalStop('학교')).toBe('학교.')
    expect(withFinalStop('학교에 가요!')).toBe('학교에 가요!')
    expect(withFinalStop(' 가요? ')).toBe('가요?')
  })

  it('collapseRepeat und isVerbatim behandeln doppelte Satzanfänge', () => {
    expect(collapseRepeat('언니는 영어를 잘하지만언니는 영어를 잘하지만 저는 못해요.')).toBe('언니는 영어를 잘하지만 저는 못해요.')
    expect(collapseRepeat('하하 웃어요.')).toBe('하하 웃어요.')
    expect(isVerbatim('좋아요 좋아요.', '좋아요 좋아요.')).toBe(true)
    expect(isVerbatim('언니는 영어를 잘하지만 저는 못해요.', '언니는 영어를 잘하지만언니는 영어를 잘하지만 저는 못해요.')).toBe(true)
    expect(isVerbatim('언니는 영어를 잘하지만 저는 못해요.', '언니는 영어를')).toBe(false)
  })
})

describe('ttsText: Audio-Analyse & PCM-Helfer', () => {
  it('analyzeSlow erkennt passendes Tempo, zu schnell und Silbentrennung', () => {
    const ok = analyzeSlow([silence(300), tone(800), silence(400)], RATE, '학생')
    expect(ok.netMs).toBe(800)
    expect(ok.ok).toBe(true)

    expect(analyzeSlow([tone(450)], RATE, '학생').reason).toBe('zu schnell')
    expect(analyzeSlow([tone(400), silence(300), tone(400)], RATE, '학생').reason).toBe('Silben getrennt')
    expect(analyzeSlow([tone(900), silence(300), tone(700)], RATE, '학교에 가요').ok).toBe(true)
    expect(analyzeSlow([silence(200)], RATE, '학생').reason).toBe('stumm')
  })

  it('tailCheck erkennt sauberes Ausklingen vs. abgeschnittenes Ende', () => {
    expect(tailCheck([tone(450), silence(50)], RATE).cut).toBe(false)
    expect(tailCheck([tone(500)], RATE).cut).toBe(true)
    expect(tailCheck([], RATE)).toEqual({ ratio: 1, cut: true })
  })

  it('joinPcm und pcmChunksToWav erzeugen gültiges WAV über geminiAudio', () => {
    const a = new Int16Array([100, -200, 300])
    const b = new Int16Array([400, -500])
    const joined = joinPcm([a, b])
    expect(Array.from(joined)).toEqual([100, -200, 300, 400, -500])

    const wav = pcmChunksToWav([a, b], 24000)
    const parsed = parseWav(wav)
    expect(parsed.sampleRate).toBe(24000)
    expect(Array.from(parsed.samples)).toEqual([100, -200, 300, 400, -500])
  })

  it('resampleTo16k rechnet 24 kHz sauber auf 16 kHz herunter', () => {
    const src = tone(100, 24000)
    const res = resampleTo16k([src], 24000)
    expect(res.length).toBe(1600)
    expect(resampleTo16k([src], 16000)).toEqual(src)
  })

  it('bytesToBase64 und int16ToBase64 kodieren ohne Verlust', () => {
    const bytes = new Uint8Array([1, 2, 3, 250])
    const b64 = bytesToBase64(bytes)
    expect(Buffer.from(b64, 'base64')).toEqual(Buffer.from(bytes))

    const pcm = new Int16Array([-1000, 0, 1000])
    const pcmB64 = int16ToBase64(pcm)
    const back = Buffer.from(pcmB64, 'base64')
    expect(new Int16Array(back.buffer, back.byteOffset, back.byteLength / 2)).toEqual(pcm)
  })
})
