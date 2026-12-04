import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Copy, Download, FileUp, Loader2, Save, Sparkles, Trash2 } from 'lucide-react'
import { AiAuthError, AiUnavailableError, aiRouter } from '../lib/aiRouter'
import { canAddSubfolder, folderPath, sortFolders } from '../lib/folders'
import { fillTranslations, guessWordType, parseLooseText, parseTable, parseTags, translateGoogle } from '../lib/importer'
import { ocrDataLoaded, ocrImage, pdfToText } from '../lib/ocr'
import { extractVocabularyAi, translateBatchAi, type ExtractedWord } from '../lib/scanAi'
import { findDuplicates, type DupEntry, type DupGroup } from '../lib/scanDuplicates'
import { newStats, sanitizeWord, useApp } from '../store'
import {
  CONJUGATION_KEYS,
  CONJUGATION_LABELS,
  WORD_TYPE_LABELS,
  type Conjugations,
  type Folder,
  type WordItem,
  type WordType,
} from '../types'
import { DuplicateGroups } from './DuplicateGroups'
import { useToast } from './Toasts'
import { Badge, Button, Card, IconButton, useConfirm } from './ui'

export { parseTags }

interface Row {
  id: string
  selected: boolean
  korean: string
  german: string
  pronunciation: string
  wordType: WordType
  tags: string
  conj: Conjugations
  open: boolean
  duplicate: boolean
  /** Übersetzung automatisch ergänzt – bitte prüfen */
  review: boolean
}

type Scanned = ExtractedWord & { review?: boolean }

const MAX_BYTES = 15 * 1024 * 1024
const IMAGE_TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
}

function toBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader()
    fr.onload = () => resolve(String(fr.result).split(',')[1] ?? '')
    fr.onerror = () => reject(new Error('Datei konnte nicht gelesen werden'))
    fr.readAsDataURL(file)
  })
}

const ext = (f: File) => f.name.split('.').pop()?.toLowerCase() ?? ''
const NEW_FOLDER = '__neu__'

/** Ordner als eingerückte Liste in Baumreihenfolge */
function folderTree(folders: Folder[]): { f: Folder; depth: number }[] {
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

/** Dateiname ohne Endung, als Vorschlag für einen neuen Ordner */
const baseName = (name: string) => name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 60)

export function UploadScanner({
  defaultFolderId = null,
  onBusy,
  onPending,
  onDone,
  background = false,
}: {
  defaultFolderId?: string | null
  /** Rückmeldungen für den Hintergrund-Scan (ScanHost) */
  onBusy?: (busy: boolean) => void
  onPending?: (rows: number) => void
  onDone?: (found: number) => void
  /** Hinweis anzeigen, dass man das Fenster während des Scans schließen kann */
  background?: boolean
}) {
  const { words, settings, addWords, updateWord, folders, addFolder } = useApp()
  const confirm = useConfirm()
  const toast = useToast()

  /** Zielordner: '' = ohne Ordner, Ordner-ID oder NEW_FOLDER */
  const [target, setTarget] = useState<string>(defaultFolderId ?? '')
  const [newName, setNewName] = useState('')
  const [newParent, setNewParent] = useState<string>('')
  const [rows, setRows] = useState<Row[]>([])
  const [uploadTags, setUploadTags] = useState('')
  const [paste, setPaste] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [drag, setDrag] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => onBusy?.(busy), [busy, onBusy])
  useEffect(() => onPending?.(rows.length), [rows.length, onPending])

  // Neuer Zielordner beim Öffnen aus einem anderen Ordner – nur solange nichts wartet
  useEffect(() => {
    if (!rows.length && !busy) setTarget(defaultFolderId ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultFolderId])

  const hasKey = !!settings.geminiApiKey.trim() || aiRouter.hasKey()

  /** Fehlende Übersetzungen ergänzen: Gemini (`lightText`), bei Ausfall/ohne Key Google Translate */
  const complete = async (items: Scanned[]) => {
    if (!items.some((w) => !w.german?.trim() || !w.korean?.trim())) {
      return { items: items.map((w) => ({ ...w, review: !!w.review })), missing: 0 }
    }
    setStatus('Fehlende Übersetzungen werden ergänzt …')
    return fillTranslations(
      items.map((w) => ({ ...w, korean: w.korean ?? '', german: w.german ?? '' })),
      {
        gemini: hasKey ? translateBatchAi : undefined,
        google: (t, from) => translateGoogle(t, from),
      },
    )
  }

  /** Ohne Key oder bei KI-Ausfall: Bilder und PDFs offline erkennen */
  const offlineText = async (f: File, isPdf: boolean): Promise<string | null> => {
    if (!isPdf && !ocrDataLoaded()) {
      const ok = await confirm({
        title: 'Offline-Texterkennung laden?',
        message:
          'Für Bilder lädt die App einmalig ca. 10–15 MB Sprachdaten (Koreanisch und Deutsch) und speichert sie im Browser. Danach geht es auch offline. Am besten klappt es mit sauber gedruckten Listen.',
        confirmLabel: 'Laden und erkennen',
      })
      if (!ok) return null
    }
    return isPdf ? pdfToText(f, setStatus) : ocrImage(f, setStatus)
  }

  const toRows = (items: Scanned[]): Row[] => {
    const known = new Set(words.map((w) => w.korean))
    const out: Row[] = []
    for (const it of items) {
      const w = sanitizeWord(it)
      if (!w) continue
      const dup = known.has(w.korean) || out.some((r) => r.korean === w.korean)
      const wordType = it.wordType ? w.wordType : guessWordType(w.korean, w.german)
      out.push({
        id: crypto.randomUUID(),
        selected: !dup,
        korean: w.korean,
        german: w.german,
        pronunciation: w.pronunciation ?? '',
        wordType,
        tags: w.tags.join(' '),
        conj: w.conjugations ?? {},
        open: false,
        duplicate: dup,
        review: !!it.review,
      })
    }
    return out
  }

  /** Hinweis zu ergänzten / fehlenden Übersetzungen */
  const translationNote = (dropped: number, rs: Row[]) => {
    const review = rs.filter((r) => r.review).length
    const missing = rs.filter((r) => !r.german.trim()).length
    return [
      review ? ` ${review === 1 ? 'Eine Übersetzung' : `${review} Übersetzungen`} automatisch ergänzt (bitte prüfen).` : '',
      missing
        ? ` ${missing === 1 ? 'Ein Wort' : `${missing} Wörter`} ohne Übersetzung – ${missing === 1 ? 'wird' : 'werden'} trotzdem gespeichert und später markiert.`
        : '',
      dropped > 0
        ? ` ${dropped === 1 ? 'Ein deutscher Eintrag ließ' : `${dropped} deutsche Einträge ließen`} sich nicht ins Koreanische übersetzen und ${dropped === 1 ? 'fehlt' : 'fehlen'}.`
        : '',
    ].join('')
  }

  const scanFileOffline = async (f: File, isPdf: boolean): Promise<Scanned[]> => {
    const text = await offlineText(f, isPdf)
    if (text === null) throw new Error('Texterkennung abgebrochen')
    const loose = parseLooseText(text)
    if (!loose.length) {
      throw new Error('kein Text erkannt – bei Handschrift oder unordentlichen Notizen hilft ein Gemini-API-Key')
    }
    return loose
  }

  const handleFiles = async (files: File[]) => {
    setMsg(null)
    if (files[0] && !defaultFolderId && !rows.length) {
      setTarget(NEW_FOLDER)
      setNewName(baseName(files[0].name))
      setNewParent('')
    }
    setBusy(true)
    const found: Scanned[] = []
    const problems: string[] = []
    let usedOfflineFallback = false

    for (const f of files) {
      const e = ext(f)
      try {
        if (f.size > MAX_BYTES) throw new Error('größer als 15 MB')
        if (e === 'json') {
          const j = JSON.parse(await f.text())
          found.push(...((Array.isArray(j) ? j : Array.isArray(j?.words) ? j.words : []) as ExtractedWord[]))
        } else if (e === 'csv' || e === 'tsv') {
          found.push(...parseTable(await f.text()))
        } else if (e === 'txt') {
          const t = await f.text()
          if (hasKey) {
            try {
              setStatus(`Analysiere ${f.name} mit KI …`)
              const r = await extractVocabularyAi({ text: t }, setStatus)
              found.push(...r.words)
              if (r.truncated) {
                problems.push(`${f.name}: Antwort war zu lang, einige Wörter am Ende fehlen evtl. – Datei in kleinere Teile aufteilen`)
              }
            } catch (err) {
              if (err instanceof AiUnavailableError || err instanceof AiAuthError) {
                usedOfflineFallback = true
                const table = parseTable(t)
                found.push(...(table.length ? table : parseLooseText(t)))
              } else {
                throw err
              }
            }
          } else {
            const table = parseTable(t)
            found.push(...(table.length ? table : parseLooseText(t)))
          }
        } else if (e === 'pdf' || e in IMAGE_TYPES) {
          if (hasKey) {
            try {
              setStatus(`Analysiere ${f.name} mit KI …`)
              const base64 = await toBase64(f)
              const r = await extractVocabularyAi(
                { mimeType: e === 'pdf' ? 'application/pdf' : IMAGE_TYPES[e], base64 },
                setStatus,
              )
              found.push(...r.words)
              if (r.truncated) {
                problems.push(`${f.name}: Antwort war zu lang, einige Wörter am Ende fehlen evtl. – Datei in kleinere Teile aufteilen`)
              }
            } catch (err) {
              if (err instanceof AiUnavailableError || err instanceof AiAuthError) {
                usedOfflineFallback = true
                setStatus(`KI nicht erreichbar – wechsle zu Offline-Texterkennung für ${f.name} …`)
                found.push(...(await scanFileOffline(f, e === 'pdf')))
              } else {
                throw err
              }
            }
          } else {
            found.push(...(await scanFileOffline(f, e === 'pdf')))
          }
        } else {
          throw new Error('Dateityp nicht unterstützt')
        }
      } catch (err) {
        problems.push(`${f.name}: ${err instanceof Error ? err.message : 'Fehler'}`)
      }
    }

    const filled = await complete(found).catch(() => ({
      items: found.map((w) => ({ ...w, review: false })),
      missing: 0,
    }))
    setBusy(false)
    setStatus('')
    const newRows = toRows(filled.items)
    setRows((r) => [...r, ...newRows])
    onDone?.(newRows.length)

    const extra = translationNote(filled.items.length - newRows.length, newRows)
    const fallbackHint = usedOfflineFallback ? ' (Offline-Texterkennung als Fallback genutzt)' : ''
    setMsg(
      problems.length
        ? {
            ok: false,
            text:
              problems.join(' · ') +
              (newRows.length ? ` — ${newRows.length} Wörter erkannt${fallbackHint}.${extra}` : ''),
          }
        : {
            ok: newRows.length > 0,
            text: newRows.length
              ? `${newRows.length} Wörter erkannt${fallbackHint} – bitte unten prüfen.${extra}`
              : 'Keine Vokabeln gefunden.',
          },
    )
  }

  const handlePaste = async () => {
    if (!paste.trim()) return
    setMsg(null)
    setBusy(true)
    try {
      let truncated = false
      let items: Scanned[]
      let usedFallback = false
      if (hasKey) {
        try {
          setStatus('Analysiere Text mit KI …')
          const r = await extractVocabularyAi({ text: paste }, setStatus)
          items = r.words
          truncated = r.truncated
        } catch (err) {
          if (err instanceof AiUnavailableError || err instanceof AiAuthError) {
            usedFallback = true
            const table = parseTable(paste)
            items = table.length ? table : parseLooseText(paste)
          } else {
            throw err
          }
        }
      } else {
        const table = parseTable(paste)
        items = table.length ? table : parseLooseText(paste)
      }

      const filled = await complete(items).catch(() => ({
        items: items.map((w) => ({ ...w, review: false })),
        missing: 0,
      }))
      const newRows = toRows(filled.items)
      setRows((r) => [...r, ...newRows])
      onDone?.(newRows.length)
      const fallbackHint = usedFallback ? ' (Offline-Parser genutzt)' : ''
      setMsg({
        ok: newRows.length > 0 && !truncated,
        text: newRows.length
          ? `${newRows.length} Wörter erkannt${fallbackHint} – bitte unten prüfen.${translationNote(filled.items.length - newRows.length, newRows)}${truncated ? ' Hinweis: Die Antwort war zu lang, einige Wörter am Ende fehlen evtl.' : ''}`
          : 'Keine Vokabeln gefunden.',
      })
      if (newRows.length) setPaste('')
    } catch (err) {
      setMsg({ ok: false, text: `Analyse fehlgeschlagen: ${err instanceof Error ? err.message : 'Fehler'}` })
    } finally {
      setBusy(false)
      setStatus('')
    }
  }

  const patch = (id: string, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)))

  // ---------- Gleiche Bedeutung doppelt? ----------
  const [keepBoth, setKeepBoth] = useState<Set<string>>(new Set())
  const dupGroups = useMemo(() => {
    const scan: DupEntry[] = rows
      .filter((r) => r.selected && r.korean.trim())
      .map((r) => ({ id: r.id, source: 'scan', korean: r.korean, german: r.german }))
    const dict: DupEntry[] = words.map((w) => ({ id: w.id, source: 'dict', korean: w.korean, german: w.german }))
    return findDuplicates(scan, dict).filter((g) => !keepBoth.has(g.key))
  }, [rows, words, keepBoth])
  const dupIds = useMemo(() => new Set(dupGroups.flatMap((g) => g.entries.map((e) => e.id))), [dupGroups])

  const keepOnly = (g: DupGroup, e: DupEntry) =>
    setRows((rs) =>
      rs.map((r) =>
        g.entries.some((x) => x.source === 'scan' && x.id === r.id && x.id !== e.id) ? { ...r, selected: false } : r,
      ),
    )

  const applyChanges = (g: DupGroup, changes: Map<string, string>) => {
    for (const e of g.entries) {
      const german = changes.get(e.id)
      if (!german) continue
      if (e.source === 'scan') patch(e.id, { german, review: false })
      else updateWord(e.id, { german })
    }
    setKeepBoth((k) => new Set(k).add(g.key))
  }

  const selected = rows.filter((r) => r.selected && r.korean.trim())

  const saveAll = () => {
    let folderId: string | undefined = target && target !== NEW_FOLDER ? target : undefined
    if (target === NEW_FOLDER) {
      const id = addFolder(newName.trim() || 'Neuer Ordner', newParent || null)
      if (!id) {
        setMsg({ ok: false, text: 'Der Ordner konnte nicht angelegt werden (höchstens 3 Ebenen).' })
        return
      }
      folderId = id
    }
    const extra = parseTags(uploadTags)
    const items: WordItem[] = selected.map((r, i) => {
      const conj = Object.fromEntries(Object.entries(r.conj).filter(([, v]) => v && v.trim()))
      const isConj = r.wordType === 'verb' || r.wordType === 'adjective'
      return {
        id: crypto.randomUUID(),
        korean: r.korean.trim(),
        german: r.german.trim(),
        pronunciation: r.pronunciation.trim() || undefined,
        wordType: r.wordType,
        needsReview: r.review && r.german.trim() ? true : undefined,
        tags: [...new Set([...parseTags(r.tags), ...extra])],
        createdAt: Date.now() + i,
        conjugations: isConj && Object.keys(conj).length ? (conj as Conjugations) : undefined,
        stats: newStats(),
        folderId,
      }
    })
    const n = addWords(items)
    const where =
      target === NEW_FOLDER
        ? ` im neuen Ordner „${newName.trim() || 'Neuer Ordner'}“`
        : folderId
          ? ` in „${folderPath(folders, folderId).map((f) => f.name).join(' › ')}“`
          : ''
    const skipped = items.length - n
    const summary = `${n} ${n === 1 ? 'Wort' : 'Wörter'} gespeichert${where}${skipped ? ` (${skipped} bereits vorhanden, übersprungen)` : ''}.`

    setRows([])
    setUploadTags('')
    setTarget(defaultFolderId ?? '')
    setNewName('')
    setMsg({ ok: true, text: summary })
    toast.show({ kind: 'success', key: 'scan-import', title: `${n} Wörter importiert`, text: summary })
  }

  const downloadTemplate = () => {
    const csv =
      'korean;german;pronunciation;wordType;tags;presentPolite;presentFormal;pastPolite;futurePolite\n' +
      '먹다;essen;[먹따];verb;#Verb #Alltag;먹어요;먹습니다;먹었어요;먹을 거예요\n' +
      '학교;Schule;[학꾜];noun;#Nomen #Ort;;;;\n'
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'vokabel-vorlage.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Sparkles size={18} className="text-accent" />
        <h3 className="text-base font-semibold text-label">Intelligenter Datei- & Übungsblatt-Scanner</h3>
        <Button variant="secondary" size="sm" className="ml-auto" onClick={downloadTemplate}>
          <Download size={14} /> CSV-Vorlage
        </Button>
      </div>

      <div
        role="button"
        tabIndex={0}
        onDragOver={(e) => {
          e.preventDefault()
          setDrag(true)
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDrag(false)
          if (!busy) void handleFiles([...e.dataTransfer.files])
        }}
        onClick={() => !busy && fileRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !busy) {
            e.preventDefault()
            fileRef.current?.click()
          }
        }}
        className={`flex min-h-32 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed p-6 text-center transition ${
          drag ? 'border-accent bg-accent-soft' : 'border-separator hover:bg-fill-4'
        }`}
      >
        {busy ? <Loader2 className="animate-spin text-accent" size={28} /> : <FileUp className="text-accent" size={28} />}
        <p className="text-sm font-semibold text-label">{busy ? status || 'Analysiere …' : 'Dateien hierher ziehen oder antippen'}</p>
        <p className="text-xs text-label-2">
          PDF, PNG/JPG, TXT, CSV, JSON{' '}
          {hasKey ? '· mit Gemini-KI (und Offline-Fallback)' : '· ohne Key: PDF/Bilder per Offline-Texterkennung'}
        </p>
        <input
          ref={fileRef}
          type="file"
          multiple
          accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.tsv,.json"
          className="hidden"
          onChange={(e) => {
            const f = [...(e.target.files ?? [])]
            if (f.length) void handleFiles(f)
            e.target.value = ''
          }}
        />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <textarea
          className="input min-h-20 flex-1"
          placeholder="… oder Text direkt einfügen (Vokabelliste, Kursfolie, Lektionstext)"
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
        />
        <Button variant="primary" className="sm:self-end" onClick={() => void handlePaste()} disabled={busy || !paste.trim()}>
          <Sparkles size={16} /> {hasKey ? 'Mit KI analysieren' : 'Einlesen'}
        </Button>
      </div>

      {msg && <p className={`text-sm ${msg.ok ? 'text-success' : 'text-danger'}`}>{msg.text}</p>}

      {background && busy && (
        <p className="rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm text-label-2">
          Du kannst dieses Fenster schließen – der Scan läuft im Hintergrund weiter und meldet sich, sobald er fertig ist.
        </p>
      )}

      {rows.length > 0 && dupGroups.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-warning/40 bg-warning/10 p-3.5">
          <p className="flex items-center gap-2 text-sm font-semibold text-label">
            <Copy size={17} className="text-warning" />
            {dupGroups.length === 1 ? 'Eine Bedeutung kommt' : `${dupGroups.length} Bedeutungen kommen`} doppelt vor
          </p>
          <p className="text-xs text-label-2">
            Wähle, welches Wort du speichern willst („Nur das“ wählt die anderen neuen Wörter ab), behalte beide – oder lass dir Unterschiede vorschlagen.
          </p>
          <DuplicateGroups
            groups={dupGroups}
            hasAi={hasKey}
            onKeepOnly={keepOnly}
            onKeepBoth={(g) => setKeepBoth((k) => new Set(k).add(g.key))}
            onApply={applyChanges}
            sourceLabel={(e) => (e.source === 'scan' ? 'neu im Scan' : 'schon im Wörterbuch')}
          />
        </div>
      )}

      {rows.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-56 flex-1">
              <label className="mb-1 block text-xs font-medium text-label-2" htmlFor="upload-tags">
                Eigene Tags für diesen gesamten Upload
              </label>
              <input
                id="upload-tags"
                className="input"
                placeholder="#Kapitel1 #Kursblatt"
                value={uploadTags}
                onChange={(e) => setUploadTags(e.target.value)}
              />
            </div>
            <Button
              variant="secondary"
              onClick={() => setRows((rs) => rs.map((r) => ({ ...r, selected: !rs.every((x) => x.selected) })))}
            >
              Alle an/abwählen
            </Button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-separator bg-surface">
            <table className="w-full min-w-[740px] text-sm">
              <thead className="bg-surface-2 text-left text-xs font-semibold text-label-2">
                <tr>
                  <th className="w-12 p-2.5" />
                  <th className="p-2.5">Koreanisch</th>
                  <th className="p-2.5">Deutsch</th>
                  <th className="p-2.5">Aussprache</th>
                  <th className="p-2.5">Art</th>
                  <th className="p-2.5">Tags</th>
                  <th className="w-24 p-2.5" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const isConj = r.wordType === 'verb' || r.wordType === 'adjective'
                  const cell =
                    'min-h-11 w-full rounded-xl border border-transparent bg-transparent px-2.5 py-1.5 text-label outline-none focus:border-accent focus:bg-surface'
                  return (
                    <Fragment key={r.id}>
                      <tr className={`border-t border-separator ${r.selected ? '' : 'opacity-50'}`}>
                        <td className="p-1 text-center">
                          <label className="tap-target inline-grid cursor-pointer place-items-center">
                            <input
                              type="checkbox"
                              className="h-5 w-5 accent-accent"
                              checked={r.selected}
                              onChange={(e) => patch(r.id, { selected: e.target.checked })}
                              aria-label={`${r.korean || 'Eintrag'} auswählen`}
                            />
                          </label>
                        </td>
                        <td className="p-1">
                          <input
                            className={`${cell} font-ko text-base font-semibold`}
                            lang="ko"
                            value={r.korean}
                            onChange={(e) => patch(r.id, { korean: e.target.value })}
                            aria-label="Koreanisch"
                          />
                          {r.duplicate && (
                            <Badge tone="warning" className="ml-2 mb-1">
                              bereits vorhanden
                            </Badge>
                          )}
                          {!r.duplicate && dupIds.has(r.id) && (
                            <Badge tone="warning" className="ml-2 mb-1">
                              ähnliche Bedeutung
                            </Badge>
                          )}
                        </td>
                        <td className="p-1">
                          <input
                            className={`${cell} ${r.review ? 'bg-warning/10' : ''}`}
                            value={r.german}
                            placeholder="Übersetzung fehlt"
                            onChange={(e) => patch(r.id, { german: e.target.value, review: false })}
                            aria-label="Deutsch"
                          />
                          {r.review && (
                            <Badge tone="warning" className="ml-2 mb-1">
                              bitte prüfen
                            </Badge>
                          )}
                          {!r.german.trim() && (
                            <Badge tone="danger" className="ml-2 mb-1">
                              Übersetzung fehlt
                            </Badge>
                          )}
                        </td>
                        <td className="p-1">
                          <input
                            className={`${cell} font-ko`}
                            lang="ko"
                            value={r.pronunciation}
                            onChange={(e) => patch(r.id, { pronunciation: e.target.value })}
                            aria-label="Aussprache"
                          />
                        </td>
                        <td className="p-1">
                          <select
                            className="min-h-11 rounded-xl border border-separator bg-surface px-2 py-1.5 text-sm text-label"
                            value={r.wordType}
                            onChange={(e) => patch(r.id, { wordType: e.target.value as WordType })}
                            aria-label="Wortart"
                          >
                            {Object.entries(WORD_TYPE_LABELS).map(([k, v]) => (
                              <option key={k} value={k}>
                                {v}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-1">
                          <input
                            className={cell}
                            value={r.tags}
                            onChange={(e) => patch(r.id, { tags: e.target.value })}
                            aria-label="Tags"
                          />
                        </td>
                        <td className="p-1 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {isConj && (
                              <IconButton
                                label="Beugungen anzeigen"
                                variant="secondary"
                                onClick={() => patch(r.id, { open: !r.open })}
                              >
                                <ChevronDown size={16} className={`transition ${r.open ? 'rotate-180' : ''}`} />
                              </IconButton>
                            )}
                            <IconButton
                              label="Zeile entfernen"
                              variant="plain"
                              className="text-danger hover:bg-danger/10"
                              onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}
                            >
                              <Trash2 size={16} />
                            </IconButton>
                          </div>
                        </td>
                      </tr>
                      {r.open && isConj && (
                        <tr className="bg-surface-2/60">
                          <td />
                          <td colSpan={6} className="p-3">
                            <div className="grid gap-2 sm:grid-cols-4">
                              {CONJUGATION_KEYS.map((k) => (
                                <div key={k}>
                                  <p className="mb-1 text-xs text-label-2">{CONJUGATION_LABELS[k].label}</p>
                                  <input
                                    className="input font-ko text-sm"
                                    lang="ko"
                                    value={r.conj[k] ?? ''}
                                    onChange={(e) => patch(r.id, { conj: { ...r.conj, [k]: e.target.value } })}
                                  />
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="space-y-2 rounded-2xl border border-separator bg-surface-2/50 p-3.5">
            <label className="block text-xs font-medium text-label-2" htmlFor="scan-target">
              In Ordner speichern
            </label>
            <select id="scan-target" className="input" value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">Ohne Ordner</option>
              {folderTree(folders).map(({ f, depth }) => (
                <option key={f.id} value={f.id}>
                  {'\u00a0\u00a0'.repeat(depth * 2)}
                  {f.name}
                </option>
              ))}
              <option value={NEW_FOLDER}>+ Neuer Ordner …</option>
            </select>
            {target === NEW_FOLDER && (
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  className="input"
                  placeholder="Name des neuen Ordners"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  aria-label="Name des neuen Ordners"
                />
                <select
                  className="input"
                  value={newParent}
                  onChange={(e) => setNewParent(e.target.value)}
                  aria-label="Neuer Ordner liegt in"
                >
                  <option value="">Oberste Ebene</option>
                  {folderTree(folders)
                    .filter(({ f }) => canAddSubfolder(folders, f.id))
                    .map(({ f, depth }) => (
                      <option key={f.id} value={f.id}>
                        {'\u00a0\u00a0'.repeat(depth * 2)}in „{f.name}“
                      </option>
                    ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => setRows([])}>
              Verwerfen
            </Button>
            <Button variant="primary" onClick={saveAll} disabled={!selected.length}>
              <Save size={16} /> Alle ausgewählten Wörter speichern ({selected.length})
            </Button>
          </div>
        </div>
      )}
    </Card>
  )
}
