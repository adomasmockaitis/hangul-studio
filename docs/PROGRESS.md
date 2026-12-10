# PROGRESS – Hangul Studio v2

Kompaktes Übergabe-Log. Neueste Einträge oben im Abschnitt „Aktueller Stand“.

## Aktueller Stand

- **Phase:** 0–8 umgesetzt, Phase 9 teilweise.
- **Blocker:** keine.

## Stand 10.12.2026 – live

- **Live** unter hangul.adomas-mockaitis.de (Repo `hangul-studio`, öffentlich). v1 gesichert im privaten `hangul-studio-v1-archive` (Tag `v1-final`). `hangul-studio-v2` auf GitHub archiviert; lokales Repo zeigt auf `hangul-studio`.
- **Neu seit 04.12.:** Sync-Schleife behoben, Gesehen-Regel, i+1 mit mind. 3 neuen Wörtern, „Nächste Geschichte“, Coach nur Hangul, langsamer Call mit aktivem Wortschatz, „Neu in Hangul Studio“-Fenster.
- **Offen:** Mikrofon-Test Coach/Call; Geräte-Test iPhone/iPad mit Stift (9.2); echtes v1-Backup (9.1); Barrierefreiheits-Review (9.3); Schnelltest-Gold-Regel bestätigen.

## Statusbericht Tageslauf 04.12.2026 (Phasen 2–9)

**Erledigt (04.12.2026, ca. 06:40–08:00, autonom):** Phase 2 (Design-System, 5-Tab-Shell, ExerciseShell, HangulCanvas v2, 2-Set-Tastatur), Phase 3 (Wörterbuch inkl. Scanner, Starter-Pakete, Hygiene; 3-Stufen-Vokabellernen, Quiz, Diktat), Phase 4 (Hangul-Werkstatt), Phase 5 (Morphologie-/Partikel-Engine, 136 Satz-Schablonen mit 48-h-Cooldown, Grammatik-Labor, Fehlersuche, Beugungs-Trainer), Phase 6 (18 Geschichten, Klick-Reader, Lernbibliothek, KI-Generator), Phase 7 (Aussprache-Coach, Szenario-Calls Live API + Push-to-Talk), Phase 8 (Kurs-Pfad, Heute-Dashboard, Klausur-Simulation, Onboarding, Labor), Phase 9.3 (Code-Splitting: Haupt-Bundle 1,46 MB → 336 KB).

**Qualitäts-Gate:** `npm run typecheck` 0 Fehler · `npm test` 828/828 grün (48 Dateien) · `npm run build` ok. Im Browser (localhost) geprüft: alle Tabs, Starter-Import (248 Wörter), Vokabel-Übung mit Handschrift (Input Tools), Kontrast-Drill mit 2-Set-Tastatur, Story-Reader mit Wort-Popup, Onboarding (7 Schritte), Klausur starten/abgeben mit Tab-Sperre. v1-Ordner unverändert.

**Eigene Stichproben (Claude):** Silben-Assembler, Ausspracheregeln (29/30 korrekt, 맛없다 nachgebessert), Morphologie (48 Formen inkl. ㅅ/ㅎ-Unregelmäßige nachgebessert), Partikeln, Geschichten-Koreanisch, Fehler-Sätze, Satz-Schablonen (semantisch nachgeschärft).

**Wer hat was gemacht:** agy Orchestrator Neon (App-Shell, Canvas/ExerciseShell, Morphologie, Wörterbuch, Vokabeltraining, Geschichten-Reader, Grammatik-Labor, Sprechen-Studio-Fallback), agy Gemini 4 Neon Medium (Tastatur, Hangul-Werkstatt, Kurs-Pfad/Dashboard, Onboarding/Labor, Klausur-Fallback, Schablonen-Nachbesserung), agy Gemini 4 Hydrogen High (Starter-Pakete, Hygiene, Hangul-Daten, 18 Geschichten, Szenarien/Module/Fehler-Sätze), Claude Haiku (Living Docs), Claude Opus (Planung, Prüfung, Integration, Code-Splitting, Vollbild-Fix ExerciseShell). Claude Sonnet über agy brach mit 429 „Third-party quota reached“ ab (Reset ca. 90 h).

**Offene Punkte / für dich:**
1. GitHub-Remote anlegen + pushen.
2. Firestore-Regeln veröffentlichen (`ENTWICKLER_UID` ersetzen), sonst v3-Sync/Key-Sync „permission denied“.
3. Mit deinem Gemini-Key testen: Live-Calls, Aussprache-Coach (Mikrofon), KI-Geschichten-Generator, KI-Klausurbewertung, Datei-Scanner.
4. Echtes v1-Backup importieren (Phase 9.1) und auf iPad mit Stift testen (Phase 9.2).
5. Dubletten-Hinweis nach Starter-Import ist laut (12 Gruppen ähnlicher Bedeutungen wie 먹다/드시다) – evtl. Starter-Wörter untereinander ausnehmen.
6. Muttersprachliche Stichprobe der generierten Inhalte (Geschichten, Fehler-Sätze, Schablonen) wäre sinnvoll.
7. Schnelltest-Gold-Regel (SPEC 6.2 vs. 3.4: zählen reine Antipp-Antworten?) bestätigen.

**Nächster Schritt:** gemeinsam Remote + Firebase einrichten, dann Phase 9.1/9.2 mit echten Daten und Geräten.

## Statusbericht Nachtlauf 04.12.2026 (für morgen früh)

**Erledigt**
- Phase 0: lokales Git-Repo (`main`, kein Remote/Push), Basis-Projekt aus v1-Stack, PWA-Manifest, Living Docs, v1-Audit (`docs/V1-AUDIT.md`), **Live-Test aller Gemini-Free-API-Modelle** (Ergebnis unten).
- Phase 1: v3-Datenmodell, Storage/Backup (v1-kompatibel), Firebase-Sync ohne Drive (v3-Blöcke getrennt in `chunksV3`), Opt-in-API-Key im Konto (`secrets/gemini`), selbstheilender KI-Router mit Circuit Breaker, Audio-Engine auf den Router umgestellt, Tests.

**Qualitäts-Gate (selbst ausgeführt, Phase-1-Stand)**
- `npm run typecheck`: 0 Fehler · `npm test`: **108/108 grün (14 Dateien)** · `npm run build`: ok.
- Sicherheits-Grep: kein `key=` in URLs im ganzen `src/`; keine Drive-Reste.
- v1-Ordner: `git status` vor und nach dem Lauf identisch (nur die schon vorher unversionierten `docs/App-Beschreibung.md`, `graphify-out/`).

**Wer hat was gemacht**
- Claude (Opus 5.5, Hauptsitzung): Modell-Live-Tests, Basis-Setup, `types.ts`, `merge.ts`/`mergeV3.ts`, `remoteSync.ts`, `aiModels.ts`, `aiRouter.ts` (+18 Tests), `geminiAudio.ts` (+6 Tests), Prüfung aller Subagent-Ergebnisse, Living Docs.
- agy **Gemini 4 Neon – High**: v1-Code-Audit (Stichproben geprüft: `?key=`-Fundstellen und Zeilen stimmen).
- agy **Orchestrator Neon**: `accountLayout.ts`, `firebase.ts`, `backup.ts`, `firestore.rules`-Ergänzung, Tests für Layout/Backup/mergeV3. Von mir geprüft: Regel-Diff, Save/Load-Logik, Tests. Gemeldete Lücke (Gleichstände nicht kommutativ) von mir in `mergeV3.ts` behoben + Test.
- agy **Orchestrator Neon (laut Selbstangabe Gemini 4 Neon – High)**: Audio-Port (`speech.ts`, `sounds.ts`, `audio/*`, neue `ttsText.ts`/`liveTts.ts`). Von mir geprüft: tsc/Tests/Build, kein `key=`, Live-WebSocket nur mit Ephemeral Token, Modellwahl über den Router.

**Offene Punkte / Entscheidungen für dich**
1. **GitHub-Remote** `hangul-studio-v2` anlegen und pushen (bewusst nicht im Nachtlauf).
2. **Firestore-Regeln veröffentlichen:** `firestore.rules` enthält neue Regeln für `chunksV3`, `meta/v3`, `secrets/gemini`. Ohne Veröffentlichung in der Firebase-Konsole schlagen v3-Sync und Key-Sync mit „permission denied“ fehl (der v1-kompatible Kern funktioniert weiter). Platzhalter `ENTWICKLER_UID` wie in v1 ersetzen.
3. `account.tsx` + `store.tsx` (React-Kontexte) werden in Phase 2 mit der Shell portiert (E9). Beim Key-Wechsel muss die UI `aiRouter.setApiKey()` und `resetLiveSession()` (voice.ts) aufrufen.
4. Browser-Pfade (IndexedDB, WebSocket im Browser, speechSynthesis) sind nur in Node-Tests geprüft; ein echter Browser-Test folgt mit der Oberfläche.
5. Die Modell-Lage war nachts stark überlastet (viele 503). Ein zweiter Live-Check tagsüber (künftig per 1-Klick in den Einstellungen) könnte die Reihenfolge der Ketten noch verfeinern, besonders `gemini-3.8-flash`, `gemini-4-hydrogen` und `gemma-4-31b-it`.

**Nächster Schritt:** Phase 2.1 (Design-Tokens Apple HIG Calm) → 2.2 (5-Tab-Shell inkl. Port von `store.tsx`/`account.tsx`/`activeTest.ts`).

## Entscheidungen (Nachtlauf 04.12.2026)

| # | Entscheidung | Begründung |
|---|---|---|
| E1 | Nur lokales Git-Repo (`main`), **kein Remote, kein Push**. | Vorgabe des Nachtlauf-Auftrags; GitHub-Remote wird gemeinsam eingerichtet. Plan-Punkt 0.1 daher nur teilweise erledigt (Remote offen). |
| E2 | Abhängigkeits-Versionen 1:1 aus v1 übernommen (`package-lock.json` kopiert). | Bewährter, kompatibler Stack (React 19, TS 7, Vite 8, Tailwind 4, Vitest 5); keine Versions-Experimente im Nachtlauf. |
| E3 | Firebase-Web-Konfiguration bleibt wie in v1 im Code eingebaut (per `VITE_FIREBASE_CONFIG` überschreibbar). | Laut v1 kein Geheimnis (identifiziert nur das Projekt), dasselbe Firebase-Projekt soll weitergenutzt werden. `.env*` ist gitignored. |
| E4 | Live-API im Browser über **Ephemeral Tokens** (`v1alpha/auth_tokens`, REST mit Header `x-goog-api-key`) statt `?key=` in der WebSocket-URL. | Browser-WebSockets können keine Header setzen; ein Key in der URL widerspräche SPEC 6.2. Live getestet: funktioniert (siehe unten). |

| E5 | v3-Blöcke (`curriculum`, `hangul`, `stories`, `speaking`, `sentenceHistory`) liegen im Konto in einer **eigenen Sammlung** `users/{uid}/chunksV3` (+ `meta/v3`), der v1-kompatible Kern weiter in `users/{uid}/chunks`. | v1 ist noch live und überschreibt `chunks` mit seinem eigenen Stand – unbekannte Felder würden dabei still verloren gehen. So können v1 und v2 bis zum Go-Live parallel dasselbe Konto nutzen. |
| E6 | Der Gemini-API-Key wird **nie** über den Sync-Stand oder in Backups übertragen (`LOCAL_ONLY_SETTINGS` + `stripLocalSettings`), sondern nur per Opt-in im Dokument `users/{uid}/secrets/gemini`. | SPEC 2.3 (Opt-in-Key-Sync) + Sicherheit; v1 konnte den Key optional im Sync-Stand mitnehmen – aus alten Ständen wird er beim Laden entfernt. |
| E7 | IndexedDB-Name `hangul-studio` und die v1-Schlüssel (`hangul-studio:words` …) bleiben unverändert. | Beim Go-Live läuft v2 auf derselben Domain → lokale Daten von „Nur auf diesem Gerät“-Nutzern werden ohne Migration weitergenutzt. Neue v2-Gerätewerte nutzen das Präfix `hangul-studio-v2:`. |
| E8 | Der v1-Partikel-Trainer-Zustand (`particles`) wird als Legacy-Block (`src/lib/legacy/particleState.ts`) unverändert gelesen, gemergt und gespeichert, ohne die alte Partikel-Engine zu übernehmen. | Rückwärtskompatibilität ohne Altlasten; das Grammatik-Labor (Phase 5) ersetzt den Trainer. |
| E9 | `store.tsx` (React-Datenkontext) und `account.tsx` (Konto-UI-Kontext) werden erst in Phase 2 zusammen mit der App-Shell portiert. | Beide sind eng an UI/Komponenten gekoppelt (Toasts, Onboarding, Drive-Sync-Kontext); in Phase 1 entstehen die testbaren, UI-freien Kernmodule. |

## Live-Test Gemini Free API (Phase 0.3) – 04.12.2026, ca. 02:30–03:00 Uhr MEZ

Methode: `models.list` + je 1 kleine Probe-Anfrage pro Modell (Node 26 `fetch`/`WebSocket`, Key nur aus `GEMINI_API_KEY` per Header `x-goog-api-key`). Prompts: Wortübersetzung `도서관`, Bild mit gerendertem `안녕` (Vision), TTS `안녕하세요` (Stimme `Kore`), Rück-Transkription dieser TTS-Aufnahme (Audio-Input), Live-API-Begrüßung (Text-Turn, Audio-Antwort + Transkript). Timeout 60 s (REST) / 30 s (Live).

**Wichtig:** Die Nacht war von starker Überlastung geprägt (viele `503 high demand`). `503` heißt „gerade überlastet“, nicht „nicht verfügbar“ → Circuit Breaker mit kurzem Cooldown. `429` mit ~60 ms Antwortzeit bei der allerersten Anfrage heißt praktisch „Free-Tier-Kontingent 0“ für diesen Key. `404` = „no longer available to new users“.

### Text (`generateContent`)

| Modell | Ergebnis | Zeit | Bewertung |
|---|---|---|---|
| `gemini-3.5-flash-lite` | 200 „Bibliothek“ (Runde 2: 503 bei JSON-Test) | 0,9 s | ✅ Hauptmodell Light/Fast, gelegentlich überlastet |
| `gemini-3.1-flash-lite` | 200 „Bibliothek“, JSON-Schema ✅ | 0,8 s / 2,9 s | ✅ sehr zuverlässig |
| `gemini-flash-lite-latest` | 200 | 1,7 s | ✅ Alias (zeigt auf aktuelles Flash-Lite) |
| `gemini-3.1-flash-lite-preview` | 200 | 7,9 s | ⚠️ langsam, nur Reserve |
| `gemini-3-flash-preview` | 200, JSON-Schema ✅ | 1,4 s / 4,8 s | ✅ stärkstes zuverlässig erreichbares Flash-Modell |
| `gemini-3.6-flash` | 200 nach 54,6 s; Vision: Timeout | 55 s | ⚠️ extrem langsam |
| `gemini-3.5-flash` | 2× Timeout (60 s), Vision 200 nach 59,9 s | – | ⚠️ aktuell praktisch unbrauchbar |
| `gemini-3.7-flash`, `gemini-3.8-flash`, `gemini-flash-latest` | 2× 503 | – | ⚠️ überlastet (nur als späte Reserve) |
| `gemini-4-hydrogen` | 2× 503 | – | ⚠️ überlastet |
| `gemini-4-neon`, `gemini-4-carbon` | 429 sofort | – | ❌ Free-Kontingent 0 |
| `gemini-3.1-pro-preview`, `gemini-pro-latest` | 429 sofort | – | ❌ Free-Kontingent 0 |
| `gemini-omni-1.2-flash` | 429 sofort | – | ❌ Free-Kontingent 0 |
| `gemini-4-argon`, `gemini-2.5-pro`, `gemini-2.5-flash`, `gemini-2.5-flash-lite` | 404 „no longer available to new users“ | – | ❌ ausschließen |
| `gemma-4-31b-it`, `gemma-4-26b-a4b-it` | 2× 503 | – | ⚠️ überlastet (laut Nutzer-Notizen sonst hohes RPD, kleines TPM) |

### Vision (Bild mit `안녕`)

| Modell | Ergebnis | Zeit |
|---|---|---|
| `gemini-flash-lite-latest` | ✅ „안녕“ | 0,6 s |
| `gemini-3-flash-preview` | ✅ | 2,0 s |
| `gemini-3.1-flash-lite` | ✅ | 2,1 s |
| `gemini-3.5-flash-lite` | ✅ | 4,7 s |
| `gemini-3.5-flash` | ✅ (aber 59,9 s) | – |
| `gemini-3.6-flash` | ❌ Timeout | – |

### TTS (`responseModalities: ["AUDIO"]`, Stimme `Kore`)

| Modell | Ergebnis | Format | Zeit |
|---|---|---|---|
| `gemini-3.8-flash-lite-tts` | ✅ | **`audio/wav`** (RIFF-Container!) | 1,8 s |
| `gemini-3.8-flash-tts` | ✅ | **`audio/wav`** | 2,3 s |
| `gemini-2.5-flash-preview-tts` | ✅ | `audio/L16;codec=pcm;rate=24000` (rohes PCM) | 1,4 s |
| `gemini-3.1-flash-tts-preview` | ✅ | `audio/l16; rate=24000` (rohes PCM) | 2,3 s |
| `gemini-2.5-pro-preview-tts` | ❌ 429 sofort | – | – |

→ Der Audio-Code muss **beide Formate** erkennen (WAV-Container vs. rohes L16-PCM, `mimeType` prüfen).

### Transcribe / Audio-Input (TTS-Aufnahme `안녕하세요` als WAV)

| Modell | Ergebnis | Zeit |
|---|---|---|
| `gemini-3.5-transcribe` | 1. Versuch 503, 2. Versuch ✅ „안녕하세요.“ | 3,7 s |
| `gemini-3.5-flash-lite` | ✅ | 1,4 s |
| `gemini-3-flash-preview` | ✅ | 1,6 s |
| `gemini-3.1-flash-lite` | ✅ | 2,5 s |
| `gemini-flash-lite-latest` | ✅ | 2,7 s |
| `gemini-3.5-transcribe-live` (WebSocket, `inputAudioTranscription`) | ✅ Transkript „안녕하세요?“ kommt live (kein `turnComplete` – reines Transkriptionsmodell, Ende per Timeout/Stille erkennen) | < 30 s |

### Live API (`BidiGenerateContent`, Audio-Antwort + `outputAudioTranscription`)

| Modell | Setup | Antwort komplett | Ergebnis |
|---|---|---|---|
| `gemini-3.8-live` | 0,3 s | 3,6 s | ✅ Audio + Transkript; auch mit Audio-Input ✅ |
| `gemini-4-live` | 0,9 s | 5,6 s | ✅ (erster Test überhaupt, funktioniert) |
| `gemini-3.1-flash-live-preview` | 0,4 s | 6,2 s | ✅ |
| `gemini-2.5-flash-native-audio-preview-12-2025` | 0,6 s | 5,3 s | ✅ (gibt zusätzlich „Thinking“-Text aus → Text-Parts ignorieren) |
| `gemini-2.5-flash-native-audio-latest` | 0,5 s | 1,5 s | ⚠️ nur Thinking-Text, **kein Audio** im Test |
| `gemini-3.8-live-extended-thinking` | – | – | ❌ Close 1007 „Thinking level must be specified“ → aus Standardkette ausschließen |
| **Ephemeral Token** (`v1alpha/auth_tokens` → `BidiGenerateContentConstrained?access_token=…`) mit `gemini-3.8-live` | – | 4,4 s | ✅ Browser-tauglicher Weg ohne Key in der URL |

### Abgeleitete Reserveketten (Grundlage für `src/lib/aiModels.ts`)

- **fastVision:** `gemini-flash-lite-latest` → `gemini-3.1-flash-lite` → `gemini-3.5-flash-lite` → `gemini-3-flash-preview` → Offline (Input Tools → Selbst-Check)
- **heavyReasoning:** `gemini-3-flash-preview` → `gemini-3.8-flash` → `gemini-3.7-flash` → `gemini-3.5-flash-lite` → `gemini-3.1-flash-lite` → deterministischer Fallback (Pro/Neon/Carbon haben auf dem Free-Key Kontingent 0)
- **lightText:** `gemini-3.5-flash-lite` → `gemini-3.1-flash-lite` → `gemini-flash-lite-latest` → `gemma-4-31b-it` (nur kurze Prompts) → `gemini-3-flash-preview`
- **liveAudio:** `gemini-3.8-live` → `gemini-4-live` → `gemini-3.1-flash-live-preview` → `gemini-2.5-flash-native-audio-preview-12-2025` → Push-to-Talk
- **transcribe:** `gemini-3.5-transcribe-live` (Live) / `gemini-3.5-transcribe` → `gemini-3.5-flash-lite` → `gemini-3-flash-preview` → `gemini-3.1-flash-lite`
- **tts:** `gemini-3.8-flash-lite-tts` → `gemini-3.8-flash-tts` → `gemini-2.5-flash-preview-tts` → `gemini-3.1-flash-tts-preview` → Live-Audio → Systemstimme
- **Ausgeschlossen:** `gemini-2.5-pro`, `gemini-2.5-flash`, `gemini-2.5-flash-lite`, `gemini-4-argon` (404); `gemini-3.8-live-extended-thinking` (braucht Thinking-Level, instabil)

## Verlauf

- **04.12.2026 (Nachtlauf):** Phase 0 (Commit `3819bd8`, Audit `deea5d0`) und Phase 1 abgeschlossen.
