import { useMemo } from 'react'
import { BookOpen } from 'lucide-react'
import { Button, Card, EmptyState } from '../components/ui'
import { navigate, useRoute } from '../lib/route'
import { deleteAiStoryFromProgress } from '../lib/stories/aiGenerator'
import { findStoryById } from '../lib/stories/vocab'
import { useApp } from '../store'
import { StoryGenerator } from './stories/StoryGenerator'
import { StoryHub } from './stories/StoryHub'
import { StoryLibrary } from './stories/StoryLibrary'
import { StoryReader } from './stories/StoryReader'

/** Liest die Unterroute für `#/geschichten/*` robust aus Route + window.location.hash. */
function resolveStoriesSub(routeSub: string, routeRest: string): string {
  const combined = [routeSub, routeRest].filter(Boolean).join('/')
  if (combined) return combined
  if (typeof window === 'undefined') return ''
  const raw = window.location.hash.replace(/^#\/?/, '')
  if (!raw.startsWith('geschichten/')) return ''
  return raw.slice('geschichten/'.length).replace(/\/+$/, '')
}

export function Stories() {
  const { sub, rest } = useRoute()
  const { stories, updateStories } = useApp()

  const activeSub = resolveStoriesSub(sub, rest)

  const matchedStory = useMemo(() => {
    if (!activeSub || activeSub === 'bibliothek' || activeSub === 'neu') return null
    let decoded = activeSub
    try {
      decoded = decodeURIComponent(activeSub)
    } catch {
      decoded = activeSub
    }
    return findStoryById(decoded, stories)
  }, [activeSub, stories])

  if (activeSub === 'bibliothek') {
    return (
      <StoryLibrary
        onBack={() => navigate('/geschichten')}
        onOpenStory={(id) => navigate(`/geschichten/${encodeURIComponent(id)}`)}
      />
    )
  }

  if (activeSub === 'neu') {
    return (
      <StoryGenerator
        onBack={() => navigate('/geschichten')}
        onCreated={(id) => navigate(`/geschichten/${encodeURIComponent(id)}`)}
      />
    )
  }

  if (activeSub) {
    if (!matchedStory) {
      return (
        <div className="mx-auto w-full max-w-2xl">
          <Card>
            <EmptyState
              icon={<BookOpen size={26} />}
              title="Geschichte nicht gefunden"
              description="Diese Geschichte existiert nicht oder wurde gelöscht."
              action={
                <Button variant="primary" onClick={() => navigate('/geschichten')}>
                  Zurück zur Übersicht
                </Button>
              }
            />
          </Card>
        </div>
      )
    }

    return (
      <StoryReader
        key={matchedStory.story.id}
        story={matchedStory.story}
        isAi={matchedStory.isAi}
        onBack={() => navigate('/geschichten')}
        onOpenLibrary={() => navigate('/geschichten/bibliothek')}
        onDeleteAi={
          matchedStory.isAi
            ? () => {
                updateStories((prev) =>
                  deleteAiStoryFromProgress(prev, matchedStory.saved?.id ?? matchedStory.story.id),
                )
                navigate('/geschichten')
              }
            : undefined
        }
      />
    )
  }

  return (
    <StoryHub
      onOpenStory={(id) => navigate(`/geschichten/${encodeURIComponent(id)}`)}
      onOpenLibrary={() => navigate('/geschichten/bibliothek')}
      onOpenGenerator={() => navigate('/geschichten/neu')}
    />
  )
}
