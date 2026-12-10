import { aiRouter } from './aiRouter'
import { normalizeKorean } from './hangul'
import { candidates as inkCandidates, type Stroke } from './ink'
import type { CheckMethod, CheckStep } from '../types'

export const DEFAULT_CHECK_ORDER: CheckStep[] = [
  { method: 'inputtools', enabled: true },
  { method: 'gemini', enabled: true },
  { method: 'manual', enabled: true },
]

export interface HandwritingCheckResult {
  ok: boolean
  read: string
  method: CheckMethod
  uncertain?: boolean
  quality?: number
  tip?: string
  model?: string
  ms?: number
  candidates?: string[]
  note?: string
}

export interface GeminiVisionReading {
  recognizedText: string
  quality?: number
  tip?: string
  model?: string
  ms?: number
}

export type InputToolsReader = (strokes: Stroke[]) => Promise<string[]>

export type GeminiVisionReader = (
  pngBase64: string,
  expected: string,
  opts: { timeoutMs: number; writingTips: boolean; tipThreshold: number },
) => Promise<GeminiVisionReading>

export interface HandwritingCheckDeps {
  readInputTools?: InputToolsReader
  readGemini?: GeminiVisionReader
  hasGeminiKey?: () => boolean
}

export interface HandwritingCheckOptions {
  expected: string
  strokes: Stroke[]
  pngBase64?: string | (() => string)
  checkOrder?: CheckStep[]
  geminiTimeoutSec?: number
  writingTips?: boolean
  tipThreshold?: number
  onStatus?: (msg: string) => void
  deps?: HandwritingCheckDeps
}

/**
 * Berechnet das Timeout abhängig von Silbenanzahl und Tipp-Modus.
 * 1–2 Zeichen: Basiszeit; ab 3 Zeichen +0,5 s je Zeichen (max. +2 s). Mit Tipps ×1,5.
 */
export function dynamicTimeoutMs(baseSec: number, target: string, withTips = false): number {
  const chars = Array.from(target).filter((c) => c.trim()).length
  const extra = Math.min(2, Math.max(0, (chars - 2) * 0.5))
  const base = Math.max(2, baseSec) * (withTips ? 1.5 : 1)
  return Math.round((base + extra) * 1000)
}

export function buildHandwritingPrompt(expected: string, writingTips: boolean, tipThreshold: number): string {
  const syllables = Array.from(expected).filter((c) => c.trim()).length
  return (
    'Das Bild zeigt handgeschriebenes koreanisches Hangul (schwarz auf weiß) von einer Lernenden – die Schrift kann krakelig oder ungleichmäßig sein. ' +
    'Regeln: ' +
    '(1) Lies Silbe für Silbe als fertige Hangul-Silben (Anlaut + Vokal, ggf. + Endlaut). Gib NIEMALS einzelne Jamo wie ㄷ oder ㅏ als eigene Zeichen aus. ' +
    'Steht der Vokal weit vom Konsonanten entfernt, gehört er trotzdem zur selben Silbe. ' +
    '(2) Die Richtung der Striche entscheidet: kurzer Strich RECHTS vom langen senkrechten Strich = ㅏ/ㅑ, LINKS davon = ㅓ/ㅕ; ' +
    'kurzer Strich OBEN an der waagerechten Linie = ㅗ/ㅛ, UNTEN = ㅜ/ㅠ. ' +
    '(3) Lies, was wirklich dasteht, und korrigiere nicht zum Zielwort. ' +
    `Zielwort (nur zur Orientierung, ${syllables} Silben): "${expected}". ` +
    (writingTips
      ? 'Bewerte zusätzlich STRENG die Schreibqualität (Form, Proportionen, gerade Striche, saubere Winkel, Ausrichtung) von 1 (kaum lesbar) bis 5 (sauber wie gedruckt). Normale, leicht krumme oder ungleichmäßige Handschrift ist höchstens 3. ' +
        `Antworte nur als JSON: {"recognizedText":"<gelesener Text>","quality":<1-5>,"tip":"<nur wenn quality <= ${tipThreshold}: kurzer deutscher Tipp (max. 14 Wörter), welche konkrete Stelle oder welcher Strich schöner geschrieben werden könnte; sonst leer>"}. Nichts lesbar: recognizedText leer.`
      : 'Antworte nur als JSON: {"recognizedText":"<gelesener Text>"}. Nichts lesbar: "".')
  )
}

export async function defaultInputToolsReader(strokes: Stroke[]): Promise<string[]> {
  return inkCandidates(strokes)
}

export const defaultGeminiReader: GeminiVisionReader = async (pngBase64, expected, opts) => {
  const prompt = buildHandwritingPrompt(expected, opts.writingTips, opts.tipThreshold)
  const schema: Record<string, unknown> = opts.writingTips
    ? {
        type: 'OBJECT',
        properties: {
          recognizedText: { type: 'STRING' },
          quality: { type: 'INTEGER' },
          tip: { type: 'STRING' },
        },
        required: ['recognizedText'],
      }
    : {
        type: 'OBJECT',
        properties: {
          recognizedText: { type: 'STRING' },
        },
        required: ['recognizedText'],
      }

  const res = await aiRouter.json<{ recognizedText?: string; quality?: number; tip?: string }>(
    'fastVision',
    [
      { text: prompt },
      { inlineData: { mimeType: 'image/png', data: pngBase64 } },
    ],
    schema,
    { timeoutMs: opts.timeoutMs, budgetMs: opts.timeoutMs },
  )

  return {
    recognizedText: String(res.data?.recognizedText ?? '').trim(),
    quality: typeof res.data?.quality === 'number' ? res.data.quality : undefined,
    tip: typeof res.data?.tip === 'string' && res.data.tip.trim() ? res.data.tip.trim() : undefined,
    model: res.model,
    ms: res.ms,
  }
}

/**
 * Prüft Hangul-Handschrift entlang der eingestellten Reihenfolge (`checkOrder`):
 * Input Tools → Gemini Vision (Profil `fastVision`) → Selbst-Check (`manual`).
 */
export async function checkHandwriting(options: HandwritingCheckOptions): Promise<HandwritingCheckResult> {
  const {
    expected,
    strokes,
    pngBase64,
    checkOrder = DEFAULT_CHECK_ORDER,
    geminiTimeoutSec = 5,
    writingTips = false,
    tipThreshold = 4,
    onStatus,
    deps,
  } = options

  const readInputTools = deps?.readInputTools ?? defaultInputToolsReader
  const readGemini = deps?.readGemini ?? defaultGeminiReader
  const hasGeminiKey = deps?.hasGeminiKey ?? (() => aiRouter.hasKey())

  const steps = checkOrder.filter((s) => s.enabled).map((s) => s.method)
  const want = normalizeKorean(expected)
  const errors: string[] = []
  let cachedPng: string | undefined

  const getPng = () => {
    if (cachedPng !== undefined) return cachedPng
    cachedPng = typeof pngBase64 === 'function' ? pngBase64() : (pngBase64 ?? '')
    return cachedPng
  }

  for (const method of steps) {
    if (method === 'manual') {
      return {
        ok: false,
        read: '',
        method: 'manual',
        ...(errors.length ? { note: errors.join(' · ') } : {}),
      }
    }

    if (method === 'inputtools') {
      if (!strokes.length) {
        errors.push('Keine Striche für Input Tools')
        continue
      }
      onStatus?.('Input Tools erkennt deine Schrift …')
      try {
        const cands = await readInputTools(strokes)
        if (!cands.length) {
          errors.push('Input Tools: keine Kandidaten')
          continue
        }
        const top = cands[0] ?? ''
        // Streng: nur der beste Kandidat zählt, um Verwechslungen (z. B. ㅏ/ㅓ) nicht durchzuwinken
        const ok = Boolean(want) && normalizeKorean(top) === want
        return {
          ok,
          read: ok ? expected : top,
          method: 'inputtools',
          uncertain: true,
          candidates: cands.slice(0, 5),
          ...(errors.length ? { note: errors.join(' · ') } : {}),
        }
      } catch (err) {
        errors.push(err instanceof Error ? err.message : 'Input Tools Fehler')
        continue
      }
    }

    if (method === 'gemini') {
      if (!hasGeminiKey()) {
        errors.push('Gemini: kein API-Key')
        continue
      }
      const png = getPng()
      if (!png) {
        errors.push('Gemini: kein Bild exportiert')
        continue
      }
      onStatus?.('Gemini prüft deine Handschrift …')
      try {
        const timeoutMs = dynamicTimeoutMs(geminiTimeoutSec, expected, writingTips)
        const r = await readGemini(png, expected, { timeoutMs, writingTips, tipThreshold })
        const read = r.recognizedText.trim()
        const ok = Boolean(want) && normalizeKorean(read) === want
        return {
          ok,
          read,
          method: 'gemini',
          ...(r.quality !== undefined ? { quality: r.quality } : {}),
          ...(r.tip ? { tip: r.tip } : {}),
          ...(r.model ? { model: r.model } : {}),
          ...(r.ms !== undefined ? { ms: r.ms } : {}),
          ...(errors.length ? { note: errors.join(' · ') } : {}),
        }
      } catch (err) {
        errors.push(err instanceof Error ? err.message : 'Gemini Fehler')
        continue
      }
    }
  }

  return {
    ok: false,
    read: '',
    method: 'manual',
    ...(errors.length ? { note: errors.join(' · ') } : {}),
  }
}
