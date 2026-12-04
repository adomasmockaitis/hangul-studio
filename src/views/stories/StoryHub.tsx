import { useMemo } from 'react'
import { BookMarked, BookOpen, CheckCircle2, ChevronRight, Sparkles, Trash2 } from 'lucide-react'
import { Badge, Button, Card, EmptyState, IconButton, PageHeader, ProgressBar, useConfirm } from '../../components/ui'
import { ALL_STORIES } from '../../data/stories'
import type { Story } from '../../data/stories/types'
import { deleteAiStoryFromProgress } from '../../lib/stories/aiGenerator'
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
  const { words, stories, updateStories } = useApp()
  const confirm = useConfirm()

  const knownSet = useMemo(() => buildKnownWordSet(words), [words])
  const aiEntries = useMemo(() => getValidAiStories(stories), [stories])

  const passedCuratedCount = useMemo(
    () => ALL_STORIES.filter((s) => isQuizPassed(stories.completed[s.id])).length,
    [stories.completed],
  )
  const totalCompletedCount = useMemo(
    () => Object.values(stories.completed).filter((c) => isQuizPassed(c)).length,
    [stories.completed],
  )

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
        below={
          <div className="flex flex-wrap gap-2.5">
            <Button variant="primary" onClick={onOpenGenerator}>
              <Sparkles size={16} /> Neue Geschichte aus meinen Wörtern
            </Button>
            <Button variant="secondary" onClick={onOpenLibrary}>
              <BookMarked size={16} /> Lernbibliothek
              {totalCompletedCount > 0 && (
                <Badge tone="accent" className="ml-0.5">
                  {totalCompletedCount}
                </Badge>
              )}
            </Button>
          </div>
        }
      />

      {/* Gesamtfortschritt */}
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

      {/* Kuratierte Stufen 1–3 */}
      {LEVELS.map(({ level, title, subtitle }) => {
        const list = ALL_STORIES.filter((s) => s.level === level)
        return (
          <section key={level} className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
              <div>
                <h2 className="text-lg font-bold text-label">{title}</h2>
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
                    <h3 className="font-ko mt-2.5 text-lg font-bold leading-snug text-label" lang="ko">
                      {story.title.ko}
                    </h3>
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
          </section>
        )
      })}

      {/* Meine KI-Geschichten */}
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

        {aiEntries.length === 0 ? (
          <Card>
            <EmptyState
              icon={<BookOpen size={24} />}
              title="Noch keine eigenen KI-Geschichten"
              description="Wähle einen Ordner aus deinem Wörterbuch und lasse dir eine maßgeschneiderte A1-Geschichte mit ca. 90 % bekannten Wörtern erstellen."
              action={
                <Button variant="primary" onClick={onOpenGenerator}>
                  <Sparkles size={16} /> Erste Geschichte erstellen
                </Button>
              }
            />
          </Card>
        ) : (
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
        )}
      </section>
    </div>
  )
}
