# Tests de bout en bout

Des scripts Playwright pilotent l'app dans Chromium (390 × 844, comme un téléphone) et vérifient les parcours :
séance et pavé, repos, programmes en dossiers, alternatives et super sets, comparatif de fin de séance, premium,
robustesse face à un stockage abîmé (`fz1`), fenêtres et focus (`af1`), débordements par thème et largeur (`mx1`), textes suspects (`tx1`).

```bash
cd tests
npm install playwright-core            # une fois
export CHROME=/chemin/vers/chromium    # si besoin
bash lancer.sh                         # tout lancer ; ou : bash lancer.sh t8 rc1
```
Les captures éventuelles sont écrites dans `tests/sortie/` (ignoré par git).

`COQUE=1 bash lancer.sh` rejoue toute la suite comme dans l'app installée sur iPhone : c'est `<body>` qui défile, pas le document
(voir `js/coque.js`). `coque1` vérifie ce montage : document jamais défilé, barre du bas immobile, `scrollTo` et `scrollY` redirigés.

Le club à plusieurs (`cl3.js`) et ses règles (`serveur/regles.js`) demandent un Postgres local : variables `PGHOST`, `PGPORT`, `PGUSER`. Sans lui, `cl3.js` se passe tout seul.
