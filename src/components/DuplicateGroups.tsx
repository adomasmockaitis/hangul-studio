import { useState } from 'react'
import { Check, Loader2, Sparkles, X } from 'lucide-react'
import { AiAuthError, AiUnavailableError, aiRouter } from '../lib/aiRouter'
import { sharpenTranslationsAi } from '../lib/scanAi'
import type { DupEntry, DupGroup } from '../lib/scanDuplicates'
import { Button } from './ui'

/**
 * Wörter mit gleicher Bedeutung nebeneinander: eins behalten, beide behalten oder Gemini unterscheiden lassen.
 * Wird im Scanner (neue Wörter) und im Hygiene-Panel (bestehende Wörter) verwendet.
 * Nichts passiert ohne Bestätigung: Gemini macht nur Vorschläge, die man ansieht, anpasst und dann übernimmt.
 */
export function DuplicateGroups({
  groups,
  hasAi,
  onKeepOnly,
  onKeepBoth,
  onApply,
  sourceLabel,
}: {
  groups: DupGroup[]
  /** false = kein Gemini-Key hinterlegt */
  hasAi?: boolean
  onKeepOnly: (g: DupGroup, e: DupEntry) => void
  onKeepBoth: (g: DupGroup) => void
  /** Bestätigte neue Übersetzungen (Eintrag-ID → Deutsch) */
  onApply: (g: DupGroup, changes: Map<string, string>) => void
  sourceLabel?: (e: DupEntry) => string
}) {
  const aiEnabled = hasAi ?? aiRouter.hasKey()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  /** Vorschläge je Gruppe (Eintrag-ID → neue Übersetzung), noch nicht übernommen */
  const [proposals, setProposals] = useState<Record<string, Record<string, string>>>({})

  const ask = async (g: DupGroup) => {
    setBusy(g.key)
    setError('')
    try {
      const changes = await sharpenTranslationsAi(g.entries)
      if (!changes.size) throw new Error('Gemini hat keine andere Übersetzung vorgeschlagen.')
      setProposals((p) => ({
        ...p,
        [g.key]: Object.fromEntries(g.entries.map((e) => [e.id, changes.get(e.id) ?? e.german])),
      }))
    } catch (err) {
      if (err instanceof AiUnavailableError) {
        setError('Gerade ist kein KI-Modell erreichbar. Du kannst die Übersetzungen manuell anpassen oder später erneut prüfen.')
      } else if (err instanceof AiAuthError) {
        setError('Kein gültiger Gemini-API-Key hinterlegt.')
      } else {
        setError(err instanceof Error ? err.message : 'Fehler bei der KI-Anfrage')
      }
    } finally {
      setBusy(null)
    }
  }

  const drop = (key: string) =>
    setProposals((p) => {
      const n = { ...p }
      delete n[key]
      return n
    })

  const apply = (g: DupGroup) => {
    const prop = proposals[g.key]
    const changes = new Map<string, string>()
    for (const e of g.entries) {
      const v = prop?.[e.id]?.trim()
      if (v && v !== e.german) changes.set(e.id, v)
    }
    drop(g.key)
    onApply(g, changes)
  }

  return (
    <div className="space-y-3">
      {groups.map((g) => {
        const prop = proposals[g.key]
        return (
          <div key={g.key} className="space-y-2.5 rounded-2xl border border-separator bg-surface p-3.5">
            <p className="text-xs text-label-2">
              {g.kind === 'german' ? (
                <>
                  Gleiche Bedeutung: <span className="font-semibold text-label">„{g.entries[0].german}“</span>
                </>
              ) : (
                <>
                  Gleiches Wort:{' '}
                  <span lang="ko" className="font-ko font-semibold text-label">
                    {g.shared}
                  </span>
                </>
              )}
            </p>
            {prop ? (
              <div className="space-y-2.5 rounded-xl border border-accent/30 bg-accent-soft/50 p-3">
                <p className="text-xs font-semibold text-accent">Vorschlag von Gemini – noch nichts geändert</p>
                {g.entries.map((e) => (
                  <div key={e.id} className="grid items-center gap-2 sm:grid-cols-[7rem_1fr_1fr]">
                    <span lang="ko" className="font-ko text-base font-semibold text-label">
                      {e.korean}
                    </span>
                    <span className="truncate text-sm text-label-3 line-through">{e.german || '–'}</span>
                    <input
                      className="input text-sm"
                      value={prop[e.id] ?? ''}
                      onChange={(ev) =>
                        setProposals((p) => ({ ...p, [g.key]: { ...p[g.key], [e.id]: ev.target.value } }))
                      }
                      aria-label={`Neue Übersetzung für ${e.korean}`}
                    />
                  </div>
                ))}
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button variant="primary" size="sm" onClick={() => apply(g)}>
                    <Check size={15} /> Übernehmen
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => drop(g.key)}>
                    <X size={15} /> Verwerfen
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="grid gap-2 sm:grid-cols-2">
                  {g.entries.map((e) => (
                    <div key={e.id} className="flex items-center gap-2 rounded-xl border border-separator bg-surface-2/40 p-2.5">
                      <div className="min-w-0 flex-1">
                        <p lang="ko" className="font-ko text-lg font-semibold leading-tight text-label">
                          {e.korean}
                        </p>
                        <p className="truncate text-sm text-label-2">{e.german || '–'}</p>
                        {sourceLabel && <p className="text-[11px] text-label-3">{sourceLabel(e)}</p>}
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="shrink-0"
                        onClick={() => onKeepOnly(g, e)}
                        title="Nur dieses behalten"
                      >
                        <Check size={15} /> Nur das
                      </Button>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  {aiEnabled && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void ask(g)}
                      disabled={busy !== null}
                    >
                      {busy === g.key ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                      Unterschiede vorschlagen
                    </Button>
                  )}
                  <Button variant="secondary" size="sm" onClick={() => onKeepBoth(g)}>
                    Beide behalten
                  </Button>
                </div>
              </>
            )}
          </div>
        )
      })}
      {error && <p className="text-sm text-danger">{error}</p>}
      {!aiEnabled && (
        <p className="text-xs text-label-3">
          Mit Gemini-API-Key kann die App vorschlagen, wie sich die Übersetzungen unterscheiden lassen.
        </p>
      )}
    </div>
  )
}
