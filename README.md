<div align="center">

# 한 Hangul Studio 2.0

**Koreanisch lernen (A1) – mit Kurs-Pfad, Geschichten aus deinen eigenen Wörtern und Sprech-Calls.**

Eine schlichte Web-App im Apple-Look, die im Browser läuft und sich als App installieren lässt.

**[▶ Jetzt ausprobieren](https://hangul.adomas-mockaitis.de/)**

</div>

---

## Inhalt

- [Was ist neu in 2.0?](#was-ist-neu-in-20)
- [Die fünf Bereiche](#die-fünf-bereiche)
- [Die Gesehen-Regel](#die-gesehen-regel)
- [Erste Schritte](#erste-schritte)
- [Daten, Konto und Datenschutz](#daten-konto-und-datenschutz)
- [Umstieg von Version 1](#umstieg-von-version-1)
- [Technik](#technik)
- [Entwicklung und Veröffentlichung](#entwicklung-und-veröffentlichung)
- [Grenzen und Hinweise](#grenzen-und-hinweise)

---

## Was ist neu in 2.0?

Hangul Studio wurde von Grund auf neu gebaut. Die wichtigsten Neuerungen:

- **Kurs-Pfad und Tages-Workout:** ein A1-Kurs über 14 Wochen (Module 0–9) mit Bronze/Silber/Gold, dazu jeden Tag eine kurze Runde aus Vokabeln, Grammatik und einem Impuls.
- **Geschichten:** 18 kuratierte Geschichten mit antippbaren Wörtern, Audio und Verständnisquiz, dazu KI-Geschichten aus deinen eigenen Wörtern.
- **Sprechen:** Aussprache-Coach und Szenario-Calls (Café, Arzt, Uni …) mit Nachbesprechung.
- **Wiederholung nach FSRS** statt der alten einfachen Logik.
- **Hangul-Studio-Konto** statt Google-Drive-Abgleich: anmelden und alle Geräte bleiben auf demselben Stand.

---

## Die fünf Bereiche

### Heute
- **Tages-Workout** (10–15 Minuten): fällige Vokabeln, schwache Grammatik und ein kurzer Impuls.
- Kurs-Fortschritt, Klausur-Einstieg, häufigste Fehler und 7-Tage-Aktivität.

### Lernen
- **Kurs-Pfad:** 14 Wochen, Module 0–9 mit Lernzielen. Schnelltest „Ich kann das schon“ – ab 80 % gibt es Gold.
- **Freies Üben:**
  - *Vokabeln & Diktat:* neue Wörter in drei Stufen (Vorlage mit Audio → verdeckter Abruf → Lückensatz), Wiederholen, Quiz, Diktat, Verwechslungs-Paare (z. B. 좋다/좋아하다).
  - *Grammatik & Beugung:* Kontrast-Drills, „Finde den Fehler!“, Satzpaare, Mini-Dialoge, Beugungs-Trainer, Übungsblatt als PDF.
  - *Hangul- & Aussprache-Werkstatt:* Buchstaben mit Strichfolge, Silben-Baukasten, 받침-Check, Hör-Kontraste, Ausspracheregeln.
- **Klausur:** Zwischen-, Abschluss- oder eigene Klausur mit Zeitlimit, Note von 1,0 bis 5,0 und Verlauf.

Geschrieben wird per Hand (Finger, Maus oder Stift, mit Handballen-Schutz und „Nur Stift“-Modus) oder über eine eingebaute Hangul-Tastatur (2-Set).

### Geschichten
- **Reader:** Jedes Wort ist antippbar (Grundform, Deutsch, Aussprache, Grammatik-Zerlegung, „Ins Wörterbuch“). Audio satzweise oder komplett, auch langsamer. Die deutsche Übersetzung gibt es nach dem Verständnisquiz.
- **Farben im Reader:** blau = im Wörterbuch, aber noch nicht gelernt; orange = nicht im Wörterbuch.
- **„Nächste Geschichte“:** erzeugt per KI eine neue Geschichte aus deinen gelernten Wörtern in passender Stufe – mit mindestens drei neuen Wörtern, damit du dazulernst.
- **Lernbibliothek** mit Wörtern, Verben, Partikeln, Satzmustern und Grammatikregeln.

### Sprechen
- **Aussprache-Coach:** Referenz-Audio, eigene Aufnahme, Vergleich in Hangul und kurzes Feedback.
- **Szenario-Calls:** Gespräche auf A1.1 bis A2, standardmäßig langsam, mit deinem aktiven Wortschatz. Mit Push-to-Talk, Tipp-Button, Untertiteln und einer Nachbesprechung (Gesagt → Natürlicher).

### Wörter
- Ordner in bis zu drei Ebenen, „Aktiv lernen“ pro Ordner, Suche, Tags, Mehrfachauswahl.
- **A1-Starter-Pakete** (248 Wörter) mit einem Klick.
- **Datei-Scanner:** Wörter aus Fotos, PDFs oder Text übernehmen (mit Gemini oder Offline-Texterkennung), mit Dubletten-Hinweisen.
- **Hygiene-Check** für Tippfehler, Partikel-Reste und fehlende Grundformen; Wortliste als PDF.

---

## Die Gesehen-Regel

Abgefragt wird nur, was du schon einmal gesehen hast. Quiz, Diktat, Wiederholung, Tages-Workout, Klausur, Beugung, KI-Geschichten und Calls nutzen nur Wörter, die du mindestens einmal gelernt oder beantwortet hast. Neue Wörter kommen über **„Neue Wörter lernen“** dazu.

Wörter, die du schon kannst (z. B. aus dem Unterricht), markierst du pro Ordner mit **„Alle als gesehen markieren“**. Jeder Ordner zeigt dafür „Gelernt: X von Y“.

---

## Erste Schritte

### Online nutzen
Öffne **https://hangul.adomas-mockaitis.de/**. Ein kurzes Onboarding in sieben Schritten richtet alles ein und fragt dein Niveau ab. Auf dem iPhone oder iPad kannst du die Seite über „Zum Home-Bildschirm“ wie eine App installieren.

### Gemini-API-Key (optional, empfohlen)
1. Auf [Google AI Studio](https://aistudio.google.com/apikey) einen kostenlosen Key erstellen.
2. Im Onboarding oder unter *Einstellungen* eintragen. Ein Modell-Check zeigt, ob alles läuft.

Ohne Key funktionieren Kurs, Vokabeln, Grammatik, Klausur und die kuratierten Geschichten trotzdem. Den Key brauchen KI-Geschichten, Sprech-Calls, Aussprache-Feedback, KI-Bewertung und der Datei-Scanner mit Gemini.

### Lokal starten

```bash
npm install
npm run dev
```

Dann `http://localhost:5173` öffnen.

---

## Daten, Konto und Datenschutz

- **Ohne Anmeldung** liegt alles lokal im Browser: Wörter, Lernstand, Einstellungen und API-Key.
- **Mit Hangul-Studio-Konto** (Google oder E-Mail) werden Wörter und Lernstände zwischen deinen Geräten abgeglichen. Jede Person sieht nur ihre eigenen Daten. Cloud-Daten und Konto lassen sich in den Einstellungen löschen.
- Der **API-Key** bleibt auf dem Gerät. Nur auf ausdrücklichen Wunsch wird er im eigenen Konto gespeichert; in Sicherungsdateien landet er nie.
- **Sicherung:** Export und Import als Datei unter *Einstellungen*.
- **Was ins Internet geht:** KI-Anfragen gehen mit deinem Key direkt an Google (Gemini). Mit Konto werden deine Daten in Firebase gespeichert. Es gibt keine Werbung, keine Analyse und kein Tracking. Details: [Datenschutz](https://hangul.adomas-mockaitis.de/datenschutz.html).

---

## Umstieg von Version 1

- Die Adresse ist gleich geblieben. Lokale Daten aus v1 übernimmt 2.0 automatisch.
- Wer in v1 mit dem Hangul-Studio-Konto angemeldet war, ist sofort auf dem alten Stand.
- Der **Google-Drive-Abgleich** aus v1 entfällt. Wer ihn genutzt hat, bekommt beim ersten Start einen Hinweis und meldet sich stattdessen beim Konto an.
- v1-Sicherungsdateien lassen sich unter *Einstellungen → Sicherung* importieren.
- Was du in v1 schon geübt hast, zählt als gesehen. Neu importierte Starter-Pakete gelten als noch nicht gelernt.

---

## Technik

- **React 19**, **TypeScript**, **Vite**, **Tailwind CSS v4**, **lucide-react**
- **FSRS** (`ts-fsrs`) für die Wiederholungsplanung
- **Firebase** (Auth + Firestore) für Konto und Abgleich, Regeln in [`firestore.rules`](firestore.rules)
- **Gemini** (Text, Bild, Live-Audio, Sprachausgabe) mit automatischem Modellwechsel bei Limits
- `pdfjs-dist` und `tesseract.js` für den Datei-Scanner, Web Audio und Canvas für Klänge und Zeichenfeld
- PWA mit Manifest, Hash-Routing, Lazy Loading der Bereiche

### Projektstruktur

```text
src/
  App.tsx            Layout, Navigation, Onboarding, „Neu in Hangul Studio“
  store.tsx          globaler Zustand, localStorage, Sync
  account.tsx        Anmeldung und Konto
  views/             Heute, Lernen (Kurs, Üben, Klausur), Geschichten, Sprechen, Wörter, Einstellungen
  components/        Zeichenfeld, Tastatur, Onboarding, WhatsNew, UI-Bausteine
  data/              Kurs, Geschichten, Szenarien, Starter-Pakete
  lib/
    fsrs.ts, selection.ts, seen.ts      Wiederholung, Wortauswahl, Gesehen-Regel
    aiRouter.ts, aiModels.ts            Gemini-Anbindung mit Modellwechsel
    stories/, speaking/, grammar/, exam/  Logik der Bereiche
    firebase.ts, remoteSync.ts, merge*.ts Konto und Abgleich
    releases.ts                         Einträge für „Neu in Hangul Studio“
docs/                Spezifikation, Plan, Architektur, Features, Changelog
```

---

## Entwicklung und Veröffentlichung

```bash
npm run dev         # Entwicklungsserver
npm run typecheck   # TypeScript prüfen
npm test            # Tests (Vitest)
npm run build       # Produktions-Build nach dist/
```

Jeder Push auf `main` startet [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml): Typprüfung, Tests, Build und Veröffentlichung über **GitHub Pages** unter der eigenen Domain. Neue sichtbare Funktionen bekommen einen Eintrag in `src/lib/releases.ts` (siehe [`CLAUDE.md`](CLAUDE.md)).

Version 1 ist in der Git-Historie dieses Repos erhalten (bis zum Commit „Hangul Studio 2.0“).

---

## Grenzen und Hinweise

- Welche Gemini-Modelle verfügbar sind und welche Limits gelten, legt Google fest. Bei Fehlern wechselt die App selbst das Modell; im kostenlosen Kontingent kann es trotzdem zu kurzen Wartezeiten kommen.
- Die KI kann sich irren, besonders bei Handschrift, Aussprache-Feedback und erzeugten Geschichten.
- Die Sprachausgabe und das Mikrofon hängen vom Browser und Gerät ab.
- Die App deckt das Niveau A1 ab; einzelne Sprech-Szenarien gehen bis A2.
