import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, Plus, Volume2, X } from 'lucide-react'
import type { GrammarRule, TokenPart } from '../data/stories/types'
import { normalizeKorean } from '../lib/hangul'
import { speak } from '../lib/speech'
import { romanizeHangul } from '../lib/stories/romanize'
import { buildKnownWordSet, createWordItemFromStory, isKnownLemma } from '../lib/stories/vocab'
import { useApp } from '../store'
import { Badge, Button, IconButton } from './ui'

export interface WordPopoverToken {
  surface: string
  lemma: string
  de: string
  pos: string
  pronunciation?: string
  parts: TokenPart[]
  grammarIds?: string[]
}

export type PopoverAnchor =
  | { element: HTMLElement }
  | { rect: DOMRect | Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom' | 'width' | 'height'> }
  | { x: number; y: number }

export interface WordPopoverProps {
  token: WordPopoverToken | null
  anchor: PopoverAnchor | null
  onClose: () => void
  /** Optionaler Beispielsatz, der beim Übernehmen ins Wörterbuch gespeichert wird */
  example?: { ko: string; de: string }
  /** Optionales Tag für neue Wörterbuch-Einträge (Standard: #Geschichte) */
  tag?: string
  /** Optional: Grammatikregeln zum Verlinken von grammarIds */
  grammarRules?: GrammarRule[]
  onSelectGrammar?: (rule: GrammarRule) => void
  /** Überschreibt bei Bedarf `settings.showRomanization` */
  showRomanization?: boolean
}

function resolveAnchorRect(anchor: PopoverAnchor): { left: number; top: number; right: number; bottom: number; width: number; height: number } {
  if ('element' in anchor) {
    return anchor.element.getBoundingClientRect()
  }
  if ('rect' in anchor) {
    return anchor.rect
  }
  return { left: anchor.x, top: anchor.y, right: anchor.x, bottom: anchor.y, width: 0, height: 0 }
}

/**
 * Wiederverwendbares Wort-Popover für den Geschichten-Reader und künftige Untertitel (Sprechen-Studio).
 * Zeigt Grundform, deutsche Bedeutung, Aussprache in eckigen Klammern, optionale Romanisierung,
 * Wortart, grammatische Zerlegung, Audio und „Ins Wörterbuch“-Übernahme.
 */
export function WordPopover({
  token,
  anchor,
  onClose,
  example,
  tag,
  grammarRules,
  onSelectGrammar,
  showRomanization,
}: WordPopoverProps) {
  const { words, addWords, settings } = useApp()
  const boxRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)

  const knownSet = useMemo(() => buildKnownWordSet(words), [words])
  const alreadyKnown = token ? isKnownLemma(token.lemma, knownSet) : false
  const romEnabled = showRomanization ?? settings.showRomanization

  const matchingRules = useMemo(() => {
    if (!token?.grammarIds?.length || !grammarRules?.length) return []
    const byId = new Map(grammarRules.map((g) => [g.id, g]))
    return token.grammarIds.map((id) => byId.get(id)).filter((r): r is GrammarRule => !!r)
  }, [token, grammarRules])

  useLayoutEffect(() => {
    if (!token || !anchor) {
      setPos(null)
      return
    }
    const updatePosition = () => {
      const box = boxRef.current
      if (!box) return
      const rect = resolveAnchorRect(anchor)
      const vw = window.innerWidth
      const vh = window.innerHeight
      const pad = 12
      const bw = box.offsetWidth || Math.min(340, vw - pad * 2)
      const bh = box.offsetHeight || 240

      let left = rect.left + rect.width / 2 - bw / 2
      left = Math.max(pad, Math.min(vw - bw - pad, left))

      const spaceBelow = vh - rect.bottom - pad
      const spaceAbove = rect.top - pad
      let top = rect.bottom + 8
      if (spaceBelow < bh && spaceAbove > spaceBelow) {
        top = Math.max(pad, rect.top - bh - 8)
      } else {
        top = Math.min(vh - bh - pad, Math.max(pad, top))
      }
      setPos({ left, top })
    }

    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [token, anchor])

  useEffect(() => {
    if (!token || !anchor) return
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null
      if (!target) return
      if (boxRef.current?.contains(target)) return
      if ('element' in anchor && anchor.element.contains(target)) return
      onClose()
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [token, anchor, onClose])

  if (!token || !anchor || typeof document === 'undefined') return null

  const pronunciationBracketed = token.pronunciation?.trim()
    ? token.pronunciation.startsWith('[')
      ? token.pronunciation
      : `[${token.pronunciation}]`
    : `[${token.surface}]`

  const romanization = romEnabled
    ? romanizeHangul(token.pronunciation ?? token.surface)
    : ''

  const handleAddToDictionary = () => {
    if (alreadyKnown) return
    const canCopyPron =
      !!token.pronunciation && normalizeKorean(token.surface) === normalizeKorean(token.lemma)
    const entry = createWordItemFromStory({
      korean: token.lemma,
      german: token.de,
      pos: token.pos,
      pronunciation: canCopyPron ? token.pronunciation : undefined,
      example,
      tag,
    })
    addWords([entry])
  }

  return createPortal(
    <div
      ref={boxRef}
      role="dialog"
      aria-label={`Wortinfo für ${token.surface}`}
      style={
        pos
          ? { left: `${pos.left}px`, top: `${pos.top}px` }
          : { left: '12px', top: '12px', opacity: 0 }
      }
      className="glass alert-in fixed z-[70] w-[min(22rem,calc(100vw-1.5rem))] rounded-2xl p-4 text-left"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-ko text-xl font-bold text-label" lang="ko">
              {token.surface}
            </span>
            <span className="font-ko text-xs text-label-2" lang="ko">
              {pronunciationBracketed}
            </span>
          </div>
          {romanization && (
            <p className="mt-0.5 text-xs italic text-label-2">{romanization}</p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <IconButton
            label="Wort vorlesen"
            variant="secondary"
            className="h-10 w-10 min-h-10 min-w-10"
            onClick={() => speak(token.surface)}
          >
            <Volume2 size={17} />
          </IconButton>
          <IconButton
            label="Schließen"
            variant="plain"
            className="h-10 w-10 min-h-10 min-w-10"
            onClick={onClose}
          >
            <X size={17} />
          </IconButton>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <Badge tone="neutral">{token.pos}</Badge>
        <span className="text-xs text-label-2">
          Grundform:{' '}
          <strong className="font-ko font-semibold text-label" lang="ko">
            {token.lemma}
          </strong>
        </span>
      </div>

      <p className="mt-2 text-base font-semibold text-label">{token.de}</p>

      {token.parts.length > 0 && (
        <div className="mt-3 rounded-xl border border-separator bg-surface/80 p-2.5">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-label-3">
            Zerlegung
          </p>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {token.parts.map((part, idx) => (
              <span key={`${part.text}-${idx}`} className="inline-flex items-center gap-1">
                {idx > 0 && <span className="text-label-3">+</span>}
                <span className="inline-flex items-baseline gap-1 rounded-lg bg-surface-2 px-2 py-0.5">
                  <span className="font-ko font-semibold text-label" lang="ko">
                    {part.text}
                  </span>
                  <span className="text-label-2">[{part.gloss}]</span>
                </span>
              </span>
            ))}
          </div>
        </div>
      )}

      {matchingRules.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {matchingRules.map((rule) => (
            <button
              key={rule.id}
              type="button"
              onClick={() => onSelectGrammar?.(rule)}
              className="inline-flex min-h-8 items-center rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent transition hover:brightness-95"
            >
              {rule.title}
            </button>
          ))}
        </div>
      )}

      <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-separator pt-3">
        {alreadyKnown ? (
          <Badge tone="success" className="py-1">
            <Check size={13} /> Bereits im Wörterbuch
          </Badge>
        ) : (
          <Button
            variant="primary"
            size="sm"
            fullWidth
            onClick={handleAddToDictionary}
          >
            <Plus size={15} /> Ins Wörterbuch
          </Button>
        )}
      </div>
    </div>,
    document.body,
  )
}
