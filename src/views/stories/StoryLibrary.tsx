import { useMemo, useState } from 'react'
import { ArrowLeft, BookMarked, Check, Plus, Search, Volume2, X } from 'lucide-react'
import { Badge, Button, Card, EmptyState, IconButton, PageHeader } from '../../components/ui'
import { ALL_STORIES } from '../../data/stories'
import { playSound } from '../../lib/sounds'
import { speak, speakSentence, speakSlow } from '../../lib/speech'
import { buildLibraryIndex, filterByQuery, type LibraryTab } from '../../lib/stories/library'
import { buildKnownWordSet, createWordItemFromStory, getValidAiStories, isKnownLemma } from '../../lib/stories/vocab'
import { useApp } from '../../store'

interface StoryLibraryProps {
  onBack: () => void
  onOpenStory: (id: string) => void
}

const TABS: readonly { id: LibraryTab; label: string }[] = [
  { id: 'woerter', label: 'Wörter' },
  { id: 'verben', label: 'Verben' },
  { id: 'partikeln', label: 'Partikeln' },
  { id: 'satzmuster', label: 'Satzmuster' },
  { id: 'grammatik', label: 'Grammatikregeln' },
]

export function StoryLibrary({ onBack, onOpenStory }: StoryLibraryProps) {
  const { words, addWords, stories } = useApp()
  const [tab, setTab] = useState<LibraryTab>('woerter')
  const [query, setQuery] = useState('')
  const [bulkNotice, setBulkNotice] = useState<number | null>(null)

  const knownSet = useMemo(() => buildKnownWordSet(words), [words])

  const allAvailableStories = useMemo(
    () => [...ALL_STORIES, ...getValidAiStories(stories).map((x) => x.story)],
    [stories],
  )

  const index = useMemo(
    () => buildLibraryIndex(allAvailableStories, stories),
    [allAvailableStories, stories],
  )

  const filteredWoerter = useMemo(
    () => filterByQuery(index.woerter, query, (w) => [w.ko, w.lemma, w.de, w.pos, w.storyTitle]),
    [index.woerter, query],
  )
  const filteredVerben = useMemo(
    () => filterByQuery(index.verben, query, (v) => [v.ko, v.lemma, v.de, v.pos, v.storyTitle]),
    [index.verben, query],
  )
  const filteredPartikeln = useMemo(
    () => filterByQuery(index.partikeln, query, (p) => [p.particle, p.gloss, p.exampleSurface, p.exampleSentence.ko, p.exampleSentence.de]),
    [index.partikeln, query],
  )
  const filteredMuster = useMemo(
    () => filterByQuery(index.satzmuster, query, (s) => [s.ko, s.de, ...s.grammarTitles, ...s.formulas]),
    [index.satzmuster, query],
  )
  const filteredGrammatik = useMemo(
    () =>
      filterByQuery(index.grammatik, query, (g) => [
        g.rule.title,
        g.rule.formula,
        g.rule.explanation,
        ...g.rule.examples.flatMap((e) => [e.ko, e.de]),
      ]),
    [index.grammatik, query],
  )

  const counts: Record<LibraryTab, number> = {
    woerter: filteredWoerter.length,
    verben: filteredVerben.length,
    partikeln: filteredPartikeln.length,
    satzmuster: filteredMuster.length,
    grammatik: filteredGrammatik.length,
  }

  const handleAddSingle = (input: Parameters<typeof createWordItemFromStory>[0]) => {
    const item = createWordItemFromStory(input)
    const added = addWords([item])
    if (added > 0) playSound('success')
  }

  const handleAddAllCurrentVocab = (list: typeof filteredWoerter) => {
    const fresh = list
      .filter((w) => !isKnownLemma(w.lemma || w.ko, knownSet))
      .map((w) =>
        createWordItemFromStory({
          korean: w.lemma || w.ko,
          german: w.de,
          pos: w.pos,
          pronunciation: w.pronunciation,
          example: w.example,
          tag: '#Lernbibliothek',
        }),
      )
    if (!fresh.length) return
    const n = addWords(fresh)
    playSound('success')
    setBulkNotice(n)
    setTimeout(() => setBulkNotice(null), 3500)
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5">
      <div className="flex items-center justify-between">
        <Button variant="plain" size="sm" onClick={onBack} className="-ml-2">
          <ArrowLeft size={16} /> Zurück zu Geschichten
        </Button>
      </div>

      <PageHeader
        title="Lernbibliothek"
        subtitle="Freigeschaltete Wörter, Verben, Partikeln, Satzmuster und Grammatikregeln aus deinen bestandenen Geschichten"
        right={
          <Badge tone="accent">
            {index.completedCount} {index.completedCount === 1 ? 'Geschichte' : 'Geschichten'} freigeschaltet
          </Badge>
        }
      />

      {index.completedCount === 0 ? (
        <Card>
          <EmptyState
            icon={<BookMarked size={26} />}
            title="Lernbibliothek noch leer"
            description="Lies eine Geschichte und bestehe das 3-Fragen-Quiz (mindestens 2/3 richtig), um alle Vokabeln, Partikeln und Grammatikregeln hier freizuschalten."
            action={
              <Button variant="primary" onClick={onBack}>
                Zu den Geschichten
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          {/* Suche & Filter-Tabs */}
          <div className="space-y-3">
            <div className="relative">
              <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-label-3" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Suche in Hangul oder Deutsch (z. B. 도서관, gehen, 은/는)…"
                aria-label="Lernbibliothek durchsuchen"
                className="input pl-10 pr-10"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Suche leeren"
                  className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-label-3 hover:bg-fill-3 hover:text-label"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Kategorien">
              {TABS.map((t) => {
                const active = tab === t.id
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      playSound('tap')
                      setTab(t.id)
                      setBulkNotice(null)
                    }}
                    className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                      active
                        ? 'border-accent bg-accent text-white'
                        : 'border-separator bg-surface text-label-2 hover:text-label'
                    }`}
                  >
                    <span>{t.label}</span>
                    <span className={`tabular-nums text-xs ${active ? 'text-white/85' : 'text-label-3'}`}>
                      {counts[t.id]}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Inhalt je Tab */}
          {(tab === 'woerter' || tab === 'verben') && (() => {
            const list = tab === 'woerter' ? filteredWoerter : filteredVerben
            const newCount = list.filter((item) => !isKnownLemma(item.lemma || item.ko, knownSet)).length

            if (list.length === 0) {
              return (
                <Card>
                  <EmptyState
                    title="Keine Treffer"
                    description="Passe deinen Suchbegriff an oder schließe weitere Geschichten ab."
                  />
                </Card>
              )
            }

            return (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <span className="text-xs text-label-2">{list.length} Einträge</span>
                  <div className="flex items-center gap-2">
                    {bulkNotice !== null && (
                      <span className="text-xs font-semibold text-success">
                        {bulkNotice} ins FSRS-Wörterbuch übernommen
                      </span>
                    )}
                    {newCount > 0 && (
                      <Button variant="primary" size="sm" onClick={() => handleAddAllCurrentVocab(list)}>
                        <Plus size={15} /> Alle neuen ins FSRS ({newCount})
                      </Button>
                    )}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {list.map((item) => {
                    const known = isKnownLemma(item.lemma || item.ko, knownSet)
                    return (
                      <Card key={item.id} className="flex flex-col justify-between gap-3">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-baseline gap-2">
                                <span className="font-ko text-xl font-bold text-label" lang="ko">
                                  {item.lemma}
                                </span>
                                {item.pronunciation && (
                                  <span className="font-ko text-xs text-label-2" lang="ko">
                                    {item.pronunciation}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-sm font-medium text-label">{item.de}</p>
                            </div>
                            <IconButton
                              label={`${item.lemma} vorlesen`}
                              variant="secondary"
                              className="h-10 w-10 min-h-10 min-w-10"
                              onClick={() => speak(item.lemma)}
                            >
                              <Volume2 size={16} />
                            </IconButton>
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <Badge tone="neutral">{item.pos}</Badge>
                            <button
                              type="button"
                              onClick={() => onOpenStory(item.storyId)}
                              className="text-xs text-accent hover:underline"
                            >
                              {item.storyTitle}
                            </button>
                          </div>

                          {item.example && (
                            <div className="mt-2.5 rounded-xl bg-surface-2/60 p-2.5 text-xs">
                              <p className="font-ko font-medium text-label" lang="ko">
                                {item.example.ko}
                              </p>
                              <p className="mt-0.5 text-label-2">{item.example.de}</p>
                            </div>
                          )}
                        </div>

                        <div className="border-t border-separator pt-2.5">
                          {known ? (
                            <Badge tone="success">
                              <Check size={12} /> Im FSRS-Wörterbuch
                            </Badge>
                          ) : (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() =>
                                handleAddSingle({
                                  korean: item.lemma || item.ko,
                                  german: item.de,
                                  pos: item.pos,
                                  pronunciation: item.pronunciation,
                                  example: item.example,
                                  tag: '#Lernbibliothek',
                                })
                              }
                            >
                              <Plus size={14} /> 1-Klick FSRS-Übernahme
                            </Button>
                          )}
                        </div>
                      </Card>
                    )
                  })}
                </div>
              </div>
            )
          })()}

          {tab === 'partikeln' && (
            filteredPartikeln.length === 0 ? (
              <Card>
                <EmptyState title="Keine Partikeln gefunden" description="Passe die Suche an oder schließe weitere Geschichten ab." />
              </Card>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {filteredPartikeln.map((p) => {
                  const known = isKnownLemma(p.particle, knownSet)
                  return (
                    <Card key={p.id} className="flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-ko text-xl font-bold text-accent" lang="ko">
                              {p.particle}
                            </span>
                            <p className="mt-0.5 text-sm font-semibold text-label">{p.gloss}</p>
                          </div>
                          <IconButton
                            label="Beispiel vorlesen"
                            variant="secondary"
                            className="h-10 w-10 min-h-10 min-w-10"
                            onClick={() => speakSentence(p.exampleSentence.ko, 'ko')}
                          >
                            <Volume2 size={16} />
                          </IconButton>
                        </div>

                        {p.formula && (
                          <p className="font-ko mt-2 rounded-lg bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent" lang="ko">
                            {p.formula}
                          </p>
                        )}

                        <div className="mt-2.5 rounded-xl bg-surface-2/60 p-2.5 text-xs">
                          <p className="font-ko font-semibold text-label" lang="ko">
                            {p.exampleSentence.ko}
                          </p>
                          <p className="mt-0.5 text-label-2">{p.exampleSentence.de}</p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-separator pt-2.5">
                        {known ? (
                          <Badge tone="success">
                            <Check size={12} /> Im Wörterbuch
                          </Badge>
                        ) : (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              handleAddSingle({
                                korean: p.particle,
                                german: p.gloss,
                                pos: 'Partikel',
                                example: p.exampleSentence,
                                tag: '#Partikel',
                              })
                            }
                          >
                            <Plus size={14} /> Ins FSRS übernehmen
                          </Button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenStory(p.storyId)}
                          className="text-xs text-accent hover:underline"
                        >
                          {p.storyTitle}
                        </button>
                      </div>
                    </Card>
                  )
                })}
              </div>
            )
          )}

          {tab === 'satzmuster' && (
            filteredMuster.length === 0 ? (
              <Card>
                <EmptyState title="Keine Satzmuster gefunden" description="Passe die Suche an oder schließe weitere Geschichten ab." />
              </Card>
            ) : (
              <div className="space-y-3">
                {filteredMuster.map((m) => {
                  const known = isKnownLemma(m.ko, knownSet)
                  return (
                    <Card key={m.id} className="space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-ko text-lg font-bold text-label" lang="ko">
                            {m.ko}
                          </p>
                          <p className="mt-0.5 text-sm text-label-2">{m.de}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Button variant="secondary" size="sm" onClick={() => speakSentence(m.ko, 'ko')}>
                            <Volume2 size={14} /> 1,0×
                          </Button>
                          <Button variant="secondary" size="sm" onClick={() => speakSlow(m.ko, 'ko')}>
                            0,75×
                          </Button>
                        </div>
                      </div>

                      {m.grammarTitles.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {m.grammarTitles.map((title) => (
                            <Badge key={title} tone="accent">
                              {title}
                            </Badge>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-separator pt-2.5">
                        {known ? (
                          <Badge tone="success">
                            <Check size={12} /> Im FSRS-Wörterbuch
                          </Badge>
                        ) : (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              handleAddSingle({
                                korean: m.ko,
                                german: m.de,
                                pos: 'Ausdruck',
                                tag: '#Satzmuster',
                              })
                            }
                          >
                            <Plus size={14} /> Satzmuster ins FSRS
                          </Button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenStory(m.storyId)}
                          className="text-xs text-accent hover:underline"
                        >
                          Aus: {m.storyTitle}
                        </button>
                      </div>
                    </Card>
                  )
                })}
              </div>
            )
          )}

          {tab === 'grammatik' && (
            filteredGrammatik.length === 0 ? (
              <Card>
                <EmptyState title="Keine Grammatikregeln gefunden" description="Passe die Suche an oder schließe weitere Geschichten ab." />
              </Card>
            ) : (
              <div className="space-y-4">
                {filteredGrammatik.map(({ rule, storyId, storyTitle, level, week }) => (
                  <Card key={rule.id} className="space-y-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone="accent">Stufe {level}</Badge>
                          <Badge tone="neutral">Woche {week}</Badge>
                          <button
                            type="button"
                            onClick={() => onOpenStory(storyId)}
                            className="text-xs text-accent hover:underline"
                          >
                            {storyTitle}
                          </button>
                        </div>
                        <h3 className="mt-1.5 text-lg font-bold text-label">{rule.title}</h3>
                      </div>
                    </div>

                    <div className="rounded-xl border border-accent/25 bg-accent-soft px-3.5 py-2.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-accent">Formel</p>
                      <p className="font-ko mt-0.5 text-sm font-bold text-label" lang="ko">
                        {rule.formula}
                      </p>
                    </div>

                    <p className="text-sm leading-relaxed text-label">{rule.explanation}</p>

                    <div className="grid gap-2 sm:grid-cols-2">
                      {rule.examples.map((ex, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between gap-2 rounded-xl border border-separator bg-surface-2/60 p-3"
                        >
                          <div className="min-w-0">
                            <p className="font-ko text-sm font-semibold text-label" lang="ko">
                              {ex.ko}
                            </p>
                            <p className="mt-0.5 text-xs text-label-2">{ex.de}</p>
                          </div>
                          <IconButton
                            label="Beispielsatz vorlesen"
                            variant="secondary"
                            className="h-10 w-10 min-h-10 min-w-10 shrink-0"
                            onClick={() => speakSentence(ex.ko, 'ko')}
                          >
                            <Volume2 size={15} />
                          </IconButton>
                        </div>
                      ))}
                    </div>
                  </Card>
                ))}
              </div>
            )
          )}
        </>
      )}
    </div>
  )
}
