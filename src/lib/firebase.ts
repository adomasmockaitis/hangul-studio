/**
 * Hangul-Studio-Konto über Firebase (kostenloser Spark-Tarif, Speicherort Frankfurt).
 *
 * - Anmeldung: Google oder E-Mail + Passwort
 * - Daten: users/{uid} + users/{uid}/chunks/{n} (v1/v2-Kern) sowie
 *   users/{uid}/meta/v3 + users/{uid}/chunksV3/{n} (additive v3-Blöcke)
 * - Opt-in API-Key: users/{uid}/secrets/gemini (strikt nutzereigen, wird nie geloggt)
 * - „App mitverbessern“: contributions/{id} – ohne Nutzer-ID, nur der Entwickler kann lesen (siehe firestore.rules)
 *
 * Die Firebase-Bibliothek wird erst geladen, wenn jemand das Konto nutzt (spart Ladezeit für alle anderen).
 * Die Konfiguration ist nicht geheim; sie steht ohnehin im ausgelieferten Code.
 */
import type { FirebaseApp } from 'firebase/app'
import type { Auth, User } from 'firebase/auth'
import type { Firestore } from 'firebase/firestore'
import { joinFromAccount, splitForAccount } from './accountLayout'
import type { SyncPayload } from './merge'
import { splitChunks, type RemoteStore } from './remoteSync'

export interface FirebaseConfig {
  apiKey: string
  authDomain: string
  projectId: string
  appId: string
  storageBucket?: string
  messagingSenderId?: string
}

export interface AudioRemote {
  id: string
  get(name: string): Promise<unknown | null>
  put(name: string, data: unknown): Promise<void>
}

/**
 * Öffentliche Konfiguration des Hangul-Studio-Projekts (per Build-Variable überschreibbar).
 * Der apiKey ist bei Firebase kein Geheimnis: er identifiziert nur das Projekt. Geschützt werden die Daten
 * durch die Sicherheitsregeln (firestore.rules) und die autorisierten Domains der Anmeldung.
 */
const BUILT_IN: FirebaseConfig | null = {
  apiKey: 'AIzaSyAhfBG3WigcGPiw4-tZ40_P9cKwHscKmKU',
  authDomain: 'hangul-studio-7e5e7.firebaseapp.com',
  projectId: 'hangul-studio-7e5e7',
  storageBucket: 'hangul-studio-7e5e7.firebasestorage.app',
  messagingSenderId: '32034176093',
  appId: '1:32034176093:web:ea4f9af9a20d55a359e1b4',
}

function readConfig(): FirebaseConfig | null {
  const raw = import.meta.env?.VITE_FIREBASE_CONFIG as string | undefined
  if (raw) {
    try {
      const c = JSON.parse(raw) as FirebaseConfig
      if (c.apiKey && c.projectId && c.appId) return c
    } catch {
      /* ungültig – fällt auf die eingebaute zurück */
    }
  }
  return BUILT_IN
}

export const firebaseConfig = readConfig()
export const accountsAvailable = !!firebaseConfig

interface Fb {
  app: FirebaseApp
  auth: Auth
  db: Firestore
  authMod: typeof import('firebase/auth')
  fsMod: typeof import('firebase/firestore')
}
let fbPromise: Promise<Fb> | null = null

/** Firebase laden und starten (nur einmal) */
export function loadFirebase(): Promise<Fb> {
  if (!firebaseConfig) return Promise.reject(new Error('Konten sind in dieser Version noch nicht eingerichtet.'))
  fbPromise ??= (async () => {
    const [appMod, authMod, fsMod] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')])
    const app = appMod.getApps()[0] ?? appMod.initializeApp(firebaseConfig)
    const auth = authMod.getAuth(app)
    await authMod.setPersistence(auth, authMod.browserLocalPersistence)
    auth.languageCode = 'de'
    const db = fsMod.getFirestore(app)
    return { app, auth, db, authMod, fsMod }
  })()
  return fbPromise
}

/** Verständliche Meldungen für die häufigsten Anmeldefehler */
export function authMessage(e: unknown): string {
  const code = (e as { code?: string })?.code ?? ''
  const map: Record<string, string> = {
    'auth/invalid-email': 'Die E-Mail-Adresse ist ungültig.',
    'auth/missing-password': 'Bitte ein Passwort eingeben.',
    'auth/weak-password': 'Das Passwort ist zu kurz (mindestens 6 Zeichen).',
    'auth/email-already-in-use': 'Für diese E-Mail gibt es schon ein Konto – melde dich an.',
    'auth/invalid-credential': 'E-Mail oder Passwort stimmen nicht.',
    'auth/wrong-password': 'E-Mail oder Passwort stimmen nicht.',
    'auth/user-not-found': 'Für diese E-Mail gibt es noch kein Konto.',
    'auth/too-many-requests': 'Zu viele Versuche – bitte kurz warten.',
    'auth/popup-closed-by-user': 'Das Anmeldefenster wurde geschlossen.',
    'auth/popup-blocked': 'Der Browser hat das Anmeldefenster blockiert – bitte Pop-ups erlauben.',
    'auth/unauthorized-domain': 'Diese Adresse ist im Firebase-Projekt noch nicht freigegeben (Authentication → Einstellungen → Autorisierte Domains).',
    'auth/network-request-failed': 'Keine Verbindung zum Internet.',
    'auth/requires-recent-login': 'Bitte melde dich zur Sicherheit kurz neu an und versuche es dann noch einmal.',
  }
  return map[code] ?? (e instanceof Error ? e.message : 'Unbekannter Fehler')
}

export async function watchAuth(cb: (u: User | null) => void): Promise<() => void> {
  const { auth, authMod } = await loadFirebase()
  return authMod.onAuthStateChanged(auth, cb)
}

export async function signInGoogle(): Promise<User> {
  const { auth, authMod } = await loadFirebase()
  return (await authMod.signInWithPopup(auth, new authMod.GoogleAuthProvider())).user
}

export async function signInEmail(email: string, password: string, create: boolean): Promise<User> {
  const { auth, authMod } = await loadFirebase()
  const fn = create ? authMod.createUserWithEmailAndPassword : authMod.signInWithEmailAndPassword
  return (await fn(auth, email.trim(), password)).user
}

export async function resetPassword(email: string): Promise<void> {
  const { auth, authMod } = await loadFirebase()
  await authMod.sendPasswordResetEmail(auth, email.trim())
}

export async function signOutAccount(): Promise<void> {
  const { auth, authMod } = await loadFirebase()
  await authMod.signOut(auth)
}

// ---------- Daten ----------

/** Das Konto als entfernter Speicherort */
export function accountRemote(uid: string): RemoteStore {
  return {
    async load() {
      const { db, fsMod } = await loadFirebase()
      const [meta, v3Meta] = await Promise.all([
        fsMod.getDoc(fsMod.doc(db, 'users', uid)),
        fsMod.getDoc(fsMod.doc(db, 'users', uid, 'meta', 'v3')),
      ])
      const coreN = meta.exists() ? Number(meta.data().chunks) || 0 : 0
      const v3N = v3Meta.exists() ? Number(v3Meta.data().chunks) || 0 : 0
      if (!coreN && !v3N) return null

      const [coreParts, v3Parts] = await Promise.all([
        coreN
          ? Promise.all(Array.from({ length: coreN }, (_, i) => fsMod.getDoc(fsMod.doc(db, 'users', uid, 'chunks', String(i)))))
          : Promise.resolve([]),
        v3N
          ? Promise.all(Array.from({ length: v3N }, (_, i) => fsMod.getDoc(fsMod.doc(db, 'users', uid, 'chunksV3', String(i)))))
          : Promise.resolve([]),
      ])

      let rawCore: SyncPayload | null = null
      if (coreN) {
        try {
          rawCore = JSON.parse(coreParts.map((p) => String(p.data()?.data ?? '')).join('')) as SyncPayload
        } catch {
          rawCore = null
        }
      }

      let rawExt: unknown = null
      if (v3N) {
        try {
          rawExt = JSON.parse(v3Parts.map((p) => String(p.data()?.data ?? '')).join(''))
        } catch {
          rawExt = null
        }
      }

      return joinFromAccount(rawCore, rawExt)
    },
    async save(payload: SyncPayload) {
      const { db, fsMod } = await loadFirebase()
      const { core, ext } = splitForAccount(payload)
      const coreChunks = splitChunks(JSON.stringify(core))
      const metaRef = fsMod.doc(db, 'users', uid)
      const v3MetaRef = fsMod.doc(db, 'users', uid, 'meta', 'v3')
      const [oldMeta, oldV3Meta] = await Promise.all([fsMod.getDoc(metaRef), fsMod.getDoc(v3MetaRef)])
      const oldCoreN = oldMeta.exists() ? Number(oldMeta.data().chunks) || 0 : 0
      const oldV3N = oldV3Meta.exists() ? Number(oldV3Meta.data().chunks) || 0 : 0

      const batch = fsMod.writeBatch(db)
      coreChunks.forEach((data, i) => batch.set(fsMod.doc(db, 'users', uid, 'chunks', String(i)), { data }))
      for (let i = coreChunks.length; i < oldCoreN; i++) batch.delete(fsMod.doc(db, 'users', uid, 'chunks', String(i)))
      batch.set(metaRef, {
        chunks: coreChunks.length,
        updatedAt: payload.updatedAt,
        bytes: coreChunks.reduce((a, c) => a + c.length, 0),
      })

      if (ext) {
        const v3Chunks = splitChunks(JSON.stringify(ext))
        v3Chunks.forEach((data, i) => batch.set(fsMod.doc(db, 'users', uid, 'chunksV3', String(i)), { data }))
        for (let i = v3Chunks.length; i < oldV3N; i++) batch.delete(fsMod.doc(db, 'users', uid, 'chunksV3', String(i)))
        batch.set(v3MetaRef, {
          chunks: v3Chunks.length,
          updatedAt: payload.updatedAt,
          bytes: v3Chunks.reduce((a, c) => a + c.length, 0),
        })
      } else {
        for (let i = 0; i < oldV3N; i++) batch.delete(fsMod.doc(db, 'users', uid, 'chunksV3', String(i)))
        if (oldV3Meta.exists()) batch.delete(v3MetaRef)
      }

      await batch.commit()
    },
  }
}

// ---------- Opt-in API-Key im Konto ----------

/** Speichert den Gemini-API-Key im geschützten Nutzerdokument (Opt-in; Key wird niemals geloggt) */
export async function saveAccountApiKey(uid: string, key: string): Promise<void> {
  const trimmed = key.trim()
  if (!trimmed) {
    await deleteAccountApiKey(uid)
    return
  }
  if (trimmed.length > 200) throw new Error('Der API-Key ist zu lang.')
  const { db, fsMod } = await loadFirebase()
  await fsMod.setDoc(fsMod.doc(db, 'users', uid, 'secrets', 'gemini'), {
    apiKey: trimmed,
    updatedAt: Date.now(),
  })
}

/** Lädt den gespeicherten Gemini-API-Key aus dem Konto (oder null) */
export async function loadAccountApiKey(uid: string): Promise<string | null> {
  const { db, fsMod } = await loadFirebase()
  const snap = await fsMod.getDoc(fsMod.doc(db, 'users', uid, 'secrets', 'gemini'))
  if (!snap.exists()) return null
  const val = snap.data().apiKey
  return typeof val === 'string' && val.trim() ? val.trim() : null
}

/** Entfernt den Gemini-API-Key sofort aus dem Konto */
export async function deleteAccountApiKey(uid: string): Promise<void> {
  const { db, fsMod } = await loadFirebase()
  await fsMod.deleteDoc(fsMod.doc(db, 'users', uid, 'secrets', 'gemini'))
}

/**
 * Live-Abgleich: meldet, wenn ein anderes Gerät einen neuen Stand gespeichert hat
 * (beobachtet nur das kleine Metadaten-Dokument, nicht die Daten selbst).
 */
export async function watchRemote(uid: string, onChange: (updatedAt: number) => void): Promise<() => void> {
  const { db, fsMod } = await loadFirebase()
  return fsMod.onSnapshot(
    fsMod.doc(db, 'users', uid),
    (snap) => {
      if (snap.metadata.hasPendingWrites) return // eigene, noch nicht bestätigte Schreibvorgänge
      const t = Number(snap.data()?.updatedAt) || 0
      if (t) onChange(t)
    },
    () => undefined,
  )
}

/** Gemini-Aufnahmen im Konto: je Paket ein Dokument users/{uid}/audio/{name} mit einem JSON-Text */
export function firestoreAudioRemote(uid: string): AudioRemote {
  return {
    id: `account:${uid}`,
    async get(name) {
      const { db, fsMod } = await loadFirebase()
      const snap = await fsMod.getDoc(fsMod.doc(db, 'users', uid, 'audio', name))
      if (!snap.exists()) return null
      try {
        return JSON.parse(String(snap.data().data ?? 'null'))
      } catch {
        return null
      }
    },
    async put(name, data) {
      const { db, fsMod } = await loadFirebase()
      await fsMod.setDoc(fsMod.doc(db, 'users', uid, 'audio', name), { data: JSON.stringify(data) })
    },
  }
}

/** Alle Daten des Kontos löschen und danach das Konto selbst */
export async function deleteAccountAndData(): Promise<void> {
  const { auth, db, fsMod, authMod } = await loadFirebase()
  const user = auth.currentUser
  if (!user) throw new Error('Nicht angemeldet')
  const [chunks, chunksV3, audio] = await Promise.all([
    fsMod.getDocs(fsMod.collection(db, 'users', user.uid, 'chunks')),
    fsMod.getDocs(fsMod.collection(db, 'users', user.uid, 'chunksV3')).catch(() => null),
    fsMod.getDocs(fsMod.collection(db, 'users', user.uid, 'audio')).catch(() => null),
  ])
  // Aufnahmen einzeln löschen (können viele sein; Fehler hier sollen das Löschen nicht aufhalten)
  if (audio) for (const d of audio.docs) await fsMod.deleteDoc(d.ref).catch(() => undefined)
  const batch = fsMod.writeBatch(db)
  chunks.forEach((d) => batch.delete(d.ref))
  chunksV3?.forEach((d) => batch.delete(d.ref))
  batch.delete(fsMod.doc(db, 'users', user.uid, 'meta', 'v3'))
  batch.delete(fsMod.doc(db, 'users', user.uid, 'secrets', 'gemini'))
  batch.delete(fsMod.doc(db, 'users', user.uid))
  await batch.commit()
  await authMod.deleteUser(user)
}

/** Für die Sicherheitsabfrage vor dem Löschen: kurz neu anmelden */
export async function reauthenticate(): Promise<void> {
  const { auth, authMod } = await loadFirebase()
  const user = auth.currentUser
  if (!user) throw new Error('Nicht angemeldet')
  if (user.providerData.some((p) => p.providerId === 'google.com')) await authMod.reauthenticateWithPopup(user, new authMod.GoogleAuthProvider())
  else throw Object.assign(new Error('Bitte melde dich ab und mit E-Mail und Passwort neu an, dann noch einmal löschen.'), { code: 'reauth-email' })
}

// ---------- App mitverbessern ----------

export interface Contribution {
  kind: 'gemini-dispute' | 'inputtools-wrong'
  target: string
  read: string
  model?: string
  /** Was die Prüfung gesagt hat */
  verdict: boolean
  /** Was laut Nutzer stimmt */
  actuallyCorrect: boolean
  /** Handschrift als PNG (Base64), klein */
  image?: string
}

/** Fehlerfall ohne Nutzerbezug senden (nur angemeldet, damit Missbrauch begrenzt bleibt; die Kennung wird nicht gespeichert) */
export async function sendContribution(c: Contribution): Promise<void> {
  const { db, fsMod, auth } = await loadFirebase()
  if (!auth.currentUser) return
  const data: Record<string, unknown> = {
    kind: c.kind,
    target: c.target.slice(0, 40),
    read: c.read.slice(0, 40),
    verdict: c.verdict,
    actuallyCorrect: c.actuallyCorrect,
    app: 'hangul-studio',
    createdAt: fsMod.serverTimestamp(),
  }
  if (c.model) data.model = c.model.slice(0, 60)
  if (c.image && c.image.length < 80_000) data.image = c.image
  await fsMod.addDoc(fsMod.collection(db, 'contributions'), data)
}

/** Nur für den Entwickler-Account (laut Sicherheitsregeln): alle Beiträge laden */
export async function loadContributions(): Promise<Record<string, unknown>[]> {
  const { db, fsMod } = await loadFirebase()
  const snap = await fsMod.getDocs(fsMod.collection(db, 'contributions'))
  return snap.docs.map((d) => {
    const x = d.data()
    const created = x.createdAt as { toMillis?: () => number } | undefined
    return { id: d.id, ...x, createdAt: created?.toMillis?.() ?? null }
  })
}
