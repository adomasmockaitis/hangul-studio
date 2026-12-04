/**
 * Hangul-Studio-Konto: Anmeldung (Google/E-Mail), automatischer Firebase-Abgleich (v3)
 * und Opt-in-API-Key-Sync über users/{uid}/secrets/gemini.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useToast } from './components/Toasts'
import { setAudioRemote } from './lib/audio/voice'
import {
  accountRemote,
  accountsAvailable,
  authMessage,
  deleteAccountAndData,
  deleteAccountApiKey,
  firestoreAudioRemote,
  loadAccountApiKey,
  reauthenticate,
  resetPassword,
  saveAccountApiKey,
  signInEmail,
  signInGoogle,
  signOutAccount,
  watchAuth,
  watchRemote,
} from './lib/firebase'
import { fingerprint, stripLocalSettings, type SyncPayload } from './lib/merge'
import { syncWithRemote } from './lib/remoteSync'
import { useApp } from './store'

const K_ACCOUNT = 'hangul-studio:account-sync'
const K_USED = 'hangul-studio:account-used'
const wasUsed = () => {
  try {
    return localStorage.getItem(K_USED) === '1'
  } catch {
    return false
  }
}

export type AccountState = 'off' | 'idle' | 'syncing' | 'error'
export type StorageMode = 'local' | 'account'

export interface AccountUser {
  uid: string
  email: string | null
  provider: 'google' | 'password' | 'other'
}

interface AccountCtx {
  available: boolean
  user: AccountUser | null
  ready: boolean
  enabled: boolean
  state: AccountState
  error: string
  lastSync: number | null
  /** Ob ein Gemini-API-Key im Konto hinterlegt ist (null = noch nicht geprüft) */
  accountKeySaved: boolean | null
  accountKeyBusy: boolean
  signIn: (how: { google: true } | { email: string; password: string; create: boolean }) => Promise<boolean>
  forgotPassword: (email: string) => Promise<string>
  enable: () => Promise<void>
  disable: () => void
  syncNow: () => Promise<void>
  signOut: () => Promise<void>
  deleteAll: () => Promise<string | null>
  /** Opt-in: Gemini-API-Key im Konto speichern an/aus */
  setSyncApiKeyInAccount: (on: boolean) => Promise<void>
  /** Entfernt den Key sofort aus dem Konto (lokaler Key bleibt auf dem Gerät erhalten) */
  removeAccountApiKey: () => Promise<void>
}

const Ctx = createContext<AccountCtx | null>(null)

export function useAccount(): AccountCtx {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAccount außerhalb des Providers')
  return c
}

export function useStorageMode(): StorageMode {
  const acc = useAccount()
  return acc.enabled && acc.user ? 'account' : 'local'
}

function loadCfg(): { enabled: boolean; lastSync: number | null } {
  try {
    const j = JSON.parse(localStorage.getItem(K_ACCOUNT) || '{}') as { enabled?: boolean; lastSync?: number }
    return { enabled: !!j.enabled, lastSync: typeof j.lastSync === 'number' ? j.lastSync : null }
  } catch {
    return { enabled: false, lastSync: null }
  }
}

function persist(enabled: boolean, lastSync: number | null) {
  try {
    localStorage.setItem(K_ACCOUNT, JSON.stringify({ enabled, lastSync }))
  } catch {
    /* ignore */
  }
}

function toAccountUser(u: { uid: string; email: string | null; providerData: { providerId: string }[] }): AccountUser {
  return {
    uid: u.uid,
    email: u.email,
    provider: u.providerData.some((p) => p.providerId === 'google.com')
      ? 'google'
      : u.providerData.some((p) => p.providerId === 'password')
        ? 'password'
        : 'other',
  }
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const {
    words,
    deleted,
    activity,
    settings,
    folders,
    deletedFolders,
    particles,
    reviewLog,
    conjLog,
    curriculum,
    hangul,
    stories,
    speaking,
    sentenceHistory,
    applySyncPayload,
    updateSettings,
  } = useApp()
  const toast = useToast()
  const cfg0 = useMemo(loadCfg, [])
  const [user, setUser] = useState<AccountUser | null>(null)
  const [ready, setReady] = useState(!accountsAvailable)
  const [enabled, setEnabled] = useState(cfg0.enabled)
  const [lastSync, setLastSync] = useState<number | null>(cfg0.lastSync)
  const [state, setState] = useState<AccountState>(cfg0.enabled ? 'idle' : 'off')
  const [error, setError] = useState('')
  const [accountKeySaved, setAccountKeySaved] = useState<boolean | null>(null)
  const [accountKeyBusy, setAccountKeyBusy] = useState(false)

  const live = useRef({
    words,
    deleted,
    activity,
    settings,
    folders,
    deletedFolders,
    particles,
    reviewLog,
    conjLog,
    curriculum,
    hangul,
    stories,
    speaking,
    sentenceHistory,
  })
  live.current = {
    words,
    deleted,
    activity,
    settings,
    folders,
    deletedFolders,
    particles,
    reviewLog,
    conjLog,
    curriculum,
    hangul,
    stories,
    speaking,
    sentenceHistory,
  }

  const busy = useRef(false)
  const lastFp = useRef('')
  const lastRun = useRef(0)
  const lastToast = useRef(0)
  const ownSaves = useRef(new Set<number>())
  const lastSeen = useRef(0)
  const rerun = useRef(false)
  const authOffRef = useRef<(() => void) | undefined>(undefined)

  const ensureAuthWatcher = useCallback(() => {
    if (!accountsAvailable || authOffRef.current) return
    void watchAuth((u) => {
      setUser(u ? toAccountUser(u) : null)
      setReady(true)
    }).then(
      (off) => {
        authOffRef.current = off
      },
      () => setReady(true),
    )
  }, [])

  useEffect(() => {
    if (!accountsAvailable || (!cfg0.enabled && !wasUsed())) {
      setReady(true)
      return
    }
    ensureAuthWatcher()
    return () => {
      authOffRef.current?.()
      authOffRef.current = undefined
    }
  }, [cfg0.enabled, ensureAuthWatcher])

  const getLocal = useCallback((): SyncPayload => {
    const cur = live.current
    return {
      app: 'hangul-studio',
      kind: 'sync',
      version: 3,
      updatedAt: Date.now(),
      words: cur.words,
      deleted: cur.deleted,
      activity: cur.activity,
      settings: stripLocalSettings(cur.settings),
      settingsUpdatedAt: cur.settings.settingsUpdatedAt ?? 0,
      folders: cur.folders,
      deletedFolders: cur.deletedFolders,
      particles: cur.particles,
      reviewLog: cur.reviewLog,
      conjLog: cur.conjLog,
      curriculum: cur.curriculum,
      hangul: cur.hangul,
      stories: cur.stories,
      speaking: cur.speaking,
      sentenceHistory: cur.sentenceHistory,
    }
  }, [])

  const run = useCallback(
    async (uid: string, manual = false, first = false) => {
      if (busy.current) return
      busy.current = true
      lastRun.current = Date.now()
      setState('syncing')
      setError('')
      try {
        const base = accountRemote(uid)
        const remote = {
          load: base.load,
          save: (p: SyncPayload) => {
            ownSaves.current.add(p.updatedAt)
            if (ownSaves.current.size > 20) ownSaves.current.delete(ownSaves.current.values().next().value as number)
            return base.save(p)
          },
        }
        const res = await syncWithRemote({ remote, getLocal, applyLocal: applySyncPayload })
        lastFp.current = fingerprint(res.merged)
        if (res.savedAt) lastSeen.current = res.savedAt
        const now = Date.now()
        setLastSync(now)
        persist(true, now)
        setState('idle')
        if (first) {
          toast.show({
            kind: 'success',
            key: 'acc-ok',
            title: 'Konto verbunden',
            text: res.changedLocal ? 'Daten aus deinem Konto wurden übernommen.' : 'Dein Stand wird ab jetzt automatisch im Konto gesichert.',
          })
        } else if (res.changedLocal) {
          toast.show({ kind: 'sync', key: 'acc-ok', title: 'Aktualisiert', text: 'Neue Daten von einem anderen Gerät wurden übernommen.' })
        } else if (manual) {
          toast.show({
            kind: 'success',
            key: 'acc-ok',
            title: 'Synchronisiert',
            text: res.uploaded ? 'Dein Stand wurde im Konto gespeichert.' : 'Alles ist auf dem neuesten Stand.',
            duration: 3000,
          })
        } else if (res.uploaded && now - lastToast.current > 2 * 60_000) {
          lastToast.current = now
          toast.show({ kind: 'sync', key: 'acc-ok', title: 'Im Konto gesichert', duration: 2500 })
        }
      } catch (e) {
        const msg = /quota|resource-exhausted/i.test(String((e as { code?: string })?.code ?? e))
          ? 'Das Tageskontingent des kostenlosen Speichers ist erreicht – der Abgleich läuft morgen weiter, die App arbeitet lokal weiter.'
          : authMessage(e)
        setState('error')
        setError(msg)
        if (manual || first) toast.show({ kind: 'error', key: 'acc-error', title: 'Abgleich fehlgeschlagen', text: msg, duration: 7000 })
      } finally {
        busy.current = false
        if (rerun.current) {
          rerun.current = false
          setTimeout(() => void runRef.current(uid), 300)
        }
      }
    },
    [getLocal, applySyncPayload, toast],
  )

  const runRef = useRef(run)
  runRef.current = run

  useEffect(() => {
    if (!enabled || !user) return
    const id = setTimeout(() => void run(user.uid), 1200)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, user?.uid])

  useEffect(() => {
    if (!enabled || !user) return
    const id = setTimeout(() => {
      if (fingerprint(getLocal()) !== lastFp.current) void run(user.uid)
    }, 4000)
    return () => clearTimeout(id)
  }, [
    words,
    deleted,
    activity,
    settings,
    folders,
    deletedFolders,
    particles,
    reviewLog,
    conjLog,
    curriculum,
    hangul,
    stories,
    speaking,
    sentenceHistory,
    enabled,
    user,
    getLocal,
    run,
  ])

  useEffect(() => {
    if (!enabled || !user) return
    let off: (() => void) | undefined
    let alive = true
    const uid = user.uid
    void watchRemote(uid, (t) => {
      if (t === lastSeen.current || ownSaves.current.has(t)) return
      const firstSnapshot = lastSeen.current === 0
      lastSeen.current = t
      if (firstSnapshot && Date.now() - lastRun.current < 10_000) return
      if (busy.current) rerun.current = true
      else void runRef.current(uid)
    }).then((f) => {
      if (alive) off = f
      else f()
    })
    return () => {
      alive = false
      off?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, user?.uid])

  useEffect(() => {
    if (!enabled || !user) return
    const tick = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastRun.current > 60_000) void run(user.uid)
    }
    document.addEventListener('visibilitychange', tick)
    const iv = setInterval(tick, 5 * 60_000)
    return () => {
      document.removeEventListener('visibilitychange', tick)
      clearInterval(iv)
    }
  }, [enabled, user, run])

  // Gemini-Aufnahmen über das Konto abgleichen
  useEffect(() => {
    if (!enabled || !user) {
      setAudioRemote('account', null)
      return
    }
    setAudioRemote('account', firestoreAudioRemote(user.uid))
    return () => setAudioRemote('account', null)
  }, [enabled, user])

  // Opt-in API-Key beim Login prüfen / laden
  useEffect(() => {
    if (!user) {
      setAccountKeySaved(null)
      return
    }
    let alive = true
    void loadAccountApiKey(user.uid)
      .then((remoteKey) => {
        if (!alive) return
        setAccountKeySaved(!!remoteKey)
        if (remoteKey && !live.current.settings.geminiApiKey.trim()) {
          updateSettings({ geminiApiKey: remoteKey, syncApiKeyInAccount: true })
          toast.show({
            kind: 'info',
            key: 'acc-key',
            title: 'Gemini-API-Key geladen',
            text: 'Dein im Konto gespeicherter API-Key wurde auf diesem Gerät übernommen.',
          })
        }
      })
      .catch(() => {
        if (alive) setAccountKeySaved(null)
      })
    return () => {
      alive = false
    }
  }, [user?.uid, updateSettings, toast])

  // Wenn Opt-in aktiv ist und sich der lokale Key ändert, im Konto nachführen
  useEffect(() => {
    if (!user || !settings.syncApiKeyInAccount) return
    const trimmed = settings.geminiApiKey.trim()
    if (!trimmed) return
    const uid = user.uid
    const id = setTimeout(() => {
      void saveAccountApiKey(uid, trimmed)
        .then(() => setAccountKeySaved(true))
        .catch(() => undefined)
    }, 800)
    return () => clearTimeout(id)
  }, [user?.uid, settings.syncApiKeyInAccount, settings.geminiApiKey])

  const signIn: AccountCtx['signIn'] = useCallback(
    async (how) => {
      setError('')
      try {
        const u = 'google' in how ? await signInGoogle() : await signInEmail(how.email, how.password, how.create)
        setUser(toAccountUser(u))
        try {
          localStorage.setItem(K_USED, '1')
        } catch {
          /* ignore */
        }
        ensureAuthWatcher()
        return true
      } catch (e) {
        setError(authMessage(e))
        return false
      }
    },
    [ensureAuthWatcher],
  )

  const forgotPassword = useCallback(async (email: string) => {
    try {
      await resetPassword(email)
      return 'Wir haben dir eine E-Mail zum Zurücksetzen geschickt.'
    } catch (e) {
      return authMessage(e)
    }
  }, [])

  const enable = useCallback(async () => {
    if (!user) return
    setEnabled(true)
    persist(true, lastSync)
    await run(user.uid, false, true)
  }, [user, lastSync, run])

  const disable = useCallback(() => {
    setEnabled(false)
    setState('off')
    persist(false, null)
  }, [])

  const syncNow = useCallback(async () => {
    if (user) await run(user.uid, true)
  }, [user, run])

  const signOut = useCallback(async () => {
    disable()
    await signOutAccount()
    setUser(null)
    setAccountKeySaved(null)
    toast.show({
      kind: 'info',
      key: 'acc-ok',
      title: 'Abgemeldet',
      text: 'Deine Daten bleiben auf diesem Gerät und in deinem Konto.',
    })
  }, [disable, toast])

  const deleteAll = useCallback(async () => {
    try {
      try {
        await deleteAccountAndData()
      } catch (e) {
        if ((e as { code?: string })?.code !== 'auth/requires-recent-login') throw e
        await reauthenticate()
        await deleteAccountAndData()
      }
      disable()
      setUser(null)
      setAccountKeySaved(null)
      return null
    } catch (e) {
      return authMessage(e)
    }
  }, [disable])

  const setSyncApiKeyInAccount = useCallback(
    async (on: boolean) => {
      updateSettings({ syncApiKeyInAccount: on })
      if (!on || !user) return
      setAccountKeyBusy(true)
      try {
        const localKey = live.current.settings.geminiApiKey.trim()
        if (localKey) {
          await saveAccountApiKey(user.uid, localKey)
          setAccountKeySaved(true)
          toast.show({
            kind: 'success',
            key: 'acc-key',
            title: 'API-Key im Konto gespeichert',
            text: 'Steht ab jetzt auch auf deinen anderen Geräten bereit.',
          })
        } else {
          const remoteKey = await loadAccountApiKey(user.uid)
          if (remoteKey) {
            updateSettings({ geminiApiKey: remoteKey, syncApiKeyInAccount: true })
            setAccountKeySaved(true)
            toast.show({
              kind: 'info',
              key: 'acc-key',
              title: 'API-Key aus Konto geladen',
            })
          }
        }
      } catch (e) {
        updateSettings({ syncApiKeyInAccount: false })
        toast.show({
          kind: 'error',
          key: 'acc-key',
          title: 'Key-Sync fehlgeschlagen',
          text: authMessage(e),
        })
      } finally {
        setAccountKeyBusy(false)
      }
    },
    [user, updateSettings, toast],
  )

  const removeAccountApiKey = useCallback(async () => {
    if (!user) return
    setAccountKeyBusy(true)
    try {
      await deleteAccountApiKey(user.uid)
      setAccountKeySaved(false)
      updateSettings({ syncApiKeyInAccount: false })
      toast.show({
        kind: 'info',
        key: 'acc-key',
        title: 'API-Key aus Konto entfernt',
        text: 'Auf diesem Gerät bleibt der Key erhalten, im Konto wurde er gelöscht.',
      })
    } catch (e) {
      toast.show({
        kind: 'error',
        key: 'acc-key',
        title: 'Entfernen fehlgeschlagen',
        text: authMessage(e),
      })
    } finally {
      setAccountKeyBusy(false)
    }
  }, [user, updateSettings, toast])

  const value = useMemo<AccountCtx>(
    () => ({
      available: accountsAvailable,
      user,
      ready,
      enabled,
      state,
      error,
      lastSync,
      accountKeySaved,
      accountKeyBusy,
      signIn,
      forgotPassword,
      enable,
      disable,
      syncNow,
      signOut,
      deleteAll,
      setSyncApiKeyInAccount,
      removeAccountApiKey,
    }),
    [
      user,
      ready,
      enabled,
      state,
      error,
      lastSync,
      accountKeySaved,
      accountKeyBusy,
      signIn,
      forgotPassword,
      enable,
      disable,
      syncNow,
      signOut,
      deleteAll,
      setSyncApiKeyInAccount,
      removeAccountApiKey,
    ],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
