# V1-Audit (Hangul Studio v1)

Quelle: `D:\Claude-Projekte\hangul-studio` (nur Lesezugriff). Erstellt mit agy, Modell Gemini 4 Neon – High. Zeilenzahlen und Schlüsselstellen stichprobenartig gegen die Dateien geprüft (Stand 2026-12-04).

## 1. Engine-Module zur Übernahme

Pfade relativ zu `src/`. "Imports" = interne Abhängigkeiten.

| Datei | Zeilen | Zweck | Interne Imports | Externe Abhängigkeiten | Kopplung an Drive / sync.tsx / store.tsx (beim Port zu kappen) |
|---|---:|---|---|---|---|
| components/HangulCanvas.tsx | 888 | Handschrift-Canvas (Stift/Maus/Touch, Radierer, Tastatur-Fallback, Prüfkette Gemini → Input Tools → Selbstcheck) | lib/gemini, lib/inputTools, lib/sounds, lib/geminiDisputes, lib/inputToolsLog, lib/inputToolsQueue, lib/hangul, store, lib/useLandscape, components/StrokeOrder, components/questionAside, components/CanvasRail | react, lucide-react | `useApp()` aus store.tsx (Z. 12, 98) für `settings`. Indirekt über CanvasRail (`useHandSide`). Keine Drive-Kopplung. |
| lib/strokes.ts | 67 | Strichdaten `JAMO_STROKES` (100×100-Raster) für Grund-Jamo, SVG-Pfad- und Pfeilspitzen-Helfer | – | – | keine |
| lib/syllableLayout.ts | 92 | Positioniert Jamo-Striche einer Silbe in der 100×100-Box | lib/hangul, lib/strokes | – | keine |
| lib/hangul.ts | 68 | Unicode-Zerlegung (`splitSyllable`, `expandJamo`, `basicJamo`, `jamoSequence`), `normalizeKorean`, `stripPronunciation` | – | – | keine |
| lib/ink.ts | 154 | Satz-Handschrift: Bounding-Box, `clusterWords`, `strokesToPng`, `readLine`/`readPiece` | lib/gemini, lib/inputTools | Canvas API | keine |
| lib/inputTools.ts | 44 | Strichdaten an den inoffiziellen Google-Input-Tools-Handschrift-Endpunkt (`ko`), 4-s-Timeout | – | fetch, AbortController | keine |
| lib/inputToolsQueue.ts | 120 | Batch-Queue (BATCH_SIZE 10, max. 30) für gesammelte Gemini-Nachprüfungen | lib/gemini, lib/inputToolsLog, lib/storage | crypto.randomUUID | keine |
| components/SentenceWriter.tsx | 573 | Satz-Handschrift in drei Modi (Band, Wort, Silbe) plus Tastatur-Fallback | components/CanvasRail, store, lib/ink, lib/useLandscape, types | react, lucide-react | `useApp()` aus store.tsx (Z. 11, 221) für `settings` (`sentenceInput`, `geminiApiKey`, `geminiModel`, `strokeWidth`). Indirekt über CanvasRail. |
| lib/fsrs.ts | 188 | FSRS-Planung je Richtung (`deko`/`kode`), `gradeFrom`, `seedFromLegacy`, `personalRetention` | types (Typ) | ts-fsrs | keine |
| lib/srs.ts | 134 | Legacy-Stats (`applyReview`), `currentStreak`, `quizStats`, `quizBreakdown`, `weakWordIds` | types, lib/fsrs (nur Typen) | – | keine |
| lib/level.ts | 44 | Lernstufe 1–10 (`computeLevel`) aus FSRS-Stabilität ≥ 7 Tage und Fehler der letzten 50 Antworten | lib/fsrs, types | – | keine |
| lib/conjWeak.ts | 68 | Beugungs-Log (`ConjLogEntry`), `weakConjKeys`, `mergeConjLogs`, Validierung | lib/srs, types | – | keine |
| lib/storage.ts | 281 | Async IndexedDB-KV (`hangul-studio`/`kv`) mit synchronem RAM-Cache, Debounce-Flush 250 ms, localStorage-Fallback, Einmal-Migration | – | indexedDB, localStorage | keine (hält aber Alt-Schlüssel in `MIGRATED_KEYS` für die Migration) |
| lib/firebase.ts | 255 | Lazy Firebase: Google-/E-Mail-Login, gechunkter Firestore-Sync (`accountRemote`, `watchRemote`), Audio-Remote, Konto-Löschung, anonyme `contributions` | lib/merge, lib/remoteSync, lib/audio/audioSync (Typ) | firebase/app, firebase/auth, firebase/firestore | keine Drive-/Store-Kopplung. Projektkonfiguration fest im Code (`BUILT_IN`, Z. 31–38); Werte hier nicht wiedergegeben. |
| account.tsx | 345 | React-Provider für Konto, Auto-/Live-Sync, Audio-Remote-Bindung, Contribution-Sink | components/Toasts, lib/contribute, lib/firebase, lib/merge, lib/remoteSync, lib/audio/voice, store, sync | react | **Stark gekoppelt:** `useSync()` aus sync.tsx (Z. 16, 64, 87, 295, 336–338); `StorageMode` enthält `'drive'` (Z. 24, 66); `useApp()` aus store.tsx (Z. 15, 86) inkl. `applySyncPayload`. |
| lib/merge.ts | 218 | Kommutatives Zusammenführen von `SyncPayload` (Wörter, Tombstones 90 Tage, Ordner, Aktivität, Settings, Partikel, Review-/Conj-Log), `fingerprint`, `maxStamp`, `parsePayload` | types, lib/fsrs, lib/particles/engine, lib/conjWeak | – | `LOCAL_ONLY_SETTINGS` enthält `'googleClientId'` (Z. 8). Drive-Kommentare Z. 10, 196. |
| lib/remoteSync.ts | 70 | Speicherort-unabhängige Sync-Pipeline (`RemoteStore`, `syncWithRemote`), In-Memory-Remote, `splitChunks` (250.000 Zeichen) | lib/merge | – | nur Drive-Kommentar (Z. 2) |
| lib/clock.ts | 46 | Hybride logische Uhr (`stamp`, `observe`), 7-Tage-Zukunftsschutz, persistiert in `localStorage` (`hangul-studio:clock`) | – | localStorage | keine |
| firestore.rules | 43 | UID-isolierter Zugriff auf `users/{uid}`, `chunks` (≤ 300 kB), `audio/{pack}` (≤ 950 kB), `contributions` (Create für Auth, Read/Delete nur Entwickler) | – | Firestore Rules v2 | keine. Platzhalter `ENTWICKLER_UID` in Z. 40. |
| lib/speech.ts | 378 | Sprachausgabe-Fassade: Web-Audio-Wiedergabe von Gemini-Clips, 75 %-Time-Stretching, Web-Speech-Fallback, Prefetch, `shortGerman` | types, lib/audio/clips, lib/audio/voice, lib/lab/liveTts (`pcmToWav`) | Web Audio, speechSynthesis | keine Drive-/Store-Kopplung. **Achtung:** produktiver Import aus `lib/lab/liveTts` (Z. 8). |
| lib/audio/audioSync.ts | 217 | Synchronisiert Opus-Clips über 64 Hash-Pakete (`p0`–`p63`, FNV-1a) plus `manifest` gegen ein beliebiges `AudioRemote` inkl. `removeRemote` | lib/audio/clips (Typ) | – | nur Drive-Kommentare (Z. 2, 25) |
| lib/audio/clips.ts | 388 | Gemini-Audio-Kern: `produceClip`, `pickVoiceModels`, TTS-Tageslimit (`TTS_DAILY_LIMIT`), Systemstimmen-Scoring, `idbClipStore` (`hangul-studio-audio`/`clips`), `ClipQueue` | lib/lab/liveTts (`collapseRepeat`, `isVerbatim`, `tailCheck`, `withFinalStop`) | indexedDB | keine Drive-/Store-Kopplung. **Achtung:** produktiver Import aus `lib/lab/liveTts` (Z. 9). |
| lib/audio/codec.ts | 102 | PCM-16 ⇄ Opus (24 kbit/s, 20-ms-Frames, 60 ms Tail) über WebCodecs, Base64-Helfer | – | WebCodecs (AudioEncoder/Decoder) | keine |
| lib/audio/voice.ts | 497 | Laufzeit der Gemini-Stimme: Live-WebSocket, TTS-Fallback, RAM- und IDB-Cache, Sync-Gate, periodischer Audio-Sync | lib/lab/bench (`listAllModels`), lib/storage, lib/audio/audioSync, lib/audio/codec, lib/lab/liveTts, lib/audio/clips | localStorage, indexedDB | **Drive-Kopplung:** `slots.drive` (Z. 291, 390, 410), `AudioSyncInfo.where` mit `'drive'` (Z. 425, 456), `setAudioRemote('drive', …)` (Z. 433). **Achtung:** produktive Imports aus `lib/lab/*` (Z. 5, 9). |
| lib/sounds.ts | 106 | Synthetisierte UI-Klänge (success, error, tap, complete, nav, on, off, open) ohne Audiodateien | – | Web Audio | keine |
| components/UploadScanner.tsx | 496 | Datei-/Text-Scanner (PDF, Bilder, TXT, CSV/TSV, JSON), Gemini- oder Offline-OCR, Übersetzungs-Ergänzung, Dubletten-Prüfung, Tabellen-Editor | lib/gemini, lib/importer, lib/ocr, components/ui, data/demo, store, types, lib/folders, lib/scanDuplicates, components/DuplicateGroups | react, lucide-react, FileReader, crypto.randomUUID | `useApp()` und `sanitizeWord` aus store.tsx (Z. 8, 96, 147) für `words`, `settings`, `addWords`, `updateWord`, `folders`, `addFolder`. Keine Drive-Kopplung. |
| lib/importer.ts | 188 | Offline-Vokabelimport: `guessWordType`, `parseLooseText`, `fillTranslations` (Gemini oder inoffizielles Google Translate) | types (Typ) | fetch | keine |
| lib/ocr.ts | 89 | Lazy Offline-OCR für Bilder und PDFs (tesseract.js `kor`+`deu`, pdfjs-dist, max. 20 Seiten) | – | tesseract.js, pdfjs-dist, localStorage, Canvas | keine |
| lib/scanDuplicates.ts | 119 | Bedeutungs- und Wort-Dubletten im Scan bzw. gegen das Wörterbuch (`findDuplicates`, `findDictDuplicates`) | – | – | keine |
| lib/dictionaryPdf.ts | 224 | A4-HTML nach Ordnerbaum (`buildDictionaryPrintHtml`) mit Escaping, Druck über verstecktes iframe (`printHtml`) | lib/folders, types | DOM, iframe, window.print | keine |
| lib/german.ts | 28 | Toleranter Abgleich deutscher Antworten (`matchesGerman`): Artikel, Klammern, Groß-/Kleinschreibung, Levenshtein ≤ 1 ab 6 Zeichen | – | – | keine |
| lib/activeTest.ts | 52 | Globaler externer Store für aktive Quiz-/Klausur-Sperren (`useActiveTest`, `getActiveTest`) | lib/route (Typ `Tab`) | react | keine |
| lib/gemini.ts | 532 | Zentraler Gemini-REST-Client: Modellkette (`MODEL_CHAIN`), Smart Model Memory, Status, Warmup/Ping, Handschrift-Prüfung, Wort-Ergänzung, Vokabel-Extraktion | types (Typ) | fetch, AbortController, localStorage | keine. **API-Key im URL-Query, siehe Abschnitt 3.** |
| types.ts | 164 | Zentrale Typen (WordItem, Folder, Settings, BackupFile, Activity, Wortart-/Konjugations-Labels) | lib/fsrs (Typ `SrsCard`, Z. 42) | – | **Drive-Rest:** `Settings.googleClientId` (Z. 125–126) |
| store.tsx | 662 | Zentraler React-Context (`AppProvider`/`useApp`) für Wörter, Ordner, Settings, Aktivität, Tombstones, Partikel, Logs, FSRS, Audio-/Sound-/Theme-Konfiguration, JSON-Backup | data/demo, lib/gemini, lib/clock, lib/sounds, lib/speech, lib/audio/voice, lib/srs, lib/merge, lib/folders, lib/storage, lib/particles/engine, lib/fsrs, lib/conjWeak, types | react, crypto.randomUUID | **Drive-Rest:** `DEFAULT_SETTINGS.googleClientId` (Z. 75); `LOCAL_ONLY_SETTINGS`-Prüfung (Z. 288, 532, 635). Monolithischer God-Context, an dem die Engine-Komponenten hängen. |

Hinweis: `lib/audio/*` umfasst außerdem `audio.test.ts` und `audioSync.test.ts` (siehe Abschnitt 5).

---

## 2. Google-Drive-Altlasten (vollständige Liste)

Keine Treffer in `index.html` und `package.json`.

**Komplett zu entfernen:**
- `src/lib/driveSync.ts` (Z. 1–294): `DRIVE_SCOPE` (`drive.appdata`), Dateiname `hangul-studio-sync.json`, Drive-v3-URLs (Z. 10–13); lädt Google Identity Services `https://accounts.google.com/gsi/client` (Z. 55) und deklariert `window.google.accounts.oauth2` (Z. 15–40, 51–65); OAuth-Flow `getToken`/`revokeToken`/`forgetToken` mit Speicherung in `localStorage` `hangul-studio:gtoken` (Z. 70–143); Drive-REST-Client `syncOnce`, `driveRemote` (Z. 145–230); `driveAudioRemote` für `hangul-audio-{name}.json` (Z. 232–284); `deleteDriveData` (Z. 287–294).
- `src/sync.tsx` (Z. 1–294): importiert `driveSync.ts`; `localStorage`-Schlüssel `hangul-studio:sync`; eingebaute Client-ID `BUILT_IN_CLIENT_ID` (Z. 15–16), Override über `VITE_GOOGLE_CLIENT_ID` und `settings.googleClientId` (Z. 61); `SyncProvider`/`useSync` mit Auto-Sync, Re-Auth-Listener (`pointerdown`/`keydown`), Drive-Toasts (Z. 150–158, 195), `setAudioRemote('drive', …)` (Z. 199–206).
- `src/components/MovedNotice.tsx` (Z. 1–57): Domain-Umzugshinweis (`hangul-studio:moved-notice`, Query `?umzug`), erwähnt Google Drive in Z. 42. Eingebunden in `src/App.tsx` Z. 5, 50, 225–235.
- `src/components/StorageChooser.tsx`: Import `deleteDriveData` und `useSync` (Z. 4, 7, 19); Radio-Option `'drive'` (Z. 12); Auswahl- und Trennlogik (Z. 28, 36, 39–42); Löschen der Drive-Daten (Z. 65–72); Drive-Statuskarte (Z. 112–133); Bestätigungsdialog (Z. 210–214).
- `docs/GOOGLE-DRIVE-SYNC.md` (Z. 1–94): Drive-Einrichtung (`drive.appdata`, `VITE_GOOGLE_CLIENT_ID`).

**Bereinigen (Code, der Drive mitführt):**
- `src/App.tsx` Z. 15, 279, 285: `<SyncProvider>` um `<AccountProvider>`.
- `src/account.tsx`: Z. 3, 44, 335 (Kommentare); Z. 16, 64, 87 (`useSync()`); Z. 24, 63–67 (`StorageMode = 'local' | 'drive' | 'account'`, `useStorageMode()`); Z. 295 (`sync.disconnect()`); Z. 336–338 (Konto-Sync wird bei Drive-Verbindung deaktiviert).
- `src/lib/audio/voice.ts`: Z. 278, 291, 371, 390 (`slots.drive` im Sync-Gate und `forgetClips`); Z. 410, 425, 432–435, 456 (`AudioSyncInfo.where: 'account' | 'drive' | null`, `setAudioRemote('drive', …)`).
- `src/lib/audio/audioSync.ts` Z. 2, 25 (Kommentare).
- `src/lib/remoteSync.ts` Z. 2 (Kommentar); `src/lib/remoteSync.test.ts` Z. 12, 42 (Testtitel).
- `src/lib/merge.ts` Z. 8 (`'googleClientId'` in `LOCAL_ONLY_SETTINGS`), Z. 10, 196 (Kommentare).
- `src/types.ts` Z. 125–126 (`googleClientId`); `src/store.tsx` Z. 75 (`DEFAULT_SETTINGS.googleClientId: ''`).
- `src/components/Onboarding.tsx`: Z. 11, 13, 99 (Imports), Z. 125–126 (Reset-Logik bei übernommenen Drive-Einstellungen), Z. 174, 176–182 (Drive als Speicheroption, `<StorageChooser compact />`).
- `src/components/WhatsNew.tsx`: Z. 4, 15, 19–20, 74–91 (`useSync()`, Button „Jetzt mit Google verbinden“ bei `cta: 'sync'`).
- `src/components/VoicePicker.tsx` Z. 151–152 (Statustext nennt Google Drive).
- `src/views/SettingsView.tsx`: Z. 13–14, 55 (Imports); Z. 190 (Zusammenfassung „Google Drive“); Z. 441–445 (`<StorageChooser />` und Eingabefeld für `settings.googleClientId`).
- `src/lib/releases.ts`: historische Einträge zu Drive-Sync (Z. 23, 354, 363, 437, 525, 538, 553, 768–784, inkl. `cta: 'sync'` in Z. 772). Entscheidung nötig: streichen oder als Historie belassen.
- `.env.local` Z. 1 (`VITE_GOOGLE_CLIENT_ID`; Wert nicht wiedergegeben).
- `.github/workflows/deploy.yml` Z. 31–32 (reicht `vars.GOOGLE_CLIENT_ID` als `VITE_GOOGLE_CLIENT_ID` an den Build durch).

**Dokumentation mit Drive-Bezug (anpassen oder entfernen):**
- `docs/App-Beschreibung.md`: Z. 58, 148, 153, 444, 478, 663, 672, 685, 709, 714–730, 831, 872, 883, 896, 921, 930, 973, 981.
- `docs/SPEC-v2.md`: Z. 15, 29, 40, 42, 46, 157, 197 (Drive als Speicher-Adapter und Audio-Sync-Ziel).

---

## 3. Gemini-Modell-IDs in v1

| Stelle | Modell-ID / Muster | Feature |
|---|---|---|
| src/lib/gemini.ts:9–12 | `gemini-3.1-flash-lite` (Standard), `gemini-3.5-flash-lite`, `gemini-3.6-flash`, `gemini-3.8-flash` | `MODEL_CHAIN` / `DEFAULT_MODEL` / `MODEL_PRESETS`: Handschrift-Prüfung, Wort-Ergänzung, Datei-Extraktion, Beispielsätze, Dubletten, Partikel-KI, Klausur, Ping |
| src/lib/gemini.ts:17 | `gemini-2.5-flash`, `gemini-3.0-flash`, `gemini-3-flash` | `OBSOLETE_MODELS`: werden automatisch durch `DEFAULT_MODEL` ersetzt |
| src/lib/audio/clips.ts:188, 192, 194 | dynamisch aus `/models`; Regex `/3\.8-live$/`, `/3\.5-transcribe-live/`, `/tts/i` | Live-Audio, Transcribe-Gegenprüfung, TTS-Ersatz (`voice.ts`) |
| src/lib/lab/bench.ts:21–24 | `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3.6-flash`, `gemini-3.8-flash` | Testlabor `HANDWRITING_CANDIDATES` |
| src/views/Lab.tsx:256–258, 263 | `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3.8-flash` | Testlabor `SentenceBench` |
| src/views/Lab.tsx:342–343, 359, 457 | Regex `/3\.8-live$/`, `/3\.8-flash-lite-tts/`; Fallback `gemini-3.1-flash-lite` | Testlabor `VoiceBench` |
| src/views/SettingsView.tsx:300 | `gemini-flash-latest` | nur Platzhalter im Eingabefeld |
| src/lib/audio/audio.test.ts:59, 140–164 | u. a. `gemini-3.5-live`, `gemini-3.8-live`, `gemini-3.8-live-translate`, `gemini-3.5-transcribe-live`, `gemini-3.8-flash-lite-tts`, `gemini-3.8-pro-tts`, `gemini-3.5-flash-tts`, `gemini-3.8-flash-tts` | Test-Fixtures |

**Übermittlung des API-Keys:** Der Header `x-goog-api-key` wird in v1 nirgends verwendet (geprüft). Alle Aufrufe senden den Key als URL-Query `?key=`:

1. **[SICHERHEITSPROBLEM]** src/lib/gemini.ts:94: `GET …/models?pageSize=100&key=…` (`listModels`)
2. **[SICHERHEITSPROBLEM]** src/lib/gemini.ts:125: `POST …/models/{model}:generateContent?key=…` (zentral für alle Produktiv-Features)
3. **[SICHERHEITSPROBLEM]** src/lib/lab/bench.ts:32: `GET …/models?pageSize=200&key=…` (`listAllModels`, produktiv von audio/voice.ts genutzt)
4. **[SICHERHEITSPROBLEM]** src/lib/lab/bench.ts:68: `POST …:generateContent?key=…` (`callModel`, Testlabor)
5. **[SICHERHEITSPROBLEM]** src/lib/lab/liveTts.ts:259: `new WebSocket(WS + ?key=…)` (`verifyAudioLive`, produktiv)
6. **[SICHERHEITSPROBLEM]** src/lib/lab/liveTts.ts:333: `POST …:generateContent?key=…` (`verifyAudio`, Testlabor)
7. **[SICHERHEITSPROBLEM]** src/lib/lab/liveTts.ts:435: `new WebSocket(WS + ?key=…)` (`LiveSession.open`, produktiv)
8. **[SICHERHEITSPROBLEM]** src/lib/lab/liveTts.ts:548: `POST …:generateContent?key=…` (`speakWithTtsModel`, produktiv als TTS-Fallback)

Der Browser-WebSocket erlaubt keine eigenen Header, deshalb müssen die beiden Live-Verbindungen in v2 über ein Ephemeral Token oder einen Proxy laufen.

---

## 4. Datenmodell

### Kerntypen (src/types.ts)
- `WordType`: `'verb' | 'adjective' | 'noun' | 'other'`
- `ConjugationKey`: `'presentPolite' | 'presentFormal' | 'pastPolite' | 'futurePolite'`; `Conjugations`: diese Schlüssel als optionale `string`
- `WordStats`: `{ correctCount, wrongCount, lastReviewed: number | null, streak, easeFactor }`
- `Example`: `{ ko, de, source: 'ai' | 'user' | 'pool' }` (`MAX_EXAMPLES = 2`)
- `WordItem`: `{ id, korean, german, pronunciation?, wordType, tags: string[], createdAt, conjugations?, stats: WordStats, updatedAt?, folderId?, note?, needsReview?, examples?: Example[], srs?: { deko?: SrsCard, kode?: SrsCard } }`
- `Folder` (`MAX_FOLDER_DEPTH = 3`): `{ id, name, parentId: string | null, paused?, createdAt, updatedAt }`
- `Settings`: u. a. `geminiApiKey`, `geminiModel`, `geminiTimeoutSec`, `theme`, `canvasBackground`, `checkOrder: CheckStep[]`, `showTemplate`, `writingTips`, `tipThreshold`, `autoLabel`, `showStrokeOrder`, `strokeOrderStyle`, `autoSpeak`, `speechMode`, `voiceSource`, `geminiVoice`, `slowMode`, `systemVoiceKo`, `systemVoiceDe`, `autoExamples`, `particleNewWords`, `sentenceInput`, `handedness`, `practiceWriting`, `contribute`, `soundEffects`, `soundVolume`, `activeConjugations: ConjugationKey[]`, `strokeWidth`, **`googleClientId` (Altlast)**, `syncApiKey`, `settingsUpdatedAt?`
- `Activity`: `Record<string, number>` (Datum `YYYY-MM-DD` → geprüfte Karten)
- `BackupFile`: `{ app: 'hangul-studio', version: 1, exportedAt, words, settings: Partial<Settings>, activity, folders?, particles? }`; enthält **kein** `reviewLog` und **kein** `conjLog`.

### Lernlogs und Partikel
- `src/lib/fsrs.ts`: `SrsCard`: `{ due, stability, difficulty, scheduled_days, learning_steps, reps, lapses, state, last? }`; `ReviewLogEntry`: `{ w, d: 'deko' | 'kode', t, g: 1|2|3|4, r }` (`REVIEW_LOG_MAX = 5000`)
- `src/lib/conjWeak.ts`: `ConjLogEntry`: `{ w, f: ConjugationKey, t, ok: boolean }` (`CONJ_LOG_MAX = 3000`)
- `src/lib/particles/engine.ts` (Z. 19–50): `ParticleState`: `{ progress, recent: RecentResult[], ai: PoolSentence[], stats, level: 'auto' | Level, autoLevel, levelChangedAt, metaUpdatedAt }` (`MAX_RECENT = 60`, `MAX_AI = 600`); `ChapterProgress`: `{ status: 'new'|'known'|'learning'|'passed', updatedAt, lessons }`; `SentenceStat`: `{ seen, wrong, last }`; `RecentResult`: `{ p, ok, t, level }`
- `src/lib/exam/types.ts` (Z. 52–194): `ExamPaper`: `{ id, createdAt, part1, part2, part3, part4, glossary }`; `ExamAnswers`: `{ part1, part2, part3: string[][], part4 }`; `ActiveExamState`: `{ exam, answers, flags, startedAt, durationMs, currentIndex }`; `ExamAttempt`: `{ id, startedAt, finishedAt, exam, answers, result }` (`MAX_EXAM_HISTORY = 20`)

### SyncPayload (src/lib/merge.ts:11–32)
Feldnamen exakt: `app` (`'hangul-studio'`), `kind` (`'sync'`), `version` (`2`), `updatedAt`, `words`, `deleted` (Record; Schlüssel `korean`, TTL 90 Tage), `activity`, `settings` (ohne `LOCAL_ONLY_SETTINGS`; `geminiApiKey` nur bei `syncApiKey === true`), `settingsUpdatedAt`, `folders?`, `deletedFolders?` (Schlüssel Ordner-ID), `particles?`, `reviewLog?`, `conjLog?`.

### Firestore-Pfade (src/lib/firebase.ts:130–244)
- `users/{uid}`: `{ chunks, updatedAt, bytes }`
- `users/{uid}/chunks/{0..n-1}`: `{ data }` (JSON-Stücke à `CHUNK_CHARS = 250_000`)
- `users/{uid}/audio/{manifest | p0..p63}`: `{ data }`
- `contributions/{autoId}`: `{ kind, target, read, model?, verdict, actuallyCorrect, image?, app, createdAt }`

### Speicher-Schlüssel
**IndexedDB `hangul-studio`, Store `kv`** (src/lib/storage.ts:41–42; Fallback localStorage mit Präfix `hangul-studio:kv:`):
- `hangul-studio:words`, `:settings`, `:activity`, `:deleted`, `:folders`, `:deleted-folders`, `:particles`, `:review-log`, `:conj-log`, `:order-v2` (store.tsx)
- `hangul-studio:inputtools-log`, `:inputtools-agreement` (inputToolsLog.ts), `:inputtools-pending` (inputToolsQueue.ts), `:gemini-disputes` (geminiDisputes.ts)
- `hangul-studio:audio-sync:${remoteId}` (z. B. `account:${uid}`, `drive`) (audio/voice.ts)
- `hangul-studio:chapter-offer-done` (views/Dictionary.tsx)
- `meta:migrated-from-localstorage`, `backup:before-indexeddb` (storage.ts)

**IndexedDB `hangul-studio-audio`, Store `clips`** (src/lib/audio/clips.ts:282–283): Schlüssel `gemini|${voice}|${lang}|${normText}` (langsam: `${voice}~slow`)

**localStorage:** `hangul-studio:account-sync`, `hangul-studio:account-used` (account.tsx); `hangul-studio:sync` und `hangul-studio:gtoken` (Drive-Altlast, sync.tsx / driveSync.ts); `hangul-studio:moved-notice` (Altlast); `hangul-studio:onboarded`, `hangul-studio:seen-release`, `hangul-studio:clock`, `hangul-studio:ocr-ready`, `hangul-studio:strokeorder-collapsed`, `hangul-studio:dup-kept`, `hangul-studio:voice-models-v2`, `hangul-studio:tts-quota-v2`; `lastWorkingGeminiModel`, `lastModelCheckTimestamp`, `lastModelPingMs`, `geminiFastLevels` (gemini.ts); `hs.exam.current`, `hs.exam.history`, `hs.exam.inputMode` (exam/storage.ts); `hs.particles.inputMode`, `hs.particles.translations` (views/Particles.tsx)

**sessionStorage:** `hangul-studio:missing-later` (components/MissingTranslations.tsx)

---

## 5. Tests in v1

Runner: vitest (`npm test` → `vitest run`). 16 Testdateien, alle reine Logik-Tests (keine Komponenten- oder E2E-Tests).

- `src/lib/conjWeak.test.ts`: `weakConjKeys` (3-Tage-Regel, Reset, gelöschte Wörter), `mergeConjLogs`
- `src/lib/dictionaryPdf.test.ts`: `buildDictionaryPrintHtml` (Escaping, Ordnerpfade, Sortierung, „Ohne Ordner“)
- `src/lib/examples.test.ts`: `parseExamples`, `levelHint`, `buildExamplePrompt`, `mergeWord`, `matchesGerman`
- `src/lib/folders.test.ts`: Ordnertiefe, `countWords`, `descendantIds`, `mergeFolders`, Kommutativität, `fingerprint`
- `src/lib/importer.test.ts`: `guessWordType`, `parseLooseText`, `fillTranslations` (Gemini + Google-Fallback)
- `src/lib/ink.test.ts`: `clusterWords`, `sameSentence`
- `src/lib/learning.test.ts`: `gradeFrom`, `schedule`, `seedFromLegacy`, `isDue`, `personalRetention`, `computeLevel`, `smartPick`/`weakestPick`
- `src/lib/remoteSync.test.ts`: `syncWithRemote` (Erst-Upload, Zwei-Geräte-Merge, `includeApiKey`), `splitChunks`
- `src/lib/reviewLogSync.test.ts`: `mergeReviewLogs`, Integration in `mergePayloads`/`parsePayload`/`fingerprint`
- `src/lib/scanDuplicates.test.ts`: `findDuplicates`, `findDictDuplicates`, `parseDistinguish`
- `src/lib/storage.test.ts`: Migration aus localStorage, Backup, korruptes JSON, Debounce, `kvStorage`
- `src/lib/weak.test.ts`: `weakWordIds`
- `src/lib/audio/audio.test.ts`: `produceClip`, `collapseRepeat`, `isVerbatim`, `ClipQueue`, `pickVoiceModels`, TTS-Quotas, `pickSystemVoice`, `analyzeSlow`
- `src/lib/audio/audioSync.test.ts`: Push/Pull zwischen zwei Geräten, Konflikte, `packOf` (64 Pakete)
- `src/lib/exam/exam.test.ts`: `buildExamPrompt`, `parseExam`, `validateExam`, `gradeObjective`, `gradeExam`
- `src/lib/particles/particles.test.ts`: Partikel-Regeln, Vollständigkeit des 500-Satz-Pools, Rundenbau, KI-Parser, `mergeParticleStates`

**Ungetestet:** `gemini.ts`, `firebase.ts`, `clock.ts`, `hangul.ts`, `strokes.ts`, `syllableLayout.ts`, `inputTools.ts`, `inputToolsQueue.ts`, `ocr.ts`, `audio/codec.ts`, `audio/voice.ts`, `speech.ts`, `store.tsx`, `account.tsx` und alle React-Komponenten.

---

## 6. Risiken & Empfehlungen für den Port

1. **API-Key in URLs (P0):** Alle 6 REST-Aufrufe in `gemini.ts`, `lab/bench.ts` und `lab/liveTts.ts` auf Header `x-goog-api-key` umstellen. Für die zwei WebSockets (`liveTts.ts:259, 435`) Ephemeral Token oder Proxy vorsehen.
2. **Produktive Abhängigkeit von `src/lib/lab/`:** `speech.ts`, `audio/clips.ts` und `audio/voice.ts` importieren aus `lab/liveTts.ts` und `lab/bench.ts`. Vor dem Port `LiveSession`, `verifyAudioLive`, `speakWithTtsModel`, `pcmToWav`, `tailCheck`, `isVerbatim`, `listAllModels` nach `src/lib/audio/` extrahieren.
3. **Modell-IDs zentralisieren:** Die festen v1-IDs und Regexe (`clips.ts`, `gemini.ts`) gegen aktuell verfügbare Modelle prüfen und an genau einer Stelle konfigurieren.
4. **Drive vollständig streichen:** `sync.tsx`, `driveSync.ts`, `MovedNotice.tsx`, `StorageChooser.tsx`, `docs/GOOGLE-DRIVE-SYNC.md`, `VITE_GOOGLE_CLIENT_ID` (`.env.local`, `deploy.yml`), `slots.drive` in `voice.ts`, `googleClientId` in `types.ts`/`store.tsx`/`merge.ts`, Drive-Teile in `account.tsx`, `Onboarding.tsx`, `WhatsNew.tsx`, `SettingsView.tsx`.
5. **Engine von `useApp()` entkoppeln:** `HangulCanvas`, `SentenceWriter`, `CanvasRail` und `UploadScanner` greifen direkt auf `store.tsx` zu. Settings und Callbacks als Props oder schmale Adapter übergeben.
6. **Firebase-Konfiguration trennen:** Die Projektkonfiguration steht fest in `firebase.ts` (Z. 31–38). Für ein getrenntes v2-Projekt über Umgebungsvariablen laden. Platzhalter `ENTWICKLER_UID` in `firestore.rules:40` ersetzen.
7. **Lösch-Batch:** `deleteAccountAndData` löscht Chunks in Einzel-Batches (Firestore-Limit 500 Operationen); prüfen, ob Chunk-Anzahl das überschreiten kann.
8. **Last-Write-Wins beim Upload:** `accountRemote.save` schreibt Metadaten und Chunks im `writeBatch` ohne Transaktion. Bei zwei gleichzeitigen Geräten kann ein Schreibvorgang kurz überschrieben werden, bis der nächste Pull zusammenführt.
9. **Inoffizielle Google-Endpunkte:** `inputTools.ts` (`inputtools.google.com`) und `importer.ts` (`translate.googleapis.com`) sind undokumentiert und können jederzeit brechen. Fallbacks (Gemini, Selbstcheck, manuelle Eingabe) beibehalten und testen.
10. **Backup unvollständig:** `BackupFile` (store.tsx:547–556) exportiert kein `reviewLog` und kein `conjLog`. Beim JSON-Backup gehen „Gelernt“-Tage, „Noch unsicher“ und `personalRetention` verloren.
11. **Merge-Schlüssel:** `mergePayloads` dedupliziert Wörter über `korean`, nicht `id`. Homonyme (z. B. 배 = Bauch / Birne / Schiff) werden still zusammengeführt, und Umbenennen erzeugt Duplikate. In v2 entscheiden, ob `id` Primärschlüssel wird.
12. **Speicher uneinheitlich:** Klausuren (`hs.exam.*`), Partikel-Einstellungen (`hs.particles.*`), Uhr und Modell-Caches liegen in localStorage, Lerndaten in IDB `hangul-studio`, Audio in IDB `hangul-studio-audio`. Namenskonvention vereinheitlichen.
13. **Test-Speicher wächst:** `inputToolsLog`, `inputToolsQueue` und `geminiDisputes` speichern Base64-PNGs in IDB. In v2 vom Lernstand trennen oder zeitlich begrenzen.
14. **WebCodecs-Abhängigkeit:** `audio/codec.ts` braucht Opus-WebCodecs. Ohne Unterstützung wird Audio nur lokal gespeichert. Feature-Detection beibehalten.
15. **Testlücken vor dem Refactoring:** `gemini.ts` (Fallback/Timeout), `clock.ts`, `hangul.ts`/`syllableLayout.ts`, `store.tsx` (Backup/Migration) vor dem Port mit Basis-Tests absichern.
