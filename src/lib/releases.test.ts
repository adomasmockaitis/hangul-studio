import { describe, expect, it } from 'vitest'
import { LATEST_RELEASE, isFreshInstall, needsDriveHint, releasePopup, unseenReleases } from './releases'

const store = (data: Record<string, string>) => ({ getItem: (k: string) => (k in data ? data[k] : null) })

describe('Neu in Hangul Studio', () => {
  it('v1-Nutzer (ältere Release-ID gespeichert) sehen das 2.0-Fenster', () => {
    const s = store({ 'hangul-studio:seen-release': '2026-12-dictionary-pdf' })
    expect(releasePopup(false, s)?.majors[0].id).toBe(LATEST_RELEASE.id)
  })

  it('nach dem Schließen kein Fenster mehr', () => {
    const s = store({ 'hangul-studio:seen-release': LATEST_RELEASE.id })
    expect(unseenReleases(s)).toEqual([])
    expect(releasePopup(false, s)).toBeNull()
  })

  it('erkennt frühere Drive-Nutzer aus v1 (einmalig)', () => {
    expect(needsDriveHint(store({ 'hangul-studio:sync': JSON.stringify({ enabled: true }) }))).toBe(true)
    expect(needsDriveHint(store({ 'hangul-studio:sync': JSON.stringify({ enabled: false }) }))).toBe(false)
    expect(
      needsDriveHint(store({ 'hangul-studio:sync': JSON.stringify({ enabled: true }), 'hangul-studio-v2:drive-hint-done': '1' })),
    ).toBe(false)
  })

  it('ganz neue Nutzer gelten als Neuinstallation, v1-Nutzer nicht', () => {
    expect(isFreshInstall(store({}))).toBe(true)
    expect(isFreshInstall(store({ 'hangul-studio:words': '[]' }))).toBe(false)
    expect(isFreshInstall(store({ 'hangul-studio:seen-release': 'x' }))).toBe(false)
  })
})
