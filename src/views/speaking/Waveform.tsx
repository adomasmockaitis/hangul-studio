import { useEffect, useState } from 'react'

const BARS = 29

/** Feste, leicht unregelmäßige Gewichte: die Mitte schwingt stärker als die Ränder. */
const WEIGHTS = Array.from({ length: BARS }, (_, i) => {
  const x = (i - (BARS - 1) / 2) / ((BARS - 1) / 2)
  return (1 - x * x * 0.75) * (0.7 + 0.3 * Math.abs(Math.sin(i * 1.7)))
})

/** Ruhige animierte Sprachwelle aus einem Pegel (0…1). */
export function Waveform({ level, tone = 'accent', height = 72 }: { level: number; tone?: 'accent' | 'success' | 'neutral'; height?: number }) {
  const [phase, setPhase] = useState(0)

  useEffect(() => {
    const id = setInterval(() => setPhase((p) => p + 1), 90)
    return () => clearInterval(id)
  }, [])

  const color = tone === 'success' ? 'bg-success' : tone === 'neutral' ? 'bg-label-3' : 'bg-accent'
  const energy = Math.min(1, Math.max(0, level))

  return (
    <div className="flex items-center justify-center gap-[3px]" style={{ height }} aria-hidden>
      {WEIGHTS.map((w, i) => {
        const wobble = 0.55 + 0.45 * Math.sin(phase * 0.9 + i * 0.8)
        const scale = Math.max(0.07, 0.07 + energy * w * wobble * 0.93)
        return (
          <span
            key={i}
            className={`w-[4px] rounded-full ${color} transition-transform duration-100 ease-out`}
            style={{ height: '100%', transform: `scaleY(${scale})`, opacity: 0.45 + energy * 0.55 }}
          />
        )
      })}
    </div>
  )
}
