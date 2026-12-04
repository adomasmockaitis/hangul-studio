import { useEffect, useMemo, useState } from 'react'
import { FileDown } from 'lucide-react'
import { buildDictionaryPrintHtml, printHtml, type DictionaryPrintOrder } from '../../lib/dictionaryPdf'
import { descendantIds, effectiveFolder } from '../../lib/folders'
import { useApp } from '../../store'
import { Button, SegmentedControl, Sheet } from '../ui'
import { flatTree } from './FolderTree'

export interface PdfExportSheetProps {
  open: boolean
  onClose: () => void
  /** Aktuelle Ordner-Auswahl zur Vorauswahl */
  activeFolderId: string | null
  inNoFolder: boolean
}

/** Dialog zum Exportieren des Wörterbuchs (oder einzelner Ordner) als A4-PDF über den Druckdialog. */
export function PdfExportSheet({ open, onClose, activeFolderId, inNoFolder }: PdfExportSheetProps) {
  const { words, folders } = useApp()
  const [pdfFolders, setPdfFolders] = useState<Set<string>>(() => new Set())
  const [includeNoFolder, setIncludeNoFolder] = useState(true)
  const [order, setOrder] = useState<DictionaryPrintOrder>('ko-de')

  const folderIds = useMemo(() => new Set(folders.map((f) => f.id)), [folders])

  useEffect(() => {
    if (!open) return
    if (activeFolderId && folderIds.has(activeFolderId)) {
      setPdfFolders(descendantIds(folders, activeFolderId))
      setIncludeNoFolder(false)
    } else if (inNoFolder) {
      setPdfFolders(new Set())
      setIncludeNoFolder(true)
    } else {
      setPdfFolders(new Set(folders.map((f) => f.id)))
      setIncludeNoFolder(true)
    }
  }, [open, activeFolderId, inNoFolder, folders, folderIds])

  const counts = useMemo(() => {
    const direct = new Map<string, number>()
    let noFolder = 0
    for (const w of words) {
      const f = effectiveFolder(w, folderIds)
      if (f === null) noFolder++
      else direct.set(f, (direct.get(f) ?? 0) + 1)
    }
    const totals = new Map<string, number>()
    for (const f of folders) {
      let n = 0
      for (const d of descendantIds(folders, f.id)) n += direct.get(d) ?? 0
      totals.set(f.id, n)
    }
    return { totals, noFolder }
  }, [words, folders, folderIds])

  const toggleFolder = (id: string) => {
    const ids = descendantIds(folders, id)
    setPdfFolders((prev) => {
      const next = new Set(prev)
      const checked = prev.has(id)
      for (const x of ids) {
        if (checked) next.delete(x)
        else next.add(x)
      }
      return next
    })
  }

  const exportCount = useMemo(() => {
    let n = 0
    for (const w of words) {
      const f = effectiveFolder(w, folderIds)
      if (f === null ? includeNoFolder : pdfFolders.has(f)) n++
    }
    return n
  }, [words, folderIds, includeNoFolder, pdfFolders])

  return (
    <Sheet open={open} onClose={onClose} title="Als PDF exportieren">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-label-2">Ordner auswählen</p>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setPdfFolders(new Set(folders.map((f) => f.id)))
                setIncludeNoFolder(true)
              }}
            >
              Alle auswählen
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setPdfFolders(new Set())
                setIncludeNoFolder(false)
              }}
            >
              Alle abwählen
            </Button>
          </div>
        </div>

        <div className="max-h-64 space-y-1 overflow-y-auto rounded-2xl border border-separator bg-surface-2/40 p-2.5">
          {flatTree(folders).map(({ f, depth }) => (
            <label
              key={f.id}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2.5 py-1.5 transition hover:bg-fill-4"
              style={{ paddingLeft: `${depth * 18 + 10}px` }}
            >
              <input
                type="checkbox"
                className="h-5 w-5 shrink-0 accent-accent"
                checked={pdfFolders.has(f.id)}
                onChange={() => toggleFolder(f.id)}
              />
              <span className="min-w-0 flex-1 truncate text-sm text-label">{f.name}</span>
              <span className="tabular-nums text-xs text-label-2">{counts.totals.get(f.id) ?? 0}</span>
            </label>
          ))}
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2.5 py-1.5 transition hover:bg-fill-4">
            <input
              type="checkbox"
              className="h-5 w-5 shrink-0 accent-accent"
              checked={includeNoFolder}
              onChange={(e) => setIncludeNoFolder(e.target.checked)}
            />
            <span className="min-w-0 flex-1 truncate text-sm text-label">Ohne Ordner</span>
            <span className="tabular-nums text-xs text-label-2">{counts.noFolder}</span>
          </label>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-label-2">Spalten-Reihenfolge</p>
          <SegmentedControl
            fullWidth
            label="Reihenfolge"
            value={order}
            onChange={setOrder}
            options={[
              { value: 'ko-de', label: 'Koreanisch → Deutsch' },
              { value: 'de-ko', label: 'Deutsch → Koreanisch' },
            ]}
          />
        </div>

        <div className="space-y-1 text-sm text-label-2">
          <p className="tabular-nums font-medium text-label">
            {exportCount} {exportCount === 1 ? 'Wort wird' : 'Wörter werden'} exportiert.
          </p>
          <p className="text-xs">Im Druckdialog anschließend „Als PDF speichern“ wählen.</p>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose}>
            Abbrechen
          </Button>
          <Button
            variant="primary"
            disabled={exportCount === 0}
            onClick={() => {
              const html = buildDictionaryPrintHtml({
                words,
                folders,
                selectedFolderIds: pdfFolders,
                includeNoFolder,
                order,
              })
              printHtml(html)
              onClose()
            }}
          >
            <FileDown size={16} /> Exportieren
          </Button>
        </div>
      </div>
    </Sheet>
  )
}
