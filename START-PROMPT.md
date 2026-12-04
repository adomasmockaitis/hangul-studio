# Kickoff-Prompt für Claude Code – Hangul Studio v2

Lies bitte zuerst vollständig diese beiden Dateien im Projekt:
1. `docs/SPEC-v3.md` (verbindliche Produkt-, Didaktik-, UX- und Technik-Spezifikation)
2. `docs/IMPLEMENTATION-PLAN.md` (Phasenplan von Phase 0 bis Phase 9)

### Wichtige Rahmenbedingungen (bitte strikt einhalten)

1. **Clean-Room & Backup:**
   - Wir bauen **Hangul Studio v2** komplett sauber in einem **neuen Ordner** (`hangul-studio-v2/`) neben dem bisherigen v1-Ordner.
   - **Fasse im alten v1-Ordner niemals eine Datei schreibend an** – er bleibt als unverändertes Backup und reine Code-Referenz liegen.
   - Lege für die Entwicklung ein neues GitHub-Repo (`hangul-studio-v2`) an (oder melde dich kurz, falls du meine Bestätigung für GitHub/Remote brauchst).

2. **KI-Modelle selbst live testen (keine Annahmen!):**
   - Die Verfügbarkeit und Rate-Limits der Gemini Free API ändern sich ständig – ich habe die neuen Modelle noch nicht selbst durchgetestet.
   - Prüfe in **Phase 0.3** bitte **selbst aktiv** per `models.list` (Key nur über Header `x-goog-api-key`) und kleinen Probe-Anfragen, welche Modelle aktuell für Text, Vision, Live-Audio, Transcribe und TTS zuverlässig erreichbar sind, und dokumentiere das echte Testergebnis in `docs/PROGRESS.md`, bevor du `src/lib/aiModels.ts` aufbaust.

3. **Sub-Agents mutig & effizient einsetzen:**
   - Nutze aktiv Sub-Agents, um Tokens zu sparen und sauber voranzukommen – sei dabei nicht schüchtern!
   - Du darfst sowohl **`agy`** (Google-AI-Pro-Kontingent gemäß meinen globalen Regeln, vor größeren Läufen `/usage` prüfen) **als auch native Claude-Subagents (`Haiku` / `Sonnet`)** flexibel einsetzen – je nachdem, ob ein großer abgegrenzter Block besser über `agy` läuft oder ein lokaler Schritt/Datei-Abgleich schneller über `Haiku`/`Sonnet` geht.
   - Wo Module getrennte Dateien betreffen, starte Sub-Agents gerne parallel.
   - Prüfe nach jedem Sub-Agent-Lauf das Ergebnis selbst deterministisch (`git diff --stat`, `npm run typecheck`, `npm test`, `npm run build`).

4. **Living Docs immer aktuell halten:**
   - Pflege ab Phase 0 durchgängig den `docs/`-Ordner:
     - `docs/IMPLEMENTATION-PLAN.md` (Aufgaben laufend abhaken: `[ ]` → `[/]` → `[x]`)
     - `docs/PROGRESS.md` (aktueller Stand, Testergebnisse, nächster Schritt, Blocker)
     - `docs/ARCHITECTURE.md` (Struktur, Datenmodell v2→v3, KI-Routing, Sync)
     - `docs/FEATURES.md` (Übersicht aller implementierten Features)
     - `docs/CHANGELOG.md` (chronologisches Änderungsprotokoll)
   - Delegiere routinemäßige Doku-Updates gerne an `Haiku` oder `agy` (`gemini-4-hydrogen-low`), statt Haupt-Kontext dafür zu verschwenden.

5. **Phasenweise arbeiten & Rückfragen bei echten Entscheidungen:**
   - Starte jetzt mit **Phase 0** (Clean-Room-Ordner, v1-Audit, Live-Test der Gemini-Modelle, Basis-Setup & Living Docs).
   - Wenn dir der Pfad zum alten v1-Ordner fehlt oder du für GitHub/Firebase eine Entscheidung brauchst, frag mich kurz vorab – ansonsten leg direkt mit Phase 0 los und gib mir am Ende von Phase 0 einen kompakten Statusbericht mit den realen Modell-Testergebnissen, bevor du in Phase 1 weiterziehst.