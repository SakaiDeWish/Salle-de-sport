#!/bin/bash
# verrouille-simule.sh <iphone> <capture avant> <capture verrouillée>
# Verrouille l'iPhone simulé puis rallume son écran. Le simulateur met parfois du temps à écouter le clavier : on appuie de nouveau
# tant que l'écran n'a pas changé, et on ne rallume qu'ensuite (rallumer un iPhone resté ouvert mène à l'accueil, pas à l'écran verrouillé).
I=$1; AVANT=$2; APRES=$3; PAS=${PAS:-3}; T=$(mktemp -d)
touche() { osascript -e 'tell application "Simulator" to activate' -e 'delay 1' -e "tell application \"System Events\" to keystroke $1" || echo "clavier refusé"; }
petite() { sips -Z 60 -s format bmp "$1" --out "$2" > /dev/null 2>&1; }
petite "$AVANT" "$T/avant.bmp" || { echo "ÉCHEC : capture de départ illisible"; exit 1; }
for essai in 1 2 3 4 5 6; do
  touche '"l" using command down'; sleep "$PAS"
  rm -f "$T/ecran.png"; xcrun simctl io "$I" screenshot "$T/ecran.png" > /dev/null 2>&1; petite "$T/ecran.png" "$T/ecran.bmp" || continue
  # L'heure et le chrono changent seuls : il faut un quart de l'image.
  n=$(cmp -l "$T/avant.bmp" "$T/ecran.bmp" 2> /dev/null | wc -l); t=$(wc -c < "$T/avant.bmp")
  if [ $((n * 4)) -gt "$t" ]; then
    touche '"h" using {command down, shift down}'; sleep "$PAS"
    xcrun simctl io "$I" screenshot "$APRES" > /dev/null 2>&1
    echo "ÉCRAN verrouillé à l'essai $essai"; exit 0
  fi
done
xcrun simctl io "$I" screenshot "$APRES" > /dev/null 2>&1
echo "ÉCHEC : l'écran ne se verrouille pas"; exit 1
