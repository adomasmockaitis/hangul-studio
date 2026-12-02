import { effectiveFolder, folderPath, sortFolders } from './folders'
import type { Folder, WordItem } from '../types'

export type DictionaryPrintOrder = 'ko-de' | 'de-ko'

export interface DictionaryPrintOptions {
  words: WordItem[]
  folders: Folder[]
  selectedFolderIds: Set<string> | string[]
  includeNoFolder: boolean
  order: DictionaryPrintOrder
  date?: Date
}

/** Escaped HTML-Sonderzeichen (&, <, >, ", ') */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Ordner in Baumreihenfolge (Oberordner vor Unterordnern, je Ebene natürlich sortiert) */
function foldersInTreeOrder(folders: Folder[]): Folder[] {
  const out: Folder[] = []
  const walk = (parentId: string | null) => {
    for (const f of sortFolders(folders.filter((x) => x.parentId === parentId))) {
      out.push(f)
      walk(f.id)
    }
  }
  walk(null)
  return out
}

const byKorean = (a: WordItem, b: WordItem) => a.korean.localeCompare(b.korean, 'ko')

/** Erzeugt ein schlichtes, druckfertiges HTML-Dokument für das Wörterbuch. */
export function buildDictionaryPrintHtml({
  words,
  folders,
  selectedFolderIds,
  includeNoFolder,
  order,
  date = new Date(),
}: DictionaryPrintOptions): string {
  const allFolderIds = new Set(folders.map((f) => f.id))
  const selected = selectedFolderIds instanceof Set ? selectedFolderIds : new Set(selectedFolderIds)

  const byFolder = new Map<string | null, WordItem[]>()
  for (const w of words) {
    const fid = effectiveFolder(w, allFolderIds)
    if (fid === null ? !includeNoFolder : !selected.has(fid)) continue
    const list = byFolder.get(fid)
    if (list) list.push(w)
    else byFolder.set(fid, [w])
  }

  const sections: { title: string; items: WordItem[] }[] = []
  for (const f of foldersInTreeOrder(folders)) {
    if (!selected.has(f.id)) continue
    const items = byFolder.get(f.id)
    if (!items?.length) continue
    const path = folderPath(folders, f.id).map((x) => x.name).join(' › ')
    sections.push({ title: path || f.name, items: [...items].sort(byKorean) })
  }
  if (includeNoFolder) {
    const items = byFolder.get(null)
    if (items?.length) {
      sections.push({ title: 'Ohne Ordner', items: [...items].sort(byKorean) })
    }
  }

  const dateStr = date.toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })

  const headCells = order === 'ko-de'
    ? '<th>Koreanisch</th><th>Deutsch</th>'
    : '<th>Deutsch</th><th>Koreanisch</th>'

  const renderRow = (w: WordItem) => {
    const koCell = `<td class="ko" lang="ko">${escapeHtml(w.korean)}</td>`
    const deCell = `<td class="de">${escapeHtml(w.german)}</td>`
    return `<tr>${order === 'ko-de' ? koCell + deCell : deCell + koCell}</tr>`
  }

  const sectionsHtml = sections
    .map(
      (s) => `<section class="group">
  <h2>${escapeHtml(s.title)}</h2>
  <table>
    <thead><tr>${headCells}</tr></thead>
    <tbody>
      ${s.items.map(renderRow).join('\n      ')}
    </tbody>
  </table>
</section>`,
    )
    .join('\n')

  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8" />
<title>${escapeHtml('Hangul Studio – Wörterbuch')}</title>
<style>
  @page { size: A4; margin: 16mm 14mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    color: #111827;
    background: #ffffff;
    font-family: system-ui, 'Malgun Gothic', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif;
    font-size: 10.5pt;
    line-height: 1.45;
  }
  header {
    margin-bottom: 14pt;
    border-bottom: 1.5px solid #111827;
    padding-bottom: 6pt;
  }
  h1 {
    margin: 0;
    font-size: 16pt;
    font-weight: 700;
  }
  .date {
    margin: 2pt 0 0;
    font-size: 9.5pt;
    color: #4b5563;
  }
  .group {
    margin-top: 14pt;
  }
  h2 {
    margin: 0 0 6pt;
    font-size: 11.5pt;
    font-weight: 600;
    color: #1f2937;
    break-after: avoid;
    page-break-after: avoid;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
  }
  thead {
    display: table-header-group;
  }
  tr {
    break-inside: avoid;
    page-break-inside: avoid;
  }
  th, td {
    padding: 5pt 8pt;
    border-bottom: 1px solid #d1d5db;
    text-align: left;
    vertical-align: top;
    word-wrap: break-word;
  }
  th {
    font-size: 9pt;
    font-weight: 600;
    color: #4b5563;
    border-bottom: 1.5px solid #9ca3af;
  }
  .ko {
    font-size: 12.5pt;
    font-weight: 500;
  }
  .de {
    font-size: 10.5pt;
  }
</style>
</head>
<body>
<header>
  <h1>${escapeHtml('Hangul Studio – Wörterbuch')}</h1>
  <p class="date">${escapeHtml(dateStr)}</p>
</header>
${sectionsHtml}
</body>
</html>`
}

/** Druckt einen HTML-String über ein verstecktes iframe und entfernt dieses danach wieder. */
export function printHtml(html: string): void {
  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  iframe.setAttribute('aria-hidden', 'true')
  document.body.appendChild(iframe)

  const cleanup = () => {
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe)
  }

  const win = iframe.contentWindow
  const doc = iframe.contentDocument ?? win?.document
  if (!win || !doc) {
    cleanup()
    return
  }

  doc.open()
  doc.write(html)
  doc.close()

  win.addEventListener('afterprint', cleanup, { once: true })
  setTimeout(cleanup, 60_000)

  win.focus()
  win.print()
}
