# Hinweise für die Weiterentwicklung (Hangul Studio v2)

- **Jedes sichtbare Update bekommt einen Eintrag am Anfang von `src/lib/releases.ts`** (`RELEASES`, neue `id`):
  - `size: 'major'` – größere Neuerung mit 2–4 `features` (Icon, Farbe, Titel, Text). Löst das „Neu in Hangul Studio“-Fenster aus.
  - `size: 'minor'` – kleine Verbesserung mit einem Satz `summary` (`features: []`). Löst allein **kein** Fenster aus, erscheint aber unter „Außerdem“, sobald ein großes Update gezeigt wird.
  - Das Fenster erscheint höchstens einmal pro Besuch. Neue Icons in `ICONS` in `src/components/WhatsNew.tsx` eintragen.
- **Gesehen-Regel** (`src/lib/seen.ts`): Abfragen, Tages-Workout, Klausur, Beugung, Satz-Schablonen, KI-Geschichten und Szenario-Call nutzen nur Wörter, die schon einmal gelernt/abgefragt oder von Hand als gesehen markiert wurden. Einzige Ausnahme: „Neue Wörter lernen“. Neue Funktionen, die Nutzer-Wörter verwenden, halten sich daran (`seenOnly(activeOnly(words, folders))`).
- Vor dem Veröffentlichen: `npm run typecheck`, `npm test`, `npm run build` (Deploy über GitHub Actions mit `VITE_BASE=/`, eigene Domain hangul.adomas-mockaitis.de). Code auf API-Keys und persönliche E-Mail-Adressen prüfen. Commits laufen über die GitHub-noreply-Adresse.
- Nutzerdaten: lokal im Browser (`localStorage`, dieselben Schlüssel wie v1) und optional im Hangul-Studio-Konto (Firebase, `users/{uid}/chunks` für den v1-Kern, `chunksV3` + `meta/v3` für die v2-Blöcke). Regeln: `firestore.rules`.
- Living Docs in `docs/` pflegen (IMPLEMENTATION-PLAN, PROGRESS, ARCHITECTURE, FEATURES, CHANGELOG).
