import { useState } from 'react'
import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  ChevronRight,
  CircleDashed,
  Folder as FolderIcon,
  FolderPlus,
  PauseCircle,
  Pencil,
  Trash2,
} from 'lucide-react'
import { canAddSubfolder, sortFolders } from '../../lib/folders'
import { WEAK_FOLDER, WEAK_FOLDER_NAME } from '../../lib/srs'
import type { Folder } from '../../types'
import { Badge, Button, IconButton, Toggle } from '../ui'

export const NO_FOLDER = 'ohne'

/** Ordner als eingerückte Liste in Baumreihenfolge */
export function flatTree(folders: Folder[]): { f: Folder; depth: number }[] {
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

export interface FolderTreeProps {
  folders: Folder[]
  place: string
  onSelectPlace: (place: string) => void
  counts: Map<string, number>
  totalWords: number
  noFolderCount: number
  weakCount: number
  pausedIds: Set<string>
  onTogglePaused: (id: string, paused: boolean) => void
  onCreateFolder: (parentId: string | null) => void
  onRenameFolder: (folder: Folder) => void
  onDeleteFolder: (folder: Folder) => void
}

/**
 * Hierarchischer Ordner-Baum (max. 3 Ebenen) mit „Aktiv lernen“-Schalter,
 * Zählern und direktem Anlegen, Umbenennen und Löschen von Ordnern.
 */
export function FolderTree({
  folders,
  place,
  onSelectPlace,
  counts,
  totalWords,
  noFolderCount,
  weakCount,
  pausedIds,
  onTogglePaused,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
}: FolderTreeProps) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())
  const hasChildren = (id: string) => folders.some((f) => f.parentId === id)

  const toggleCollapse = (id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const renderNodes = (parentId: string | null, depth: number) => {
    const children = sortFolders(folders.filter((f) => f.parentId === parentId))
    return children.map((f) => {
      const active = place === f.id
      const isPaused = pausedIds.has(f.id)
      const isParentPaused = !f.paused && isPaused
      const count = counts.get(f.id) ?? 0
      const expandable = hasChildren(f.id)
      const isCollapsed = collapsed.has(f.id)

      return (
        <div key={f.id}>
          <div
            className={`group flex min-h-11 items-center gap-1 rounded-xl pr-1 transition ${
              active ? 'bg-accent-soft text-accent' : 'hover:bg-fill-4'
            }`}
            style={{ paddingLeft: `${depth * 14 + 4}px` }}
          >
            {expandable ? (
              <button
                type="button"
                onClick={() => toggleCollapse(f.id)}
                aria-label={isCollapsed ? `${f.name} aufklappen` : `${f.name} zuklappen`}
                className="tap-target grid shrink-0 place-items-center rounded-lg text-label-2 hover:bg-fill-3"
              >
                {isCollapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
              </button>
            ) : (
              <span className="w-4 shrink-0" aria-hidden />
            )}

            <button
              type="button"
              onClick={() => onSelectPlace(f.id)}
              aria-current={active ? 'location' : undefined}
              className="flex min-h-11 min-w-0 flex-1 items-center gap-2 py-1.5 text-left"
            >
              <FolderIcon
                size={16}
                className={`shrink-0 ${isPaused ? 'text-label-3' : active ? 'text-accent' : 'text-accent'}`}
              />
              <span
                className={`min-w-0 flex-1 truncate text-sm ${
                  active ? 'font-semibold text-accent' : isPaused ? 'font-medium text-label-2' : 'font-medium text-label'
                }`}
              >
                {f.name}
              </span>
              {isPaused && <PauseCircle size={14} className="shrink-0 text-label-3" aria-label="Pausiert" />}
              <span className="tabular-nums shrink-0 text-xs text-label-2">{count}</span>
            </button>

            <div className="shrink-0 pl-1" title={isParentPaused ? 'Übergeordneter Ordner ist pausiert' : 'Aktiv lernen'}>
              <Toggle
                checked={!isPaused}
                disabled={isParentPaused}
                onChange={(on) => onTogglePaused(f.id, !on)}
                label={`Aktiv lernen für ${f.name}`}
              />
            </div>
          </div>

          {active && (
            <div
              className="mb-1 flex flex-wrap items-center gap-1 py-1"
              style={{ paddingLeft: `${depth * 14 + 24}px` }}
            >
              {canAddSubfolder(folders, f.id) && (
                <Button variant="plain" size="sm" onClick={() => onCreateFolder(f.id)}>
                  <FolderPlus size={14} /> Unterordner
                </Button>
              )}
              <IconButton label={`${f.name} umbenennen`} variant="plain" onClick={() => onRenameFolder(f)}>
                <Pencil size={15} />
              </IconButton>
              <IconButton
                label={`${f.name} löschen`}
                variant="plain"
                className="text-danger hover:bg-danger/10"
                onClick={() => onDeleteFolder(f)}
              >
                <Trash2 size={15} />
              </IconButton>
            </div>
          )}

          {expandable && !isCollapsed && renderNodes(f.id, depth + 1)}
        </div>
      )
    })
  }

  return (
    <div className="card space-y-2 p-3">
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-label-2">Ordner</h2>
        <Button variant="plain" size="sm" onClick={() => onCreateFolder(null)}>
          <FolderPlus size={15} /> Neu
        </Button>
      </div>

      <div className="space-y-0.5">
        <button
          type="button"
          onClick={() => onSelectPlace('')}
          aria-current={place === '' ? 'location' : undefined}
          className={`flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition ${
            place === '' ? 'bg-accent-soft font-semibold text-accent' : 'text-label hover:bg-fill-4'
          }`}
        >
          <BookOpen size={16} className="shrink-0 text-accent" />
          <span className="min-w-0 flex-1 truncate text-sm">Alle Wörter</span>
          <span className="tabular-nums text-xs text-label-2">{totalWords}</span>
        </button>

        {weakCount > 0 && (
          <button
            type="button"
            onClick={() => onSelectPlace(WEAK_FOLDER)}
            aria-current={place === WEAK_FOLDER ? 'location' : undefined}
            className={`flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition ${
              place === WEAK_FOLDER ? 'bg-warning/15 font-semibold text-warning' : 'text-label hover:bg-fill-4'
            }`}
          >
            <AlertCircle size={16} className="shrink-0 text-warning" />
            <span className="min-w-0 flex-1 truncate text-sm">{WEAK_FOLDER_NAME}</span>
            <Badge tone="warning">{weakCount}</Badge>
          </button>
        )}

        <button
          type="button"
          onClick={() => onSelectPlace(NO_FOLDER)}
          aria-current={place === NO_FOLDER ? 'location' : undefined}
          className={`flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition ${
            place === NO_FOLDER ? 'bg-accent-soft font-semibold text-accent' : 'text-label hover:bg-fill-4'
          }`}
        >
          <CircleDashed size={16} className="shrink-0 text-label-2" />
          <span className="min-w-0 flex-1 truncate text-sm">Ohne Ordner</span>
          <span className="tabular-nums text-xs text-label-2">{noFolderCount}</span>
        </button>
      </div>

      {folders.length > 0 ? (
        <div className="border-t border-separator pt-2 space-y-0.5">{renderNodes(null, 0)}</div>
      ) : (
        <p className="border-t border-separator px-2 pt-3 text-xs text-label-3">
          Noch keine Ordner angelegt. Bis zu 3 Ebenen möglich.
        </p>
      )}
    </div>
  )
}
