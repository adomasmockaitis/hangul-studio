import { afterEach, describe, expect, it } from 'vitest'
import { EXCLUDED_MODELS } from '../aiModels'
import { AiRouter, aiRouter } from '../aiRouter'
import { configureSpeech, isWordLike, shortGerman } from '../speech'
import { playSound } from '../sounds'
import { memoryAudioRemote, packOf, removeRemote } from './audioSync'
import {
  ClipQueue, TTS_BACKGROUND_LIMIT, TTS_DAILY_LIMIT, attemptsFor, canUseTts, clipKey, closeEnough,
  countTts, memoryClipStore, pickSystemVoice, pickVoiceModels, produceClip, shouldSyncKey,
  type Clip, type Generator, type Raw,
} from './clips'
import { pcmToWav } from './geminiAudio'
import { LIVE_WS_CONSTRAINED, LiveSession, liveWsUrl, verifyAudioLive, verifyAudioRest } from './liveTts'
import { analyzeSlow, bytesToBase64, collapseRepeat, isVerbatim, slowLengthOk, stepText } from './ttsText'
import { configureGeminiVoice, geminiVoiceActive, resetLiveSession, setAudioRemote } from './voice'

const RATE = 24000
/** Ton, der sauber ausklingt (letzte 50 ms Stille) */
const clean = (): Raw => {
  const n = RATE / 2
  const a = new Int16Array(n)
  for (let i = 0; i < n - RATE * 0.05; i++) a[i] = Math.round(Math.sin(i / 8) * 12000)
  return { pcm: [a], rate: RATE }
}
/** Ton, der mitten im Klang aufhört */
const cut = (): Raw => {
  const n = RATE / 2
  const a = new Int16Array(n)
  for (let i = 0; i < n; i++) a[i] = Math.round(Math.sin(i / 8) * 12000)
  return { pcm: [a], rate: RATE }
}

function fake(seq: (Raw | null)[], heard: (string | null)[] = [], tts?: (Raw & { model?: string }) | null): Generator & { liveCalls: number; ttsCalls: number } {
  const g = {
    voice: 'Charon',
    liveCalls: 0,
    ttsCalls: 0,
    async live() { return seq[g.liveCalls++] ?? null },
    async heard() { return heard.shift() ?? null },
    tts: tts === undefined ? undefined : async () => { g.ttsCalls++; return tts },
  }
  return g
}

interface MockSocketHandle {
  readonly url: string
  sent: Record<string, unknown>[]
  emitJson(obj: unknown): void
}

/** Fake-WebSocket für Node-Tests von LiveSession und verifyAudioLive */
function createMockWebSocketClass(onMessageSent: (ws: MockSocketHandle, payload: Record<string, unknown>) => void) {
  const created: MockSocketHandle[] = []
  class MockSocket implements MockSocketHandle {
    static readonly OPEN = 1
    static readonly CLOSED = 3
    readonly url: string
    readyState = 0
    sent: Record<string, unknown>[] = []
    onopen: (() => void) | null = null
    onmessage: ((ev: { data: unknown }) => void) | null = null
    onerror: (() => void) | null = null
    onclose: ((ev: { code: number; reason: string }) => void) | null = null

    constructor(url: string) {
      this.url = url
      created.push(this)
      queueMicrotask(() => {
        this.readyState = 1
        this.onopen?.()
      })
    }
    send(raw: string) {
      const parsed = JSON.parse(raw) as Record<string, unknown>
      this.sent.push(parsed)
      onMessageSent(this, parsed)
    }
    emitJson(obj: unknown) {
      this.onmessage?.({ data: JSON.stringify(obj) })
    }
    close() {
      this.readyState = 3
    }
  }
  return { WS: MockSocket as unknown as typeof WebSocket, created }
}

afterEach(() => {
  resetLiveSession()
  configureGeminiVoice({ enabled: false, voice: 'Kore' })
  setAudioRemote('account', null)
  aiRouter.setApiKey('')
})

describe('Erzeugungs-Kette', () => {
  it('nimmt die erste saubere Aufnahme', async () => {
    const g = fake([clean()], ['감사합니다'])
    const r = await produceClip('감사합니다', g, { now: 5 })
    expect(r.clip?.via).toBe('live')
    expect(r.tries).toBe(1)
    expect(r.clip?.createdAt).toBe(5)
  })
  it('verwirft abgeschnittene und falsch gehörte Aufnahmen und versucht es erneut', async () => {
    const g = fake([cut(), clean(), clean()], ['학교에', '학교에 가요'])
    const r = await produceClip('학교에 가요', g)
    expect(r.clip?.via).toBe('live')
    expect(r.tries).toBe(3)
    expect(r.rejected).toEqual(['Ende abgeschnitten', 'gehört: 학교에'])
  })
  it('ohne Gegenprüfung zählt die Endprüfung allein', async () => {
    const r = await produceClip('물', fake([clean()], [null]))
    expect(r.clip).not.toBeNull()
  })
  it('nach 3 Fehlversuchen das TTS-Modell (gleiche Stimme), sonst nichts', async () => {
    const g = fake([cut(), cut(), cut()], [], { ...clean(), model: 'gemini-3.8-flash-tts' })
    const r = await produceClip('감사합니다', g)
    expect(r.clip?.via).toBe('tts')
    expect(r.clip?.voice).toBe('Charon')
    expect(r.clip?.model).toBe('gemini-3.8-flash-tts')
    expect(g.liveCalls).toBe(3)
    const none = await produceClip('감사합니다', fake([null, null, null], [], null))
    expect(none.clip).toBeNull()
    expect(none.rejected.at(-1)).toBe('TTS-Modell nicht verfügbar')
  })
})

describe('Gegenprüfung und Versuche', () => {
  it('entfernt den doppelten Satzanfang nach Pausen', () => {
    expect(collapseRepeat('언니는 영어를 잘하지만언니는 영어를 잘하지만 저는 못해요.')).toBe('언니는 영어를 잘하지만 저는 못해요.')
    expect(collapseRepeat('어제 친구랑 같이어제 친구랑 같이 한국 식당에 가서 비빔밥을 먹었는데 정말 맛있었어요.')).toBe('어제 친구랑 같이 한국 식당에 가서 비빔밥을 먹었는데 정말 맛있었어요.')
    expect(collapseRepeat('Morgen fahre ich mit meinerMorgen fahre ich mit meiner Familie ans Meer.')).toBe('Morgen fahre ich mit meiner Familie ans Meer.')
    expect(collapseRepeat('감사합니다')).toBe('감사합니다')
    expect(collapseRepeat('하하 웃어요.')).toBe('하하 웃어요.')
    expect(isVerbatim('좋아요 좋아요.', '좋아요 좋아요.')).toBe(true)
    expect(isVerbatim('언니는 영어를 잘하지만 저는 못해요.', '언니는 영어를 잘하지만언니는 영어를 잘하지만 저는 못해요.')).toBe(true)
    expect(isVerbatim('언니는 영어를 잘하지만 저는 못해요.', '언니는 영어를')).toBe(false)
  })
  it('Sätze bekommen 5 Versuche, Wörter 3', async () => {
    expect(attemptsFor('학교')).toBe(3)
    expect(attemptsFor('학교에 가요')).toBe(3)
    expect(attemptsFor('저는 학교에 가요.')).toBe(5)
    const g = fake([cut(), cut(), cut(), cut(), clean()], [])
    const r = await produceClip('저는 매일 아침 커피를 마셔요.', g)
    expect(r.clip?.via).toBe('live')
    expect(g.liveCalls).toBe(5)
  })
})

describe('Sätze: tolerante Prüfung, nur lokal, Vorrang', () => {
  it('nimmt kleine Abweichungen bei Sätzen an, aber keine fehlenden Enden und nichts bei Wörtern', () => {
    expect(closeEnough('저는 TU 다름슈타트에서 심리학을 공부해요.', '저는 튀다름슈타트에서 심리학을 공부해요.')).toBe(true)
    expect(closeEnough('선생님이 학생들에게 숙제를 내 주셨어요.', '선생님이 학생들에게 숙제를선생님이 학생들에게 숙제를 내주셨어요.')).toBe(true)
    expect(closeEnough('저는 매일 아침 커피를 마셔요.', '저는 매일 아침 커피를')).toBe(false)
    expect(closeEnough('감사합니다', '감사합니')).toBe(false)
  })
  it('gleicht Wörter ab (normal und langsam), Sätze bleiben auf dem Gerät', () => {
    expect(shouldSyncKey(clipKey('Kore', 'ko', '학교'))).toBe(true)
    expect(shouldSyncKey(clipKey('Kore~slow', 'ko', '학교'))).toBe(true)
    expect(shouldSyncKey(clipKey('Kore~slow', 'ko', '저는 학교에 가요.'))).toBe(false)
    expect(shouldSyncKey(clipKey('Kore', 'ko', '저는 학교에 가요.'))).toBe(false)
  })
  it('entfernt Aufnahmen gelöschter Wörter auch aus dem Abgleich', async () => {
    const remote = memoryAudioRemote()
    const a = clipKey('Kore', 'ko', '학교')
    const b = clipKey('Kore', 'ko', '바다')
    remote.data.set(packOf(a), { clips: { [a]: { d: '', r: 24000, v: 'live', t: 1 } } })
    if (packOf(b) !== packOf(a)) remote.data.set(packOf(b), { clips: { [b]: { d: '', r: 24000, v: 'live', t: 1 } } })
    else (remote.data.get(packOf(a)) as { clips: Record<string, unknown> }).clips[b] = { d: '', r: 24000, v: 'live', t: 1 }
    expect(await removeRemote(remote, [a, clipKey('Kore~slow', 'ko', '학교')], 50)).toBe(1)
    expect(Object.keys((remote.data.get(packOf(a)) as { clips: object }).clips)).not.toContain(a)
    expect(Object.keys((remote.data.get(packOf(b)) as { clips: object }).clips)).toContain(b)
    expect((remote.data.get('manifest') as { packs: Record<string, number> }).packs[packOf(a)]).toBe(50)
  })
  it('was gerade abgespielt werden soll, kommt vor allem anderen dran', async () => {
    const q = new ClipQueue()
    const order: string[] = []
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const job = (k: string, wait = false) => async () => { if (wait) await gate; order.push(k); return null }
    const a = q.add('a', 'background', job('a', true))
    const b = q.add('b', 'now', job('b'))
    const c = q.add('c', 'background', job('c'))
    const d = q.add('d', 'play', job('d'))
    release()
    await Promise.all([a, b, c, d])
    expect(order).toEqual(['a', 'd', 'b', 'c'])
  })
})

describe('Modellwahl', () => {
  it('findet Live-, Prüf- und TTS-Modell und ignoriert ausgeschlossene Modelle', () => {
    const excludedLive = EXCLUDED_MODELS.find((id) => id.includes('live'))!
    const m = pickVoiceModels([
      { id: excludedLive, methods: ['bidiGenerateContent'] },
      { id: 'gemini-3.1-flash-lite', methods: ['generateContent'] },
      { id: 'gemini-3.5-live', methods: ['bidiGenerateContent'] },
      { id: 'gemini-3.8-live', methods: ['bidiGenerateContent'] },
      { id: 'gemini-3.8-live-translate', methods: ['bidiGenerateContent'] },
      { id: 'gemini-3.5-transcribe-live', methods: ['bidiGenerateContent'] },
      { id: 'gemini-3.8-flash-lite-tts', methods: ['generateContent'] },
      { id: 'gemini-3.8-pro-tts', methods: ['generateContent'] },
      { id: 'gemini-3.5-flash-lite-tts', methods: ['generateContent'] },
      { id: 'gemini-3.5-flash-tts', methods: ['generateContent'] },
    ])
    expect(m).toEqual({
      live: 'gemini-3.8-live',
      check: 'gemini-3.5-transcribe-live',
      tts: ['gemini-3.8-pro-tts', 'gemini-3.8-flash-lite-tts', 'gemini-3.5-flash-tts', 'gemini-3.5-flash-lite-tts'],
    })
    expect(pickVoiceModels([{ id: 'gemini-3.1-flash-lite', methods: ['generateContent'] }])).toBeNull()
  })
})

describe('Tageszähler TTS-Modelle', () => {
  it('zählt je Modell, lässt im Hintergrund Reserve und beginnt jeden Tag neu', () => {
    const day1 = Date.UTC(2026, 10, 17, 10)
    const A = 'gemini-3.8-flash-tts'
    let q = null as ReturnType<typeof countTts> | null
    for (let i = 0; i < TTS_BACKGROUND_LIMIT; i++) q = countTts(q, A, day1)
    expect(canUseTts(q, A, true, day1)).toBe(false)
    expect(canUseTts(q, A, false, day1)).toBe(true)
    expect(canUseTts(q, 'gemini-3.8-flash-lite-tts', true, day1)).toBe(true)
    for (let i = TTS_BACKGROUND_LIMIT; i < TTS_DAILY_LIMIT; i++) q = countTts(q, A, day1)
    expect(canUseTts(q, A, false, day1)).toBe(false)
    expect(canUseTts(q, A, false, day1 + 86_400_000)).toBe(true)
  })
})

describe('Warteschlange', () => {
  it('legt doppelte Anfragen zusammen und zieht dringende vor', async () => {
    const q = new ClipQueue()
    const order: string[] = []
    const clip = (k: string): Clip => ({ pcm: new Int16Array(1), rate: 1, via: 'live', createdAt: k.length })
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const job = (k: string, wait = false) => async () => { if (wait) await gate; order.push(k); return clip(k) }
    const a = q.add('a', 'background', job('a', true))
    const b = q.add('b', 'background', job('b'))
    const c = q.add('c', 'now', job('c'))
    const c2 = q.add('c', 'now', job('c-doppelt'))
    release()
    await Promise.all([a, b, c, c2])
    expect(order).toEqual(['a', 'c', 'b'])
    expect(await c2).toEqual(await c)
  })
})

describe('Speicher und Stimmen', () => {
  it('Schlüssel je Stimme, Sprache und Text', async () => {
    expect(clipKey('Kore', 'ko', ' 학교 ')).toBe('gemini|Kore|ko|학교')
    expect(clipKey('Puck', 'ko', '학교')).not.toBe(clipKey('Kore', 'ko', '학교'))
    const s = memoryClipStore()
    await s.put('k', { pcm: new Int16Array(10), rate: 1, via: 'live', createdAt: 1 })
    expect(await s.stats()).toEqual({ count: 1, bytes: 20 })
  })
  it('wählt die natürlichste Systemstimme, außer man hat eine ausgewählt', () => {
    const voices = [
      { name: 'Microsoft Heami - Korean', lang: 'ko-KR' },
      { name: 'Microsoft SunHi Online (Natural) - Korean', lang: 'ko-KR' },
      { name: 'Google 한국의', lang: 'ko_KR' },
      { name: 'Anna', lang: 'de-DE' },
    ]
    expect(pickSystemVoice(voices, 'ko')?.name).toMatch(/SunHi/)
    expect(pickSystemVoice(voices, 'ko', 'Google 한국의')?.name).toBe('Google 한국의')
    expect(pickSystemVoice(voices, 'de')?.name).toBe('Anna')
    expect(pickSystemVoice(voices, 'ko', 'gibt es nicht')?.name).toMatch(/SunHi/)
  })
  it('Sätze bekommen die Systemstimme, Wörter die Gemini-Stimme', () => {
    expect(isWordLike('학교')).toBe(true)
    expect(isWordLike('학교에 가요')).toBe(true)
    expect(isWordLike('저는 학교에 가요.')).toBe(false)
    expect(isWordLike(shortGerman('Schüler/in, Student/in'))).toBe(true)
  })
})

describe('Langsam mit Pausen im Text', () => {
  it('teilt Wörter in Silben und Sätze in Wörter', () => {
    expect(stepText('학생', '-')).toBe('학-생')
    expect(stepText('감사합니다', '·')).toBe('감·사·합·니·다')
    expect(stepText('학교에 가요.', '-')).toBe('학교에 - 가요')
    expect(stepText('학교에 가요', ',')).toBe('학교에, 가요')
    expect(stepText('3시', '-')).toBe('3-시')
  })
  it('zu kurze Aufnahmen fallen durch', () => {
    expect(slowLengthOk('읽다', 700)).toBe(true)
    expect(slowLengthOk('읽다', 500)).toBe(false)
    expect(slowLengthOk('감사합니다', 1200)).toBe(false)
    expect(slowLengthOk('Danke', 300)).toBe(true)
  })
})

describe('Langsam natürlich: Prüfung', () => {
  const rate = 24000
  const tone = (ms: number) => Int16Array.from({ length: (rate * ms) / 1000 }, (_, i) => Math.round(8000 * Math.sin(i / 5)))
  const silence = (ms: number) => new Int16Array((rate * ms) / 1000)
  it('erkennt passendes Tempo, Stille am Rand zählt nicht', () => {
    const a = analyzeSlow([silence(300), tone(800), silence(400)], rate, '학생')
    expect(a.netMs).toBe(800)
    expect(a.ok).toBe(true)
  })
  it('zu schnell und Silbentrennung fallen durch', () => {
    expect(analyzeSlow([tone(450)], rate, '학생').reason).toBe('zu schnell')
    expect(analyzeSlow([tone(400), silence(300), tone(400)], rate, '학생').reason).toBe('Silben getrennt')
    expect(analyzeSlow([tone(900), silence(300), tone(700)], rate, '학교에 가요').ok).toBe(true)
  })
})

describe('v2-Integration: Ephemeral Token, decodeGeminiAudio, aiRouter, Node-Schutz', () => {
  it('liveWsUrl nutzt den Constrained-Endpunkt mit access_token ohne API-Key', () => {
    const url = liveWsUrl('auth_tokens/ephemeral-abc')
    const parsed = new URL(url)
    expect(url.startsWith(`${LIVE_WS_CONSTRAINED}?access_token=`)).toBe(true)
    expect(parsed.searchParams.get('access_token')).toBe('auth_tokens/ephemeral-abc')
    expect(parsed.searchParams.has('key')).toBe(false)
  })

  it('LiveSession verbindet per Ephemeral Token und dekodiert WAV und rohes L16-PCM', async () => {
    const rawSamples = new Int16Array([100, -200, 300, -400])
    const wavSamples = new Int16Array([500, -600])
    const wavB64 = bytesToBase64(pcmToWav({ samples: wavSamples, sampleRate: 24000, channels: 1 }))
    const rawB64 = bytesToBase64(new Uint8Array(rawSamples.buffer))

    const { WS, created } = createMockWebSocketClass((ws, payload) => {
      if ('setup' in payload) {
        ws.emitJson({ setupComplete: {} })
      } else if ('clientContent' in payload) {
        ws.emitJson({
          serverContent: {
            modelTurn: {
              parts: [
                { text: 'internal thinking text' },
                { inlineData: { mimeType: 'audio/L16;codec=pcm;rate=24000', data: rawB64 } },
                { inlineData: { mimeType: 'audio/wav', data: wavB64 } },
              ],
            },
            outputTranscription: { text: '안녕하세요' },
            turnComplete: true,
          },
        })
      }
    })

    const session = new LiveSession('gemini-3.8-live', 'Kore', undefined, {
      createToken: async () => 'auth_tokens/tok-1',
      WebSocketImpl: WS,
    })
    await session.open(2000)
    expect(created[0].url).toBe(liveWsUrl('auth_tokens/tok-1'))

    const res = await session.speak('안녕하세요', 2000)
    session.close()
    expect(res.error).toBeUndefined()
    expect(res.verbatim).toBe(true)
    expect(res.pcm.length).toBe(2)
    expect(Array.from(res.pcm[0])).toEqual(Array.from(rawSamples))
    expect(Array.from(res.pcm[1])).toEqual(Array.from(wavSamples))
  })

  it('verifyAudioLive und verifyAudioRest prüfen über Token bzw. aiRouter.transcribe', async () => {
    const { WS, created } = createMockWebSocketClass((ws, payload) => {
      if ('setup' in payload) ws.emitJson({ setupComplete: {} })
      else if ('realtimeInput' in payload && (payload.realtimeInput as { audioStreamEnd?: boolean }).audioStreamEnd) {
        ws.emitJson({ serverContent: { inputTranscription: { text: '감사합니다' }, turnComplete: true } })
      }
    })
    const liveHeard = await verifyAudioLive([new Int16Array(480)], 24000, {
      createToken: async () => 'auth_tokens/tok-verify',
      WebSocketImpl: WS,
    })
    expect(created[0].url).toBe(liveWsUrl('auth_tokens/tok-verify'))
    expect(liveHeard).toBe('감사합니다')

    const router = new AiRouter({
      fetch: (async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '학교' }] } }] }), { status: 200 })) as typeof fetch,
      store: null,
    })
    router.setApiKey('TEST-KEY')
    expect(await verifyAudioRest([new Int16Array(480)], 24000, router)).toBe('학교')
  })

  it('configureGeminiVoice und speech/sounds laufen gefahrlos in Node', () => {
    configureSpeech({
      source: 'gemini',
      geminiVoice: 'Kore',
      systemVoiceKo: '',
      systemVoiceDe: '',
      speechMode: 'both',
      slowMode: 'gemini',
    })
    expect(geminiVoiceActive()).toBe(false)
    aiRouter.setApiKey('TEST-KEY')
    expect(geminiVoiceActive()).toBe(true)
    setAudioRemote('account', memoryAudioRemote('acc-1'))
    expect(() => playSound('success')).not.toThrow()
  })
})
