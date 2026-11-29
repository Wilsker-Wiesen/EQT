#!/bin/sh
# Baut die Schülerversion und veröffentlicht sie auf GitHub Pages (Branch gh-pages).
# Nur freigegebene, eigene Aufgaben; der Build bricht ab, wenn das Prüfskript etwas ablehnt.
set -eu
cd "$(dirname "$0")/.."

npm run build

# Sicherheitsnetz: nichts von Klett oder sesam im Build
if grep -rliE 'sesam|ECE5000|"audioquelle": ?"klett"' dist >/dev/null; then
  echo "Abbruch: Klett- oder sesam-Bezug im Build gefunden." >&2
  exit 1
fi

REMOTE=$(git remote get-url origin)
STAND=$(git rev-parse --short HEAD)
TMP=$(mktemp -d)
cp -R dist/. "$TMP"
touch "$TMP/.nojekyll"
cd "$TMP"
git init -q -b gh-pages
git add -A
git -c user.name="$(git -C "$OLDPWD" config user.name)" -c user.email="$(git -C "$OLDPWD" config user.email)" \
  commit -qm "Veröffentlichung von $STAND"
git push -qf "$REMOTE" gh-pages
cd - >/dev/null
rm -rf "$TMP"
echo "Veröffentlicht: Stand $STAND"
