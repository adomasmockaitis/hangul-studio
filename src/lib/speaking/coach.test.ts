import { describe, expect, it, vi } from 'vitest'
import {
  ALMOST_MIN,
  CLEAR_MIN,
  buildDebriefPrompt,
  buildTipPrompt,
  clampSentences,
  coachFeedback,
  curatedHint,
  detectConfusions,
  evaluateAttempt,
  hangulDiff,
  normalizeForDiff,
  offlineFeedback,
  parseDebrief,
  parseTips,
  ratingFromSimilarity,
  similarity,
  toSoundUnits,
} from './coach'

describe('normalizeForDiff', () => {
  it('entfernt Leerzeichen und Satzzeichen', () => {
    expect(normalizeForDiff('안녕하세요, 저는 알렉스예요!')).toBe('안녕하세요저는알렉스예요')
  })
})

describe('hangulDiff', () => {
  it('identisch → alles ok', () => {
    const d = hangulDiff('가다', '가다')
    expect(d.target.every((c) => c.status === 'ok')).toBe(true)
    expect(d.heard.every((c) => c.status === 'ok')).toBe(true)
    expect(d.pairs).toEqual([])
  })

  it('eine falsche Silbe → wrong in beiden Zeilen + Paar', () => {
    const d = hangulDiff('가다', '까다')
    expect(d.target).toEqual([
      { ch: '가', status: 'wrong' },
      { ch: '다', status: 'ok' },
    ])
    expect(d.heard).toEqual([
      { ch: '까', status: 'wrong' },
      { ch: '다', status: 'ok' },
    ])
    expect(d.pairs).toEqual([{ target: '가', heard: '까' }])
  })

  it('fehlende Silbe → missing', () => {
    const d = hangulDiff('안녕하세요', '안녕세요')
    expect(d.target.map((c) => c.status)).toEqual(['ok', 'ok', 'missing', 'ok', 'ok'])
    expect(d.heard.every((c) => c.status === 'ok')).toBe(true)
  })

  it('zusätzliche Silbe → extra', () => {
    const d = hangulDiff('가다', '가나다')
    expect(d.target.every((c) => c.status === 'ok')).toBe(true)
    expect(d.heard.map((c) => c.status)).toEqual(['ok', 'extra', 'ok'])
  })

  it('leere Transkription → alles missing', () => {
    const d = hangulDiff('가다', '')
    expect(d.target.map((c) => c.status)).toEqual(['missing', 'missing'])
    expect(d.heard).toEqual([])
  })

  it('ignoriert Leerzeichen und Satzzeichen', () => {
    const d = hangulDiff('커피 주세요.', '커피주세요')
    expect(d.target.every((c) => c.status === 'ok')).toBe(true)
  })
})

describe('Ähnlichkeit & Bewertung (Schwellen CLEAR_MIN=0,9 / ALMOST_MIN=0,6)', () => {
  it('Schwellen sind dokumentiert', () => {
    expect(CLEAR_MIN).toBe(0.9)
    expect(ALMOST_MIN).toBe(0.6)
  })

  it('ratingFromSimilarity an den Grenzen', () => {
    expect(ratingFromSimilarity(1)).toBe('clear')
    expect(ratingFromSimilarity(0.9)).toBe('clear')
    expect(ratingFromSimilarity(0.89)).toBe('almost')
    expect(ratingFromSimilarity(0.6)).toBe('almost')
    expect(ratingFromSimilarity(0.59)).toBe('unclear')
    expect(ratingFromSimilarity(0)).toBe('unclear')
  })

  it('zerlegt Silben in Laute (stummes ㅇ entfällt)', () => {
    expect(toSoundUnits('아')).toEqual(['ㅏ'])
    expect(toSoundUnits('간')).toEqual(['ㄱ', 'ㅏ', 'ㄴ'])
  })

  it('identisch → 1 → clear', () => {
    expect(similarity('안녕하세요', '안녕하세요')).toBe(1)
    expect(evaluateAttempt('안녕하세요', '안녕하세요').rating).toBe('clear')
  })

  it('ein Laut im Kurzwort (가다 → 까다) → almost', () => {
    const ev = evaluateAttempt('가다', '까다')
    expect(ev.similarity).toBeCloseTo(0.75, 2)
    expect(ev.rating).toBe('almost')
  })

  it('komplett anderes Wort → unclear', () => {
    expect(evaluateAttempt('안녕하세요', '바나나').rating).toBe('unclear')
  })

  it('leere Transkription → unclear', () => {
    const ev = evaluateAttempt('가다', '   ')
    expect(ev.similarity).toBe(0)
    expect(ev.rating).toBe('unclear')
  })

  it('langer Satz mit einer Silbe daneben bleibt clear', () => {
    const ev = evaluateAttempt('저는 한국어를 공부하고 있어요', '저는 한국어를 공부하고 있서요')
    expect(ev.rating).toBe('clear')
    expect(ev.diff.pairs).toHaveLength(1)
  })
})

describe('Offline-Feedback', () => {
  it('erkennt 어/오-Verwechslung', () => {
    const c = detectConfusions([{ target: '너', heard: '노' }])
    expect(c[0].kind).toBe('eo_o')
    const ev = evaluateAttempt('너', '노')
    expect(offlineFeedback('너', ev)).toContain('ㅓ')
  })

  it('erkennt gespannt/locker', () => {
    expect(detectConfusions([{ target: '까', heard: '가' }])[0].kind).toBe('tense')
    expect(detectConfusions([{ target: '카', heard: '가' }])[0].kind).toBe('aspirated')
    expect(detectConfusions([{ target: '가', heard: '까' }])[0].kind).toBe('lenis')
  })

  it('erkennt Endlaut-Verwechslung', () => {
    expect(detectConfusions([{ target: '밥', heard: '밤' }])[0].kind).toBe('batchim')
  })

  it('höchstens 2 Sätze', () => {
    const ev = evaluateAttempt('까너밥', '가노밤')
    const text = offlineFeedback('까너밥', ev)
    expect((text.match(/[.!?]/g) ?? []).length).toBeLessThanOrEqual(2)
    expect(text.length).toBeGreaterThan(10)
  })

  it('klar → Lob, leer → Hinweis zum Mikro', () => {
    expect(offlineFeedback('가다', evaluateAttempt('가다', '가다'))).toMatch(/Sehr gut/)
    expect(offlineFeedback('가다', evaluateAttempt('가다', ''))).toMatch(/Mikrofon/)
  })

  it('Liaison-Regel als Hinweis bei fehlenden Verwechslungen', () => {
    const ev = evaluateAttempt('한국어', '한구')
    expect(offlineFeedback('한국어', ev).length).toBeGreaterThan(10)
  })
})

describe('coachFeedback', () => {
  const ev = evaluateAttempt('가다', '까다')

  it('nutzt die KI-Antwort, gekürzt auf 2 Sätze', async () => {
    const router = {
      hasKey: () => true,
      text: vi.fn().mockResolvedValue({ model: 'm', ms: 1, data: 'Erster Satz. Zweiter Satz. Dritter Satz.' }),
    }
    const r = await coachFeedback('가다', ev, router)
    expect(r).toEqual({ text: 'Erster Satz. Zweiter Satz.', source: 'ai' })
    expect(router.text).toHaveBeenCalledWith('lightText', expect.any(Array), expect.any(Object))
  })

  it('fällt bei Fehlern auf Offline-Regeln zurück', async () => {
    const router = { hasKey: () => true, text: vi.fn().mockRejectedValue(new Error('503')) }
    const r = await coachFeedback('가다', ev, router)
    expect(r.source).toBe('offline')
    expect(r.text.length).toBeGreaterThan(5)
  })

  it('ohne Key kein KI-Aufruf', async () => {
    const router = { hasKey: () => false, text: vi.fn() }
    const r = await coachFeedback('가다', ev, router)
    expect(r.source).toBe('offline')
    expect(router.text).not.toHaveBeenCalled()
  })
})

describe('clampSentences', () => {
  it('entfernt Markdown und kürzt', () => {
    expect(clampSentences('**Gut!** Nochmal so. Und noch einer.', 2)).toBe('Gut! Nochmal so.')
  })
})

describe('Debriefing', () => {
  const scenario = { title: 'Im Café bestellen', aiRole: 'Barista', politeness: 'haeyo' as const }

  it('Prompt enthält Mitschrift und JSON-Form', () => {
    const p = buildDebriefPrompt(scenario, [
      { role: 'model', text: '어서 오세요!' },
      { role: 'user', text: '커피 주세요' },
    ])
    expect(p).toContain('Lernende: 커피 주세요')
    expect(p).toContain('Partner: 어서 오세요!')
    expect(p).toContain('"corrections"')
    expect(p).toContain('"newWords"')
  })

  it('parst gültiges JSON (auch im Markdown-Zaun)', () => {
    const raw = '```json\n{"corrections":[{"said":"저는 커피 원해요","better":"커피 주세요","note":"Natürlicher beim Bestellen."}],"newWords":[{"ko":"주문","de":"Bestellung"}]}\n```'
    const d = parseDebrief(raw)
    expect(d.corrections).toEqual([{ said: '저는 커피 원해요', better: '커피 주세요', note: 'Natürlicher beim Bestellen.' }])
    expect(d.newWords).toEqual([{ ko: '주문', de: 'Bestellung' }])
  })

  it('findet JSON in umgebendem Text', () => {
    const d = parseDebrief('Hier ist es: {"corrections":[],"newWords":[{"ko":"차","de":"Tee"}]} Viel Erfolg!')
    expect(d.newWords).toHaveLength(1)
  })

  it('kaputtes/fehlendes JSON → leere Nachbesprechung, kein Fehler', () => {
    for (const bad of ['', 'kein json', '{"corrections": [', '[]', 'null', '{"corrections":"x","newWords":5}', undefined, null]) {
      expect(parseDebrief(bad as string)).toEqual({ corrections: [], newWords: [] })
    }
  })

  it('verwirft ungültige Einträge und begrenzt auf 3 / 6', () => {
    const corrections = Array.from({ length: 5 }, (_, i) => ({ said: `말${i}`, better: `더 좋은 말${i}`, note: 'ok' }))
    const raw = JSON.stringify({
      corrections: [{ said: '같음', better: '같음' }, { said: 'x' }, 42, { said: '가', better: 'only latin' }, ...corrections],
      newWords: [{ ko: 'abc', de: 'nur lateinisch' }, { ko: '물', de: '' }, ...Array.from({ length: 8 }, (_, i) => ({ ko: `단어${i}`, de: `Wort ${i}` })), { ko: '단어0', de: 'doppelt' }],
    })
    const d = parseDebrief(raw)
    expect(d.corrections).toHaveLength(3)
    expect(d.corrections[0].said).toBe('말0')
    expect(d.newWords).toHaveLength(6)
    expect(new Set(d.newWords.map((w) => w.ko)).size).toBe(6)
  })
})

describe('Tipps', () => {
  it('Prompt & Parser', () => {
    const p = buildTipPrompt({ title: 'Café', aiRole: 'Barista', userGoal: 'bestellen', politeness: 'hamnida' }, [])
    expect(p).toContain('-습니다')
    const tips = parseTips('{"ideas":[{"ko":"커피 주세요.","de":"Einen Kaffee, bitte."},{"ko":"x","de":"y"},{"ko":"물 주세요.","de":"Wasser, bitte."}]}')
    expect(tips).toEqual([
      { ko: '커피 주세요.', de: 'Einen Kaffee, bitte.' },
      { ko: '물 주세요.', de: 'Wasser, bitte.' },
    ])
    expect(parseTips('kaputt')).toEqual([])
  })

  it('curatedHint folgt dem Gesprächsfortschritt', () => {
    const hints = [
      { phase: 'A', ideas: [] },
      { phase: 'B', ideas: [] },
    ]
    expect(curatedHint(hints, 0)?.phase).toBe('A')
    expect(curatedHint(hints, 1)?.phase).toBe('B')
    expect(curatedHint(hints, 9)?.phase).toBe('B')
    expect(curatedHint([], 0)).toBeNull()
  })
})

describe('transcribeAttempt – nur Hangul', async () => {
  const { transcribeAttempt, NOT_KOREAN_MESSAGE } = await import('./coach')
  const pcm = new Int16Array(1600)
  const routerWith = (...answers: string[]) => {
    const transcribe = vi.fn(async () => ({ data: answers.shift() ?? '' }))
    return { router: { transcribe } as never, transcribe }
  }

  it('nimmt Hangul direkt', async () => {
    const { router, transcribe } = routerWith('안녕하세요')
    expect(await transcribeAttempt(pcm, router)).toBe('안녕하세요')
    expect(transcribe).toHaveBeenCalledTimes(1)
  })

  it('fragt bei Lateinschrift einmal nach', async () => {
    const { router, transcribe } = routerWith('annyeong haseyo', '안녕하세요')
    expect(await transcribeAttempt(pcm, router)).toBe('안녕하세요')
    expect(transcribe).toHaveBeenCalledTimes(2)
  })

  it('meldet „nicht als Koreanisch erkannt“, wenn auch die Nachfrage kein Hangul liefert', async () => {
    const { router } = routerWith('Annjong', 'an jong ha se jo')
    await expect(transcribeAttempt(pcm, router)).rejects.toThrow(NOT_KOREAN_MESSAGE)
  })

  it('lässt leere Antworten (Stille) durch', async () => {
    const { router, transcribe } = routerWith('')
    expect(await transcribeAttempt(pcm, router)).toBe('')
    expect(transcribe).toHaveBeenCalledTimes(1)
  })
})
