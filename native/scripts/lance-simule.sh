#!/bin/bash
# lance-simule.sh <iphone> <paquet> <journal> <ligne attendue>
# Ouvre l'app dans l'iPhone simulé et attend une ligne de son journal. Le Mac prêté par GitHub peut être très lent, ou refuser
# un premier lancement : 4 essais de 3 minutes, et le journal affiché à chaque échec. L'app reste ouverte ensuite.
I=$1; P=$2; J=$3; LIGNE=$4; PAS=${PAS:-5}
for essai in 1 2 3 4; do
  xcrun simctl terminate "$I" "$P" > /dev/null 2>&1
  : > "$J"
  xcrun simctl launch --console-pty "$I" "$P" >> "$J" 2>&1 &
  L=$!
  for i in $(seq 36); do
    if grep -q "$LIGNE" "$J"; then echo "« $LIGNE » : trouvé à l'essai $essai"; exit 0; fi
    kill -0 $L 2> /dev/null || break
    sleep "$PAS"
  done
  echo "Essai $essai sans « $LIGNE ». Fin du journal :"; tail -25 "$J"
  kill $L 2> /dev/null; sleep "$PAS"
done
echo "ÉCHEC : « $LIGNE » jamais vu"; exit 1
