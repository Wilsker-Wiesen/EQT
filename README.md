# EQT
Lernapp zum Hörverstehen

## Nutzungszählung

Die Schülerversion (https://wilsker-wiesen.github.io/EQT/) zählt anonym, wie oft sie gestartet wird: jeder App-Start zählt einmal,
ohne Cookies, ohne IP-Adresse, ohne Gerätekennung. Gezählt wird nur auf github.io, nie lokal.

- Auswertung: https://nutzung.wilsker-wiesen.workers.dev/statistik
- Eigene Geräte ausnehmen: die Adresse einmal mit `?nicht-zaehlen` öffnen (rückgängig: `?wieder-zaehlen`).

Der Zählschnipsel steht in der veröffentlichten `index.html` (Branch `gh-pages`) im `<head>` direkt nach `<meta charset>`
(App-Kennung `eqt`). Er muss auch in der `index.html` des Arbeitsstands stehen, sonst fehlt er nach der nächsten Veröffentlichung mit
`tools/veroeffentlichen.sh` wieder:

```html
<!-- Anonyme Nutzungszählung: jeder App-Start zählt einmal; keine Cookies, keine IP, keine Geräte-Kennung. Eigene Geräte ausnehmen: Adresse einmal mit ?nicht-zaehlen öffnen (rückgängig: ?wieder-zaehlen). Auswertung: https://nutzung.wilsker-wiesen.workers.dev/statistik -->
<script>(function(){try{var q=location.search,k="nutzung-aus";if(/[?&]nicht-zaehlen/.test(q))localStorage.setItem(k,"1");if(/[?&]wieder-zaehlen/.test(q))localStorage.removeItem(k);if(localStorage.getItem(k)||!/\.github\.io$/.test(location.hostname))return;navigator.sendBeacon("https://nutzung.wilsker-wiesen.workers.dev/z","eqt")}catch(e){}})();</script>
```
