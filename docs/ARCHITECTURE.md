# ARCHITECTURE – Hangul Studio v2

## Stack
React 19 · TypeScript 7 (strict) · Vite 8 · Tailwind CSS 4 · Vitest 5 · `ts-fsrs` · `firebase` · `tesseract.js` · `pdfjs-dist` · `lucide-react`.

## Dateistruktur (Stand Phase 0)
```
index.html                 Einstieg, PWA-Manifest, theme-color hell/dunkel
public/manifest.webmanifest, icon.svg, datenschutz.html
firestore.rules            Sicherheitsregeln (aus v1, Prüfung in Phase 1.4)
src/main.tsx               React-Root
src/App.tsx                Platzhalter-Shell
src/index.css              Design-Tokens (Basis)
docs/                      Living Docs + SPEC-v3 + V1-AUDIT
```

## Datenmodell
Folgt in Phase 1 (v2-`SyncPayload` additiv → v3).

## KI-Routing
Verifizierte Reserveketten siehe `docs/PROGRESS.md` → „Abgeleitete Reserveketten“. Umsetzung in Phase 1.5 (`src/lib/aiModels.ts`, `src/lib/aiRouter.ts`).

## Sync
Folgt in Phase 1 (Firebase, ohne Google Drive).
