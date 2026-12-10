import { seenOnly } from '../../lib/seen'
import { useMemo } from 'react'
import { BookMarked, CheckCircle2, ChevronRight, KeyRound, SlidersHorizontal, Sparkles, Trash2 } from 'lucide-react'
import { useToast } from '../../components/Toasts'
import { Badge, Button, Card, IconButton, PageHeader, ProgressBar, useConfirm } from '../../components/ui'
import { ALL_STORIES } from '../../data/stories'
import type { Story } from '../../data/stories/types'
import { aiRouter } from '../../lib/aiRouter'
import { activeOnly } from '../../lib/folders'
import { navigate } from '../../lib/route'
import { deleteAiStoryFromProgress } from '../../lib/stories/aiGenerator'
import {
  pickStoryVocabulary,
  resolveCurrentModuleId,
  suggestStoryLevel,
  useStoryGeneration,
} from '../../lib/stories/nextStory'
import { buildKnownWordSet, countUnknownVocab, getValidAiStories, isQuizPassed } from '../../lib/stories/vocab'
import { MAX_AI_STORIES } from '../../types'
import { useApp } from '../../store'

interface StoryHubProps {
  onOpenStory: (id: string) => void
  onOpenLibrary: () => void
  onOpenGenerator: () => void
}

const LEVELS: readonly { level: 1 | 2 | 3; title: string; subtitle: string }[] = [
  { level: 1, title: 'Stufe 1 · A1.1', subtitle: 'Woche 1–5 · Erste Sätze & Alltag' },
  { level: 2, title: 'Stufe 2 · A1.2', subtitle: 'Woche 6–10 · Unterwegs, Uni & Verneinung' },
  { level: 3, title: 'Stufe 3 · A1+', subtitle: 'Woche 11–14 · Vergangenheit, Vergleiche & Honorativ' },
]

function StoryStatusBadge({ story, stories, knownSet }: { story: Story; stories: ReturnType<typeof useApp>['stories']; knownSet: Set<string> }) {
  const completion = stories.completed[story.id]
  if (isQuizPassed(completion)) {
    return (
      <Badge tone="success">
        <CheckCircle2 size={12} /> Quiz bestanden ({completion.quizScore}/{completion.quizTotal})
      </Badge>
    )
  }
  if (completion) {
    return (
      <Badge tone="warning">
        Gelesen ({completion.quizScore}/{completion.quizTotal})
      </Badge>
    )
  }
  const unknown = countUnknownVocab(story, knownSet)
  return (
    <Badge tone="neutral">
      {unknown > 0 ? `${unknown} neue Wörter` : 'Neu'}
    </Badge>
  )
}

export function StoryHub({ onOpenStory, onOpenLibrary, onOpenGenerator }: StoryHubProps) {
  const { words, folders, curriculum, stories, updateStories, settings } = useApp()
  const confirm = useConfirm()
  const toast = useToast()

  const knownSet = useMemo(() => buildKnownWordSet(words), [words])
  const aiEntries = useMemo(() => getValidAiStories(stories), [stories])
  const activeWords = useMemo(() => seenOnly(activeOnly(words, folders)), [words, folders])
  const storyWords = useMemo(() => pickStoryVocabulary(words, folders), [words, folders])
  const suggestedLevel = useMemo(
    () => suggestStoryLevel(resolveCurrentModuleId(curriculum), activeWords.length),
    [curriculum, activeWords.length],
  )
  const hasApiKey = Boolean(settings.geminiApiKey.trim()) || aiRouter.hasKey()

  const { phase, busy, error, generate, cancel } = useStoryGeneration({
    updateStories,
    onCreated: onOpenStory,
    onError: (err) => {
      toast.show({
        kind: 'error',
        title: 'Geschichte konnte nicht erstellt werden',
        text: err.message,
      })
    },
  })

  const passedCuratedCount = useMemo(
    () => ALL_STORIES.filter((s) => isQuizPassed(stories.completed[s.id])).length,
    [stories.completed],
  )
  const totalCompletedCount = useMemo(
    () => Object.values(stories.completed).filter((c) => isQuizPassed(c)).length,
    [stories.completed],
  )

  const nextStorySubtitle = useMemo(() => {
    if (activeWords.length > 0) {
      return `Aus deinen gelernten Wörtern (${activeWords.length}) · Stufe ${suggestedLevel} · ca. 90 % bekannt`
    }
    if (storyWords.length > 0) {
      return `Aus deinen Wörtern (${storyWords.length}) · Stufe ${suggestedLevel} · ca. 90 % bekannt`
    }
    return `Aus A1-Grundwörtern · Stufe ${suggestedLevel} · ca. 90 % bekannt`
  }, [activeWords.length, storyWords.length, suggestedLevel])

  const handleNextStory = () => {
    if (!hasApiKey || busy) return
    void generate({
      words: storyWords,
      level: suggestedLevel,
    })
  }

  const handleDeleteAi = async (e: React.MouseEvent, id: string, title: string) => {
    e.stopPropagation()
    const ok = await confirm({
      title: 'KI-Geschichte löschen?',
      message: `Möchtest du „${title}“ wirklich entfernen?`,
      confirmLabel: 'Löschen',
      cancelLabel: 'Behalten',
      destructive: true,
    })
    if (!ok) return
    updateStories((prev) => deleteAiStoryFromProgress(prev, id))
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <PageHeader
        title="Geschichten"
        subtitle="Verständlicher Input mit 100 % anklickbarer Wortzerlegung, Audio und Quiz"
        right={
          <Button variant="secondary" onClick={onOpenLibrary}>
            <BookMarked size={16} /> Lernbibliothek
            {totalCompletedCount > 0 && (
              <Badge tone="accent" className="ml-0.5">
                {totalCompletedCount}
              </Badge>
            )}
          </Button>
        }
      />

      {/* Prominente Schnell-Generierung: Nächste Geschichte */}
      <Card className="space-y-4 border-accent/25">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-label">Nächste Geschichte</h2>
              <Badge tone="accent">Stufe {suggestedLevel}</Badge>
            </div>
            <p className="text-sm text-label-2">{nextStorySubtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            size="lg"
            loading={busy}
            disabled={!hasApiKey || busy}
            onClick={handleNextStory}
          >
            <Sparkles size={17} />
            {phase === 'generating'
              ? 'Geschichte wird geschrieben…'
              : phase === 'repairing'
                ? 'Format wird automatisch korrigiert…'
                : 'Nächste Geschichte'}
          </Button>

          {busy && (
            <Button variant="secondary" size="lg" onClick={cancel}>
              Abbrechen
            </Button>
          )}
        </div>

        {!hasApiKey && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-warning/35 bg-warning/10 px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-xs font-medium text-label">
              <KeyRound size={15} className="shrink-0 text-warning" aria-hidden />
              <span>Gemini-Key in den Einstellungen nötig</span>
            </div>
            <Button variant="plain" size="sm" onClick={() => navigate('/einstellungen/ki')}>
              Einstellungen öffnen
            </Button>
          </div>
        )}

        {error && (
          <div className="rounded-2xl border border-danger/35 bg-danger/10 px-3.5 py-2.5 text-xs text-danger">
            {error.message}
          </div>
        )}

        <div className="border-t border-separator pt-3">
          <a
            href="#/geschichten/neu"
            onClick={(e) => {
              e.preventDefault()
              onOpenGenerator()
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-label-2 transition hover:text-accent"
          >
            <SlidersHorizontal size={13} aria-hidden />
            <span>Selbst auswählen (Ordner, Stufe, Thema)</span>
          </a>
        </div>
      </Card>

      {/* Bereits generierte KI-Geschichten */}
      {aiEntries.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
            <div>
              <h2 className="text-lg font-bold text-label">Meine KI-Geschichten</h2>
              <p className="text-xs text-label-2">
                Individuelle i+1-Geschichten aus deinem persönlichen Wortschatz
              </p>
            </div>
            <Badge tone="neutral">
              {aiEntries.length} / {MAX_AI_STORIES}
            </Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {aiEntries.map(({ saved, story }) => (
              <div
                key={saved.id}
                role="button"
                tabIndex={0}
                onClick={() => onOpenStory(story.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onOpenStory(story.id)
                  }
                }}
                className="card group flex cursor-pointer flex-col justify-between p-4 text-left transition hover:border-accent/40 active:scale-[0.99]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone="accent">Stufe {story.level}</Badge>
                      <Badge tone="neutral">{story.topic}</Badge>
                    </div>
                    <IconButton
                      label="KI-Geschichte löschen"
                      variant="plain"
                      className="h-9 w-9 min-h-9 min-w-9 text-label-3 hover:text-danger"
                      onClick={(e) => void handleDeleteAi(e, saved.id, story.title.de || story.title.ko)}
                    >
                      <Trash2 size={16} />
                    </IconButton>
                  </div>
                  <h3 className="font-ko mt-2 text-lg font-bold leading-snug text-label" lang="ko">
                    {story.title.ko}
                  </h3>
                  <p className="mt-0.5 text-sm text-label-2">{story.title.de}</p>
                </div>

                <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-separator pt-2.5">
                  <StoryStatusBadge story={story} stories={stories} knownSet={knownSet} />
                  <span className="text-xs text-label-3">
                    {new Date(saved.createdAt).toLocaleDateString('de-DE')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Basis-Geschichten (offline) – Kuratierter A1-Lesepfad */}
      <section className="space-y-5 pt-2">
        <div className="px-1">
          <h2 className="text-xl font-bold text-label">Basis-Geschichten (offline)</h2>
          <p className="text-xs text-label-2">
            Kuratierter A1-Lesepfad – funktioniert jederzeit auch ohne KI-Verbindung
          </p>
        </div>

        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-label">Kuratierter A1-Lesepfad</p>
              <p className="text-xs text-label-2">
                Bestandenes Quiz (≥ 2/3) schaltet die Vollübersetzung und neue Einträge in der Lernbibliothek frei.
              </p>
            </div>
            <Badge tone={passedCuratedCount === ALL_STORIES.length ? 'success' : 'accent'}>
              {passedCuratedCount} / {ALL_STORIES.length} bestanden
            </Badge>
          </div>
          <ProgressBar
            value={passedCuratedCount}
            max={ALL_STORIES.length}
            tone={passedCuratedCount === ALL_STORIES.length ? 'success' : 'accent'}
            label="Geschichten-Fortschritt"
            className="mt-3"
          />
        </Card>

        {LEVELS.map(({ level, title, subtitle }) => {
          const list = ALL_STORIES.filter((s) => s.level === level)
          return (
            <div key={level} className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
                <div>
                  <h3 className="text-base font-bold text-label">{title}</h3>
                  <p className="text-xs text-label-2">{subtitle}</p>
                </div>
                <span className="tabular-nums text-xs font-medium text-label-2">
                  {list.filter((s) => isQuizPassed(stories.completed[s.id])).length} / {list.length}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {list.map((story) => (
                  <button
                    key={story.id}
                    type="button"
                    onClick={() => onOpenStory(story.id)}
                    className="card group flex flex-col justify-between p-4 text-left transition hover:border-accent/40 hover:bg-surface active:scale-[0.99]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone="accent">Woche {story.week}</Badge>
                          <Badge tone="neutral">{story.topic}</Badge>
                        </div>
                        <ChevronRight
                          size={17}
                          className="shrink-0 text-label-3 transition group-hover:translate-x-0.5 group-hover:text-accent"
                          aria-hidden
                        />
                      </div>
                      <h4 className="font-ko mt-2.5 text-lg font-bold leading-snug text-label" lang="ko">
                        {story.title.ko}
                      </h4>
                      <p className="mt-0.5 text-sm text-label-2">{story.title.de}</p>
                    </div>

                    <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-separator pt-2.5">
                      <StoryStatusBadge story={story} stories={stories} knownSet={knownSet} />
                      <span className="tabular-nums text-xs text-label-3">
                        {story.sentences.length} Sätze
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </section>
    </div>
  )
}
