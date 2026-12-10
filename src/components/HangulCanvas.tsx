import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { PenTool } from 'lucide-react'
import { isPointerAllowed, type PalmGuard } from '../lib/palmGuard'
import type { CanvasBackground } from '../types'
import { eraseStrokesAt, isPenEraser } from './CanvasRail'

export interface CanvasStrokePoint {
  x: number
  y: number
  /** Strichstärke an diesem Punkt (druckabhängig bei Stift) */
  w: number
  /** Zeitstempel in ms */
  t: number
}

export type CanvasStroke = CanvasStrokePoint[]

export interface HangulCanvasHandle {
  /** Entfernt den zuletzt gezeichneten Strich */
  undo: () => void
  /** Löscht alle Striche auf dem Zeichenfeld */
  clear: () => void
  /** Schaltet den Strich-Radierer programmatisch um */
  setErasing: (erasing: boolean) => void
  /** Gibt zurück, ob der Strich-Radierer aktiv ist */
  isErasing: () => boolean
  /** Exportiert alle Striche eng zugeschnitten als Base64-PNG (schwarz auf weiß, ohne data:-Präfix) */
  exportPng: () => string
  /** Liefert eine flache Kopie der aktuellen Striche */
  getStrokes: () => CanvasStroke[]
  /** Liefert die aktuelle gemessene Zeichenfläche in CSS-Pixeln */
  getSize: () => { width: number; height: number }
  /** Liefert die aktuelle Anzahl gezeichneter Striche */
  getStrokeCount: () => number
}

export interface HangulCanvasProps {
  /** Hintergrundstil des Zeichenfelds */
  background?: CanvasBackground
  /** Optionaler blasser Vorlagentext im Hintergrund */
  templateText?: string
  /** Steuert, ob templateText blass angezeigt wird */
  showTemplate?: boolean
  /** Anzahl der Kästchen im Silbenraster, falls kein templateText angegeben ist */
  syllableCount?: number
  /** Basis-Strichstärke in CSS-Pixeln (Standard: 6) */
  strokeWidth?: number
  /** Schreibhand, um den „Nur Stift“-Toggle gegenüber zu platzieren (Standard: 'right') */
  handedness?: 'right' | 'left'
  /** Kontrollierter „Nur Stift“-Modus (nur 'pen' und 'mouse' zeichnen) */
  penOnly?: boolean
  /** Startwert für unkontrollierten „Nur Stift“-Modus */
  defaultPenOnly?: boolean
  /** Callback beim Umschalten des „Nur Stift“-Toggles am Zeichenfeld */
  onPenOnlyChange?: (penOnly: boolean) => void
  /** Kontrollierter Radierer-Zustand */
  erasing?: boolean
  /** Callback bei Änderung des Radierer-Zustands */
  onErasingChange?: (erasing: boolean) => void
  /** Deaktiviert Zeichnen und Radieren (z. B. während der Prüfung) */
  disabled?: boolean
  /** Handballen-Schutz: erhält Strichbeginn und -ende für die 250-ms-Sperre */
  palmGuard?: PalmGuard
  /** Callback beim Beginn eines Strichs */
  onStrokeStart?: () => void
  /** Callback nach Ende oder Änderung der Striche mit neuer Strichanzahl */
  onStrokeEnd?: (strokeCount: number) => void
  /** Callback bei jeder Änderung der Strichanzahl (z. B. auch Undo/Clear/Radieren) */
  onStrokeCountChange?: (strokeCount: number) => void
  /** Barrierefreie Bezeichnung des Zeichenfelds */
  ariaLabel?: string
  /** Zusätzliche CSS-Klassen für den äußeren flex-1-Container */
  className?: string
}

function useIsDark(): boolean {
  const [dark, setDark] = useState(
    () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark'),
  )
  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return
    const obs = new MutationObserver(() =>
      setDark(document.documentElement.classList.contains('dark')),
    )
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => obs.disconnect()
  }, [])
  return dark
}

function paintStroke(
  ctx: CanvasRenderingContext2D,
  s: CanvasStroke,
  color: string,
  scale: number,
  from = 0,
  minW = 0,
) {
  if (!s.length) return
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (s.length === 1) {
    ctx.beginPath()
    ctx.arc(s[0].x * scale, s[0].y * scale, Math.max(s[0].w * scale, minW) / 2, 0, Math.PI * 2)
    ctx.fill()
    return
  }
  for (let i = Math.max(1, from); i < s.length; i++) {
    const p0 = s[i - 1]
    const p1 = s[i]
    const m0 = i === 1 ? p0 : { x: (s[i - 2].x + p0.x) / 2, y: (s[i - 2].y + p0.y) / 2 }
    const m1 = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 }
    ctx.lineWidth = Math.max(p1.w * scale, minW)
    ctx.beginPath()
    ctx.moveTo(m0.x * scale, m0.y * scale)
    ctx.quadraticCurveTo(p0.x * scale, p0.y * scale, m1.x * scale, m1.y * scale)
    ctx.lineTo(p1.x * scale, p1.y * scale)
    ctx.stroke()
  }
}

/**
 * Zeichenfeld v2 für `flex-1 min-h-0`-Container:
 * passt sich per ResizeObserver exakt an den verfügbaren Platz an, unterstützt 4 Hintergrundstile,
 * blasse Vorlagen, Strich-Radierer, imperativen Ref-Zugriff sowie „Nur Stift“- und Handballen-Schutz.
 */
export const HangulCanvas = forwardRef<HangulCanvasHandle, HangulCanvasProps>(function HangulCanvas(
  {
    background = 'hangul',
    templateText = '',
    showTemplate = false,
    syllableCount = 2,
    strokeWidth = 6,
    handedness = 'right',
    penOnly,
    defaultPenOnly = false,
    onPenOnlyChange,
    erasing,
    onErasingChange,
    disabled = false,
    palmGuard,
    onStrokeStart,
    onStrokeEnd,
    onStrokeCountChange,
    ariaLabel = 'Koreanisches Zeichenfeld',
    className = '',
  },
  ref,
) {
  const dark = useIsDark()
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const strokesRef = useRef<CanvasStroke[]>([])
  const currentRef = useRef<CanvasStroke | null>(null)
  const pointerIdRef = useRef<number | null>(null)
  const erasePointerRef = useRef<number | null>(null)
  const guardedPointersRef = useRef<Set<number>>(new Set())

  const [size, setSize] = useState({ width: 320, height: 240 })
  const [internalPenOnly, setInternalPenOnly] = useState(defaultPenOnly)
  const [internalErasing, setInternalErasing] = useState(false)

  const effectivePenOnly = penOnly ?? internalPenOnly
  const effectiveErasing = erasing ?? internalErasing
  const inkColor = dark ? '#ededf0' : '#1c1c1e'

  const setErasingValue = useCallback(
    (next: boolean) => {
      if (erasing === undefined) setInternalErasing(next)
      onErasingChange?.(next)
    },
    [erasing, onErasingChange],
  )

  const togglePenOnly = useCallback(() => {
    const next = !effectivePenOnly
    if (penOnly === undefined) setInternalPenOnly(next)
    onPenOnlyChange?.(next)
  }, [effectivePenOnly, penOnly, onPenOnlyChange])

  const redraw = useCallback(() => {
    const c = canvasRef.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx) return
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, c.width, c.height)
    for (const s of strokesRef.current) paintStroke(ctx, s, inkColor, dpr)
    if (currentRef.current) paintStroke(ctx, currentRef.current, inkColor, dpr)
  }, [inkColor])

  const syncStrokeCount = useCallback(
    (notifyEnd = false) => {
      const count = strokesRef.current.length
      onStrokeCountChange?.(count)
      if (notifyEnd) onStrokeEnd?.(count)
    },
    [onStrokeCountChange, onStrokeEnd],
  )

  const beginPalmGuard = useCallback(
    (pointerId: number) => {
      if (guardedPointersRef.current.has(pointerId)) return
      guardedPointersRef.current.add(pointerId)
      palmGuard?.onStrokeStart(pointerId)
      onStrokeStart?.()
    },
    [palmGuard, onStrokeStart],
  )

  const endPalmGuard = useCallback(
    (pointerId: number, notifyEnd = true) => {
      if (!guardedPointersRef.current.delete(pointerId)) return
      palmGuard?.onStrokeEnd(pointerId)
      if (notifyEnd) onStrokeEnd?.(strokesRef.current.length)
    },
    [palmGuard, onStrokeEnd],
  )

  // Aktive Pointer bei Unmount sicher freigeben
  useEffect(() => {
    const pointers = guardedPointersRef.current
    return () => {
      for (const id of pointers) palmGuard?.onStrokeEnd(id)
      pointers.clear()
      if (typeof document !== 'undefined') document.documentElement.classList.remove('no-select')
    }
  }, [palmGuard])

  // Container-Größe exakt verfolgen (flex-1 min-h-0)
  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const updateSize = () => {
      const nextW = Math.max(1, el.clientWidth)
      const nextH = Math.max(1, el.clientHeight)
      setSize((prev) => (prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH }))
    }
    updateSize()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(updateSize)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // iOS Safari: Touch auf dem Zeichenfeld darf nicht scrollen oder Text markieren
  useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    const stop = (e: TouchEvent) => e.preventDefault()
    c.addEventListener('touchstart', stop, { passive: false })
    c.addEventListener('touchmove', stop, { passive: false })
    return () => {
      c.removeEventListener('touchstart', stop)
      c.removeEventListener('touchmove', stop)
    }
  }, [])

  // Backing-Canvas an gemessene Größe + DPR anpassen
  useLayoutEffect(() => {
    const c = canvasRef.current
    if (!c) return
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
    c.width = Math.max(1, Math.round(size.width * dpr))
    c.height = Math.max(1, Math.round(size.height * dpr))
    redraw()
  }, [size, redraw])

  const exportPng = useCallback((): string => {
    const pts = strokesRef.current.flat()
    if (!pts.length) return ''
    const pad = 14
    const minX = Math.min(...pts.map((p) => p.x)) - pad
    const maxX = Math.max(...pts.map((p) => p.x)) + pad
    const minY = Math.min(...pts.map((p) => p.y)) - pad
    const maxY = Math.max(...pts.map((p) => p.y)) + pad
    const bw = Math.max(maxX - minX, 40)
    const bh = Math.max(maxY - minY, 40)
    const scale = Math.min(2, 512 / Math.max(bw, bh))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(bw * scale))
    c.height = Math.max(1, Math.round(bh * scale))
    const ctx = c.getContext('2d')
    if (!ctx) return ''
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.translate(-minX * scale, -minY * scale)
    for (const s of strokesRef.current) paintStroke(ctx, s, '#000000', scale, 0, 3)
    return c.toDataURL('image/png').split(',')[1] ?? ''
  }, [])

  useImperativeHandle(
    ref,
    () => ({
      undo: () => {
        if (!strokesRef.current.length) return
        strokesRef.current.pop()
        redraw()
        syncStrokeCount(false)
      },
      clear: () => {
        if (!strokesRef.current.length && !currentRef.current) return
        strokesRef.current = []
        currentRef.current = null
        redraw()
        syncStrokeCount(false)
      },
      setErasing: (next: boolean) => setErasingValue(next),
      isErasing: () => effectiveErasing,
      exportPng,
      getStrokes: () => strokesRef.current.map((s) => s.map((p) => ({ ...p }))),
      getSize: () => ({ ...size }),
      getStrokeCount: () => strokesRef.current.length,
    }),
    [effectiveErasing, exportPng, redraw, setErasingValue, size, syncStrokeCount],
  )

  const pointFromEvent = (e: React.PointerEvent | PointerEvent): CanvasStrokePoint => {
    const r = canvasRef.current!.getBoundingClientRect()
    const pressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.5
    return {
      x: e.clientX - r.left,
      y: e.clientY - r.top,
      t: e.timeStamp,
      w: e.pointerType === 'pen' ? strokeWidth * (0.5 + pressure) : strokeWidth,
    }
  }

  const eraseAt = (p: CanvasStrokePoint) => {
    const left = eraseStrokesAt(strokesRef.current, p, Math.max(10, strokeWidth * 1.5))
    if (left.length === strokesRef.current.length) return
    strokesRef.current = left
    redraw()
    syncStrokeCount(false)
  }

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return
    if (!isPointerAllowed(e.pointerType, effectivePenOnly)) return
    if (pointerIdRef.current !== null || erasePointerRef.current !== null) return

    if (effectiveErasing || isPenEraser(e)) {
      e.preventDefault()
      try {
        canvasRef.current?.setPointerCapture(e.pointerId)
      } catch {
        /* ignore in synthetic test environments */
      }
      erasePointerRef.current = e.pointerId
      beginPalmGuard(e.pointerId)
      eraseAt(pointFromEvent(e))
      return
    }

    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.preventDefault()
    try {
      canvasRef.current?.setPointerCapture(e.pointerId)
    } catch {
      /* ignore in synthetic test environments */
    }
    pointerIdRef.current = e.pointerId
    beginPalmGuard(e.pointerId)
    document.documentElement.classList.add('no-select')
    window.getSelection()?.removeAllRanges()

    const p = pointFromEvent(e)
    currentRef.current = [p]
    const ctx = canvasRef.current?.getContext('2d')
    if (ctx) {
      const dpr = window.devicePixelRatio || 1
      paintStroke(ctx, currentRef.current, inkColor, dpr)
    }
  }

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerId === erasePointerRef.current) {
      const events = e.nativeEvent.getCoalescedEvents?.() ?? []
      for (const ev of events.length ? events : [e.nativeEvent]) eraseAt(pointFromEvent(ev))
      return
    }
    if (e.pointerId !== pointerIdRef.current || !currentRef.current) return
    e.preventDefault()
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    const dpr = window.devicePixelRatio || 1
    const events = e.nativeEvent.getCoalescedEvents?.() ?? []
    for (const ev of events.length ? events : [e.nativeEvent]) {
      const s = currentRef.current
      const before = s.length
      s.push(pointFromEvent(ev))
      paintStroke(ctx, s, inkColor, dpr, before)
    }
  }

  const finishPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerId === erasePointerRef.current) {
      erasePointerRef.current = null
      endPalmGuard(e.pointerId, true)
      return
    }
    if (e.pointerId !== pointerIdRef.current) return
    pointerIdRef.current = null
    document.documentElement.classList.remove('no-select')
    if (currentRef.current) {
      strokesRef.current.push(currentRef.current)
      currentRef.current = null
      onStrokeCountChange?.(strokesRef.current.length)
    }
    endPalmGuard(e.pointerId, true)
  }

  // ---------- Hintergrund & Hilfslinien ----------
  const line = dark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)'
  const guide = dark ? 'rgba(255,255,255,0.20)' : 'rgba(0,0,0,0.16)'
  const tplColor = dark ? 'rgba(237,237,240,0.16)' : 'rgba(28,28,30,0.13)'

  const bgStyle: CSSProperties = {}
  if (background === 'grid') {
    bgStyle.backgroundImage = `linear-gradient(${line} 1px, transparent 1px), linear-gradient(90deg, ${line} 1px, transparent 1px)`
    bgStyle.backgroundSize = '28px 28px'
  } else if (background === 'lined') {
    bgStyle.backgroundImage = `linear-gradient(${line} 1px, transparent 1px)`
    bgStyle.backgroundSize = '100% 52px'
    bgStyle.backgroundPosition = '0 51px'
  }

  const chars = Array.from(templateText).filter((c) => c.trim())
  const boxCount = Math.max(1, chars.length || syllableCount)
  const cell = Math.max(56, Math.min(size.height - 16, (size.width - 16) / boxCount))
  const isHangul = background === 'hangul'
  const tplFont = isHangul
    ? cell * 0.68
    : Math.min(size.height * 0.58, (size.width * 0.88) / boxCount)

  return (
    <div
      ref={wrapRef}
      className={`relative h-full w-full min-h-0 select-none overflow-hidden rounded-2xl border border-separator bg-surface ${className}`}
      style={bgStyle}
    >
      {/* Silbenraster */}
      {isHangul && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-2">
          {Array.from({ length: boxCount }, (_, i) => {
            const ch = chars[i]
            return (
              <div
                key={i}
                className="relative grid shrink-0 place-items-center"
                style={{ width: cell, height: cell, border: `1px solid ${guide}` }}
              >
                <div className="absolute inset-y-0 left-1/2 border-l border-dashed" style={{ borderColor: guide }} />
                <div className="absolute inset-x-0 top-1/2 border-t border-dashed" style={{ borderColor: guide }} />
                {showTemplate && ch && (
                  <span className="relative leading-none" style={{ fontSize: tplFont, color: tplColor }}>
                    {ch}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Blasse Vorlage bei Kariert, Liniert oder Blanko */}
      {!isHangul && showTemplate && templateText.trim() && (
        <div
          className="pointer-events-none absolute inset-0 grid place-items-center px-3 text-center leading-none"
          style={{ fontSize: tplFont, color: tplColor }}
        >
          {templateText}
        </div>
      )}

      {/* Zeichen-Canvas */}
      <canvas
        ref={canvasRef}
        aria-label={ariaLabel}
        className={`absolute inset-0 h-full w-full ${
          disabled ? 'cursor-default' : effectiveErasing ? 'cursor-cell' : 'cursor-crosshair'
        }`}
        style={{ touchAction: 'none' }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={finishPointer}
        onPointerCancel={finishPointer}
        onLostPointerCapture={finishPointer}
        onContextMenu={(e) => e.preventDefault()}
      />

      {/* Direkter 1-Klick-„Nur Stift“-Toggle am Zeichenfeld (gegenüber der Schreibhand) */}
      <button
        type="button"
        onClick={togglePenOnly}
        onPointerDown={(e) => e.stopPropagation()}
        aria-pressed={effectivePenOnly}
        aria-label={effectivePenOnly ? 'Nur Stift aktiv (Finger-Touch ignoriert)' : 'Nur Stift aktivieren'}
        title={effectivePenOnly ? 'Nur Stift: Ein (nur Stift & Maus)' : 'Nur Stift: Aus (auch Touch erlaubt)'}
        className={`absolute top-2.5 z-10 inline-flex h-11 min-w-11 items-center gap-1.5 rounded-full border px-3 text-xs font-medium shadow-sm transition active:scale-95 ${
          handedness === 'left' ? 'right-2.5' : 'left-2.5'
        } ${
          effectivePenOnly
            ? 'border-accent bg-accent text-white'
            : 'border-separator bg-surface-2 text-label-2 hover:bg-accent-soft hover:text-label'
        }`}
      >
        <PenTool size={16} />
        <span className="hidden sm:inline">{effectivePenOnly ? 'Nur Stift' : 'Stift & Touch'}</span>
      </button>
    </div>
  )
})
