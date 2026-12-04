import { describe, expect, it } from 'vitest'
import { buildDictionaryPrintHtml } from './dictionaryPdf'
import type { Folder, WordItem } from '../types'

const f = (id: string, name: string, parentId: string | null = null): Folder => ({
  id,
  name,
  parentId,
  createdAt: 1,
  updatedAt: 1,
})

const w = (id: string, korean: string, german: string, folderId?: string): WordItem => ({
  id,
  korean,
  german,
  wordType: 'noun',
  tags: [],
  createdAt: 1,
  folderId,
  stats: { correctCount: 0, wrongCount: 0, lastReviewed: null, streak: 0, easeFactor: 2.5 },
})

describe('buildDictionaryPrintHtml', () => {
  const fixedDate = new Date(2026, 11, 2) // 02.12.2026

  it('escaped Sonderzeichen in Ordnernamen und Wörtern und behält Wörter ohne Deutsch', () => {
    const folders = [f('f1', 'A & B <Test>')]
    const words = [
      w('1', '사랑 <3', 'Liebe & "Herz" \'pur\'', 'f1'),
      w('2', '하늘', '', 'f1'),
    ]

    const html = buildDictionaryPrintHtml({
      words,
      folders,
      selectedFolderIds: new Set(['f1']),
      includeNoFolder: false,
      order: 'ko-de',
      date: fixedDate,
    })

    expect(html).toContain('Hangul Studio – Wörterbuch')
    expect(html).toContain('02.12.2026')
    expect(html).toContain('<h2>A &amp; B &lt;Test&gt;</h2>')
    expect(html).toContain('사랑 &lt;3')
    expect(html).toContain('Liebe &amp; &quot;Herz&quot; &#39;pur&#39;')
    expect(html).toContain('<td class="ko" lang="ko">하늘</td><td class="de"></td>')
    expect(html).not.toContain('Liebe & "Herz"')
  })

  it('gruppiert nach Ordnerpfad („Ober › Unter“), sortiert koreanisch und berücksichtigt Ohne Ordner', () => {
    const folders = [f('root', 'Kurs 1'), f('sub', 'Lektion 2', 'root')]
    const words = [
      w('1', '학교', 'Schule', 'sub'),
      w('2', '가방', 'Tasche', 'sub'),
      w('3', '물', 'Wasser'),
    ]

    const withNoFolder = buildDictionaryPrintHtml({
      words,
      folders,
      selectedFolderIds: new Set(['root', 'sub']),
      includeNoFolder: true,
      order: 'ko-de',
      date: fixedDate,
    })

    expect(withNoFolder).toContain('<h2>Kurs 1 › Lektion 2</h2>')
    expect(withNoFolder).toContain('<h2>Ohne Ordner</h2>')
    expect(withNoFolder.indexOf('가방')).toBeLessThan(withNoFolder.indexOf('학교'))
    expect(withNoFolder.indexOf('Kurs 1 › Lektion 2')).toBeLessThan(withNoFolder.indexOf('Ohne Ordner'))

    const withoutNoFolder = buildDictionaryPrintHtml({
      words,
      folders,
      selectedFolderIds: new Set(['sub']),
      includeNoFolder: false,
      order: 'ko-de',
      date: fixedDate,
    })

    expect(withoutNoFolder).not.toContain('Ohne Ordner')
    expect(withoutNoFolder).not.toContain('Wasser')
  })

  it('unterstützt beide Spalten-Reihenfolgen (Koreanisch → Deutsch und Deutsch → Koreanisch)', () => {
    const folders = [f('f1', 'Alltag')]
    const words = [w('1', '사과', 'Apfel', 'f1')]

    const koDe = buildDictionaryPrintHtml({
      words,
      folders,
      selectedFolderIds: new Set(['f1']),
      includeNoFolder: false,
      order: 'ko-de',
      date: fixedDate,
    })
    expect(koDe).toContain('<thead><tr><th>Koreanisch</th><th>Deutsch</th></tr></thead>')
    expect(koDe).toContain('<tr><td class="ko" lang="ko">사과</td><td class="de">Apfel</td></tr>')

    const deKo = buildDictionaryPrintHtml({
      words,
      folders,
      selectedFolderIds: new Set(['f1']),
      includeNoFolder: false,
      order: 'de-ko',
      date: fixedDate,
    })
    expect(deKo).toContain('<thead><tr><th>Deutsch</th><th>Koreanisch</th></tr></thead>')
    expect(deKo).toContain('<tr><td class="de">Apfel</td><td class="ko" lang="ko">사과</td></tr>')
  })

  it('sortiert Ordner natürlich („Lektion 2“ vor „Lektion 10“) und behandelt leere Auswahl sauber', () => {
    const folders = [f('f10', 'Lektion 10'), f('f2', 'Lektion 2')]
    const words = [w('1', '물', 'Wasser', 'f10'), w('2', '밥', 'Reis', 'f2')]

    const html = buildDictionaryPrintHtml({
      words,
      folders,
      selectedFolderIds: ['f10', 'f2'],
      includeNoFolder: false,
      order: 'ko-de',
      date: fixedDate,
    })
    expect(html.indexOf('<h2>Lektion 2</h2>')).toBeLessThan(html.indexOf('<h2>Lektion 10</h2>'))

    const empty = buildDictionaryPrintHtml({
      words,
      folders,
      selectedFolderIds: [],
      includeNoFolder: false,
      order: 'ko-de',
      date: fixedDate,
    })
    expect(empty).not.toContain('<section class="group">')
  })
})
