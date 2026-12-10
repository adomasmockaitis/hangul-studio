# Hangul Studio v2 – Master-Spezifikation (`SPEC-v3`)

Stand: Dezember 2026  
Ziel: Vollständige konzeptionelle, didaktische und technische Überarbeitung von **Hangul Studio** in einem Clean-Room-Projektordner (`hangul-studio-v2/`) auf Basis der bewährten Kern-Engine aus v1.

---

## 1. Vision & Lernphilosophie

### 1.1 Kernproblem der v1-App
Die bisherige App war technisch stark (Handschrift, FSRS, Sync, Audio, Scanner), erzeugte beim Lernen aber oft ein bloßes „Abarbeiten“ statt echten Behaltens:
- **Isoliertes Block-Üben** (z. B. viele Lücken hintereinander zur selben Partikel) schaltet das Gehirn auf Autopilot.
- **Passives Nachmalen im Lernmodus** zeigte die Lösung dauerhaft und zählte nicht für die Wiederholung – kein echter Abruf (*Retrieval Practice*).
- **Fehlender Kontext & fehlendes Sprechen:** Isolierte Vokabelkarten allein bauen kein Sprachgefühl und keine aktive Sprachproduktion auf.
- **Satz-Wiederholungen:** Kleine statische Satzpools + weicher Cooldown führten zu nervigen Wiederholungen.
- **Ergonomie-Reibung:** Scrollen zwischen Aufgabe, Canvas und Weiter-Button sowie versehentliche Fehlklicks mit dem Handballen störten den Lernfluss.

### 1.2 Didaktische Leitprinzipien für v2
Die neue App verbindet die vier Säulen der Sprachlernforschung (*Four Strands* nach Paul Nation) mit bewährten Prinzipien der Gedächtnispsychologie:
1. **Aktiver Abruf (*Retrieval Practice*) & Produktive Reibung (*Desirable Difficulties*):** Statt passivem Nachmalen oder bloßem Kästchen-Antippen fordert die App echtes Schreiben, Korrigieren und Anwenden.
2. **Kontrastives Interleaving als Standard:** Verwechselbare Strukturen (`이/가` vs. `은/는` vs. `을/를`, `에` vs. `에서` vs. `Ø`, `안` vs. `못`, `어` vs. `오` vs. `으`) werden immer im direkten Vergleich trainiert – unterstützt durch klare Entscheidungsregeln (3-Schritte-Check).
3. **Verständlicher Input (*Comprehensible Input / i+1*):** Über den Geschichten-Hub (inspiriert von der Hanji-Mechanik) erleben Lernende Vokabeln und Grammatik in natürlichen, 100 % anklickbaren Texten.
4. **Echter Output (Schreiben & Sprechen):** Handschrift bleibt der Goldstandard; dazu kommen eine virtuelle 2-Set-Tastatur sowie ein interaktives Sprechen-Studio (Aussprache-Coach & Szenario-Calls).
5. **Struktur ohne Zwang:** Ein klarer 14-Wochen-A1-Kurs-Pfad mit Checkpoints und subtiler Gamification gibt Orientierung, bleibt aber über Schnelltests („Ich kann das schon“) und freien Direktzugang jederzeit flexibel fürs Klausurlernen.

---

## 2. Clean-Room-Strategie, Migration & Datenarchitektur

### 2.1 Ordner- & Repository-Strategie
- **Neuer Ordner:** Das gesamte v2-Projekt entsteht in einem neuen Ordner `hangul-studio-v2/` neben dem bisherigen v1-Ordner. **Der alte v1-Ordner wird zu keinem Zeitpunkt verändert** (dient ausschließlich als schreibgeschützte Referenz und physisches Backup).
- **Entwicklungs-Repository:** Entwicklung und Preview laufen in einem neuen GitHub-Repository `hangul-studio-v2`.
- **Go-Live ohne Domain-Änderung:** Sobald v2 vollständig getestet und abgenommen ist, wird der Stand von v1 im ursprünglichen Live-Repository als Archiv-Tag/Branch (`v1-archive`) bzw. Archiv-Repo gesichert und v2 ins bestehende Live-Repository gepusht. Custom Domain, GitHub Pages und autorisierte Firebase-Auth-Domains bleiben dadurch unverändert erhalten.

### 2.2 Engine behalten, Lernschicht neu bauen
- **Aus v1 gezielt übernehmen und bereinigt modernisieren:**
  - Handschrift-Engine: `HangulCanvas` (refaktoriert für No-Scroll-Viewport & Handballen-Schutz), `strokes.ts`, `syllableLayout.ts`, `hangul.ts`, `ink.ts`, `inputTools.ts`, `SentenceWriter`.
  - Lern- & Planungs-Kern: `ts-fsrs` (`fsrs.ts`, `srs.ts`, `level.ts`, `conjWeak.ts`).
  - Lokaler Speicher & Firebase-Sync: `storage.ts` (IndexedDB), `firebase.ts`, `account.tsx`, `merge.ts`, `remoteSync.ts`, `clock.ts`, `firestore.rules`.
  - Audio & Klänge: `speech.ts`, `lib/audio/*` (Caching, Opus-Kompression, Sync), `sounds.ts`.
  - Import & Export: `UploadScanner` (Gemini + Tesseract.js + pdf.js), `importer.ts`, `ocr.ts`, `scanDuplicates.ts`, `dictionaryPdf.ts`, `german.ts`.
  - Sperrlogik: `activeTest.ts`.
- **Komplett entfernen (Altlasten raus):**
  - **Google Drive Sync** vollständig streichen (`driveSync.ts`, `sync.tsx`, Google Identity Services, `VITE_GOOGLE_CLIENT_ID`, Drive-Optionen im `StorageChooser` und in den Einstellungen).
  - Veraltete Umzugshinweise (`MovedNotice`) und überflüssige Legacy-Migrations-Hacks.

### 2.3 Speicherorte & Rückwärtskompatibilität (Firebase v2 → v3)
Es gibt genau **zwei Speicherorte**:
1. **Nur auf diesem Gerät:** IndexedDB + manueller JSON-Backup-Export/-Import (kompatibel mit v1-Backups!).
2. **Hangul-Studio-Konto:** Dasselbe bestehende Firebase-Projekt (EU/Frankfurt, Auth per Google oder E-Mail/Passwort, Firestore).

**Additives Datenmodell (`SyncPayload` v3):**
- Alle bestehenden v2-Felder (`words`, `folders`, `activity`, `reviewLog`, `conjLog`, `particles`, `settings`, `settingsUpdatedAt`, `deleted`, `deletedFolders`) werden unverändert eingelesen, weitergenutzt und konfliktfrei per hybrider logischer Uhr (`clock.ts`) gemerged.
- Neue, optionale v3-Blöcke werden additiv ergänzt (Standardwert leer/initial, falls aus v1-Konto geladen):
  - `curriculum`: Modulstatus (`new` | `in_progress` | `bronze` | `silver` | `gold`), Checkpoint-Ergebnisse, abgeschlossene Boss-Duelle.
  - `hangul`: Fortschritt je Jamo, Silbenblock, 받침 und Ausspracheregel.
  - `stories`: Abgeschlossene Geschichten (IDs), Quiz-Ergebnisse, gespeicherte KI-Geschichten (max. 50), freigeschaltete Muster/Regeln.
  - `speaking`: Abgeschlossene Szenarien, Aussprache-Übungsstand (keine Roh-Audiodateien in Firestore, nur kompakte Auswertungen/Metadaten).
  - `sentenceHistory`: Zeitstempel zuletzt gesehener & richtig gelöster Satz-IDs/Hashes für den harten Cooldown.
- **API-Key-Sync im Konto (Opt-in):**
  - Expliziter Schalter im Onboarding und unter *Einstellungen → Konto & Sync*: **„Gemini-API-Key im Konto speichern“** (Standard: aus, aktiv wählbar).
  - Bei Aktivierung wird der Key im eigenen geschützten Firestore-Nutzerdokument abgelegt (`firestore.rules`: strikt `request.auth != null && request.auth.uid == userId`).
  - Beim Login auf Handy oder iPad steht der Key sofort ohne Neueingabe bereit.
  - 1-Klick-Button **„Key aus Konto entfernen“** löscht ihn sofort serverseitig, während er optional lokal bleiben darf.

---

## 3. Design-System, Navigation & Ergonomie

### 3.1 Apple HIG Calm Design
- **Grundlage:** Apple Human Interface Guidelines (klare Informationshierarchie, vorhersehbare Muster, großzügige Typografie, mindestens 44 × 44 pt Tippflächen, `tabular-nums`, vollständige Unterstützung für `prefers-reduced-motion`, `prefers-reduced-transparency` und `prefers-contrast`).
- **Ermüdungsfreie Ästhetik (ruhiger & einheitlicher als v1):**
  - **Matte Lernflächen statt Glas-Overkill:** Karten, Zeichenfelder, Lese- und Grammatik-Flächen nutzen ruhige, solide Oberflächen. Dezente Glas-Effekte (`backdrop-filter`) ausschließlich für schwebende Navigationsleisten und Overlays.
  - **Augenschonende Kontraste:**
    - *Hellmodus:* Warmes, blendfreies Off-White (`#f7f6f2` Seitenhintergrund, `#ffffff` Karten, `#1c1c1e` Text).
    - *Dunkelmodus:* Weiches Anthrazit/Dunkelgrau (`#111214` Seitenhintergrund, `#1c1d21` Karten, `#ededf0` Text – kein grelles Reinweiß auf `#000000`).
    - *Lese-Modus (optional im Geschichten-Reader):* Sanfter, warmer Papier-Tint (Hanji-inspiriert, z. B. `#fbf7f0` hell / `#1b1916` dunkel) mit optimierter koreanischer Lesetypografie (`Noto Sans KR` / optional `Noto Serif KR`).
  - **Einheitliches Übungs-Gerüst:** Alle Übungstypen teilen dieselbe visuelle Grammatik (Fortschritt oben, Aufgabe mittig, Aktionen im festen Dock).

### 3.2 Informationsarchitektur & 5-Tab-Navigation
Einstellungen belegen keinen wertvollen Haupt-Tab mehr, sondern sitzen Apple-typisch als dezentes Zahnrad-/Profil-Icon oben rechts im Header (Mobile) bzw. ganz unten in der Seitenleiste neben der KI-Statuspille (Desktop).

| Tab | Route | Ziel / Fokus | Inhalte |
|---|---|---|---|
| **1. Heute** | `#/heute` | 1-Klick-Einstieg ohne Überforderung | Tages-Ring & **Tages-Workout** (~10–15 Min. Mix aus FSRS-Vokabeln + schwacher Grammatik + Kurz-Impuls), Lernstand/Mastery, Klausur-Widget, Häufigste Fehler, 7-Tage-Aktivität |
| **2. Lernen** | `#/lernen/*` | Strukturierter Kurs & gezieltes Training | Oben sauberer 3er-Segmented-Control: **Kurs-Pfad** (Module 0–9 mit Checkpoints & Boss-Duellen) · **Freies Üben** (Vokabeln, Kontrast-Grammatik, Beugung, Hangul, Diktat) · **Klausur** (Zwischen-/Abschluss-/Custom-Klausur) |
| **3. Geschichten** | `#/geschichten/*` | Immersiver Input & Muster-Archiv | Geschichten-Hub (kuratiert + KI-Generator), Interaktiver Klick-Reader, Lernbibliothek (Wörter, Verben, Partikeln, Satzmuster, Grammatikregeln) |
| **4. Sprechen** | `#/sprechen/*` | Aktiver mündlicher Output | Aussprache-Coach (Vorlesen + Feedback) & Szenario-Call-Studio (Call-UI nach Kategorien + Custom-Szenario) |
| **5. Wörter** | `#/woerter` | Persönlicher Wortschatz | Ordner (max. 3 Ebenen, „Aktiv lernen“-Toggle), Suche, Datei-Scanner, Dubletten- & Tippfehler-Check, PDF-Export, A1-Starter-Pakete |

*Nebenrouten:* `#/einstellungen/<sektion>`, `#/labor` (verstecktes Test- & Modell-Labor).  
*Klausur-Sperrlogik:* Während einer aktiven Klausur sind alle anderen Haupt-Tabs mit einem Schloss gesperrt (`activeTest.ts`), genau wie in v1.

### 3.3 Verbindliche Ergonomie-Regeln (No-Scroll & Handballen-Schutz)
Diese Regeln gelten ausnahmslos für **alle aktiven Übungs-Screens** (Vokabeln, Kontrast-Grammatik, Beugung, Hangul, Diktat):
1. **Striktes `100dvh`-3-Zonen-Layout (Zero-Scroll):**
   - **Zone 1 (Header, fixiert, kompakt):** Fortschrittsbalken, Abbrechen-Icon, Aufgabenstellung/Zielwort/Audio-Knopf – immer 100 % sichtbar, niemals weggescrollt.
   - **Zone 2 (Arbeitsbereich, `flex-1 min-h-0`):** Das Zeichenfeld (`HangulCanvas`) bzw. die Eingabefläche füllt exakt den verbleibenden Platz aus. Bei Erklärungen/Feedback nach der Prüfung erscheint ein kompaktes Inline-Banner oder ein aufklappbares Details-Sheet, ohne dass der Haupt-Button aus dem Viewport rutscht.
   - **Zone 3 (Festes Action-Dock):** Die Hauptaktion (`Prüfen`) sitzt immer an derselben ergonomischen Stelle und verwandelt sich nach der Prüfung an exakt derselben Position in `Weiter` (bzw. `Nochmal` / `Weiter`). Werkzeuge (Rückgängig, Radierer, Leeren, Vorlage, Tastatur-Toggle) liegen kompakt gebündelt im Dock.
2. **Handballen-Schutz (Anti-Misclick):**
   - **Schreibhand-bewusste Platzierung:** Auf Tablets & im Querformat liegt das Action-Dock automatisch auf der Seite *gegenüber* der eingestellten Schreibhand (Rechtshänder → Dock links; Linkshänder → Dock rechts). Im Hochformat hat das Dock eine klare Sicherheitszone weg von der unteren Schreibhand-Ecke.
   - **250 ms Aktiv-Schreib-Sperre:** Während ein Pointer-Strich auf dem Canvas aktiv ist und für 250 ms nach `pointerup` ignorieren Navigations-Buttons (`Weiter`, `Überspringen`, `Zurück`) versehentliche Berührungen.
   - **„Nur Stift“-Modus (iPad / Touchscreen):** Direkter 1-Klick-Toggle (Stift-Icon) am Zeichenfeld (und als Default in den Einstellungen speicherbar). Wenn aktiv, zeichnet das Canvas ausschließlich bei `event.pointerType === 'pen'` (Maus auf Desktop bleibt erlaubt); Handballen- und Finger-Touches auf dem Zeichenfeld werden vollständig ignoriert.

### 3.4 Eingabearten & Virtuelle 2-Set-Tastatur (`DE QWERTZ` / `EN QWERTY`)
- **Handschrift** bleibt der zentrale Standard (besonders für iPad/Stift & nachhaltiges Behalten).
- **Virtuelle 2-Set-(Dubeolsik)-Tastatur-Engine:**
  - Funktioniert ohne Umstellung der Betriebssystem-Tastatur.
  - Liest physische Tastencodes (`KeyboardEvent.code`), sodass koreanische Tasten immer an der echten 2-Set-Position liegen, und baut Jamo automatisch in Echtzeit zu vollständigen Hangul-Silben zusammen (inkl. Doppelkonsonanten mit `Shift`, zusammengesetzten Vokalen wie `ㅗ+ㅏ=ㅘ` und zusammengesetzten 받침 wie `ㄹ+ㄱ=ㄺ`, sowie sauberem Backspace auf Jamo-Ebene).
  - **Layout-Erkennung & Anzeige:** Unterstützt explizit **`DE (QWERTZ)`** und **`EN (QWERTY)`** (korrekte Beschriftung der vertauschten Tasten `Y`/`Z` sowie Umlaut-/Sondertasten in der visuellen Tasten-Leiste). Automatische Erkennung per `navigator.keyboard?.getLayoutMap()` / Browser-Sprache als Vorschlag, jederzeit per 1-Klick-Pill `DE | EN` direkt an der Tastatur umschaltbar.
  - Eine kompakte visuelle Tasten-Leiste (auf Wunsch ein-/ausblendbar) zeigt je Taste sowohl die deutsche/englische Beschriftung als auch das koreanische Jamo und unterstützt auch direktes Antippen.
- **Antippen (Multiple Choice / Blöcke):**
  - Bewusst nur dort eingesetzt, wo es didaktisch sinnvoll ist: Aufwärmen neuer Regeln, Hör-Minimalpaare und schnelle **Blitz-Kontrast-Drills** (z. B. reine Entscheidungsgeschwindigkeit bei Partikeln).
  - **FSRS- & Mastery-Regel:** Reine Antippen-Antworten zählen im FSRS maximal als `Gut` (nie `Leicht`) und reichen allein **nicht** für den Gold-/Gemeistert-Status eines Moduls aus – dafür ist immer aktiver Output (Schreiben oder Tippen) erforderlich.

---

## 4. Apple-Style Onboarding (7 klare Schritte)

Das Onboarding startet beim ersten Öffnen (ohne `hangul-studio-v2:onboarded`), fühlt sich aufgeräumt und erklärend an (wie iOS/macOS Setup) und verschiebt Experten-Parameter (wie Timeout-Sekunden oder Tipp-Strenge) in die Einstellungen mit smarten Defaults:

1. **Willkommen & Prinzip:** Klare Vorstellung der App in 3 visuellen Kurzpunkten (*Geschichten verstehen · Aktiv schreiben & kontrastiv üben · Im Call sprechen*).
2. **Konto & Sync:** Wahl zwischen **Hangul-Studio-Konto** (direkt anmelden oder registrieren) und **Nur auf diesem Gerät**. Findet die App nach Login bestehende Cloud-Daten (auch aus v1!), erscheint sofort: *„Deine Wörter und Lernstände wurden gefunden – Einrichtung abkürzen“*.
3. **Dein Stand & Starter-Paket:**
   - Auswahl: *Ganz neu (Hangul lernen)* · *Ich kann Hangul lesen* · *Ich habe schon Grundkenntnisse*.
   - Optionaler **3-Minuten-Einstufungs-Check**, der bereits beherrschte Module (z. B. Modul 0 Hangul) sofort als *Gemeistert* markiert.
   - Optionale Checkboxen zum direkten Laden der bereinigten **A1-Starter-Pakete** (*A1 Teil 1: Woche 1–7* / *A1 Teil 2: Woche 8–14*).
4. **KI-Power & Stimme (optional):**
   - Eingabe des Gemini-API-Keys (Link zu Google AI Studio, Datenschutz-Hinweis) + **Opt-in-Schalter „API-Key im Konto speichern“** (wenn angemeldet).
   - Direkter **Live-Verbindungstest** (zeigt sofort grünen Haken & aktive Modelle).
   - Stimmenauswahl (`Kore`, `Aoede`, `Charon`, `Puck` oder Systemstimme) mit sofortiger Hörprobe.
   - Ohne Key überspringbar mit klarer Info, welche Offline-Features sofort laufen.
5. **Schreiben, Tastatur & Look:** Eine übersichtliche Konfigurationskarte für:
   - Erscheinungsbild (*Hell* / *Dunkel* / *System*)
   - Schreibhand (*Rechts* / *Links*) & *„Nur Stift“-Modus* (falls Touch/Stift erkannt)
   - Tastatur-Layout (*DE QWERTZ* / *EN QWERTY* mit kleinem Test-Eingabefeld)
   - Zeichenfeld-Stil (*Silbenraster*, *Kariert*, *Liniert*, *Blanko*) & Klänge.
6. **30-Sekunden-Praxis:** Einmal `안녕` von Hand schreiben (oder mit der 2-Set-Tastatur tippen) und prüfen lassen + ein 1-Satz-Beispiel aus dem Geschichten-Reader anklicken, um die Klick-Zerlegung sofort zu erleben.
7. **Startklar:** 3 kompakte Orientierungskarten (*Heute · Lernen · Geschichten & Sprechen*) → Button **„Loslegen“** öffnet `#/heute`.

---

## 5. Die 6 Lern-Säulen im Detail

### Säule 1: Hangul- & Aussprache-Werkstatt
Aufbauend auf den Einstiegs-Unterlagen (Woche 1–2):
- **1.1 Sejong-Baukasten-Logik:** Zeichen nicht isoliert auswendig lernen, sondern visuell-systematisch in Gruppen:
  - Grundkonsonanten (14) nach Artikulationsort + Ableitung durch Strich-Addition (`ㄱ → ㅋ → ㄲ`, `ㄴ → ㄷ → ㅌ → ㄸ`, `ㅁ → ㅂ → ㅍ → ㅃ`, `ㅅ → ㅈ → ㅊ → ㅆ / ㅉ`, `ㅇ → ㅎ`, `ㄹ`).
  - Grundvokale (10) nach Himmel/Erde/Mensch-System (`ㅏ/ㅑ`, `ㅓ/ㅕ`, `ㅗ/ㅛ`, `ㅜ/ㅠ`, `ㅡ`, `ㅣ`) + 11 zusammengesetzte Vokale (`ㅐ, ㅒ, ㅔ, ㅖ, ㅘ, ㅙ, ㅚ, ㅝ, ㅞ, ㅟ, ㅢ`).
  - Strichführung animiert & interaktiv im Zeichenfeld (`HangulCanvas` + `strokes.ts`).
- **1.2 Silbenblock-Bau & 받침 (Auslautkonsonanten):**
  - Interaktiver Silben-Baukasten (`KV` vertikal vs. horizontal, `KVK`, `KVKK`).
  - Einfache Auslautkonsonanten (7 reale Endlaute) und die **11 zusammengesetzten Auslautkonsonanten** (`ㄱㅅ 몫`, `ㄴㅈ 앉다`, `ㄴㅎ 많다`, `ㄹㄱ 읽다`, `ㄹㅁ 젊다`, `ㄹㅂ 짧다`, `ㄹㅅ 외곬`, `ㄹㅌ 핥다`, `ㄹㅍ 읊다`, `ㄹㅎ 잃다`, `ㅂㅅ 없다`).
- **1.3 Hör-Kontrast-Drills (Minimalpaare):**
  - Gezieltes Hör- & Schreibtraining kritischer Paare: locker vs. gespannt vs. aspiriert (`가다 / 까다 / 카`, `다리 / 따다 / 타다`, `바다 / 빠루 / 파`, `사다 / 싸다`, `자다 / 짜다 / 차다`, `비싸다 / 가짜 / 진짜`) sowie verwechselbare Vokale (`어 / 오`, `우 / 으`, `애 / 에`).
- **1.4 Ausspracheregeln-Trainer (Sound Changes):**
  - Interaktive Übung (Hören, Lesen, Aussprache in Hangul schreiben wie in `연습 2`, Aufgabe 5):
    - **Liaison (Verbindung):** `한국어 → 한구거`, `독일 → 도길`, `음악 → 으막`, `일어나요 → 이러나요`, `먹어요 → 머거요`, `꽃이 → 꼬치`.
    - **Aspiration (`ㅎ`-Verschmelzung):** `좋다 → 조타`, `괜찮다 → 괜찬타`.
    - **Palatalisierung (`ㄷ/ㅌ + 이`):** `같이 → 가치`, `굳이 → 구지`.
    - **Doppel-받침 + Vokal vs. Konsonant:** `읽어요 → 일거요`, `싫어하다 → 시러하다`, `없어요 → 업써요`.

---

### Säule 2: Geschichten-Hub & Interaktiver Reader (Hanji-Mechanik + Upgrades)
Übernimmt alle bewährten Kernmechaniken der Hanji-App, vollständig auf Deutsch und eng verzahnt mit Wörterbuch, Audio und FSRS:
- **2.1 Hybrid-Geschichten-Pool:**
  - **Kuratiertes Offline-Basis-Set:** Mindestens **18 liebevoll ausgearbeitete Geschichten** in 3 Stufen:
    - *Stufe 1 (8 Geschichten, A1.1 / Woche 1–5):* Vorstellung, Familie, Café, Wetter, Essen, Einkaufen, Tagesablauf, Freizeit.
    - *Stufe 2 (6 Geschichten, A1.2 / Woche 6–10):* Wegbeschreibung in Darmstadt/Seoul, Uni-Alltag, Wochenende, Krankenhaus/Arzt, Geburtstag, Hobby/Musik.
    - *Stufe 3 (4 Geschichten, A1+/Übergang Woche 11–14):* Vergangenheits-Erzählungen (Urlaub/Gestern), Vergleiche, höfliche Gespräche mit Lehrern/Älteren.
  - **KI-Geschichten-Generator („Neue Geschichte aus meinen Wörtern“):** Nutzer wählt einen oder mehrere Wörterbuch-Ordner (z. B. *Klausur*), ein Niveau (Stufe 1–3) und optional ein Thema. Gemini generiert eine neue *i+1*-Geschichte (ca. 90 % aktive Vokabeln des Nutzers + 3–5 neue Wörter) im exakt selben strukturierten JSON-Format (inkl. Token-Zerlegung, Grammatik-Annotationen, 3 Quiz-Fragen und Vollübersetzung), die lokal/im Konto gespeichert wird.
- **2.2 100 % anklickbarer Reader:**
  - Jede Wortgruppe (Eojeol) im Text ist anklickbar.
  - **Popover zeigt:** Grundform (Lemma), deutsche Übersetzung, Aussprache in Hangul (z. B. `[도서관에서]`, Romanisierung optional in Einstellungen aktivierbar), Wortart und **grammatische Zerlegung** (z. B. `도서관 [Bibliothek] + 에서 [Handlungsort]` oder `먹었어요 = 먹다 [essen] + -었어요 [Vergangenheit, höflich]`).
  - 1-Klick-Audio im Popover + „Ins Wörterbuch übernehmen“.
- **2.3 Intelligentes Highlighting & Vokabel-Leiste:**
  - Wörter, die noch nicht im gelernten Wortschatz des Nutzers stehen (oder in der Progression erstmals auftreten), werden dezent farbig markiert; bekannte Wörter bleiben unmarkiert für ruhigen Lesefluss.
  - Unterhalb jeder Geschichte: kompakte Leiste mit allen neuen Vokabeln und vorkommenden Grammatikregeln (farbcodierte Badges).
- **2.4 Audio & Shadowing:**
  - Volltext vorlesen lassen oder **satzweise antippen** (normal 1,0× und langsam 0,75×). Aktuell vorgelesener Satz wird sanft hervorgehoben.
- **2.5 Gesperrte Vollübersetzung & 3-Fragen-Quiz:**
  - Die deutsche Gesamtübersetzung der Geschichte bleibt verdeckt, bis das **3-Fragen-Verständnisquiz** am Ende bestanden wurde (ab 2/3 richtig, mit kurzem Feedback pro Frage).
  - Nach Abschluss werden neue Vokabeln und Grammatikmuster automatisch in die **Lernbibliothek** übernommen und auf Wunsch (oder per 1-Klick-Auswahl) direkt ins Haupt-Wörterbuch & FSRS überführt.
- **2.6 Lernbibliothek (Archiv):**
  - Unter-Ansicht im Geschichten-Tab mit Filter-Tabs: **Wörter · Verben · Partikeln · Satzmuster · Grammatikregeln** + Echtzeit-Volltextsuche (Hangul & Deutsch).
  - Grammatikregeln-Karten enthalten Titel, Bildungsformel, kurze Erklärung auf Deutsch und 2 Beispielsätze mit Audio.

---

### Säule 3: Kontrastives Grammatik- & Arbeitsblatt-Labor
Überträgt die nachweislich wirksame Arbeitsblatt-Didaktik auf den **kompletten 14-Wochen-A1-Stoff**:

- **3.1 Vollständige A1-Grammatik-Abdeckung:**
  1. `이다` (`이에요/예요` vs. `입니다/입니까`) & `아니다`
  2. Alle 10 Partikeln + `Ø` (Null-Partikel) + Kontraktionen (`내가/제가/네가`, `내/제/네`)
  3. Konverbalform & Informelle Höflichkeit (`-아요/-어요/-해요`) + **Unregelmäßige Verben** (`ㅂ→우`: 춥다/덥다/맵다/고맙다/쉽다; `ㄷ→ㄹ`: 듣다/걷다/묻다; `ㅡ`-Ausfall: 쓰다/크다/바쁘다/아프다/예쁘다/고프다; `ㄹ`-Wegfall: 살다/만들다)
  4. Formelle Höflichkeit (`-습니다/-ㅂ니다`, `-습니까/-ㅂ니까`)
  5. Honorativ `-(으)세요` / `-(으)시-` inkl. unregelmäßiger Stämme (`들으세요`, `사세요`, `추우세요`) und Sonderverben (`드시다`, `주무시다`, `계시다`, `께`)
  6. Verneinung (`안` vs. `못`, `-지 않다` vs. `-지 못하다`, inkl. semantischer Regel zu qualitativen Verben)
  7. Vergangenheit (informell `-았/었/했어요`, formell `-았/었/했습니다`, Honorativ `-셨어요/-셨습니다`, `이다 → 이었어요/였어요`)
  8. Komparativ (`보다`, `더`, `훨씬 더`) & Superlativ (`제일`, `가장`, `중에서`)
  9. Fragewörter (`누구`, `무엇/뭐`, `어디`, `언제`, `어느`, `왜`, `얼마`, `무슨`, `몇`) & Alltags-/Höflichkeitsausdrücke (Abschied, Befinden, Bedanken, Entschuldigung)

- **3.2 Lernwirksame Aufgabentypen (statt einseitigem Lückentippen):**
  1. **Kontrast-Drills (Standard = Interleaving):** Immer verwechselbare Gruppen gemischt statt isoliert:
     - *Set A:* Subjekt (`이/가`) vs. Thema/Kontrast (`은/는`) vs. Objekt (`을/를`)
     - *Set B:* Ort/Ziel (`에`) vs. Handlungsort/Herkunft (`에서`) vs. Zeit ohne Partikel (`Ø` bei `어제/오늘/내일/모레/지금`)
     - *Set C:* Lebewesen (`에게/한테/께`) vs. Ort/Ding (`에`) vs. Besitz (`의` & `내/제/네`)
     - *Set D:* Aufzählung/Begleitung (`과/와/하고`) vs. auch (`도`) vs. nur (`만`)
     - *Set E:* Verneinung (`안` vs. `못` vs. `-지 않다/못하다`)
     - *Set F:* Zeit- & Höflichkeits-Kontrast (Präsens vs. Vergangenheit vs. Formell vs. Honorativ)
     - *Set G:* Generalprobe (alle gelernten Strukturen gemischt)
  2. **„Finde den Fehler!“ (Error Spotting):** Ein koreanischer Satz enthält genau 1 typischen Klausurfehler (z. B. `우리 어머니가 커피가 마셔요`, `저는 돈을 없어요`, `내일에 학교에 가요`). Der Nutzer tippt das fehlerhafte Wort an und schreibt/wählt die Korrektur.
  3. **3-Schritte-Scaffolding bei Fehlern:** Statt bloßem „Falsch“ zeigt die Feedback-Karte eine 1–2-zeilige Diagnose entlang der Entscheidungslogik:
     - *Schritt 1 (Verb-Check am Satzende):* Handlung → `에서` + `을/를`; Bewegung/Aufenthalt → `에`; Zustand → `이/가`.
     - *Schritt 2 (Kontrast-/Sinn-Check):* Gegensatz (`그렇지만`) → `은/는`; Zusatz → `도`; Ausschluss → `만`; relative Zeit → `Ø`.
     - *Schritt 3 (받침-Check):* Mit 받침 → `은/이/을/과/이에요`; ohne 받침 → `는/가/를/와/예요`.
  4. **Logische Satzpaare & Mini-Dialoge:** Zweiteiliger Kontext (z. B. `콜라도 우유도 안 마셔요. 물(__) 마셔요.`) sowie Frage-Antwort-Karten (freie oder gelenkte Antwort auf Koreanisch).
  5. **Satz-Übersetzung (DE → KO) & Arbeitsblatt-PDF-Generator:** Gezielte Übersetzungsrunden (Handschrift oder Tastatur) sowie ein optionaler **„Übungsblatt als PDF drucken“**-Generator, der aus den aktuell schwächsten Themen ein kontrastives Übungsblatt (inkl. Lösungsblatt auf Seite 2) erstellt.

- **3.3 Anti-Wiederholungs-Engine (Ende der Satz-Schleifen):**
  1. **Harter Cooldown (`sentenceHistory`):** Jeder richtig beantwortete Satz erhält eine harte Sperrzeit von **48 Stunden** (bzw. bis alle anderen ungesehenen Sätze der Auswahl durchlaufen wurden).
  2. **Offline-Satz-Template-Engine (`src/lib/grammar/templateEngine.ts`):**
     - Semantisch typisierte Schablonen (Slots: `person`, `person_honorific`, `animal`, `place_action`, `place_dest`, `city`, `country`, `food`, `drink`, `media`, `activity`, `clothing`, `time_e`, `time_bare`, `adj_price`, `adj_size`, `adj_weather`, `adj_taste`, `adj_feeling`).
     - Eine deterministische koreanische Morphologie-Engine (`src/lib/grammar/morphology.ts`) konjugiert jedes Verb/Adjektiv (inkl. `ㅂ/ㄷ/ㅡ/ㄹ`-Unregelmäßigen, Vergangenheit, Formell, Honorativ, Verneinung) und hängt die korrekten 받침-Partikeln an.
     - Füllt Slots bevorzugt aus den **aktiven Ordnern des Nutzers** (mit sauberem Fallback auf den A1-Kernwortschatz) → erzeugt **hunderte bis tausende grammatisch und semantisch korrekte, einzigartige Sätze komplett offline** (z. B. `마시다` kombiniert nur mit `drink`, `읽다` nur mit `book/newspaper`, `에게/한테` nur mit `person/animal`).
  3. **KI-Abwechslung:** Bei optionalen Gemini-Sätzen übergibt der Prompt die letzten 10 verwendeten Verben/Szenarien als Negativliste und wechselt explizit zwischen Themenbereichen (WG, Uni, Familie, Essen, Wetter, Freizeit, Reise).

---

### Säule 4: Vokabel-Lernen, FSRS & Wörterbuch-Upgrades
- **4.1 3-Stufen-Einführung (Progressive Retrieval) im Lernmodus:**
  - Statt endlosem Nachmalen durchläuft jedes *neue* Wort eine knackige 3-Schritt-Mikroschleife:
    1. *Kennenlernen:* Wort sehen + hören + 1× mit blasser Vorlage schreiben (Strichfolge optional).
    2. *Aktiver Abruf:* Bedeutung sichtbar, Koreanisch verdeckt → aus dem Gedächtnis schreiben/tippen.
    3. *Kontext-Transfer:* Wort in einem kurzen Lückensatz anwenden.
  - Erst danach gilt es als „eingeführt“ und wandert regulär in FSRS.
- **4.2 Kontext-Karten & Verwechslungs-Paare:**
  - Im Quiz optionaler **Kontext-Modus** (Vokabel im Beispielsatz statt isoliert) und gezielte Kontrast-Karten für typische Verwechslungspaare (`좋다` vs. `좋아하다`, `오빠/형/언니/누나`, `있다/없다`, `싸다/비싸다`, `크다/작다`, `공부하다/배우다`).
- **4.3 Wörterbuch-Hygiene & Tippfehler-Check:**
  - Bestehender Dubletten-Check bleibt erhalten und wird um einen **Qualitäts-/Tippfehler-Check** ergänzt: erkennt auffällige Einträge (z. B. bekannte Schreibfehler wie `도사관 → 도서관`, versehentlich mitgespeicherte Partikeln wie `와 함께`, fehlende `-다`-Grundform bei Verben) und schlägt 1-Klick-Korrekturen vor (offline per Regelwerk + optional mit Gemini).
- **4.4 Optionale A1-Starter-Pakete (bereinigt aus Kursunterlagen):**
  - Jederzeit im Onboarding oder Wörterbuch („Starter-Paket importieren“) mit 1 Klick hinzufügbar (erzeugt Ordner `A1 · Teil 1 (Woche 1–7)` und `A1 · Teil 2 (Woche 8–14)`, überspringt bereits vorhandene Wörter).
  - **Inhalt Teil 1 (Woche 1–7, ca. 105 Kernwörter, inkl. korrigiertem `도서관`):**
    - *Familie & Personen:* 할머니, 할아버지, 어머니, 아버지, 오빠, 형, 언니, 누나, 남동생, 여동생, 친구, 사람, 대학생, 선생님, 회사원, 의사.
    - *Orte & Länder:* 집, 학교, 대학교, 도서관, 병원, 회사, 식당, 카페, 커피숍, 마트, 호텔, 미장원, 헬스장, 노래방, 나라, 수도, 한국, 독일, 미국, 일본, 중국, 프랑스, 서울, 베를린, 프랑크푸르트, 다름슈타트.
    - *Essen & Trinken:* 밥, 빵, 케이크, 김치, 라면, 고기, 피자, 스파게티, 불고기, 비빔밥, 과일, 사과, 바나나, 수박, 딸기, 아이스크림, 설탕, 소금, 물, 우유, 커피, 차, 주스, 콜라.
    - *Zeit & Wetter:* 시간, 지금, 어제, 오늘, 내일, 모레, 아침, 점심, 저녁, 밤, 생일, 날씨, 비, 눈.
    - *Alltag, Körper & Hobbys:* 이름, 직업, 책, 신문, 편지, 이메일, 숙제, 돈, 핸드폰, 컴퓨터, 텔레비전, 영화, 드라마, 음악, 노래, 춤, 태권도, 쇼핑, 운동, 개, 강아지, 고양이, 옷, 신발, 구두, 머리, 얼굴, 마음, 손, 입, 귀, 코.
    - *Basis-Verben & Adjektive:* 이다, 있다, 없다, 가다, 오다, 살다, 먹다, 마시다, 보다, 듣다, 읽다, 쓰다, 사다, 만들다, 하다, 공부하다, 배우다, 일하다, 요리하다, 노래하다, 쇼핑하다, 사랑하다, 좋아하다, 싫어하다, 만나다, 기다리다, 주다, 보내다, 자다, 일어나다, 춤을 추다, 좋다, 싫다, 맛있다, 맛없다, 재미있다, 예쁘다, 멋있다, 귀엽다, 크다, 작다, 싸다, 비싸다, 아프다, 춥다, 덥다, 따뜻하다, 맵다, 바쁘다, 피곤하다, 괜찮다.
  - **Inhalt Teil 2 (Woche 8–14, ca. 45 Aufbauwörter aus `연습 1–3`, Komparativ, Honorativ, Verneinung):**
    - *Nomen & Transport:* 버스, 기차, 지하철, 택시, 자전거, 역, 방, 부엌, 주말, 약속, 시험, 축구, 조깅, 산책, 피아노, 테니스, 수영, 재즈, 클래식, 여름, 겨울, 생선, 야채, 맥주, 얼음, 장미꽃, 선물.
    - *Verben, Adjektive & Honorativ:* 타다, 걷다, 묻다, 받다, 치다, 쉬다, 놀다, 넣다, 깨다, 산책하다, 조깅하다, 운동하다, 전화하다, 연습하다, 깨끗하다, 시원하다, 행복하다, 건강하다, 빠르다, 쉽다, 어렵다, 고맙다, 반갑다, 미안하다, 죄송하다, 드시다, 주무시다, 계시다.
    - *Konnektoren, Fragewörter & Adverbien:* 그리고, 그렇지만, 그러나, 그래서, 정말, 아주, 너무, 많이, 잘, 보통, 일찍, 늦게, 빨리, 열심히, 함께, 같이, 더, 훨씬 더, 제일, 가장, 누구, 무엇, 뭐, 어디, 언제, 어느, 왜, 얼마, 무슨, 몇.

---

### Säule 5: Sprechen-Studio (Aussprache-Coach & Szenario-Calls)
- **5.1 Aussprache-Coach (Vorlesen & Feedback):**
  - Drei Trainings-Modi: *Wörter & Minimalpaare* · *Ausspracheregeln (Sound Changes)* · *Sätze aus deinem Wortschatz*.
  - Nutzer hört optional das Referenz-Audio an, hält/tippt Mikrofon und spricht vor.
  - Gemini wertet die Aufnahme aus (Transkription + direkte Audio-Analyse) und liefert:
    - Was verstanden wurde (Hangul) vs. Zieltext (farbiges Diff).
    - Kurzes, konkretes Aussprache-Feedback auf Deutsch (max. 2 Sätze, z. B. Vokalöffnung bei `어/오`, gespannte Doppelkonsonanten, Liaison).
    - Bewertung (z. B. *Klar verstanden* / *Fast – nochmal testen* / *Undeutlich*) + sofortige Wiederholung.
- **5.2 Szenario-Call-Studio (Konversation im Video-/Audio-Call-Design):**
  - **Visuelles Interface:** Ruhiger, moderner Call-Screen (animierte Sprachwelle / stilisierter Rollen-Avatar, Szenario-Titel, Gesprächs-Timer, großes Mikrofon/Mute-Control, Auflegen-Button) – bewusst kein nüchterner Text-Chat.
  - **Live-Hilfen im Call (nicht aufdringlich):**
    - *Untertitel-Toggle:* Ein-/ausblendbares koreanisches Transkript, bei dem **jedes Wort klickbar übersetzt** wird (nutzt dieselbe Popover-Mechanik wie der Geschichten-Reader).
    - *„Hänge fest / Tipp“-Button:* Zeigt 2 mögliche passende Antwort-Ideen oder eine Satzstruktur auf Koreanisch/Deutsch an, ohne den Call abzubrechen.
    - *Tempo-Regler:* KI-Gesprächspartner spricht auf Wunsch bewusst langsam und klar (A1-gerecht, max. 1–2 kurze Sätze pro Zug, bevorzugt aktive Vokabeln des Nutzers).
  - **Kuratierte Szenario-Bibliothek (gestaffelt A1.1 / A1.2 / A2):**
    - *Alltag & Essen:* Im Café bestellen · Im koreanischen Restaurant · Im Mart einkaufen · In der Bäckerei.
    - *Uni & Soziales:* Sich neuen Kommilitonen vorstellen · Wochenendpläne mit einem Freund · Wegbeschreibung auf dem Campus · Kleine WG-Absprache.
    - *Unterwegs & Spezial:* Beim Arzt (Symptome) · Im Taxi / an der U-Bahn · Im Kleidungsladen (Größe/Preis) · Im Noraebang · Geburtstagseinladung · E-Mail/Termin mit Professor (Formell & Honorativ).
    - *Freies Szenario:* Nutzer gibt 1–2 Zeilen auf Deutsch ein (z. B. „Über meinen Urlaub in Busan erzählen“) und wählt Höflichkeitsstufe (`-아요/어요` vs. `-습니다/ㅂ니다`).
  - **Call-Nachbesprechung:** Nach dem Auflegen erscheint eine ruhige Zusammenfassungskarte mit: (a) 2–3 konkreten, wertschätzenden Korrekturen aus dem Gespräch (Gesagt → Natürlicher), (b) neu aufgetauchten Wörtern mit 1-Klick-„Ins Wörterbuch“-Button.
- **5.3 Dual-Transport für maximale Zuverlässigkeit:**
  - **Primär:** Gemini Live API (WebSocket, bidirektionales Audio + Output-Transkription).
  - **Automatischer Fallback / Push-to-Talk:** Falls die Live API gerade nicht erreichbar ist, im Browser WebSocket-Probleme auftreten oder der Nutzer lieber kontrolliert Zug um Zug spricht, schaltet das Studio nahtlos auf **Push-to-Talk** (Audio-Aufnahme → `generateContent` mit Audio-Input → Text-Antwort + Audio-Wiedergabe) um.

---

### Säule 6: Kurs-Pfad, Checkpoints, Subtile Gamification & Klausur-Simulation
- **6.1 Strukturierter A1-Lernpfad (10 Module, Woche 1–14):**
  - **Modul 0:** Hangul & Ausspracheregeln (Grundbuchstaben, Doppelkonsonanten, zusammengesetzte Vokale, 받침, Sound Changes)
  - **Modul 1:** Vorstellung, `이다` (`이에요/예요`) & Basis-Fragewörter
  - **Modul 2:** Basis-Partikeln im Kontrast (`이/가` vs. `은/는` vs. `을/를`)
  - **Modul 3:** Ort & Zeit (`에` vs. `에서` vs. `Ø`)
  - **Modul 4:** Personen, Besitz & Logik (`에게/한테`, `의`, `과/와/하고`, `도`, `만`) + **Boss-Duell 1 (Zwischenklausur-Partikeln)**
  - **Modul 5:** Verben & Konverbalform (`-아요/-어요/-해요` + `ㅂ/ㄷ/ㅡ/ㄹ`-Unregelmäßige)
  - **Modul 6:** Formelle Höflichkeit (`-습니다/-ㅂ니다`) & Honorativ (`-(으)세요` / `-(으)시-` / Sonderverben)
  - **Modul 7:** Verneinung (`안` vs. `못`, `-지 않다` vs. `-지 못하다`)
  - **Modul 8:** Vergangenheit (informell, formell & Honorativ) + **Boss-Duell 2 (Verb- & Zeit-Mix)**
  - **Modul 9:** Komparativ & Superlativ (`보다`, `더`, `훨씬 더`, `제일`, `가장`) + Alltagsausdrücke & Abschluss-Call
- **6.2 Flexibles Freischalten & Subtile Gamification:**
  - Jedes Modul ist **jederzeit direkt betretbar** (kein harter Zwang beim Klausurlernen).
  - **„Ich kann das schon“-Schnelltest:** 5–6 gemischte Fragen pro Modul; ab **80 %** direktes Gold-Abzeichen (*Gemeistert*) – perfekt für Lernende mit Vorwissen (z. B. bei Hangul).
  - **Mastery-Ringe je Modul:** Leer (Neu) → Bronze (Erklärung/Aufwärmen erledigt) → Silber (Übungen abgeschlossen) → Gold (Checkpoint ≥ 75 % mit aktivem Output bestanden).
  - **Tages-Ring auf `#/heute`:** Füllt sich über das 10–15-Minuten-Tages-Workout (FSRS-Vokabeln + schwache Grammatik + Kurz-Aktivität); Streak-Zählung bleibt erhalten.
  - **Boss-Duelle:** 12–15 schnelle, gemischte Herausforderungs-Aufgaben am Ende großer Abschnitte (z. B. alle 10 Partikeln + `Ø` gemischt).
- **6.3 Wachsende Klausur-Simulation (`#/lernen/klausur`):**
  - Vor dem Start wählbare **Klausur-Profile**:
    1. **Zwischenklausur (Woche 1–7):** Vorstellung/Persönliche Fragen · `이에요/예요` · 20 gemischte Partikel-Lückensätze (alle 17 Formen + `Ø`) · Übersetzung (KO → DE & DE → KO).
    2. **Abschlussklausur (Woche 1–14):** Alles aus Woche 1–7 plus Verbkonjugation (Präsens/Formell/Honorativ/Vergangenheit), Verneinung (`안/못`), Komparativ/Superlativ, Fragewörter und Ausspracheregeln.
    3. **Custom-Klausur:** Themen-Checkboxes + Zeitlimit (30 / 60 / 90 Min.).
  - Prüfungsbedingungen wie in v1: Rückwärts-Timer, Tab-Sperre, keine Hilfen, deterministische + KI-Auswertung (mit Offline-Fallback für deterministische Teile + Selbstbewertung für freie Teile), deutsche Note (1,0–5,0), Verlauf (bis 20 Versuche).

---

## 6. Dynamisches KI-Routing, Live-Verifikation & Sicherheit

### 6.1 Pflicht-Verifikation durch Claude (keine blinden Annahmen!)
Da sich Free-Tier-Verfügbarkeit, Überlastungen (`503`) und Modell-Slugs bei Google AI Studio laufend ändern, gilt als verbindliche Regel:
- Claude darf **keine** Modell-IDs ungeprüft aus alten Dokumenten übernehmen.
- In Phase 0/1 testet Claude (sofern ein Test-Key in `GEMINI_API_KEY` verfügbar ist bzw. über `models.list` + kleine Probe-Anfragen) die tatsächlich erreichbaren Endpunkte für **Vision/Fast, Heavy Reasoning, Light Text, Live Audio, Transcribe und TTS** und hinterlegt die verifizierte, geordnete Reservekette zentral in `src/lib/aiModels.ts`.
- Bekannt problematische Endpunkte (z. B. `404`-Modelle für neue Keys oder instabile Experimental-Varianten) werden automatisch aus den Standardketten ausgeschlossen.

### 6.2 Selbstheilendes Routing mit Circuit Breaker (`src/lib/aiRouter.ts`)
- **Fähigkeits-Profile statt fixer Einzelmodelle:**
  - `fastVision` (Handschrift-Prüfung, OCR-Schnellcheck): Startet bei den schnellsten, hochkontingentigen Flash-Lite-Modellen → Fallback auf weitere Flash-Modelle → Offline (`Input Tools` → `Selbst-Check`).
  - `heavyReasoning` (Klausur erstellen/bewerten, Datei-Scan, neue Geschichten): Startet beim stärksten verfügbaren Free-Tier-Modell → stufenweiser Fallback über schnelle Flash-Modelle → deterministischer Pool/Fallback.
  - `lightText` (Beispielsätze, Erklärungen, Tippfehler-Check, Ablenker): Schnelle Flash-Lite-Modelle + optionale hochvolumige Open-Weight-Reserve (kurze Prompts wegen TPM-Limit!).
  - `liveAudio` (Szenario-Calls & natürliche Wort-Stimme): Live-API-Modelle mit hohem/unbegrenztem RPD (inkl. hohem TPM-Puffer wie Native Audio Dialog) → Push-to-Talk-Fallback → TTS-Reservekette → Systemstimme.
  - `transcribe` (Aussprache-Coach & Audio-Gegenprüfung): Live-Transcribe → synchrones Transcribe → Flash-Lite Audio-Input.
- **Automatischer Circuit Breaker:**
  - Bei `429` (Rate Limit), `503` (Überlastung), `404` oder Timeout wird das betroffene Modell sofort für einen Cooldown (z. B. 5–10 Min., bei `404` für die Session) markiert und **ohne Verzögerung** übersprungen.
  - Das zuletzt erfolgreiche Modell wird pro Profil im Browser gemerkt und zuerst probiert.
- **1-Klick-Modell-Check in den Einstellungen:** Unter *Einstellungen → KI & Modelle* kann der Nutzer jederzeit live testen, welche Modelle mit seinem Key gerade frei sind, inkl. Antwortzeit in ms.
- **Sicherheit:**
  - Alle REST-Aufrufe übermitteln den Key ausschließlich über den HTTP-Header `x-goog-api-key` (nie als URL-Query-Parameter).
  - Keine Keys in Logs, Fehlerberichten, Prompts an Sub-Agents oder Commits.

---

## 7. Technik-Stack, Qualität & Living Docs

### 7.1 Stack (auf Basis von v1)
- React 19, TypeScript (strikt), Vite, Tailwind CSS 4, `lucide-react`, `ts-fsrs`, `tesseract.js`, `pdfjs-dist`, `firebase`, `vitest`.
- **Optionales PWA-Upgrade:** Sauberes `manifest.webmanifest` + Icons für „Zum Startbildschirm hinzufügen“ auf iOS/Android/iPad (ohne riskantes aggressives Offline-Caching, das Updates blockiert).

### 7.2 Living-Docs-Pflicht im neuen Repo (`docs/`)
Diese Dateien werden von Phase 0 an angelegt und nach **jeder abgeschlossenen Phase** aktuell gehalten:
1. `docs/SPEC-v3.md` – Diese Master-Spezifikation (Referenz, nur bei bewussten Scope-Änderungen anpassen).
2. `docs/IMPLEMENTATION-PLAN.md` – Phasenplan mit Status-Häkchen (`[ ]`, `[/]`, `[x]`).
3. `docs/PROGRESS.md` – Kompaktes Übergabe-Log für neue Sessions (aktuelle Phase, zuletzt erledigt, nächster Schritt, bekannte offene Punkte, Ergebnisse der Modell-Tests).
4. `docs/ARCHITECTURE.md` – Aktuelle Dateistruktur, Datenmodelle (v2→v3), KI-Routing-Ketten und Sync-Fluss.
5. `docs/FEATURES.md` – Nutzerorientierte Übersicht aller fertigen Features (was funktioniert wie).
6. `docs/CHANGELOG.md` – Chronologisches Protokoll aller Änderungen nach Phase/Datum.

### 7.3 Qualitäts-Gate je Phase
Eine Phase gilt erst als abgeschlossen, wenn alle vier Checks deterministisch grün sind:
1. `npm run typecheck` (0 Fehler)
2. `npm test` (alle Unit-Tests grün, inkl. neuer Tests für die Phase)
3. `npm run build` (sauberer Produktions-Build)
4. Living Docs (`IMPLEMENTATION-PLAN.md`, `PROGRESS.md`, `ARCHITECTURE.md`, `FEATURES.md`, `CHANGELOG.md`) aktualisiert und sauberer Git-Commit erstellt.