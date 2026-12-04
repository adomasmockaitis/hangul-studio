# FEATURES – Hangul Studio v2

Nutzerorientierte Übersicht aller **fertigen** Features. Wird nach jeder Phase ergänzt.

## Stand Phase 1 (Fundament, noch ohne Oberfläche)
- **Installierbar** als App (PWA-Manifest + Icon).
- **Datenübernahme aus v1:** v1-JSON-Sicherungen, v1-Sync-Dateien und v1-Konten werden gelesen; nichts geht verloren (Wörter, Ordner, Lernstände, Protokolle, Partikel-Fortschritt).
- **Neue Lernstände** für Kurs-Pfad, Hangul-Werkstatt, Geschichten, Sprechen und Satz-Verlauf werden gespeichert, zwischen Geräten abgeglichen und gesichert.
- **v1 und v2 parallel nutzbar** mit demselben Konto, ohne dass v1 die neuen v2-Daten überschreibt.
- **API-Key sicher:** nie in Sicherungen oder im Sync-Stand; optional im eigenen, geschützten Konto-Dokument (Opt-in, 1-Klick löschbar).
- **Selbstheilende KI:** fällt ein Gemini-Modell aus (überlastet, Limit, abgeschaltet), wird ohne Wartezeit das nächste genutzt; Modell-Check mit Antwortzeiten verfügbar (Oberfläche folgt).
- **Natürliche Stimme** über die TTS-Kette bzw. Live API, Systemstimme als Rückfall; Aufnahmen werden komprimiert zwischengespeichert und im Konto abgeglichen.

*Die Bedienoberfläche (5 Tabs, Übungen, Onboarding) entsteht ab Phase 2.*
