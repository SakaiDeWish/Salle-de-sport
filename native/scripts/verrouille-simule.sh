#!/bin/bash
# verrouille-simule.sh <iphone> <capture de l'écran ouvert> <capture verrouillée>
# Amène l'iPhone simulé sur son écran verrouillé et allumé, puis le photographie. Le simulateur met parfois du temps à écouter le
# clavier, et le bouton latéral éteint ou allume selon le cas : on regarde l'écran après chaque appui, et on s'arrête quand il est bon.
# Jamais le bouton d'accueil en premier : sur un écran verrouillé déjà allumé, il rouvre l'iPhone.
I=$1; OUVERT=$2; SORTIE=$3; PAS=${PAS:-3}; T=$(mktemp -d)
touche() { osascript -e 'tell application "Simulator" to activate' -e 'delay 1' -e "tell application \"System Events\" to keystroke $1" || echo "clavier refusé"; sleep "$PAS"; }
petite() { sips -Z 60 -s format bmp "$1" --out "$2" > /dev/null 2>&1; }
regarde() {  # ouvert, sombre ou bon
  rm -f "$T/e.png" "$T/e.bmp"; xcrun simctl io "$I" screenshot "$T/e.png" > /dev/null 2>&1; petite "$T/e.png" "$T/e.bmp" || { ETAT=sombre; return; }
  ETAT=$(python3 - "$T/ouvert.bmp" "$T/e.bmp" <<'PY'
import struct, sys
def pixels(nom):
    d = open(nom, "rb").read(); debut, = struct.unpack_from("<I", d, 10); l, h, _, bits = struct.unpack_from("<iiHH", d, 18)
    o, ligne = bits // 8, (l * bits + 31) // 32 * 4
    return [d[debut + y * ligne + x * o + c] for y in range(abs(h)) for x in range(l) for c in range(3)]
a, b = pixels(sys.argv[1]), pixels(sys.argv[2])
autre = sum(abs(x - y) > 24 for x, y in zip(a, b)) / len(b); clair = sum(y > 64 for y in b) / len(b)
print(f"autre {autre:.2f}, clair {clair:.2f}", file=sys.stderr)
# L'heure et le chrono changent seuls : un autre écran, c'est au moins un quart de l'image.
# L'écran toujours allumé d'un iPhone Pro, assombri, convient : le bandeau s'y lit (0,25 de clair).
print("ouvert" if autre < .25 else "sombre" if clair < .1 else "bon")
PY
)
}
petite "$OUVERT" "$T/ouvert.bmp" || { echo "ÉCHEC : capture de départ illisible"; exit 1; }
regarde
for essai in 1 2 3 4 5 6 7 8; do
  [ $ETAT = bon ] && break
  # Toujours sombre après deux appuis : le bouton d'accueil allume aussi l'écran.
  if [ $ETAT = sombre ] && [ $((essai % 3)) = 0 ]; then touche '"h" using {command down, shift down}'; else touche '"l" using command down'; fi
  regarde; echo "appui $essai : écran $ETAT"
done
[ -f "$T/e.png" ] && cp "$T/e.png" "$SORTIE"
if [ $ETAT = bon ]; then echo "ÉCRAN verrouillé et allumé"; else echo "ÉCHEC : écran $ETAT"; exit 1; fi
