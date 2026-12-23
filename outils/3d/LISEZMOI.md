# Mannequin 3D des exercices

Un seul mannequin et un seul jeu de mouvements, deux rendus : en direct dans l'app (three.js) et en vidéo (Blender).
Tout est fabriqué par ces scripts : aucun modèle acheté ou téléchargé, donc aucune licence de modèle à gérer.

| Fichier | Rôle |
|---|---|
| `corps.py` | Forme du corps (os et muscles), zones musculaires, squelette, poids de peau |
| `mouvements.py` | Un exercice = une fonction de l'avancement (0 → 1) + durée, phases, muscles, caméra |
| `materiel.py` | Barres, disques, banc |
| `exporter.py` | Écrit `3d/mannequin.glb` (option 3D en direct) |
| `rendu.py` | Calcule les images des vidéos (option vidéo) |
| `visionneuse.src.js` | Source du moteur ; le fichier servi est `js/vue3d-moteur.js` |
| `construire.sh` | `moteur`, `modele` ou `videos [exercice]` |

Python : `pip install bpy numpy scipy scikit-image fast-simplification`. Passer son chemin dans `PY`.

## Ajouter un exercice

1. Écrire sa fonction dans `mouvements.py` (reprendre angles et phases de `js/motion-ex.js`, ajouter la profondeur : prise, écart des pieds, coudes) et l'inscrire dans `EXERCICES`.
2. `construire.sh modele`, puis au besoin `construire.sh videos <exercice>`.
3. Ajouter l'identifiant à `VUE3D_EXERCICES` dans `js/vue3d.js`.

three.js est sous licence MIT (mention gardée dans le fichier). Blender n'impose rien sur les images produites.
