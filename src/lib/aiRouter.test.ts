import { describe, expect, it } from 'vitest'
import { AiAuthError, AiRouter, AiUnavailableError, COOLDOWN_MS, classifyError, AiHttpError, stripJsonFence, type KeyValueStore } from './aiRouter'
import { EXCLUDED_MODELS, MODEL_CHAINS } from './aiModels'

type Reply = { status: number; body?: unknown } | 'timeout' | 'network'

/** Fake-fetch: Antworten je Modell (Warteschlange), protokolliert URL + Header */
function fakeFetch(replies: Record<string, Reply[]>) {
  const calls: { url: string; model: string; key: string | null }[] = []
  const fn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    const model = /models\/([^:]+):/.exec(url)?.[1] ?? url
    const headers = new Headers(init?.headers)
    calls.push({ url, model: decodeURIComponent(model), key: headers.get('x-goog-api-key') })
    const r = replies[decodeURIComponent(model)]?.shift() ?? { status: 200, body: okBody('ok') }
    if (r === 'network') throw new TypeError('fetch failed')
    if (r === 'timeout') {
      return new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })))
      })
    }
    return new Response(JSON.stringify(r.body ?? {}), { status: r.status })
  }) as typeof fetch
  return { fn, calls }
}

const okBody = (text: string) => ({ candidates: [{ content: { parts: [{ text }] } }] })
const err = (status: number, message = 'x') => ({ status, body: { error: { message } } })

function memStore(): KeyValueStore & { data: Record<string, string> } {
  const data: Record<string, string> = {}
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v } }
}

function makeRouter(replies: Record<string, Reply[]>, clock = { t: 1_000_000 }) {
  const f = fakeFetch(replies)
  const store = memStore()
  const r = new AiRouter({ fetch: f.fn, now: () => clock.t, store })
  r.setApiKey('TEST-KEY-123')
  return { r, calls: f.calls, store, clock }
}

const chain = (p: keyof typeof MODEL_CHAINS) => MODEL_CHAINS[p].map((s) => s.id)

describe('aiModels', () => {
  it('Standardketten enthalten keine ausgeschlossenen Modelle', () => {
    for (const specs of Object.values(MODEL_CHAINS)) for (const s of specs) expect(EXCLUDED_MODELS).not.toContain(s.id)
  })
  it('jede Kette hat mindestens 3 Reserven', () => {
    for (const specs of Object.values(MODEL_CHAINS)) expect(specs.length).toBeGreaterThanOrEqual(3)
  })
})

describe('classifyError', () => {
  it('ordnet Statuscodes Cooldowns zu', () => {
    expect(classifyError(new AiHttpError(429, 'm', ''))).toBe('rateLimit')
    expect(classifyError(new AiHttpError(503, 'm', 'high demand'))).toBe('overloaded')
    expect(classifyError(new AiHttpError(500, 'm', ''))).toBe('overloaded')
    expect(classifyError(new AiHttpError(404, 'm', 'no longer available'))).toBe('gone')
    expect(classifyError(new AiHttpError(408, 'm', ''))).toBe('timeout')
    expect(classifyError(new TypeError('fetch failed'))).toBe('timeout')
    expect(classifyError(new AiHttpError(400, 'm', 'API key not valid'))).toBeNull()
  })
})

describe('AiRouter', () => {
  it('schickt den Key nur im Header, nie in der URL', async () => {
    const { r, calls } = makeRouter({})
    await r.text('lightText', [{ text: 'hi' }])
    expect(calls[0].key).toBe('TEST-KEY-123')
    expect(calls[0].url).not.toContain('TEST-KEY-123')
    expect(calls[0].url).not.toContain('key=')
  })

  it('wechselt bei 503/429/404 sofort zum nächsten Modell und merkt sich den Gewinner', async () => {
    const [m1, m2, m3] = chain('lightText')
    const { r, calls, store } = makeRouter({ [m1]: [err(503, 'high demand')], [m2]: [err(429)], [m3]: [{ status: 200, body: okBody('Bibliothek') }] })
    const switches: string[] = []
    const res = await r.text('lightText', [{ text: '도서관' }], { onSwitch: (f, t, why) => switches.push(`${f}->${t}:${why}`) })
    expect(res.data).toBe('Bibliothek')
    expect(res.model).toBe(m3)
    expect(calls.map((c) => c.model)).toEqual([m1, m2, m3])
    expect(switches).toEqual([`${m1}->${m2}:overloaded`, `${m2}->${m3}:rateLimit`])
    expect(store.data['hangul-studio-v2:ai-last:lightText']).toBe(m3)
    // nächster Aufruf: Gewinner zuerst, gesperrte Modelle übersprungen
    await r.text('lightText', [{ text: 'x' }])
    expect(calls.at(-1)!.model).toBe(m3)
    expect(calls.length).toBe(4)
  })

  it('Cooldown läuft ab; 404 bleibt für die Sitzung gesperrt', async () => {
    const [m1, m2] = chain('lightText')
    const { r, clock } = makeRouter({ [m1]: [err(503)], [m2]: [err(404, 'no longer available')] })
    await r.text('lightText', [{ text: 'x' }])
    expect(r.isOpen(m1)).toBe(true)
    expect(r.isOpen(m2)).toBe(true)
    clock.t += COOLDOWN_MS.overloaded + 1
    expect(r.isOpen(m1)).toBe(false)
    expect(r.isOpen(m2)).toBe(true)
    clock.t += 365 * 86_400_000
    expect(r.isOpen(m2)).toBe(true)
  })

  it('Timeout zählt als wechselbarer Fehler', async () => {
    const [m1, m2] = chain('fastVision')
    const { r } = makeRouter({ [m1]: ['timeout'], [m2]: [{ status: 200, body: okBody('안녕') }] })
    const res = await r.text('fastVision', [{ text: 'x' }], { timeoutMs: 20 })
    expect(res.model).toBe(m2)
    expect(r.breakerState()[m1].reason).toBe('timeout')
  })

  it('Netzwerkfehler → nächstes Modell', async () => {
    const [m1, m2] = chain('lightText')
    const { r } = makeRouter({ [m1]: ['network'] })
    expect((await r.text('lightText', [{ text: 'x' }])).model).toBe(m2)
  })

  it('ungültiger Key bricht sofort ab (kein Modellwechsel)', async () => {
    const [m1] = chain('lightText')
    const { r, calls } = makeRouter({ [m1]: [err(400, 'API key not valid. Please pass a valid API key.')] })
    await expect(r.text('lightText', [{ text: 'x' }])).rejects.toBeInstanceOf(AiAuthError)
    expect(calls.length).toBe(1)
    expect(r.isOpen(m1)).toBe(false)
  })

  it('alle Modelle down → AiUnavailableError, danach sofort ohne Netz', async () => {
    const replies: Record<string, Reply[]> = {}
    for (const m of chain('heavyReasoning')) replies[m] = [err(503)]
    const { r, calls } = makeRouter(replies)
    await expect(r.text('heavyReasoning', [{ text: 'x' }])).rejects.toBeInstanceOf(AiUnavailableError)
    const n = calls.length
    await expect(r.text('heavyReasoning', [{ text: 'x' }])).rejects.toBeInstanceOf(AiUnavailableError)
    expect(calls.length).toBe(n)
    expect(r.getStatus().state).toBe('offline')
  })

  it('ohne Key: AiAuthError ohne Netzwerkaufruf', async () => {
    const { r, calls } = makeRouter({})
    r.setApiKey('  ')
    await expect(r.text('lightText', [{ text: 'x' }])).rejects.toBeInstanceOf(AiAuthError)
    expect(calls.length).toBe(0)
  })

  it('neuer Key setzt den Circuit Breaker zurück', async () => {
    const [m1] = chain('lightText')
    const { r } = makeRouter({ [m1]: [err(429)] })
    await r.text('lightText', [{ text: 'x' }])
    expect(r.isOpen(m1)).toBe(true)
    r.setApiKey('OTHER')
    expect(r.isOpen(m1)).toBe(false)
  })

  it('json() parst die Antwort (auch mit Code-Zaun)', async () => {
    const [m1] = chain('lightText')
    const { r } = makeRouter({ [m1]: [{ status: 200, body: okBody('```json\n{"ko":"물"}\n```') }] })
    const res = await r.json<{ ko: string }>('lightText', [{ text: 'x' }], { type: 'OBJECT' })
    expect(res.data.ko).toBe('물')
    expect(stripJsonFence('{"a":1}')).toBe('{"a":1}')
  })

  it('speak() liefert Audio und mimeType aus der TTS-Kette', async () => {
    const [t1] = chain('tts')
    const { r } = makeRouter({ [t1]: [{ status: 200, body: { candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/wav', data: 'UklGRg==' } }] } }] } }] })
    const res = await r.speak('안녕하세요', 'Kore')
    expect(res.data).toEqual({ mimeType: 'audio/wav', base64: 'UklGRg==' })
  })

  it('gemerktes Modell, das ausgeschlossen wurde, wird ignoriert', () => {
    const { r, store } = makeRouter({})
    store.data['hangul-studio-v2:ai-last:lightText'] = 'gemini-2.5-flash'
    expect(r.lastSuccess('lightText')).toBeNull()
    expect(r.order('lightText')[0].id).toBe(chain('lightText')[0])
  })

  it('Fehlermeldungen enthalten keinen Key', async () => {
    const [m1] = chain('lightText')
    const { r } = makeRouter({ [m1]: [err(400, 'bad request for AIzaSyAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA')] })
    await expect(r.text('lightText', [{ text: 'x' }])).rejects.toThrow(/\[key\]/)
  })

  it('liveCheck testet jedes REST-Modell und aktualisiert den Breaker', async () => {
    const [m1] = chain('lightText')
    const { r } = makeRouter({ [m1]: [err(503)] })
    const res = await r.liveCheck(['lightText'])
    expect(res.length).toBe(chain('lightText').length)
    expect(res.find((x) => x.model === m1)?.ok).toBe(false)
    expect(res.filter((x) => x.ok).length).toBe(chain('lightText').length - 1)
    expect(r.isOpen(m1)).toBe(true)
  })

  it('reportLive merkt erfolgreiche Live-Modelle und sperrt fehlerhafte', () => {
    const { r } = makeRouter({})
    const [l1, l2] = r.liveOrder()
    r.reportLive(l1, false)
    expect(r.liveOrder()[0]).toBe(l2)
    r.reportLive(l2, true)
    expect(r.lastSuccess('liveAudio')).toBe(l2)
  })
})
