# Recalibrage de la coque PC (13/12/2026)

Branche `feat/seance-reprise`. Fichiers : `css/pc.css`, `css/parcours.css`, `index.html` (espace avant chaque `<br>` des titres).

## Fait
- Échelle : la racine passe à 17 px dès 1500 px de large, 18 px dès 1900, 20 px dès 2400 (le CSS est presque tout en rem). Menu et gouttière en rem.
- Titres de page sur une ligne (`br` masqué sur PC), environ 50 px gagnés par page.
- Séance : la séance recommandée passe en premier, « séance libre » devient un bouton secondaire, outils rapides sous l'historique (colonne de droite).
- Séance en direct : `top: 70px` de l'en-tête collant décalait l'en-tête de 32 px et recouvrait l'échauffement (défaut déjà présent avant). Corrigé : `top: 12px`.
- Suivi : volume par muscle sur toute la largeur (silhouettes à gauche, jauges à droite), quatre petits blocs en 2 x 2 dessous. Plus de trou de 250 px à droite.
- Nutrition : besoins calculés, le questionnaire devient un bandeau et le résultat prend deux colonnes (plus de colonne gauche vide).
- Programme : noms d'exercices en texte normal, soulignés au survol seulement ; cartes du bas alignées.
- Accueil : constellation de la semaine plus basse (8,75 rem), la page tient dans 900 px de haut à 1440.
- Bibliothèque : filtres 17 rem, cartes 13 rem mini.
- Parcours : bouton « Suivant » à largeur de bouton sur grand écran.

## Vérifié
Captures à 1100, 1280, 1440, 1536, 1920, 2560 px : aucun débordement horizontal, aucune erreur JS. Données de test : programme de 4 jours, 8 séances, 10 pesées.

## Ajouts de la même branche
- Bibliothèque paginée : 48 cartes, puis « Afficher la suite » (le compteur de restants se met à jour, la page revient à 48 quand on change un filtre).
- Mouvement réduit : les durées passent à 0,18 s au lieu de 0,01 ms, pour que les écrans glissent ou se fondent au lieu de sauter (les boucles infinies ne jouent qu'une fois).
- `etat()` des dossiers de programme (`gymcoach.dossiers`) ignore une valeur abîmée au lieu de planter l'onglet Programme. (Depuis la v202, cet état ne vit plus que le temps de la visite.)

## Reste à faire
- Accueil à 2560 px : beaucoup de vide sous le contenu.
- `tests/fz1.js` dure environ 160 s sur une machine lente et dépasse le délai de 150 s de `tests/lancer.sh` : il passe (0 échec) lancé seul.
