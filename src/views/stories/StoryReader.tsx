import { seenOnly } from '../../lib/seen'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  BookMarked,
  Check,
  CheckCircle2,
  Eye,
  Lock,
  Play,
  Plus,
  RotateCcw,
  ScrollText,
  Square,
  Trash2,
  Unlock,
  Volume2,
  XCircle,
} from 'lucide-react'
import { Badge, Button, Card, IconButton, SegmentedControl, Sheet, useConfirm } from '../../components/ui'
import { WordPopover, type PopoverAnchor, type WordPopoverToken } from '../../components/WordPopover'
import type { GrammarRule, Story } from '../../data/stories/types'
import { normalizeKorean } from '../../lib/hangul'
import { stamp } from '../../lib/clock'
import { playSound } from '../../lib/sounds'
import { prepareSentences, speak, speakSentence, speakSlow, stopSpeech } from '../../lib/speech'
import { playSentencesSequentially, type PlaybackSpeed } from '../../lib/stories/readerAudio'
import {
  buildKnownWordSet,
  createWordItemFromStory,
  isKnownLemma,
  isQuizPassed,
} from '../../lib/stories/vocab'
import { useApp } from '../../store'

interface StoryReaderProps {
  story: Story
  isAi: boolean
  onBack: () => void
  onOpenLibrary: () => void
  onDeleteAi?: () => void
}

export function StoryReader({ story, isAi, onBack, onOpenLibrary, onDeleteAi }: StoryReaderProps) {
  const { words, addWords, stories, updateStories, settings, updateSettings } = useApp()
  const confirm = useConfirm()

  const knownSet = useMemo(() => buildKnownWordSet(words), [words])
  // Gesehen-Regel: blau = im Wörterbuch, aber noch nicht gelernt; orange = gar nicht im Wörterbuch
  const seenSet = useMemo(() => buildKnownWordSet(seenOnly(words)), [words])
  const notSeenVocabCount = useMemo(
    () => story.vocab.filter((v) => !isKnownLemma(v.lemma || v.ko, seenSet)).length,
    [story.vocab, seenSet],
  )
  const completion = stories.completed[story.id]
  const alreadyPassed = isQuizPassed(completion)

  // Popover-Zustand
  const [popover, setPopover] = useState<{
    token: WordPopoverToken
    anchor: PopoverAnchor
    example: { ko: string; de: string }
  } | null>(null)

  // Grammatik-Sheet
  const [activeGrammar, setActiveGrammar] = useState<GrammarRule | null>(null)

  // Audio-Steuerung
  const [speed, setSpeed] = useState<PlaybackSpeed>(1)
  const [playingAll, setPlayingAll] = useState(false)
  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number | null>(null)
  const playbackRunRef = useRef(0)

  // Quiz-Zustand
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [savedThisSession, setSavedThisSession] = useState(false)
  const [selectedNewWords, setSelectedNewWords] = useState<Record<string, boolean>>({})
  const [addedNotice, setAddedNotice] = useState<number | null>(null)

  // Übersetzung
  const [showSentenceDe, setShowSentenceDe] = useState(false)

  // Audio-Prefetch beim Öffnen & Aufräumen beim Verlassen
  useEffect(() => {
    prepareSentences(story.sentences.map((s) => s.ko), 'ko')
    return () => {
      playbackRunRef.current++
      stopSpeech()
    }
  }, [story])

  // Neue Wörter für die Auswahl nach dem Quiz vorbelegen
  const unknownVocab = useMemo(() => {
    const seen = new Set<string>()
    return story.vocab.filter((v) => {
      const key = normalizeKorean(v.lemma || v.ko)
      if (!key || seen.has(key) || knownSet.has(key)) return false
      seen.add(key)
      return true
    })
  }, [story.vocab, knownSet])

  useEffect(() => {
    const initial: Record<string, boolean> = {}
    for (const v of unknownVocab) {
      initial[v.lemma || v.ko] = true
    }
    setSelectedNewWords(initial)
  }, [unknownVocab])

  const allAnswered = story.quiz.length > 0 && story.quiz.every((_, idx) => answers[idx] !== undefined)
  const quizScore = useMemo(
    () => story.quiz.reduce((acc, q, idx) => (answers[idx] === q.answerIndex ? acc + 1 : acc), 0),
    [story.quiz, answers],
  )
  const quizTotal = story.quiz.length
  const quizPassedNow = allAnswered && quizScore >= Math.ceil((quizTotal * 2) / 3)
  const translationUnlocked = alreadyPassed || quizPassedNow

  // Fortschritt speichern, sobald alle Quizfragen beantwortet wurden
  useEffect(() => {
    if (!allAnswered || savedThisSession) return
    setSavedThisSession(true)
    const now = stamp()
    const passed = quizScore >= Math.ceil((quizTotal * 2) / 3)
    playSound(passed ? 'complete' : 'tap')

    updateStories((prev) => {
      const prevComp = prev.completed[story.id]
      const prevRatio = prevComp?.quizTotal ? prevComp.quizScore / prevComp.quizTotal : -1
      const newRatio = quizTotal ? quizScore / quizTotal : 0

      const nextCompleted =
        !prevComp || newRatio >= prevRatio
          ? { ...prev.completed, [story.id]: { at: now, quizScore, quizTotal } }
          : prev.completed

      const nextUnlocked = { ...prev.unlocked }
      if (passed) {
        nextUnlocked[story.id] ??= now
        for (const g of story.grammar) {
          nextUnlocked[g.id] ??= now
        }
      }

      return {
        ...prev,
        completed: nextCompleted,
        unlocked: nextUnlocked,
      }
    })
  }, [allAnswered, savedThisSession, quizScore, quizTotal, story.id, story.grammar, updateStories])

  const stopAllPlayback = () => {
    playbackRunRef.current++
    stopSpeech()
    setPlayingAll(false)
    setActiveSentenceIdx(null)
  }

  const handleTogglePlayAll = () => {
    if (playingAll) {
      stopAllPlayback()
      return
    }
    const runId = ++playbackRunRef.current
    setPlayingAll(true)
    void playSentencesSequentially(
      story.sentences.map((s) => s.ko),
      speed,
      {
        onSentence: (idx) => {
          if (playbackRunRef.current === runId) setActiveSentenceIdx(idx)
        },
        onDone: () => {
          if (playbackRunRef.current === runId) {
            setPlayingAll(false)
            setActiveSentenceIdx(null)
          }
        },
        isCancelled: () => playbackRunRef.current !== runId,
      },
    )
  }

  const handleSentenceAudio = (idx: number, ko: string) => {
    const runId = ++playbackRunRef.current
    setPlayingAll(false)
    setActiveSentenceIdx(idx)
    if (speed === 0.75) speakSlow(ko, 'ko')
    else speakSentence(ko, 'ko')
    setTimeout(() => {
      if (playbackRunRef.current === runId) setActiveSentenceIdx((cur) => (cur === idx ? null : cur))
    }, 3200)
  }

  const handleSelectAnswer = (qIdx: number, optIdx: number) => {
    if (answers[qIdx] !== undefined) return
    const ok = story.quiz[qIdx]?.answerIndex === optIdx
    playSound(ok ? 'success' : 'error')
    setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
  }

  const handleResetQuiz = () => {
    setAnswers({})
    setSavedThisSession(false)
    setAddedNotice(null)
  }

  const handleAddSelectedVocab = () => {
    const toAdd = unknownVocab
      .filter((v) => selectedNewWords[v.lemma || v.ko])
      .map((v) => {
        const matchSentence = story.sentences.find((s) =>
          s.tokens.some((t) => normalizeKorean(t.lemma) === normalizeKorean(v.lemma || v.ko)),
        )
        return createWordItemFromStory({
          korean: v.lemma || v.ko,
          german: v.de,
          pos: v.pos,
          example: matchSentence ? { ko: matchSentence.ko, de: matchSentence.de } : undefined,
          tag: `#${story.topic}`,
        })
      })
    if (!toAdd.length) return
    const count = addWords(toAdd)
    playSound('success')
    setAddedNotice(count)
  }

  const handleDelete = async () => {
    if (!onDeleteAi) return
    const ok = await confirm({
      title: 'KI-Geschichte löschen?',
      message: `Möchtest du „${story.title.de}“ dauerhaft löschen?`,
      confirmLabel: 'Löschen',
      cancelLabel: 'Behalten',
      destructive: true,
    })
    if (ok) onDeleteAi()
  }

  const selectedCount = unknownVocab.filter((v) => selectedNewWords[v.lemma || v.ko]).length

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      {/* Kopfleiste */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="plain" size="sm" onClick={onBack} className="-ml-2">
          <ArrowLeft size={16} /> Alle Geschichten
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={settings.readerTint ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => updateSettings({ readerTint: !settings.readerTint })}
            title="Hanji-Papier-Hintergrund umschalten"
          >
            <ScrollText size={15} /> Papier-Tint {settings.readerTint ? 'an' : 'aus'}
          </Button>
          {isAi && onDeleteAi && (
            <IconButton label="KI-Geschichte löschen" variant="secondary" onClick={() => void handleDelete()}>
              <Trash2 size={16} className="text-danger" />
            </IconButton>
          )}
        </div>
      </div>

      {/* Titel & Audio-Steuerung */}
      <Card>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="accent">Stufe {story.level}</Badge>
          <Badge tone="neutral">Woche {story.week}</Badge>
          <Badge tone="neutral">{story.topic}</Badge>
          {isAi && <Badge tone="accent">KI-Geschichte</Badge>}
          {alreadyPassed && (
            <Badge tone="success">
              <CheckCircle2 size={12} /> Quiz bestanden
            </Badge>
          )}
        </div>

        <h1 className="font-ko mt-3 text-2xl font-bold leading-snug text-label sm:text-3xl" lang="ko">
          {story.title.ko}
        </h1>
        <p className="mt-1 text-base text-label-2">{story.title.de}</p>

        {/* Volltext-Audio-Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-separator pt-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={playingAll ? 'destructive' : 'primary'}
              size="sm"
              onClick={handleTogglePlayAll}
            >
              {playingAll ? (
                <>
                  <Square size={14} /> Stopp
                </>
              ) : (
                <>
                  <Play size={14} /> Volltext vorlesen
                </>
              )}
            </Button>
            <span className="text-xs text-label-2">Satz antippen für Einzel-Audio · Wort antippen für Zerlegung</span>
          </div>

          <SegmentedControl
            label="Lesetempo"
            value={String(speed)}
            onChange={(v) => {
              const next = (v === '0.75' ? 0.75 : 1) as PlaybackSpeed
              if (playingAll) stopAllPlayback()
              setSpeed(next)
            }}
            options={[
              { value: '1', label: '1,0×' },
              { value: '0.75', label: '0,75×' },
            ]}
          />
        </div>
      </Card>

      {/* Lesefläche (optional bg-paper) */}
      <Card paper={settings.readerTint} className="space-y-3 transition-colors">
        <div className="flex items-center justify-between gap-2 text-xs text-label-2">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              <span className="inline-block rounded bg-accent-soft px-1.5 py-0.5 font-medium text-accent">blau</span> = im
              Wörterbuch, noch nicht gelernt
            </span>
            <span>
              <span className="inline-block rounded bg-warning/15 px-1.5 py-0.5 font-medium text-warning">orange</span> = nicht
              im Wörterbuch
            </span>
          </span>
          {translationUnlocked && (
            <button
              type="button"
              onClick={() => setShowSentenceDe((s) => !s)}
              className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
            >
              <Eye size={13} /> {showSentenceDe ? 'Satz-Übersetzung aus' : 'Satz-Übersetzung ein'}
            </button>
          )}
        </div>

        <div className="space-y-2.5 pt-1">
          {story.sentences.map((sentence, sIdx) => {
            const isActive = activeSentenceIdx === sIdx
            return (
              <div
                key={`${story.id}-s-${sIdx}`}
                role="button"
                tabIndex={0}
                onClick={() => handleSentenceAudio(sIdx, sentence.ko)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    handleSentenceAudio(sIdx, sentence.ko)
                  }
                }}
                aria-label={`Satz ${sIdx + 1} anhören`}
                className={`group flex cursor-pointer items-start gap-2.5 rounded-2xl border px-3.5 py-3 transition ${
                  isActive
                    ? 'border-accent/50 bg-accent-soft/60 shadow-sm'
                    : 'border-transparent hover:border-separator hover:bg-fill-4'
                }`}
              >
                <span
                  aria-hidden
                  className={`mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full transition ${
                    isActive
                      ? 'bg-accent text-white'
                      : 'bg-surface-2 text-label-2 group-hover:text-accent'
                  }`}
                >
                  <Volume2 size={14} />
                </span>

                <div className="min-w-0 flex-1">
                  <p className="font-ko flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-lg leading-relaxed text-label sm:text-xl" lang="ko">
                    {sentence.tokens.map((tok, tIdx) => {
                      const inDict = isKnownLemma(tok.lemma, knownSet)
                      const seenTok = isKnownLemma(tok.lemma, seenSet)
                      const isSelected = popover?.token === tok
                      return (
                        <span key={`${sIdx}-${tIdx}`} className="inline-flex items-baseline">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              playSound('tap')
                              setPopover({
                                token: tok,
                                anchor: { element: e.currentTarget },
                                example: { ko: sentence.ko, de: sentence.de },
                              })
                            }}
                            className={`rounded-lg px-1 py-0.5 text-left transition hover:bg-fill-3 active:scale-[0.97] ${
                              isSelected
                                ? 'bg-accent text-white'
                                : seenTok
                                  ? 'text-label'
                                  : inDict
                                    ? 'bg-accent-soft/80 font-medium text-label underline decoration-accent/55 decoration-2 underline-offset-4'
                                    : 'bg-warning/15 font-medium text-label underline decoration-warning/60 decoration-2 underline-offset-4'
                            }`}
                          >
                            {tok.surface}
                          </button>
                          {tok.punct && <span className="text-label">{tok.punct}</span>}
                        </span>
                      )
                    })}
                  </p>
                  {translationUnlocked && showSentenceDe && (
                    <p className="mt-1 text-sm text-label-2">{sentence.de}</p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </Card>

      {/* Leiste unten: Neue Vokabeln & Grammatik-Badges */}
      <Card className="space-y-4">
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-label">Vokabeln dieser Geschichte</h2>
            <span className="text-xs text-label-2">
              {notSeenVocabCount} von {story.vocab.length} neu
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {story.vocab.map((v, i) => {
              const known = isKnownLemma(v.lemma || v.ko, seenSet)
              return (
                <button
                  key={`${v.lemma}-${i}`}
                  type="button"
                  onClick={() => speak(v.ko)}
                  title={`${v.ko} vorlesen`}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition hover:border-accent/40 active:scale-[0.98] ${
                    known
                      ? 'border-separator bg-surface-2 text-label-2'
                      : 'border-accent/25 bg-accent-soft text-label'
                  }`}
                >
                  <Volume2 size={12} className={known ? 'text-label-3' : 'text-accent'} />
                  <span className="font-ko font-semibold" lang="ko">
                    {v.ko}
                  </span>
                  <span className="text-label-2">· {v.de}</span>
                  {known && <Check size={12} className="text-success" />}
                </button>
              )
            })}
          </div>
        </div>

        <div className="border-t border-separator pt-3.5">
          <h2 className="mb-2 text-sm font-bold text-label">Grammatik-Regeln</h2>
          <div className="flex flex-wrap gap-2">
            {story.grammar.map((rule) => (
              <button
                key={rule.id}
                type="button"
                onClick={() => setActiveGrammar(rule)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-accent/25 bg-accent-soft px-3 py-1 text-xs font-semibold text-accent transition hover:brightness-95 active:scale-[0.98]"
              >
                {rule.title}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Gesperrte / freigeschaltete Vollübersetzung */}
      <Card>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {translationUnlocked ? (
              <Unlock size={17} className="text-success" />
            ) : (
              <Lock size={17} className="text-label-3" />
            )}
            <h2 className="text-base font-bold text-label">Deutsche Vollübersetzung</h2>
          </div>
          <Badge tone={translationUnlocked ? 'success' : 'neutral'}>
            {translationUnlocked ? 'Freigeschaltet' : 'Gesperrt'}
          </Badge>
        </div>

        {translationUnlocked ? (
          <p className="mt-3 text-sm leading-relaxed text-label">{story.translation}</p>
        ) : (
          <p className="mt-2 text-sm text-label-2">
            Beantworte mindestens 2 von 3 Fragen im Verständnisquiz richtig, um die komplette deutsche Übersetzung freizuschalten.
          </p>
        )}
      </Card>

      {/* 3-Fragen-Verständnisquiz */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-label">Verständnisquiz (3 Fragen)</h2>
            <p className="text-xs text-label-2">Ab 2/3 richtigen Antworten gilt die Geschichte als bestanden.</p>
          </div>
          {allAnswered && (
            <Badge tone={quizPassedNow ? 'success' : 'warning'}>
              {quizScore} / {quizTotal} richtig
            </Badge>
          )}
        </div>

        <div className="space-y-4">
          {story.quiz.map((q, qIdx) => {
            const chosen = answers[qIdx]
            const answered = chosen !== undefined
            const correct = chosen === q.answerIndex
            return (
              <div key={`${story.id}-q-${qIdx}`} className="rounded-2xl border border-separator bg-surface-2/40 p-3.5">
                <p className="text-sm font-semibold text-label">
                  {qIdx + 1}. {q.question}
                </p>

                <div className="mt-2.5 grid gap-2">
                  {q.options.map((opt, optIdx) => {
                    const isChosen = chosen === optIdx
                    const isRightOpt = optIdx === q.answerIndex
                    let cls = 'border-separator bg-surface text-label hover:border-accent/50'
                    if (answered) {
                      if (isRightOpt) cls = 'border-success bg-success/10 text-label font-semibold'
                      else if (isChosen) cls = 'border-danger bg-danger/10 text-label'
                      else cls = 'border-separator bg-surface/60 text-label-2 opacity-75'
                    }
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={answered}
                        onClick={() => handleSelectAnswer(qIdx, optIdx)}
                        className={`flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left text-sm transition ${cls}`}
                      >
                        <span>{opt}</span>
                        {answered && isRightOpt && <CheckCircle2 size={16} className="shrink-0 text-success" />}
                        {answered && isChosen && !isRightOpt && <XCircle size={16} className="shrink-0 text-danger" />}
                      </button>
                    )
                  })}
                </div>

                {answered && (
                  <p className={`mt-2.5 text-xs font-medium ${correct ? 'text-success' : 'text-danger'}`}>
                    {q.feedback}
                  </p>
                )}
              </div>
            )
          })}
        </div>

        {/* Auswertung + Angebot „Neue Wörter ins Wörterbuch (Auswahl)“ */}
        {allAnswered && (
          <div className="space-y-4 border-t border-separator pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-label">
                {quizPassedNow
                  ? 'Super! Quiz bestanden – Vollübersetzung & Lernbibliothek sind freigeschaltet.'
                  : 'Knapp daneben – lies den Text noch einmal und probiere das Quiz erneut (mind. 2/3 nötig).'}
              </p>
              <Button variant="secondary" size="sm" onClick={handleResetQuiz}>
                <RotateCcw size={14} /> Quiz wiederholen
              </Button>
            </div>

            {quizPassedNow && (
              <div className="rounded-2xl border border-separator bg-surface-2/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-label">Neue Wörter ins Wörterbuch (Auswahl)</h3>
                    <p className="text-xs text-label-2">
                      Ausgewählte Wörter landen direkt in deinem Wörterbuch & FSRS-Lernplan.
                    </p>
                  </div>
                  <Button variant="plain" size="sm" onClick={onOpenLibrary}>
                    <BookMarked size={15} /> Zur Lernbibliothek
                  </Button>
                </div>

                {unknownVocab.length > 0 ? (
                  <>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {unknownVocab.map((v) => {
                        const key = v.lemma || v.ko
                        const checked = !!selectedNewWords[key]
                        return (
                          <label
                            key={key}
                            className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-separator bg-surface px-3 py-2 text-sm"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setSelectedNewWords((prev) => ({ ...prev, [key]: e.target.checked }))
                              }
                              className="h-4 w-4 accent-[var(--color-accent)]"
                            />
                            <span className="font-ko font-semibold text-label" lang="ko">
                              {v.ko}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-xs text-label-2">{v.de}</span>
                            <Badge tone="neutral">{v.pos}</Badge>
                          </label>
                        )
                      })}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={selectedCount === 0}
                        onClick={handleAddSelectedVocab}
                      >
                        <Plus size={15} /> Ausgewählte übernehmen ({selectedCount})
                      </Button>
                      {addedNotice !== null && (
                        <span className="text-xs font-semibold text-success">
                          {addedNotice} {addedNotice === 1 ? 'Wort' : 'Wörter'} ins Wörterbuch übernommen!
                        </span>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="mt-2.5 text-xs font-medium text-success">
                    Alle Vokabeln dieser Geschichte sind bereits in deinem Wörterbuch!
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Wiederverwendbares Wort-Popover */}
      <WordPopover
        token={popover?.token ?? null}
        anchor={popover?.anchor ?? null}
        example={popover?.example}
        tag={`#${story.topic}`}
        grammarRules={story.grammar}
        onSelectGrammar={(rule) => {
          setPopover(null)
          setActiveGrammar(rule)
        }}
        onClose={() => setPopover(null)}
      />

      {/* Grammatik-Detail-Sheet */}
      <Sheet
        open={!!activeGrammar}
        onClose={() => setActiveGrammar(null)}
        title={activeGrammar?.title ?? 'Grammatikregel'}
      >
        {activeGrammar && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-accent/25 bg-accent-soft p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-accent">Bildungsformel</p>
              <p className="font-ko mt-1 text-base font-bold text-label" lang="ko">
                {activeGrammar.formula}
              </p>
            </div>

            <p className="text-sm leading-relaxed text-label">{activeGrammar.explanation}</p>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-label-2">Beispiele</p>
              {activeGrammar.examples.map((ex, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-3 rounded-xl border border-separator bg-surface-2/60 p-3"
                >
                  <div className="min-w-0">
                    <p className="font-ko text-base font-semibold text-label" lang="ko">
                      {ex.ko}
                    </p>
                    <p className="text-xs text-label-2">{ex.de}</p>
                  </div>
                  <IconButton label="Beispiel vorlesen" variant="secondary" onClick={() => speakSentence(ex.ko, 'ko')}>
                    <Volume2 size={16} />
                  </IconButton>
                </div>
              ))}
            </div>
          </div>
        )}
      </Sheet>
    </div>
  )
}
