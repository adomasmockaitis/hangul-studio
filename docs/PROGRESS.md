# PROGRESS – Hangul Studio v2

Kompaktes Übergabe-Log. Neueste Einträge oben im Abschnitt „Aktueller Stand“.

## Aktueller Stand

- **Phase:** 0 (Clean-Room-Setup, v1-Audit, Live-Modell-Test) – in Arbeit
- **Nächster Schritt:** Phase-0-Gate (typecheck/test/build) + erster Commit, danach Phase 1.
- **Blocker:** keine

## Entscheidungen (Nachtlauf 04.12.2026)

| # | Entscheidung | Begründung |
|---|---|---|
| E1 | Nur lokales Git-Repo (`main`), **kein Remote, kein Push**. | Vorgabe des Nachtlauf-Auftrags; GitHub-Remote wird gemeinsam eingerichtet. Plan-Punkt 0.1 daher nur teilweise erledigt (Remote offen). |
| E2 | Abhängigkeits-Versionen 1:1 aus v1 übernommen (`package-lock.json` kopiert). | Bewährter, kompatibler Stack (React 19, TS 7, Vite 8, Tailwind 4, Vitest 5); keine Versions-Experimente im Nachtlauf. |
| E3 | Firebase-Web-Konfiguration bleibt wie in v1 im Code eingebaut (per `VITE_FIREBASE_CONFIG` überschreibbar). | Laut v1 kein Geheimnis (identifiziert nur das Projekt), dasselbe Firebase-Projekt soll weitergenutzt werden. `.env*` ist gitignored. |
| E4 | Live-API im Browser über **Ephemeral Tokens** (`v1alpha/auth_tokens`, REST mit Header `x-goog-api-key`) statt `?key=` in der WebSocket-URL. | Browser-WebSockets können keine Header setzen; ein Key in der URL widerspräche SPEC 6.2. Live getestet: funktioniert (siehe unten). |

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

- **04.12.2026 (Nachtlauf):** Phase 0 gestartet: Git-Init, Live-Modell-Test, Basis-Projekt.
