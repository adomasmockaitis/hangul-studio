# CHANGELOG – Hangul Studio v2

Chronologisches Protokoll aller Änderungen nach Phase/Datum.

## 2026-12-04 – Phase 0 (Nachtlauf)
- Lokales Git-Repo (`main`) angelegt, kein Remote.
- Basis-Projekt aus v1-Stack übernommen: `package.json` (v2.0.0-alpha.0), `package-lock.json`, `tsconfig.json`, `vite.config.ts` (+ Vitest-Typen), `firestore.rules`, `public/datenschutz.html`.
- Neu: `index.html` mit Light/Dark-`theme-color`, PWA-`manifest.webmanifest` + `icon.svg`, Platzhalter-`App.tsx`, Basis-Tokens in `src/index.css`, Smoke-Test.
- Live-Test aller Gemini-Free-API-Modelle (Text, Vision, TTS, Transcribe, Live) – Ergebnisse in `PROGRESS.md`.
- v1-Code-Audit in `docs/V1-AUDIT.md`.
