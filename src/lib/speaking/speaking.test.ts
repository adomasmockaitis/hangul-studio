import { describe, expect, it, vi } from 'vitest'
import { Downsampler, concatPcm, floatToPcm16, rmsLevel } from './mic'
import { LiveClient, LiveUnavailableError, buildSetupMessage, closeReason, parseServerMessage } from './liveClient'
import { PttClient, buildPttContents, estimateSpeechMs, parsePttReply } from './pttClient'
import { RULE_EXAMPLES, minimalPairGroups, ruleGroups, sentenceItems } from './items'
import { buildCallInstruction, createCustomScenario, fillActiveWords, findScenario, formatDuration, makeSpeakingWordItem, MAX_ACTIVE_WORDS, pickActiveWords, tokenizeSubtitle } from './session'
import { upsertTurn, type TranscriptEvent } from './types'
import { parseLookup } from './wordLookup'
import { AiAuthError } from '../aiRouter'
import type { AudioPlayer } from './player'
import { SCENARIOS } from '../../data/scenarios'

const ST = { correctCount: 0, wrongCount: 0, lastReviewed: null, streak: 0, easeFactor: 2.5 }

describe('mic: Downsampling & Pegel', () => {
  it('48 kHz → 16 kHz über Blockgrenzen hinweg', () => {
    const d = new Downsampler(48000, 16000)
    let total = 0
    for (let i = 0; i < 10; i++) total += d.push(new Float32Array(1000).fill(0.5)).length
    // 10 000 Eingangs-Samples → ≈ 3333 Ausgangs-Samples
    expect(total).toBeGreaterThanOrEqual(3330)
    expect(total).toBeLessThanOrEqual(3334)
  })

  it('erhält den Pegel (Konstante 0,5 → ≈16383)', () => {
    const out = new Downsampler(44100, 16000).push(new Float32Array(4410).fill(0.5))
    expect(out.length).toBeGreaterThan(1500)
    for (const v of out) expect(Math.abs(v - 16383)).toBeLessThan(2)
  })

  it('gleiche Rate = Durchreichen', () => {
    expect(Array.from(new Downsampler(16000).push(Float32Array.from([0, 1, -1])))).toEqual([0, 32767, -32768])
  })

  it('floatToPcm16 begrenzt', () => {
    expect(Array.from(floatToPcm16(Float32Array.from([2, -2])))).toEqual([32767, -32768])
  })

  it('rmsLevel: Stille 0, laut ≤ 1, monoton', () => {
    expect(rmsLevel(new Float32Array(100))).toBe(0)
    expect(rmsLevel(new Float32Array(0))).toBe(0)
    const quiet = rmsLevel(new Float32Array(100).fill(0.02))
    const loud = rmsLevel(new Float32Array(100).fill(0.5))
    expect(loud).toBeGreaterThan(quiet)
    expect(rmsLevel(new Float32Array(100).fill(1))).toBeLessThanOrEqual(1)
  })

  it('concatPcm', () => {
    expect(Array.from(concatPcm([Int16Array.from([1, 2]), Int16Array.from([3])]))).toEqual([1, 2, 3])
  })
})

describe('liveClient: Protokoll', () => {
  it('setup enthält Szenario-Prompt, Audio und beide Transkriptionen – keinen Key', () => {
    const msg = buildSetupMessage('gemini-3.8-live', 'PROMPT', 'Kore') as { setup: Record<string, unknown> }
    expect(msg.setup.model).toBe('models/gemini-3.8-live')
    expect(msg.setup.inputAudioTranscription).toEqual({})
    expect(msg.setup.outputAudioTranscription).toEqual({})
    expect((msg.setup.generationConfig as { responseModalities: string[] }).responseModalities).toEqual(['AUDIO'])
    expect(JSON.stringify(msg)).toContain('PROMPT')
    expect(JSON.stringify(msg)).not.toMatch(/AIza|api[_-]?key/i)
  })

  it('parseServerMessage ignoriert Thinking-Text, liest Audio/Transkripte/Flags', () => {
    const m = parseServerMessage({
      serverContent: {
        modelTurn: { parts: [{ text: 'thinking …' }, { inlineData: { mimeType: 'audio/pcm;rate=24000', data: 'AAAA' } }] },
        outputTranscription: { text: '안녕' },
        inputTranscription: { text: '네' },
        turnComplete: true,
        interrupted: true,
      },
    })
    expect(m.audio).toEqual([{ mimeType: 'audio/pcm;rate=24000', data: 'AAAA' }])
    expect(m.outputText).toBe('안녕')
    expect(m.inputText).toBe('네')
    expect(m.turnComplete && m.interrupted).toBe(true)
    expect(parseServerMessage({ setupComplete: {} }).setupComplete).toBe(true)
    expect(parseServerMessage({ goAway: {} }).goAway).toBe(true)
    expect(parseServerMessage({}).audio).toEqual([])
  })

  it('closeReason', () => {
    expect(closeReason(1007)).toBe('gone')
    expect(closeReason(1011)).toBe('overloaded')
  })

  it('wechselt bei Verbindungsfehler (1011) auf das nächste Live-Modell', async () => {
    const sockets: FakeSocket[] = []
    class FakeSocket {
      static readonly OPEN = 1
      readyState = 0
      sent: string[] = []
      onopen: (() => void) | null = null
      onmessage: ((ev: { data: string }) => void) | null = null
      onerror: (() => void) | null = null
      onclose: ((ev: { code: number; reason: string }) => void) | null = null
      constructor(public readonly url: string) {
        sockets.push(this)
        queueMicrotask(() => {
          this.readyState = 1
          this.onopen?.()
          if (sockets.length === 1) {
            this.readyState = 3
            this.onclose?.({ code: 1011, reason: 'overloaded' })
          } else {
            this.onmessage?.({ data: JSON.stringify({ setupComplete: {} }) })
          }
        })
      }
      send(data: string) {
        this.sent.push(data)
      }
      close() {
        this.readyState = 3
      }
    }

    const report = vi.fn()
    const micStop = vi.fn()
    const player = {
      resume: vi.fn().mockResolvedValue(undefined),
      enqueue: vi.fn(),
      level: vi.fn().mockReturnValue(0),
      clear: vi.fn(),
      close: vi.fn(),
    } as unknown as AudioPlayer

    const client = new LiveClient(
      { scenario: SCENARIOS[0] },
      {
        createToken: async () => 'tok-123',
        WebSocketImpl: FakeSocket as unknown as typeof WebSocket,
        models: () => ['m-fail', 'm-ok'],
        report,
        startMic: async () => ({ stop: micStop, setMuted: vi.fn(), usesWorklet: true }),
        createPlayer: () => player,
      },
    )

    await client.start()
    expect(client.model).toBe('m-ok')
    expect(sockets[0].url).toContain('access_token=tok-123')
    expect(report).toHaveBeenCalledWith('m-fail', false, 'overloaded')
    expect(report).toHaveBeenCalledWith('m-ok', true)
    client.stop()
    expect(micStop).toHaveBeenCalled()
  })

  it('sendet Transkripte (user/model, partial/final), ignoriert Thinking-Text und leert Player bei interrupted', async () => {
    let activeSocket: FakeSocket | null = null
    class FakeSocket {
      static readonly OPEN = 1
      readyState = 0
      onopen: (() => void) | null = null
      onmessage: ((ev: { data: string }) => void) | null = null
      onerror: (() => void) | null = null
      onclose: ((ev: { code: number; reason: string }) => void) | null = null
      constructor() {
        activeSocket = this
        queueMicrotask(() => {
          this.readyState = 1
          this.onopen?.()
          this.onmessage?.({ data: JSON.stringify({ setupComplete: {} }) })
        })
      }
      send() {}
      close() {
        this.readyState = 3
      }
    }

    const player = {
      resume: vi.fn().mockResolvedValue(undefined),
      enqueue: vi.fn(),
      level: vi.fn().mockReturnValue(0),
      clear: vi.fn(),
      close: vi.fn(),
    } as unknown as AudioPlayer

    const client = new LiveClient(
      { scenario: SCENARIOS[0] },
      {
        createToken: async () => 'tok',
        WebSocketImpl: FakeSocket as unknown as typeof WebSocket,
        models: () => ['m-ok'],
        report: vi.fn(),
        startMic: async () => ({ stop: vi.fn(), setMuted: vi.fn(), usesWorklet: true }),
        createPlayer: () => player,
      },
    )

    const transcripts: TranscriptEvent[] = []
    client.on('transcript', (ev) => transcripts.push(ev))

    await client.start()
    const pcmBytes = new Uint8Array([0, 1, 2, 3])
    const b64 = btoa(String.fromCharCode(...pcmBytes))

    activeSocket!.onmessage?.({
      data: JSON.stringify({
        serverContent: {
          modelTurn: { parts: [{ text: 'INTERNAL THINKING' }, { inlineData: { mimeType: 'audio/L16;rate=24000', data: b64 } }] },
          outputTranscription: { text: '어서 ' },
        },
      }),
    })
    activeSocket!.onmessage?.({
      data: JSON.stringify({
        serverContent: {
          outputTranscription: { text: '오세요!' },
          turnComplete: true,
        },
      }),
    })
    activeSocket!.onmessage?.({
      data: JSON.stringify({
        serverContent: {
          inputTranscription: { text: '커피 ' },
        },
      }),
    })
    activeSocket!.onmessage?.({
      data: JSON.stringify({
        serverContent: {
          inputTranscription: { text: '주세요' },
        },
      }),
    })
    activeSocket!.onmessage?.({
      data: JSON.stringify({
        serverContent: {
          interrupted: true,
        },
      }),
    })

    await new Promise((r) => setTimeout(r, 10))
    expect(transcripts.some((t) => t.text.includes('INTERNAL THINKING'))).toBe(false)
    expect(transcripts).toEqual([
      { id: 1, role: 'model', text: '어서', final: false },
      { id: 1, role: 'model', text: '어서 오세요!', final: false },
      { id: 1, role: 'model', text: '어서 오세요!', final: true },
      { id: 2, role: 'user', text: '커피', final: false },
      { id: 2, role: 'user', text: '커피 주세요', final: false },
    ])
    expect(player.enqueue).toHaveBeenCalledTimes(1)
    expect(player.clear).toHaveBeenCalledTimes(1)
    client.stop()
  })

  it('wirft LiveUnavailableError wenn alle Live-Modelle scheitern und stoppt das Mikrofon', async () => {
    class FailingSocket {
      onopen: (() => void) | null = null
      onmessage: ((ev: { data: string }) => void) | null = null
      onerror: (() => void) | null = null
      onclose: ((ev: { code: number; reason: string }) => void) | null = null
      constructor() {
        queueMicrotask(() => this.onclose?.({ code: 1011, reason: 'down' }))
      }
      send() {}
      close() {}
    }
    const micStop = vi.fn()
    const client = new LiveClient(
      { scenario: SCENARIOS[0] },
      {
        createToken: async () => 'tok',
        WebSocketImpl: FailingSocket as unknown as typeof WebSocket,
        models: () => ['m1', 'm2'],
        report: vi.fn(),
        startMic: async () => ({ stop: micStop, setMuted: vi.fn(), usesWorklet: true }),
      },
    )

    await expect(client.start()).rejects.toBeInstanceOf(LiveUnavailableError)
    expect(micStop).toHaveBeenCalledTimes(1)
  })

  it('reicht AiAuthError sofort durch ohne weitere Modelle zu probieren', async () => {
    const micStop = vi.fn()
    const report = vi.fn()
    const client = new LiveClient(
      { scenario: SCENARIOS[0] },
      {
        createToken: async () => {
          throw new AiAuthError('Ungültiger Key')
        },
        WebSocketImpl: vi.fn() as unknown as typeof WebSocket,
        models: () => ['m1', 'm2'],
        report,
        startMic: async () => ({ stop: micStop, setMuted: vi.fn(), usesWorklet: true }),
      },
    )

    await expect(client.start()).rejects.toBeInstanceOf(AiAuthError)
    expect(report).not.toHaveBeenCalled()
    expect(micStop).toHaveBeenCalledTimes(1)
  })

  it('räumt Mikrofon und Status bei unerwartetem Close im laufenden Call auf', async () => {
    let sock: { onopen: (() => void) | null; onmessage: ((ev: { data: string }) => void) | null; onclose: ((ev: { code: number; reason: string }) => void) | null } | null = null
    class DropSocket {
      readyState = 1
      onopen: (() => void) | null = null
      onmessage: ((ev: { data: string }) => void) | null = null
      onerror: (() => void) | null = null
      onclose: ((ev: { code: number; reason: string }) => void) | null = null
      constructor() {
        sock = this
        queueMicrotask(() => {
          this.onopen?.()
          this.onmessage?.({ data: JSON.stringify({ setupComplete: {} }) })
        })
      }
      send() {}
      close() {}
    }

    const micStop = vi.fn()
    const client = new LiveClient(
      { scenario: SCENARIOS[0] },
      {
        createToken: async () => 'tok',
        WebSocketImpl: DropSocket as unknown as typeof WebSocket,
        models: () => ['m1'],
        report: vi.fn(),
        startMic: async () => ({ stop: micStop, setMuted: vi.fn(), usesWorklet: true }),
      },
    )
    const errors: string[] = []
    const states: string[] = []
    client.on('error', (e) => errors.push(e))
    client.on('state', (s) => states.push(s))

    await client.start()
    sock!.onclose?.({ code: 1006, reason: '' })
    expect(micStop).toHaveBeenCalledTimes(1)
    expect(states[states.length - 1]).toBe('ended')
    expect(errors[0]).toContain('1006')
  })
})

describe('pttClient', () => {
  it('parsePttReply: JSON, Zaun, Klartext, Müll', () => {
    expect(parsePttReply('{"heard":"커피","replyKo":"네!","replyDe":"Ja!"}')).toEqual({ heard: '커피', replyKo: '네!', replyDe: 'Ja!' })
    expect(parsePttReply('```json\n{"heard":"","replyKo":"네","replyDe":""}\n```')?.replyKo).toBe('네')
    expect(parsePttReply('Hier: {"replyKo":"좋아요"} Ende')?.replyKo).toBe('좋아요')
    expect(parsePttReply('안녕하세요!')).toEqual({ heard: '', replyKo: '안녕하세요!', replyDe: '' })
    expect(parsePttReply('{"replyKo": ')).toBeNull()
    expect(parsePttReply('')).toBeNull()
    expect(parsePttReply(null)).toBeNull()
  })

  it('buildPttContents: beginnt mit user, hängt Audio an', () => {
    const c = buildPttContents([{ role: 'model', text: '어서 오세요' }], 'B64')
    expect(c[0].role).toBe('user')
    expect(c[1]).toEqual({ role: 'model', parts: [{ text: '어서 오세요' }] })
    expect(c[c.length - 1].parts[0]).toEqual({ inlineData: { mimeType: 'audio/wav', data: 'B64' } })
  })

  it('estimateSpeechMs wächst mit Länge und Tempo', () => {
    expect(estimateSpeechMs('안녕하세요', true)).toBeGreaterThan(estimateSpeechMs('안녕하세요', false))
    expect(estimateSpeechMs('안녕하세요 반가워요', false)).toBeGreaterThan(estimateSpeechMs('안녕', false))
  })

  it('PttClient: Antwort → Transkript-Events und Wiedergabe', async () => {
    const { PttClient } = await import('./pttClient')
    const speak = vi.fn()
    const generate = vi.fn().mockResolvedValue({
      model: 'm',
      ms: 1,
      data: { candidates: [{ content: { parts: [{ text: '{"heard":"커피 주세요","replyKo":"네, 알겠어요.","replyDe":"Ja, verstanden."}' }] } }] },
    })
    const rec = { stop: () => new Int16Array(16000), cancel: () => undefined }
    const c = new PttClient({ scenario: SCENARIOS[0] }, { router: { generate }, record: async () => rec, speak })
    const events: string[] = []
    c.on('transcript', (t) => events.push(`${t.role}:${t.text}${t.de ? '|' + t.de : ''}`))
    await c.start()
    await c.holdStart()
    await c.holdEnd()
    expect(events).toEqual([`model:${SCENARIOS[0].openingLine.ko}|${SCENARIOS[0].openingLine.de}`, 'user:커피 주세요', 'model:네, 알겠어요.|Ja, verstanden.'])
    expect(speak).toHaveBeenCalledTimes(2)
    expect(generate).toHaveBeenCalledWith('heavyReasoning', expect.any(Object), expect.any(Object))
    c.stop()
  })

  it('PttClient: stop() während laufender Mikrofon-Initialisierung verwirft Aufnahme sauber', async () => {
    let resolveRec!: (r: { stop: () => Int16Array; cancel: () => void }) => void
    const cancel = vi.fn()
    const record = vi.fn(
      () =>
        new Promise<{ stop: () => Int16Array; cancel: () => void }>((res) => {
          resolveRec = res
        }),
    )
    const c = new PttClient({ scenario: SCENARIOS[0] }, { record, speak: vi.fn() })
    await c.start()
    const holdPromise = c.holdStart()
    c.stop()
    resolveRec({ stop: () => new Int16Array(0), cancel })
    await holdPromise
    expect(cancel).toHaveBeenCalledTimes(1)
  })
})

describe('session', () => {
  it('fillActiveWords ersetzt den Platzhalter', () => {
    expect(fillActiveWords('A {{activeWords}} B', ['커피', '차'])).toBe('A 커피, 차 B')
    expect(fillActiveWords('A {{activeWords}} B', [])).toContain('none yet')
  })

  it('buildCallInstruction nutzt den Szenario-Prompt und hängt Tempo an', () => {
    const s = SCENARIOS[0]
    const normal = buildCallInstruction(s, { activeWords: ['커피'] })
    expect(normal).not.toContain('{{activeWords}}')
    expect(normal).toContain('커피')
    expect(buildCallInstruction(s, { slow: true }).length).toBeGreaterThan(buildCallInstruction(s).length)
  })

  it('pickActiveWords: neueste, max. MAX_ACTIVE_WORDS, nur koreanisch, ohne Dubletten', () => {
    const words = Array.from({ length: 80 }, (_, i) => ({ korean: `단어${i}`, createdAt: i, seenAt: 1, stats: ST }))
    const picked = pickActiveWords([...words, { korean: 'abc', createdAt: 99, seenAt: 1, stats: ST }, { korean: '단어79', createdAt: 0, seenAt: 1, stats: ST }])
    expect(picked).toHaveLength(MAX_ACTIVE_WORDS)
    expect(picked[0]).toBe('단어79')
    expect(new Set(picked).size).toBe(picked.length)
  })

  it('pickActiveWords: ungesehene Wörter (nie gelernt) fallen weg', () => {
    expect(pickActiveWords([{ korean: '커피', createdAt: 1, stats: ST }, { korean: '물', createdAt: 2, seenAt: 5, stats: ST }])).toEqual(['물'])
  })

  it('pickActiveWords: nur Wörter aus aktiv gelernten Ordnern', () => {
    const folders = [
      { id: 'a', name: 'Aktiv', parentId: null, createdAt: 0, updatedAt: 0 },
      { id: 'p', name: 'Pausiert', parentId: null, paused: true, createdAt: 0, updatedAt: 0 },
      { id: 'pc', name: 'Unterordner', parentId: 'p', createdAt: 0, updatedAt: 0 },
    ]
    const words = [
      { korean: '커피', createdAt: 1, folderId: 'a', seenAt: 1, stats: ST },
      { korean: '학교', createdAt: 2, folderId: 'p', seenAt: 1, stats: ST },
      { korean: '병원', createdAt: 3, folderId: 'pc', seenAt: 1, stats: ST },
      { korean: '물', createdAt: 4, seenAt: 1, stats: ST },
    ]
    expect(pickActiveWords(words, folders).sort()).toEqual(['물', '커피'].sort())
  })

  it('freie Szenarien sind über ihre ID wieder auffindbar', () => {
    const s = createCustomScenario('Über meinen Urlaub in Busan erzählen', 'hamnida')
    expect(findScenario(s.id)?.title).toBe(s.title)
    expect(findScenario('cafe')?.id).toBe('cafe')
    expect(findScenario('gibt-es-nicht')).toBeNull()
  })

  it('tokenizeSubtitle trennt nach Leerzeichen, behält Satzzeichen sichtbar', () => {
    expect(tokenizeSubtitle('어서 오세요! 무엇을 드릴까요?')).toEqual([
      { text: '어서', word: '어서' },
      { text: '오세요!', word: '오세요' },
      { text: '무엇을', word: '무엇을' },
      { text: '드릴까요?', word: '드릴까요' },
    ])
  })

  it('formatDuration', () => {
    expect(formatDuration(65)).toBe('01:05')
    expect(formatDuration(-3)).toBe('00:00')
  })

  it('upsertTurn ersetzt Zwischenstände', () => {
    let t = upsertTurn([], { id: 1, role: 'model', text: '안', final: false })
    t = upsertTurn(t, { id: 1, role: 'model', text: '안녕', final: true })
    t = upsertTurn(t, { id: 2, role: 'user', text: '네', final: true })
    expect(t).toHaveLength(2)
    expect(t[0]).toMatchObject({ text: '안녕', final: true })
  })

  it('parseLookup', () => {
    expect(parseLookup({ lemma: '가다', de: 'gehen', pos: 'Verb' })).toEqual({ lemma: '가다', de: 'gehen', pos: 'Verb' })
    expect(parseLookup({ de: '' })).toBeNull()
    expect(parseLookup(null)).toBeNull()
  })

  it('makeSpeakingWordItem erstellt gültige Wörterbuch-Einträge', () => {
    const verb = makeSpeakingWordItem(' 마시다 ', ' trinken ')
    expect(verb.korean).toBe('마시다')
    expect(verb.german).toBe('trinken')
    expect(verb.wordType).toBe('verb')
    expect(verb.tags).toEqual(['#Sprechen'])

    const noun = makeSpeakingWordItem('주문', 'Bestellung')
    expect(noun.wordType).toBe('noun')
  })
})

describe('items', () => {
  it('Minimalpaare, Regeln, Sätze', () => {
    expect(minimalPairGroups().length).toBeGreaterThan(3)
    const rules = ruleGroups()
    expect(rules).toHaveLength(Object.keys(RULE_EXAMPLES).length)
    expect(rules.every((g) => g.items.every((i) => i.spoken && i.spoken.length > 0))).toBe(true)
    const items = sentenceItems([
      { id: '1', korean: '커피', german: 'Kaffee', createdAt: 1 },
      { id: '2', korean: '물', german: 'Wasser', createdAt: 2, examples: [{ ko: '물 주세요.', de: 'Wasser, bitte.' }] },
      { id: '3', korean: 'x', german: 'y', createdAt: 3 },
    ])
    expect(items.map((i) => i.text)).toEqual(['물 주세요.', '커피'])
  })
})
