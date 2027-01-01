#!/usr/bin/env bash
# Copie l'app web dans native/www : c'est ce dossier qu'embarque l'application native.
# Le service worker, le Worker Cloudflare et les fichiers de dépôt n'y sont pas : l'app native n'en a pas besoin.
set -euo pipefail
cd "$(dirname "$0")/../.."
W="${CARAT_WWW:-native/www}"          # les tests fabriquent le paquet dans un dossier à eux
rm -rf "$W" && mkdir -p "$W"
cp index.html manifest.webmanifest icon.svg confidentialite.html assistance.html "$W/"
cp -R css js "$W/"
cp -R fonts 3d images sons "$W/"
cp icon-192.png icon-512.png icon-maskable-512.png apple-touch-icon.png "$W/"
# Tout ce que l'app web garde hors ligne (liste de sw.js) doit être dans le paquet : un oubli arrête la fabrication.
manque=0
for f in $(sed -n '/^const ASSETS/,/\]/p' sw.js | grep -o '"[^"]*"' | tr -d '"' | sed 's|^\./||'); do
  [ -z "$f" ] || [ -e "$W/$f" ] || { echo "ABSENT du paquet : $f" >&2; manque=1; }
done
for id in $(sed -n '/const VUE3D_EXERCICES = \[/,/\];/p' js/vue3d.js | grep -o '"[^"]*"' | tr -d '"'); do
  [ -e "$W/3d/ex/$id.glb" ] || { echo "ABSENT du paquet : 3D de $id" >&2; manque=1; }
done
[ $manque -eq 0 ]
echo "native/www prêt ($(find "$W" -type f | wc -l) fichiers)"
