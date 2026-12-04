# ARCHITECTURE – Hangul Studio v2

## Stack
React 19 · TypeScript 7 (strict) · Vite 8 · Tailwind CSS 4 · Vitest 5 · `ts-fsrs` · `firebase` (lazy geladen) · `tesseract.js` · `pdfjs-dist` · `lucide-react`.

## Dateistruktur (Stand Phase 1)
```
index.html, public/            Einstieg, PWA-Manifest, Icon, Datenschutz
firestore.rules                Sicherheitsregeln (v1 + chunksV3, meta/v3, secrets/gemini)
src/main.tsx, App.tsx          React-Root, Platzhalter-Shell (5-Tab-Shell folgt in Phase 2)
src/types.ts                   Datenmodell v2 + v3-Erweiterungen
src/lib/
  storage.ts                   IndexedDB-KV (DB „hangul-studio“, v1-Schlüssel unverändert)
  clock.ts                     hybride logische Uhr für den Abgleich
  fsrs.ts, srs.ts, level.ts    FSRS-Planung, Stufe, Protokolle
  conjWeak.ts, folders.ts, selection.ts   Beugungs-Schwächen, Ordner, Wortauswahl
  merge.ts                     SyncPayload v2|v3, Merge aller Felder, LOCAL_ONLY_SETTINGS
  mergeV3.ts                   Merge/Sanitize der v3-Blöcke, harter Satz-Cooldown
  legacy/particleState.ts      v1-Partikel-Trainer-Stand (nur Kompatibilität)
  remoteSync.ts                Abgleich lokal ↔ Konto (laden → mergen → hochladen)
  accountLayout.ts             Aufteilung Kern (v1-kompatibel) / v3-Erweiterung für Firestore
  firebase.ts                  Auth, Konto-Speicher, Opt-in-API-Key, Audio-Remote, Konto löschen
  backup.ts                    JSON-Export (v3) / Import (v1-Backup, Sync-Datei, v3)
  aiModels.ts                  verifizierte Modellketten je Profil, ausgeschlossene Modelle
  aiRouter.ts                  selbstheilender Router (Circuit Breaker, Header-Auth, Live-Check, Ephemeral Tokens)
  audio/geminiAudio.ts         WAV-/L16-PCM-Dekodierung der Gemini-Audioantworten
  audio/ttsText.ts             reine TTS-Texthelfer (Langsam-Modus, Wiederholungs-/Abschneide-Erkennung)
  audio/liveTts.ts             Live-API-Sitzung (nur Ephemeral Token in der URL)
  audio/clips.ts, codec.ts, audioSync.ts, voice.ts   Clip-Cache, Opus-Kompression, Konto-Abgleich, Stimmen-Warteschlange
  speech.ts, sounds.ts         Vorlesen (Gemini/Systemstimme), Klangeffekte
docs/                          Living Docs, SPEC-v3, V1-AUDIT
```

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
