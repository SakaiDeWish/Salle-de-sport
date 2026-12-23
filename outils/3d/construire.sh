#!/usr/bin/env bash
# Fabrique tout ce qui touche à la 3D. L'app, elle, n'a toujours pas d'étape de construction :
# les fichiers produits (js/vue3d-moteur.js, 3d/mannequin.glb, 3d/*.mp4) sont dans le dépôt.
# usage : construire.sh moteur | modele | videos      (PY = python avec bpy, numpy, scipy, scikit-image, fast-simplification)
set -e; ICI="$(cd "$(dirname "$0")" && pwd)"; RACINE="$ICI/../.."; TMP="${TMP3D:-$ICI/.travail}"; PY="${PY:-python3}"; mkdir -p "$TMP"
case "$1" in
  moteur) cd "$TMP"; [ -d node_modules/three ] || { npm init -y >/dev/null; npm i --silent three@0.188.0 esbuild@0.28.2; }
    NODE_PATH="$TMP/node_modules" ./node_modules/.bin/esbuild "$ICI/visionneuse.src.js" --bundle --minify --format=iife --target=safari15 --legal-comments=inline --outfile="$RACINE/js/vue3d-moteur.js" ;;
  modele) "$PY" "$ICI/exporter.py" ;;
  videos) cd "$TMP"; [ -f corps.npz ] || "$PY" -c "import sys; sys.path.insert(0,'$ICI'); import numpy as np, corps as C; np.savez('corps.npz', **C.complet(.0042))"
    for e in ${2:-developpe-couche-barre souleve-de-terre curl-barre}; do "$PY" "$ICI/rendu.py" corps.npz $e images 720 14; bash "$ICI/construire.sh" encoder $e; done ;;
  encoder) cd "$TMP"   # H.264 lisible partout, démarrage immédiat ; la première image sert d'affiche
    ffmpeg -loglevel error -y -framerate 24 -i "images/$2-%04d.png" -c:v libx264 -crf 23 -preset slow -pix_fmt yuv420p -movflags +faststart -an "$RACINE/3d/$2.mp4"
    ffmpeg -loglevel error -y -i "images/$2-0000.png" -q:v 4 "$RACINE/3d/$2.jpg" ;;
  *) echo "moteur | modele | videos [exercice] | encoder exercice" ;;
esac
