import { speakSentence, speakSlow, stopSpeech } from '../speech'

export type PlaybackSpeed = 1 | 0.75

/** Schätzt die Sprechdauer eines koreanischen Satzes in Millisekunden. */
export function estimateSentenceDurationMs(text: string, speed: PlaybackSpeed): number {
  const syllables = [...text].filter((ch) => /[가-힣a-zA-Z0-9]/.test(ch)).length
  const perChar = speed === 0.75 ? 235 : 170
  return Math.max(1700, 850 + syllables * perChar)
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function waitForSentenceFinish(text: string, speed: PlaybackSpeed, isCancelled: () => boolean): Promise<void> {
  const estimated = estimateSentenceDurationMs(text, speed)
  const hasSynth = typeof window !== 'undefined' && 'speechSynthesis' in window
  const start = Date.now()
  let sawSpeaking = false

  // Kurze Startverzögerung, damit SpeechSynthesis oder Audio-Buffer anlaufen kann
  await sleep(220)
  if (isCancelled()) return

  const maxWait = estimated + 2500
  while (!isCancelled()) {
    const elapsed = Date.now() - start
    if (hasSynth) {
      const speaking = window.speechSynthesis.speaking
      if (speaking) sawSpeaking = true
      if (sawSpeaking && !speaking && elapsed >= 700) break
    }
    if (elapsed >= estimated && !sawSpeaking) break
    if (elapsed >= maxWait) break
    await sleep(150)
  }
}

export interface SequentialPlaybackCallbacks {
  onSentence: (index: number) => void
  onDone: () => void
  isCancelled: () => boolean
}

/**
 * Spielt alle Sätze einer Geschichte nacheinander über `src/lib/speech.ts` ab
 * und meldet den aktuell vorgelesenen Satz-Index zur Hervorhebung.
 */
export async function playSentencesSequentially(
  sentences: string[],
  speed: PlaybackSpeed,
  callbacks: SequentialPlaybackCallbacks,
): Promise<void> {
  for (let i = 0; i < sentences.length; i++) {
    if (callbacks.isCancelled()) {
      stopSpeech()
      return
    }
    const text = sentences[i]
    callbacks.onSentence(i)
    if (speed === 0.75) speakSlow(text, 'ko')
    else speakSentence(text, 'ko')

    await waitForSentenceFinish(text, speed, callbacks.isCancelled)
    if (callbacks.isCancelled()) {
      stopSpeech()
      return
    }
    if (i < sentences.length - 1) {
      await sleep(360)
    }
  }
  if (!callbacks.isCancelled()) {
    callbacks.onDone()
  }
}
