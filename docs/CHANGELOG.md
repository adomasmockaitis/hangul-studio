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

## 2026-12-04 – Phase 2: Design-System, Navigation, Ergonomie (Tageslauf, `86cae3b`)
- Design-Tokens nach Apple-HIG-Calm (`index.css`, Hell/Dunkel, Papier-Tint für den Reader), Basis-Komponenten in `components/ui.tsx`.
- 5-Tab-Shell (Heute · Lernen · Geschichten · Sprechen · Wörter) mit Routing (`lib/route.ts`), Querformat-Erkennung (`useLandscape.ts`), Tab-Sperre während Klausuren (`activeTest.ts`).
- `ExerciseShell.tsx`: No-Scroll-Übungsrahmen (100dvh, Kopf/Canvas/Action-Dock), 250-ms-Schreibsperre, „Nur Stift“-Modus.
- `HangulCanvas.tsx` v2 mit Handballen-Schutz (`palmGuard.ts`), `StrokeOrder.tsx`, `ink.ts`, `strokes.ts`, `syllableLayout.ts`.
- Virtuelle 2-Set-Tastatur (`HangulKeyboard.tsx`, `lib/dubeolsik.ts`) mit Umschaltung DE/EN, Eingabe-Hilfen (`inputTools.ts`).
- `account.tsx` und `store.tsx` aus v1 portiert; `SettingsView.tsx` neu aufgebaut.
- Vorgezogene Inhalte: A1-Starter-Pakete, Wörterbuch-Hygiene, Hangul-Curriculum, Aussprache-Regeln, 18 Geschichten, 14 Szenarien, Kurs-Module 0–9, 66 Fehler-Sätze.

## 2026-12-04 – Phasen 3, 4, 6: Wörterbuch, Vokabel-Lernen, Hangul-Werkstatt, Geschichten (`ec7018c`)
- Wörterbuch (`views/Words.tsx`): Ordner, Suche, Multi-Select, Datei-Scanner (Gemini + Offline-OCR), Starter-Import, PDF-Export.
- Hygiene (`dictHygiene.ts`) mit Dubletten-Check und Tippfehler-/Qualitätsprüfung; Hygiene-Panel mit 1-Klick-Fix.
- Vokabel-Lernen in 3 Stufen (`lib/vocab/session.ts`, `contextSentence.ts`, `confusables.ts`), Quiz, Diktat, Wiederholen (FSRS).
- Hangul-Werkstatt (`views/hangul/*`): Buchstaben, Silben-Baukasten, 받침, Minimalpaare, Sound-Changes, Strichfolge-Übung; Fortschritt in `lib/hangul/progress.ts`.
- Geschichten: Reader mit Wort-Popover (`WordPopover.tsx`), Lernbibliothek, KI-Generator (`lib/stories/aiGenerator.ts`) mit strikter JSON-Prüfung.

## 2026-12-04 – Phase 5.1: Morphologie- und Partikel-Engine (`7788640`)
- `lib/grammar/morphology.ts`: Beugung regulärer und unregelmäßiger Verben/Adjektive (ㅂ, ㄷ, ㅡ, ㄹ, 르, ㅅ, ㅎ), Präsens, Vergangenheit, Honorativ, Verneinung.
- `lib/grammar/particles.ts`: Partikel nach Auslaut (이/가, 을/를, 은/는, 과/와, 이에요/예요, Kontraktionen).
- Tests: `morphology.test.ts`, `particles.test.ts`.

## 2026-12-04 – Phase 5 (Teil) und Phase 8 (Teil): Grammatik-Labor, Kurs-Pfad, Heute, Onboarding, Labor (`202908e`)
- Grammatik-Labor (`views/grammar/*`): Kontrast-Drills, „Finde den Fehler!“, 3-Schritte-Diagnose (`lib/grammar/diagnosis.ts`), Eingabe-Modi, Übungsblatt-PDF (`worksheetPdf.ts`).
- Satz-Schablonen-Engine (`templateEngine.ts`, `templates.ts`) mit 48-h-Cooldown über den Satz-Verlauf.
- Kurs-Pfad (`views/course/*`, `lib/curriculum.ts`), Schnelltest „Ich kann das schon“.
- Heute-Dashboard (`views/Today.tsx`, `lib/dailyWorkout.ts`).
- 7-Schritte-Onboarding (`components/Onboarding.tsx`, `components/onboarding/*`, `lib/onboarding.ts`).
- Labor (`views/Lab.tsx`): Modell-Check, Router-Status, TTS, Schrift, Tastatur.
- `ExerciseShell` als Vollbild-Ebene über der Shell.

## 2026-12-04 – Phase 5 (Nachschärfung): Satz-Schablonen (`fb2dc47`)
- Schablonen semantisch nachgeschärft: Ort × Tätigkeit, Komparativ, Empfänger, Artikel.
- Tests in `templateEngine.test.ts` erweitert.

## 2026-12-04 – Phase 7: Sprechen-Studio (`7db2563`)
- Aussprache-Coach (`views/speaking/PronunciationCoach.tsx`, `lib/speaking/coach.ts`).
- Szenario-Calls (`views/speaking/CallScreen.tsx`, `ScenarioLibrary.tsx`) mit Gemini Live API (`liveClient.ts`) und Push-to-Talk-Fallback (`pttClient.ts`).
- Mikrofon-Aufnahme und Pegelanzeige (`mic.ts`, `Waveform.tsx`, `MicButton.tsx`), Abspielen (`player.ts`).
- Klick-Übersetzung in Untertiteln (`wordLookup.ts`) und Nachbesprechung (`CallDebrief.tsx`).
- Mikrofon und Live-Call sind nur mit echtem API-Key im Browser testbar; noch nicht abgenommen.

## 2026-12-04 – Phase 8: Klausur-Simulation (`010d45f`)
- Profile: Zwischenklausur (Woche 1–7), Abschlussklausur (Woche 1–14), Custom (Themen, 30/60/90 Min.) (`lib/exam/profiles.ts`).
- Aufgabenpool, Generierung und Bewertung (`lib/exam/pool.ts`, `generate.ts`, `grade.ts`), Note 1,0–5,0, Verlauf (`storage.ts`).
- Oberfläche: `views/exam/ExamCenter.tsx`, `ExamWidget.tsx`; Tab-Sperre während der Prüfung.

## 2026-12-04 – Phase 9.3: Code-Splitting (`cae0b12`)
- Lazy Loading der Tab-Seiten in `App.tsx` und der Bereiche in `views/Learn.tsx` (React.lazy).
- Haupt-Bundle von 1,46 MB auf 336 KB reduziert.
- Qualitäts-Gate Stand: `npm run typecheck` 0 Fehler, `npm test` 828/828 grün (48 Dateien), `npm run build` ok.
- Barrierefreiheits-Review noch offen.

## 2026-12-04 – Sync-Fix und Sprechen/Geschichten (`d0e5920`, `9700abc`)
- Sync-Endlosschleife behoben (instabiler Partikel-Fingerprint; zwei offene Fenster schaukelten sich im Sekundentakt hoch).
- „Nächste Geschichte“ aus aktiven Ordnern mit automatischer Stufe; Aussprache-Coach erzwingt Hangul; Szenario-Call langsam als Standard und nur mit aktivem Wortschatz.

## 2026-12-10 – Gesehen-Regel und Go-Live (`71e38aa`, `281eccf`, `ac8b518`)
- Gesehen-Regel (`src/lib/seen.ts`): Abfragen, Workout, Klausur, Beugung, Satz-Schablonen, KI-Geschichten und Call nur mit gelernten Wörtern; Ordner-Button „Alle als gesehen markieren“; Reader blau/orange.
- KI-Geschichten: mindestens 3 neue Wörter (eine Nachbesserung).
- „Neu in Hangul Studio“-Fenster (`releases.ts`, `WhatsNew.tsx`) mit 2.0-Eintrag und Hinweis für frühere Drive-Nutzer; `CLAUDE.md` für v2.
- Deploy-Workflow; v1 ins private `hangul-studio-v1-archive` gesichert; v2 per Merge-Commit ins öffentliche `hangul-studio` – live unter hangul.adomas-mockaitis.de.
- Gate: typecheck 0 Fehler, 857/857 Tests, Build ok (auch in der CI).
