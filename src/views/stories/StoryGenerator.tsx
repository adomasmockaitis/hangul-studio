import { seenOnly } from '../../lib/seen'
import { useMemo, useState } from 'react'
import { AlertTriangle, ArrowLeft, FolderOpen, KeyRound, Sparkles } from 'lucide-react'
import { Badge, Button, Card, PageHeader, SegmentedControl } from '../../components/ui'
import { aiRouter } from '../../lib/aiRouter'
import {
  activeOnly,
  countWords,
  descendantIds,
  effectiveFolder,
  pausedFolderIds,
  sortFolders,
} from '../../lib/folders'
import { navigate } from '../../lib/route'
import {
  resolveCurrentModuleId,
  suggestStoryLevel,
  useStoryGeneration,
} from '../../lib/stories/nextStory'
import { MAX_AI_STORIES, type Folder, type WordItem } from '../../types'
import { useApp } from '../../store'

interface StoryGeneratorProps {
  onBack: () => void
  onCreated: (storyId: string) => void
}

const TOPIC_SUGGESTIONS = [
  'Im Café bestellen',
  'Wochenende mit Freunden',
  'Alltag an der Uni',
  'Einkaufen auf dem Markt',
  'Lieblingsessen & Kochen',
] as const

function initialFolderSelection(words: WordItem[], folders: Folder[]): {
  useAllWords: boolean
  selectedFolders: string[]
  includeUnfoldered: boolean
} {
  if (folders.length === 0) {
    return { useAllWords: true, selectedFolders: [], includeUnfoldered: false }
  }
  const paused = pausedFolderIds(folders)
  const activeFolderIds = folders.filter((f) => !paused.has(f.id)).map((f) => f.id)
  const folderIdSet = new Set(folders.map((f) => f.id))
  const hasUnfoldered = words.some((w) => effectiveFolder(w, folderIdSet) === null)

  if (activeFolderIds.length === 0 && !hasUnfoldered) {
    return { useAllWords: true, selectedFolders: [], includeUnfoldered: false }
  }
  return {
    useAllWords: false,
    selectedFolders: activeFolderIds,
    includeUnfoldered: hasUnfoldered,
  }
}

export function StoryGenerator({ onBack, onCreated }: StoryGeneratorProps) {
  const { words, folders, curriculum, stories, updateStories, settings } = useApp()

  const [initialSelection] = useState(() => initialFolderSelection(words, folders))
  const [useAllWords, setUseAllWords] = useState(initialSelection.useAllWords)
  const [selectedFolders, setSelectedFolders] = useState<string[]>(initialSelection.selectedFolders)
  const [includeUnfoldered, setIncludeUnfoldered] = useState(initialSelection.includeUnfoldered)
  const [level, setLevel] = useState<1 | 2 | 3>(() =>
    suggestStoryLevel(resolveCurrentModuleId(curriculum), seenOnly(activeOnly(words, folders)).length),
  )
  const [topic, setTopic] = useState('')

  const { phase, busy, error, generate, cancel } = useStoryGeneration({
    updateStories,
    onCreated,
  })

  const sortedFolders = useMemo(() => sortFolders(folders), [folders])
  const pausedIds = useMemo(() => pausedFolderIds(folders), [folders])
  const folderCounts = useMemo(() => countWords(folders, words), [folders, words])
  const folderIdSet = useMemo(() => new Set(folders.map((f) => f.id)), [folders])
  const unfolderedCount = useMemo(
    () => words.filter((w) => effectiveFolder(w, folderIdSet) === null).length,
    [words, folderIdSet],
  )

  const selectedWords = useMemo(() => {
    if (useAllWords || (selectedFolders.length === 0 && !includeUnfoldered)) {
      return seenOnly(words)
    }
    const allowedFolders = new Set<string>()
    for (const fid of selectedFolders) {
      allowedFolders.add(fid)
      for (const desc of descendantIds(folders, fid)) {
        if (!pausedIds.has(desc)) {
          allowedFolders.add(desc)
        }
      }
    }
    return seenOnly(words).filter((w) => {
      const eff = effectiveFolder(w, folderIdSet)
      if (eff === null) return includeUnfoldered
      return allowedFolders.has(eff)
    })
  }, [useAllWords, selectedFolders, includeUnfoldered, words, folders, folderIdSet, pausedIds])

  const hasApiKey = Boolean(settings.geminiApiKey.trim()) || aiRouter.hasKey()
  const atLimit = stories.aiStories.length >= MAX_AI_STORIES

  const toggleFolder = (fid: string) => {
    setUseAllWords(false)
    setSelectedFolders((prev) =>
      prev.includes(fid) ? prev.filter((id) => id !== fid) : [...prev, fid],
    )
  }

  const handleGenerate = () => {
    if (busy || !hasApiKey) return
    void generate({
      words: selectedWords,
      level,
      topic: topic.trim() || undefined,
    })
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <Button variant="plain" size="sm" onClick={onBack} className="-ml-2">
          <ArrowLeft size={16} /> Zurück zu Geschichten
        </Button>
        <Badge tone={atLimit ? 'warning' : 'neutral'}>
          {stories.aiStories.length} / {MAX_AI_STORIES} gespeichert
        </Badge>
      </div>

      <PageHeader
        title="Neue Geschichte aus meinen Wörtern"
        subtitle="Gemini erstellt eine persönliche i+1-Geschichte (ca. 90 % bekannte Wörter + 3–5 neue Wörter) im klickbaren Reader-Format."
      />

      {!hasApiKey && (
        <Card className="border-warning/40 bg-warning/10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <KeyRound size={20} className="mt-0.5 shrink-0 text-warning" />
              <div>
                <p className="text-sm font-semibold text-label">Gemini-API-Key erforderlich</p>
                <p className="text-xs text-label-2">
                  Hinterlege deinen Gemini-API-Key in den Einstellungen, um eigene Geschichten zu erzeugen.
                </p>
              </div>
            </div>
            <Button variant="primary" size="sm" onClick={() => navigate('/einstellungen/ki')}>
              Key einrichten
            </Button>
          </div>
        </Card>
      )}

      {atLimit && (
        <Card className="border-warning/40 bg-warning/10">
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-warning" />
            <p className="text-xs text-label-2">
              Du hast das Limit von {MAX_AI_STORIES} gespeicherten KI-Geschichten erreicht. Beim Speichern einer neuen Geschichte wird die älteste ersetzt.
            </p>
          </div>
        </Card>
      )}

      {/* 1. Wörterbuch-Ordner auswählen */}
      <Card className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-label">1. Wortschatz-Quelle</h2>
            <p className="text-xs text-label-2">
              Standardmäßig sind deine aktiven Ordner vorausgewählt.
            </p>
          </div>
          <Badge tone="accent">{selectedWords.length} gelernte Wörter gewählt</Badge>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setUseAllWords(true)
              setSelectedFolders([])
              setIncludeUnfoldered(false)
            }}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              useAllWords || (selectedFolders.length === 0 && !includeUnfoldered)
                ? 'border-accent bg-accent text-white'
                : 'border-separator bg-surface-2 text-label-2 hover:text-label'
            }`}
          >
            Alle Wörter ({words.length})
          </button>

          {sortedFolders.map((folder) => {
            const active = !useAllWords && selectedFolders.includes(folder.id)
            const count = folderCounts.get(folder.id) ?? 0
            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => toggleFolder(folder.id)}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-accent bg-accent text-white'
                    : 'border-separator bg-surface text-label-2 hover:text-label'
                }`}
              >
                <FolderOpen size={13} />
                <span>{folder.name}</span>
                <span className={active ? 'text-white/80' : 'text-label-3'}>({count})</span>
              </button>
            )
          })}

          {unfolderedCount > 0 && folders.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setUseAllWords(false)
                setIncludeUnfoldered((v) => !v)
              }}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                !useAllWords && includeUnfoldered
                  ? 'border-accent bg-accent text-white'
                  : 'border-separator bg-surface text-label-2 hover:text-label'
              }`}
            >
              Ohne Ordner ({unfolderedCount})
            </button>
          )}
        </div>

        {words.length === 0 && (
          <p className="text-xs text-label-2">
            Dein Wörterbuch ist noch leer – die Geschichte wird automatisch mit A1-Grundwörtern erzeugt.
          </p>
        )}
      </Card>

      {/* 2. Stufe wählen */}
      <Card className="space-y-3">
        <div>
          <h2 className="text-base font-bold text-label">2. Sprachniveau</h2>
          <p className="text-xs text-label-2">Bestimmt Grammatikkomplexität und Satzlänge.</p>
        </div>

        <SegmentedControl
          fullWidth
          label="Geschichten-Stufe"
          value={String(level)}
          onChange={(v) => setLevel(Number(v) as 1 | 2 | 3)}
          options={[
            { value: '1', label: 'Stufe 1 · A1.1' },
            { value: '2', label: 'Stufe 2 · A1.2' },
            { value: '3', label: 'Stufe 3 · A1+' },
          ]}
        />
      </Card>

      {/* 3. Optionales Thema */}
      <Card className="space-y-3">
        <div>
          <h2 className="text-base font-bold text-label">3. Thema (optional)</h2>
          <p className="text-xs text-label-2">Leer lassen für ein zufälliges Alltagsthema passend zu deinen Wörtern.</p>
        </div>

        <input
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="z. B. Im Café in Seoul, Weg zur Uni, Regenwetter…"
          disabled={busy}
          className="input"
        />

        <div className="flex flex-wrap gap-1.5">
          {TOPIC_SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              disabled={busy}
              onClick={() => setTopic(s)}
              className="rounded-full border border-separator bg-surface-2 px-3 py-1 text-xs font-medium text-label-2 transition hover:border-accent/40 hover:text-label"
            >
              {s}
            </button>
          ))}
        </div>
      </Card>

      {/* Fehleranzeige */}
      {error && (
        <Card className="border-danger/40 bg-danger/10">
          <p className="text-sm font-semibold text-danger">{error.message}</p>
          {error.details && error.details.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-label-2">
              {error.details.slice(0, 4).map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {/* Aktion */}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="primary"
          size="lg"
          loading={busy}
          disabled={!hasApiKey || busy}
          onClick={handleGenerate}
          className="flex-1 sm:flex-initial"
        >
          <Sparkles size={17} />
          {phase === 'generating'
            ? 'Geschichte wird geschrieben…'
            : phase === 'repairing'
              ? 'Format wird automatisch korrigiert…'
              : 'Geschichte generieren'}
        </Button>

        {busy && (
          <Button variant="secondary" size="lg" onClick={cancel}>
            Abbrechen
          </Button>
        )}
      </div>
    </div>
  )
}
