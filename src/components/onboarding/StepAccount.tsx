import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Cloud, Laptop, Mail, Sparkles } from 'lucide-react'
import { useAccount } from '../../account'
import { useApp } from '../../store'
import { Badge, Button, Card } from '../ui'

export interface StepAccountProps {
  localOnly: boolean
  onSelectLocalOnly: (localOnly: boolean) => void
  cloudDataFound: boolean
  onCloudDataFound: () => void
  onShortcutToReady: () => void
}

export function StepAccount({
  localOnly,
  onSelectLocalOnly,
  cloudDataFound,
  onCloudDataFound,
  onShortcutToReady,
}: StepAccountProps) {
  const account = useAccount()
  const { words, activity, curriculum, stories } = useApp()

  const [mode, setMode] = useState<'account' | 'local'>(localOnly && !account.user ? 'local' : 'account')
  const [authTab, setAuthTab] = useState<'signin' | 'register'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [info, setInfo] = useState('')

  const initialWordsRef = useRef(words.length)
  const enableTriggeredRef = useRef(false)

  // Wenn angemeldet und Sync noch nicht aktiv, beim Einrichten automatisch aktivieren
  useEffect(() => {
    if (mode !== 'account' || !account.user || account.enabled || enableTriggeredRef.current) return
    enableTriggeredRef.current = true
    void account.enable()
  }, [mode, account])

  // Cloud-Daten erkennen: nach abgeschlossenem Sync sind Wörter oder Lernstände vorhanden
  useEffect(() => {
    if (!account.user || !account.enabled || account.state !== 'idle' || account.lastSync === null) return
    const hasCloudData =
      words.length > initialWordsRef.current ||
      words.length > 0 ||
      Object.keys(activity).length > 0 ||
      Object.keys(curriculum.modules).length > 0 ||
      Object.keys(stories.completed).length > 0
    if (hasCloudData && !cloudDataFound) {
      onCloudDataFound()
    }
  }, [
    account.user,
    account.enabled,
    account.state,
    account.lastSync,
    words.length,
    activity,
    curriculum.modules,
    stories.completed,
    cloudDataFound,
    onCloudDataFound,
  ])

  const chooseMode = (next: 'account' | 'local') => {
    setMode(next)
    onSelectLocalOnly(next === 'local')
    if (next === 'local' && account.enabled) {
      account.disable()
    }
  }

  const handleGoogle = async () => {
    setBusy(true)
    setInfo('')
    try {
      const ok = await account.signIn({ google: true })
      if (ok) {
        onSelectLocalOnly(false)
      }
    } finally {
      setBusy(false)
    }
  }

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !password) return
    setBusy(true)
    setInfo('')
    try {
      const ok = await account.signIn({
        email: email.trim(),
        password,
        create: authTab === 'register',
      })
      if (ok) {
        onSelectLocalOnly(false)
      }
    } finally {
      setBusy(false)
    }
  }

  const handleForgot = async () => {
    if (!email.trim()) {
      setInfo('Bitte gib zuerst deine E-Mail-Adresse ein.')
      return
    }
    setBusy(true)
    try {
      const msg = await account.forgotPassword(email.trim())
      setInfo(msg)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-label">Konto & Sync</h1>
        <p className="mt-1 text-sm text-label-2">
          Synchronisiere deinen Lernstand sicher über alle Geräte oder bleibe komplett lokal.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => chooseMode('account')}
          className={`flex min-h-14 flex-col items-start rounded-2xl border p-3.5 text-left transition ${
            mode === 'account'
              ? 'border-accent bg-accent-soft/60'
              : 'border-separator bg-surface hover:bg-fill-4'
          }`}
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-label">
            <Cloud size={17} className="text-accent" /> Hangul-Studio-Konto
          </span>
          <span className="mt-1 text-xs text-label-2">Abgleich zwischen PC, Tablet & Handy</span>
        </button>

        <button
          type="button"
          onClick={() => chooseMode('local')}
          className={`flex min-h-14 flex-col items-start rounded-2xl border p-3.5 text-left transition ${
            mode === 'local'
              ? 'border-accent bg-accent-soft/60'
              : 'border-separator bg-surface hover:bg-fill-4'
          }`}
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-label">
            <Laptop size={17} className="text-accent" /> Nur auf diesem Gerät
          </span>
          <span className="mt-1 text-xs text-label-2">Ohne Anmeldung, mit JSON-Backup</span>
        </button>
      </div>

      {mode === 'account' && (
        <Card className="space-y-3.5">
          {!account.available ? (
            <p className="text-sm text-label-2">
              Konto-Sync ist in dieser Umgebung nicht konfiguriert. Du kannst einfach mit „Nur auf diesem Gerät“ fortfahren.
            </p>
          ) : account.user ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <CheckCircle2 size={20} className="shrink-0 text-success" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-label">
                      Angemeldet{account.user.email ? ` als ${account.user.email}` : ''}
                    </p>
                    <p className="text-xs text-label-2">
                      {account.state === 'syncing'
                        ? 'Lernstand wird abgeglichen …'
                        : account.enabled
                          ? 'Automatischer Abgleich aktiv'
                          : 'Konto bereit'}
                    </p>
                  </div>
                </div>
                <Badge tone={account.state === 'syncing' ? 'accent' : 'success'}>
                  {account.state === 'syncing' ? 'Sync …' : 'Verbunden'}
                </Badge>
              </div>

              {cloudDataFound && (
                <div className="rounded-2xl border border-success/35 bg-success/10 p-3.5">
                  <p className="flex items-center gap-2 text-sm font-semibold text-label">
                    <Sparkles size={16} className="shrink-0 text-success" />
                    Deine Wörter und Lernstände wurden gefunden – Einrichtung abkürzen
                  </p>
                  <p className="mt-1 text-xs text-label-2">
                    {words.length} Wörter geladen. Du kannst die restlichen Schritte überspringen und direkt starten.
                  </p>
                  <div className="mt-3">
                    <Button variant="primary" size="sm" onClick={onShortcutToReady}>
                      Einrichtung abkürzen → Startklar
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <Button variant="secondary" fullWidth loading={busy} onClick={() => void handleGoogle()}>
                Mit Google anmelden
              </Button>

              <div className="flex items-center gap-2 text-xs text-label-3">
                <span className="h-px flex-1 bg-separator" />
                <span>oder per E-Mail</span>
                <span className="h-px flex-1 bg-separator" />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAuthTab('signin')}
                  className={`min-h-10 flex-1 rounded-xl text-xs font-semibold transition ${
                    authTab === 'signin' ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-label-2'
                  }`}
                >
                  Anmelden
                </button>
                <button
                  type="button"
                  onClick={() => setAuthTab('register')}
                  className={`min-h-10 flex-1 rounded-xl text-xs font-semibold transition ${
                    authTab === 'register' ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-label-2'
                  }`}
                >
                  Registrieren
                </button>
              </div>

              <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-2.5">
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="E-Mail-Adresse"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete={authTab === 'register' ? 'new-password' : 'current-password'}
                  placeholder="Passwort (mind. 6 Zeichen)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input"
                />
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  {authTab === 'signin' ? (
                    <button
                      type="button"
                      onClick={() => void handleForgot()}
                      className="min-h-10 text-xs font-medium text-accent hover:underline"
                    >
                      Passwort vergessen?
                    </button>
                  ) : (
                    <span className="text-xs text-label-3">EU-Server (Frankfurt)</span>
                  )}
                  <Button type="submit" variant="primary" size="sm" loading={busy}>
                    <Mail size={15} /> {authTab === 'register' ? 'Konto anlegen' : 'Anmelden'}
                  </Button>
                </div>
              </form>
            </div>
          )}

          {account.error && <p className="text-xs text-danger">{account.error}</p>}
          {info && <p className="text-xs text-label-2">{info}</p>}
        </Card>
      )}

      {mode === 'local' && (
        <Card className="text-xs leading-relaxed text-label-2">
          Alle Wörter, Lernstände und Einstellungen bleiben ausschließlich in diesem Browser gespeichert.
          Du kannst später jederzeit ein Konto verbinden oder manuelle JSON-Backups exportieren.
        </Card>
      )}
    </div>
  )
}
