import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
} from 'react'
import { ChevronRight, Loader2, X } from 'lucide-react'
import { playSound } from '../lib/sounds'

export type ButtonVariant = 'primary' | 'secondary' | 'plain' | 'destructive'
export type ButtonSize = 'sm' | 'md' | 'lg'
export type StatusTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger'

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-white hover:brightness-110',
  secondary: 'bg-surface-2 text-label border border-separator hover:bg-fill-2',
  plain: 'bg-transparent text-accent hover:bg-fill-4',
  destructive: 'bg-danger text-white hover:brightness-110',
}

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'min-h-11 px-3.5 py-2 text-xs',
  md: 'min-h-11 px-4 py-2 text-sm',
  lg: 'min-h-12 px-5 py-3 text-base',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  fullWidth?: boolean
}

/** Standard-Schaltfläche mit mindestens 44px Tippfläche und Fokus-Ring. */
export function Button({
  variant = 'secondary',
  size = 'md',
  loading = false,
  fullWidth = false,
  disabled,
  type = 'button',
  className = '',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`ease-spring inline-flex min-w-11 items-center justify-center gap-2 rounded-full font-semibold transition duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {loading && <Loader2 size={16} className="animate-spin" aria-hidden />}
      {children}
    </button>
  )
}

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> {
  label: string
  variant?: ButtonVariant
  children: ReactNode
}

/** Quadratische Icon-Schaltfläche (mindestens 44 × 44 px). */
export function IconButton({
  label,
  variant = 'plain',
  type = 'button',
  className = '',
  children,
  ...rest
}: IconButtonProps) {
  const variantCls =
    variant === 'plain'
      ? 'bg-transparent text-label-2 hover:bg-fill-3 hover:text-label'
      : BUTTON_VARIANTS[variant]
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`ease-spring tap-target inline-grid shrink-0 place-items-center rounded-full transition duration-200 active:scale-[0.95] disabled:pointer-events-none disabled:opacity-45 ${variantCls} ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padded?: boolean
  paper?: boolean
}

/** Matte Inhalts-Karte (kein Glas-Effekt). */
export function Card({ padded = true, paper = false, className = '', children, ...rest }: CardProps) {
  return (
    <div
      className={`card ${paper ? '!bg-paper' : ''} ${padded ? 'p-4 sm:p-5' : ''} ${className}`}
      {...rest}
    >
      {children}
    </div>
  )
}

export function Toggle({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label?: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => {
        playSound(checked ? 'off' : 'on')
        onChange(!checked)
      }}
      className="tap-target inline-flex shrink-0 items-center justify-end disabled:pointer-events-none disabled:opacity-45"
    >
      <span
        aria-hidden
        className={`group relative h-[31px] w-[51px] rounded-full transition-colors duration-300 ${checked ? 'bg-success' : 'bg-fill-1'}`}
      >
        <span
          className={`ease-spring absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-md transition-all duration-300 ${checked ? 'left-[22px]' : 'left-[2px]'}`}
        />
      </span>
    </button>
  )
}

export interface SegmentedOption<T extends string> {
  value: T
  label: ReactNode
  disabled?: boolean
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  label,
  fullWidth = false,
  className = '',
}: {
  value: T
  onChange: (v: T) => void
  options: readonly SegmentedOption<T>[]
  label?: string
  fullWidth?: boolean
  className?: string
}) {
  const wrap = useRef<HTMLDivElement>(null)
  const [thumb, setThumb] = useState<{ left: number; width: number } | null>(null)
  const [animate, setAnimate] = useState(false)

  useLayoutEffect(() => {
    const box = wrap.current
    if (!box) return
    const measure = () => {
      const el = box.querySelector<HTMLElement>('[aria-checked="true"]')
      setThumb(el ? { left: el.offsetLeft, width: el.offsetWidth } : null)
    }
    measure()
    let raf = 0
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(measure)
    })
    ro.observe(box)
    for (const el of box.querySelectorAll('[role="radio"]')) ro.observe(el)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [value, options.length])

  useEffect(() => {
    const id = requestAnimationFrame(() => setAnimate(true))
    return () => cancelAnimationFrame(id)
  }, [])

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    const enabled = options.filter((o) => !o.disabled)
    if (!enabled.length) return
    const cur = enabled.findIndex((o) => o.value === value)
    const dir = e.key === 'ArrowRight' ? 1 : -1
    const next = enabled[(cur + dir + enabled.length) % enabled.length]
    if (!next) return
    e.preventDefault()
    playSound('tap')
    onChange(next.value)
    const buttons = wrap.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]:not(:disabled)')
    const target = buttons ? [...buttons].find((b) => b.dataset.value === next.value) : undefined
    target?.focus()
  }

  return (
    <div
      ref={wrap}
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={`relative rounded-full bg-surface-2 p-1 border border-separator ${fullWidth ? 'flex w-full' : 'inline-flex'} ${className}`}
    >
      {thumb && (
        <span
          aria-hidden
          className={`ease-spring pointer-events-none absolute bottom-1 top-1 rounded-full bg-surface shadow-sm ${animate ? 'transition-[left,width] duration-300' : ''}`}
          style={{ left: thumb.left, width: thumb.width }}
        />
      )}
      {options.map((o) => {
        const active = value === o.value
        return (
          <button
            key={o.value}
            data-value={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            disabled={o.disabled}
            onClick={() => {
              if (o.value !== value) playSound('tap')
              onChange(o.value)
            }}
            className={`relative flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors duration-200 active:opacity-70 disabled:opacity-45 ${
              fullWidth ? 'flex-1' : ''
            } ${active ? 'text-label font-semibold' : 'text-label-2 hover:text-label'}`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export const Segmented = SegmentedControl

const TONE_BADGE: Record<StatusTone, string> = {
  neutral: 'bg-surface-2 text-label-2 border-separator',
  accent: 'bg-accent-soft text-accent border-transparent',
  success: 'bg-success/15 text-success border-transparent',
  warning: 'bg-warning/15 text-warning border-transparent',
  danger: 'bg-danger/15 text-danger border-transparent',
}

export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: ReactNode
  tone?: StatusTone
  className?: string
}) {
  return (
    <span
      className={`tabular-nums inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-caption font-semibold ${TONE_BADGE[tone]} ${className}`}
    >
      {children}
    </span>
  )
}

const TONE_FILL: Record<StatusTone, string> = {
  neutral: 'bg-label-3',
  accent: 'bg-accent',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
}

const TONE_STROKE: Record<StatusTone, string> = {
  neutral: 'stroke-label-3',
  accent: 'stroke-accent',
  success: 'stroke-success',
  warning: 'stroke-warning',
  danger: 'stroke-danger',
}

export function ProgressBar({
  value,
  max = 100,
  label = 'Fortschritt',
  tone = 'accent',
  className = '',
}: {
  value: number
  max?: number
  label?: string
  tone?: StatusTone
  className?: string
}) {
  const safeMax = max > 0 ? max : 100
  const clamped = Math.max(0, Math.min(safeMax, value))
  const pct = (clamped / safeMax) * 100
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={Math.round(clamped)}
      className={`h-2 w-full overflow-hidden rounded-full bg-surface-2 ${className}`}
    >
      <div
        className={`ease-spring h-full rounded-full transition-[width] duration-300 ${TONE_FILL[tone]}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

export function ProgressRing({
  value,
  max = 100,
  size = 64,
  strokeWidth = 6,
  tone = 'accent',
  label = 'Fortschritt',
  children,
  className = '',
}: {
  value: number
  max?: number
  size?: number
  strokeWidth?: number
  tone?: StatusTone
  label?: string
  children?: ReactNode
  className?: string
}) {
  const safeMax = max > 0 ? max : 100
  const clamped = Math.max(0, Math.min(safeMax, value))
  const r = Math.max(4, (size - strokeWidth) / 2)
  const c = 2 * Math.PI * r
  const offset = c * (1 - clamped / safeMax)
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={Math.round(clamped)}
      style={{ width: size, height: size }}
      className={`relative inline-grid place-items-center ${className}`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-surface-2"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className={`ease-spring transition-[stroke-dashoffset] duration-300 ${TONE_STROKE[tone]}`}
        />
      </svg>
      {children && <div className="tabular-nums absolute inset-0 grid place-items-center text-xs font-semibold">{children}</div>}
    </div>
  )
}

export function EmptyState({
  icon,
  badge,
  title,
  description,
  action,
  className = '',
}: {
  icon?: ReactNode
  badge?: ReactNode
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={`flex flex-col items-center px-4 py-10 text-center ${className}`}>
      {icon && (
        <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-accent-soft text-accent">
          {icon}
        </div>
      )}
      {badge && <div className="mb-2">{badge}</div>}
      <h2 className="text-lg font-semibold text-label">{title}</h2>
      {description && <p className="mt-1.5 max-w-md text-sm text-label-2">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/** Hält den Tastatur-Fokus im Dialog, schließt mit Escape und gibt den Fokus danach zurück. */
function useDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!open) return
    const before = document.activeElement as HTMLElement | null
    const box = ref.current
    const items = () =>
      box
        ? [...box.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(
            (e) => !e.hasAttribute('disabled'),
          )
        : []
    if (box && !box.contains(document.activeElement)) box.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        closeRef.current()
      } else if (e.key === 'Tab') {
        const list = items()
        if (!list.length) return
        const first = list[0]
        const last = list[list.length - 1]
        if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      before?.focus?.()
    }
  }, [open])

  return ref
}

/** Sheet/Modal: auf dem Handy von unten, auf größeren Bildschirmen mittig. */
export function Sheet({
  open,
  onClose,
  title,
  children,
  wide = false,
  keepMounted = false,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  wide?: boolean
  keepMounted?: boolean
}) {
  const [closing, setClosing] = useState(false)
  const close = useCallback(() => {
    if (closing) return
    setClosing(true)
    setTimeout(() => {
      setClosing(false)
      onClose()
    }, 180)
  }, [closing, onClose])

  const ref = useDialog(open, close)
  const titleId = useId()
  const drag = useRef<{ y0: number; last: { y: number; t: number }[] } | null>(null)
  const [dy, setDy] = useState(0)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    if (open) playSound('open')
    setDy(0)
  }, [open])

  if (!open && !keepMounted) return null

  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') return
    try {
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    } catch {
      /* Zeiger nicht mehr aktiv */
    }
    drag.current = { y0: e.clientY, last: [{ y: e.clientY, t: e.timeStamp }] }
    setDragging(true)
  }

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    const raw = e.clientY - d.y0
    setDy(raw >= 0 ? raw : -((-raw * 0.55 * 200) / (200 + 0.55 * -raw)))
    d.last = [...d.last.slice(-4), { y: e.clientY, t: e.timeStamp }]
  }

  const onUp = () => {
    const d = drag.current
    drag.current = null
    setDragging(false)
    if (!d) return
    const a = d.last[0]
    const b = d.last[d.last.length - 1]
    const v = b.t > a.t ? ((b.y - a.y) / (b.t - a.t)) * 1000 : 0
    const projected = dy + ((v / 1000) * 0.998) / (1 - 0.998)
    const height = ref.current?.offsetHeight ?? 400
    if (projected > height * 0.4) close()
    else setDy(0)
  }

  return (
    <div
      className={`${closing ? 'fade-out' : 'fade-in'} fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-6 ${open ? '' : 'hidden'}`}
      onMouseDown={close}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`${closing ? (dy > 0 ? '' : 'sheet-down') : 'sheet-up'} max-h-[92dvh] w-full ${wide ? 'max-w-4xl' : 'max-w-xl'} overflow-y-auto rounded-t-[28px] border border-separator bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl outline-none sm:rounded-[28px]`}
        style={
          closing && dy > 0
            ? { transform: 'translateY(100%)', transition: 'transform .2s cubic-bezier(.32,.72,0,1)' }
            : dy && !closing
              ? { transform: `translateY(${dy}px)`, transition: dragging ? 'none' : 'transform .32s cubic-bezier(.32,.72,0,1)' }
              : undefined
        }
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div
          className="-mx-5 -mt-5 mb-1 touch-none px-5 pb-2 pt-3 sm:hidden"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          aria-hidden
        >
          <div className="mx-auto h-1.5 w-9 rounded-full bg-fill-1" />
        </div>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-xl font-bold text-label">{title}</h2>
          <IconButton label="Schließen" variant="secondary" className="h-11 w-11" onClick={close}>
            <X size={18} strokeWidth={2.2} />
          </IconButton>
        </div>
        {children}
      </div>
    </div>
  )
}

export const Modal = Sheet

export function Group({
  title,
  footer,
  children,
  className = '',
  bare = false,
}: {
  title?: ReactNode
  footer?: ReactNode
  children: ReactNode
  className?: string
  bare?: boolean
}) {
  return (
    <section className="mb-6">
      {title && <h2 className="mb-1.5 px-4 text-xs font-medium text-label-2">{title}</h2>}
      <div className={bare ? className : `card p-4 ${className}`}>{children}</div>
      {footer && <p className="mt-1.5 px-4 text-xs text-label-2">{footer}</p>}
    </section>
  )
}

export function PageHeader({
  title,
  subtitle,
  right,
  below,
}: {
  title: string
  subtitle?: string
  right?: ReactNode
  below?: ReactNode
}) {
  return (
    <header className="mb-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold leading-tight tracking-tight text-label sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-label-2">{subtitle}</p>}
        </div>
        {right && <div className="shrink-0">{right}</div>}
      </div>
      {below && <div className="mt-4">{below}</div>}
    </header>
  )
}

export function List({
  title,
  footer,
  children,
}: {
  title?: string
  footer?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="mb-6">
      {title && <h2 className="mb-1.5 px-4 text-xs font-medium text-label-2">{title}</h2>}
      <div className="card divide-y divide-separator overflow-hidden">{children}</div>
      {footer && <p className="mt-1.5 px-4 text-xs text-label-2">{footer}</p>}
    </section>
  )
}

export function ListRow({
  icon,
  iconColor,
  title,
  subtitle,
  value,
  right,
  onClick,
  destructive = false,
}: {
  icon?: ReactNode
  iconColor?: string
  title: ReactNode
  subtitle?: ReactNode
  value?: ReactNode
  right?: ReactNode
  onClick?: () => void
  destructive?: boolean
}) {
  const body = (
    <>
      {icon && (
        <span
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white"
          style={{ background: iconColor ?? 'var(--color-accent)' }}
          aria-hidden
        >
          {icon}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className={`block text-base font-medium ${destructive ? 'text-danger' : 'text-label'}`}>{title}</span>
        {subtitle && <span className="block text-xs text-label-2">{subtitle}</span>}
      </span>
      {value !== undefined && <span className="shrink-0 text-sm text-label-2">{value}</span>}
      {right}
      {onClick && !right && <ChevronRight size={18} className="shrink-0 text-label-3" aria-hidden />}
    </>
  )
  const cls = 'flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left'
  return onClick ? (
    <button
      type="button"
      onClick={() => {
        playSound('nav')
        onClick()
      }}
      className={`${cls} transition hover:bg-fill-4 active:bg-fill-3`}
    >
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  )
}

export interface ConfirmOptions {
  title: string
  message?: string
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
}

const ConfirmContext = createContext<(o: ConfirmOptions) => Promise<boolean>>(() => Promise.resolve(false))

export const useConfirm = () => useContext(ConfirmContext)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ opts: ConfirmOptions; resolve: (v: boolean) => void } | null>(null)
  const ask = useCallback((opts: ConfirmOptions) => new Promise<boolean>((resolve) => setState({ opts, resolve })), [])
  const done = (v: boolean) => {
    state?.resolve(v)
    setState(null)
  }
  const ref = useDialog(!!state, () => done(false))
  const titleId = useId()
  const o = state?.opts

  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      {o && (
        <div className="fade-in fixed inset-0 z-[80] grid place-items-center bg-black/45 p-6" onMouseDown={() => done(false)}>
          <div
            ref={ref}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            className="glass alert-in w-full max-w-xs rounded-[28px] p-5 text-center outline-none"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <h2 id={titleId} className="text-base font-semibold text-label">{o.title}</h2>
            {o.message && <p className="mt-1.5 text-xs text-label-2">{o.message}</p>}
            <div className="mt-5 flex gap-2.5">
              <Button variant="secondary" className="flex-1" onClick={() => done(false)}>
                {o.cancelLabel ?? 'Abbrechen'}
              </Button>
              <Button variant={o.destructive ? 'destructive' : 'primary'} className="flex-1" onClick={() => done(true)}>
                {o.confirmLabel ?? 'OK'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  )
}
