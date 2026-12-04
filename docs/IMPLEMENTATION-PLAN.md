# Hangul Studio v2 – Implementierungsplan (`IMPLEMENTATION-PLAN`)

Dieser Plan zerlegt `docs/SPEC-v3.md` in **10 klar abgegrenzte Phasen (Phase 0 bis Phase 9)**.  
**Arbeitsregel:** Arbeite strikt Phase für Phase ab. Hake abgeschlossene Punkte direkt hier ab (`[ ]` → `[/]` → `[x]`) und aktualisiere am Ende jeder Phase `docs/PROGRESS.md`, `docs/ARCHITECTURE.md`, `docs/FEATURES.md` und `docs/CHANGELOG.md`.

---

## Sub-Agent-Strategie (Effizienz & Token-Sparen)

Nutze Sub-Agents aktiv und pragmatisch im Einklang mit den globalen Nutzerregeln:
- **`agy`-Subagent (Google-AI-Pro-Kontingent):** Ideal für umfangreiche, gut abgegrenzte Implementierungen, Daten-Generierung (Geschichten, Starter-Pakete, Satz-Templates), Unit-Tests, größere Refactors und Doku-Updates. Vor größeren `agy`-Aufträgen `/usage` prüfen.
  - *Leichte Aufgaben / Daten / Tests / Docs:* `agy` (`gemini-4-hydrogen-low` / `-medium`)
  - *Mittlere bis große Multi-File-Features:* `agy` (`gemini-4-neon-medium` / `gemini-pro-orchestrator-neon`)
  - *Sehr komplexe Kernlogik (Sync-Merge, Live-WebSocket):* `agy` (`gemini-pro-orchestrator` oder `claude-sonnet-5-5-medium`/`-high`)
- **Native Claude-Subagents (`Haiku` / `Sonnet`):** Ausdrücklich erlaubt und sinnvoll für Aufgaben, die eng mit lokalen Session-Tools zusammenspielen, schnelle gezielte Datei-Extraktionen aus v1, parallele Klein-Aufgaben oder wenn das direkte lokale Arbeiten effizienter ist als die externe `agy`-CLI.
- **Parallelisierung:** Wo Teilaufgaben getrennte Verzeichnisse bearbeiten (z. B. `src/lib/hangul/` und `src/lib/stories/`), Sub-Agents ausdrücklich parallel laufen lassen.
- **Verifikationspflicht:** Jede Sub-Agent-Ausgabe vor dem Abhaken selbst über echte Tool-Outputs (`git diff --stat`, `npm run typecheck`, `npm test`, `npm run build`) prüfen.

---

## Phase 0: Clean-Room-Setup, v1-Audit & Live-Modell-Test
**Ziel:** Sauberes neues Projektgerüst, unangetastetes v1-Backup, verifizierte KI-Modell-Liste, Living Docs initialisiert.

- [/] **0.1 Clean-Room-Ordner & Git-Setup:** *(04.12.: lokales Git-Repo `main` angelegt, v1 per `git status` unverändert bestätigt; GitHub-Remote bewusst offen – wird gemeinsam eingerichtet)* Neuen Ordner `hangul-studio-v2/` neben dem bestehenden v1-Ordner anlegen, Git initialisieren, neues GitHub-Repo (`hangul-studio-v2`) anlegen/verknüpfen (falls Authentifizierung/Bestätigung nötig, Nutzer kurz fragen). Bestätigen, dass der v1-Ordner unverändert bleibt.
- [x] **0.2 v1-Code-Audit (Sub-Agent: `Haiku` oder `agy` `gemini-4-neon-high` Plan-Modus):** Bestandsaufnahme der zu übernehmenden Engine-Module aus v1 (`HangulCanvas`, `strokes.ts`, `syllableLayout.ts`, `fsrs.ts`, `storage.ts`, `firebase.ts`, `merge.ts`, `audio/*`, `UploadScanner`, `activeTest.ts`, `firestore.rules`) und vollständige Liste aller Google-Drive-Altlasten, die gestrichen werden.
- [x] **0.3 Live-Test der Gemini-Free-API-Modelle:** Über `models.list` (mit Header `x-goog-api-key`) und kleine deterministische Probe-Aufrufe (Text, Vision, Audio/Live, Transcribe, TTS) live prüfen, welche Modelle aktuell erreichbar sind, welche `404`/`503`/`429` werfen und wie die echten API-Slugs lauten. Ergebnis verbindlich in `docs/PROGRESS.md` dokumentieren.
- [x] **0.4 Basis-Projekt & Living Docs:** `package.json`, `vite.config.ts`, `tsconfig.json`, Tailwind 4, `vitest`, `manifest.webmanifest` und alle Living Docs (`PROGRESS.md`, `ARCHITECTURE.md`, `FEATURES.md`, `CHANGELOG.md`) im neuen Repo anlegen.
- [x] **Phase-0-Gate:** `npm run typecheck`, `npm test`, `npm run build` grün + erster Commit.

---

## Phase 1: Fundament, Datenmodell v3, Firebase-Sync & KI-Router
**Ziel:** Alle Kern-Daten, rückwärtskompatibler Sync (ohne Google Drive), Opt-in API-Key-Sync und selbstheilendes KI-Routing stehen und sind getestet.

- [x] **1.1 Datenmodell `types.ts` (v2 → v3):** Bestehende v2-Typen (`WordItem`, `Folder`, `Settings`, `ReviewLogEntry`, `ConjLogEntry`, `ParticleState`, `ExamPaper`) sauber übernehmen und additiv erweitern (`CurriculumState`, `HangulProgress`, `StoryProgress`, `SpeakingState`, `SentenceHistory`, `keyboardLayout`, `penOnlyMode`, `syncApiKeyInAccount`). *(Sub-Agent: `agy` `gemini-4-hydrogen-medium` oder `Sonnet`)*
- [x] **1.2 Storage & Backup:** *(storage.ts aus v1; neues `backup.ts` liest v1-, Sync- und v3-Sicherungen)* `storage.ts` (IndexedDB) übernehmen, Backup-Export/-Import kompatibel zu v1- und v2-JSON-Backups machen.
- [x] **1.3 Firebase-Sync ohne Google Drive:** *(04.12.: `account.tsx` und `store.tsx` in Phase 2 portiert)* `firebase.ts`, `account.tsx`, `merge.ts`, `remoteSync.ts`, `clock.ts` sauber aus v1 portieren, **alle** Google-Drive-Reste entfernen, Merge-Logik um neue v3-Felder erweitern.
- [x] **1.4 Opt-in API-Key-Sync & Firestore Rules:** *(Regeln in `firestore.rules` vorbereitet – Veröffentlichen in der Firebase-Konsole macht der Nutzer)* Speichern/Laden/1-Klick-Löschen des Gemini-API-Keys im geschützten Nutzer-Dokument implementieren; `firestore.rules` strikt prüfen (`request.auth.uid == userId`). *(Sub-Agent: `agy` `gemini-pro-orchestrator-neon` oder `Sonnet`)*
- [x] **1.5 Selbstheilender KI-Router (`aiModels.ts` & `aiRouter.ts`):** Fähigkeits-Profile (`fastVision`, `heavyReasoning`, `lightText`, `liveAudio`, `transcribe`, `tts`) mit den in Phase 0.3 verifizierten Slugs, automatischem Circuit Breaker (`429`/`503`/`404`/Timeout-Cooldown), Header-Auth (`x-goog-api-key`) und 1-Klick-Live-Check-Funktion.
- [x] **1.6 Audio-Engine übernehmen:** `speech.ts`, `lib/audio/*`, `sounds.ts` an `aiRouter.ts` anbinden (inkl. Live-API-Audio + TTS-Reservekette + Systemstimme).
- [x] **1.7 Unit-Tests Phase 1:** Tests für v2→v3-Merge, v1-Backup-Import, Circuit Breaker & Fallback-Ketten. *(Sub-Agent: `agy` `gemini-4-hydrogen-medium`)*
- [x] **Phase-1-Gate:** `typecheck`, `test`, `build` grün + Living Docs aktualisiert + Commit.

---

## Phase 2: Design-System (Apple HIG Calm), Navigation, Ergonomie & 2-Set-Tastatur
**Ziel:** Einheitliche, augenschonende Oberfläche, 5-Tab-Navigation, No-Scroll-Übungsrahmen mit Handballen-Schutz und virtuelle `DE`/`EN`-Hangul-Tastatur.

- [x] **2.1 Design-Tokens (`src/index.css`) & Basis-Komponenten (`ui.tsx`):** *(04.12.: umgesetzt)* Apple HIG Calm Tokens (warmes Off-White hell, weiches Anthrazit dunkel, optionaler Papier-Tint für Reader, matte Karten, sparsames Glas nur für Nav/Overlays, Barrierefreiheits-Media-Queries). *(Sub-Agent: `agy` `gemini-4-neon-medium`)*
- [x] **2.2 5-Tab-Shell & Routing (`App.tsx`, `route.ts`):** *(04.12.: umgesetzt)* Tabs *Heute · Lernen · Geschichten · Sprechen · Wörter*; Einstellungen als Header-/Sidebar-Icon; KI-Statuspille; Klausur-Tab-Sperre (`activeTest.ts`); Querformat-Unterstützung.
- [x] **2.3 No-Scroll-Übungsrahmen (`ExerciseShell.tsx`) & `HangulCanvas` v2:** *(04.12.: umgesetzt)* 
  - Striktes `100dvh`-3-Zonen-Layout (Kopf fixiert, Canvas `flex-1 min-h-0`, festes Action-Dock mit `Prüfen` → `Weiter` an derselben Stelle).
  - Schreibhand-bewusste Dock-Positionierung.
  - 250 ms Aktiv-Schreib-Sperre gegen Handballen-Fehlklicks.
  - „Nur Stift“-Toggle (`pointerType === 'pen'`) direkt am Canvas. *(Sub-Agent: `agy` `gemini-pro-orchestrator-neon` oder `Sonnet`)*
- [x] **2.4 Virtuelle 2-Set-(Dubeolsik)-Tastatur (`HangulKeyboard.tsx` & `lib/dubeolsik.ts`):** *(04.12.: umgesetzt)* 
  - Physische Tastencode-Auswertung (`event.code`), vollständiger Hangul-Silben-Assembler (inkl. `Shift`-Doppelkonsonanten, zusammengesetzte Vokale/받침, Jamo-Backspace).
  - Auto-Erkennung + 1-Klick-Umschalter `DE (QWERTZ)` / `EN (QWERTY)` mit passender visueller Tasten-Leiste (auch antippbar).
  - Unit-Tests für den Hangul-Silben-Assembler. *(Sub-Agent: `agy` `gemini-4-neon-medium`)*
- [x] **Phase-2-Gate:** *(04.12.: typecheck, test, build grün)* `typecheck`, `test`, `build` grün + Living Docs aktualisiert + Commit.

---

## Phase 3: Wörterbuch, A1-Starter-Pakete & Vokabel-Lernen (3-Stufen-Abruf)
**Ziel:** Bereinigtes Wörterbuch mit Starter-Paketen & Tippfehler-Check; effektives Vokabel-, Quiz- und Diktat-Training auf Basis von FSRS.

- [x] **3.1 Bereinigte A1-Starter-Pakete (`src/data/a1StarterPacks.ts`):** *(04.12.: umgesetzt)* Vollständige, sauber getaggte und mit Wortart/Aussprache versehene Daten für *A1 Teil 1 (Woche 1–7)* und *A1 Teil 2 (Woche 8–14)* aus `SPEC-v3.md` (inkl. `도서관` korrigiert). *(Sub-Agent: `agy` `gemini-4-hydrogen-medium`)*
- [x] **3.2 Wörterbuch-View (`views/Dictionary.tsx`):** *(04.12.: umgesetzt, inkl. Scanner und Starter-Import)* Ordner (3 Ebenen, „Aktiv lernen“), Suche, Multi-Select, `UploadScanner` (Gemini + Offline OCR), PDF-Export, 1-Klick-Starter-Paket-Import.
- [x] **3.3 Wörterbuch-Hygiene (`lib/dictHygiene.ts`):** *(04.12.: umgesetzt)* Dubletten-Check + neuer Tippfehler-/Qualitäts-Check (erkennt bekannte Tippfehler wie `도사관`, Partikel-Reste wie `와 함께`, fehlende `-다`-Grundform; 1-Klick-Fix).
- [x] **3.4 3-Stufen-Vokabellernen (`Progressive Retrieval`) & Quiz/Diktat:** *(04.12.: umgesetzt)* 
  - Neue Wörter im Lernmodus durchlaufen: *1. Sehen/Hören/Vorlage → 2. Verdeckter Abruf → 3. Kontext-Lückensatz*.
  - Quiz & Diktat im neuen No-Scroll-`ExerciseShell`, inkl. Kontext-Cloze-Option, Verwechslungs-Paaren und FSRS-Regel (Antippen max. `Gut`). *(Sub-Agent: `agy` `gemini-pro-orchestrator-neon`)*
- [x] **Phase-3-Gate:** *(04.12.: typecheck, test, build grün)* `typecheck`, `test`, `build` grün + Living Docs aktualisiert + Commit.

---

## Phase 4: Hangul- & Aussprache-Werkstatt
*(Kann bei Bedarf parallel zu Phase 5/6 auf getrennten Dateien vorbereitet werden)*
**Ziel:** Vollständiges, interaktives Schrift- und Aussprache-Modul von Grundbuchstaben bis Sound Changes.

- [x] **4.1 Hangul-Curriculum-Daten (`src/lib/hangul/curriculum.ts`):** *(04.12.: umgesetzt)* Sejong-Artikulationsgruppen (14+5 Konsonanten, 10+11 Vokale), Silbenblock-Beispiele, 11 zusammengesetzte 받침, Minimalpaar-Sets und Sound-Change-Datensätze (Liaison, Aspiration, Palatalisierung, Doppel-받침). *(Sub-Agent: `agy` `gemini-4-hydrogen-medium`)*
- [x] **4.2 Interaktiver Silben-Baukasten & Schreib-Training:** *(04.12.: umgesetzt)* Visuelles Zusammensetzen von `KV` / `KVK` / `KVKK` + Strichfolge-Übung auf `HangulCanvas`.
- [x] **4.3 Hör-Kontrast-Drills & Ausspracheregeln-Trainer:** *(04.12.: umgesetzt)* Minimalpaar-Hörtests (`가다/까다/카`, `어/오/우/으`) und Sound-Change-Übungen (`독일 → 도길`, `좋다 → 조타`, `같이 → 가치`, `읽어요 → 일거요`) mit Audio & Handschrift/Tastatur. *(Sub-Agent: `agy` `gemini-4-neon-medium`)*
- [x] **4.4 Unit-Tests Phase 4:** *(04.12.: umgesetzt)* Vollständigkeit der Hangul-Daten, Sound-Change-Prüfung, Fortschritts-Speicherung.
- [x] **Phase-4-Gate:** *(04.12.: typecheck, test, build grün)* `typecheck`, `test`, `build` grün + Living Docs aktualisiert + Commit.

---

## Phase 5: Kontrastives Grammatik- & Arbeitsblatt-Labor + Anti-Wiederholungs-Engine
**Ziel:** Vollständiger 14-Wochen-A1-Grammatik-Umfang, kontrastive Aufgabentypen und endlose, nicht-repetitive Sätze offline + online.

- [x] **5.1 Koreanische Morphologie-Engine (`src/lib/grammar/morphology.ts`):** *(04.12.: umgesetzt, inkl. Unregelmäßige)* Deterministische Bildung für alle regulären & unregelmäßigen Verben/Adjektive (`ㅂ`, `ㄷ`, `ㅡ`, `ㄹ`) in Präsens informell, Präsens formell, Honorativ `-(으)세요/-(으)시-` (inkl. `드시다/주무시다/계시다`), Vergangenheit (informell/formell/Honorativ), Verneinung (`안/못`, `-지 않다/못하다`) sowie 받침-abhängige Partikel-Anbindung (`이/가`, `을/를`, `은/는`, `과/와`, `이에요/예요`, Kontraktionen `내가/제가/내/제/네`). **Umfangreiche Unit-Tests Pflicht!** *(Sub-Agent: `agy` `gemini-pro-orchestrator-neon` oder `Sonnet`)*
- [x] **5.2 Offline-Satz-Template-Engine & Harter Cooldown (`src/lib/grammar/templateEngine.ts`):** *(04.12.: umgesetzt, 136 Schablonen)* 
  - Semantische Wort-Kategorisierung für Nutzer-Vokabeln + A1-Kernwörter.
  - Mindestens 80+ semantisch saubere Satz- und Dialog-Schablonen über alle 9 Grammatik-Themenbereiche (inkl. `Ø`-Zeitwörter, Satzpaare für `도`/`만`/`은/는`, Komparativ/Superlativ, Fragewörter).
  - Harter 48h-Cooldown über `sentenceHistory`. *(Sub-Agent: `agy` `gemini-4-neon-medium`)*
- [x] **5.3 Neue Aufgabentypen & 3-Schritte-Scaffolding (`views/GrammarLab.tsx`):** *(04.12.: umgesetzt)* 
  - Kontrast-Drills (Sets A–G, Interleaving als Standard).
  - **„Finde den Fehler!“ (Error Spotting)** mit Wort-Antippen & Korrektur.
  - **3-Schritte-Diagnose** bei Fehlern (Verb-Check → Kontrast-Check → 받침-Check).
  - Satzpaare, Mini-Dialoge, DE→KO-Übersetzung und **Übungsblatt-PDF-Export** aus schwachen Themen.
- [x] **5.4 Beugungs-Trainer-Upgrade:** *(04.12.: umgesetzt)* Anbindung an `morphology.ts`, Erweiterung um Honorativ, Verneinung und unregelmäßige Fokus-Drills.
- [x] **Phase-5-Gate:** *(04.12.: typecheck, test, build grün)* `typecheck`, `test` (insb. Morphologie & Template-Validierung!), `build` grün + Living Docs aktualisiert + Commit.

---

## Phase 6: Geschichten-Hub & Interaktiver Reader (Hanji-Mechanik)
**Ziel:** Vollständiges, immersives Lese-Erlebnis mit anklickbarer Grammatik-Zerlegung, Audio, Quiz, KI-Generator und Lernbibliothek.

- [x] **6.1 Datenmodell & Kuratiertes Offline-Set (`src/data/stories/`):** *(04.12.: umgesetzt, 18 Geschichten)* 18 sorgfältig tokenisierte, 100 % annotierte A1-Geschichten (Stufe 1: 8, Stufe 2: 6, Stufe 3: 4) mit deutscher Übersetzung, Hangul-Aussprache, grammatischer Eojeol-Zerlegung, neuen Vokabeln, Grammatikregeln und je 3 Verständnisfragen. *(Sub-Agent: `agy` `gemini-4-hydrogen-medium` / `-high`, in Batches)*
- [x] **6.2 Interaktiver Reader (`views/StoryReader.tsx`):** *(04.12.: umgesetzt)* 
  - 100 % klickbare Eojeols mit Popover (Grundform, Deutsch, Aussprache, Grammatik-Zerlegung, Audio, „Ins Wörterbuch“).
  - Intelligentes Highlighting nur für noch nicht gelernte Wörter des Nutzers.
  - Optionaler Papier-Tint-Lesemodus (Hanji-Calm).
  - Satz-für-Satz- & Volltext-Audio (1,0× & 0,75× Shadowing) mit Satz-Markierung.
  - Gesperrte Vollübersetzung bis 3-Fragen-Quiz bestanden (≥ 2/3). *(Sub-Agent: `agy` `gemini-pro-orchestrator-neon`)*
- [x] **6.3 KI-Geschichten-Generator (`lib/stories/aiGenerator.ts`):** *(04.12.: umgesetzt)* Generiert aus gewählten Wörterbuch-Ordnern + Stufe eine neue *i+1*-Geschichte im identischen Token-Schema mit strikter JSON-Validierung.
- [x] **6.4 Lernbibliothek (`views/StoryLibrary.tsx`):** *(04.12.: umgesetzt)* Filter-Tabs (*Wörter · Verben · Partikeln · Satzmuster · Grammatikregeln*), Echtzeit-Suche, detaillierte Grammatikregel-Karten, 1-Klick-FSRS-Übernahme.
- [x] **Phase-6-Gate:** *(04.12.: typecheck, test, build grün)* `typecheck`, `test` (Schema-Validierung aller 18 Geschichten!), `build` grün + Living Docs aktualisiert + Commit.

---

## Phase 7: Sprechen-Studio (Aussprache-Coach & Szenario-Calls)
**Ziel:** Zuverlässiges, ermutigendes Sprechtraining im modernen Call-Design mit Live-API und Push-to-Talk-Fallback.

- [x] **7.1 Audio-Capture & Dual-Transport (`src/lib/speaking/liveClient.ts` & `pttClient.ts`):** *(04.12.: Mikrofon und Live-Call nur mit echtem Key im Browser testbar)* 
  - Mikrofon-Aufnahme (Web Audio / MediaRecorder), Pegel-Visualisierung für Sprachwelle.
  - Primär: Gemini Live API WebSocket (mit den in Phase 0.3 verifizierten Live-Modellen + `output_audio_transcription`).
  - Fallback: Robuster Push-to-Talk-Client über `aiRouter.ts` (Audio-Input → Antwort + Transkript + Audio). *(Sub-Agent: `agy` `gemini-pro-orchestrator` oder `Sonnet`)*
- [x] **7.2 Aussprache-Coach (`views/PronunciationCoach.tsx`):** *(04.12.: umgesetzt)* Modi für Minimalpaare, Ausspracheregeln und Sätze; Referenz-Audio, Aufnahme, Hangul-Diff und kurzes deutsches Aussprache-Feedback.
- [x] **7.3 Szenario-Bibliothek & Call-Studio (`src/data/scenarios.ts`, `views/ScenarioCall.tsx`):** *(04.12.: umgesetzt)* 
  - 14 kuratierte Szenarien nach Kategorien (Alltag/Essen, Uni/Soziales, Unterwegs/Spezial) + Freies Custom-Szenario.
  - Call-UI (animierte Sprachwelle, Rolle, Timer, Mute/PTT, langsames A1-Tempo).
  - Ausblendbare Live-Untertitel mit **Klick-Übersetzung** (teilt Popover-Komponente mit StoryReader!).
  - „Hänge fest / Tipp“-Button + kompakte **Call-Nachbesprechung** (2–3 Korrekturen + neue Wörter speicherbar). *(Sub-Agent: `agy` `gemini-pro-orchestrator-neon`)*
- [x] **Phase-7-Gate:** *(Mikrofon/Live-Call nur mit echtem Key im Browser testbar)* `typecheck`, `test`, `build` grün + Living Docs aktualisiert + Commit.

---

## Phase 8: Kurs-Pfad, Checkpoints, Klausur-Simulation, Dashboard & Onboarding
**Ziel:** Alle Säulen zu einer geführten, runden Gesamterfahrung verbinden.

- [x] **8.1 Kurs-Pfad & Checkpoints (`src/lib/curriculum.ts`, `views/CoursePath.tsx`):** *(04.12.: umgesetzt)* 
  - Module 0–9 entlang Woche 1–14 mit direkter Verknüpfung zu Hangul, Kontrast-Grammatik, Geschichten und Sprechen.
  - „Ich kann das schon“-Schnelltest (5–6 Fragen, ≥ 80 % → Gold), direkter freier Zugang ohne Mauer, Mastery-Ringe (Bronze/Silber/Gold) und Boss-Duelle. *(Sub-Agent: `agy` `gemini-pro-orchestrator-neon`)*
- [x] **8.2 Wachsende Klausur-Simulation (`views/Exam.tsx`, `lib/exam/`):** *(04.12.: umgesetzt)* 
  - Profile: *Zwischenklausur (Woche 1–7)*, *Abschlussklausur (Woche 1–14)*, *Custom-Auswahl* (Themen + 30/60/90 Min.).
  - Hybride Generierung & Bewertung (deterministisch + KI + Offline-Reserve), Tab-Sperre, Note 1,0–5,0, Verlauf.
- [x] **8.3 Dashboard „Heute“ (`views/Dashboard.tsx`):** *(04.12.: umgesetzt)* 
  - Tages-Ring & **1-Klick-Tages-Workout** (10–15 Min. Mix aus FSRS-Vokabeln + schwacher Grammatik + Kurz-Impuls), Lernstand, Klausur-Widget, Fehlerliste, 7-Tage-Aktivität.
- [x] **8.4 7-Schritte-Apple-Onboarding (`components/Onboarding.tsx`):** *(04.12.: umgesetzt)* Komplett neu nach `SPEC-v3.md` Abschnitt 4 (inkl. Konto-Login, Cloud-Daten-Erkennung, Mini-Einstufung, Starter-Pakete, Key + Opt-in-Sync + Live-Test, DE/EN-Tastatur-Test, 30s-Praxis). *(Sub-Agent: `agy` `gemini-4-neon-medium`)*
- [x] **8.5 Einstellungen & Labor (`views/SettingsView.tsx`, `views/Lab.tsx`):** *(04.12.: umgesetzt)* Aufgeräumte Unterseiten (ohne Google Drive), Opt-in API-Key-Sync, 1-Klick-KI-Modell-Verfügbarkeitstest, Schreib-/Stift-/Tastatur-Optionen.
- [x] **Phase-8-Gate:** *(04.12.: typecheck, test, build grün)* `typecheck`, `test`, `build` grün + Living Docs aktualisiert + Commit.

---

## Phase 9: Härtung, Rückwärtskompatibilität & Go-Live-Vorbereitung
**Ziel:** Produktionsreife, sichere Datenübernahme und vollständige Dokumentation.

- [/] **9.1 Rückwärtskompatibilitäts- & Sync-Audit:** *(automatisierte Merge-/Backup-Tests vorhanden; Test mit echtem v1-Backup des Nutzers fehlt)* Import eines echten v1-JSON-Backups sowie Merge eines v2-Firestore-Payloads gegen v3 per automatisiertem Test verifizieren (keine Datenverluste, keine doppelten Wörter, `도사관` sauber als Hygiene-Vorschlag erkannt).
- [/] **9.2 Ergonomie- & Responsive-Check:** *(Desktop und Mobil-Hochformat im Browser geprüft; Tablet, Querformat und Stift fehlen)* Prüfung aller Übungs-Screens in Mobile Hochformat, Mobile Querformat, Tablet/iPad und Desktop (Zero-Scroll im `100dvh`-Viewport, Handballen-Sperre, „Nur Stift“-Modus, `DE`/`EN`-Tastatur, Dark/Light/Reader-Tint).
- [/] **9.3 Gesamt-Audit & Aufräumen:** *(Code-Splitting erledigt, Haupt-Bundle 1,46 MB → 336 KB; Barrierefreiheits-Review offen)* Tote Imports/Dateien entfernen, Bundle-Größe prüfen (Code-Splitting für große Views wie Scanner/Tesseract/PDF/Geschichten), Barrierefreiheit & Keyboard-Navigation checken. *(Sub-Agent: `agy` `gemini-4-neon-high` Plan-Modus für Code-Review)*
- [/] **9.4 Finale Living Docs & Migrations-Checkliste:** *(Docs aktualisiert; `MIGRATION-GO-LIVE.md` als Entwurf)* `docs/ARCHITECTURE.md`, `docs/FEATURES.md`, `docs/CHANGELOG.md` und `docs/PROGRESS.md` finalisieren + kurze Checkliste `docs/MIGRATION-GO-LIVE.md` schreiben (wie v1 archiviert und v2 ins bestehende Custom-Domain-Repo übernommen wird).
- [ ] **Phase-9-Gate:** `npm run typecheck`, `npm test`, `npm run build` komplett grün + finaler Release-Commit.