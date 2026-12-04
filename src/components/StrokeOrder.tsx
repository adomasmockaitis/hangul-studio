import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw } from 'lucide-react'
import { expandJamo } from '../lib/hangul'
import { arrowHead, strokePath } from '../lib/strokes'
import { layoutSyllable, type SyllableLayout } from '../lib/syllableLayout'
import type { StrokeStyleMode } from '../types'

// Jeder Strich einer Silbe bekommt eine eigene, gut unterscheidbare Farbe
const COLORS = ['#007aff', '#ff9500', '#34c759', '#af52de', '#ff3b30', '#00b8d4', '#ff2d92', '#a2845e']
const DUR = 0.8 // Zeichendauer pro Strich (s, bei 1x)
const GAP = 0.3 // Pause zwischen Strichen
const JAMO_GAP = 0.25 // zusätzliche Pause zwischen Buchstaben
const SYL_GAP = 0.5 // zusätzliche Pause zwischen Silben

const blockSvg = 'h-[132px] w-[132px] rounded-xl border border-separator bg-surface'
const blockSvgSmall = 'h-[104px] w-[104px] rounded-xl border border-separator bg-surface'

function Ghost({ layout }: { layout: SyllableLayout }) {
  return (
    <g
      stroke="currentColor"
      className="text-label-3"
      strokeOpacity={0.35}
      strokeWidth="4"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {layout.strokes.map((s, i) => (
        <path key={i} d={strokePath(s.pts)} />
      ))}
    </g>
  )
}

/** Hilfslinien wie im Silbenraster, damit die Blockform erkennbar ist */
function Guides() {
  return (
    <g stroke="currentColor" className="text-separator" strokeWidth="0.7" strokeDasharray="3 3">
      <line x1="50" y1="0" x2="50" y2="100" />
      <line x1="0" y1="50" x2="100" y2="50" />
    </g>
  )
}

function Caption({ layout }: { layout: SyllableLayout }) {
  let partIndex = 0
  return (
    <div className="text-center leading-tight">
      <span className="text-xl font-semibold text-label">{layout.char}</span>
      <span className="block text-sm font-semibold">
        {layout.jamo.map((j, i) => {
          const start = partIndex
          partIndex += expandJamo(j).length
          const first = layout.strokes.findIndex((s) => s.jamoIndex === start && s.strokeIndex === 0)
          return (
            <span key={i}>
              {i > 0 && <span className="text-label-3"> + </span>}
              <span style={{ color: COLORS[Math.max(0, first) % COLORS.length] }}>{j}</span>
            </span>
          )
        })}
      </span>
    </div>
  )
}

/** Zahlen & Pfeile: jede Silbe als fertiger Block, Striche fortlaufend durchnummeriert */
function NumberBlock({ layout, small = false }: { layout: SyllableLayout; small?: boolean }) {
  return (
    <div className={`flex ${small ? 'w-[104px]' : 'w-[132px]'} shrink-0 flex-col items-center gap-1`}>
      <svg viewBox="0 0 100 100" className={small ? blockSvgSmall : blockSvg}>
        <Guides />
        <Ghost layout={layout} />
        {layout.strokes.map((s, n) => {
          const color = COLORS[n % COLORS.length]
          const [sx, sy] = s.pts[0]
          const cx = Math.min(94, Math.max(6, sx < 50 ? sx - 6 : sx + 6))
          const cy = Math.min(94, Math.max(6, sy < 50 ? sy - 5 : sy + 6))
          const head = arrowHead(s.pts, 5)
          return (
            <g key={n}>
              <path
                d={strokePath(s.pts)}
                fill="none"
                stroke={color}
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {head && <polygon points={head} fill={color} />}
              <circle cx={cx} cy={cy} r="4.6" fill={color} />
              <text x={cx} y={cy + 2.4} textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#ffffff">
                {n + 1}
              </text>
            </g>
          )
        })}
      </svg>
      <Caption layout={layout} />
    </div>
  )
}

/** Strikt sequenzielle Animation: Silbe für Silbe, Buchstabe für Buchstabe, Strich für Strich – im Silbenblock */
function Animated({ layouts, compact = false }: { layouts: SyllableLayout[]; compact?: boolean }) {
  const { starts, total } = useMemo(() => {
    let t = 0.2
    const arrs = layouts.map((l) => {
      const arr: number[] = []
      let prevJamo = 0
      for (const s of l.strokes) {
        if (s.jamoIndex !== prevJamo) t += JAMO_GAP
        prevJamo = s.jamoIndex
        arr.push(t)
        t += DUR + GAP
      }
      t += SYL_GAP
      return arr
    })
    return { starts: arrs, total: t }
  }, [layouts])

  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState(1)
  const timeRef = useRef(0)
  const speedRef = useRef(1)
  speedRef.current = speed

  useEffect(() => {
    if (!playing) return
    let last = performance.now()
    const id = setInterval(() => {
      const now = performance.now()
      timeRef.current = Math.min(total, timeRef.current + ((now - last) / 1000) * speedRef.current)
      last = now
      setTime(timeRef.current)
      if (timeRef.current >= total) setPlaying(false)
    }, 30)
    return () => clearInterval(id)
  }, [playing, total])

  const replay = () => {
    timeRef.current = 0
    setTime(0)
    setPlaying(true)
  }

  const togglePlay = () => {
    if (!playing && timeRef.current >= total) {
      replay()
      return
    }
    setPlaying((p) => !p)
  }

  // Kompakte Vorschau (z. B. Onboarding): Animation läuft in Schleife, ohne Bedienelemente
  useEffect(() => {
    if (!compact || time < total) return
    const id = setTimeout(replay, 1400)
    return () => clearTimeout(id)
  }, [compact, time, total])

  let active = -1
  starts.forEach((arr, i) => {
    if (arr.length && time >= arr[0]) active = i
  })
  const finished = time >= total

  return (
    <>
      {!compact && (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-separator bg-surface-2 px-2.5 py-1 text-xs font-medium text-label transition hover:bg-accent-soft"
            onClick={togglePlay}
          >
            {playing ? (
              <>
                <Pause size={13} /> Pause
              </>
            ) : (
              <>
                <Play size={13} /> Weiter
              </>
            )}
          </button>
          <button
            type="button"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-separator bg-surface-2 px-2.5 py-1 text-xs font-medium text-label transition hover:bg-accent-soft"
            onClick={replay}
          >
            <RotateCcw size={13} /> Nochmal abspielen
          </button>
          {[1, 0.5].map((s) => (
            <button
              key={s}
              type="button"
              className={`min-h-9 rounded-xl border px-2.5 py-1 text-xs font-medium transition ${
                speed === s
                  ? 'border-accent bg-accent text-white'
                  : 'border-separator bg-surface-2 text-label hover:bg-accent-soft'
              }`}
              onClick={() => setSpeed(s)}
            >
              {s}x
            </button>
          ))}
        </div>
      )}
      <div className={compact ? 'flex flex-wrap justify-center gap-3' : 'flex flex-wrap gap-3'}>
        {layouts.map((l, li) => (
          <div key={li} className={`flex ${compact ? 'w-[104px]' : 'w-[132px]'} shrink-0 flex-col items-center gap-1`}>
            <svg
              viewBox="0 0 100 100"
              className={`${compact ? blockSvgSmall : blockSvg} transition ${!finished && li === active ? 'ring-2 ring-accent' : ''}`}
            >
              <Guides />
              <Ghost layout={l} />
              {l.strokes.map((s, si) => {
                const p = Math.min(1, Math.max(0, (time - starts[li][si]) / DUR))
                if (p <= 0) return null
                return (
                  <path
                    key={si}
                    d={strokePath(s.pts)}
                    pathLength={1}
                    fill="none"
                    stroke={COLORS[si % COLORS.length]}
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray="1 1"
                    strokeDashoffset={1 - p}
                  />
                )
              })}
            </svg>
            <Caption layout={l} />
          </div>
        ))}
      </div>
    </>
  )
}

export interface StrokeOrderProps {
  /** Koreanischer Text, dessen Silben dargestellt werden */
  text: string
  /** Darstellungsart: nummerierte Striche mit Pfeilen oder Animation */
  mode: StrokeStyleMode
  /** Schlichte Vorschau ohne Kopfzeile (z. B. im Onboarding) */
  compact?: boolean
  /** Ohne eigene Karte und ohne Minimieren (z. B. in einem Details-Sheet) */
  embedded?: boolean
}

/** Zeigt die Strichreihenfolge einzelner oder mehrerer Hangul-Silben */
export function StrokeOrder({ text, mode, compact = false, embedded = false }: StrokeOrderProps) {
  const layouts = useMemo(
    () => Array.from(text).map((ch) => layoutSyllable(ch)).filter((l): l is SyllableLayout => Boolean(l)),
    [text],
  )

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('hangul-studio:strokeorder-collapsed') === '1'
    } catch {
      return false
    }
  })

  if (compact) {
    return mode === 'animation' ? (
      <Animated key={text} layouts={layouts} compact />
    ) : (
      <div className="flex flex-wrap justify-center gap-3">
        {layouts.map((l, i) => (
          <NumberBlock key={i} layout={l} small />
        ))}
      </div>
    )
  }

  const toggle = () => {
    setCollapsed((c) => {
      try {
        localStorage.setItem('hangul-studio:strokeorder-collapsed', c ? '0' : '1')
      } catch {
        /* ignore */
      }
      return !c
    })
  }

  return (
    <div className={embedded ? '' : 'rounded-2xl border border-separator bg-surface-2 p-3'}>
      <div className="flex min-h-9 items-center justify-between gap-2">
        <p className="text-xs font-semibold tracking-wide text-label-2 uppercase">
          Strichreihenfolge · {mode === 'animation' ? 'Animation' : 'Zahlen & Pfeile'}
        </p>
        {!embedded && (
          <button
            type="button"
            className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-separator bg-surface px-2.5 py-1 text-xs font-medium text-label transition hover:bg-accent-soft"
            onClick={toggle}
            aria-expanded={!collapsed}
            title={collapsed ? 'Strichreihenfolge einblenden' : 'Strichreihenfolge minimieren'}
          >
            {collapsed ? (
              <>
                <ChevronDown size={14} /> Einblenden
              </>
            ) : (
              <>
                <ChevronUp size={14} /> Minimieren
              </>
            )}
          </button>
        )}
      </div>
      {collapsed && !embedded ? null : (
        <>
          <p className="mb-2 mt-1 text-xs text-label-2">
            Jede Silbe wird als <strong className="font-semibold text-label">ein Block</strong> geschrieben – Anlaut links/oben, Vokal rechts oder unten.
          </p>
          {layouts.length === 0 ? (
            <p className="text-sm text-label-2">Keine Hangul-Zeichen im Wort.</p>
          ) : mode === 'animation' ? (
            <Animated key={text} layouts={layouts} />
          ) : (
            <div className="flex flex-wrap gap-3">
              {layouts.map((l, i) => (
                <NumberBlock key={i} layout={l} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
