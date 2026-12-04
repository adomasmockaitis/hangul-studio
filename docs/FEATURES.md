# FEATURES – Hangul Studio v2

Nutzerorientierte Übersicht der **umgesetzten** Features je Tab. Stand: 04.12.2026 (Phasen 0–8 umgesetzt, Phase 9 teilweise).

## Allgemein
- **Installierbar** als App (PWA mit Manifest und Icon), Hell-, Dunkel- und Systemdarstellung.
- **Fünf Tabs:** Heute · Lernen · Geschichten · Sprechen · Wörter. Einstellungen über das Zahnrad-Symbol.
- **Konto & Sync:** Anmeldung, Abgleich zwischen Geräten, Cloud-Daten löschbar. Lernstände für Kurs, Hangul, Geschichten, Sprechen und Satz-Verlauf werden mit abgeglichen und gesichert.
- **Datenübernahme aus v1:** v1-JSON-Sicherungen, Sync-Dateien und v1-Konten werden importiert (Wörter, Ordner, Lernstände, Protokolle).
- **Ohne Schreibfläche lernen:** Übungen sind so aufgebaut, dass sie ohne Scrollen auf dem Bildschirm passen. Handballen-Schutz, „Nur Stift“-Modus und Schreibhand-Einstellung sind verfügbar.
- **Virtuelle Tastatur** mit Hangul-Layout (2-Set/Dubeolsik) und Umschaltung DE/EN.
- **KI-Funktionen** (Gemini) laufen mit automatischem Modellwechsel; ohne KI bleiben die Übungen mit Offline-Fallback nutzbar.

## Heute
- **Tages-Workout:** 10–15 Minuten Mix aus fälligen Vokabeln, schwacher Grammatik und Kurz-Impuls, per Klick starten.
- **Lernstand & Kurs-Mastery:** Fortschritt im Kurs-Pfad auf einen Blick.
- **Klausur-Widget:** direkter Einstieg in die Klausur-Simulation.
- **Häufigste Fehler:** wiederkehrende Fehlerquellen aus den Übungen.
- **7-Tage-Aktivität:** Übersicht der letzten Lerntage.

## Lernen
Der Tab hat drei Bereiche: **Kurs-Pfad**, **Freies Üben** und **Klausur**.

### Kurs-Pfad
- A1-Kurs über **14 Wochen**, aufgeteilt in **Module 0–9**, jeweils mit Lernzielen und passenden Übungsbereichen.
- **Schnelltest „Ich kann das schon“** (5–6 Fragen): ab 80 % wird das Modul als Gold markiert; ohne Mauer direkt frei zugänglich.
- **Auswertung im Detail** je Modul; Mastery-Stufen Bronze, Silber, Gold.

### Freies Üben
- **Vokabeln & Diktat**
  - Neue Wörter in **3 Stufen**: Vorlage mit Audio → verdeckter Abruf → Lückensatz im Kontext.
  - Wiederholen fälliger Karten (FSRS-Planung).
  - Quiz: DE → KO (schreiben oder tippen) und KO → DE (Auswahl, optional mit Kontext).
  - Diktat: Koreanisch anhören und aufschreiben.
  - Verwechslungs-Paare (z. B. 좋다/좋아하다, 있다/없다, 오빠/형/언니/누나).
- **Kontrast-Grammatik & Beugung**
  - Kontrast-Drills A–G mit Wechsel der Aufgaben.
  - „Finde den Fehler!“ mit Antippen der Wörter und Korrektur.
  - Satzpaare, Mini-Dialoge, Übersetzung DE → KO.
  - Beugungs-Trainer (Präsens, Vergangenheit, Honorativ, Verneinung, unregelmäßige Verben).
  - Übungsblatt als PDF aus schwachen Themen.
- **Hangul- & Aussprache-Werkstatt**
  - Buchstaben nach Sejong-Gruppen, inklusive Strichfolge.
  - Silben-Baukasten (KV, KVK, KVKK) und Schreib-Training.
  - 받침-Check und die 11 zusammengesetzten Vokale.
  - Hör-Kontrast-Drills (Minimalpaare) und Ausspracheregeln mit Audio.

### Klausur
- **Zwischenklausur** (Woche 1–7), **Abschlussklausur** (Woche 1–14) oder **Custom-Klausur** (frei wählbare Themen, 30/60/90 Minuten).
- Aufgaben werden zusammengestellt, abgegeben und ausgewertet; Bewertung in Noten von 1,0 bis 5,0 mit Auswertung im Detail.
- **Tab-Sperre** während der Klausur, damit nicht zwischendurch gewechselt wird.
- Verlauf früherer Klausuren.

## Geschichten
- **Geschichten-Hub** in drei Stufen: Stufe 1 (A1.1, Woche 1–5), Stufe 2 (A1.2, Woche 6–10), Stufe 3 (A1+, Woche 11–14). Insgesamt **18 kuratierte Geschichten**.
- **Interaktiver Reader**
  - Jedes Wort ist antippbar; Popover mit Grundform, Deutsch, Aussprache, Grammatik-Zerlegung und „Ins Wörterbuch“.
  - Markierung nur für noch nicht gelernte Wörter.
  - Optionale Romanisierung und Papier-Lesemodus.
  - Audio satzweise oder als Volltext, auch in 0,75-fach zum Nachsprechen.
  - Deutsche Vollübersetzung erst nach bestandenem Verständnisquiz (3 Fragen, mindestens 2 richtig).
- **Lernbibliothek** mit Filtern für Wörter, Verben, Partikeln, Satzmuster und Grammatikregeln, Suche und Übernahme in die Wiederholung.
- **KI-Geschichten-Generator:** erstellt eine neue Geschichte aus gewählten Wörterbuch-Ordnern und der Stufe. Die Geschichten landen unter „Meine KI-Geschichten“ und lassen sich löschen.

## Sprechen
- **Aussprache-Coach:** Übungen zu Minimalpaaren, Ausspracheregeln und Sätzen mit Referenz-Audio, eigener Aufnahme, Hangul-Vergleich und kurzem Feedback.
- **Szenario-Calls:** kuratierte Gespräche (Alltag/Essen, Uni/Soziales, Unterwegs) nach Niveau A1.1, A1.2 und A2, dazu ein freies Custom-Szenario. Wahl zwischen Höflichkeitsstil -아요/어요 und -습니다.
- **Call-Bildschirm:** Sprachwelle, Rolle, Timer, Stummschalten, Halten-zum-Sprechen (Push-to-Talk) und langsames Tempo.
- **Hilfen:** „Hänge fest / Tipp“-Button und ausblendbare Untertitel mit Klick-Übersetzung.
- **Nachbesprechung:** 2–3 Korrekturen (Gesagt → Natürlicher) und neue Wörter, die ins Wörterbuch übernommen werden können.

## Wörter
- **Ordner** in bis zu drei Ebenen, Markierung „Aktiv lernen“, Ordner-Filter; automatischer Ordner für schwache Wörter.
- **Suche**, Filter nach Tag, Sortierung, Multi-Auswahl (verschieben, Tag setzen, löschen).
- **A1-Starter-Pakete** für einen schnellen Einstieg (248 Wörter); importierbar mit einem Klick.
- **Datei-Scanner:** Wörter aus Fotos oder Dateien übernehmen (mit Gemini oder Offline-OCR), inklusive Dubletten-Hinweisen.
- **Hygiene & Dubletten:** prüft auf Dubletten und typische Fehler (z. B. Tippfehler, Partikel-Reste, fehlende Grundform `-다`) und bietet Korrekturen mit einem Klick an.
- **PDF-Export** der Wortliste.

## Einstellungen
- **Konto:** Anmelden, Cloud-Daten und Konto löschen.
- **Gemini-API-Key:** lokal eingeben; optional im eigenen Konto speichern (Opt-in, 1-Klick löschbar). Der Key wird nie in Sicherungen übertragen.
- **Modell-Check:** 1-Klick-Test der KI-Modelle mit Antwortzeiten und Status.
- **Schreiben & Eingabe:** Schreibhand, Nur-Stift-Modus, Tastatur-Layout DE/EN, Zeichenfeld-Stil (Silbenraster, kariert, liniert, blanko).
- **Darstellung:** Hell, Dunkel oder System; Romanisierung im Reader.
- **Sicherung:** Export und Import von Sicherungen.

## Onboarding
Geführter Start in **7 Schritten**: Willkommen, Konto, Einrichtung (Zeichenfeld, Darstellung), Einstufung (Ganz neu / Hangul lesen / Grundkenntnisse), KI und Stimme (Key und Live-Test), Übungsmodus (Schreiben oder Tippen) und Start-Überblick. Danach werden Starter-Pakete angeboten.

## Labor
- Eigene Seite für Technik-Tests und Einstellungen von Fortgeschrittenen.
- **Modelle:** Router-Status und Circuit Breaker.
- **TTS:** Einstellungen für die Sprachausgabe.
- **Schrift:** Einstellungen für Handschrift und Zeichenfeld.
- **Tastatur:** Einstellungen für die virtuelle Tastatur.
