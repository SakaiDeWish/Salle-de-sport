# Mannequin 3D des exercices

Un seul mannequin et un seul jeu de mouvements, deux rendus : en direct dans l'app (three.js) et en vidéo (Blender).

Le corps part du modèle humain libre de MakeHuman / MPFB, sous licence **CC0** (domaine public) : usage commercial permis, sans mention obligatoire.
Style : planche d'anatomie. Corps blanc dessiné au crayon, fibres visibles, muscle visé en orange, fond blanc, dans tous les thèmes.
Morphologie, mains (fermées, ou à plat pour les pompes et les planches), relief des muscles, short, dessin de la peau, zones et mouvements sont ajoutés par ces scripts. Le matériel est entièrement maison.

| Fichier | Rôle |
|---|---|
| `humain.py` | Le corps : modèle de base, morphologie (`MORPHO`, `K` = masse), poings, relief, tenue. Écrit `corps.npz` et `squelette.json` |
| `appuis.json` | Contour de chaque os et des paumes, écrit par `humain.py` : sert à poser le corps au sol sans maillage |
| `corps.py` | Atlas des muscles : dit à quel muscle appartient chaque point du corps |
| `peau.py` | Dessine la texture de peau d'après l'atlas : `3d/peau.webp` (encre) et `3d/zones.png` (muscle, tendon, ton). Partagée par les deux rendus |
| `mouvements.py` | Un exercice = une fonction de l'avancement (0 → 1) + durée, phases, muscles, caméra |
| `materiel.py` | Barres, disques, banc |
| `exporter.py` | Écrit `3d/mannequin.glb` (option 3D en direct) |
| `rendu.py` | Calcule les images des vidéos (option vidéo) |
| `visionneuse.src.js` | Source du moteur ; le fichier servi est `js/vue3d-moteur.js` |
| `construire.sh` | `moteur`, `corps`, `peau`, `modele` ou `videos [exercice]` |

Python : `pip install bpy numpy scipy pillow`. Passer son chemin dans `PY`.
Corps de base : décompresser le paquet pip `anny` (`pip download --no-deps anny`) et passer son dossier `anny/data/mpfb2` dans `MPFB`.

## Ajouter un exercice

1. Écrire sa fonction dans `mouvements.py` (reprendre angles et phases de `js/motion-ex.js`, ajouter la profondeur : prise, écart des pieds, coudes) et l'inscrire dans `EXERCICES`.
2. `construire.sh modele`, puis au besoin `construire.sh videos <exercice>`.
3. Ajouter l'identifiant à `VUE3D_EXERCICES` dans `js/vue3d.js`.

three.js est sous licence MIT (mention gardée dans le fichier). Blender n'impose rien sur les images produites.

## Visage

`humain.py` lit la variable `VISAGE` : `sans` (par défaut, celle de l'app : tête lisse de mannequin, sans cheveux) ou `neutre` (traits sobres et marqués, cheveux ras). `SORTIE3D=<dossier>` fait écrire `peau.py` et `exporter.py` ailleurs que dans `3d/`, pour comparer sans toucher à l'app.

## Variantes de tête et de corps

`humain.py` lit `TETE` (`oeuf` par défaut, voir `TETES`) et `CORPS` (`enrobe-2` par défaut, voir `CORPS`). Avec `SORTIE3D=<dossier>` et `SQUELETTE=<fichier.json>`, on fabrique une variante à part, sans toucher à l'app.

## Ajouter une machine

Les pièces fixes et mobiles sont dans `materiel.py` (`DECORS`), le geste dans `mouvements.py`. Un geste rend, pour chaque pièce mobile, sa position, sa rotation et, pour un câble, sa longueur. Une pièce dont le nom commence par `machine`, `charge` ou `cable-arriere` s'efface quand elle passe devant le mannequin (vue de face). Le fond est foncé dans les thèmes sombres, blanc dans les autres (`sombre` dans `Vue3D.monter`).

`python controle.py corps.npz [exercice…]` vérifie chaque geste : prise dans les poings, matériel qui ne traverse pas le corps, semelles au sol, coudes sans à-coup. À lancer avant toute publication.

## Fichiers produits

`3d/mannequin.glb` : le corps et son squelette. `3d/ex/<exercice>.glb` : le matériel et le mouvement d'un seul exercice, téléchargés à l'ouverture. `python exporter.py - squat-barre` ne refait que cet exercice.

## Mains à plat

Le mannequin a deux formes de main : le poing (par défaut) et la main ouverte, rangée dans `mannequin.glb` comme cible de déformation.
Un exercice la demande avec `mains=1` dans `mouvements.py`. Pour refaire ces mains sans refaire le corps : `python humain.py <mpfb2> corps.npz mains`.
