# EQT

Lernapp zum Hörverstehen Französisch (Gymnasium NRW, Klassen 7–10, angelehnt an die Themen von *Découvertes*).
Alle Inhalte im Repository sind selbst geschrieben; Audio per Sprachsynthese. Kein Konto; nur eine anonyme Zählung der App-Starts (ohne Cookies, IP-Adresse oder Gerätekennung, Auswertung: https://nutzung.wilsker-wiesen.workers.dev/statistik).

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

## Lernjahr und Schwierigkeit

Beim ersten Start muss man das Lernjahr anklicken. Die App zeigt dann nur Aufgaben aus diesem Lernjahr.
Darin wählt man `facile`, `moyen` oder `difficile`; darunter steht klein das GER-Niveau.

| Lernjahr | facile | moyen | difficile |
|---|---|---|---|
| 1 | A1 | A1+ | A2 |
| 2 | A1+ | A2 | A2+ |
| 3 | A2 | A2+ | B1 |
| 4 | A2+ | B1 | B1+ |

`difficile` zeigt alle Aufgaben des Jahres, `moyen` die leichten und mittleren, `facile` nur die leichten.
Das Prüfskript lehnt Aufgaben ab, deren Niveau nicht zu ihrem Lernjahr passt (z. B. A1 in Lernjahr 3).

## Lesen vor dem Hören

- **Üben:** Zuerst stehen nur die Fragen da. Erst mit „Fertig gelesen – hören“ erscheint der Player.
- **Défi:** Lesezeit wie in der Klassenarbeit, mindestens 10 s je Frage (höchstens 5 Minuten).
  Mit „Fertig gelesen – hören“ kann man sie abkürzen.

## Unités, Plateaus und Modules

Eingestellt werden nur Unités. Plateaus und Modules zählen zur vorangehenden Unité
(Band 3: Plateau 1 → Unité 2, Plateau 2 und Modules → Unité 5). Sie werden mit ihr freigeschaltet
und in der Übersicht unter ihr aufgeführt; die Karte nennt dann z. B. „Plateau 1“.
