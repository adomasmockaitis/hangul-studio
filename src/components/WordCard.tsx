import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Check,
  Folder as FolderIcon,
  Loader2,
  Pencil,
  RefreshCw,
  Snail,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react'
import { AiAuthError, AiUnavailableError, aiRouter } from '../lib/aiRouter'
import { applyHygieneFix, checkWordHygiene } from '../lib/dictHygiene'
import { effectiveFolder, folderPath, sortFolders } from '../lib/folders'
import { parseTags } from '../lib/importer'
import { completeWordAi } from '../lib/scanAi'
import { canRegeneratePart, regenerateWordPart, speak, speakSentence, speakSlow, speakWord } from '../lib/speech'
import { useApp } from '../store'
import {
  CONJUGATION_KEYS,
  CONJUGATION_LABELS,
  MAX_EXAMPLES,
  WORD_TYPE_LABELS,
  type Conjugations,
  type Example,
  type Folder,
  type WordItem,
  type WordType,
} from '../types'
import { useToast } from './Toasts'
import { Badge, Button, IconButton, useConfirm } from './ui'

interface Draft {
  korean: string
  german: string
  pronunciation: string
  wordType: WordType
  tags: string
  conj: Conjugations
  folderId: string
  note: string
  examples: Example[]
}

function emptyDraft(folderId: string | null): Draft {
  return {
    korean: '',
    german: '',
    pronunciation: '',
    wordType: 'noun',
    tags: '',
    conj: {},
    folderId: folderId ?? '',
    note: '',
    examples: [],
  }
}

function toDraft(w: WordItem, folderIds: Set<string>): Draft {
  return {
    korean: w.korean,
    german: w.german,
    pronunciation: w.pronunciation ?? '',
    wordType: w.wordType,
    tags: w.tags.join(' '),
    conj: w.conjugations ?? {},
    folderId: effectiveFolder(w, folderIds) ?? '',
    note: w.note ?? '',
    examples: w.examples ?? [],
  }
}

function flatFolders(folders: Folder[]): { f: Folder; depth: number }[] {
  const out: { f: Folder; depth: number }[] = []
  const walk = (parent: string | null, depth: number) => {
    for (const f of sortFolders(folders.filter((x) => x.parentId === parent))) {
      out.push({ f, depth })
      walk(f.id, depth + 1)
    }
  }
  walk(null, 0)
  return out
}

export interface WordCardProps {
  /** null = neues Wort anlegen */
  word: WordItem | null
  defaultFolderId?: string | null
  initialEditing?: boolean
  onClose: () => void
  onSaved?: (message: string) => void
  onDeleted?: (korean: string) => void
}

/** Detail- und Bearbeitungskarte für ein einzelnes Wörterbuch-Wort (oder zum Neuanlegen). */
export function WordCard({
  word,
  defaultFolderId = null,
  initialEditing = false,
  onClose,
  onSaved,
  onDeleted,
}: WordCardProps) {
  const { settings, folders, addWord, updateWord, deleteWord } = useApp()
  const confirm = useConfirm()
  const toast = useToast()

  const folderIds = useMemo(() => new Set(folders.map((f) => f.id)), [folders])
  const [editing, setEditing] = useState(!word || initialEditing)
  const [draft, setDraftState] = useState<Draft>(() =>
    word ? toDraft(word, folderIds) : emptyDraft(defaultFolderId),
  )
  const [aiBusy, setAiBusy] = useState(false)
  const [aiMsg, setAiMsg] = useState('')
  const [regenBusy, setRegenBusy] = useState(false)

  useEffect(() => {
    setEditing(!word || initialEditing)
    setDraftState(word ? toDraft(word, folderIds) : emptyDraft(defaultFolderId))
    setAiMsg('')
  }, [word?.id, initialEditing, defaultFolderId, folderIds, word])

  const setDraft = (patch: Partial<Draft>) => setDraftState((d) => ({ ...d, ...patch }))
  const isConj = draft.wordType === 'verb' || draft.wordType === 'adjective'
  const hasAi = !!settings.geminiApiKey.trim() || aiRouter.hasKey()

  const hygieneSuggestions = useMemo(() => (word ? checkWordHygiene(word) : []), [word])
  const activeFolderLabel = useMemo(() => {
    if (!word) return ''
    const fid = effectiveFolder(word, folderIds)
    return fid ? folderPath(folders, fid).map((f) => f.name).join(' › ') : 'Ohne Ordner'
  }, [word, folders, folderIds])

  const save = () => {
    if (!draft.korean.trim()) return
    const conj = Object.fromEntries(Object.entries(draft.conj).filter(([, v]) => v && v.trim()))
    const base = {
      korean: draft.korean.trim(),
      german: draft.german.trim(),
      pronunciation: draft.pronunciation.trim() || undefined,
      wordType: draft.wordType,
      tags: parseTags(draft.tags),
      conjugations: isConj && Object.keys(conj).length ? (conj as Conjugations) : undefined,
      folderId: draft.folderId || undefined,
      note: draft.note.trim() || undefined,
      needsReview: undefined,
      examples: (() => {
        const ex = draft.examples.map((e) => ({ ...e, ko: e.ko.trim(), de: e.de.trim() })).filter((e) => e.ko)
        return ex.length ? ex : undefined
      })(),
    }
    if (word) {
      updateWord(word.id, base)
      onSaved?.(`„${base.korean}“ gespeichert`)
      setEditing(false)
    } else {
      addWord(base)
      onSaved?.(`„${base.korean}“ hinzugefügt`)
      onClose()
    }
  }

  const fillWithAi = async () => {
    if (!draft.korean.trim()) return
    setAiBusy(true)
    setAiMsg('')
    try {
      const r = await completeWordAi(draft.korean.trim(), setAiMsg)
      setDraft({
        german: draft.german || r.german || '',
        pronunciation: draft.pronunciation || r.pronunciation || '',
        wordType: r.wordType && ['verb', 'adjective', 'noun', 'other'].includes(r.wordType) ? r.wordType : draft.wordType,
        conj: r.conjugations ? { ...r.conjugations, ...draft.conj } : draft.conj,
      })
      setAiMsg('')
    } catch (e) {
      if (e instanceof AiUnavailableError) {
        setAiMsg('Gerade ist kein KI-Modell erreichbar – bitte Felder manuell ausfüllen.')
      } else if (e instanceof AiAuthError) {
        setAiMsg('Kein gültiger Gemini-API-Key hinterlegt.')
      } else {
        setAiMsg(`KI-Ergänzung fehlgeschlagen: ${e instanceof Error ? e.message : 'Fehler'}`)
      }
    } finally {
      setAiBusy(false)
    }
  }

  const handleDelete = async () => {
    if (!word) return
    const ok = await confirm({
      title: `„${word.korean}“ löschen?`,
      message: 'Das Wort und sein Lernstand werden aus deinem Wörterbuch entfernt.',
      confirmLabel: 'Löschen',
      destructive: true,
    })
    if (!ok) return
    deleteWord(word.id)
    onDeleted?.(word.korean)
    onClose()
  }

  // ---------- Detailansicht ----------
  if (word && !editing) {
    const totalReviews = word.stats.correctCount + word.stats.wrongCount
    const errorRate = totalReviews > 0 ? Math.round((word.stats.wrongCount / totalReviews) * 100) : null
    const conjList = CONJUGATION_KEYS.filter((k) => word.conjugations?.[k])

    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-separator bg-surface-2/40 p-4 text-center">
          <div className="mb-2 flex flex-wrap items-center justify-center gap-1.5">
            <Badge tone="accent">{WORD_TYPE_LABELS[word.wordType]}</Badge>
            <Badge tone="neutral">
              <FolderIcon size={12} /> {activeFolderLabel}
            </Badge>
            {word.needsReview && <Badge tone="warning">Bitte prüfen</Badge>}
            {!word.german.trim() && <Badge tone="danger">Übersetzung fehlt</Badge>}
          </div>

          <h3 lang="ko" className="font-ko text-4xl font-bold tracking-tight text-label">
            {word.korean}
          </h3>
          {word.pronunciation && (
            <p lang="ko" className="font-ko mt-1 text-base font-medium text-accent">
              {word.pronunciation}
            </p>
          )}
          <p className="mt-2 text-xl font-semibold text-label-2">{word.german || 'Keine Übersetzung hinterlegt'}</p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Button variant="secondary" onClick={() => speakWord(word, settings.speechMode)}>
              <Volume2 size={16} /> Anhören
            </Button>
            <Button variant="secondary" onClick={() => speakSlow(word.korean)}>
              <Snail size={16} /> Langsam
            </Button>
            {canRegeneratePart(word, 'ko') && (
              <IconButton
                label="Aussprache neu erzeugen"
                variant="secondary"
                disabled={regenBusy}
                onClick={async () => {
                  setRegenBusy(true)
                  const ok = await regenerateWordPart(word, 'ko')
                  setRegenBusy(false)
                  if (!ok) {
                    toast.show({ kind: 'warning', title: 'Audio konnte nicht neu erzeugt werden' })
                  }
                }}
              >
                <RefreshCw size={16} className={regenBusy ? 'animate-spin' : ''} />
              </IconButton>
            )}
          </div>
        </div>

        {hygieneSuggestions.length > 0 && (
          <div className="space-y-2 rounded-2xl border border-warning/40 bg-warning/10 p-3.5">
            <p className="flex items-center gap-2 text-xs font-semibold text-warning">
              <AlertTriangle size={15} /> Qualitäts-Hinweis
            </p>
            {hygieneSuggestions.map((s, idx) => (
              <div key={`${s.issue}-${idx}`} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <p className="min-w-0 flex-1 text-label">{s.message}</p>
                {s.fix && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      const fixed = applyHygieneFix(word, s)
                      updateWord(word.id, {
                        korean: fixed.korean,
                        german: fixed.german,
                        wordType: fixed.wordType,
                      })
                      toast.show({ kind: 'success', title: 'Korrektur übernommen' })
                    }}
                  >
                    <Check size={14} /> Beheben
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}

        {conjList.length > 0 && (
          <div className="space-y-2 rounded-2xl border border-separator bg-surface p-3.5">
            <p className="text-xs font-semibold text-label-2">Beugungen</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {conjList.map((k) => {
                const val = word.conjugations![k]!
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => speak(val)}
                    className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-separator bg-surface-2/50 px-3 py-2 text-left transition hover:bg-fill-4"
                  >
                    <span className="min-w-0">
                      <span className="block text-[11px] text-label-2">{CONJUGATION_LABELS[k].label}</span>
                      <span lang="ko" className="font-ko text-base font-semibold text-label">
                        {val}
                      </span>
                    </span>
                    <Volume2 size={16} className="shrink-0 text-accent" />
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {word.examples && word.examples.length > 0 && (
          <div className="space-y-2 rounded-2xl border border-separator bg-surface p-3.5">
            <p className="text-xs font-semibold text-label-2">Beispielsätze</p>
            <div className="space-y-2">
              {word.examples.map((ex, i) => (
                <div
                  key={i}
                  className="flex items-start justify-between gap-2 rounded-xl bg-surface-2/50 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p lang="ko" className="font-ko text-sm font-semibold text-label">
                      {ex.ko}
                    </p>
                    {ex.de && <p className="mt-0.5 text-xs text-label-2">{ex.de}</p>}
                  </div>
                  <IconButton label="Beispielsatz vorlesen" variant="plain" onClick={() => speakSentence(ex.ko)}>
                    <Volume2 size={16} />
                  </IconButton>
                </div>
              ))}
            </div>
          </div>
        )}

        {(word.tags.length > 0 || word.note || totalReviews > 0) && (
          <div className="space-y-2 rounded-2xl border border-separator bg-surface p-3.5 text-sm">
            {word.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {word.tags.map((t) => (
                  <Badge key={t} tone="neutral">
                    {t}
                  </Badge>
                ))}
              </div>
            )}
            {word.note && <p className="text-sm text-label-2">{word.note}</p>}
            {totalReviews > 0 && (
              <p className="tabular-nums text-xs text-label-3">
                Lernstand: {word.stats.correctCount} richtig · {word.stats.wrongCount} falsch · Serie {word.stats.streak}
                {errorRate !== null ? ` · ${errorRate} % Fehler` : ''}
              </p>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <Button variant="secondary" className="text-danger" onClick={() => void handleDelete()}>
            <Trash2 size={16} /> Löschen
          </Button>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>
              Schließen
            </Button>
            <Button variant="primary" onClick={() => setEditing(true)}>
              <Pencil size={16} /> Bearbeiten
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // ---------- Bearbeiten / Neu ----------
  return (
    <form
      className="space-y-3.5"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <div>
        <label className="mb-1 block text-xs font-medium text-label-2" htmlFor="wc-korean">
          Koreanisch (Verben/Adjektive in Grundform auf -다)
        </label>
        <div className="flex gap-2">
          <input
            id="wc-korean"
            className="input font-ko"
            lang="ko"
            value={draft.korean}
            onChange={(e) => setDraft({ korean: e.target.value })}
            autoFocus
          />
          {hasAi && (
            <Button
              variant="secondary"
              className="shrink-0"
              onClick={() => void fillWithAi()}
              disabled={aiBusy || !draft.korean.trim()}
              title="Mit KI ergänzen"
            >
              {aiBusy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} KI
            </Button>
          )}
        </div>
        {aiMsg && <p className="mt-1 text-xs text-label-2">{aiMsg}</p>}
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-label-2" htmlFor="wc-german">
          Deutsch
        </label>
        <input
          id="wc-german"
          className="input"
          value={draft.german}
          onChange={(e) => setDraft({ german: e.target.value })}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-label-2" htmlFor="wc-pron">
            Aussprache (nur Hangul)
          </label>
          <input
            id="wc-pron"
            className="input font-ko"
            lang="ko"
            placeholder="[학꾜]"
            value={draft.pronunciation}
            onChange={(e) => setDraft({ pronunciation: e.target.value })}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-label-2" htmlFor="wc-type">
            Wortart
          </label>
          <select
            id="wc-type"
            className="input"
            value={draft.wordType}
            onChange={(e) => setDraft({ wordType: e.target.value as WordType })}
          >
            {Object.entries(WORD_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-label-2" htmlFor="wc-folder">
          Ordner
        </label>
        <select
          id="wc-folder"
          className="input"
          value={draft.folderId}
          onChange={(e) => setDraft({ folderId: e.target.value })}
        >
          <option value="">Ohne Ordner</option>
          {flatFolders(folders).map(({ f, depth }) => (
            <option key={f.id} value={f.id}>
              {'\u00a0\u00a0'.repeat(depth * 2)}
              {f.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-label-2" htmlFor="wc-tags">
          Tags (mit Leerzeichen getrennt)
        </label>
        <input
          id="wc-tags"
          className="input"
          placeholder="#Verb #Alltag"
          value={draft.tags}
          onChange={(e) => setDraft({ tags: e.target.value })}
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-label-2" htmlFor="wc-note">
          Notiz
        </label>
        <textarea
          id="wc-note"
          className="input min-h-16"
          placeholder="Eselsbrücke, Hinweis …"
          value={draft.note}
          onChange={(e) => setDraft({ note: e.target.value })}
        />
      </div>

      <div className="space-y-2">
        <p className="text-xs font-medium text-label-2">Beispielsätze</p>
        {Array.from({ length: MAX_EXAMPLES }, (_, i) => {
          const ex = draft.examples[i] ?? { ko: '', de: '', source: 'user' as const }
          const setEx = (patch: Partial<Example>) => {
            const list = [...draft.examples]
            while (list.length <= i) list.push({ ko: '', de: '', source: 'user' })
            list[i] = { ...list[i], ...patch, source: 'user' }
            setDraft({ examples: list })
          }
          return (
            <div key={i} className="grid gap-2 rounded-2xl bg-surface-2/60 p-2.5 sm:grid-cols-2">
              <input
                className="input font-ko"
                lang="ko"
                placeholder={`Satz ${i + 1} auf Koreanisch`}
                value={ex.ko}
                onChange={(e) => setEx({ ko: e.target.value })}
                aria-label={`Beispielsatz ${i + 1} Koreanisch`}
              />
              <input
                className="input"
                placeholder="Übersetzung"
                value={ex.de}
                onChange={(e) => setEx({ de: e.target.value })}
                aria-label={`Beispielsatz ${i + 1} Deutsch`}
              />
            </div>
          )
        })}
      </div>

      {isConj && (
        <div className="space-y-2 rounded-2xl bg-surface-2/60 p-3">
          <p className="text-xs font-semibold text-label-2">Beugungen</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {CONJUGATION_KEYS.map((k) => (
              <div key={k}>
                <p className="mb-1 text-xs text-label-2">
                  {CONJUGATION_LABELS[k].label} ({CONJUGATION_LABELS[k].hint})
                </p>
                <input
                  className="input font-ko"
                  lang="ko"
                  value={draft.conj[k] ?? ''}
                  onChange={(e) => setDraft({ conj: { ...draft.conj, [k]: e.target.value } })}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap justify-end gap-2 pt-2">
        {word && (
          <Button variant="secondary" className="mr-auto text-danger" onClick={() => void handleDelete()}>
            <Trash2 size={16} /> Löschen
          </Button>
        )}
        <Button
          variant="secondary"
          onClick={() => {
            if (word) {
              setDraftState(toDraft(word, folderIds))
              setEditing(false)
            } else {
              onClose()
            }
          }}
        >
          Abbrechen
        </Button>
        <Button type="submit" variant="primary" disabled={!draft.korean.trim()}>
          Speichern
        </Button>
      </div>
    </form>
  )
}
