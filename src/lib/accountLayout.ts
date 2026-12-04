import { emptyPayload, parsePayload, stripLocalSettings, V3_KEYS, type SyncPayload, type V3Key } from './merge'
import { sanitizeCurriculum, sanitizeHangul, sanitizeSentenceHistory, sanitizeSpeaking, sanitizeStories } from './mergeV3'

export type AccountV3Ext = Partial<Pick<SyncPayload, V3Key>>

/**
 * Teilt einen Sync-Stand für das Hangul-Studio-Konto in den v1/v2-Kern (`users/{uid}/chunks`)
 * und die additiven v3-Blöcke (`users/{uid}/chunksV3`), damit v1 beim Überschreiben keine v3-Daten verliert.
 */
export function splitForAccount(p: SyncPayload): { core: SyncPayload; ext: AccountV3Ext | null } {
  const core: SyncPayload = {
    ...p,
    settings: stripLocalSettings(p.settings),
  }
  const ext: AccountV3Ext = {}
  let hasExt = false
  for (const k of V3_KEYS) {
    if (p[k] !== undefined) {
      ;(ext as Record<V3Key, unknown>)[k] = p[k]
      hasExt = true
    }
    delete core[k]
  }
  return { core, ext: hasExt ? ext : null }
}

function sanitizeExt(raw: unknown): AccountV3Ext {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const r = raw as Record<string, unknown>
  const out: AccountV3Ext = {}
  if (r.curriculum != null) out.curriculum = sanitizeCurriculum(r.curriculum)
  if (r.hangul != null) out.hangul = sanitizeHangul(r.hangul)
  if (r.stories != null) out.stories = sanitizeStories(r.stories)
  if (r.speaking != null) out.speaking = sanitizeSpeaking(r.speaking)
  if (r.sentenceHistory != null) out.sentenceHistory = sanitizeSentenceHistory(r.sentenceHistory)
  return out
}

/**
 * Setzt den geladenen v1/v2-Kern und die optionalen v3-Blöcke aus dem Konto wieder zu einem SyncPayload zusammen.
 */
export function joinFromAccount(core: SyncPayload | null, ext: unknown | null): SyncPayload | null {
  const parsedCore = core != null ? parsePayload(core) : null
  const cleanExt = sanitizeExt(ext)
  const hasExt = Object.keys(cleanExt).length > 0
  if (!parsedCore && !hasExt) return null
  if (!parsedCore) return { ...emptyPayload(), ...cleanExt, version: 3 }
  if (!hasExt) return parsedCore
  return { ...parsedCore, ...cleanExt, version: 3 }
}
