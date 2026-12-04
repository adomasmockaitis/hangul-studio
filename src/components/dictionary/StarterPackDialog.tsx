import { useEffect, useMemo, useState } from 'react'
import { Check, PackagePlus } from 'lucide-react'
import {
  A1_STARTER_PACKS,
  normalizeKoreanForStarter,
  planStarterImport,
  starterEntryToWordItem,
  type StarterPackId,
} from '../../data/a1StarterPacks'
import { playSound } from '../../lib/sounds'
import { useApp } from '../../store'
import type { WordItem } from '../../types'
import { useToast } from '../Toasts'
import { Badge, Button, Sheet } from '../ui'

export interface StarterPackDialogProps {
  open: boolean
  onClose: () => void
}

/**
 * Dialog „Starter-Paket importieren“:
 * A1 Teil 1 und A1 Teil 2 per Checkbox auswählen und mit einem Klick importieren.
 * Vorhandene Wörter werden übersprungen, fehlende Ordner angelegt, Ergebnis als Toast gemeldet.
 */
export function StarterPackDialog({ open, onClose }: StarterPackDialogProps) {
  const { words, folders, addFolder, addWords } = useApp()
  const toast = useToast()

  const plans = useMemo(() => {
    return A1_STARTER_PACKS.map((pack) => ({
      pack,
      plan: planStarterImport(words, pack.id, { existingFolders: folders }),
    }))
  }, [words, folders])

  const [selected, setSelected] = useState<Set<StarterPackId>>(() => new Set(['a1-part1', 'a1-part2']))

  useEffect(() => {
    if (!open) return
    const next = new Set<StarterPackId>()
    for (const { pack, plan } of plans) {
      if (plan.newWords.length > 0) next.add(pack.id)
    }
    setSelected(next)
  }, [open, plans])

  const togglePack = (id: StarterPackId) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const totalSelectedNew = plans
    .filter((p) => selected.has(p.pack.id))
    .reduce((sum, p) => sum + p.plan.newWords.length, 0)

  const handleImport = () => {
    if (!selected.size) return

    let addedFolders = 0
    let skippedCount = 0
    const seen = new Set(words.map((w) => normalizeKoreanForStarter(w.korean)))
    const toInsert: WordItem[] = []
    const workingWords = [...words]

    for (const { pack } of plans) {
      if (!selected.has(pack.id)) continue
      const plan = planStarterImport(workingWords, pack.id, { existingFolders: folders })

      let targetFolderId = plan.folder.id
      if (plan.newFolders.length > 0) {
        const createdId = addFolder(plan.folder.name, null)
        if (createdId) {
          targetFolderId = createdId
          addedFolders++
        }
      }

      for (const entry of pack.words) {
        const norm = normalizeKoreanForStarter(entry.korean)
        if (seen.has(norm)) {
          skippedCount++
          continue
        }
        seen.add(norm)
        const item = starterEntryToWordItem(entry, {
          folderId: targetFolderId,
          packId: pack.id,
        })
        toInsert.push(item)
        workingWords.push(item)
      }
    }

    const actuallyAdded = toInsert.length ? addWords(toInsert) : 0
    playSound('success')
    onClose()

    const details = [
      actuallyAdded > 0
        ? `${actuallyAdded} ${actuallyAdded === 1 ? 'Wort' : 'Wörter'} importiert`
        : 'Keine neuen Wörter hinzuzufügen',
      addedFolders > 0 ? `${addedFolders} ${addedFolders === 1 ? 'Ordner' : 'Ordner'} angelegt` : '',
      skippedCount > 0 ? `${skippedCount} bereits vorhanden übersprungen` : '',
    ]
      .filter(Boolean)
      .join(' · ')

    toast.show({
      kind: actuallyAdded > 0 ? 'success' : 'info',
      key: 'starter-pack-import',
      title: 'A1-Starter-Paket',
      text: details,
    })
  }

  return (
    <Sheet open={open} onClose={onClose} title="Starter-Paket importieren">
      <div className="space-y-4">
        <p className="text-sm text-label-2">
          Bereinigter A1-Kernwortschatz (inkl. Wortart, Aussprachehilfe und Wochen-Tags). Bereits vorhandene Wörter werden automatisch übersprungen.
        </p>

        <div className="space-y-2.5">
          {plans.map(({ pack, plan }) => {
            const isChecked = selected.has(pack.id)
            const complete = plan.newWords.length === 0
            return (
              <label
                key={pack.id}
                className={`flex min-h-14 cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition ${
                  isChecked
                    ? 'border-accent bg-accent-soft/45'
                    : 'border-separator bg-surface hover:bg-fill-4'
                }`}
              >
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-accent"
                    checked={isChecked}
                    onChange={() => togglePack(pack.id)}
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-label">{pack.title}</span>
                    <Badge tone="neutral">{pack.weeks}</Badge>
                    {complete ? (
                      <Badge tone="success">
                        <Check size={12} /> Vollständig vorhanden
                      </Badge>
                    ) : (
                      <Badge tone="accent">{plan.newWords.length} neu</Badge>
                    )}
                  </span>
                  <span className="mt-1 block text-xs text-label-2">{pack.subtitle}</span>
                  <span className="tabular-nums mt-1 block text-[11px] text-label-3">
                    {pack.words.length} Wörter gesamt · Ordner „{pack.folderName}“
                    {plan.skipped.length > 0 && !complete ? ` · ${plan.skipped.length} bereits vorhanden` : ''}
                  </span>
                </span>
              </label>
            )
          })}
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose}>
            Abbrechen
          </Button>
          <Button
            variant="primary"
            disabled={!selected.size || totalSelectedNew === 0}
            onClick={handleImport}
          >
            <PackagePlus size={16} />
            {totalSelectedNew > 0
              ? `${totalSelectedNew} Wörter importieren`
              : 'Bereits vollständig importiert'}
          </Button>
        </div>
      </div>
    </Sheet>
  )
}
