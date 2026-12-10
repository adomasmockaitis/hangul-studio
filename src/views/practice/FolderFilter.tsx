import { useMemo } from 'react'
import { Folder as FolderIcon, PauseCircle, Sparkles } from 'lucide-react'
import { folderDepth, sortFolders } from '../../lib/folders'
import type { ReviewLogEntry } from '../../lib/fsrs'
import { NO_FOLDER, SMART, type Selection } from '../../lib/selection'
import { WEAK_FOLDER, WEAK_FOLDER_NAME, weakWordIds } from '../../lib/srs'
import { countSelectionStats } from '../../lib/vocab/session'
import type { Folder, WordItem } from '../../types'

export interface FolderFilterProps {
  selection: Selection
  onChange: (next: Selection) => void
  words: WordItem[]
  folders: Folder[]
  reviewLog: ReviewLogEntry[]
  className?: string
}

/**
 * Kompakte Ordner- & Bereichsauswahl für den Übungseinstieg.
 * Zeigt aktive Ordner, Unterordner-Tiefe, „Ohne Ordner“ sowie „Noch unsicher“.
 */
export function FolderFilter({
  selection,
  onChange,
  words,
  folders,
  reviewLog,
  className = '',
}: FolderFilterProps) {
  const weak = useMemo(() => weakWordIds(reviewLog, words), [reviewLog, words])
  const sortedFolders = useMemo(() => sortFolders(folders), [folders])

  const smartStats = useMemo(
    () => countSelectionStats(words, folders, SMART, weak),
    [words, folders, weak],
  )
  const unfiledStats = useMemo(
    () => countSelectionStats(words, folders, { mode: 'folders', ids: [NO_FOLDER] }, weak),
    [words, folders, weak],
  )
  const weakStats = useMemo(
    () => countSelectionStats(words, folders, { mode: 'folders', ids: [WEAK_FOLDER] }, weak),
    [words, folders, weak],
  )

  const selectedFolderId =
    selection.mode === 'folders' && selection.ids.length === 1 ? selection.ids[0] : null

  const selectSmart = () => onChange(SMART)
  const selectFolder = (id: string) => onChange({ mode: 'folders', ids: [id] })

  return (
    <div className={`space-y-2 ${className}`}>
      <p className="px-1 text-xs font-medium text-label-2">Ordner & Wortauswahl</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={selectSmart}
          aria-pressed={selection.mode === 'smart'}
          className={`inline-flex min-h-11 items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-semibold transition active:scale-[0.98] ${
            selection.mode === 'smart'
              ? 'border-accent bg-accent text-white'
              : 'border-separator bg-surface text-label hover:bg-fill-4'
          }`}
        >
          <Sparkles size={15} />
          <span>Aktive Ordner</span>
          <span className="tabular-nums opacity-80">
            ({smartStats.due} fällig · {smartStats.fresh} neu)
          </span>
        </button>

        {weakStats.total > 0 && (
          <button
            type="button"
            onClick={() => selectFolder(WEAK_FOLDER)}
            aria-pressed={selectedFolderId === WEAK_FOLDER}
            className={`inline-flex min-h-11 items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-semibold transition active:scale-[0.98] ${
              selectedFolderId === WEAK_FOLDER
                ? 'border-accent bg-accent text-white'
                : 'border-separator bg-surface text-label hover:bg-fill-4'
            }`}
          >
            <span>{WEAK_FOLDER_NAME}</span>
            <span className="tabular-nums opacity-80">({weakStats.total})</span>
          </button>
        )}

        {sortedFolders.map((f) => {
          const stats = countSelectionStats(words, folders, { mode: 'folders', ids: [f.id] }, weak)
          const depth = Math.max(1, folderDepth(folders, f.id))
          const active = selectedFolderId === f.id
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => selectFolder(f.id)}
              aria-pressed={active}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-medium transition active:scale-[0.98] ${
                active
                  ? 'border-accent bg-accent text-white font-semibold'
                  : 'border-separator bg-surface text-label hover:bg-fill-4'
              }`}
            >
              {f.paused ? <PauseCircle size={14} className="opacity-75" /> : <FolderIcon size={14} />}
              <span>
                {depth > 1 ? `${'› '.repeat(depth - 1)}` : ''}
                {f.name}
              </span>
              <span className="tabular-nums opacity-75">({stats.total})</span>
            </button>
          )
        })}

        {unfiledStats.total > 0 && (
          <button
            type="button"
            onClick={() => selectFolder(NO_FOLDER)}
            aria-pressed={selectedFolderId === NO_FOLDER}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-medium transition active:scale-[0.98] ${
              selectedFolderId === NO_FOLDER
                ? 'border-accent bg-accent text-white font-semibold'
                : 'border-separator bg-surface text-label hover:bg-fill-4'
            }`}
          >
            <span>Ohne Ordner</span>
            <span className="tabular-nums opacity-75">({unfiledStats.total})</span>
          </button>
        )}
      </div>
    </div>
  )
}
