# ARCHITECTURE – Hangul Studio v2

## Stack
React 19 · TypeScript 7 (strict) · Vite 8 · Tailwind CSS 4 · Vitest 5 · `ts-fsrs` · `firebase` (lazy geladen) · `tesseract.js` · `pdfjs-dist` · `lucide-react`.

## Dateistruktur (Stand 04.12.2026, Phasen 0–8 umgesetzt)
```
index.html, public/            Einstieg, PWA-Manifest, Icon, Datenschutz
firestore.rules                Sicherheitsregeln (v1-Kern, chunksV3, meta/v3, secrets/gemini)
src/main.tsx, App.tsx          React-Root, 5-Tab-Shell, Routing, Onboarding-Weiche, Vollbild-Übungsebene
src/account.tsx, store.tsx     Konto-Kontext (Anmeldung, Sync-Status) und Daten-Kontext (Wörter, Lernstände)
src/types.ts                   Datenmodell v2 + v3-Erweiterungen
src/data/                      Kuratierte Inhalte (statisch, versioniert)
  a1StarterPacks.ts           A1-Starter-Pakete (Teil 1 und 2)
  curriculumModules.ts        Kurs-Module 0–9 (Wochen 1–14)
  errorSpotting.ts            66 Fehler-Sätze für „Finde den Fehler!“
  scenarios.ts                Szenarien für Szenario-Calls (A1.1, A1.2, A2)
  stories/                    18 Geschichten (level1–3), Typen, Schema-Validierung
src/components/                Gemeinsame Bausteine
  ui.tsx                      Design-System (Karten, Buttons, Sheets, Felder)
  ExerciseShell.tsx           No-Scroll-Übungsrahmen (Kopf, Canvas, Action-Dock)
  HangulCanvas.tsx, StrokeOrder.tsx, CanvasRail.tsx   Handschrift-Canvas und Strichfolge
  HangulKeyboard.tsx          Virtuelle Tastatur DE/EN (2-Set)
  WordCard.tsx, WordPopover.tsx, DuplicateGroups.tsx, UploadScanner.tsx, ScanHost.tsx   Wörterbuch-Karten, Popover, Scanner
  dictionary/                 FolderTree, HygienePanel, PdfExportSheet, StarterPackDialog
  onboarding/                 7 Schritte (Welcome, Account, Setup, Level, AiVoice, Practice, Ready)
  Onboarding.tsx, Toasts.tsx, AiStatusPill.tsx, ExerciseShellDemo.tsx
src/views/                     Seiten (lazy geladen, siehe Code-Splitting)
  Today.tsx                   Tab „Heute“
  Learn.tsx                   Tab „Lernen“ (Bereiche Kurs, Frei, Klausur)
  Stories.tsx, Speaking.tsx, Words.tsx, SettingsView.tsx, Lab.tsx
  course/                     CoursePath, ModuleDetail, QuickTest
  practice/                   PracticeHub, VocabLearn, Quiz, Dictation, PracticeInput, FolderFilter, AudioControls
  hangul/                     HangulWorkshop, LettersView, SyllableBuilderView, BatchimView, JamoWriteExercise, MinimalPairDrillView, SoundChangeDrillView
  grammar/                    GrammarLab, ConjugationTrainer, ContrastDrill, ErrorSpotting, GrammarInput
  stories/                    StoryHub, StoryReader, StoryLibrary, StoryGenerator
  speaking/                   PronunciationCoach, ScenarioLibrary, CallScreen, CallDebrief, MicButton, Waveform, useHoldTap
  exam/                       ExamCenter, ExamWidget
src/lib/                       Logik ohne UI
  grammar/                    morphology (Beugung), particles (Partikel), templateEngine + templates (Satz-Schablonen), lexicon, drills, diagnosis (3-Schritte-Diagnose), worksheetPdf
  hangul/                     curriculum, drills, progress, soundChanges
  vocab/                      session (3-Stufen-Abruf), contextSentence, confusables (Verwechslungs-Paare)
  stories/                    aiGenerator, library, vocab, romanize, readerAudio
  speaking/                   coach (Aussprache-Auswertung), liveClient + pttClient (Transport), mic, player, session, items, wordLookup, types, emitter
  exam/                       types, pool, generate, grade, profiles, storage
  audio/                      geminiAudio, ttsText, liveTts, clips, codec, audioSync, voice
  legacy/particleState.ts     v1-Partikel-Trainer-Stand (nur Kompatibilität)
  Kern: storage, clock, fsrs, srs, level, conjWeak, folders, selection, curriculum, dailyWorkout, onboarding, activeTest
  Sync & Konto: merge, mergeV3, remoteSync, accountLayout, firebase, backup
  KI: aiModels, aiRouter
  Eingabe & Schrift: hangul, dubeolsik, strokes, syllableLayout, ink, inputTools, handwritingCheck, palmGuard
  Wörterbuch: dictHygiene, dictionaryPdf, importer, ocr, scanAi, scanDuplicates
  Sonstiges: speech, sounds, route, useLandscape, german
docs/                          Living Docs, SPEC-v3, V1-AUDIT, IMPLEMENTATION-PLAN, MIGRATION-GO-LIVE
```

## Code-Splitting (Phase 9.3)
- `App.tsx` lädt Tab-Seiten (`Today`, `Learn`, `Stories`, `Speaking`, `Words`, `SettingsView`), `Lab` und `Onboarding` per `React.lazy`.
- `views/Learn.tsx` lädt `PracticeHub`, `HangulWorkshop`, `GrammarLab`, `CoursePath` und `ExamCenter` per `React.lazy`.
- Ergebnis: Haupt-Bundle von 1,46 MB auf 336 KB. Die Bereiche werden erst beim ersten Öffnen geladen.

## Datenmodell v2 → v3
- **Unverändert aus v2 (v1-App):** `words`, `folders`, `activity`, `reviewLog`, `conjLog`, `particles`, `settings`, `settingsUpdatedAt`, `deleted`, `deletedFolders`.
- **Neu, additiv, optional:** `curriculum` (Modulstatus new→gold, Checkpoint-Ergebnisse, Boss-Duelle), `hangul` (Fortschritt je Jamo/Silbenblock/받침/Regel), `stories` (Abschlüsse, max. 50 KI-Geschichten mit Löschmarken, freigeschaltete Muster), `speaking` (Szenarien, Aussprache-Auswertungen, keine Rohdaten), `sentenceHistory` (Satz-Hash → gesehen/richtig, max. 4000, 48-h-Cooldown).
- **Neue Settings:** `keyboardLayout`, `penOnlyMode`, `syncApiKeyInAccount`, `showRomanization`, `readerTint`. Entfernt: `googleClientId`, `syncApiKey`, `geminiModel`.
- **Merge-Regeln v3:** kommutativ + idempotent; Abzeichen gehen nie verloren (höchster Rang), Zähler = Maximum, neuere Zeitstempel gewinnen, Gleichstände deterministisch.

## Sync-Fluss (Konto)
1. `accountRemote(uid).load()` liest `users/{uid}` + `chunks/*` (Kern, Format wie v1) und `meta/v3` + `chunksV3/*` (v3-Blöcke) → `joinFromAccount`.
2. `syncWithRemote` merged mit dem lokalen Stand (`mergePayloads`), übernimmt Änderungen lokal und lädt nur bei Unterschied hoch.
3. `save()` teilt per `splitForAccount`: Kern ohne v3-Blöcke und ohne gerätespezifische Einstellungen → `chunks`, v3-Blöcke → `chunksV3`. v1 kann dadurch parallel weiterlaufen, ohne v3-Daten zu zerstören.
4. **API-Key:** nie im Sync-Stand/Backup. Opt-in: `users/{uid}/secrets/gemini` (`saveAccountApiKey` / `loadAccountApiKey` / `deleteAccountApiKey`).

## KI-Routing
Profile → Ketten in `aiModels.ts` (Grundlage: Live-Test 04.12.2026, siehe PROGRESS.md):
- `fastVision`: flash-lite-latest → 3.1-flash-lite → 3.5-flash-lite → 3-flash-preview
- `heavyReasoning`: 3-flash-preview → 3.8-flash → 3.7-flash → 3.5-flash-lite → 3.1-flash-lite
- `lightText`: 3.5-flash-lite → 3.1-flash-lite → flash-lite-latest → gemma-4-31b-it → 3-flash-preview
- `transcribe`: 3.5-transcribe → 3.5-flash-lite → 3-flash-preview → 3.1-flash-lite (live: 3.5-transcribe-live)
- `tts`: 3.8-flash-lite-tts → 3.8-flash-tts → 2.5-flash-preview-tts → 3.1-flash-tts-preview
- `liveAudio`: 3.8-live → 4-live → 3.1-flash-live-preview → 2.5-flash-native-audio-preview-12-2025

Circuit Breaker: 429 → 10 min, 503/5xx → 5 min, Timeout/Netz → 5 min, 404 → Sitzung. Zuletzt erfolgreiches Modell je Profil in `localStorage` (`hangul-studio-v2:ai-last:<profil>`). Ungültiger Key → `AiAuthError` ohne Modellwechsel; nichts erreichbar → `AiUnavailableError` (Aufrufer nutzt Offline-Fallback).
Sicherheit: Key nur im Header `x-goog-api-key`; Live API über `v1alpha/auth_tokens` (Ephemeral Token) und `BidiGenerateContentConstrained?access_token=…`; Fehlermeldungen werden auf Key-Muster bereinigt.
