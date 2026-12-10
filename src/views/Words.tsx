import { useMemo, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  BookMarked,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDashed,
  FileDown,
  Folder as FolderIcon,
  FolderInput,
  FolderPlus,
  GraduationCap,
  Loader2,
  PackagePlus,
  Pencil,
  Plus,
  ScanText,
  Search,
  ShieldCheck,
  Tag,
  Trash2,
  Volume2,
  X,
} from 'lucide-react'
import { FolderTree, NO_FOLDER, flatTree } from '../components/dictionary/FolderTree'
import { HygienePanel, loadKeptDuplicates } from '../components/dictionary/HygienePanel'
import { PdfExportSheet } from '../components/dictionary/PdfExportSheet'
import { StarterPackDialog } from '../components/dictionary/StarterPackDialog'
import { ScanHost, openScanner, useScanState } from '../components/ScanHost'
import { useToast } from '../components/Toasts'
import { Badge, Button, Card, EmptyState, IconButton, List, ListRow, PageHeader, Sheet, Toggle, useConfirm } from '../components/ui'
import { WordCard } from '../components/WordCard'
import { checkDictHygiene } from '../lib/dictHygiene'
import {
  canAddSubfolder,
  chapterTagSuggestions,
  countWords,
  descendantIds,
  effectiveFolder,
  folderPath,
  pausedFolderIds,
  sortFolders,
} from '../lib/folders'
import { navigate } from '../lib/route'
import { findDictDuplicates } from '../lib/scanDuplicates'
import { setPendingLearn } from '../lib/selection'
import { playSound } from '../lib/sounds'
import { speakWord } from '../lib/speech'
import { WEAK_FOLDER, WEAK_FOLDER_NAME, weakWordIds } from '../lib/srs'
import { getItem, setItem } from '../lib/storage'
import { isSeen } from '../lib/seen'
import { useApp } from '../store'
import { WORD_TYPE_LABELS, type Folder, type WordItem } from '../types'

type Sort = 'new' | 'old' | 'alpha' | 'errors'

const KEPT_DUP_KEY = 'hangul-studio:dup-kept'
const K_CHAPTER_OFFER = 'hangul-studio:chapter-offer-done'

const errorRate = (w: WordItem) => {
  const t = w.stats.correctCount + w.stats.wrongCount
  return t ? w.stats.wrongCount / t : -1
}

export function Words() {
  const {
    words,
    settings,
    folders,
    reviewLog,
    deleteWord,
    addFolder,
    renameFolder,
    setFolderPaused,
    deleteFolder,
    moveWords,
    addTagToWords,
    convertChapterTags,
    markWordsSeen,
  } = useApp()
  const confirm = useConfirm()
  const toast = useToast()
  const scan = useScanState()

  const folderIds = useMemo(() => new Set(folders.map((f) => f.id)), [folders])
  // Aktive Ansicht im Wörterbuch: '' = Alle, 'ohne' = Ohne Ordner, WEAK_FOLDER = Noch unsicher, sonst Ordner-ID
  const [rawPlace, setRawPlace] = useState('')
  const place =
    rawPlace === NO_FOLDER || rawPlace === WEAK_FOLDER || (rawPlace && folderIds.has(rawPlace))
      ? rawPlace
      : ''
  const current = place && place !== NO_FOLDER && place !== WEAK_FOLDER ? folders.find((f) => f.id === place) ?? null : null
  const path = useMemo(() => folderPath(folders, current?.id ?? null), [folders, current])

  // Suche, Filter, Sortierung
  const [q, setQ] = useState('')
  const [tag, setTag] = useState('')
  const [sort, setSort] = useState<Sort>('new')

  // Multi-Select
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [moveSheet, setMoveSheet] = useState(false)
  const [tagSheet, setTagSheet] = useState<string | null>(null)

  // Dialoge
  const [cardTarget, setCardTarget] = useState<{ mode: 'view' | 'new'; wordId?: string } | null>(null)
  const [starterOpen, setStarterOpen] = useState(false)
  const [hygieneOpen, setHygieneOpen] = useState(false)
  const [hygieneBannerHidden, setHygieneBannerHidden] = useState(false)
  const [pdfOpen, setPdfOpen] = useState(false)
  const [nameSheet, setNameSheet] = useState<{
    mode: 'new' | 'rename'
    parentId: string | null
    id?: string
    name: string
  } | null>(null)
  const [deleteSheet, setDeleteSheet] = useState<Folder | null>(null)
  const [offerDone, setOfferDone] = useState(() => getItem<boolean>(K_CHAPTER_OFFER, false))

  // Dubletten & Hygiene-Zähler
  const [keptDuplicates, setKeptDuplicates] = useState<Set<string>>(loadKeptDuplicates)
  const keepDuplicates = (keys: string[]) => {
    setKeptDuplicates((prev) => {
      const next = new Set([...prev, ...keys])
      try {
        localStorage.setItem(KEPT_DUP_KEY, JSON.stringify([...next]))
      } catch {
        /* privat */
      }
      return next
    })
  }

  const weak = useMemo(() => weakWordIds(reviewLog, words), [reviewLog, words])
  const counts = useMemo(() => countWords(folders, words), [folders, words])
  const paused = useMemo(() => pausedFolderIds(folders), [folders])
  const noFolderCount = useMemo(() => words.filter((w) => !effectiveFolder(w, folderIds)).length, [words, folderIds])
  const childFolders = useMemo(
    () =>
      place === NO_FOLDER || place === WEAK_FOLDER
        ? []
        : sortFolders(folders.filter((f) => f.parentId === (current?.id ?? null))),
    [folders, current, place],
  )
  const chapterTags = useMemo(() => chapterTagSuggestions(words, folderIds), [words, folderIds])

  const hygieneSuggestions = useMemo(() => checkDictHygiene(words), [words])
  const dupGroups = useMemo(
    () =>
      findDictDuplicates(
        words.map((w) => ({ id: w.id, source: 'dict' as const, korean: w.korean, german: w.german })),
      ).filter((g) => !keptDuplicates.has(g.key)),
    [words, keptDuplicates],
  )
  const totalHygieneIssues = hygieneSuggestions.length + dupGroups.length

  const tags = useMemo(() => [...new Set(words.flatMap((w) => w.tags))].sort(), [words])

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    const inPlace = (w: WordItem) => {
      const f = effectiveFolder(w, folderIds)
      if (place === '') return true
      if (place === NO_FOLDER) return f === null
      if (place === WEAK_FOLDER) return weak.has(w.id)
      return f === place
    }
    const filtered = words.filter(
      (w) =>
        inPlace(w) &&
        (!tag || w.tags.includes(tag)) &&
        (!s ||
          w.korean.toLowerCase().includes(s) ||
          w.german.toLowerCase().includes(s) ||
          (w.pronunciation?.toLowerCase().includes(s) ?? false) ||
          w.tags.some((t) => t.toLowerCase().includes(s))),
    )
    return filtered.sort((a, b) => {
      if (sort === 'new') return b.createdAt - a.createdAt
      if (sort === 'old') return a.createdAt - b.createdAt
      if (sort === 'alpha') return a.korean.localeCompare(b.korean, 'ko')
      return errorRate(b) - errorRate(a) || b.stats.wrongCount - a.stats.wrongCount
    })
  }, [words, q, tag, sort, place, folderIds, weak])

  const folderName = (w: WordItem) => {
    const id = effectiveFolder(w, folderIds)
    return id ? folderPath(folders, id).map((f) => f.name).join(' › ') : ''
  }

  const goPlace = (to: string) => {
    setSelecting(false)
    setSelected(new Set())
    setQ('')
    setRawPlace(to)
  }

  const toggleSelect = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const allSelected = list.length > 0 && list.every((w) => selected.has(w.id))

  const deleteSelected = async () => {
    const ids = [...selected]
    if (!ids.length) return
    const ok = await confirm({
      title: ids.length === 1 ? '1 Wort löschen?' : `${ids.length} Wörter löschen?`,
      message: 'Die ausgewählten Wörter und ihr Lernstand werden dauerhaft entfernt.',
      confirmLabel: 'Löschen',
      destructive: true,
    })
    if (!ok) return
    ids.forEach((id) => deleteWord(id))
    setSelecting(false)
    setSelected(new Set())
    playSound('success')
    toast.show({
      kind: 'success',
      key: 'words-delete-multi',
      title: `${ids.length} ${ids.length === 1 ? 'Wort' : 'Wörter'} gelöscht`,
    })
  }

  const submitName = () => {
    if (!nameSheet || !nameSheet.name.trim()) return
    if (nameSheet.mode === 'rename' && nameSheet.id) {
      renameFolder(nameSheet.id, nameSheet.name)
      toast.show({ kind: 'success', title: 'Ordner umbenannt', duration: 2500 })
    } else {
      const createdId = addFolder(nameSheet.name, nameSheet.parentId)
      if (!createdId) {
        toast.show({ kind: 'warning', title: 'Maximal 3 Ordnerebenen möglich' })
      } else {
        toast.show({ kind: 'success', title: `Ordner „${nameSheet.name.trim()}“ angelegt`, duration: 2500 })
      }
    }
    setNameSheet(null)
  }

  const askDeleteFolder = async (f: Folder) => {
    if ((counts.get(f.id) ?? 0) === 0) {
      const hasSub = folders.some((x) => x.parentId === f.id)
      const ok = await confirm({
        title: `„${f.name}“ löschen?`,
        message: hasSub ? 'Der Ordner und seine leeren Unterordner werden gelöscht.' : 'Der Ordner ist leer.',
        confirmLabel: 'Löschen',
        destructive: true,
      })
      if (ok) {
        deleteFolder(f.id, 'move')
        if (place === f.id) goPlace(f.parentId ?? '')
        toast.show({ kind: 'success', title: `Ordner „${f.name}“ gelöscht`, duration: 2500 })
      }
    } else {
      setDeleteSheet(f)
    }
  }

  const convertChapters = () => {
    const n = convertChapterTags()
    setItem(K_CHAPTER_OFFER, true)
    setOfferDone(true)
    playSound('success')
    toast.show({
      kind: 'success',
      title: 'Kapitel-Ordner erstellt',
      text: `${n} Wörter in ${chapterTags.size} Ordner einsortiert.`,
    })
  }

  const activeWord = useMemo(
    () => (cardTarget?.mode === 'view' && cardTarget.wordId ? words.find((w) => w.id === cardTarget.wordId) ?? null : null),
    [cardTarget, words],
  )

  const title =
    place === NO_FOLDER ? 'Ohne Ordner' : place === WEAK_FOLDER ? WEAK_FOLDER_NAME : current ? current.name : 'Wörter'
  const backTo = path.length > 1 ? path[path.length - 2] : null
  const canSub = current ? canAddSubfolder(folders, current.id) : place === ''

  return (
    <div className="mx-auto w-full max-w-6xl pb-24">
      {/* Hintergrund-Scanner-Host auf Tab-Ebene */}
      <ScanHost />

      {place !== '' && (
        <button
          type="button"
          className="-ml-2 mb-1 inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-sm font-semibold text-accent transition hover:bg-fill-4 lg:hidden"
          onClick={() => goPlace(backTo?.id ?? '')}
        >
          <ChevronLeft size={18} /> {backTo?.name ?? 'Alle Wörter'}
        </button>
      )}

      <PageHeader
        title={title}
        subtitle={`${words.length} ${words.length === 1 ? 'Wort' : 'Wörter'}${folders.length ? ` · ${folders.length} Ordner` : ''}`}
        right={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => setStarterOpen(true)} title="A1-Starter-Paket importieren">
              <PackagePlus size={16} /> <span className="hidden sm:inline">Starter-Paket</span>
            </Button>
            <Button variant="secondary" onClick={() => openScanner(current?.id ?? null)} title="Datei scannen">
              <ScanText size={16} /> <span className="hidden sm:inline">Scannen</span>
            </Button>
            <Button variant="secondary" onClick={() => setHygieneOpen(true)} title="Hygiene & Dubletten prüfen">
              <ShieldCheck size={16} />
              <span className="hidden sm:inline">Hygiene</span>
              {totalHygieneIssues > 0 && <Badge tone="warning">{totalHygieneIssues}</Badge>}
            </Button>
            <Button
              variant="secondary"
              disabled={words.length === 0}
              onClick={() => setPdfOpen(true)}
              title="Als PDF exportieren"
            >
              <FileDown size={16} /> <span className="hidden md:inline">PDF</span>
            </Button>
            <Button variant="primary" onClick={() => setCardTarget({ mode: 'new' })}>
              <Plus size={16} /> Neues Wort
            </Button>
          </div>
        }
      />

      {/* Laufender oder wartender Hintergrund-Scan */}
      {!scan.open && (scan.busy || scan.pending > 0) && (
        <button
          type="button"
          onClick={() => openScanner()}
          className="mb-4 flex min-h-14 w-full items-center gap-3 rounded-2xl border border-accent/35 bg-accent-soft/60 px-4 py-3 text-left transition hover:brightness-95"
        >
          {scan.busy ? (
            <Loader2 size={18} className="shrink-0 animate-spin text-accent" />
          ) : (
            <ScanText size={18} className="shrink-0 text-accent" />
          )}
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-label">
              {scan.busy ? 'Datei wird gescannt …' : 'Neu eingescannt'}
            </span>
            <span className="block text-xs text-label-2">
              {scan.busy
                ? 'Läuft im Hintergrund – du kannst weiterarbeiten.'
                : `${scan.pending} ${scan.pending === 1 ? 'Wort wartet' : 'Wörter warten'} auf deine Prüfung.`}
            </span>
          </span>
          <span className="shrink-0 text-sm font-semibold text-accent">Ansehen</span>
        </button>
      )}

      {/* Leerer Zustand mit Angebot für das Starter-Paket */}
      {words.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BookMarked size={26} />}
            badge={<Badge tone="accent">Noch keine Wörter</Badge>}
            title="Starte mit deinem Wortschatz"
            description="Lade mit einem Klick die bereinigten A1-Starter-Pakete (Woche 1–14), scanne deine eigenen Kursunterlagen oder lege einzelne Wörter direkt an."
            action={
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Button variant="primary" onClick={() => setStarterOpen(true)}>
                  <PackagePlus size={17} /> A1-Starter-Paket importieren
                </Button>
                <Button variant="secondary" onClick={() => openScanner(null)}>
                  <ScanText size={17} /> Datei oder Foto scannen
                </Button>
                <Button variant="secondary" onClick={() => setCardTarget({ mode: 'new' })}>
                  <Plus size={17} /> Wort manuell anlegen
                </Button>
              </div>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[290px_minmax(0,1fr)] lg:items-start">
          {/* Desktop-Sidebar: 3-Ebenen-Ordnerbaum */}
          <aside className="hidden lg:block lg:sticky lg:top-6">
            <FolderTree
              folders={folders}
              place={place}
              onSelectPlace={goPlace}
              counts={counts}
              totalWords={words.length}
              noFolderCount={noFolderCount}
              weakCount={weak.size}
              pausedIds={paused}
              onTogglePaused={setFolderPaused}
              onCreateFolder={(parentId) => setNameSheet({ mode: 'new', parentId, name: '' })}
              onRenameFolder={(f) => setNameSheet({ mode: 'rename', parentId: f.parentId, id: f.id, name: f.name })}
              onDeleteFolder={(f) => void askDeleteFolder(f)}
            />
          </aside>

          <div className="min-w-0 space-y-5">
            {/* Kompaktes Hygiene-Angebot auf der Übersicht */}
            {place === '' && totalHygieneIssues > 0 && !hygieneBannerHidden && (
              <Card className="flex flex-wrap items-center justify-between gap-3 border-warning/35 bg-warning/10">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <AlertTriangle size={20} className="mt-0.5 shrink-0 text-warning" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-label">
                      {totalHygieneIssues === 1
                        ? '1 Qualitäts-Hinweis im Wörterbuch'
                        : `${totalHygieneIssues} Qualitäts-Hinweise im Wörterbuch`}
                    </p>
                    <p className="text-xs text-label-2">
                      {hygieneSuggestions.length > 0 && `${hygieneSuggestions.length} Tippfehler/Grundform-Hinweise`}
                      {hygieneSuggestions.length > 0 && dupGroups.length > 0 && ' · '}
                      {dupGroups.length > 0 && `${dupGroups.length} Dubletten-Gruppen`}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button variant="primary" size="sm" onClick={() => setHygieneOpen(true)}>
                    Prüfen & beheben
                  </Button>
                  <IconButton label="Hinweis ausblenden" variant="plain" onClick={() => setHygieneBannerHidden(true)}>
                    <X size={16} />
                  </IconButton>
                </div>
              </Card>
            )}

            {/* Einmaliges Angebot: Kapitel-Tags in Ordner umwandeln */}
            {place === '' && !offerDone && chapterTags.size > 0 && (
              <Card className="space-y-3">
                <p className="flex items-center gap-2 text-sm font-semibold text-label">
                  <FolderInput size={17} className="text-accent" /> Kapitel-Tags als Ordner anlegen?
                </p>
                <p className="text-xs text-label-2">
                  Gefundene Kapitel-Tags:{' '}
                  {[...chapterTags.entries()]
                    .sort(([a], [b]) => a.localeCompare(b, 'de', { numeric: true }))
                    .map(([n, c]) => `${n} (${c})`)
                    .join(', ')}
                  . Alle übrigen Tags bleiben erhalten.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" size="sm" onClick={convertChapters}>
                    In Ordner umwandeln
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setItem(K_CHAPTER_OFFER, true)
                      setOfferDone(true)
                    }}
                  >
                    Nein, danke
                  </Button>
                </div>
              </Card>
            )}

            {/* Aktiver Ordner: Pfad, Aktiv-lernen-Toggle, Aktionen */}
            {current && (
              <Card className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs text-label-2">
                      {path.map((f) => f.name).join(' › ')}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {canSub && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setNameSheet({ mode: 'new', parentId: current.id, name: '' })}
                      >
                        <FolderPlus size={15} /> Unterordner
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        setNameSheet({ mode: 'rename', parentId: current.parentId, id: current.id, name: current.name })
                      }
                    >
                      <Pencil size={15} /> Umbenennen
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="text-danger"
                      onClick={() => void askDeleteFolder(current)}
                    >
                      <Trash2 size={15} /> Löschen
                    </Button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-2/60 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-label">Aktiv lernen</p>
                    <p className="text-xs text-label-2">
                      {current.paused
                        ? 'Pausiert: Smart-Modus lässt Wörter dieses Ordners aus.'
                        : paused.has(current.id)
                          ? 'Ein übergeordneter Ordner ist pausiert – dessen Schalter gilt auch hier.'
                          : 'Smart-Modus wählt Wörter aus diesem Ordner zum Üben aus.'}
                    </p>
                  </div>
                  <Toggle
                    checked={!paused.has(current.id)}
                    disabled={!current.paused && paused.has(current.id)}
                    onChange={(on) => setFolderPaused(current.id, !on)}
                    label="Aktiv lernen"
                  />
                </div>

                {(() => {
                  // Gesehen-Regel: nur gelernte Wörter kommen in Abfragen, Geschichten und Calls
                  const ids = new Set(descendantIds(folders, current.id))
                  const inFolder = words.filter((w) => w.folderId && ids.has(w.folderId))
                  const unseen = inFolder.filter((w) => !isSeen(w))
                  if (!inFolder.length) return null
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-2/60 px-3.5 py-2.5">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-label">
                          Gelernt: {inFolder.length - unseen.length} von {inFolder.length}
                        </p>
                        <p className="text-xs text-label-2">
                          {unseen.length
                            ? 'Abfragen, Geschichten und Calls nutzen nur gelernte Wörter. Neue kommen über „Neue Wörter lernen“ dazu.'
                            : 'Alle Wörter dieses Ordners zählen als gelernt.'}
                        </p>
                      </div>
                      {unseen.length > 0 && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={async () => {
                            const ok = await confirm({
                              title: 'Alle als gesehen markieren?',
                              message: `${unseen.length} Wörter aus „${current.name}“ zählen dann als gelernt und kommen sofort in Quiz, Wiederholungen, Geschichten und Calls vor.`,
                              confirmLabel: 'Als gesehen markieren',
                              cancelLabel: 'Abbrechen',
                            })
                            if (!ok) return
                            const n = markWordsSeen(unseen.map((w) => w.id))
                            toast.show({ kind: 'success', title: `${n} Wörter als gesehen markiert` })
                          }}
                        >
                          Alle als gesehen markieren
                        </Button>
                      )}
                    </div>
                  )
                })()}
              </Card>
            )}

            {/* Automatischer Ordner „Noch unsicher“ */}
            {place === WEAK_FOLDER && (
              <Card className="space-y-3">
                <p className="text-sm text-label-2">
                  Hier landen automatisch die Wörter, die du im Quiz falsch hattest. Sobald du ein Wort an 3 verschiedenen Tagen Deutsch → Koreanisch ohne Hilfe richtig hattest, verschwindet es wieder.
                </p>
                {list.length > 0 && (
                  <Button
                    variant="primary"
                    onClick={() => {
                      setPendingLearn(list.map((w) => w.id))
                      navigate('/lernen/frei')
                    }}
                  >
                    <GraduationCap size={16} /> {list.length} {list.length === 1 ? 'Wort' : 'Wörter'} üben
                  </Button>
                )}
              </Card>
            )}

            {/* Mobile Ordner-Navigation (< lg) */}
            <div className="lg:hidden">
              {(childFolders.length > 0 || place === '') && (
                <section className="mb-2">
                  <div className="mb-1.5 flex items-center justify-between px-2">
                    <h2 className="text-xs font-semibold uppercase tracking-wide text-label-2">
                      {current ? 'Unterordner' : 'Ordner'}
                    </h2>
                    {canSub && (
                      <Button
                        variant="plain"
                        size="sm"
                        onClick={() => setNameSheet({ mode: 'new', parentId: current?.id ?? null, name: '' })}
                      >
                        <FolderPlus size={15} /> {current ? 'Unterordner' : 'Neuer Ordner'}
                      </Button>
                    )}
                  </div>

                  <List>
                    {place === '' && weak.size > 0 && (
                      <ListRow
                        icon={<AlertCircle size={17} />}
                        iconColor="var(--color-warning)"
                        title={WEAK_FOLDER_NAME}
                        subtitle="Automatisch: im Quiz falsch, noch nicht sicher"
                        value={weak.size}
                        onClick={() => goPlace(WEAK_FOLDER)}
                      />
                    )}
                    {childFolders.map((f) => {
                      const isPaused = paused.has(f.id)
                      const isParentPaused = !f.paused && isPaused
                      return (
                        <div key={f.id} className="flex items-center pr-2">
                          <div className="min-w-0 flex-1">
                            <ListRow
                              icon={<FolderIcon size={17} />}
                              iconColor={isPaused ? 'var(--color-label-3)' : 'var(--color-accent)'}
                              title={f.name}
                              subtitle={isPaused ? 'Pausiert – nicht im Smart-Modus' : undefined}
                              value={counts.get(f.id) ?? 0}
                              onClick={() => goPlace(f.id)}
                            />
                          </div>
                          <Toggle
                            checked={!isPaused}
                            disabled={isParentPaused}
                            onChange={(on) => setFolderPaused(f.id, !on)}
                            label={`Aktiv lernen für ${f.name}`}
                          />
                        </div>
                      )
                    })}
                    {place === '' && (
                      <ListRow
                        icon={<CircleDashed size={17} />}
                        iconColor="var(--color-label-3)"
                        title="Ohne Ordner"
                        value={noFolderCount}
                        onClick={() => goPlace(NO_FOLDER)}
                      />
                    )}
                  </List>
                </section>
              )}
            </div>

            {/* Suche, Tag-Filter & Sortierung */}
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <div className="relative col-span-2 sm:flex-1">
                <Search
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-label-2"
                />
                <input
                  type="search"
                  aria-label="Wörter durchsuchen"
                  className="input pl-10 pr-10"
                  placeholder={place === '' ? 'Hangul oder Deutsch suchen …' : 'In diesem Ordner suchen …'}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
                {q && (
                  <button
                    type="button"
                    aria-label="Suche leeren"
                    onClick={() => setQ('')}
                    className="tap-target absolute right-1 top-1/2 grid -translate-y-1/2 place-items-center rounded-full text-label-2 hover:text-label"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              <select
                aria-label="Nach Tag filtern"
                className="input min-w-0 sm:!w-auto"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
              >
                <option value="">Alle Tags</option>
                {tags.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              <select
                aria-label="Sortierung"
                className="input min-w-0 sm:!w-auto"
                value={sort}
                onChange={(e) => setSort(e.target.value as Sort)}
              >
                <option value="new">Neueste zuerst</option>
                <option value="old">Älteste zuerst</option>
                <option value="alpha">Alphabetisch (한글)</option>
                <option value="errors">Höchste Fehlerquote</option>
              </select>
            </div>

            {/* Kopfzeile Wortliste + Multi-Select-Schalter */}
            <div className="flex items-center justify-between px-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-label-2">
                {place === '' ? 'Alle Wörter' : 'Wörter'} ({list.length})
              </h2>
              {list.length > 0 && (
                <Button
                  variant="plain"
                  size="sm"
                  onClick={() => {
                    setSelecting((s) => !s)
                    setSelected(new Set())
                  }}
                >
                  {selecting ? 'Fertig' : 'Auswählen'}
                </Button>
              )}
            </div>

            {/* Wortliste */}
            <div className="card divide-y divide-separator overflow-hidden">
              {list.length === 0 ? (
                <p className="p-6 text-center text-sm text-label-2">
                  {q || tag ? 'Keine passenden Wörter gefunden.' : 'In dieser Ansicht liegen noch keine Wörter.'}
                </p>
              ) : (
                list.map((w) => {
                  const rate = errorRate(w)
                  const on = selected.has(w.id)
                  const fname = place === '' ? folderName(w) : ''
                  return (
                    <div key={w.id} className={`flex items-center transition ${on ? 'bg-accent-soft/60' : ''}`}>
                      <button
                        type="button"
                        className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2.5 pl-4 pr-2 text-left transition hover:bg-fill-4 active:bg-fill-3"
                        onClick={() =>
                          selecting ? toggleSelect(w.id) : setCardTarget({ mode: 'view', wordId: w.id })
                        }
                        aria-label={
                          selecting
                            ? `${w.korean} ${on ? 'abwählen' : 'auswählen'}`
                            : `${w.korean}, ${w.german} – Details öffnen`
                        }
                        aria-pressed={selecting ? on : undefined}
                      >
                        {selecting && (
                          <span
                            className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition ${
                              on ? 'border-accent bg-accent text-white' : 'border-label-3'
                            }`}
                            aria-hidden
                          >
                            {on && <Check size={14} strokeWidth={3} />}
                          </span>
                        )}

                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-baseline gap-x-2">
                            <span lang="ko" className="font-ko text-lg font-semibold text-label">
                              {w.korean}
                            </span>
                            {w.pronunciation && (
                              <span lang="ko" className="font-ko text-xs font-medium text-accent">
                                {w.pronunciation}
                              </span>
                            )}
                            <span className="text-sm text-label-2">{w.german}</span>
                          </span>

                          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-label-2">
                            <span className="font-medium">{WORD_TYPE_LABELS[w.wordType]}</span>
                            {fname && (
                              <span className="inline-flex items-center gap-1 text-label-3">
                                <FolderIcon size={11} /> {fname}
                              </span>
                            )}
                            {w.tags.slice(0, 3).map((t) => (
                              <span key={t} className="text-label-3">
                                {t}
                              </span>
                            ))}
                            {rate >= 0 && (
                              <span className={`tabular-nums ${rate > 0.4 ? 'font-semibold text-danger' : ''}`}>
                                · {Math.round(rate * 100)} % Fehler
                              </span>
                            )}
                            {!w.german.trim() && <Badge tone="danger">Übersetzung fehlt</Badge>}
                            {w.needsReview && w.german.trim() && <Badge tone="warning">bitte prüfen</Badge>}
                          </span>
                        </span>

                        {!selecting && <ChevronRight size={18} className="shrink-0 text-label-3" />}
                      </button>

                      {!selecting && (
                        <div className="pr-2">
                          <IconButton
                            label={`${w.korean} vorlesen`}
                            variant="plain"
                            className="text-accent hover:bg-accent-soft"
                            onClick={() => speakWord(w, settings.speechMode)}
                          >
                            <Volume2 size={20} />
                          </IconButton>
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Schwebende Aktionsleiste im Multi-Select-Modus */}
      {selecting && (
        <div className="glass sheet-up fixed inset-x-3 bottom-[calc(var(--tabbar-space)+0.5rem)] z-40 mx-auto flex max-w-xl items-center gap-2 rounded-full p-1.5 md:bottom-5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setSelected(allSelected ? new Set() : new Set(list.map((w) => w.id)))}
          >
            {allSelected ? 'Keine' : 'Alle'}
          </Button>
          <span className="tabular-nums flex-1 px-1 text-sm font-semibold text-label" aria-live="polite">
            {selected.size} ausgewählt
          </span>
          <Button variant="secondary" size="sm" disabled={!selected.size} onClick={() => setMoveSheet(true)}>
            <FolderInput size={16} /> <span className="hidden sm:inline">Verschieben</span>
          </Button>
          <Button variant="secondary" size="sm" disabled={!selected.size} onClick={() => setTagSheet('')}>
            <Tag size={16} /> <span className="hidden sm:inline">Tag</span>
          </Button>
          <Button
            variant="destructive"
            size="sm"
            disabled={!selected.size}
            onClick={() => void deleteSelected()}
            aria-label="Ausgewählte Wörter löschen"
          >
            <Trash2 size={16} /> <span className="hidden sm:inline">Löschen</span>
          </Button>
        </div>
      )}

      {/* Multi-Select: Verschieben */}
      <Sheet
        open={moveSheet}
        onClose={() => setMoveSheet(false)}
        title={`${selected.size} ${selected.size === 1 ? 'Wort' : 'Wörter'} verschieben`}
      >
        <div className="space-y-3">
          <List>
            <ListRow
              icon={<CircleDashed size={17} />}
              iconColor="var(--color-label-3)"
              title="Ohne Ordner"
              onClick={() => {
                const count = selected.size
                moveWords([...selected], null)
                setMoveSheet(false)
                setSelecting(false)
                setSelected(new Set())
                playSound('success')
                toast.show({ kind: 'success', title: `${count} Wörter nach „Ohne Ordner“ verschoben`, duration: 2500 })
              }}
            />
            {flatTree(folders).map(({ f, depth }) => (
              <ListRow
                key={f.id}
                icon={<FolderIcon size={17} />}
                iconColor="var(--color-accent)"
                title={<span style={{ paddingLeft: depth * 16 }}>{f.name}</span>}
                value={counts.get(f.id) ?? 0}
                onClick={() => {
                  const count = selected.size
                  moveWords([...selected], f.id)
                  setMoveSheet(false)
                  setSelecting(false)
                  setSelected(new Set())
                  playSound('success')
                  toast.show({ kind: 'success', title: `${count} Wörter in „${f.name}“ verschoben`, duration: 2500 })
                }}
              />
            ))}
          </List>
          {folders.length === 0 && (
            <p className="px-2 text-sm text-label-2">Noch keine Ordner vorhanden. Lege zuerst einen Ordner an.</p>
          )}
        </div>
      </Sheet>

      {/* Multi-Select: Tag hinzufügen */}
      <Sheet
        open={tagSheet !== null}
        onClose={() => setTagSheet(null)}
        title={`Tag für ${selected.size} ${selected.size === 1 ? 'Wort' : 'Wörter'}`}
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (!tagSheet?.trim()) return
            const count = selected.size
            addTagToWords([...selected], tagSheet)
            setTagSheet(null)
            setSelecting(false)
            setSelected(new Set())
            playSound('success')
            toast.show({ kind: 'success', title: `Tag zu ${count} Wörtern hinzugefügt`, duration: 2500 })
          }}
        >
          <input
            className="input"
            autoFocus
            placeholder="#Alltag"
            value={tagSheet ?? ''}
            onChange={(e) => setTagSheet(e.target.value)}
            aria-label="Tag"
            list="known-tags"
          />
          <datalist id="known-tags">
            {tags.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTagSheet(null)}>
              Abbrechen
            </Button>
            <Button type="submit" variant="primary" disabled={!tagSheet?.trim()}>
              Hinzufügen
            </Button>
          </div>
        </form>
      </Sheet>

      {/* Ordner anlegen / umbenennen */}
      <Sheet
        open={!!nameSheet}
        onClose={() => setNameSheet(null)}
        title={
          nameSheet?.mode === 'rename'
            ? 'Ordner umbenennen'
            : nameSheet?.parentId
              ? 'Neuer Unterordner'
              : 'Neuer Ordner'
        }
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            submitName()
          }}
        >
          <input
            className="input"
            autoFocus
            placeholder="z. B. Lektion 3"
            value={nameSheet?.name ?? ''}
            onChange={(e) => setNameSheet((s) => (s ? { ...s, name: e.target.value } : s))}
            aria-label="Ordnername"
          />
          {nameSheet?.parentId && (
            <p className="text-xs text-label-2">
              In: {folderPath(folders, nameSheet.parentId).map((f) => f.name).join(' › ')}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setNameSheet(null)}>
              Abbrechen
            </Button>
            <Button type="submit" variant="primary" disabled={!nameSheet?.name.trim()}>
              {nameSheet?.mode === 'rename' ? 'Umbenennen' : 'Anlegen'}
            </Button>
          </div>
        </form>
      </Sheet>

      {/* Ordner mit Wörtern löschen */}
      <Sheet
        open={!!deleteSheet}
        onClose={() => setDeleteSheet(null)}
        title={`„${deleteSheet?.name ?? ''}“ löschen?`}
      >
        {deleteSheet && (
          <div className="space-y-3">
            <p className="text-sm text-label-2">
              Darin liegen {counts.get(deleteSheet.id) ?? 0} Wörter (inklusive Unterordner). Was soll mit ihnen passieren?
            </p>
            <Button
              variant="primary"
              fullWidth
              onClick={() => {
                const name = deleteSheet.name
                const parent = deleteSheet.parentId
                deleteFolder(deleteSheet.id, 'move')
                setDeleteSheet(null)
                if (place === deleteSheet.id) goPlace(parent ?? '')
                toast.show({ kind: 'success', title: `Ordner „${name}“ gelöscht`, text: 'Wörter nach „Ohne Ordner“ verschoben.' })
              }}
            >
              Wörter nach „Ohne Ordner“ verschieben
            </Button>
            <Button
              variant="destructive"
              fullWidth
              onClick={async () => {
                const f = deleteSheet
                const ok = await confirm({
                  title: 'Wörter wirklich mitlöschen?',
                  message: `${counts.get(f.id) ?? 0} Wörter und ihr Lernstand werden gelöscht.`,
                  confirmLabel: 'Alles löschen',
                  destructive: true,
                })
                if (ok) {
                  deleteFolder(f.id, 'delete')
                  setDeleteSheet(null)
                  if (place === f.id) goPlace(f.parentId ?? '')
                  toast.show({ kind: 'success', title: `Ordner „${f.name}“ samt Wörtern gelöscht` })
                }
              }}
            >
              Wörter mitlöschen
            </Button>
            <Button variant="secondary" fullWidth onClick={() => setDeleteSheet(null)}>
              Abbrechen
            </Button>
          </div>
        )}
      </Sheet>

      {/* Wort-Detail, Bearbeiten & Neues Wort */}
      <Sheet
        open={!!cardTarget}
        onClose={() => setCardTarget(null)}
        title={cardTarget?.mode === 'new' ? 'Neues Wort' : activeWord?.korean ?? 'Wort'}
      >
        {cardTarget && (
          <WordCard
            word={cardTarget.mode === 'new' ? null : activeWord}
            defaultFolderId={current?.id ?? null}
            initialEditing={cardTarget.mode === 'new'}
            onClose={() => setCardTarget(null)}
            onSaved={(msg) => toast.show({ kind: 'success', title: msg, duration: 2500 })}
            onDeleted={(ko) => toast.show({ kind: 'success', title: `„${ko}“ gelöscht`, duration: 2500 })}
          />
        )}
      </Sheet>

      {/* Starter-Paket importieren */}
      <StarterPackDialog open={starterOpen} onClose={() => setStarterOpen(false)} />

      {/* Hygiene-Panel */}
      <HygienePanel
        open={hygieneOpen}
        onClose={() => setHygieneOpen(false)}
        keptDuplicates={keptDuplicates}
        onKeepDuplicates={keepDuplicates}
        onEditWord={(w) => {
          setHygieneOpen(false)
          setCardTarget({ mode: 'view', wordId: w.id })
        }}
      />

      {/* PDF-Export */}
      <PdfExportSheet
        open={pdfOpen}
        onClose={() => setPdfOpen(false)}
        activeFolderId={current?.id ?? null}
        inNoFolder={place === NO_FOLDER}
      />
    </div>
  )
}
