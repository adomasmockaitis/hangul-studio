# CHANGELOG – Hangul Studio v2

Chronologisches Protokoll aller Änderungen nach Phase/Datum.

## 2026-12-04 – Phase 0 (Nachtlauf)
- Lokales Git-Repo (`main`) angelegt, kein Remote.
- Basis-Projekt aus v1-Stack übernommen: `package.json` (v2.0.0-alpha.0), `package-lock.json`, `tsconfig.json`, `vite.config.ts` (+ Vitest-Typen), `firestore.rules`, `public/datenschutz.html`.
- Neu: `index.html` mit Light/Dark-`theme-color`, PWA-`manifest.webmanifest` + `icon.svg`, Platzhalter-`App.tsx`, Basis-Tokens in `src/index.css`, Smoke-Test.
- Live-Test aller Gemini-Free-API-Modelle (Text, Vision, TTS, Transcribe, Live) – Ergebnisse in `PROGRESS.md`.
- v1-Code-Audit in `docs/V1-AUDIT.md`.

## 2026-12-04 – Phase 1 (Nachtlauf)
- `types.ts`: v3-Datenmodell (Curriculum, Hangul, Stories, Speaking, SentenceHistory) + neue Settings; Drive-/Modell-Altfelder entfernt.
- Aus v1 portiert: `storage.ts`, `clock.ts`, `fsrs.ts`, `srs.ts`, `level.ts`, `conjWeak.ts`, `folders.ts`, `selection.ts` (+ Tests).
- `merge.ts` auf SyncPayload v3 erweitert, `mergeV3.ts` (kommutative Merges inkl. deterministischer Gleichstände), `legacy/particleState.ts`.
- `remoteSync.ts`: API-Key wird nie über den Sync-Stand übertragen; gerätespezifische Einstellungen bleiben lokal.
- `accountLayout.ts` + `firebase.ts`: Kern in `chunks` (v1-kompatibel), v3-Blöcke in `chunksV3`, Opt-in-Key in `secrets/gemini`; `firestore.rules` erweitert. *(agy, Orchestrator Neon)*
- `backup.ts`: Export v3, Import v1-Backup/Sync-Datei/v3. *(agy, Orchestrator Neon)*
- `aiModels.ts` + `aiRouter.ts`: verifizierte Modellketten, Circuit Breaker, Header-Auth, Ephemeral Tokens, Live-Check.
- `audio/geminiAudio.ts`: WAV- und L16-PCM-Dekodierung.
- Audio-Engine portiert (`speech.ts`, `sounds.ts`, `audio/*`, Lab-Abhängigkeiten aufgelöst, kein `?key=` mehr). *(agy, Gemini 4 Neon)*
- Tests: 108 grün (14 Dateien).
