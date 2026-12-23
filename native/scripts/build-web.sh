#!/usr/bin/env bash
# Copie l'app web dans native/www : c'est ce dossier qu'embarque l'application native.
# Le service worker, le Worker Cloudflare et les fichiers de dépôt n'y sont pas : l'app native n'en a pas besoin.
set -euo pipefail
cd "$(dirname "$0")/../.."
rm -rf native/www && mkdir -p native/www
cp index.html manifest.webmanifest icon.svg confidentialite.html native/www/
cp -R css js native/www/
cp -R fonts 3d native/www/
cp icon-192.png icon-512.png icon-maskable-512.png apple-touch-icon.png native/www/
# Tout ce que l'app web garde hors ligne (liste de sw.js) doit être dans le paquet : un oubli arrête la fabrication.
manque=0
for f in $(sed -n '/^const ASSETS/,/\]/p' sw.js | grep -o '"[^"]*"' | tr -d '"' | sed 's|^\./||'); do
  [ -z "$f" ] || [ -e "native/www/$f" ] || { echo "ABSENT du paquet : $f" >&2; manque=1; }
done
for id in $(sed -n '/const VUE3D_EXERCICES = \[/,/\];/p' js/vue3d.js | grep -o '"[^"]*"' | tr -d '"'); do
  [ -e "native/www/3d/ex/$id.glb" ] || { echo "ABSENT du paquet : 3D de $id" >&2; manque=1; }
done
[ $manque -eq 0 ]
echo "native/www prêt ($(find native/www -type f | wc -l) fichiers)"
