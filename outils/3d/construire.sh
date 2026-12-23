#!/usr/bin/env bash
# Fabrique tout ce qui touche à la 3D. L'app, elle, n'a toujours pas d'étape de construction :
# les fichiers produits (js/vue3d-moteur.js, 3d/mannequin.glb, 3d/*.mp4) sont dans le dépôt.
# usage : construire.sh moteur | corps | peau | modele | videos      (MPFB = dossier du corps de base, PY = python avec bpy, numpy, scipy, pillow)
set -e; ICI="$(cd "$(dirname "$0")" && pwd)"; RACINE="$ICI/../.."; TMP="${TMP3D:-$ICI/.travail}"; PY="${PY:-python3}"; mkdir -p "$TMP"
case "$1" in
  moteur) cd "$TMP"; [ -d node_modules/three ] || { npm init -y >/dev/null; npm i --silent three@0.188.0 esbuild@0.28.2; }
    NODE_PATH="$TMP/node_modules" ./node_modules/.bin/esbuild "$ICI/visionneuse.src.js" --bundle --minify --format=iife --target=safari15 --legal-comments=inline --outfile="$RACINE/js/vue3d-moteur.js" ;;
  corps) "$PY" "$ICI/humain.py" "$MPFB" "$TMP/corps.npz" ;;
  peau) "$PY" "$ICI/peau.py" "$TMP/corps.npz" ;;
  modele) [ -f "$TMP/corps.npz" ] || bash "$ICI/construire.sh" corps; "$PY" "$ICI/exporter.py" "$TMP/corps.npz" ;;
  videos) cd "$TMP"; [ -f corps.npz ] || bash "$ICI/construire.sh" corps
    for e in ${2:-developpe-couche-barre souleve-de-terre curl-barre}; do "$PY" "$ICI/rendu.py" corps.npz $e images 720 14; bash "$ICI/construire.sh" encoder $e; done ;;
  encoder) cd "$TMP"   # H.264 lisible partout, démarrage immédiat ; la première image sert d'affiche
    ffmpeg -loglevel error -y -framerate 24 -i "images/$2-%04d.png" -filter_complex "color=white:s=720x720:r=24[f];[f][0]overlay=shortest=1" -c:v libx264 -crf 23 -preset slow -pix_fmt yuv420p -movflags +faststart -an "$RACINE/3d/$2.mp4"
    ffmpeg -loglevel error -y -i "images/$2-0000.png" -filter_complex "color=white:s=720x720[f];[f][0]overlay" -frames:v 1 -q:v 4 "$RACINE/3d/$2.jpg" ;;
  *) echo "moteur | corps | peau | modele | videos [exercice] | encoder exercice" ;;
esac
