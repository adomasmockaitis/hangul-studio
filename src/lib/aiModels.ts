/**
 * Verifizierte Gemini-Modellketten je Fähigkeits-Profil.
 *
 * Grundlage: Live-Test mit einem Free-Tier-Key am 04.12.2026 (docs/PROGRESS.md → „Live-Test Gemini Free API“).
 * Keine Modell-ID ungeprüft aus alten Dokumenten übernehmen – neue Modelle erst im Labor/Live-Check testen,
 * dann hier eintragen und PROGRESS.md ergänzen.
 *
 * Reihenfolge = Probier-Reihenfolge. Das zuletzt erfolgreiche Modell eines Profils wird zur Laufzeit
 * vorgezogen (aiRouter.ts), Modelle im Cooldown werden übersprungen.
 */

export type AiProfile = 'fastVision' | 'heavyReasoning' | 'lightText' | 'liveAudio' | 'transcribe' | 'tts'

export const AI_PROFILES: AiProfile[] = ['fastVision', 'heavyReasoning', 'lightText', 'liveAudio', 'transcribe', 'tts']

export const PROFILE_LABELS: Record<AiProfile, { label: string; use: string }> = {
  fastVision: { label: 'Schnell & Bild', use: 'Handschrift-Prüfung, OCR-Schnellcheck' },
  heavyReasoning: { label: 'Gründlich', use: 'Klausur erstellen/bewerten, Datei-Scan, neue Geschichten' },
  lightText: { label: 'Leichter Text', use: 'Beispielsätze, Erklärungen, Tippfehler-Check, Ablenker' },
  liveAudio: { label: 'Live-Gespräch', use: 'Szenario-Calls (Gemini Live API)' },
  transcribe: { label: 'Transkription', use: 'Aussprache-Coach, Audio-Gegenprüfung' },
  tts: { label: 'Vorlesen', use: 'Natürliche Stimme für Wörter und Sätze' },
}

/** Transportart eines Modells */
export type ModelTransport = 'rest' | 'live'

export interface ModelSpec {
  id: string
  transport: ModelTransport
  /** Kurze Notiz aus dem Live-Test (für das Labor / die Einstellungen) */
  note?: string
}

const rest = (id: string, note?: string): ModelSpec => ({ id, transport: 'rest', note })
const live = (id: string, note?: string): ModelSpec => ({ id, transport: 'live', note })

export const MODEL_CHAINS: Record<AiProfile, ModelSpec[]> = {
  fastVision: [
    rest('gemini-flash-lite-latest', 'Vision 0,6 s'),
    rest('gemini-3.1-flash-lite', 'Vision 2,1 s, sehr zuverlässig'),
    rest('gemini-3.5-flash-lite', 'Vision 4,7 s'),
    rest('gemini-3-flash-preview', 'Vision 2,0 s'),
  ],
  heavyReasoning: [
    // Pro/Neon/Carbon haben auf Free-Keys Kontingent 0 (429 sofort) → stärkstes erreichbares Flash-Modell zuerst
    rest('gemini-3-flash-preview', 'stärkstes zuverlässig erreichbares Flash, JSON-Schema ok'),
    rest('gemini-3.8-flash', 'im Test überlastet (503)'),
    rest('gemini-3.7-flash', 'im Test überlastet (503)'),
    rest('gemini-3.5-flash-lite'),
    rest('gemini-3.1-flash-lite'),
  ],
  lightText: [
    rest('gemini-3.5-flash-lite', 'Text 0,9 s'),
    rest('gemini-3.1-flash-lite', 'Text 0,8 s, JSON-Schema ok'),
    rest('gemini-flash-lite-latest'),
    rest('gemma-4-31b-it', 'nur kurze Prompts (kleines TPM-Limit)'),
    rest('gemini-3-flash-preview'),
  ],
  liveAudio: [
    live('gemini-3.8-live', 'Setup 0,3 s, Antwort 3,6 s'),
    live('gemini-4-live', 'Setup 0,9 s, Antwort 5,6 s'),
    live('gemini-3.1-flash-live-preview', 'Antwort 6,2 s'),
    live('gemini-2.5-flash-native-audio-preview-12-2025', 'liefert zusätzlich Thinking-Text'),
  ],
  transcribe: [
    rest('gemini-3.5-transcribe', 'gelegentlich 503'),
    rest('gemini-3.5-flash-lite', 'Audio-Input 1,4 s'),
    rest('gemini-3-flash-preview', 'Audio-Input 1,6 s'),
    rest('gemini-3.1-flash-lite', 'Audio-Input 2,5 s'),
  ],
  tts: [
    rest('gemini-3.8-flash-lite-tts', 'liefert audio/wav'),
    rest('gemini-3.8-flash-tts', 'liefert audio/wav'),
    rest('gemini-2.5-flash-preview-tts', 'liefert rohes PCM (L16, 24 kHz)'),
    rest('gemini-3.1-flash-tts-preview', 'liefert rohes PCM (L16, 24 kHz)'),
  ],
}

/** Live-Transkription (WebSocket, nur inputAudioTranscription; kein turnComplete – Ende über Stille/Timeout) */
export const LIVE_TRANSCRIBE_MODEL = 'gemini-3.5-transcribe-live'

/**
 * Bekannt problematische Modelle: werden nie probiert, auch nicht als „zuletzt erfolgreich“.
 * 404 = „no longer available to new users“; extended-thinking braucht ein Thinking-Level und ist instabil.
 */
export const EXCLUDED_MODELS: readonly string[] = [
  'gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-4-argon',
  'gemini-3.8-live-extended-thinking',
  // Free-Kontingent 0 (Stand 04.12.2026) – sofortiges 429
  'gemini-4-neon', 'gemini-4-carbon', 'gemini-3.1-pro-preview', 'gemini-pro-latest', 'gemini-omni-1.2-flash', 'gemini-2.5-pro-preview-tts',
]

/** Stimmen für TTS und Live-Audio (Auswahl im Onboarding) */
export const GEMINI_VOICES = ['Kore', 'Aoede', 'Charon', 'Puck'] as const
export type GeminiVoice = (typeof GEMINI_VOICES)[number]

export const API_BASE = 'https://generativelanguage.googleapis.com'
