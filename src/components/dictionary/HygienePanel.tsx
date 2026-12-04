import { useMemo, useState } from 'react'
import { Check, CheckCheck, Copy, Languages, Loader2, Pencil, Sparkles, X } from 'lucide-react'
import { AiAuthError, AiUnavailableError, aiRouter } from '../../lib/aiRouter'
import { applyHygieneFix, checkDictHygiene, type HygieneIssueKind, type HygieneSuggestion } from '../../lib/dictHygiene'
import { folderPath } from '../../lib/folders'
import { fillTranslations, translateGoogle } from '../../lib/importer'
import { suggestHygieneAi, translateBatchAi } from '../../lib/scanAi'
import { findDictDuplicates, type DupEntry, type DupGroup } from '../../lib/scanDuplicates'
import { useApp } from '../../store'
import type { WordItem } from '../../types'
import { DuplicateGroups } from '../DuplicateGroups'
import { useToast } from '../Toasts'
import { Badge, Button, EmptyState, SegmentedControl, Sheet, useConfirm } from '../ui'

const ISSUE_LABELS: Record<HygieneIssueKind, { label: string; tone: 'warning' | 'danger' | 'accent' }> = {
  typo: { label: 'Tippfehler', tone: 'danger' },
  particle_remnant: { label: 'Partikelrest', tone: 'warning' },
  missing_da_base: { label: 'Grundform (-다)', tone: 'warning' },
  whitespace_punctuation: { label: 'Formatierung', tone: 'accent' },
  mixed_script: { label: 'Schriftmix', tone: 'danger' },
}

const KEPT_STORAGE_KEY = 'hangul-studio:dup-kept'

export function loadKeptDuplicates(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEPT_STORAGE_KEY) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}

function suggestionKey(s: HygieneSuggestion): string {
  return `${s.wordId}|${s.issue}|${s.fix?.korean ?? ''}|${s.fix?.german ?? ''}`
}

export interface HygienePanelProps {
  open: boolean
  onClose: () => void
  onEditWord: (word: WordItem) => void
  keptDuplicates: Set<string>
  onKeepDuplicates: (keys: string[]) => void
}

/**
 * Hygiene-Panel für das Wörterbuch:
 * 1) Tippfehler- & Qualitätsprüfung (`dictHygiene.ts` + optionale KI-Prüfung über `lightText`), 1-Klick-Fix und „Alle beheben“.
 * 2) Dubletten-Gruppen (`DuplicateGroups`).
 */
export function HygienePanel({
  open,
  onClose,
  onEditWord,
  keptDuplicates,
  onKeepDuplicates,
}: HygienePanelProps) {
  const { words, folders, settings, updateWord, deleteWord } = useApp()
  const confirm = useConfirm()
  const toast = useToast()

  const [tab, setTab] = useState<'quality' | 'duplicates'>('quality')
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set())
  const [aiSuggestions, setAiSuggestions] = useState<HygieneSuggestion[]>([])
  const [aiBusy, setAiBusy] = useState(false)
  const [aiError, setAiError] = useState('')
  const [missingBusy, setMissingBusy] = useState(false)

  const hasAi = !!settings.geminiApiKey.trim() || aiRouter.hasKey()
  const byId = useMemo(() => new Map(words.map((w) => [w.id, w])), [words])
  const folderIds = useMemo(() => new Set(folders.map((f) => f.id)), [folders])

  const ruleSuggestions = useMemo(() => checkDictHygiene(words), [words])
  const missingGerman = useMemo(() => words.filter((w) => w.korean.trim() && !w.german.trim()), [words])

  const suggestions = useMemo(() => {
    const merged: HygieneSuggestion[] = []
    const seen = new Set<string>()
    for (const s of [...ruleSuggestions, ...aiSuggestions]) {
      if (!byId.has(s.wordId)) continue
      const key = suggestionKey(s)
      if (dismissed.has(key) || seen.has(key)) continue
      seen.add(key)
      merged.push(s)
    }
    return merged
  }, [ruleSuggestions, aiSuggestions, byId, dismissed])

  const fixableSuggestions = useMemo(() => suggestions.filter((s) => !!s.fix), [suggestions])

  const dupGroups = useMemo(
    () =>
      findDictDuplicates(
        words.map((w) => ({ id: w.id, source: 'dict' as const, korean: w.korean, german: w.german })),
      ).filter((g) => !keptDuplicates.has(g.key)),
    [words, keptDuplicates],
  )

  const applySingleFix = (s: HygieneSuggestion) => {
    const word = byId.get(s.wordId)
    if (!word || !s.fix) return
    const fixed = applyHygieneFix(word, s)
    updateWord(word.id, {
      korean: fixed.korean,
      german: fixed.german,
      wordType: fixed.wordType,
    })
    setAiSuggestions((prev) => prev.filter((x) => suggestionKey(x) !== suggestionKey(s)))
    toast.show({
      kind: 'success',
      key: 'hygiene-fix',
      title: 'Korrektur übernommen',
      text: `${word.korean} → ${fixed.korean}`,
      duration: 2500,
    })
  }

  const applyAllFixes = () => {
    if (!fixableSuggestions.length) return
    const grouped = new Map<string, HygieneSuggestion[]>()
    for (const s of fixableSuggestions) {
      const list = grouped.get(s.wordId) ?? []
      list.push(s)
      grouped.set(s.wordId, list)
    }

    let fixedWords = 0
    for (const [wordId, list] of grouped) {
      let current = byId.get(wordId)
      if (!current) continue
      for (const s of list) {
        current = applyHygieneFix(current, s)
      }
      updateWord(wordId, {
        korean: current.korean,
        german: current.german,
        wordType: current.wordType,
      })
      fixedWords++
    }

    setAiSuggestions((prev) => prev.filter((s) => !s.fix))
    toast.show({
      kind: 'success',
      key: 'hygiene-fix-all',
      title: `${fixedWords} ${fixedWords === 1 ? 'Wort' : 'Wörter'} bereinigt`,
      text: `${fixableSuggestions.length} Vorschläge übernommen.`,
    })
  }

  const runAiCheck = async () => {
    if (!words.length) return
    setAiBusy(true)
    setAiError('')
    try {
      const found = await suggestHygieneAi(words)
      setAiSuggestions(found)
      toast.show({
        kind: found.length ? 'info' : 'success',
        key: 'hygiene-ai',
        title: found.length ? `${found.length} KI-Hinweise gefunden` : 'KI-Prüfung ohne weitere Auffälligkeiten',
        duration: 3000,
      })
    } catch (err) {
      if (err instanceof AiUnavailableError) {
        setAiError('Gerade ist kein KI-Modell erreichbar. Das Offline-Regelwerk bleibt aktiv.')
      } else if (err instanceof AiAuthError) {
        setAiError('Kein gültiger Gemini-API-Key hinterlegt.')
      } else {
        setAiError(err instanceof Error ? err.message : 'KI-Prüfung fehlgeschlagen')
      }
    } finally {
      setAiBusy(false)
    }
  }

  const fillMissing = async () => {
    if (!missingGerman.length) return
    setMissingBusy(true)
    try {
      const res = await fillTranslations(
        missingGerman.map((w) => ({ id: w.id, korean: w.korean, german: '' })),
        {
          gemini: hasAi ? translateBatchAi : undefined,
          google: (t, from) => translateGoogle(t, from),
        },
      )
      let count = 0
      for (const it of res.items) {
        if (it.german) {
          updateWord(it.id, { german: it.german, needsReview: true })
          count++
        }
      }
      toast.show({
        kind: count ? 'success' : 'info',
        key: 'missing-fill',
        title: count ? `${count} Übersetzungen ergänzt` : 'Keine Übersetzungen gefunden',
        text: count ? 'Markiert als „bitte prüfen“.' : undefined,
      })
    } catch {
      toast.show({
        kind: 'error',
        key: 'missing-fill',
        title: 'Ergänzen gerade nicht möglich',
      })
    } finally {
      setMissingBusy(false)
    }
  }

  const folderLabel = (word: WordItem | undefined) => {
    if (!word) return 'Ohne Ordner'
    if (!word.folderId || !folderIds.has(word.folderId)) return 'Ohne Ordner'
    return folderPath(folders, word.folderId).map((f) => f.name).join(' › ') || 'Ohne Ordner'
  }

  const keepOnlyDict = async (g: DupGroup, e: DupEntry) => {
    const others = g.entries.filter((x) => x.id !== e.id)
    const ok = await confirm({
      title: others.length === 1 ? `„${others[0].korean}“ löschen?` : `${others.length} Wörter löschen?`,
      message: `Behalten wird ${e.korean} (${e.german}). Gelöscht ${others.length === 1 ? 'wird' : 'werden'}: ${others.map((x) => `${x.korean} (${x.german})`).join(', ')} – samt Lernstand.`,
      confirmLabel: 'Löschen',
      destructive: true,
    })
    if (ok) others.forEach((x) => deleteWord(x.id))
  }

  const applyDict = (g: DupGroup, changes: Map<string, string>) => {
    changes.forEach((german, id) => updateWord(id, { german }))
    onKeepDuplicates([g.key])
  }

  return (
    <Sheet open={open} onClose={onClose} title="Wörterbuch-Hygiene" wide>
      <div className="space-y-4">
        <SegmentedControl
          fullWidth
          label="Hygiene-Bereich"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'quality', label: `Tippfehler & Qualität (${suggestions.length})` },
            { value: 'duplicates', label: `Dubletten (${dupGroups.length})` },
          ]}
        />

        {tab === 'quality' && (
          <div className="space-y-3">
            {missingGerman.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-warning/40 bg-warning/10 p-3.5">
                <p className="text-sm text-label">
                  <strong>{missingGerman.length}</strong>{' '}
                  {missingGerman.length === 1 ? 'Wort hat' : 'Wörter haben'} noch keine deutsche Übersetzung.
                </p>
                <Button variant="secondary" size="sm" loading={missingBusy} onClick={() => void fillMissing()}>
                  <Languages size={15} /> Automatisch ergänzen
                </Button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-label-2">
                Erkennt Tippfehler (z. B. <span className="font-ko">도사관 → 도서관</span>), mitgespeicherte Partikeln und fehlende <span className="font-ko">-다</span>-Grundformen.
              </p>
              <div className="flex flex-wrap gap-2">
                {hasAi && (
                  <Button variant="secondary" size="sm" disabled={aiBusy || !words.length} onClick={() => void runAiCheck()}>
                    {aiBusy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                    Mit KI tiefer prüfen
                  </Button>
                )}
                {fixableSuggestions.length > 0 && (
                  <Button variant="primary" size="sm" onClick={applyAllFixes}>
                    <CheckCheck size={15} /> Alle beheben ({fixableSuggestions.length})
                  </Button>
                )}
              </div>
            </div>

            {aiError && <p className="text-xs text-danger">{aiError}</p>}

            {suggestions.length === 0 ? (
              <EmptyState
                icon={<Check size={24} />}
                title="Alles sauber"
                description="Keine Tippfehler, Partikelreste oder fehlenden Grundformen gefunden."
              />
            ) : (
              <div className="space-y-2.5">
                {suggestions.map((s) => {
                  const w = byId.get(s.wordId)
                  if (!w) return null
                  const meta = ISSUE_LABELS[s.issue]
                  const key = suggestionKey(s)
                  return (
                    <div
                      key={key}
                      className="flex flex-col gap-3 rounded-2xl border border-separator bg-surface-2/40 p-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                          <span lang="ko" className="font-ko text-base font-bold text-label">
                            {w.korean}
                          </span>
                          {s.fix?.korean && s.fix.korean !== w.korean && (
                            <span lang="ko" className="font-ko text-base font-bold text-success">
                              → {s.fix.korean}
                            </span>
                          )}
                          <span className="text-sm text-label-2">{w.german}</span>
                          {s.fix?.german && s.fix.german !== w.german && (
                            <span className="text-sm font-medium text-success">→ {s.fix.german}</span>
                          )}
                        </div>
                        <p className="text-xs text-label-2">{s.message}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {s.fix && (
                          <Button variant="primary" size="sm" onClick={() => applySingleFix(s)}>
                            <Check size={15} /> Beheben
                          </Button>
                        )}
                        <Button variant="secondary" size="sm" onClick={() => onEditWord(w)}>
                          <Pencil size={14} /> Bearbeiten
                        </Button>
                        <Button
                          variant="plain"
                          size="sm"
                          onClick={() => setDismissed((prev) => new Set(prev).add(key))}
                        >
                          <X size={14} /> Ignorieren
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'duplicates' && (
          <div className="space-y-3">
            {dupGroups.length === 0 ? (
              <EmptyState
                icon={<Copy size={24} />}
                title="Keine Dubletten gefunden"
                description="Alle Wörter und Bedeutungen in deinem Wörterbuch sind eindeutig."
              />
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-label-2">
                    Behalte eins, behalte beide oder lass dir von Gemini Bedeutungsnuancen vorschlagen.
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onKeepDuplicates(dupGroups.map((g) => g.key))}
                  >
                    Alle so lassen
                  </Button>
                </div>
                <DuplicateGroups
                  groups={dupGroups}
                  hasAi={hasAi}
                  onKeepOnly={(g, e) => void keepOnlyDict(g, e)}
                  onKeepBoth={(g) => onKeepDuplicates([g.key])}
                  onApply={applyDict}
                  sourceLabel={(e) => folderLabel(byId.get(e.id))}
                />
              </>
            )}
          </div>
        )}
      </div>
    </Sheet>
  )
}
