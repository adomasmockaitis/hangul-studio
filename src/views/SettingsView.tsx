import { useRef, useState, type ReactNode } from 'react'
import {
  Activity,
  ChevronLeft,
  Cloud,
  Database,
  Download,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  LogOut,
  Monitor,
  Moon,
  PenLine,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { useAccount, useStorageMode } from '../account'
import {
  Badge,
  Button,
  List,
  ListRow,
  PageHeader,
  SegmentedControl,
  Sheet,
  Toggle,
  useConfirm,
} from '../components/ui'
import { AI_PROFILES, MODEL_CHAINS, PROFILE_LABELS, type AiProfile } from '../lib/aiModels'
import { aiRouter, type CheckResult } from '../lib/aiRouter'
import { navigate } from '../lib/route'
import { playSound } from '../lib/sounds'
import { useApp } from '../store'
import type { CanvasBackground, KeyboardLayout, ThemeMode } from '../types'

type SectionId = 'konto' | 'ki' | 'schreiben' | 'darstellung' | 'daten'

const SECTIONS: Record<SectionId, { title: string; subtitle: string; icon: LucideIcon; color: string }> = {
  konto: {
    title: 'Konto & Sync',
    subtitle: 'Anmeldung, Geräte-Abgleich und API-Key im Konto',
    icon: Cloud,
    color: '#248a3d',
  },
  ki: {
    title: 'KI & Modelle',
    subtitle: 'Gemini-API-Key und Live-Check aller Modellketten',
    icon: Sparkles,
    color: '#0071e3',
  },
  schreiben: {
    title: 'Schreiben & Eingabe',
    subtitle: 'Schreibhand, Stift-Modus, Tastatur und Zeichenfeld',
    icon: PenLine,
    color: '#c96a00',
  },
  darstellung: {
    title: 'Darstellung',
    subtitle: 'Erscheinungsbild, Romanisierung und Lese-Tint',
    icon: Sun,
    color: '#5856d6',
  },
  daten: {
    title: 'Daten',
    subtitle: 'Backup-Export, Import (v1/v3) und Zurücksetzen',
    icon: Database,
    color: '#636366',
  },
}

function formatAgo(ts: number | null): string {
  if (!ts) return 'noch nie'
  const sec = Math.max(0, Math.round((Date.now() - ts) / 1000))
  if (sec < 60) return 'gerade eben'
  const min = Math.round(sec / 60)
  if (min < 60) return `vor ${min} Min.`
  const h = Math.round(min / 60)
  if (h < 24) return `vor ${h} Std.`
  return `vor ${Math.round(h / 24)} Tagen`
}

function SettingRow({
  title,
  desc,
  children,
  stack = false,
}: {
  title: string
  desc?: string
  children: ReactNode
  stack?: boolean
}) {
  return (
    <div className={`flex gap-3 p-4 ${stack ? 'flex-col' : 'flex-wrap items-center justify-between'}`}>
      <div className="min-w-0 max-w-md">
        <p className="text-sm font-semibold text-label">{title}</p>
        {desc && <p className="mt-0.5 text-xs text-label-2">{desc}</p>}
      </div>
      {children}
    </div>
  )
}

function SectionCard({ title, footer, children }: { title: string; footer?: string; children: ReactNode }) {
  return (
    <section className="push-in mb-6">
      <h2 className="mb-1.5 px-4 text-xs font-medium text-label-2">{title}</h2>
      <div className="card divide-y divide-separator overflow-hidden">{children}</div>
      {footer && <p className="mt-1.5 px-4 text-xs text-label-2">{footer}</p>}
    </section>
  )
}

function AccountSection() {
  const acc = useAccount()
  const storageMode = useStorageMode()
  const { settings } = useApp()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [create, setCreate] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [delSheet, setDelSheet] = useState(false)
  const [delBusy, setDelBusy] = useState(false)
  const [delMsg, setDelMsg] = useState('')

  const handleSignIn = async (how: Parameters<typeof acc.signIn>[0]) => {
    setBusy(true)
    setNote('')
    const ok = await acc.signIn(how)
    if (ok) await acc.enable()
    setBusy(false)
  }

  const handleDeleteAccount = async () => {
    setDelBusy(true)
    setDelMsg('')
    const err = await acc.deleteAll()
    setDelMsg(err ?? 'Dein Konto und alle Daten darin wurden gelöscht. Auf diesem Gerät bleibt alles erhalten.')
    setDelBusy(false)
  }

  return (
    <>
      <SectionCard
        title="Speicherort"
        footer="Es gibt genau zwei Speicherorte: lokal auf diesem Gerät oder im Hangul-Studio-Konto (Frankfurt, Google/E-Mail)."
      >
        <div className="flex items-center gap-3 p-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent" aria-hidden>
            {storageMode === 'account' ? <Cloud size={20} /> : <HardDrive size={20} />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-label">
              {storageMode === 'account' ? 'Hangul-Studio-Konto aktiv' : 'Nur auf diesem Gerät'}
            </p>
            <p className="text-xs text-label-2">
              {acc.user
                ? acc.enabled
                  ? `Angemeldet als ${acc.user.email ?? 'Google-Konto'} · letzter Abgleich ${formatAgo(acc.lastSync)}`
                  : `Angemeldet als ${acc.user.email ?? 'Google-Konto'} · Abgleich pausiert`
                : 'Daten bleiben lokal in IndexedDB; Anmeldung jederzeit optional.'}
            </p>
          </div>
          <Badge tone={storageMode === 'account' ? 'success' : 'neutral'}>
            {storageMode === 'account' ? 'Konto' : 'Lokal'}
          </Badge>
        </div>

        {!acc.available ? (
          <div className="p-4 text-sm text-label-2">Konten sind in dieser Build-Konfiguration nicht eingerichtet.</div>
        ) : !acc.user ? (
          <div className="space-y-3 p-4">
            <Button variant="primary" fullWidth loading={busy} onClick={() => void handleSignIn({ google: true })}>
              <UserRound size={16} /> Mit Google anmelden
            </Button>
            <div className="flex items-center gap-3 text-xs text-label-3">
              <span className="h-px flex-1 bg-separator" />
              oder mit E-Mail
              <span className="h-px flex-1 bg-separator" />
            </div>
            <form
              className="space-y-2.5"
              onSubmit={(e) => {
                e.preventDefault()
                void handleSignIn({ email, password, create })
              }}
            >
              <input
                className="input"
                type="email"
                autoComplete="email"
                placeholder="E-Mail-Adresse"
                aria-label="E-Mail-Adresse"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <input
                className="input"
                type="password"
                autoComplete={create ? 'new-password' : 'current-password'}
                placeholder={create ? 'Neues Passwort (mind. 6 Zeichen)' : 'Passwort'}
                aria-label="Passwort"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Button type="submit" variant="secondary" fullWidth loading={busy} disabled={!email.trim() || !password}>
                {create ? 'Konto anlegen' : 'Mit E-Mail anmelden'}
              </Button>
            </form>
            <div className="flex flex-wrap justify-between gap-2 text-xs">
              <button
                type="button"
                className="tap-target font-medium text-accent hover:underline"
                onClick={() => setCreate((c) => !c)}
              >
                {create ? 'Ich habe schon ein Konto' : 'Neues Konto anlegen'}
              </button>
              {!create && (
                <button
                  type="button"
                  className="tap-target text-label-2 hover:text-label disabled:opacity-45"
                  disabled={!email.trim()}
                  onClick={async () => setNote(await acc.forgotPassword(email))}
                >
                  Passwort vergessen?
                </button>
              )}
            </div>
            {(acc.error || note) && (
              <p className={`text-xs ${acc.error ? 'text-danger' : 'text-success'}`}>{acc.error || note}</p>
            )}
          </div>
        ) : (
          <div className="space-y-3 p-4">
            <div className="flex flex-wrap gap-2">
              {acc.enabled ? (
                <Button
                  variant="primary"
                  loading={acc.state === 'syncing'}
                  onClick={() => void acc.syncNow()}
                >
                  <RefreshCw size={16} /> Jetzt synchronisieren
                </Button>
              ) : (
                <Button variant="primary" onClick={() => void acc.enable()}>
                  <Cloud size={16} /> Abgleich einschalten
                </Button>
              )}
              {acc.enabled && (
                <Button variant="secondary" onClick={acc.disable}>
                  Nur lokal speichern
                </Button>
              )}
              <Button variant="secondary" onClick={() => void acc.signOut()}>
                <LogOut size={16} /> Abmelden
              </Button>
            </div>
            {acc.state === 'error' && acc.error && <p className="text-xs text-danger">{acc.error}</p>}
          </div>
        )}
      </SectionCard>

      <SectionCard
        title="Gemini-API-Key im Konto (Opt-in)"
        footer="Standardmäßig bleibt der Key ausschließlich lokal auf diesem Gerät. Bei Opt-in wird er geschützt in deinem Nutzerdokument abgelegt."
      >
        <SettingRow
          title="Gemini-API-Key im Konto speichern"
          desc={
            acc.user
              ? acc.accountKeySaved
                ? 'Ein API-Key ist aktuell in deinem Konto gespeichert.'
                : 'Speichert deinen Key geschützt im Konto für Handy & iPad.'
              : 'Bitte zuerst mit deinem Konto anmelden.'
          }
        >
          <Toggle
            checked={settings.syncApiKeyInAccount}
            disabled={!acc.user || acc.accountKeyBusy}
            onChange={(on) => void acc.setSyncApiKeyInAccount(on)}
            label="Gemini-API-Key im Konto speichern"
          />
        </SettingRow>
        <SettingRow
          title="Gespeicherten Key serverseitig löschen"
          desc="Entfernt den Key sofort aus deinem Konto. Dein lokaler Key auf diesem Gerät bleibt erhalten."
        >
          <Button
            variant="secondary"
            disabled={!acc.user || acc.accountKeyBusy}
            loading={acc.accountKeyBusy}
            onClick={() => void acc.removeAccountApiKey()}
          >
            <KeyRound size={15} /> Key aus Konto entfernen
          </Button>
        </SettingRow>
      </SectionCard>

      {acc.user && (
        <SectionCard title="Konto verwalten">
          <SettingRow
            title="Konto und Cloud-Daten löschen"
            desc="Löscht dein Firebase-Konto sowie alle synchronisierten Daten. Lokale Daten auf diesem Gerät bleiben erhalten."
          >
            <Button
              variant="destructive"
              onClick={() => {
                setDelMsg('')
                setDelSheet(true)
              }}
            >
              <Trash2 size={15} /> Konto löschen
            </Button>
          </SettingRow>
        </SectionCard>
      )}

      <Sheet open={delSheet} onClose={() => setDelSheet(false)} title="Konto und alle Daten löschen?">
        <div className="space-y-3">
          <p className="text-sm text-label-2">
            Alle synchronisierten Daten in deinem Hangul-Studio-Konto (inklusive gespeichertem API-Key) und das Konto
            selbst werden sofort gelöscht. Auf diesem Gerät bleibt alles erhalten.
          </p>
          <Button variant="destructive" fullWidth loading={delBusy} onClick={() => void handleDeleteAccount()}>
            <Trash2 size={16} /> Endgültig löschen
          </Button>
          {delMsg && <p className="text-xs text-label-2">{delMsg}</p>}
          <Button variant="secondary" fullWidth onClick={() => setDelSheet(false)}>
            {delMsg ? 'Schließen' : 'Abbrechen'}
          </Button>
        </div>
      </Sheet>
    </>
  )
}

function AiSection() {
  const { settings, updateSettings } = useApp()
  const [showKey, setShowKey] = useState(false)
  const [checking, setChecking] = useState(false)
  const [checkErr, setCheckErr] = useState('')
  const [results, setResults] = useState<CheckResult[]>([])

  const hasKey = Boolean(settings.geminiApiKey.trim())
  const openBreakers = aiRouter.breakerState()
  const openCount = Object.keys(openBreakers).length

  const runLiveCheck = async () => {
    if (!hasKey || checking) return
    setChecking(true)
    setCheckErr('')
    setResults([])
    try {
      await aiRouter.liveCheck(undefined, (r) => {
        setResults((prev) => [...prev, r])
      })
    } catch (e) {
      setCheckErr(e instanceof Error ? e.message : 'Modell-Check fehlgeschlagen.')
    } finally {
      setChecking(false)
    }
  }

  const byProfile = AI_PROFILES.reduce<Record<AiProfile, CheckResult[]>>(
    (acc, p) => {
      acc[p] = results.filter((r) => r.profile === p)
      return acc
    },
    {
      fastVision: [],
      heavyReasoning: [],
      lightText: [],
      liveAudio: [],
      transcribe: [],
      tts: [],
    },
  )

  return (
    <>
      <SectionCard
        title="Gemini-API-Key"
        footer="Alle Anfragen senden den Key ausschließlich über den Header x-goog-api-key (nie in URLs). Ohne Key funktionieren Offline-Funktionen weiter."
      >
        <SettingRow
          title="API-Key eingeben"
          desc="Aus Google AI Studio. Beim Ändern werden Router und Live-Audio-Sitzung sofort zurückgesetzt."
          stack
        >
          <div className="flex w-full gap-2">
            <input
              className="input flex-1"
              type={showKey ? 'text' : 'password'}
              autoComplete="off"
              spellCheck={false}
              placeholder="AIza…"
              aria-label="Gemini-API-Key"
              value={settings.geminiApiKey}
              onChange={(e) => updateSettings({ geminiApiKey: e.target.value })}
            />
            <Button
              variant="secondary"
              aria-label={showKey ? 'Key verbergen' : 'Key anzeigen'}
              onClick={() => setShowKey((s) => !s)}
            >
              {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
            </Button>
            {hasKey && (
              <Button variant="secondary" onClick={() => updateSettings({ geminiApiKey: '' })}>
                Leeren
              </Button>
            )}
          </div>
        </SettingRow>
      </SectionCard>

      <SectionCard
        title="1-Klick-Modell-Check"
        footer="Testet jedes REST-Modell der hinterlegten Reserveketten live mit einer Mini-Anfrage und aktualisiert den Circuit Breaker."
      >
        <div className="space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" disabled={!hasKey} loading={checking} onClick={() => void runLiveCheck()}>
              <Activity size={16} /> {checking ? 'Prüfe Modelle…' : 'Modell-Check starten'}
            </Button>
            {openCount > 0 && (
              <Button
                variant="secondary"
                onClick={() => {
                  aiRouter.resetBreaker()
                  setResults([])
                }}
              >
                <RotateCcw size={15} /> Pause zurücksetzen ({openCount})
              </Button>
            )}
            {!hasKey && <span className="text-xs text-label-2">Bitte zuerst einen API-Key eintragen.</span>}
          </div>
          {checkErr && <p className="text-xs text-danger">{checkErr}</p>}
          {results.length > 0 && (
            <div className="space-y-3 pt-1">
              {AI_PROFILES.filter((p) => byProfile[p].length > 0).map((profile) => (
                <div key={profile} className="rounded-xl border border-separator bg-page p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-label">{PROFILE_LABELS[profile].label}</p>
                    <span className="text-caption text-label-3">{PROFILE_LABELS[profile].use}</span>
                  </div>
                  <ul className="space-y-1.5">
                    {byProfile[profile].map((r) => (
                      <li
                        key={`${r.profile}-${r.model}`}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-mono text-label">{r.model}</span>
                        <span className="flex items-center gap-2">
                          <span className="tabular-nums text-label-2">{r.ms} ms</span>
                          {r.ok ? (
                            <Badge tone="success">Bereit</Badge>
                          ) : (
                            <Badge tone={r.status === 429 || r.status === 503 ? 'warning' : 'danger'}>
                              {r.status ? `HTTP ${r.status}` : r.reason ?? 'Fehler'}
                            </Badge>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      </SectionCard>

      <SectionCard title="Aktive Fähigkeits-Profile">
        {AI_PROFILES.map((p) => {
          const last = aiRouter.lastSuccess(p)
          return (
            <div key={p} className="space-y-1 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-label">{PROFILE_LABELS[p].label}</p>
                {last && <Badge tone="accent">Zuletzt ok: {last}</Badge>}
              </div>
              <p className="text-xs text-label-2">{PROFILE_LABELS[p].use}</p>
              <p className="text-caption text-label-3">
                Kette: {MODEL_CHAINS[p].map((m) => m.id).join(' → ')}
              </p>
            </div>
          )
        })}
      </SectionCard>
    </>
  )
}

function WritingSection() {
  const { settings, updateSettings } = useApp()

  return (
    <SectionCard
      title="Schreiben & Eingabe"
      footer="Alle Eingabehilfen greifen direkt in Übungs-Screens mit Zeichenfeld und virtueller 2-Set-Tastatur."
    >
      <SettingRow
        title="Schreibhand"
        desc="Werkzeuge und der Prüfen-Knopf liegen auf der gegenüberliegenden Seite, um Fehlklicks zu vermeiden."
      >
        <SegmentedControl<'right' | 'left'>
          label="Schreibhand"
          value={settings.handedness}
          onChange={(handedness) => updateSettings({ handedness })}
          options={[
            { value: 'right', label: 'Rechts' },
            { value: 'left', label: 'Links' },
          ]}
        />
      </SettingRow>

      <SettingRow
        title="Nur-Stift-Modus"
        desc="Zeichenfeld zeichnet auf Touch-Geräten nur noch mit Eingabestift (Maus am Desktop bleibt nutzbar)."
      >
        <Toggle
          checked={settings.penOnlyMode}
          onChange={(penOnlyMode) => updateSettings({ penOnlyMode })}
          label="Nur-Stift-Modus"
        />
      </SettingRow>

      <SettingRow
        title="Tastatur-Layout"
        desc="Belegung für die virtuelle 2-Set-(Dubeolsik)-Tastatur."
      >
        <SegmentedControl<KeyboardLayout>
          label="Tastatur-Layout"
          value={settings.keyboardLayout}
          onChange={(keyboardLayout) => updateSettings({ keyboardLayout })}
          options={[
            { value: 'de', label: 'DE (QWERTZ)' },
            { value: 'en', label: 'EN (QWERTY)' },
          ]}
        />
      </SettingRow>

      <SettingRow
        title="Zeichenfeld-Stil"
        desc="Hilfslinien für Silbenblöcke und Buchstaben."
      >
        <select
          className="input !w-auto min-w-48"
          aria-label="Zeichenfeld-Stil"
          value={settings.canvasBackground}
          onChange={(e) => updateSettings({ canvasBackground: e.target.value as CanvasBackground })}
        >
          <option value="hangul">Silbenraster</option>
          <option value="grid">Kariert</option>
          <option value="lined">Liniert</option>
          <option value="blank">Blanko</option>
        </select>
      </SettingRow>
    </SectionCard>
  )
}

function AppearanceSection() {
  const { settings, updateSettings } = useApp()

  return (
    <SectionCard
      title="Darstellung"
      footer="Ruhiges, augenschonendes Off-White im Hellmodus und weiches Anthrazit im Dunkelmodus."
    >
      <SettingRow title="Erscheinungsbild">
        <SegmentedControl<ThemeMode>
          label="Erscheinungsbild"
          value={settings.theme}
          onChange={(theme) => updateSettings({ theme })}
          options={[
            { value: 'light', label: <><Sun size={14} /> Hell</> },
            { value: 'dark', label: <><Moon size={14} /> Dunkel</> },
            { value: 'system', label: <><Monitor size={14} /> System</> },
          ]}
        />
      </SettingRow>

      <SettingRow
        title="Romanisierung im Reader"
        desc="Zeigt im Wort-Popover von Geschichten zusätzlich zur Hangul-Aussprache die lateinische Umschrift."
      >
        <Toggle
          checked={settings.showRomanization}
          onChange={(showRomanization) => updateSettings({ showRomanization })}
          label="Romanisierung anzeigen"
        />
      </SettingRow>

      <SettingRow
        title="Lese-Tint (Hanji-Papier)"
        desc="Sanfter, warmer Papier-Hintergrund beim Lesen längerer koreanischer Texte."
      >
        <Toggle
          checked={settings.readerTint}
          onChange={(readerTint) => updateSettings({ readerTint })}
          label="Lese-Tint"
        />
      </SettingRow>

      <div className="p-4">
        <p className="mb-2 text-xs font-medium text-label-2">Vorschau Lesefläche</p>
        <div
          className={`rounded-2xl border border-separator p-4 transition-colors ${
            settings.readerTint ? 'bg-paper' : 'bg-surface'
          }`}
        >
          <p className="font-ko text-lg font-medium text-label" lang="ko">
            오늘 도서관에서 한국어 책을 읽었어요.
          </p>
          <p className="mt-1 text-xs text-label-2">
            {settings.showRomanization ? 'oneul doseogwaneseo hangugeo chaegeul ilgeosseoyo · ' : ''}
            Heute habe ich in der Bibliothek ein koreanisches Buch gelesen.
          </p>
        </div>
      </div>
    </SectionCard>
  )
}

function DataSection() {
  const { words, exportBackup, importBackup, resetStats, clearAll } = useApp()
  const confirm = useConfirm()
  const fileRef = useRef<HTMLInputElement>(null)
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const handleImport = async (file: File) => {
    setMsg(null)
    if (importMode === 'replace') {
      const ok = await confirm({
        title: 'Alle lokalen Daten ersetzen?',
        message: 'Alle aktuellen Wörter, Ordner und Lernstände werden durch das Backup ersetzt.',
        confirmLabel: 'Ersetzen',
        destructive: true,
      })
      if (!ok) return
    }
    try {
      const text = await file.text()
      const res = importBackup(text, importMode)
      setMsg({ ok: true, text: `Backup erfolgreich importiert (${res.words} Wörter).` })
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Import fehlgeschlagen.' })
    }
  }

  return (
    <>
      <SectionCard
        title="Backup Export & Import"
        footer="Exportiert ein v3-JSON-Backup (ohne API-Key). Der Import akzeptiert v1-Sicherungen, v1-Sync-Dateien und v3-Backups."
      >
        <SettingRow
          title="Backup exportieren (.json)"
          desc={`Aktuell ${words.length} Wörter sowie Lernstände, Ordner und Einstellungen sichern.`}
        >
          <Button variant="primary" onClick={exportBackup}>
            <Download size={16} /> Exportieren
          </Button>
        </SettingRow>

        <SettingRow
          title="Backup importieren"
          desc="„Zusammenführen“ behält die besseren Lernstände beider Seiten; „Ersetzen“ überschreibt den lokalen Stand."
          stack
        >
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl<'merge' | 'replace'>
              label="Import-Modus"
              value={importMode}
              onChange={setImportMode}
              options={[
                { value: 'merge', label: 'Zusammenführen' },
                { value: 'replace', label: 'Ersetzen' },
              ]}
            />
            <Button variant="secondary" onClick={() => fileRef.current?.click()}>
              <Upload size={16} /> Datei wählen
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void handleImport(f)
                e.target.value = ''
              }}
            />
          </div>
          {msg && <p className={`text-xs ${msg.ok ? 'text-success' : 'text-danger'}`}>{msg.text}</p>}
        </SettingRow>
      </SectionCard>

      <SectionCard title="Zurücksetzen">
        <SettingRow
          title="Lernstände zurücksetzen"
          desc="Setzt FSRS-Karten, Statistiken und Verläufe zurück; Wörter und Ordner bleiben erhalten."
        >
          <Button
            variant="secondary"
            onClick={async () => {
              const ok = await confirm({
                title: 'Lernstände zurücksetzen?',
                message: 'Alle Statistiken und Lernfortschritte beginnen wieder bei null.',
                confirmLabel: 'Zurücksetzen',
                destructive: true,
              })
              if (ok) resetStats()
            }}
          >
            <RotateCcw size={15} /> Zurücksetzen
          </Button>
        </SettingRow>

        <SettingRow
          title="Alle lokalen Daten löschen"
          desc="Entfernt alle Wörter, Ordner und Lernstände auf diesem Gerät."
        >
          <Button
            variant="destructive"
            onClick={async () => {
              const ok = await confirm({
                title: 'Alle Daten löschen?',
                message: 'Alle Wörter, Ordner und Lernstände werden gelöscht. Tipp: vorher ein Backup exportieren.',
                confirmLabel: 'Alles löschen',
                destructive: true,
              })
              if (ok) clearAll()
            }}
          >
            <Trash2 size={15} /> Alles löschen
          </Button>
        </SettingRow>
      </SectionCard>
    </>
  )
}

export function SettingsView({ section = '' }: { section?: string }) {
  const { settings, words } = useApp()
  const storageMode = useStorageMode()
  const active = (section in SECTIONS ? section : '') as SectionId | ''

  if (active) {
    const meta = SECTIONS[active]
    return (
      <div className="mx-auto w-full max-w-3xl">
        <button
          type="button"
          className="tap-target -ml-2 mb-1 inline-flex items-center gap-1 rounded-full px-3 text-sm font-medium text-accent transition hover:bg-fill-4"
          onClick={() => {
            playSound('nav')
            navigate('/einstellungen')
          }}
        >
          <ChevronLeft size={18} /> Einstellungen
        </button>
        <PageHeader title={meta.title} subtitle={meta.subtitle} />
        {active === 'konto' && <AccountSection />}
        {active === 'ki' && <AiSection />}
        {active === 'schreiben' && <WritingSection />}
        {active === 'darstellung' && <AppearanceSection />}
        {active === 'daten' && <DataSection />}
      </div>
    )
  }

  const summaries: Record<SectionId, string> = {
    konto: storageMode === 'account' ? 'Konto aktiv' : 'Nur Gerät',
    ki: settings.geminiApiKey.trim() ? 'Key gesetzt' : 'Key fehlt',
    schreiben: `${settings.handedness === 'right' ? 'Rechts' : 'Links'} · ${settings.keyboardLayout.toUpperCase()}`,
    darstellung: settings.theme === 'light' ? 'Hell' : settings.theme === 'dark' ? 'Dunkel' : 'System',
    daten: `${words.length} Wörter`,
  }

  const groups: SectionId[][] = [
    ['konto', 'ki'],
    ['schreiben', 'darstellung'],
    ['daten'],
  ]

  return (
    <div className="page-in mx-auto w-full max-w-3xl">
      <PageHeader title="Einstellungen" subtitle="Konto, KI-Router, Eingabe, Darstellung und Sicherung" />
      {groups.map((group, gi) => (
        <List key={gi}>
          {group.map((id) => {
            const meta = SECTIONS[id]
            const Icon = meta.icon
            return (
              <ListRow
                key={id}
                icon={<Icon size={17} />}
                iconColor={meta.color}
                title={meta.title}
                subtitle={meta.subtitle}
                value={summaries[id]}
                onClick={() => navigate(`/einstellungen/${id}`)}
              />
            )
          })}
        </List>
      ))}
    </div>
  )
}
