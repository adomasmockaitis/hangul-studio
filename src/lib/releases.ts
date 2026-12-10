/**
 * „Neu in Hangul Studio“-Fenster (übernommen aus v1).
 *
 * Neues sichtbares Update = neuer Eintrag ganz OBEN in RELEASES.
 * - size: 'major' → größeres Update mit 2–4 Funktionen (features): löst das Fenster aus.
 * - size: 'minor' → kleine Verbesserung (summary, ein Satz): löst allein KEIN Fenster aus, erscheint
 *                   aber als Zeile unter „Außerdem“, sobald ein großes Update angezeigt wird.
 * Das Fenster erscheint höchstens einmal pro Besuch: ein Fenster, bis zu 3 große Updates untereinander.
 * Neue Icons in ICONS in src/components/WhatsNew.tsx eintragen.
 */
export type ReleaseIcon = 'graduation' | 'book' | 'mic' | 'sparkles' | 'check' | 'layers' | 'cloud' | 'pen'

export interface Release {
  /** Eindeutige Kennung */
  id: string
  size: 'major' | 'minor'
  title: string
  subtitle: string
  /** Bei großen Updates: 2–4 Funktionen */
  features: { icon: ReleaseIcon; color: string; title: string; text: string }[]
  /** Bei kleinen Updates: ein Satz für die Zeile unter „Außerdem“ */
  summary?: string
}

export const RELEASES: Release[] = [
  {
    id: '2026-12-v2',
    size: 'major',
    title: 'Neu in Hangul Studio',
    subtitle: 'Hangul Studio 2.0',
    features: [
      {
        icon: 'graduation',
        color: '#007aff',
        title: 'Kurs-Pfad & Tages-Workout',
        text: 'Module von Hangul bis Vergangenheit mit Gold-Stufen, dazu jeden Tag eine kurze Runde aus Vokabeln, Grammatik und einem Impuls.',
      },
      {
        icon: 'book',
        color: '#ff9500',
        title: 'Geschichten aus deinen Wörtern',
        text: 'Kurze Geschichten mit anklickbaren Wörtern, Vorlesen und Quiz – auf Knopfdruck neu erzeugt aus den Wörtern, die du schon gelernt hast.',
      },
      {
        icon: 'mic',
        color: '#34c759',
        title: 'Sprechen & Aussprache',
        text: 'Übe Gespräche wie im Café oder beim Arzt per Sprach-Call und lass deine Aussprache Silbe für Silbe prüfen.',
      },
      {
        icon: 'check',
        color: '#af52de',
        title: 'Nur Gelerntes wird abgefragt',
        text: 'Quiz, Wiederholungen und Klausur nutzen nur Wörter, die du schon einmal gelernt hast. Neue Wörter kommen über „Neue Wörter lernen“ dazu.',
      },
    ],
  },
]

export const LATEST_RELEASE = RELEASES[0]

/** Derselbe Schlüssel wie in v1: wer v1 kennt, hat dort eine ältere ID gespeichert und sieht das 2.0-Fenster. */
export const SEEN_RELEASE_KEY = 'hangul-studio:seen-release'

export function getSeenRelease(storage: Pick<Storage, 'getItem'> | null = safeStorage()): string | null {
  try {
    return storage ? storage.getItem(SEEN_RELEASE_KEY) : LATEST_RELEASE.id
  } catch {
    return LATEST_RELEASE.id // ohne Speicher nicht dauernd anzeigen
  }
}

export function markReleaseSeen(id = LATEST_RELEASE.id, storage: Pick<Storage, 'setItem'> | null = safeStorage()): void {
  try {
    storage?.setItem(SEEN_RELEASE_KEY, id)
  } catch {
    /* ignore */
  }
}

/** Noch nicht gesehene Releases (neueste zuerst). Kennt jemand keinen Stand, sind es alle. */
export function unseenReleases(storage?: Pick<Storage, 'getItem'> | null): Release[] {
  const seen = getSeenRelease(storage)
  const i = RELEASES.findIndex((r) => r.id === seen)
  return i === -1 ? RELEASES : RELEASES.slice(0, i)
}

/**
 * Inhalt des Fensters oder null: nur wenn es ein ungesehenes GROSSES Update gibt – höchstens 3 davon,
 * dazu die ungesehenen kleinen als Zeilen. force: aus den Einstellungen das neueste große Update zeigen.
 */
export function releasePopup(force = false, storage?: Pick<Storage, 'getItem'> | null): { majors: Release[]; minors: Release[] } | null {
  const unseen = unseenReleases(storage)
  const majors = unseen.filter((r) => r.size === 'major').slice(0, 3)
  if (!majors.length) {
    if (!force) return null
    const latestMajor = RELEASES.find((r) => r.size === 'major')
    return latestMajor ? { majors: [latestMajor], minors: [] } : null
  }
  return { majors, minors: unseen.filter((r) => r.size === 'minor').slice(0, 5) }
}

/** v1-Nutzer mit Google-Drive-Abgleich (v1 speicherte ihn unter diesem Schlüssel); v2 hat stattdessen das Konto. */
const V1_DRIVE_SYNC_KEY = 'hangul-studio:sync'
const DRIVE_HINT_DONE_KEY = 'hangul-studio-v2:drive-hint-done'

export function needsDriveHint(storage: Pick<Storage, 'getItem'> | null = safeStorage()): boolean {
  try {
    if (!storage || storage.getItem(DRIVE_HINT_DONE_KEY) === '1') return false
    const raw = storage.getItem(V1_DRIVE_SYNC_KEY)
    return !!raw && (JSON.parse(raw) as { enabled?: boolean }).enabled === true
  } catch {
    return false
  }
}

export function markDriveHintDone(storage: Pick<Storage, 'setItem'> | null = safeStorage()): void {
  try {
    storage?.setItem(DRIVE_HINT_DONE_KEY, '1')
  } catch {
    /* ignore */
  }
}

/** Ganz neue Nutzer (nie v1 benutzt) lernen v2 über das Onboarding kennen und brauchen das 2.0-Fenster nicht. */
export function isFreshInstall(storage: Pick<Storage, 'getItem'> | null = safeStorage()): boolean {
  try {
    return !!storage && storage.getItem(SEEN_RELEASE_KEY) === null && storage.getItem('hangul-studio:words') === null
  } catch {
    return false
  }
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null
  } catch {
    return null
  }
}
