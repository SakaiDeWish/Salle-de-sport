---
name: Ciselé
description: Coach de salle sur téléphone, lu en une seconde entre deux séries. Une pierre par thème, posée sur une matière réelle.
theme-defaut: opale
themes:
  opale:    { nom: "Labradorite",matiere: "la nuit",                 fond: "#070909", carte: "#111817", texte: "#f1f6f5", accent: "#a8f0dc", titres: "B612 700" }
  gamifie:  { nom: "Émeraude", matiere: "l'écrin vert et l'or",    fond: "#0c1512", carte: "#131f1a", texte: "#f1f3ec", accent: "#e2c17c", titres: "Anton" }
  epure:    { nom: "Saphir",   matiere: "clair, encre bleue",      fond: "#f1f3f6", carte: "#ffffff", texte: "#17202b", accent: "#264a9c", titres: "Besley 600" }
  figma:    { nom: "Citrine",  matiere: "clair, touche de jaune",  fond: "#f1f0ec", carte: "#fdfcf9", texte: "#1b1a16", accent: "#1b1a16", choix: "#f3c73f", titres: "Archivo élargie 700" }
  mono:     { nom: "Onyx",     matiere: "noir et blanc",           fond: "#000000", carte: "#131313", texte: "#f3f2ee", accent: "#f7f6f2", titres: "Barlow 700" }
typography:
  body: { fontFamily: "Barlow, Segoe UI, system-ui, sans-serif", fontSize: "1rem", fontWeight: 400, lineHeight: 1.6 }
  label: { fontFamily: "Barlow", fontSize: "0.8rem", fontWeight: 700 }
spacing: { xs: "8px", sm: "12px", md: "16px", lg: "clamp(20px, 4vw, 30px)" }
---

# Design System: Ciselé

## Overview

**Creative North Star: « Tu es ta propre pierre »**

On regarde Ciselé une seconde entre deux séries, une main libre, les doigts moites. Les chiffres (chrono, poids, répétitions) sont grands. Tout le reste est calme et lisible. L'accent est un signal, pas une peinture : il marque l'action et l'exercice en cours.

Chaque thème est une pierre et la matière sur laquelle on la pose. La matière vient du monde de la salle ou de celui du lapidaire, jamais d'une galerie d'interfaces. L'audace est dépensée à un seul endroit : la pierre elle-même, avec la lettre des titres et la forme des boutons. Le fond et les cartes restent presque neutres.

## Les cinq pierres

Les identifiants enregistrés sur les téléphones (`gymcoach.theme`) sont plus vieux que les noms : ne jamais les renommer.

- **Labradorite** (`opale` dans le code, par défaut) : la nuit. Menthe en aplat pour l'action et ce qui est fait, blanc cassé (`--choisi`) pour l'endroit où l'on est, ambre pour la série. Le dégradé de la pierre (`--opale`, menthe vers lavande) est réservé à ce qui est gagné : étoiles à récupérer, paliers atteints, ton année. Surfaces opaques. Titres en B612, dessinée pour les écrans de cockpit d'Airbus.
- **Émeraude** (`gamifie`) : un écrin vert presque noir, l'or doux de la monture pour l'action, le vert de la pierre pour ce qui est fait. Taille émeraude : boutons actifs à pans coupés (`--pans`), rayons de 4 et 6 px.
- **Saphir** (`epure`, clair) : une page blanche à peine bleutée, le texte à l'encre noire, l'encre bleue du registre pour l'action seulement. Taille coussin : rayons de 10 à 16 px. Titres en Clarendon (Besley), la lettre des vieilles étiquettes.
- **Citrine** (`figma`, clair, premium) : trois tons, chacun son rôle. La craie pour le fond, le noir du caoutchouc pour le texte et l'action, le jaune du disque de 15 kg (`--jaune`) pour ce qui est choisi. Des formes rondes. Titres en Archivo élargie, comme les lettres moulées.
- **Règle commune (v237)** : `--bg`, `--card` et `--bg-soft` restent presque neutres (écart entre canaux de 14 au plus, vérifié par `tests/th2.js`). La couleur de la pierre ne remplit jamais l'écran.
- **Photos du club** : deux jeux, de nuit (`images/club`) et de jour (`images/club/clair`), choisis par `clubImg()`. La photo se fond dans `--cl-voile` : nuit ou papier. Le texte est à l'encre du thème.
- **Onyx** (`mono`, premium) : noir franc (sur un écran OLED, les pixels s'éteignent) et le blanc de la veine. Règle d'état : plein = fait ou actif, contour = en attente, pointillé = hors période. L'écran de repos s'inverse.

Dans `css/style.css`, Émeraude porte les valeurs de départ, Labradorite et Onyx se posent dessus, Citrine se pose sur Saphir. Les barres, voiles et badges se calculent à partir des variables : un thème ne redéfinit que ses jetons, puis ce qui change vraiment de forme.

## Colors

- **La grande pierre suit le thème** : couleurs (`--gem-1/2/3`, `--gem-core`), matière (`--gem-matiere` : 0 cristal, 1 labradorite, 2 onyx, 3 émeraude, 4 diamant) et taille (`--gem-forme`, seize tailles dans `js/taille.js`), sauf teinte choisie dans l'Atelier. Son éclat vient du trajet de la lumière, jamais d'un halo ou d'un filtre de couleur ajouté.
- **Types de séance** (`--t-*`) : sept teintes par thème, validées sur la carte de ce thème (clarté, chroma, daltonisme, contraste). La couleur ne porte jamais l'info seule.
- **Contrastes** : texte, texte discret, accent, validation, attention et danger à 4,5:1 au moins sur le fond, la carte et la carte douce de chaque thème.
- Un accent en aplat. Le seul dégradé de l'app est `--opale`, et il veut dire « gagné ».

## Typography

- Texte en **Barlow**, une lettre de titre par thème, hébergées dans `fonts/`.
- Les capitales ne servent qu'aux titres d'Émeraude (Anton) et aux actions courtes, jamais à une phrase.
- Tout chiffre qui change est en `tabular-nums`. Rien sous 12 px.

## Layout

Mobile d'abord, une colonne, barre d'onglets en bas à 5 entrées dont Accueil au centre. Au-delà de 760 px, une barre du haut remplace celle du bas. Au-delà de 1100 px, c'est la coque PC (`css/pc.css`, activée par `js/pc.js`). Dans l'app installée, c'est `<body>` qui défile (`js/coque.js`).

## Shapes and depth

- Deux rayons par thème (`--radius`, `--radius-sm`), plus la forme des boutons, donnée par la taille de la pierre.
- Une surface est plate au repos. L'ombre signale ce qui flotte au-dessus du défilement et prend la teinte du papier dans les thèmes clairs (`--ombre`).
- Jamais de liseré coloré sur un seul côté : l'exercice en cours prend une bordure complète.

## Motion

- **D'où ça vient, où ça va.** Une fenêtre part de l'objet touché et y retourne. Si l'objet n'est plus là, elle monte du bas et y redescend.
- **Le doigt commande.** Tout mouvement ouvert au doigt passe par `js/ressort.js` : il s'arrête quand on le touche, suit le doigt, repart avec sa vitesse. Jamais de durée fixe pour un geste.
- **Un mouvement à la fois.** Pendant le trajet d'une fenêtre, rien d'autre ne travaille : la 3D se prépare une fois la fenêtre posée, la pierre et le ciel attendent (`enVoyage()` dans `js/ressort.js`).
- **Un ressort sans rebond** par défaut (amorti 1). Un rebond léger seulement après un geste lancé.
- **Au bout, ça résiste** (`elastique`) : rien ne se bloque net.
- **On répond au toucher, pas au lâcher.** L'état pressé s'affiche dès que le doigt se pose.
- **Rien ne se redessine pour rien** : un écran dont les données n'ont pas bougé (`cleEcran`) reste tel quel.

## Components

- **Bouton principal** : aplat d'accent, texte `--accent-contrast`, 48 px au moins, 52 à 56 px en séance. Un seul par écran.
- **Puces et champs** : fond `--bg-soft`, bordure `--border`, 44 et 48 px de haut.
- **Tuile de thème** (`vignetteTheme`) : le thème montré avec ses vraies couleurs, sa police et la forme de ses boutons. Même tuile à la première ouverture et dans les réglages.
- **Chrono de séance** : durée, repos et séries sur une ligne ; réduit au défilement.

## Do's and Don'ts

### Do:
- Garder les cibles tactiles à 44 px minimum.
- Partir d'un objet réel (matériel, sol, papier, outil) pour toute nouvelle couleur ou forme.
- Faire glisser ou fondre tout changement, et raccourcir (jamais sauter) sous `prefers-reduced-motion`.
- Utiliser les icônes SVG du sprite (`js/icons.js`).
- Regarder les cinq thèmes avant de livrer un écran.

### Don't:
- Crème, serif et terracotta ; presque noir et accent acide ; gris clair et dégradé bleu violet : ces trois anciens thèmes sont ceux qu'on a retirés en v230.
- Emojis ou glyphes Unicode comme icônes, sur-titre en capitales espacées, numéros en contour, point de titre coloré.
- Mono pour les libellés, Geist, Space Grotesk ou Inter.
- Lueur radiale, flou de verre (`backdrop-filter`), dégradé décoratif : dans aucun thème.
- Une teinte en dur dans une règle de thème quand une variable existe.
