# MIGRATION & GO-LIVE – Hangul Studio v2

**Live seit 10.12.2026** unter hangul.adomas-mockaitis.de (Repo `hangul-studio`, öffentlich).

Stand: 04.12.2026. Grundlage: `docs/SPEC-v3.md` Abschnitt 2.1 (Ordner- & Repository-Strategie). Die Schritte werden gemeinsam mit dem Nutzer ausgeführt. Alles, was das Live-Repository oder die Firebase-Konsole verändert, erst nach Abnahme.

## Voraussetzungen
- [ ] Phase 9.1 (Sync-/Backup-Test mit echtem v1-Backup) abgeschlossen.
- [ ] Phase 9.2 (Geräte-Test: iPhone, iPad mit Stift, Desktop) abgeschlossen.
- [ ] Phase 9.3 Barrierefreiheits-Review abgeschlossen.
- [x] Gate grün: `npm run typecheck`, `npm test`, `npm run build`.

## 1. Entwicklungs-Repository
- [x] GitHub-Repository `hangul-studio-v2` anlegen. *(04.12., privat; seit 10.12. archiviert)*
- [x] Lokales Repository (Branch `main`) mit dem Remote verbinden und pushen. *(zeigt seit 10.12. auf `hangul-studio`)*

## 2. Firebase
- [x] `firestore.rules` in der Firebase-Konsole veröffentlichen. *(04.12.)*
- [x] Platzhalter `ENTWICKLER_UID` in `firestore.rules` durch die eigene UID ersetzen, bevor veröffentlicht wird.
- [x] Kontrolle: Ohne Veröffentlichung schlagen v3-Sync und Key-Sync mit „permission denied“ fehl. Nach der Veröffentlichung müssen beide funktionieren.

## 3. Test mit echtem Konto
- [x] Mit dem eigenen Konto anmelden und die vorhandenen v1-Daten laden. *(04.12., 327 Wörter; Sync-Schleife behoben)*
- [ ] Prüfen: v3-Blöcke landen in `chunksV3` (plus `meta/v3`), der v1-Kern bleibt in `chunks`.
- [ ] Parallelbetrieb prüfen: v1 und v2 mit demselben Konto, keine Datenverluste auf beiden Seiten.

## 4. Datenübernahme
- [ ] Echtes v1-JSON-Backup in v2 importieren; Wortzahl und Ordner mit v1 vergleichen.
- [ ] Dubletten-Hinweise und Hygiene-Vorschläge prüfen (keine doppelten Wörter, `도사관` als Vorschlag erkannt).

## 5. Gerätetests
- [ ] iPhone: Hochformat und Querformat, Handballen-Schutz, „Nur Stift“-Modus.
- [ ] iPad mit Apple Pencil: Stift-Eingabe, Schreibhand, Querformat.
- [ ] Desktop: Maus, Tastatur-Layout DE/EN.
- [ ] Mit echtem Gemini-Key: Live-Call, Aussprache-Coach (Mikrofon), KI-Geschichten-Generator, KI-Klausurbewertung, Datei-Scanner.

## 6. v1 archivieren
- [x] v1-Stand sichern, bevor v2 gepusht wird. *(10.12.: privates Repo `hangul-studio-v1-archive`, Branch `main` + Tag `v1-final` = 105740c; die v1-Historie bleibt zusätzlich im Live-Repo unter dem Merge-Commit)*
- [x] Kontrolle: Tag oder Branch vorhanden und auf dem v1-Stand (`git log`).

## 7. v2 ins Live-Repository
- [x] v2-Stand in das bestehende Live-Repository pushen. *(10.12.: Merge-Commit `ac8b518` „Hangul Studio 2.0“ ohne Force-Push, v2-Historie als zweiter Elternteil)*
- [x] Custom Domain, GitHub Pages und autorisierte Firebase-Auth-Domains bleiben unverändert; prüfen. *(Deploy-Run erfolgreich, Domain liefert v2, HTTPS/Zertifikat ok)*
- [ ] Nach dem Deployment im Live-Betrieb prüfen: Anmeldung, Sync, Vokabel-Übung, Geschichte, Klausur-Start.

## 8. Rollback-Plan
- [ ] Bei schweren Fehlern: v1-Stand aus `hangul-studio-v1-archive` (Tag `v1-final`) als neuen Commit ins Live-Repo bringen (z. B. `git revert -m 1 ac8b518`) und die Veröffentlichung (GitHub Pages) wieder auf v1 stellen.
- [ ] Datenseitig ist kein Rollback nötig: v1 nutzt den Kern in `chunks` unverändert weiter, `chunksV3` kennt v1 nicht.
- [ ] Lokale Daten bleiben erhalten: IndexedDB-Name und v1-Schlüssel sind unverändert (E7 in `PROGRESS.md`).
- [ ] Vor dem Go-Live sichern: lokales v1-JSON-Backup und ein Export der Firestore-Daten über die Firebase-Konsole.
- [ ] Die erweiterten Firestore-Regeln müssen bei einem Rollback nicht zurückgenommen werden. Vorher prüfen, dass v1-Schreibzugriffe auf `chunks` nach diesen Regeln weiterhin erlaubt sind.
