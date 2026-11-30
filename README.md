# EQT

Lernapp zum Hörverstehen Französisch (Gymnasium NRW, Klassen 7–10, angelehnt an die Themen von *Découvertes*).
Alle Inhalte im Repository sind selbst geschrieben; Audio per Sprachsynthese. Kein Konto, kein Server, keine Datenerhebung.

## Aufgaben

Eine Datei pro Höraufgabe: `inhalt/aufgaben/band-N/<id>.json`, Schema in `src/daten/schema.ts`.
Die Reihenfolge der Einheiten je Lernjahr steht in `inhalt/einheiten.json`.
Neue Aufgabe = neue Datei, keine Codeänderung.

Formate: `qcm`, `qcm_multi`, `vrai_faux`, `zuordnung`, `luecke_auswahl`, `luecke_eingabe`, `stichwort` und
`gemischt` (lange Aufgabe: jede Frage mit eigenem `typ`, Zwischenüberschriften über `abschnitt`).

Bilder: `public/bilder/…` (klein, .webp/.jpg/.png/.svg), als `bilder` je Option oder `bild` je Ziel.
Jedes Bild braucht einen Nachweis in `inhalt/bilder.json` (Quelle, Urheber, Lizenz); sonst lehnt `npm run pruefen` ab.
Nur freie Lizenzen, nie Bilder aus Verlagsmaterial.

Status: `entwurf` (nur Vorschau) → `freigegeben` (in der App) · `gesperrt` (nie sichtbar, mit `sperrgrund`).

```bash
npm run pruefen   # lehnt fehlerhafte Aufgabendateien ab (Exit 1)
npm test
./tools/veroeffentlichen.sh   # Schülerversion auf GitHub Pages
```

Schülerversion: https://wilsker-wiesen.github.io/EQT/

Klett-Material gehört nie in dieses Repository. Es kann nur lokal als Paket importiert werden.
