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
Captures à 1100, 1280, 1440, 1536, 1920, 2560 px : aucun débordement horizontal, aucune erreur JS. Données de test : `scratchpad/pc/seed.js` (programme 4 jours, 8 séances, poids).

## À faire / à décider
- Suite de tests de bout en bout (`bash tests/lancer.sh`, avec `CHROME` et `NODE_PATH` réglés) : résultat à relever.
- Bibliothèque : 182 cartes sur 11 000 px de haut, pas de pagination ni de « charger la suite ».
- Accueil à 2560 px : beaucoup de vide sous le contenu.
- Règle reduced-motion globale (`style.css` l.941) toujours en attente de ta réponse.
- Rien n'est encore commité.
