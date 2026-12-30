/* =========================================================
   Cisele : le geste sous le pouce. Sous le mannequin, une molette fait avancer le mouvement ; l'angle s'affiche sur
   l'articulation, calculé sur le squelette qui bouge, et une consigne courte suit chaque moment.
   Chargé avec le moteur 3D (js/vue3d.js), seulement quand on ouvre une vue 3D.

   GESTES : pour chaque exercice, « mesure | étapes | départ | aller | bout | retour ».
     mesure : g genou, h hanche, c coude, e épaule, b écart des bras, u écart des cuisses, v cheville, d dos enroulé,
              t rotation du buste, l corps aligné (épaules, hanches, pieds), k pareil jusqu'aux genoux, i corps levé, s épaules (cm) ;
              une seconde lettre, G ou D, impose le côté, quand ce n'est pas celui qui bouge le plus ;
     étapes : une lettre de GESTE_ETAPES, ou les trois mots séparés par « / », ou « = » (maintien : une seule consigne),
              ou « * » (mouvement composé : chaque étape est « début en % : mot : consigne »).
   Les consignes reprennent celles de la fiche (js/data.js), en plus court ; tests/ge1.js les compte et les mesure.
   ========================================================= */
const GESTE_ETAPES = {
  D: "Descente/En bas/Remontée", P: "Descente/En bas/Poussée", M: "Montée/En haut/Descente", U: "Montée/Debout/Descente",
  T: "Tirage/Contraction/Retour", B: "Poussée/Bras tendus/Retour", X: "Extension/Bras tendus/Retour", Y: "Extension/Bras tendu/Retour",
  J: "Extension/Jambe tendue/Retour", O: "Ouverture/Ouvert/Retour", F: "Fermeture/Fermé/Ouverture", W: "Ouverture/Ouvert/Fermeture",
  L: "Flexion/Fléchi/Retour", E: "Enroulement/Enroulé/Retour"
};
const GESTES = {
  /* ---------- Pectoraux ---------- */
  "developpe-couche-barre": "c|P|Bras tendus, omoplates serrées|Freine vers le bas des pectoraux|La barre effleure la poitrine|Pousse, pieds ancrés au sol",
  "developpe-couche-prise-serree": "c|P|Mains à largeur d'épaules|Coudes proches du corps|Barre au bas des pectoraux|Tends complètement les bras",
  "developpe-incline-barre": "c|P|Omoplates serrées et basses|Vers le haut des pectoraux|Barre sous les clavicules|Pousse sans verrouiller d'un coup",
  "developpe-decline-barre": "c|P|Chevilles calées, bras tendus|Descends en contrôlant|Barre au bas des pectoraux|Repousse à la verticale",
  "developpe-couche-halteres": "c|P|Haltères au-dessus de la poitrine|Descends en ouvrant les coudes|Haltères au niveau de la poitrine|Rapproche-les sans les cogner",
  "developpe-incline-halteres": "c|P|Paumes vers l'avant|Descends lentement|Sens l'étirement des pectoraux|Rapproche un peu les haltères",
  "developpe-semi-incline-halteres": "c|P|Dos, tête et fessiers plaqués|Descends en contrôlant|Haltères au niveau de la poitrine|Repousse au-dessus des épaules",
  "developpe-machine-convergente": "c|Poussée/Devant/Retour|Poignées à hauteur de poitrine|Pousse vers l'avant|Presque tendus, jamais bloqués|Ne repose pas la charge",
  "pompes": "c|P|Corps gainé, mains un peu larges|Coudes pas trop écartés|Poitrine près du sol|Repousse le sol en expirant",
  "pompes-declinees": "c|P|Pieds sur le banc, corps gainé|Poitrine vers le sol|Le corps reste en ligne|Repousse en expirant",
  "pompes-inclinees": "c|P|Mains sur un appui stable|Coudes pas trop écartés|Poitrine au bord de l'appui|Une ligne de la tête aux talons",
  "pompes-genoux": "c|P|Épaules, hanches, genoux alignés|Coudes pas trop écartés|Poitrine près du sol|Le bassin ne bouge pas",
  "pompes-diamant": "c|P|Mains en losange sous la poitrine|Coudes le long du corps|Poitrine près des mains|Repousse jusqu'aux bras tendus",
  "dips-pectoraux": "c|P|Buste penché vers l'avant|Coudes légèrement ouverts|Épaules au niveau des coudes|Garde l'inclinaison du buste",
  "ecarte-halteres": "b|W|Coudes légèrement fléchis|Ouvre en arc de cercle|Pectoraux étirés|Comme pour enlacer un arbre",
  "ecarte-incline-halteres": "b|W|Haltères au-dessus de la poitrine|Garde l'angle des coudes|Pectoraux étirés|Serre les pectoraux en haut",
  "ecarte-poulie-vis-a-vis": "b|F|Bras ouverts, coudes souples|En arc de cercle devant toi|Contracte une seconde|Contrôle l'étirement",
  "ecarte-poulie-basse": "e|M|Un pied devant, bras ouverts|Remonte en arc de cercle|Mains à hauteur du visage|Redescends lentement",
  "pec-deck": "b|F|Dos plaqué, bras ouverts|Rapproche les bras|Tiens une seconde|Rouvre sans relâcher",
  "pull-over": "e|D|Haltère au-dessus de la poitrine|Inspire, bras à peine fléchis|Haltère derrière la tête|Ramène en contractant",

  /* ---------- Dos ---------- */
  "tractions": "c|M|Suspendu, bras tendus|Coudes vers le bas et l'arrière|Menton au-dessus de la barre|Redescends en contrôlant",
  "tractions-supination": "c|M|Paumes vers toi, bras tendus|Coudes vers le bas|Menton au-dessus de la barre|Contrôle jusqu'aux bras tendus",
  "tractions-lestees": "c|M|Lest à la ceinture, bras tendus|Tire sans te balancer|Menton au-dessus de la barre|Retiens le poids en plus",
  "muscle-up": "c|*|0:Tirage:Tire fort, poitrine à la barre|26:Passage:Coudes au-dessus de la barre|37:Poussée:Pousse jusqu'aux bras tendus|66:Descente:Par le même chemin, sans tomber",
  "tirage-vertical": "c|T|Cuisses calées, torse bombé|Coudes vers le bas et l'arrière|Barre en haut de la poitrine|Laisse le dos s'étirer",
  "tirage-vertical-prise-serree": "c|T|Cuisses calées, bras tendus|Bombe le torse en tirant|Poignée en haut des abdos|Laisse les dorsaux s'étirer",
  "tirage-horizontal-poulie": "c|T|Buste droit, pieds calés|Tire vers le nombril|Serre les omoplates|Étire sans arrondir les lombaires",
  "tirage-bras-tendus": "e|Tirage/En bas/Retour|Buste un peu penché, bras tendus|Abaisse vers les cuisses|Contracte les dorsaux|Remonte lentement",
  "rowing-barre": "c|T|Buste penché, dos plat|Tire vers le nombril|Serre les omoplates|Redescends sans arrondir le dos",
  "rowing-pendlay": "c|T|Barre au sol, dos plat|Tire en explosant|Barre au bas de la poitrine|Repose la barre à chaque fois",
  "rowing-haltere": "c|T|Dos plat, parallèle au sol|Tire vers la hanche|Coude près du corps|Étire le dorsal en bas",
  "rowing-t-bar": "c|T|Buste penché, dos plat|Tire vers la poitrine|Serre fort les omoplates|Ne repose pas la charge",
  "rowing-machine-assis": "c|T|Poitrine contre le support|Coudes vers l'arrière|Serre fort les omoplates|La poitrine ne décolle pas",
  "rowing-inverse": "c|T|Corps gainé, talons au sol|Poitrine vers la barre|Serre les omoplates|Reviens bras tendus",
  "souleve-de-terre": "h|U|Dos plat, bras tendus|Pousse le sol avec les jambes|Hanches verrouillées|La barre longe les jambes",
  "souleve-de-terre-barre-hexagonale": "h|U|Au centre de la barre, dos plat|Genoux et hanches ensemble|Droit, sans te pencher en arrière|Redescends en contrôlant",
  "rack-pull": "h|U|Barre aux genoux, dos plat|Redresse-toi avec les hanches|Serre les trapèzes|Repose en contrôlant",
  "shrugs-barre": "s|M|Barre devant les cuisses|Hausse les épaules à la verticale|Tiens une seconde|Redescends lentement",
  "shrugs-halteres": "s|M|Haltères le long du corps|Épaules vers les oreilles|Tiens une seconde|Bras détendus, lentement",
  "farmer-walk": "g|*|0:Un pas:Poitrine haute, épaules basses|50:L'autre pas:À pas réguliers, sans te pencher",
  "extension-lombaire-banc": "h|D|Cuisses calées, corps aligné|Descends, dos neutre|Le dos ne s'arrondit pas|Remonte sans dépasser la ligne",
  "extension-lombaire-lestee": "h|D|Disque serré contre la poitrine|Pivote autour de la hanche|Buste à la verticale, dos droit|Arrête-toi corps aligné",
  "extension-lombaire-prisonnier": "h|D|Mains croisées derrière la tête|Descends, dos neutre|Coudes ouverts et immobiles|Remonte sans dépasser la ligne",
  "superman": "l|M|À plat ventre, bras devant|Bras, poitrine, jambes ensemble|Tiens deux secondes|Redescends lentement",

  /* ---------- Épaules ---------- */
  "developpe-militaire": "c|M|Barre aux clavicules, abdos gainés|Pousse à la verticale|Tête légèrement en avant|Redescends jusqu'aux clavicules",
  "developpe-militaire-guide": "c|M|Barre au menton, coudes dessous|Pousse à la verticale|Laisse le rail guider la barre|Redescends jusqu'au menton",
  "developpe-halteres-assis": "c|M|Haltères au niveau des oreilles|Pousse vers le haut|Ne verrouille pas les coudes|Contrôle jusqu'aux oreilles",
  "developpe-arnold": "c|M|Paumes vers toi|Tourne les paumes en montant|Paumes vers l'avant|Inverse la rotation",
  "developpe-epaules-machine": "c|M|Poignées à hauteur d'oreilles|Pousse vers le haut|Ne verrouille pas les coudes|Reviens jusqu'aux oreilles",
  "developpe-epaules-convergent": "c|M|Coudes sous les poignets|Suis le trajet de la machine|Les poignées se rapprochent|Sans laisser claquer la charge",
  "elevations-laterales": "e|M|Haltères le long du corps|Comme pour verser une carafe|Bras à l'horizontale, une pause|Résiste à la descente",
  "elevations-laterales-machine": "e|M|Bras contre les coussinets|Coudes légèrement fléchis|À l'horizontale, pas plus haut|Freine sans reposer les poids",
  "elevations-laterales-poulie": "e|M|Poignée en main opposée|Monte sur le côté, coude souple|Bras à l'horizontale|Résiste au câble",
  "elevation-laterale-egyptienne": "e|M|Corps incliné, bras pendu|Monte le bras, coude souple|Jusqu'à l'horizontale|Résiste sans balancer",
  "elevations-frontales": "e|M|Haltères devant les cuisses|Monte devant toi, sans élan|Bras à l'horizontale|Redescends lentement",
  "elevation-y-incline-halteres": "e|M|Pouces vers le haut|Monte les bras en Y|Les bras prolongent le tronc|Épaules loin des oreilles",
  "oiseau-halteres": "b|O|Buste penché, dos plat|Ouvre, coudes un peu fléchis|Serre les omoplates|Redescends sans balancer",
  "pec-deck-inverse": "b|O|Poignées à hauteur d'épaules|Ouvre les bras en arrière|Serre les omoplates|Sans laisser claquer la charge",
  "face-pull": "c|T|Corde à hauteur du visage|Écarte les mains vers la tête|Coudes hauts, mains bien écartées|Reviens lentement, bras tendus",
  "rowing-menton": "e|Tirage/En haut/Descente|Prise plus large que les épaules|La barre longe le corps|Coudes vers l'extérieur|Redescends lentement",
  "pompes-pike": "c|P|Fesses hautes, en V inversé|Le sommet du crâne vers le sol|Jambes tendues, abdos serrés|Repousse jusqu'aux bras tendus",
  "handstand-pushup": "c|P|En équilibre contre le mur|La tête descend vers le sol|Contrôle jusqu'au bout|Repousse jusqu'aux bras tendus",
  "clean-and-press": "e|*|0:Du sol:Pousse le sol, bras tendus|13:Envolée:Étends-toi, hausse les épaules|24:Réception:Reçois la barre aux clavicules|37:Poussée:Passe le visage, bras tendus|63:Descente:Redescends en contrôlant",

  /* ---------- Biceps ---------- */
  "curl-barre": "c|M|Coudes collés au buste|Monte vers les épaules|Serre sans avancer les coudes|Redescends lentement",
  "curl-inverse": "c|M|Paumes vers le bas|Garde les poignets verrouillés|Barre près des épaules|Redescends lentement",
  "curl-marteau": "c|M|Paumes face à face|Poignet fixe, coude collé|Contracte en haut|Redescends en contrôlant",
  "curl-marteau-triche": "c|M|Haltères le long du corps, gainé|Une impulsion brève des hanches|Reprends le contrôle|Trois à quatre secondes, sans élan",
  "curl-marteau-corde": "c|M|Paumes face à face|Seuls les coudes fléchissent|Écarte un peu la corde|Jusqu'à l'extension complète",
  "curl-halteres-alterne": "c|M|Paumes vers les cuisses|Tourne la paume en montant|Paume vers le ciel|Redescends, l'autre bras monte",
  "curl-incline": "c|M|Bras pendants, dos calé|Monte sans bouger les coudes|Contracte en haut|Descends très lentement",
  "curl-incline-marteau": "c|M|Pouces vers le haut|Monte sans tourner les poignets|Épaules plaquées au dossier|Jusqu'aux bras presque tendus",
  "curl-incline-bas": "c|M|Bras pendants à la verticale|Les coudes n'avancent pas|Épaules contre le dossier|Ne te laisse pas tirer en avant",
  "curl-pupitre": "c|M|Bras plaqués sur le pupitre|Les coudes ne décollent pas|Contracte les biceps|Lentement, sans tendre d'un coup",
  "curl-concentration": "c|M|Coude calé contre la cuisse|Monte vers l'épaule|Contracte fort|Descends très lentement",
  "curl-spider": "c|M|Poitrine contre le banc|Coudes fixes|Contracte les biceps|Lentement, jusqu'aux bras tendus",
  "curl-machine": "c|M|Bras posés sur le support|Monte les poignées|Contracte les biceps|Redescends sans tendre d'un coup",
  "curl-poulie-basse": "c|M|Coudes collés au buste|Monte vers les épaules|Contracte les biceps|Redescends lentement",
  "curl-poulie-incline": "c|M|Dos plaqué, épaules basses|Le coude n'avance pas|Contracte le biceps|Jusqu'au bras presque tendu",

  /* ---------- Triceps ---------- */
  "extension-poulie": "c|X|Coudes collés au buste|Tends les bras vers le bas|Contracte les triceps|Les coudes ne décollent pas",
  "extension-corde-poulie-haute": "c|X|Coudes collés, buste immobile|Pousse vers le bas|Écarte et tourne les mains|Remonte sans bouger les coudes",
  "extension-un-bras-poulie": "c|Y|Coude collé au flanc|Tends le bras vers le bas|Contracte le triceps|Remonte sans bouger le coude",
  "extension-corde-nuque-poulie": "c|X|Corde derrière la nuque|Coudes fixes, vers le ciel|Écarte la corde|Reviens lentement",
  "extension-nuque-haltere": "c|D|Haltère au-dessus de la tête|Descends derrière la nuque|Coudes serrés, vers le plafond|Tends en contractant les triceps",
  "extension-triceps-allongee-halteres": "c|D|Bras verticaux, paumes face à face|Les coudes ne bougent pas|Haltères de chaque côté du front|Seuls les coudes se tendent",
  "barre-au-front": "c|Descente/Au front/Remontée|Bras à la verticale|Seuls les avant-bras bougent|Barre près du front|Tends en contractant les triceps",
  "barre-au-front-incline": "c|Descente/Au front/Remontée|Dos plaqué, bras verticaux|Coudes fixes, vers le plafond|Barre près du front|Tends en contractant les triceps",
  "kickback-triceps": "c|Y|Bras collé au flanc, dos plat|Tends l'avant-bras en arrière|Bras aligné, une seconde|Le coude ne bouge pas",
  "dips-banc": "c|P|Mains au bord du banc|Coudes vers l'arrière|Dos tout près du banc|Pousse fort dans les paumes",
  "dips-machine": "c|P|Bras tendus sur les poignées|Fléchis les coudes lentement|Coudes bien fléchis|Pousse jusqu'aux bras tendus",

  /* ---------- Quadriceps ---------- */
  "squat-barre": "g|P|Gainé, pointes un peu ouvertes|Les hanches partent en arrière|Cuisses parallèles, au moins|Pousse fort dans le sol",
  "front-squat": "g|P|Coudes hauts, barre aux épaules|Buste le plus vertical possible|Coudes toujours hauts|Pousse dans le sol",
  "squat-sumo": "g|P|Pieds larges, pointes ouvertes|Genoux vers l'extérieur|Buste droit|Serre fessiers et adducteurs",
  "squat-gobelet": "g|P|Haltère contre la poitrine|Descends, buste droit|Coudes entre les genoux|Pousse dans les talons",
  "squat-poids-du-corps": "g|P|Bras devant pour l'équilibre|Comme pour t'asseoir|Cuisses parallèles, au moins|Remonte en serrant les fessiers",
  "squat-jump": "g|*|0:Descente:Descends en squat|26:Saut:Explose vers le haut|58:Réception:Amortis en douceur|78:Retour:Redresse-toi et enchaîne",
  "pistol-squat": "g|P|L'autre jambe tendue devant|Le talon d'appui reste au sol|Cuisse contre mollet, dos droit|Pousse dans tout le pied",
  "sissy-squat": "g|D|Une main en appui|Genoux en avant, buste en arrière|Aligné des genoux à la tête|Remonte avec les quadriceps",
  "hack-squat": "g|P|Dos et épaules calés|Descends en contrôlant|À angle droit, ou plus bas|Pousse avec tout le pied",
  "wall-sit": "g|=|Dos plaqué, cuisses parallèles",
  "wall-sit-une-jambe": "gG|=|Genou au-dessus de la cheville",
  "presse-a-cuisses": "g|P|Pieds à largeur d'épaules|Le bas du dos reste plaqué|Genoux à angle droit|Pousse dans les talons",
  "presse-cuisses-pieds-hauts": "g|P|Pieds en haut du plateau|Le bassin reste au dossier|Genoux à angle droit|Pousse dans les talons",
  "presse-cuisses-pieds-bas": "g|P|Pieds en bas du plateau|Talons bien appuyés|Genoux à angle droit|Pousse avec tout le pied",
  "presse-cuisses-pieds-ecartes": "g|P|Pieds larges, pointes ouvertes|Genoux dans l'axe des pieds|Le bassin reste plaqué|Pousse dans les talons",
  "presse-cuisses-pieds-serres": "g|P|Pieds serrés, talons appuyés|Genoux dans l'axe des pieds|Genoux à angle droit|Pousse sans verrouiller",
  "presse-cuisses-horizontale": "g|P|Pieds à hauteur des hanches|Descends en contrôlant|Genoux à angle droit|Pousse dans les talons",
  "presse-cuisses-verticale": "g|P|Plateau au-dessus du bassin|Les genoux viennent près du buste|Genoux à angle droit|Pousse sans décoller le bassin",
  "presse-unilaterale": "g|P|Un seul pied, au centre du plateau|Descends en contrôlant|Genou à angle droit|Pousse dans le talon",
  "leg-extension": "g|Extension/Jambes tendues/Retour|Dos plaqué, chevilles calées|Tends les jambes|Contracte une seconde|Retiens la charge",
  "fentes-marchees": "g|P|Haltères le long du corps|Un grand pas en avant|Le genou arrière frôle le sol|Pousse sur la jambe avant",
  "fentes-arriere": "gG|P|Haltères le long du corps|Un grand pas en arrière|Fléchis les deux genoux|Pousse dans le talon avant",
  "fentes-bulgares": "g|P|Pied arrière sur le banc|Descends à la verticale|Genou arrière près du sol|Pousse dans le talon avant",
  "fentes-laterales": "g|P|Pointes vers l'avant|Fesses en arrière, dos droit|L'autre jambe reste tendue|Repousse avec la jambe fléchie",
  "fente-croisee": "g|P|Haltères le long du corps|Recule la jambe en diagonale|Genou arrière au ras du sol|Repousse sur le talon avant",
  "step-ups": "g|Montée/Sur le banc/Descente|Pied entier sur le banc|Pousse avec cette seule jambe|Debout, bien droit|Redescends en contrôlant",

  /* ---------- Ischios et fessiers ---------- */
  "souleve-terre-roumain": "h|D|Genoux légèrement fléchis|Les hanches partent en arrière|Ischios étirés, dos plat|Ramène les hanches en avant",
  "souleve-terre-jambes-tendues": "h|D|Jambes presque tendues|Haltères le long des jambes|Ischios étirés, dos plat|Contracte ischios et fessiers",
  "souleve-terre-unijambiste": "h|D|Debout sur une jambe|La hanche part en arrière|Dos plat, hanches horizontales|Reviens en serrant le fessier",
  "souleve-terre-sumo": "h|U|Mains à l'intérieur des genoux|Pousse le sol, genoux ouverts|Hanches verrouillées|Redescends en contrôlant",
  "good-morning": "h|D|Barre sur les trapèzes|Les hanches partent en arrière|Dos parfaitement plat|Remonte avec les hanches",
  "kettlebell-swing": "h|Descente/Entre les jambes/Envolée|Charge à hauteur de poitrine|Hanches en arrière, dos plat|La charge passe entre les jambes|Claque l'extension de hanches",
  "pull-through-poulie": "h|D|Dos à la poulie, genoux souples|Les hanches partent en arrière|La corde passe entre les cuisses|Serre les fessiers, sans les bras",
  "hip-thrust": "h|M|Haut du dos calé sur le banc|Pousse les hanches au plafond|Serre fort les fessiers|Redescends en contrôlant",
  "hip-thrust-machine": "h|M|Appui sous les omoplates|Pousse les hanches au plafond|Fessiers serrés, tibias verticaux|Ne repose pas la charge",
  "hip-thrust-unilateral": "h|M|Haltère sur la hanche de travail|Pousse, talon au sol|Bassin bien horizontal|Redescends lentement",
  "pont-fessier": "h|M|Pieds proches des fessiers|Pousse les hanches au plafond|Épaules, hanches, genoux alignés|Sans reposer complètement",
  "frog-pumps": "h|M|Plantes de pieds jointes|Pousse les hanches au plafond|Serre fort les fessiers|Enchaîne sans reposer le bassin",
  "leg-curl": "g|L|Chevilles sous le boudin|Talons vers les fessiers|Marque un temps|Redescends sans cambrer",
  "leg-curl-assis": "g|L|Cuisses bloquées, jambes tendues|Talons sous le siège|Tiens la contraction|Reviens lentement",
  "leg-curl-debout": "g|L|Cuisse calée, bassin immobile|Talon vers la fesse|Le plus loin possible|Ne repose pas la charge",
  "nordic-curl": "g|D|Chevilles bloquées, corps aligné|Le plus lentement possible|Amortis avec les mains|Repousse-toi pour revenir",
  "kickback-fessier-poulie": "h|J|Sangle à la cheville|Tends la jambe en arrière|Tiens, buste stable|Reviens lentement",
  "kickback-fessier-machine": "h|Poussée/Jambe tendue/Retour|Buste appuyé sur les coussins|Pousse avec le talon|Serre le fessier une seconde|Ne repose pas la charge",
  "donkey-kicks": "h|M|À quatre pattes, dos neutre|Talon vers le plafond|Fessier serré, dos immobile|Sans poser le genou",
  "fire-hydrant": "u|O|À quatre pattes, dos neutre|Ouvre la jambe sur le côté|Le bassin ne bascule pas|Sans reposer le genou",
  "clamshell": "u|O|Sur le côté, pieds joints|Ouvre le genou du dessus|Le bassin ne roule pas|Referme lentement",
  "abduction-machine": "u|O|Cuisses contre les supports|Écarte les jambes|Tiens une seconde|Reviens lentement",
  "adduction-machine": "u|Fermeture/Serré/Ouverture|Jambes écartées, dos collé|Serre en expirant|Marque un temps|Rouvre en retenant la charge",
  "abduction-hanche-poulie": "u|O|Sangle à la cheville extérieure|Écarte la jambe tendue|Buste droit, sans te pencher|Garde la tension",
  "adduction-hanche-poulie": "u|Fermeture/Croisé/Retour|Sangle à la cheville intérieure|Ramène la jambe vers l'intérieur|Croise devant la jambe d'appui|Retiens la charge",
  "flexion-hanche-poulie": "h|M|Dos à la poulie, buste droit|Genou vers la poitrine|Cuisse à l'horizontale, ou plus|Garde la tension",
  "marche-laterale-elastique": "u|*|0:Un pas:Demi-squat, pas sur le côté|27:Retour:Les genoux ne rentrent jamais|52:L'autre côté:Repars dans l'autre sens|82:Retour:Garde l'élastique tendu",
  "extension-hanche-banc": "h|M|Hanches au bord du banc|Talons vers le plafond|Serre les fessiers sans cambrer|Lentement, jusqu'à la verticale",
  "hyperextension-inversee": "h|M|Hanches au bord, jambes pendantes|Monte les jambes tendues|Alignées avec le buste|Redescends lentement",

  /* ---------- Mollets ---------- */
  "mollets-debout": "v|M|Talons bas, mollets étirés|Monte sur la pointe des pieds|Le plus haut possible|Marque aussi un temps en bas",
  "mollets-assis": "v|M|Genoux calés, talons bas|Monte sur les pointes|Contracte fort|Contrôle, pas de rebond",
  "mollets-presse": "v|Poussée/Au plus loin/Retour|Jambes tendues, mollets étirés|Pousse sur les pointes|Contracte les mollets|Laisse revenir le plateau",
  "mollets-ane": "v|M|Buste à l'horizontale, talons bas|Monte sur la pointe des pieds|Marque une seconde|Étire sous le niveau de la cale",
  "mollets-unijambiste": "v|M|Talon le plus bas possible|Monte sur la pointe|Marque un temps en haut|Redescends lentement",
  "mollets-debout-machine-unilateral": "v|M|Un seul avant-pied sur la cale|Monte sur la pointe|Marque un temps|Redescends lentement",
  "mollets-smith": "v|M|Talons dans le vide, buste droit|Monte sur la pointe des pieds|Marque un temps en haut|Redescends lentement",
  "mollets-debout-pointes-ecartees": "v|M|Pointes vers l'extérieur|Monte sur la pointe|Genoux dans l'axe des pieds|Talons le plus bas possible",
  "mollets-debout-pointes-rentrees": "v|M|Pointes vers l'intérieur|Monte sur la pointe|Genoux dans l'axe des pieds|Talons le plus bas possible",
  "mollets-debout-halteres": "v|M|Haltères le long du corps|Monte sur la pointe des pieds|Marque un temps en haut|Redescends lentement",
  "mollets-debout-barre": "v|M|Cale stable, jambes tendues|Monte sur la pointe|Buste gainé, regard devant|Talons le plus bas possible",

  /* ---------- Abdominaux et cardio ---------- */
  "planche": "l|=|Une ligne des talons à la tête",
  "planche-genoux": "k|=|Épaules, hanches, genoux alignés",
  "planche-long-levier": "l|=|Bassin rentré, lombaires plates",
  "gainage-lateral": "l|=|La hanche ne descend pas",
  "gainage-lateral-jambe": "u|=|Hanche haute, jambe dans l'axe",
  "hollow-hold": "h|=|Lombaires collées au sol",
  "hollow-hold-groupe": "h|=|Lombaires collées au sol",
  "l-sit-groupe": "h|=|Bras verrouillés, épaules basses",
  "l-sit-jambes-tendues": "h|=|Épaules basses, genoux verrouillés",
  "l-sit-leste": "h|=|Épaules loin des oreilles",
  "crunch": "d|E|Mains aux tempes|Enroule le buste en expirant|Contracte les abdos|Sans reposer la tête",
  "crunch-inverse": "d|E|Genoux au-dessus des hanches|Enroule le bassin vers les côtes|Les fesses décollent, une pause|Redescends lentement",
  "crunch-machine": "d|E|L'axe à hauteur du nombril|Creuse le ventre, menton rentré|Une contraction courte|Retiens la charge au retour",
  "crunch-poulie": "d|E|À genoux, corde près de la tête|Coudes vers les genoux|Contracte les abdos|Les hanches ne bougent pas",
  "sit-ups": "h|Montée/Assis/Descente|Genoux fléchis, pieds au sol|Enroule le buste en expirant|Jusqu'à la position assise|Vertèbre par vertèbre",
  "v-ups": "h|Montée/En V/Descente|Bras tendus derrière la tête|Buste et jambes en même temps|Touche tes pieds|Sans reposer complètement",
  "releve-jambes-sol": "h|M|Mains sous les fessiers|Monte les jambes tendues|Lombaires au sol|Redescends sans toucher le sol",
  "releve-jambes-suspendu": "h|M|Suspendu, corps gainé|Monte les jambes|Enroule le bassin|Redescends sans te balancer",
  "dragon-flag": "i|Montée/À la verticale/Descente|Mains agrippées derrière la tête|Monte le corps d'un bloc|En appui sur les épaules|Très lentement, corps aligné",
  "roulette-abdos": "h|Aller/Au plus loin/Retour|Mains sous les épaules|Abdos serrés, bassin rentré|Le plus loin possible sans cambrer|Tire avec les abdos",
  "russian-twist": "t|Rotation/De l'autre côté/Rotation|Buste incliné, dos droit|Tourne avec le tronc|Les bras suivent le buste|Reviens par le tronc",
  "pallof-press": "c|B|Poignée contre la poitrine|Tends sans te laisser tourner|Tiens deux à trois secondes|Reviens sans pivoter",
  "dead-bug": "h|Descente/Au ras du sol/Retour|Lombaires collées au sol|Un bras et la jambe opposée|Contrôle jusqu'en bas|Reviens, puis alterne",
  "bird-dog": "h|Extension/Tendu/Retour|À quatre pattes, dos neutre|Un bras et la jambe opposée|Tiens deux à trois secondes|Alterne sans balancer le bassin",
  "mountain-climbers": "h|Flexion/Genou avancé/Retour|Épaules au-dessus des poignets|Un genou vers la poitrine|Bassin stable et bas|Change de jambe",
  "burpees": "g|*|0:Squat:Descends, mains au sol|15:Planche:Jette les pieds en arrière|31:Pompe:Fais une pompe, corps gainé|54:Retour:Ramène les pieds sous toi|74:Saut:Saute, bras au ciel",
  "jumping-jacks": "e|Ouverture/Bras en haut/Fermeture|Pieds joints, bras le long du corps|Saute en écartant les pieds|Mains presque jointes|Reviens du même geste",

  /* ---------- Street workout (js/data-rue.js) ---------- */
  "suspension-barre": "c|=|Épaules loin des oreilles",
  "tractions-negatives": "c|Descente/Bras tendus/Remontée|Menton au-dessus de la barre|Freine pendant 4 à 5 secondes|Repose les pieds sur la caisse|Remonte avec les jambes",
  "tractions-explosives": "c|M|Bras tendus, corps gainé|Tire d'un coup, coudes aux hanches|Bas de la poitrine à la barre|Redescends en contrôlant",
  "tractions-archer": "cG|*|0:Un côté:Monte vers une main|27:Retour:Reviens au centre, sans tomber|50:L'autre côté:Monte vers l'autre main|75:Retour:L'autre bras est resté tendu",
  "traction-un-bras": "cG|M|Épaule active, abdos serrés|Tire le coude vers la hanche|Menton au-dessus de la barre|Redescends en freinant",
  "front-lever-groupe": "h|=|Pousse la barre vers tes hanches",
  "front-lever-avance": "h|=|Dos plat, cuisses à la verticale",
  "front-lever-une-jambe": "h|=|La jambe tendue dans l'axe du corps",
  "front-lever": "l|=|Une ligne des épaules aux pieds",
  "back-lever-groupe": "h|=|Dos vers le ciel, bras tendus",
  "back-lever": "l|=|Fessiers et abdos serrés",
  "appui-planche": "l|=|Épaules loin devant les mains",
  "planche-tendue-groupee": "h|=|Hanches à hauteur des épaules",
  "planche-tendue-ecartee": "u|=|Jambes tendues, bien ouvertes",
  "planche-tendue": "l|=|Épaules devant, bras tendus",
  "equilibre-mur": "l|=|Repousse le sol, corps droit",
  "equilibre": "l|=|Corrige avec les doigts",
  "pompes-claquees": "c|*|0:Descente:Descends en contrôlant|42:Poussée:Pousse d'un coup|54:Envol:Claque des mains|74:Réception:Retombe bras fléchis",
  "pompes-archer": "cG|*|0:Un côté:Descends vers une main|28:Retour:Pousse pour revenir au centre|50:L'autre côté:Descends vers l'autre main|76:Retour:L'autre bras est resté tendu",
  "pompes-un-bras": "cG|P|Pieds écartés, tout le corps serré|Coude près du corps|Poitrine près du sol|Pousse d'un bloc, sans tourner",
  "v-sit": "h|=|Jambes tendues, épaules basses",
  "drapeau-groupe": "h|=|Le bras du bas pousse, l'autre tire",
  "drapeau": "l|=|Pousse en bas, tire en haut"
};

/* ---------- Mesurer ----------
   Chaque mesure rend trois points (le sommet est au milieu) et, s'il n'est pas celui de ces trois points, l'angle à afficher.
   `o(os, écart)` lit le squelette ; `c` est le côté, G ou D. Un genou tendu vaut 180°, un bras le long du corps 0°. */
const GESTE_MOTS = { g: "Genou", h: "Hanche", c: "Coude", e: "Épaule", b: "Bras", u: "Cuisses", v: "Cheville", d: "Buste", t: "Rotation", l: "Corps", k: "Corps", i: "Corps", s: "Épaules" };
const gV = {
  moins: (a, b) => a.map((x, i) => x - b[i]), plus: (a, b, k = 1) => a.map((x, i) => x + b[i] * k), scal: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  vect: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit(a) { const l = Math.hypot(...a) || 1; return a.map(x => x / l); },
  mi: (a, b) => a.map((x, i) => (x + b[i]) / 2), sans: (a, n) => gV.plus(a, n, -gV.scal(a, n)),
  angle: (a, b) => Math.acos(Math.max(-1, Math.min(1, gV.scal(gV.unit(a), gV.unit(b))))) * 180 / Math.PI
};
const GESTE_MESURES = {
  g: (o, c) => [o("cuisse" + c), o("tibia" + c), o("pied" + c)],
  c: (o, c) => [o("bras" + c), o("avb" + c), o("main" + c)],
  v: (o, c) => [o("tibia" + c), o("pied" + c), o("pied" + c, [c === "G" ? .03 : -.03, -.07, .17])],
  h(o, c) {                                                          // tronc contre cuisse, vu de profil (l'écart vers le côté ne compte pas), compté par le ventre
    const H = o("cuisse" + c), K = o("tibia" + c), cote = gV.unit(gV.moins(o("cuisseG"), o("cuisseD"))), tronc = gV.unit(gV.sans(gV.moins(o("cou"), o("bassin")), cote)), cuisse = gV.unit(gV.sans(gV.moins(K, H), cote)), x = gV.angle(tronc, cuisse), dos = x > 120 && gV.scal(gV.plus(tronc, cuisse), gV.moins(o("bassin", [0, 0, 1]), o("bassin"))) < 0;
    return [gV.plus(H, tronc, .34), H, K, dos ? 360 - x : x];
  },
  e(o, c) { const E = o("bras" + c); return [gV.plus(E, gV.unit(gV.moins(o("bassin"), o("cou"))), .3), E, o("avb" + c)]; },
  b(o) {                                                             // l'ouverture des bras vue du dessus, comptée par devant : elle dépasse 180° quand ils passent derrière
    const S = gV.mi(o("brasG"), o("brasD")), axe = gV.unit(gV.moins(o("cou"), o("lombes"))), a = gV.sans(gV.moins(o("mainG"), S), axe), c = gV.sans(gV.moins(o("mainD"), S), axe), av = gV.moins(o("thorax", [0, 0, 1]), o("thorax")), x = gV.angle(a, c), dos = gV.scal(gV.plus(gV.unit(a), gV.unit(c)), av) < 0;
    return [gV.plus(S, a), S, gV.plus(S, c), dos ? 360 - x : x];
  },
  u: o => [o("tibiaG"), gV.mi(o("cuisseG"), o("cuisseD")), o("tibiaD")],
  l: o => [gV.mi(o("brasG"), o("brasD")), gV.mi(o("cuisseG"), o("cuisseD")), gV.mi(o("piedG"), o("piedD"))],
  k: o => [gV.mi(o("brasG"), o("brasD")), gV.mi(o("cuisseG"), o("cuisseD")), gV.mi(o("tibiaG"), o("tibiaD"))],
  d(o) { const L = o("lombes"); return [gV.plus(L, gV.moins(o("bassin", [0, .9965, .0841]), o("bassin")), .5), L, o("cou")]; },       // 0° : le dos au repos
  t(o) {                                                             // l'avant du bassin contre l'avant du buste, vus dans l'axe du dos
    const B = o("bassin"), P = o("thorax"), axe = gV.unit(gV.moins(o("cou"), o("lombes"))), a = gV.unit(gV.sans(gV.moins(o("bassin", [0, 0, 1]), B), axe)), b = gV.unit(gV.sans(gV.moins(o("thorax", [0, 0, 1]), P), axe)), S = gV.plus(P, axe, .12);
    return [gV.plus(S, a, .42), S, gV.plus(S, b, .42), gV.angle(a, b) * (Math.sign(gV.scal(gV.vect(a, b), axe)) || 1)];
  },
  i(o, c, garde) { const S = gV.mi(o("brasG"), o("brasD")), P = gV.mi(o("piedG"), o("piedD")), d = gV.moins(P, S); garde.sol ||= gV.unit([d[0], 0, d[2]]); return [gV.plus(S, garde.sol, .5), S, P]; },   // contre le sol, dans la direction du départ
  s: (o, c) => [o("bras" + c), o("bras" + c), o("bras" + c), o("bras" + c)[1] * 100]                       // une hauteur, en cm
};
/* Le corps en gros (deux os, un rayon en mètres) : de quoi poser l'étiquette de l'angle à côté du mannequin, pas dessus. */
const GESTE_CORPS = [["bassin", "thorax", .17], ["thorax", "cou", .17], ["cou", "cou", .2], ...["G", "D"].flatMap(c => [["bras" + c, "avb" + c, .07], ["avb" + c, "main" + c, .06], ["main" + c, "main" + c, .1], ["cuisse" + c, "tibia" + c, .1], ["tibia" + c, "pied" + c, .07], ["pied" + c, "pied" + c, .1]])];
/* Tout ce que la molette et les consignes ont besoin de savoir d'un exercice, lu en parcourant le geste une fois. */
function gesteLire(id, m, N = 96) {
  const [quoi, et, ...mots] = GESTES[id].split("|"), [mesure, impose] = quoi, f = GESTE_MESURES[mesure], unSeul = "bultkdi".includes(mesure), garde = {}, cotes = unSeul ? ["G"] : ["G", "D"], C = { G: [], D: [] }, nor = { G: { l: -1 }, D: { l: -1 } }, val = c => { const r = f(m.os, c, garde), n = gV.vect(gV.unit(gV.moins(r[0], r[1])), gV.unit(gV.moins(r[2], r[1]))), l = Math.hypot(...n); if (l > nor[c].l) nor[c] = { l, n: l > 1e-4 ? gV.unit(n) : [1, 0, 0] }; return r[3] ?? gV.angle(gV.moins(r[0], r[1]), gV.moins(r[2], r[1])); };
  const poses = [], sommets = { G: [], D: [] }; m.parcourir(N, i => { for (const c of cotes) C[c].push(val(c)); if (i % 16) return; for (const c of ["G", "D"]) sommets[c].push(f(m.os, c, garde)[1]); poses.push(GESTE_CORPS.map(([a, b, r]) => [m.os(a), m.os(b), r])); });
  const ampl = l => Math.max(...l) - Math.min(...l), diff = unSeul ? 1 : ampl(C.G) - ampl(C.D), sur = impose || (unSeul || Math.abs(diff) > (mesure === "s" ? 2 : 6) ? (diff >= 0 ? "G" : "D") : null);   // un côté travaille plus que l'autre : c'est lui qu'on mesure
  const L = C[sur || "G"]; for (const c of cotes) nor[c] = nor[c].n; const dep = L[0], mn = Math.min(...L), mx = Math.max(...L), bout = Math.abs(dep - mn) > Math.abs(dep - mx) ? mn : mx, loin = L.map(a => Math.abs(a - dep) / (Math.abs(bout - dep) || 1));
  const g = { id, mesure, mot: GESTE_MOTS[mesure], sur, dep, loin, nor, angles: L, poses, sommets, points: c => f(m.os, c, garde), fixe: et === "=", etapes: [] };
  if (g.fixe) { g.etapes = [{ de: 0, mot: "Maintien", dit: mots[0] }]; return g; }
  if (et === "*") { g.etapes = mots.map(x => { const [de, mot, dit] = x.split(":"); return { de: +de / 100, mot, dit }; }); g.compose = true; }
  else {
    const noms = (GESTE_ETAPES[et] || et).split("/"), parti = loin.findIndex(x => x > .06), i0 = loin.findIndex(x => x > .97), i1 = loin.findLastIndex(x => x > .97), rendu = loin.findLastIndex(x => x > .06);
    g.etapes = [{ de: 0, mot: "Départ", dit: mots[0] }, { de: parti / N, mot: noms[0], dit: mots[1] }, { de: i0 / N, mot: noms[1], dit: mots[2] }, { de: (i1 + .5) / N, mot: noms[2], dit: mots[3] }, { de: (rendu + 1) / N, mot: "Départ", dit: mots[0], fin: true }];
  }
  g.ou = p => { let k = g.etapes.length - 1; while (k && g.etapes[k].de > p + 1e-6) k--; return k; };
  return g;
}

/* ---------- Montrer ----------
   gesteMonter(fig, m, id, { joue, auDoigt }) : pose la molette et l'angle sur la figure `fig` du mannequin `m` (js/vue3d.js).
   Rend { joue(v), etat(), retirer() }. */
function gesteMonter(fig, m, id, { joue = false, auDoigt } = {}) {
  if (!GESTES[id]) return null;
  const N = 96, PAS = 9, G = gesteLire(id, m, N), calque = fig.querySelector(".v3-calque"), dit = fig.querySelector(".v3-repere"), hote = fig.querySelector(".v3-regle"), calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SVG = "http://www.w3.org/2000/svg", el = (n, c, dans = calque) => { const e = document.createElementNS(SVG, n); e.setAttribute("class", c); dans.append(e); return e; };
  calque.innerHTML = ""; const ombre = el("path", "g-ombre"), secteur = el("path", "g-secteur"), osB = el("path", "g-bord g-os"), arcB = el("path", "g-bord g-arc"), os = el("path", "g-os"), arc = el("path", "g-arc"), filB = el("path", "g-bord g-fil"), fil = el("path", "g-fil"), pt = el("circle", "g-pt"), eti = el("g", "g-eti"), fond = el("rect", "g-fond", eti), txt = el("text", "g-val", eti), nb = el("tspan", "g-nb", txt), mot = el("tspan", "g-mot", txt); pt.setAttribute("r", 5); mot.textContent = G.mot;
  const trace = (d, ...l) => l.forEach(e => e.setAttribute("d", d)), DL = Math.max(58, G.mot.length * 7.4 + 22), DH = 50; for (const [k, v] of [["x", -DL / 2], ["y", -DH / 2], ["width", DL], ["height", DH], ["rx", 15]]) fond.setAttribute(k, v); nb.setAttribute("x", 0); nb.setAttribute("y", 1); mot.setAttribute("x", 0); mot.setAttribute("y", 17);
  let place = null, voulu = null, vue = "", anime = 0, avant = 0, cherche = 0;
  /* Où poser l'étiquette : l'endroit du cadre que le corps traverse le moins pendant tout le geste, au plus près de l'articulation.
     Elle n'en change que si l'on tourne autour du mannequin : un chiffre qui bouge ne se lit pas. */
  const chercher = (l, h) => {
    const plein = fig.closest(".v3-plein"), haut = plein ? 84 : 8, ronds = [], pivots = []; for (const os of G.poses) for (const [a, b, r] of os) { const p = m.point(a), q = m.point(b), n = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 26)); for (let i = 0; i <= n; i++) ronds.push([p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n, r * p[2] / (n + 1), r * p[2]]); }
    for (const s of G.sommets[cote]) { const p = m.point(s); pivots.push([p[0], p[1]]); } const cx = pivots.reduce((s, p) => s + p[0], 0) / pivots.length, cy = pivots.reduce((s, p) => s + p[1], 0) / pivots.length;
    const cout = (x, y) => { if (x > l - 62 - DL / 2 && y < 62 + DH / 2) return 1e9; let c = Math.max(0, Math.hypot(x - cx, y - cy) - 60) * .55; for (const [px, py] of pivots) c += Math.max(0, 62 - Math.hypot(Math.max(0, Math.abs(px - x) - DL / 2), Math.max(0, Math.abs(py - y) - DH / 2))) * 14 / pivots.length; for (const [px, py, poids, r] of ronds) { const d = Math.hypot(Math.max(0, Math.abs(px - x) - DL / 2), Math.max(0, Math.abs(py - y) - DH / 2)); if (d < r + 5) c += poids * (r + 5 - d) / r * 2.2; } return c; };
    /* le fil vers l'articulation compte aussi : on évite qu'il traverse le corps (seulement pour les meilleures places, le calcul est long) */
    const fil = (x, y) => { let c = 0; for (let i = 1; i <= 6; i++) { const u = x + (cx - x) * i / 8, v = y + (cy - y) * i / 8; for (const [px, py, poids, r] of ronds) if (Math.hypot(px - u, py - v) < r) c += poids / r * 5; } return c; };
    const L = []; for (let x = DL / 2 + 8; x <= l - DL / 2 - 8; x += 14) for (let y = DH / 2 + haut; y <= h - DH / 2 - 8; y += 14) L.push([x, y, cout(x, y)]);
    const mieux = L.sort((a, b) => a[2] - b[2]).slice(0, 60).map(p => [p[0], p[1], p[2] + fil(p[0], p[1])]).sort((a, b) => a[2] - b[2])[0];
    if (voulu && voulu[0] <= l - DL / 2 - 8 && voulu[1] <= h - DH / 2 - 8 && voulu[1] >= DH / 2 + haut && cout(voulu[0], voulu[1]) + fil(voulu[0], voulu[1]) < mieux[2] + 30) return; voulu = mieux;
  };
  const poserEtiquette = (l, h, ax, ay, bout) => {
    const v = [...m.point([0, 0, 0]), ...m.point([.7, 1.1, .4]), l, h, cote].map(x => typeof x === "number" ? Math.round(x) : x).join(); const ici = performance.now(); if (v !== vue && (!voulu || ici - cherche > 140)) { vue = v; cherche = ici; chercher(l, h); }
    const dt = Math.min(.05, (ici - avant) / 1000); avant = ici; if (!place || calme) place = [voulu[0], voulu[1]]; else for (const i of [0, 1]) place[i] += (voulu[i] - place[i]) * (1 - Math.exp(-dt * 11));
    if (v !== vue || Math.hypot(voulu[0] - place[0], voulu[1] - place[1]) > .4) { if (!anime) anime = requestAnimationFrame(() => { anime = 0; if (!fini) dessine(); }); } else place = [voulu[0], voulu[1]];
    eti.setAttribute("transform", `translate(${place[0].toFixed(1)} ${place[1].toFixed(1)})`);
    const dx = ax - place[0], dy = ay - place[1], k = Math.min(1, Math.min((DL / 2 + 1) / (Math.abs(dx) || 1e-6), (DH / 2 + 1) / (Math.abs(dy) || 1e-6))), x0 = place[0] + dx * k, y0 = place[1] + dy * k, reste = Math.hypot(ax - x0, ay - y0); trace(reste > bout + 6 ? `M${x0.toFixed(1)} ${y0.toFixed(1)}L${(ax - (ax - x0) / reste * bout).toFixed(1)} ${(ay - (ay - y0) / reste * bout).toFixed(1)}` : "", fil, filB);
  };
  let R = null, cote = G.sur, normale = G.sur && G.nor[G.sur], dite = -1, etape = -1, fini = false, derniere = "";
  const force = i => { const p = i / N * (m.eclat.length - 1), k = Math.floor(p); return m.eclat[k] + ((m.eclat[k + 1] ?? m.eclat[k]) - m.eclat[k]) * (p - k); };
  /* La consigne : au doigt, celle du moment exact ; en lecture, une pour l'aller et une pour le retour, sinon elle passe trop vite. */
  const consigne = p => {
    let k = G.fixe ? 0 : G.ou(p); if (joue && !G.compose && !G.fixe) k = k < 3 ? 1 : 3; if (k === dite) return; dite = k; const t = G.etapes[k].dit; if (t === derniere) return; derniere = t;
    dit.textContent = t; if (!calme) dit.animate([{ opacity: 0, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "ease-out" });
  };
  const lire = i => { const e = G.etapes[G.ou(i / N)], a = G.angles[i]; return `${e.mot}. ${G.mot} : ${G.mesure === "s" ? Math.max(0, Math.round(a - G.dep)) + " centimètres" : Math.round(Math.abs(a)) + " degrés"}. ${e.dit}`; };
  let valeur = 0;
  /* L'angle, dessiné dans la scène puis projeté : l'arc reste juste quand on tourne autour du mannequin. */
  const dessine = () => {
    if (!G.sur) { const loin = c => m.point(G.points(c)[1])[3]; if (!cote) { cote = loin("G") <= loin("D") ? "G" : "D"; normale = G.nor[cote]; } const autre = cote === "G" ? "D" : "G"; if (loin(autre) < loin(cote) - .12) { cote = autre; normale = G.nor[cote]; } }
    const [A, B, C, dejaVu] = G.points(cote), b = m.point(B), [l, h] = m.taille(), x = p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`; let vise = b, bout = 8;
    if (G.mesure === "s") {                                          // la hausse des épaules : une petite règle entre la hauteur de départ et la hauteur du moment
      const cm = dejaVu - G.dep, bas = m.point([B[0], B[1] - cm / 100, B[2]]), dx = (cote === "G" ? 1 : -1) * (m.point(gV.plus(B, [.2, 0, 0]))[0] >= b[0] ? 1 : -1) * 30; valeur = Math.max(0, Math.round(cm)); nb.textContent = `+${valeur} cm`;
      trace(`M${b[0].toFixed(1)} ${bas[1].toFixed(1)}h${dx * 1.5}M${b[0].toFixed(1)} ${b[1].toFixed(1)}h${dx * 1.5}`, os, osB); trace(`M${(b[0] + dx).toFixed(1)} ${bas[1].toFixed(1)}V${b[1].toFixed(1)}`, arc, arcB); trace("", secteur, ombre); vise = [b[0] + dx * 1.5, (b[1] + bas[1]) / 2]; bout = 4;
    } else {
      const u = gV.unit(gV.moins(A, B)), w0 = gV.moins(C, B), grand = dejaVu > 180, ang = (grand ? dejaVu : gV.angle(u, w0)) * Math.PI / 180, n = gV.vect(u, gV.unit(w0)), l0 = Math.hypot(...n); if (l0 > .14) normale = gV.unit(n).map(x => grand ? -x : x);
      const w = gV.unit(gV.vect(normale, u)), r = Math.min(46 / b[2], .56 * Math.min(Math.hypot(...gV.moins(A, B)), Math.hypot(...w0))), P = (g, k = r) => m.point(gV.plus(gV.plus(B, u, Math.cos(g) * k), w, Math.sin(g) * k)), pas = Math.max(2, Math.ceil(ang / .16)), bord = Array.from({ length: pas + 1 }, (_, i) => x(P(ang * i / pas)));
      valeur = Math.round(Math.abs(dejaVu ?? ang * 180 / Math.PI)); nb.textContent = valeur + "°"; trace("M" + bord.join("L"), arc, arcB); trace(`M${x(b)}L${bord.join("L")}Z`, secteur, ombre); const bras = p => { const v = gV.moins(p, B), n = Math.hypot(...v), k = Math.min(1, r * 1.5 / n); return x(m.point(gV.plus(B, v, k))); }; trace(`M${bras(A)}L${x(b)}L${bras(C)}`, os, osB);
      const q = P(ang / 2), loin = p => voulu ? Math.hypot(p[0] - voulu[0], p[1] - voulu[1]) : 0; vise = loin(q) < loin(b) ? q : b; bout = vise === b ? 10 : 7;
    }
    pt.setAttribute("cx", b[0].toFixed(1)); pt.setAttribute("cy", b[1].toFixed(1));
    poserEtiquette(l, h, vise[0], vise[1], bout);
  };
  m.apres(t => { if (fini) return; const p = t / m.duree % 1; dessine(); if (R && joue) R.place(p * N, false, true); consigne(p); });

  /* La molette : la hauteur d'un trait dit à quel point on est loin du départ, sa couleur que le muscle force. */
  hote.classList.toggle("hidden", G.fixe); let tenue = false, lache = 0;
  /* Le doigt posé sur la molette arrête le mouvement ; relevé sans l'avoir tournée, le mouvement reprend. */
  const pose = () => { clearTimeout(lache); if (joue) { tenue = true; joue = false; m.lecture(false); } }, leve = () => { clearTimeout(lache); lache = setTimeout(() => { if (tenue && !fini) { tenue = false; joue = true; dite = -1; m.lecture(true); } }, 160); };
  if (!G.fixe) for (const [t, f] of [["touchstart", pose], ["mousedown", pose], ["wheel", () => { pose(); leve(); }], ["touchend", leve], ["touchcancel", leve], ["mouseup", leve], ["mouseleave", leve]]) hote.addEventListener(t, f, { passive: true });
  if (!G.fixe) {
    const place = new Map(), mets = (de, a, t) => { const i = Math.round((de + a) / 2 * N) % N, large = t.length * 7.5 + 14, trop = [...place].some(([j, u]) => Math.min(Math.abs(i - j), N - Math.abs(i - j)) * PAS < (large + u.length * 7.5 + 14) / 2); if (!trop) place.set(i, t); };
    const E = G.etapes; if (G.compose) E.forEach((e, k) => mets(e.de, E[k + 1]?.de ?? 1, e.mot)); else { place.set(0, "Départ"); mets(E[2].de, E[3].de, E[2].mot); mets(0, E[2].de, E[1].mot); mets(E[3].de, 1, E[3].mot); }
    R = Regle(hote, { n: N, pas: PAS, haut: 64, tours: 7, nom: "Avancée du mouvement", trait: i => 7 + 28 * G.loin[i], fort: i => force(i) > .84, mot: i => place.get(i) || "", lire, auChange: x => {
      if (joue || tenue) { joue = tenue = false; auDoigt?.(); } const p = x / N, k = G.ou(p); if (k !== etape) { if (etape >= 0 && typeof haptique === "function" && (G.compose || k % 2 === 0)) haptique("selection"); etape = k; } m.aller(p * m.duree);
    } }); R.place(m.etat().t / m.duree * N);
  }
  requestAnimationFrame(() => { if (!fini) fig.classList.add("geste-pret"); });
  return { joue(v) { joue = v; tenue = false; dite = -1; etape = -1; if (!v && R) R.place(m.etat().t / m.duree * N); }, etat: () => ({ valeur, cote, mot: G.mot, dit: dit.textContent, etape: G.etapes[G.fixe ? 0 : G.ou(m.etat().t / m.duree)].mot, molette: R?.valeur() }), replacer() { R?.place(m.etat().t / m.duree * N, false, true); }, retirer() { fini = true; cancelAnimationFrame(anime); m.apres(null); } };
}
window.gesteMonter = gesteMonter; window.gesteLire = gesteLire;
