/**
 * Druckfertiges A4-Übungsblatt (Seite 1: Aufgaben, Seite 2: Lösungen) aus den
 * schwächsten Grammatik-Themen nach dem Muster von v1 `dictionaryPdf.ts`.
 */
import { A1_PART_1, A1_PART_2 } from '../../data/a1StarterPacks'
import { ERROR_SPOTTING_ITEMS, type ErrorSpottingSet } from '../../data/errorSpotting'
import type { Folder, SentenceHistory, WordItem } from '../../types'
import { buildContrastDrill, getContrastSetMeta, loadGrammarStats, rankWeakSets, type DrillTask } from './drills'
import { conjugate, type ConjugateOptions } from './morphology'
import type { GrammarSetId } from './templates'

export interface WorksheetGapItem {
  number: number
  set: GrammarSetId
  koMasked: string
  koFull: string
  de: string
  deHint?: string
  answer: string
  explanation: string
}

export interface WorksheetErrorItem {
  number: number
  set: ErrorSpottingSet
  koWrong: string
  koKorrekt: string
  de: string
  wrongToken: string
  correction: string
  explanation: string
}

export interface WorksheetConjItem {
  number: number
  lemma: string
  de: string
  formLabel: string
  answer: string
  explanation: string
}

export interface WorksheetData {
  title: string
  createdAt: Date
  focusSets: readonly GrammarSetId[]
  gapItems: readonly WorksheetGapItem[]
  errorItems: readonly WorksheetErrorItem[]
  conjItems: readonly WorksheetConjItem[]
}

export interface WorksheetOptions {
  sets?: readonly GrammarSetId[]
  words?: readonly WordItem[]
  folders?: readonly Folder[]
  sentenceHistory?: SentenceHistory
  gapCount?: number
  errorCount?: number
  conjCount?: number
  seed?: number
  date?: Date
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

const CONJ_PROMPTS: readonly { label: string; opts: ConjugateOptions }[] = [
  { label: 'Präsens informell (-아요/-어요)', opts: { tense: 'present', style: 'informal', honorific: false } },
  { label: 'Präsens formell (-습니다/-ㅂ니다)', opts: { tense: 'present', style: 'formal', honorific: false } },
  { label: 'Vergangenheit informell (-았/었어요)', opts: { tense: 'past', style: 'informal', honorific: false } },
  { label: 'Honorativ Präsens (-(으)세요)', opts: { tense: 'present', style: 'informal', honorific: true } },
  { label: 'Verneinung kurz (안)', opts: { tense: 'present', style: 'informal', honorific: false, negation: 'an' } },
  { label: 'Verneinung lang (-지 않다)', opts: { tense: 'present', style: 'informal', honorific: false, negation: 'ji-anta' } },
]

export function generateWorksheetData(options: WorksheetOptions = {}): WorksheetData {
  const seed = options.seed ?? Date.now()
  const focusSets: readonly GrammarSetId[] =
    options.sets && options.sets.length > 0
      ? options.sets
      : rankWeakSets(loadGrammarStats()).slice(0, 3)

  const gapCount = options.gapCount ?? 12
  const errorCount = options.errorCount ?? 6
  const conjCount = options.conjCount ?? 6

  // 1. Kontrast-Lückensätze aus den gewählten Fokus-Sets
  const perSet = Math.max(2, Math.ceil(gapCount / focusSets.length))
  const collected: DrillTask[] = []
  const seenIds = new Set<string>()

  for (let i = 0; i < focusSets.length; i++) {
    const tasks = buildContrastDrill({
      set: focusSets[i],
      mode: 'contrast',
      count: perSet,
      seed: seed + i * 313,
      words: options.words,
      folders: options.folders,
      sentenceHistory: options.sentenceHistory,
    })
    for (const t of tasks) {
      if (seenIds.has(t.id)) continue
      seenIds.add(t.id)
      collected.push(t)
    }
  }

  const gapItems: WorksheetGapItem[] = collected.slice(0, gapCount).map((t, idx) => ({
    number: idx + 1,
    set: t.set,
    koMasked: t.koMasked,
    koFull: t.ko,
    de: t.de,
    deHint: t.deHint,
    answer: t.blanks.map((b) => b.answer).join(' · '),
    explanation: t.explanation,
  }))

  // 2. Finde-den-Fehler-Aufgaben passend zu den Fokus-Sets
  const allowedErrorSets = new Set<ErrorSpottingSet>(
    focusSets.filter((s): s is ErrorSpottingSet => s !== 'G'),
  )
  const errorPool = ERROR_SPOTTING_ITEMS.filter(
    (item) => allowedErrorSets.size === 0 || allowedErrorSets.has(item.set),
  )
  const fallbackPool = errorPool.length >= errorCount ? errorPool : ERROR_SPOTTING_ITEMS
  const errorItems: WorksheetErrorItem[] = fallbackPool.slice(0, errorCount).map((item, idx) => ({
    number: idx + 1,
    set: item.set,
    koWrong: item.tokens.join(' '),
    koKorrekt: item.koKorrekt,
    de: item.de,
    wrongToken: item.tokens[item.errorIndex],
    correction: item.correction,
    explanation: item.explanation.map((e) => e.text).join(' '),
  }))

  // 3. Beugungs-Aufgaben über morphology.ts
  const starterVerbs = [...A1_PART_1.words, ...A1_PART_2.words].filter(
    (w) => (w.wordType === 'verb' || w.wordType === 'adjective') && w.korean !== '이다' && w.korean !== '아니다',
  )
  const userVerbs = (options.words ?? []).filter(
    (w) => (w.wordType === 'verb' || w.wordType === 'adjective') && w.korean.endsWith('다') && w.korean !== '이다',
  )
  const verbPool = [
    ...userVerbs.map((w) => ({ korean: w.korean, german: w.german })),
    ...starterVerbs.map((w) => ({ korean: w.korean, german: w.german })),
  ]
  const seenLemmas = new Set<string>()
  const uniqueVerbs = verbPool.filter((v) => {
    if (seenLemmas.has(v.korean)) return false
    seenLemmas.add(v.korean)
    return true
  })

  const conjItems: WorksheetConjItem[] = []
  for (let i = 0; i < conjCount && uniqueVerbs.length > 0; i++) {
    const v = uniqueVerbs[(Math.abs(seed) + i * 7) % uniqueVerbs.length]
    const spec = CONJ_PROMPTS[i % CONJ_PROMPTS.length]
    try {
      const res = conjugate(v.korean, spec.opts)
      conjItems.push({
        number: i + 1,
        lemma: v.korean,
        de: v.german,
        formLabel: spec.label,
        answer: res.form,
        explanation: res.explanation,
      })
    } catch {
      /* einzelnes unpassendes Nutzer-Lemma überspringen */
    }
  }

  return {
    title: 'Hangul Studio – Kontrastives Grammatik-Übungsblatt',
    createdAt: options.date ?? new Date(),
    focusSets,
    gapItems,
    errorItems,
    conjItems,
  }
}

export function buildWorksheetHtml(data: WorksheetData): string {
  const dateStr = data.createdAt.toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
  const focusLabel = data.focusSets
    .map((s) => getContrastSetMeta(s).title.replace(/^Set [A-G] · /, `Set ${s}: `))
    .join(' · ')

  const gapHtml = data.gapItems
    .map(
      (item) => `<li class="task">
  <div class="ko-line" lang="ko">${item.number}. ${escapeHtml(item.koMasked.replace(/\(___\)/g, '____________'))}</div>
  <div class="de-line">${escapeHtml(item.de)}${item.deHint ? ` <span class="hint">(${escapeHtml(item.deHint)})</span>` : ''} <span class="tag">Set ${escapeHtml(item.set)}</span></div>
</li>`,
    )
    .join('\n')

  const errorHtml = data.errorItems
    .map(
      (item) => `<li class="task">
  <div class="ko-line" lang="ko">${item.number}. ${escapeHtml(item.koWrong)}</div>
  <div class="de-line">${escapeHtml(item.de)} · Korrektur: ____________________</div>
</li>`,
    )
    .join('\n')

  const conjHtml = data.conjItems
    .map(
      (item) => `<li class="task">
  <div class="ko-line" lang="ko">${item.number}. ${escapeHtml(item.lemma)} <span class="hint">(${escapeHtml(item.de)})</span> → ____________________</div>
  <div class="de-line">${escapeHtml(item.formLabel)}</div>
</li>`,
    )
    .join('\n')

  const solGapHtml = data.gapItems
    .map(
      (item) => `<li>
  <strong lang="ko">${item.number}. ${escapeHtml(item.answer)}</strong> — <span lang="ko">${escapeHtml(item.koFull)}</span>
  <div class="expl">${escapeHtml(item.explanation)}</div>
</li>`,
    )
    .join('\n')

  const solErrorHtml = data.errorItems
    .map(
      (item) => `<li>
  <strong lang="ko">${item.number}. ${escapeHtml(item.wrongToken)} → ${escapeHtml(item.correction)}</strong> — <span lang="ko">${escapeHtml(item.koKorrekt)}</span>
  <div class="expl">${escapeHtml(item.explanation)}</div>
</li>`,
    )
    .join('\n')

  const solConjHtml = data.conjItems
    .map(
      (item) => `<li>
  <strong lang="ko">${item.number}. ${escapeHtml(item.lemma)} → ${escapeHtml(item.answer)}</strong> (${escapeHtml(item.formLabel)})
  <div class="expl">${escapeHtml(item.explanation)}</div>
</li>`,
    )
    .join('\n')

  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(data.title)}</title>
<style>
  @page { size: A4; margin: 15mm 14mm; }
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
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 12pt;
    border-bottom: 1.5px solid #111827;
    padding-bottom: 8pt;
    margin-bottom: 12pt;
  }
  h1 { margin: 0; font-size: 15pt; font-weight: 700; }
  .meta { margin: 2pt 0 0; font-size: 9pt; color: #4b5563; }
  .name-box { font-size: 9.5pt; color: #374151; white-space: nowrap; }
  h2 {
    margin: 14pt 0 6pt;
    font-size: 11.5pt;
    font-weight: 700;
    color: #1f2937;
    border-left: 3pt solid #0a84ff;
    padding-left: 6pt;
    break-after: avoid;
    page-break-after: avoid;
  }
  ol.tasks {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .task {
    padding: 5.5pt 0;
    border-bottom: 1px solid #e5e7eb;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .ko-line { font-size: 12pt; font-weight: 600; }
  .de-line { font-size: 9.5pt; color: #4b5563; margin-top: 2pt; }
  .hint { font-weight: 400; color: #6b7280; }
  .tag {
    display: inline-block;
    margin-left: 4pt;
    padding: 0 5pt;
    border-radius: 999px;
    background: #f3f4f6;
    font-size: 8pt;
    color: #374151;
  }
  .solutions-page {
    break-before: page;
    page-break-before: always;
  }
  .solutions-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .solutions-list li {
    padding: 4pt 0;
    border-bottom: 1px solid #e5e7eb;
    font-size: 9.5pt;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .expl { color: #4b5563; font-size: 8.8pt; margin-top: 1.5pt; }
</style>
</head>
<body>
  <header>
    <div>
      <h1>${escapeHtml(data.title)}</h1>
      <p class="meta">${escapeHtml(dateStr)} · Fokus: ${escapeHtml(focusLabel)}</p>
    </div>
    <div class="name-box">Name: ________________________</div>
  </header>

  <section>
    <h2>1. Kontrast-Lückensätze (Partikeln, Verneinung &amp; Zeitformen)</h2>
    <ol class="tasks">${gapHtml}</ol>
  </section>

  ${
    data.errorItems.length > 0
      ? `<section>
    <h2>2. Finde den Fehler! (Markiere das falsche Wort und schreibe die Korrektur)</h2>
    <ol class="tasks">${errorHtml}</ol>
  </section>`
      : ''
  }

  ${
    data.conjItems.length > 0
      ? `<section>
    <h2>3. Verb- &amp; Adjektiv-Beugung</h2>
    <ol class="tasks">${conjHtml}</ol>
  </section>`
      : ''
  }

  <div class="solutions-page">
    <header>
      <div>
        <h1>Lösungsblatt – ${escapeHtml(data.title)}</h1>
        <p class="meta">${escapeHtml(dateStr)}</p>
      </div>
    </header>

    <section>
      <h2>Lösungen Teil 1 · Kontrast-Lückensätze</h2>
      <ol class="solutions-list">${solGapHtml}</ol>
    </section>

    ${
      data.errorItems.length > 0
        ? `<section>
      <h2>Lösungen Teil 2 · Finde den Fehler!</h2>
      <ol class="solutions-list">${solErrorHtml}</ol>
    </section>`
        : ''
    }

    ${
      data.conjItems.length > 0
        ? `<section>
      <h2>Lösungen Teil 3 · Verb- &amp; Adjektiv-Beugung</h2>
      <ol class="solutions-list">${solConjHtml}</ol>
    </section>`
        : ''
    }
  </div>
</body>
</html>`
}

/** Druckt das Übungsblatt über ein verstecktes iframe (oder öffnet Druckansicht als Fallback). */
export function printWorksheet(data: WorksheetData): void {
  const html = buildWorksheetHtml(data)
  if (typeof document === 'undefined') return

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
