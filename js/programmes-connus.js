/* =========================================================
   Ciselé — les programmes les plus suivis au monde, les mieux soutenus par les études, et leurs variantes
   Toujours là, avec ou sans membres dans le club, avec ou sans réseau. Aucun chiffre inventé : ni favoris, ni avis.
   L'ordre des plus suivis vient des visites de Lift Vault (septembre 2025 à août 2026) et des inscrits de Boostcamp.
   Tout est réécrit avec les mots de Ciselé ; les noms d'auteurs disent d'où vient la méthode, sans lien avec eux.
   Une ligne : « exercice SÉRIESxRÉPÉTITIONS repos options | note ». Options : + enchaîné avec le suivant, * prioritaire,
   r1-2 répétitions en réserve, ~a,b remplaçants. À la place des séries, @nom : une vague de js/paliers.js.
   ========================================================= */
const CONNUS_FAMILLES = {
  cinq: ["Cinq par cinq", "5×5", "disques", "Peu d'exercices, lourds, et une charge qui monte à chaque séance ou presque."],
  pct: ["Force planifiée", "%", "force", "La charge est prévue d'avance, le plus souvent d'après ton max."],
  corps: ["Corps entier", "3 j", "rack", "Tous les muscles à chaque séance."],
  hb: ["Haut / bas", "4 j", "barre", "Le haut du corps un jour, le bas le lendemain."],
  ppl: ["Push, pull, legs", "PPL", "dos", "Ce qui pousse, ce qui tire, puis les jambes."],
  muscle: ["Muscle par muscle", "10×10", "epaules", "Beaucoup de séries pour peu de muscles à la fois."],
  pdc: ["Poids du corps", "0 kg", "tapis", "Une barre, un tapis, et le corps comme charge."],
  halt: ["Haltères", "2", "halteres", "Deux haltères et un banc suffisent."] };
const CONNUS_ETUDES = {
  split: ["À volume égal, le corps entier et le split donnent les mêmes gains de force et de muscle.", "Ramos-Campo 2024, 14 études"],
  force: ["Pour la force, le mieux classé : des charges lourdes, plusieurs séries, trois fois par semaine.", "Currier 2023, 178 études"],
  muscle: ["Pour le muscle, le mieux classé : plusieurs séries, deux fois par semaine.", "Currier 2023, 178 études"],
  volume: ["Plus de séries par semaine donnent plus de muscle, mais chaque série ajoutée rapporte un peu moins.", "Pelland 2025"],
  dose: ["Une personne entraînée progresse bien entre 12 et 20 séries par muscle et par semaine.", "Baz-Valle 2022"],
  ondule: ["Chez les personnes entraînées, varier les charges dans la semaine fait gagner plus de force que les monter en ligne droite. Pour le muscle, pas de différence.", "Moesgaard 2022, 35 études"],
  ordre: ["Volume, puis vitesse, puis force : cet ordre a fait gagner plus au développé couché que l'ordre classique.", "Zourdos 2016, 18 personnes"],
  dix: ["Dix séries de dix n'ont pas fait mieux que cinq séries de dix, ni pour le muscle, ni pour la force.", "Amirthalingam 2017 et Hackett 2018"],
  une: ["Une seule série dure de 6 à 12 répétitions, deux ou trois fois par semaine, suffit à faire monter la force.", "Androulakis-Korakakis 2020"],
  temps: ["Quand le temps manque : au moins quatre séries par muscle et par semaine, avec un mouvement de jambes, un tirage et une poussée.", "Iversen 2021"],
  charge: ["Léger ou lourd, le muscle grossit autant si la série se termine près de l'échec. Pour la force, lourd fait mieux.", "Lopez 2021, 28 études"],
  hanche: ["Hip thrust et squat font grossir les fessiers autant l'un que l'autre.", "Plotkin 2023"],
  hanche2: ["Ajouter le hip thrust aux autres exercices de jambes fait gagner un peu plus de fessiers.", "Kassiano 2024"],
  pompes: ["À charge égale, pompes et développé couché ont fait gagner autant de force et de pectoraux en huit semaines.", "Kikuchi 2017, 18 personnes"] };

const LEGS_PPL = "squat-barre 3x5+ 3m* | Dernière série : le plus de répétitions propres possible;souleve-terre-roumain 3x8-12 2m;presse-a-cuisses 3x8-12 2m ~hack-squat;leg-curl 3x8-12 90s ~leg-curl-assis;mollets-debout 5x8-12 60s ~mollets-presse";
const TIRE_PPL = "tirage-vertical 3x8-12 90s ~tractions,tractions-supination;tirage-horizontal-poulie 3x8-12 90s ~rowing-machine-assis;face-pull 5x15-20 60s ~oiseau-halteres;curl-marteau 4x8-12 60s;curl-halteres-alterne 4x8-12 60s ~curl-barre";
const BRAS_PPL = "extension-corde-poulie-haute 3x8-12 60s+;elevations-laterales 3x15-20 60s;extension-nuque-haltere 3x8-12 60s+ ~extension-corde-nuque-poulie;elevations-laterales-poulie 3x15-20 60s ~elevations-laterales-machine";
const CONNUS = [
  /* ---------- Cinq par cinq ---------- */
  { id: "d15", fam: "cinq", sigle: "5×5", img: "force", nom: "5×5 classique", but: "force", niveau: "debutant", rythme: 3, alias: "stronglifts strong lifts reg park bill starr mehdi",
    mot: "Deux séances en alternance, cinq exercices, un peu plus lourd à chaque fois.", dif: "Le point de départ", etudes: ["force", "charge"],
    pour: "Tu débutes ou tu reprends, et tu veux apprendre les grands mouvements avec une règle simple.",
    monter: "Commence léger, à peu près la moitié de ce que tu peux faire. Dès que toutes les séries sont à 5, ajoute 2,5 kg la fois suivante, 5 kg au soulevé de terre.",
    coince: "Après trois séances ratées au même poids, enlève 10 % et remonte. Quand ça arrive partout, passe aux trois séries de cinq, puis à la rampe.",
    vient: "Bill Starr et Reg Park ont rendu le 5×5 célèbre entre 1960 et 1976. L'application StrongLifts en a fait le programme de débutant le plus connu.",
    adapte: "Rien. Tu peux ajouter des tractions et des dips en fin de séance quand tout devient facile.",
    d: [["Séance A", "Squat, couché, rowing", "squat-barre 5x5 3m*;developpe-couche-barre 5x5 3m;rowing-barre 5x5 3m ~rowing-pendlay"], ["Séance B", "Squat, militaire, soulevé", "squat-barre 5x5 3m*;developpe-militaire 5x5 3m;souleve-de-terre 1x5 3m | Une seule série lourde, après deux ou trois séries de montée"]] },
  { id: "d16", fam: "cinq", sigle: "3×5", img: "garage", nom: "Départ en 3×5", but: "force", niveau: "debutant", rythme: 3, alias: "starting strength rippetoe ss",
    mot: "Moins de séries que le 5×5, donc plus de fraîcheur pour ajouter du poids longtemps.", dif: "Plus court, la charge monte plus longtemps", etudes: ["force", "temps"],
    pour: "Tu débutes, tu as une barre et peu de temps, et la force compte plus que l'apparence.",
    monter: "Ajoute 2,5 kg à chaque séance sur les poussées, 5 kg sur le squat et le soulevé tant que ça passe, puis 2,5 kg.",
    coince: "Dors, mange, prends trois à cinq minutes de repos. Si ça bloque trois fois, enlève 10 % et repars.",
    vient: "Mark Rippetoe l'a popularisé en 2005 avec le livre Starting Strength.",
    adapte: "L'épaulé, difficile à apprendre seul, devient un rowing lourd.",
    d: [["Séance A", "Squat, militaire, soulevé", "squat-barre 3x5 3m*;developpe-militaire 3x5 3m;souleve-de-terre 1x5 3m"], ["Séance B", "Squat, couché, rowing", "squat-barre 3x5 3m*;developpe-couche-barre 3x5 3m;rowing-pendlay 3x5 3m ~rowing-barre"]] },
  { id: "d17", fam: "cinq", sigle: "3×5+", img: "barre", nom: "Dernière série à fond", but: "force", niveau: "debutant", rythme: 3, alias: "greyskull phrak gslp reddit beginner routine",
    mot: "Deux séries de cinq, puis une troisième où tu vas aussi loin que tu peux.", dif: "Une série ouverte, et des tractions", etudes: ["force", "charge"],
    pour: "Tu débutes et tu veux aussi du dos et des bras, sans allonger la séance.",
    monter: "La dernière série compte : 5 répétitions ou plus, tu ajoutes 2,5 kg, ou 5 kg pour les jambes. Dix ou plus, tu peux doubler.",
    coince: "Moins de 5 à la dernière série plusieurs fois de suite : enlève 10 %. Tu battras tes records de répétitions en remontant.",
    vient: "John Sheaffer a lancé l'idée vers 2010 sous le nom de Greyskull. Le forum Fitness de Reddit conseille une version proche aux débutants.",
    adapte: "Le tirage vertical remplace les tractions tant que tu n'en fais pas cinq.",
    d: [["Séance A", "Rowing, couché, squat", "rowing-barre 3x5+ 3m;developpe-couche-barre 3x5+ 3m;squat-barre 3x5+ 3m*"], ["Séance B", "Tractions, militaire, soulevé", "tractions-supination 3x5+ 3m ~tirage-vertical-prise-serree,tirage-vertical;developpe-militaire 3x5+ 3m;souleve-de-terre 3x5+ 3m*"]] },
  { id: "d18", fam: "cinq", sigle: "3 vit.", img: "sol", nom: "Semaine à trois vitesses", but: "force", niveau: "intermediaire", alias: "texas method pendlay rippetoe",
    mot: "Lundi du volume, mercredi léger, vendredi un record.", dif: "Pour quand ça ne monte plus à chaque séance", etudes: ["ondule", "force"],
    pour: "Tu ne peux plus ajouter du poids à chaque séance, mais une fois par semaine, si.",
    monter: "Le vendredi, une série de 5 plus lourde que la semaine d'avant. Réussie, ton max monte de 2,5 kg et la semaine suivante est recalculée.",
    coince: "Deux vendredis ratés de suite : Ciselé enlève 10 %. Si le lundi t'épuise, retire une série.",
    vient: "La méthode Texas, née dans la salle de Mark Rippetoe avec l'entraîneur Glenn Pendlay.",
    adapte: "Les pourcentages sont donnés d'après ton max d'entraînement, et l'épaulé devient un rowing explosif.",
    d: [["Volume", "5×5 à charge moyenne", "squat-barre @texas-volume 4m*;developpe-couche-barre @texas-volume 3m;souleve-de-terre 1x5 3m"], ["Léger", "Récupérer en bougeant", "squat-barre @texas-leger 2m;developpe-militaire 3x5 3m;tractions-supination 3xmax 2m ~tirage-vertical;extension-lombaire-banc 3x10-15 90s"], ["Record", "Une série de cinq, la plus lourde", "squat-barre @texas-record 4m*;developpe-couche-barre @texas-record 4m*;rowing-pendlay 5x5 2m ~rowing-barre"]] },
  { id: "d19", fam: "cinq", sigle: "Rampe", img: "soir", nom: "5×5 en rampe", but: "force", niveau: "intermediaire", alias: "madcow mad cow bill starr",
    mot: "Cinq séries de plus en plus lourdes, et un nouveau sommet chaque semaine.", dif: "Une seule série lourde par exercice", etudes: ["ondule", "force"],
    pour: "Tu viens du 5×5 et répéter cinq fois la même charge te fatigue trop.",
    monter: "Les séries montent jusqu'à ta charge du jour. Le vendredi, un triplé un peu plus lourd : réussi, il devient ta série de 5 du lundi suivant.",
    coince: "Triplé raté : tu gardes la même semaine. Raté deux fois, Ciselé enlève 10 %.",
    vient: "Un internaute surnommé Madcow l'a mis en tableau dans les années 2000, d'après le livre de Bill Starr, 1976.",
    adapte: "Les hausses de 2,5 % sont arrondies à ce que tu peux charger. Prends une minute de plus avant la série la plus lourde.",
    d: [["Lundi, le sommet", "Squat, couché, rowing", "squat-barre @rampe 2m*;developpe-couche-barre @rampe 2m;rowing-barre @rampe 2m;extension-lombaire-banc 2x10-15 90s+;crunch 3x12-20 90s"], ["Mercredi, plus léger", "Squat, militaire, soulevé", "squat-barre @rampe-legere 2m;developpe-militaire @rampe-quatre 2m;souleve-de-terre @rampe-quatre 3m*;releve-jambes-suspendu 3x10-15 90s ~releve-jambes-sol"], ["Vendredi, le triplé", "Le record de la semaine", "squat-barre @rampe-record 2m*;developpe-couche-barre @rampe-record 2m;rowing-barre @rampe-record 2m;dips-pectoraux 3x5-8 90s;curl-barre 3x8-12 60s+;extension-poulie 3x8-12 60s"]] },

  /* ---------- Force en pourcentages ---------- */
  { id: "d20", fam: "pct", sigle: "5/3/1", img: "disques", nom: "5/3/1 et cinq séries de dix", but: "force", niveau: "intermediaire", rang: 1, alias: "wendler 531 boring but big bbb",
    mot: "Un grand mouvement par jour : du lourd d'abord, puis du volume sur le même exercice.", dif: "Le plus suivi de tous", etudes: ["force", "volume"],
    pour: "Tu as au moins un an d'entraînement et tu veux progresser des années, pas des semaines.",
    monter: "Trois semaines qui montent, une légère. À la fin du cycle, ton max gagne 2,5 kg en haut du corps, 5 kg en bas. C'est lent exprès.",
    coince: "Si tu rates le minimum de la série marquée +, Ciselé baisse ton max de 10 % et le cycle repart.",
    vient: "Jim Wendler, ancien compétiteur de force athlétique, 2009. Cette version s'appelle Boring But Big.",
    adapte: "Les cinq séries de dix sont dans le même exercice, à 50 % : la barre reste au même endroit.",
    d: [["Militaire", "Épaules, puis dos", "developpe-militaire @531bbb 2m*;tractions 5x6-10 90s ~tirage-vertical;face-pull 3x15-20 60s"], ["Soulevé de terre", "Dos et arrière des cuisses", "souleve-de-terre @531bbb 3m*;releve-jambes-suspendu 5x10-15 60s ~releve-jambes-sol"], ["Couché", "Pectoraux, puis dos", "developpe-couche-barre @531bbb 2m*;rowing-haltere 5x10-12 90s;curl-barre 3x8-12 60s"], ["Squat", "Cuisses", "squat-barre @531bbb 3m*;leg-curl 5x10-12 60s ~leg-curl-assis;mollets-debout 4x10-15 60s"]] },
  { id: "d21", fam: "pct", sigle: "5/3/1", img: "soir", nom: "5/3/1 en trois jours", but: "force", niveau: "debutant", alias: "wendler 531 beginners debutants fsl first set last",
    mot: "Deux grands mouvements par séance, puis cinquante répétitions de poussée, de tirage et d'abdos.", dif: "Trois séances, chaque muscle deux fois", etudes: ["force", "muscle"],
    pour: "Tu connais les mouvements depuis quelques mois et tu veux déjà travailler avec une marge.",
    monter: "Même vague que le 5/3/1, avec cinq séries de cinq au poids de la première. Le max monte toutes les trois semaines, puis une semaine légère arrive à la septième.",
    coince: "Minimum raté sur une série + : ton max baisse de 10 %.",
    vient: "La version que Jim Wendler donne aux débutants, reprise par le forum Fitness de Reddit.",
    adapte: "Les exercices d'assistance sont choisis pour toi ; l'original laisse libre.",
    d: [["Squat et couché", "Puis tirage et abdos", "squat-barre @531fsl 2m*;developpe-couche-barre @531fsl 2m;tirage-vertical 4x10-15 60s ~tractions;crunch 3x15-20 60s"], ["Soulevé et militaire", "Puis pompes et jambes", "souleve-de-terre @531fsl 3m*;developpe-militaire @531fsl 2m;pompes 4x10-15 60s ~dips-pectoraux;fentes-bulgares 3x8-12 60s"], ["Couché et squat", "Puis dos et abdos", "developpe-couche-barre @531fsl 2m*;squat-barre @531fsl 2m;tirage-horizontal-poulie 4x10-15 60s ~rowing-haltere;releve-jambes-suspendu 3x10-15 60s ~releve-jambes-sol"]] },
  { id: "d22", fam: "pct", sigle: "GZ", img: "squat", nom: "Lourd, moyen, léger", but: "force", niveau: "debutant", rythme: 3, rang: 2, alias: "gzclp gzcl cody lefever",
    mot: "Chaque séance : un mouvement lourd, un moyen, un léger. Quatre séances qui tournent.", dif: "Sans pourcentages, simple à suivre", etudes: ["ondule", "muscle"],
    pour: "Tu débutes ou tu sors d'un 5×5, et tu veux de la force sans oublier le muscle.",
    monter: "Lourd et moyen : 2,5 kg de plus quand tout est fait, 5 kg pour les jambes. Léger : plus lourd quand la dernière série atteint 25 répétitions.",
    coince: "Lourd raté : garde le poids et passe à 6 séries de 2, puis 10 séries de 1. Moyen raté : passe à 3×8, puis 3×6. Ensuite, repars au début un peu plus lourd.",
    vient: "Cody Lefever, compétiteur de force athlétique, connu sur Reddit sous le nom de GZCL.",
    adapte: "Rien sur les séries. Tu peux ajouter un ou deux exercices légers de ton choix.",
    d: [["Squat lourd", "Couché moyen", "squat-barre 5x3+ 3m*;developpe-couche-barre 3x10 2m;tirage-vertical 3x15+ 60s"], ["Militaire lourd", "Soulevé moyen", "developpe-militaire 5x3+ 3m*;souleve-de-terre 3x10 2m;rowing-haltere 3x15+ 60s"], ["Couché lourd", "Squat moyen", "developpe-couche-barre 5x3+ 3m*;squat-barre 3x10 2m;tirage-vertical 3x15+ 60s"], ["Soulevé lourd", "Militaire moyen", "souleve-de-terre 5x3+ 3m*;developpe-militaire 3x10 2m;rowing-haltere 3x15+ 60s"]] },
  { id: "d23", fam: "pct", sigle: "9 sér.", img: "epaule", nom: "Neuf séries par mouvement", but: "force", niveau: "avance", rang: 3, alias: "nsuns n-suns 531 lp",
    mot: "Dix-sept séries de barre par séance. Beaucoup de travail, un nouveau max chaque semaine.", dif: "Le plus de volume, la hausse la plus rapide", etudes: ["force", "volume"],
    pour: "Tu dors bien, tu manges assez, et tu as une bonne heure par séance.",
    monter: "Tout se joue sur la série 1+ : une répétition, tu restes. Deux ou trois, 2,5 kg de plus. Au-delà, jusqu'à 7,5 kg.",
    coince: "Baisse ton max de 10 % et retire les exercices légers avant de retirer des séries lourdes.",
    vient: "Un membre de Reddit surnommé nSuns, vers 2016, d'après le 5/3/1.",
    adapte: "Version quatre jours. Les poussées et les squats secondaires se calculent d'après le mouvement principal.",
    d: [["Couché et militaire", "Volume", "developpe-couche-barre @ns-volume 2m*;developpe-militaire @ns-epaules 90s;tirage-vertical 3x8-12 60s ~tractions;curl-barre 3x8-12 60s"], ["Squat et sumo", "Lourd", "squat-barre @ns-squat 2m*;souleve-terre-sumo @ns-sumo 2m;releve-jambes-suspendu 3x10-15 60s ~releve-jambes-sol"], ["Couché lourd et prise serrée", "Lourd", "developpe-couche-barre @ns-force 2m*;developpe-couche-prise-serree @ns-serre 90s;rowing-haltere 3x8-12 60s;elevations-laterales 3x12-20 60s"], ["Soulevé et squat avant", "Lourd", "souleve-de-terre @ns-terre 3m*;front-squat @ns-front 2m;tirage-horizontal-poulie 3x8-12 60s"]] },
  { id: "d24", fam: "pct", sigle: "10.8.5.3", img: "garage", nom: "Vagues 10, 8, 5, 3", but: "force", niveau: "intermediaire", rang: 7, alias: "juggernaut method chad wesley smith",
    mot: "Seize semaines qui vont du volume à la charge, avec une semaine légère sur quatre.", dif: "Un plan de quatre mois", etudes: ["force", "volume"],
    pour: "Tu veux un objectif à quatre mois et tu aimes savoir où tu vas.",
    monter: "Quatre vagues de quatre semaines : dix, huit, cinq, puis trois répétitions. La troisième semaine se termine par une série ouverte qui décide de la hausse.",
    coince: "Minimum raté sur une série + : ton max baisse de 10 % pour la vague suivante.",
    vient: "Chad Wesley Smith, The Juggernaut Method, 2011.",
    adapte: "La hausse est plus prudente que dans l'original : trois paliers au plus, quel que soit le nombre de répétitions.",
    d: [["Squat", "Cuisses", "squat-barre @vagues 3m*;leg-curl 3x10-15 60s;fentes-bulgares 3x8-12 90s;releve-jambes-suspendu 3x10-15 60s ~releve-jambes-sol"], ["Couché", "Pectoraux et dos", "developpe-couche-barre @vagues 3m*;rowing-haltere 4x8-12 90s;ecarte-halteres 3x10-15 60s ~pec-deck;curl-halteres-alterne 3x10-15 60s"], ["Soulevé de terre", "Dos et arrière des cuisses", "souleve-de-terre @vagues 3m*;presse-a-cuisses 3x10-15 2m;extension-lombaire-banc 3x10-15 60s;crunch-poulie 3x10-15 60s ~crunch"], ["Militaire", "Épaules et dos", "developpe-militaire @vagues 3m*;tractions 4x6-10 2m ~tirage-vertical;elevations-laterales 3x12-20 60s;extension-poulie 3x10-15 60s"]] },
  { id: "d25", fam: "pct", sigle: "3 j", img: "course", nom: "Fort avec peu de temps", but: "force", niveau: "intermediaire", rang: 6, alias: "tactical barbell operator k black militaire pompier",
    mot: "Trois mouvements, trois fois par semaine, six semaines qui se répètent.", dif: "Le plus court, laisse de l'énergie pour autre chose", etudes: ["force", "temps"],
    pour: "Tu cours, tu nages ou tu joues à côté, et la musculation doit rendre plus fort sans vider.",
    monter: "Six semaines entre 70 et 95 % de ton max d'entraînement, jamais à l'échec. À la fin, le max gagne 2,5 kg en haut, 5 kg en bas.",
    coince: "Une semaine lourde ratée : ton max baisse de 10 % pour les six suivantes. Tu peux aussi faire trois séries au lieu de quatre.",
    vient: "Le modèle Operator du livre Tactical Barbell, écrit pour les métiers de terrain.",
    adapte: "Calculé sur le max d'entraînement, donc un peu plus léger que l'original.",
    d: [["Séance 1", "Squat, couché, tractions", "squat-barre @operateur 2m*;developpe-couche-barre @operateur 2m;tractions 3x5-8 2m ~tirage-vertical"], ["Séance 2", "Squat, couché, tractions", "squat-barre @operateur 2m*;developpe-couche-barre @operateur 2m;tractions 3x5-8 2m ~tirage-vertical"], ["Séance 3", "Avec le soulevé de terre", "squat-barre @operateur 2m*;developpe-couche-barre @operateur 2m;souleve-de-terre @operateur-terre 3m"]] },
  { id: "d26", fam: "pct", sigle: "V.V.F", img: "force", nom: "Volume, vitesse, force", but: "force", niveau: "intermediaire", preuve: 3, alias: "dup hps ondule zourdos daily undulating periodization",
    mot: "Trois séances, trois charges différentes sur les mêmes mouvements.", dif: "L'ordre testé en laboratoire", etudes: ["ordre", "ondule"], direct: true,
    pour: "Tu t'entraînes depuis plus d'un an et tu vises un meilleur max au squat et au couché.",
    monter: "Le jour de force se termine par une série ouverte : chaque répétition au-dessus de quatre fait monter ton max.",
    coince: "Deux jours de force ratés de suite : Ciselé enlève 10 %. Le jour de vitesse ne doit jamais être dur.",
    vient: "La périodisation ondulée, dans l'ordre volume, vitesse, force étudié par Michael Zourdos.",
    adapte: "Le tirage et l'arrière des cuisses sont ajoutés ; l'étude ne portait que sur trois mouvements.",
    d: [["Volume", "Huit répétitions", "squat-barre @ondule-volume 2m*;developpe-couche-barre @ondule-volume 2m;rowing-barre 3x8-12 90s;leg-curl 3x8-12 90s"], ["Vitesse", "Deux répétitions rapides", "squat-barre @ondule-vitesse 2m*;developpe-couche-barre @ondule-vitesse 2m;souleve-de-terre 3x3 3m;tirage-vertical 3x8-12 90s"], ["Force", "Quatre répétitions lourdes", "squat-barre @ondule-force 4m*;developpe-couche-barre @ondule-force 3m;rowing-pendlay 3x5-8 2m;crunch-poulie 3x10-15 60s ~crunch"]] },

  /* ---------- Corps entier ---------- */
  { id: "d34", fam: "corps", sigle: "3 j", img: "epaules", nom: "Corps entier, trois jours", but: "masse", niveau: "intermediaire", preuve: 1, alias: "full body fullbody full-body",
    mot: "Chaque muscle trois fois par semaine, avec des exercices qui changent.", dif: "Trois séances différentes", etudes: ["split", "force", "muscle"],
    pour: "Tu as trois soirs par semaine et tu veux du muscle et de la force.",
    monter: "Reste dans la fourchette. Toutes les séries en haut : un peu plus lourd la fois suivante.",
    coince: "Ajoute une série sur le muscle qui traîne plutôt qu'un exercice de plus.",
    vient: "La forme la plus ancienne de la musculation, et la plus pratiquée en France avec le haut / bas.",
    adapte: "Un mouvement lourd par séance, le reste plus léger pour récupérer d'un jour sur l'autre.",
    d: [["Séance A", "Squat en premier", "squat-barre 3x5-8 3m* ~hack-squat;developpe-couche-halteres 3x8-12 2m;rowing-barre 3x8-12 2m;leg-curl 3x10-15 90s;elevations-laterales 3x12-20 60s;curl-barre 2x8-12 60s"], ["Séance B", "Couché en premier", "developpe-couche-barre 3x5-8 3m*;tirage-vertical 3x8-12 2m ~tractions;presse-a-cuisses 3x10-15 2m;hip-thrust 3x8-12 2m;face-pull 3x15-20 60s;extension-corde-poulie-haute 2x10-15 60s"], ["Séance C", "Soulevé en premier", "souleve-terre-roumain 3x5-8 3m*;developpe-militaire 3x6-10 2m ~developpe-halteres-assis;fentes-bulgares 3x8-12 90s;tirage-horizontal-poulie 3x8-12 90s;ecarte-poulie-vis-a-vis 3x10-15 60s ~pec-deck;mollets-debout 3x10-15 60s"]] },
  { id: "d35", fam: "corps", sigle: "2 j", img: "cordes", nom: "L'essentiel en deux séances", but: "forme", niveau: "debutant", preuve: 4, alias: "minimal dose minimum effective court rapide",
    mot: "Le minimum qui marche : trois paires d'exercices par séance.", dif: "Deux séances de moins d'une demi-heure", etudes: ["temps", "une"],
    pour: "Tu manques de temps, ou tu veux garder tes muscles pendant une période chargée.",
    monter: "Enchaîne les deux exercices d'une paire, puis repose-toi. Va près de l'échec : c'est ce qui compense le peu de séries.",
    coince: "Ajoute une série par exercice avant d'ajouter une séance.",
    vient: "Les recommandations des études sur le temps minimal d'entraînement.",
    adapte: "Un mouvement de jambes, une poussée et un tirage à chaque séance, comme conseillé.",
    d: [["Séance A", "Trois paires", "presse-a-cuisses 3x6-12 60s+ r1-2 ~squat-barre;tirage-horizontal-poulie 3x6-12 60s r1-2;developpe-machine-convergente 3x6-12 60s+ r1-2 ~developpe-couche-halteres;crunch 2x12-20 60s"], ["Séance B", "Trois paires", "souleve-terre-roumain 3x6-12 60s+ r1-2 ~leg-curl;developpe-halteres-assis 3x6-12 60s r1-2;tirage-vertical 3x6-12 60s+ r1-2 ~tractions;squat-gobelet 2x10-15 60s"]] },

  /* ---------- Haut / bas ---------- */
  { id: "d31", fam: "hb", sigle: "4 j", img: "barre", nom: "Haut / bas, quatre jours", but: "masse", niveau: "intermediaire", preuve: 2, alias: "upper lower half body halfbody",
    mot: "Chaque muscle deux fois par semaine : une fois lourd, une fois plus long.", dif: "L'équilibre temps et résultats", etudes: ["muscle", "dose", "volume"],
    pour: "Tu as quatre séances et tu veux du muscle partout, sans y passer six jours.",
    monter: "Toutes les séries en haut de la fourchette : 2,5 kg de plus, 5 kg pour les jambes.",
    coince: "Un muscle stagne depuis un mois : ajoute deux séries par semaine pour lui, pas pour tous.",
    vient: "Le découpage le plus conseillé aux personnes entraînées, sous le nom de half body en France.",
    adapte: "Le nombre de séries est réglé sur les fourchettes des études, entre 10 et 20 par muscle.",
    d: [["Haut, lourd", "Pectoraux, dos, épaules", "developpe-couche-barre 4x5-8 3m*;rowing-barre 4x5-8 3m*;developpe-halteres-assis 3x8-12 2m;tirage-vertical 3x8-12 90s;curl-barre 3x8-12 60s+;extension-corde-poulie-haute 3x8-12 60s"], ["Bas, lourd", "Cuisses et fessiers", "squat-barre 4x5-8 3m*;souleve-terre-roumain 3x6-10 2m;leg-extension 3x10-15 60s+;leg-curl 3x10-15 60s;mollets-debout 4x8-12 60s;crunch-poulie 3x10-15 60s ~crunch"], ["Haut, plus long", "Dos, pectoraux, bras", "tractions 4x6-10 2m* ~tirage-vertical;developpe-incline-halteres 4x8-12 2m;tirage-horizontal-poulie 3x10-12 90s;ecarte-poulie-vis-a-vis 3x12-15 60s ~pec-deck;elevations-laterales 4x12-20 60s;curl-incline 3x10-15 60s+;extension-nuque-haltere 3x10-15 60s"], ["Bas, plus long", "Fessiers et cuisses", "hip-thrust 4x8-12 2m*;presse-a-cuisses 4x10-15 2m;fentes-bulgares 3x8-12 90s;leg-curl-assis 3x10-15 60s;mollets-assis 4x12-20 60s"]] },
  { id: "d32", fam: "hb", sigle: "F+V", img: "disques", nom: "Deux jours lourds, deux jours longs", but: "masse", niveau: "intermediaire", rang: 4, alias: "phul power hypertrophy upper lower",
    mot: "La moitié de la semaine pour la force, l'autre pour le volume.", dif: "Force et muscle dans la même semaine", etudes: ["muscle", "ondule"],
    pour: "Tu veux des bras et un bon squat, et tu n'as pas envie de choisir.",
    monter: "Jours lourds : 3 à 5 répétitions, plus lourd dès que tout est à 5. Jours longs : 8 à 12, même règle à 12.",
    coince: "Fatigue aux jours lourds : enlève la dernière série du soulevé de terre avant tout le reste.",
    vient: "Brandon Campbell, publié par Muscle & Strength, sous le nom de PHUL.",
    adapte: "Une série de moins sur quelques exercices, pour rester sous une heure.",
    d: [["Haut, force", "3 à 5 répétitions", "developpe-couche-barre 4x3-5 3m*;developpe-incline-halteres 3x6-10 2m;rowing-barre 4x3-5 3m*;tirage-vertical 3x6-10 2m;developpe-militaire 2x5-8 2m;curl-barre 2x6-10 60s+;barre-au-front 2x6-10 60s"], ["Bas, force", "3 à 5 répétitions", "squat-barre 4x3-5 3m*;souleve-de-terre 3x3-5 3m*;presse-a-cuisses 3x10-15 2m;leg-curl 3x6-10 90s;mollets-debout 4x6-10 60s"], ["Haut, volume", "8 à 12 répétitions", "developpe-incline-barre 3x8-12 2m;ecarte-halteres 3x8-12 60s ~pec-deck;tirage-horizontal-poulie 3x8-12 90s;rowing-haltere 3x8-12 90s;elevations-laterales 4x8-12 60s;curl-incline 3x8-12 60s+;extension-poulie 3x8-12 60s"], ["Bas, volume", "8 à 15 répétitions", "front-squat 3x8-12 2m ~hack-squat;fentes-marchees 3x8-12 90s;leg-extension 3x10-15 60s;leg-curl-assis 3x10-15 60s;mollets-assis 3x8-12 60s;mollets-presse 3x8-12 60s"]] },
  { id: "d33", fam: "hb", sigle: "5 j", img: "dos", nom: "Force, vitesse et volume", but: "masse", niveau: "avance", rang: 8, alias: "phat layne norton power hypertrophy adaptive training",
    mot: "Deux jours lourds, puis trois jours longs qui commencent par des séries rapides.", dif: "Cinq jours, le plus complet", etudes: ["dose", "volume", "ondule"],
    pour: "Tu t'entraînes depuis plusieurs années et tu récupères bien.",
    monter: "Jours lourds : plus de poids dès que tout est à 5. Les séries rapides suivent, elles sont calculées d'après ta dernière charge lourde.",
    coince: "Trop fatigué : garde les deux jours lourds, retire un tiers des séries des jours longs pendant deux semaines.",
    vient: "Layne Norton, docteur en nutrition et compétiteur, sous le nom de PHAT.",
    adapte: "Les exercices en double sont regroupés : l'original dépasse souvent une heure et demie.",
    d: [["Haut, force", "3 à 5 répétitions", "rowing-pendlay 3x3-5 3m*;tractions-lestees 2x6-10 2m ~tirage-vertical;developpe-couche-halteres 3x3-5 3m*;dips-pectoraux 2x6-10 2m;developpe-halteres-assis 3x6-10 2m;curl-barre 3x6-10 60s+;barre-au-front 3x6-10 60s"], ["Bas, force", "3 à 5 répétitions", "squat-barre 3x3-5 4m*;hack-squat 2x6-10 2m ~presse-a-cuisses;leg-extension 2x6-10 90s;souleve-terre-jambes-tendues 3x5-8 2m;leg-curl 2x6-10 90s;mollets-debout 3x6-10 60s"], ["Dos et épaules", "Vitesse, puis volume", "rowing-pendlay @vitesse 90s;tractions 3x8-12 90s ~tirage-vertical;tirage-horizontal-poulie 3x8-12 90s;tirage-vertical-prise-serree 2x15-20 60s;developpe-arnold 3x8-12 90s;elevations-laterales 3x12-20 60s"], ["Jambes", "Vitesse, puis volume", "squat-barre @vitesse 90s;hack-squat 3x8-12 2m ~presse-a-cuisses;leg-extension 3x15-20 60s;souleve-terre-roumain 3x8-12 2m;leg-curl-assis 2x12-15 60s;mollets-assis 4x10-15 60s"], ["Pectoraux et bras", "Vitesse, puis volume", "developpe-couche-halteres @vitesse 90s;developpe-incline-halteres 3x8-12 90s;ecarte-poulie-vis-a-vis 2x15-20 60s;curl-pupitre 3x8-12 60s+;extension-nuque-haltere 3x8-12 60s;curl-concentration 2x12-15 60s+;extension-corde-poulie-haute 2x12-15 60s"]] },

  /* ---------- Push, pull, legs ---------- */
  { id: "d28", fam: "ppl", sigle: "PPL 3", img: "epaule", nom: "Push, pull, legs, trois jours", but: "masse", niveau: "debutant", alias: "ppl push pull legs pousser tirer jambes",
    mot: "Une séance pour pousser, une pour tirer, une pour les jambes.", dif: "La version simple", etudes: ["split", "volume"],
    pour: "Tu as trois séances et tu préfères te concentrer sur peu de muscles à la fois.",
    monter: "Toutes les séries en haut de la fourchette : un peu plus lourd.",
    coince: "Chaque muscle n'est travaillé qu'une fois par semaine. Dès que tu peux venir quatre jours, le haut / bas fera mieux.",
    vient: "Un découpage devenu un classique des salles dans les années 2000.",
    adapte: "Un peu plus de séries que d'habitude, pour compenser la seule séance par muscle.",
    d: [["Pousser", "Pectoraux, épaules, triceps", "developpe-couche-barre 4x6-10 2m*;developpe-halteres-assis 3x8-12 2m;ecarte-poulie-vis-a-vis 3x10-15 60s ~pec-deck;elevations-laterales 4x12-20 60s;extension-corde-poulie-haute 3x10-15 60s"], ["Tirer", "Dos et biceps", "tirage-vertical 4x6-10 2m* ~tractions;rowing-barre 3x8-12 2m;tirage-horizontal-poulie 3x10-12 90s;face-pull 3x15-20 60s;curl-barre 3x8-12 60s;curl-marteau 2x10-15 60s"], ["Jambes", "Cuisses, fessiers, mollets", "squat-barre 4x6-10 3m* ~hack-squat;souleve-terre-roumain 3x8-12 2m;presse-a-cuisses 3x10-15 2m;leg-curl-assis 3x10-15 60s;mollets-debout 4x10-15 60s;crunch-poulie 3x10-15 60s ~crunch"]] },
  { id: "d27", fam: "ppl", sigle: "PPL 6", img: "soir", nom: "Push, pull, legs, six jours", but: "masse", niveau: "intermediaire", rang: 5, alias: "reddit ppl metallicadpa push pull legs",
    mot: "Un mouvement lourd qui ouvre la séance, puis du volume. Deux tours par semaine.", dif: "La version de Reddit, la plus copiée", etudes: ["muscle", "dose", "volume"],
    pour: "Tu aimes venir presque tous les jours, pour des séances d'une heure.",
    monter: "Premier exercice : 2,5 kg de plus à chaque fois que la dernière série dépasse 5, 5 kg au squat et au soulevé. Les autres : plus lourd quand tout est à 12.",
    coince: "Trois échecs sur le mouvement lourd : 10 % de moins, et remonte. Épaules fatiguées : garde une seule des deux élévations.",
    vient: "Publié sur Reddit par le membre Metallicadpa. Un des programmes les plus partagés du site.",
    adapte: "La seconde série d'élévations se fait à la poulie, pour ne pas répéter deux fois le même exercice.",
    d: [["Tirer, soulevé", "Dos et biceps", "souleve-de-terre 1x5+ 3m* | Une seule série lourde, après deux ou trois séries de montée;" + TIRE_PPL], ["Pousser, couché", "Pectoraux, épaules, triceps", "developpe-couche-barre 5x5+ 3m*;developpe-militaire 3x8-12 2m;developpe-incline-halteres 3x8-12 2m;" + BRAS_PPL], ["Jambes", "Cuisses et mollets", LEGS_PPL], ["Tirer, rowing", "Dos et biceps", "rowing-barre 5x5+ 3m*;" + TIRE_PPL], ["Pousser, militaire", "Épaules, pectoraux, triceps", "developpe-militaire 5x5+ 3m*;developpe-couche-barre 3x8-12 2m;developpe-incline-halteres 3x8-12 2m;" + BRAS_PPL], ["Jambes, encore", "Cuisses et mollets", LEGS_PPL]] },
  { id: "d29", fam: "ppl", sigle: "5 j", img: "rack", nom: "Haut, bas, puis PPL", but: "masse", niveau: "intermediaire", preuve: 6, alias: "ppl ul upper lower push pull legs hybride pplul",
    mot: "Cinq séances, chaque muscle deux fois : le meilleur des deux découpages.", dif: "Cinq jours, sans répétition", etudes: ["muscle", "dose"],
    pour: "Tu peux venir cinq fois et tu veux du volume sans répéter la même séance.",
    monter: "Les deux premiers jours sont lourds : 5 à 8. Les trois suivants plus longs : 8 à 20. Même règle partout, du poids quand tu touches le haut.",
    coince: "Prends une semaine allégée toutes les six à huit semaines, puis reprends tes charges.",
    vient: "Un mélange né chez les pratiquants naturels, très suivi depuis quelques années.",
    adapte: "Séries réglées entre 12 et 20 par muscle et par semaine.",
    d: [["Haut, lourd", "Pectoraux et dos", "developpe-couche-barre 4x5-8 3m*;rowing-barre 4x5-8 3m*;developpe-halteres-assis 3x8-10 2m;tirage-vertical 3x8-10 2m;curl-barre 2x8-12 60s+;extension-poulie 2x8-12 60s"], ["Bas, lourd", "Cuisses", "squat-barre 4x5-8 3m*;souleve-terre-roumain 3x6-10 2m;leg-extension 2x10-15 60s;leg-curl 3x10-15 60s;mollets-debout 4x8-12 60s"], ["Pousser", "Pectoraux, épaules, triceps", "developpe-incline-halteres 4x8-12 2m*;developpe-machine-convergente 3x10-12 90s;ecarte-poulie-vis-a-vis 2x12-15 60s;elevations-laterales 4x12-20 60s;extension-corde-nuque-poulie 3x10-15 60s"], ["Tirer", "Dos et biceps", "tractions 4x6-10 2m* ~tirage-vertical;rowing-haltere 3x8-12 90s;tirage-bras-tendus 2x12-15 60s;oiseau-halteres 3x12-20 60s ~pec-deck-inverse;curl-incline 3x10-15 60s"], ["Jambes", "Fessiers et cuisses", "hip-thrust 4x8-12 2m*;presse-a-cuisses 3x10-15 2m;leg-curl-assis 3x10-15 60s;leg-extension 2x12-15 60s;mollets-assis 3x12-20 60s;releve-jambes-suspendu 3x10-15 60s ~releve-jambes-sol"]] },
  { id: "d30", fam: "ppl", sigle: "Âge d'or", img: "garage", nom: "L'âge d'or", but: "masse", niveau: "avance", rythme: 6, alias: "arnold split schwarzenegger golden era bro six jours",
    mot: "Pectoraux avec dos, épaules avec bras, puis jambes. Deux tours par semaine.", dif: "Muscles opposés ensemble", etudes: ["dose", "volume"],
    pour: "Tu as six jours, une bonne récupération, et envie de travailler les bras à part.",
    monter: "Alterne une poussée et un tirage. Tout en haut de la fourchette : un peu plus lourd.",
    coince: "Passe de six à cinq séances et laisse le cycle glisser d'une semaine sur l'autre : Ciselé reprend où tu en étais.",
    vient: "Le découpage des culturistes des années 1970, rendu célèbre par Arnold Schwarzenegger.",
    adapte: "Environ deux fois moins de séries que les routines d'époque, au-delà de ce qu'une personne naturelle récupère.",
    d: [["Pectoraux et dos", "Une poussée, un tirage", "developpe-couche-barre 3x6-10 2m*;tractions 3x6-10 2m* ~tirage-vertical;developpe-incline-halteres 3x8-12 2m;rowing-barre 3x8-12 2m;pull-over 3x10-15 60s;crunch 3x15-20 60s"], ["Épaules et bras", "Biceps contre triceps", "developpe-militaire 3x6-10 2m*;elevations-laterales 4x12-20 60s;oiseau-halteres 3x12-20 60s;curl-barre 3x8-12 60s+;barre-au-front 3x8-12 60s;curl-incline 2x10-15 60s+;extension-nuque-haltere 2x10-15 60s"], ["Jambes", "Cuisses et mollets", "squat-barre 3x6-10 3m*;souleve-terre-jambes-tendues 3x8-12 2m;fentes-marchees 2x10-12 90s;leg-curl 3x10-15 60s;mollets-debout 4x10-15 60s;releve-jambes-suspendu 3x10-15 60s ~releve-jambes-sol"]] },

  /* ---------- Muscle par muscle ---------- */
  { id: "d36", fam: "muscle", sigle: "1/jour", img: "epaule", nom: "Un muscle par jour", but: "masse", niveau: "intermediaire", alias: "bro split split cinq jours",
    mot: "Pectoraux, dos, jambes, épaules, bras. Le split des salles.", dif: "Un muscle, toute la séance", etudes: ["split", "volume"],
    pour: "Tu viens cinq jours et tu aimes sentir un seul muscle travailler longtemps.",
    monter: "Un peu plus lourd dès que toutes les séries touchent le haut de la fourchette.",
    coince: "Si un muscle ne suit pas, travaille-le une seconde fois dans la semaine : en fin de séance, deux exercices suffisent.",
    vient: "La routine la plus vue dans les magazines depuis les années 1990.",
    adapte: "Le dos et les pectoraux reçoivent un rappel dans la semaine : une seule séance longue rapporte moins.",
    d: [["Pectoraux", "Et un rappel de dos", "developpe-couche-barre 4x6-10 2m*;developpe-incline-halteres 4x8-12 2m;dips-pectoraux 3x8-12 90s;ecarte-poulie-vis-a-vis 3x12-15 60s ~pec-deck;tirage-vertical 3x10-15 60s"], ["Dos", "Largeur, puis épaisseur", "tractions 4x6-10 2m* ~tirage-vertical;rowing-barre 4x6-10 2m;tirage-horizontal-poulie 3x10-12 90s;tirage-bras-tendus 3x12-15 60s;shrugs-halteres 3x10-15 60s"], ["Jambes", "Tout le bas du corps", "squat-barre 4x6-10 3m*;souleve-terre-roumain 4x8-12 2m;presse-a-cuisses 3x10-15 2m;leg-extension 3x12-15 60s;leg-curl 4x10-15 60s;mollets-debout 5x10-15 60s"], ["Épaules", "Et un rappel de pectoraux", "developpe-militaire 4x6-10 2m*;elevations-laterales 5x12-20 60s;oiseau-halteres 4x12-20 60s;face-pull 3x15-20 60s;pec-deck 3x10-15 60s"], ["Bras et abdos", "Biceps contre triceps", "curl-barre 4x8-12 60s+;developpe-couche-prise-serree 4x8-12 90s;curl-incline 3x10-15 60s+;extension-nuque-haltere 3x10-15 60s;curl-marteau 3x10-15 60s+;extension-corde-poulie-haute 3x10-15 60s;crunch-poulie 4x10-15 60s ~crunch"]] },
  { id: "d37", fam: "muscle", sigle: "10×10", img: "disques", nom: "Dix fois dix", but: "masse", niveau: "avance", alias: "gvt german volume training poliquin volume allemand",
    mot: "Cent répétitions sur un seul mouvement, au même poids, chrono en main.", dif: "Le défi, un mois ou un mois et demi", etudes: ["dix", "dose"], direct: true,
    pour: "Tu veux casser la routine quelques semaines et tu sais déjà bien exécuter ces mouvements.",
    monter: "Prends environ 60 % de ton max. Les premières séries paraissent faciles, c'est normal. Dix séries de dix réussies : 2,5 à 5 kg de plus.",
    coince: "Garde le poids même si tu tombes à huit répétitions. Après six semaines, passe à autre chose.",
    vient: "Utilisé par l'entraîneur allemand Rolf Feser dans les années 1970, puis diffusé par Charles Poliquin.",
    adapte: "Une semaine de trois séances, au lieu d'un tour de cinq jours. Le cinq fois dix donne les mêmes résultats en deux fois moins de temps.",
    d: [["Pectoraux et dos", "10×10", "developpe-couche-barre 10x10 90s*;tirage-vertical 10x10 90s* ~tirage-horizontal-poulie;ecarte-halteres 3x10-12 60s+;rowing-haltere 3x10-12 60s"], ["Jambes et abdos", "10×10", "squat-barre 10x10 2m* ~hack-squat;leg-curl 10x10 60s ~leg-curl-assis;mollets-assis 3x15-20 60s+;crunch 3x15-20 60s"], ["Épaules et bras", "10×10", "dips-pectoraux 10x10 90s ~extension-poulie;curl-marteau 10x10 60s;elevations-laterales 3x12-15 60s+;oiseau-halteres 3x12-15 60s"]] },
  { id: "d38", fam: "muscle", sigle: "5×10", img: "force", nom: "Cinq fois dix", but: "masse", niveau: "intermediaire", preuve: 5, alias: "gvt modifie german volume training etude",
    mot: "Le dix fois dix, coupé en deux par les chercheurs. Même résultat.", dif: "Deux fois moins de séries, autant de muscle", etudes: ["dix", "volume"], direct: true,
    pour: "Tu aimes le volume et les règles simples, mais pas les séances interminables.",
    monter: "Même poids sur les cinq séries. Cinq fois dix réussi : 2,5 kg de plus, 5 kg pour les jambes.",
    coince: "Prends une minute de repos en plus avant de baisser le poids.",
    vient: "La version courte comparée au 10×10 dans deux études, en 2017 et 2018.",
    adapte: "Les exercices secondaires de l'étude sont gardés, le squat remplace la presse en premier.",
    d: [["Pectoraux et dos", "5×10", "developpe-couche-barre 5x10 90s*;tirage-vertical 5x10 90s*;developpe-incline-halteres 3x8-12 90s;tirage-horizontal-poulie 3x8-12 90s;crunch 3x15-20 60s"], ["Jambes", "5×10", "squat-barre 5x10 2m* ~presse-a-cuisses;leg-curl 5x10 90s ~leg-curl-assis;fentes-marchees 3x8-12 90s;leg-extension 3x10-15 60s;mollets-debout 4x12-20 60s"], ["Épaules et bras", "5×10", "developpe-militaire 5x10 90s* ~developpe-halteres-assis;rowing-menton 4x10-12 60s ~elevations-laterales;extension-poulie 4x8-12 60s+;curl-barre 4x8-12 60s"]] },
  { id: "d45", fam: "muscle", sigle: "1 série", img: "mains", nom: "Une série, à fond", but: "masse", niveau: "avance", alias: "heavy duty mentzer hit high intensity dorian yates",
    mot: "Une seule série par exercice, menée jusqu'au bout. La séance la plus courte.", dif: "Tout l'inverse du 10×10", etudes: ["une", "volume", "charge"],
    pour: "Tu maîtrises tes mouvements, tu sais aller à l'échec sans tricher, et tu as peu de temps.",
    monter: "Échauffe-toi avec deux séries légères, puis une vraie série lente. Plus lourd dès que tu dépasses le haut de la fourchette.",
    coince: "Les études sont claires : plus de séries donnent plus de muscle. Quand ça stagne, passe à deux séries.",
    vient: "La méthode Heavy Duty de Mike Mentzer, reprise dans les années 1990 par Dorian Yates.",
    adapte: "Surtout des machines : aller à l'échec y est plus sûr que sous une barre.",
    d: [["Pectoraux et dos", "Une série par exercice", "pec-deck 1x8-12 90s r0 ~ecarte-poulie-vis-a-vis;developpe-machine-convergente 1x6-10 2m r0 ~developpe-incline-barre;tirage-vertical-prise-serree 1x6-10 2m r0;rowing-machine-assis 1x6-10 2m r0;extension-lombaire-banc 1x10-15 90s r1"], ["Jambes", "Une série par exercice", "leg-extension 1x10-15 90s r0;presse-a-cuisses 1x8-15 2m r0;leg-curl 1x8-12 2m r0;mollets-debout 1x12-20 90s r0;crunch-machine 1x10-15 90s r0 ~crunch"], ["Épaules et bras", "Une série par exercice", "elevations-laterales-machine 1x8-12 90s r0 ~elevations-laterales;pec-deck-inverse 1x8-12 90s r0;curl-machine 1x6-10 2m r0 ~curl-barre;extension-poulie 1x8-12 90s r0;dips-machine 1x6-10 2m r0"]] },
  { id: "d44", fam: "muscle", sigle: "Fessiers", img: "tapis", nom: "Fessiers et jambes", but: "masse", niveau: "debutant", preuve: 7, alias: "glutes booty hip thrust contreras fessier",
    mot: "Trois séances de bas du corps, avec assez de haut pour rester équilibré.", dif: "Un muscle en priorité", etudes: ["hanche", "hanche2", "volume"],
    pour: "Tu veux des fessiers et des cuisses plus forts, sans abandonner le dos ni les épaules.",
    monter: "Hip thrust et squat : 5 kg de plus quand toutes les séries touchent le haut. Marque une seconde en haut du hip thrust.",
    coince: "Ajoute deux séries de fentes ou d'abduction, pas un quatrième jour de hip thrust.",
    vient: "Les programmes de Bret Contreras ont rendu le hip thrust célèbre.",
    adapte: "Le squat garde sa place : les études montrent que les deux se valent, et qu'ils se complètent.",
    d: [["Hip thrust en premier", "Fessiers et dos", "hip-thrust 4x8-12 2m* ~hip-thrust-machine;fentes-bulgares 3x8-12 90s;tirage-vertical 3x8-12 90s;leg-curl 3x10-15 60s;abduction-machine 3x15-20 60s ~marche-laterale-elastique"], ["Squat en premier", "Cuisses et épaules", "squat-barre 4x6-10 2m* ~squat-gobelet,presse-a-cuisses;souleve-terre-roumain 3x8-12 2m;developpe-halteres-assis 3x8-12 90s;kickback-fessier-poulie 3x12-15 60s ~donkey-kicks;elevations-laterales 3x12-20 60s"], ["Arrière des cuisses", "Fessiers et haut du corps", "hip-thrust 3x10-15 2m*;presse-cuisses-pieds-hauts 3x10-15 2m ~presse-a-cuisses;rowing-haltere 3x8-12 90s;developpe-couche-halteres 3x8-12 90s;extension-hanche-banc 3x12-15 60s;planche 3x30-45_s 60s"]] },

  /* ---------- Poids du corps ---------- */
  { id: "d39", fam: "pdc", sigle: "0 kg", img: "tapis", nom: "Corps entier à la barre", but: "forme", niveau: "debutant", rythme: 3, lieu: "corps", mat: "rue", alias: "recommended routine reddit bodyweightfitness calisthenics street workout rr",
    mot: "Trois paires d'exercices et du gainage. La même séance, trois fois par semaine.", dif: "La base, une seule séance à connaître", etudes: ["pompes", "charge", "temps"],
    pour: "Tu as une barre de traction ou un parc, et aucune envie d'abonnement.",
    monter: "Trois séries de huit réussies : passe à une version plus dure du mouvement, pas à plus de répétitions.",
    coince: "Reviens à la version plus facile en descendant très lentement, cinq secondes par répétition.",
    vient: "La routine conseillée par le forum Bodyweight Fitness de Reddit, écrite par ses membres.",
    adapte: "Les remplaçants plus faciles et plus durs sont déjà choisis : touche l'exercice pour en changer.",
    d: [["Corps entier", "Trois paires, puis gainage", "tractions 3x5-8 90s+ ~tractions-negatives,tractions-lestees,tractions-archer;fentes-bulgares 3x5-8 90s ~squat-poids-du-corps,pistol-squat;dips-pectoraux 3x5-8 90s+ ~dips-banc,pompes-diamant;nordic-curl 3x5-8 90s ~pont-fessier,souleve-terre-unijambiste;rowing-inverse 3x5-8 90s+ ~front-lever-groupe;pompes 3x5-8 90s ~pompes-inclinees,pompes-diamant,pompes-archer;planche 3x20-45_s 60s+;gainage-lateral 3x20-40_s 60s+;superman 3x8-12 60s"]] },
  { id: "d40", fam: "pdc", sigle: "20", img: "dos", nom: "Vers vingt tractions", but: "force", niveau: "intermediaire", lieu: "corps", mat: "rue", alias: "armstrong pull up tractions marines pyramide",
    mot: "Quatre séances courtes, chacune avec sa façon de compter.", dif: "Un seul but : plus de tractions", etudes: ["force", "volume"],
    pour: "Tu fais déjà cinq tractions propres et tu en veux le double.",
    monter: "Note ton total de chaque séance. Il doit monter d'une ou deux répétitions par semaine, toutes séries comprises.",
    coince: "Coudes sensibles : une semaine avec les jours 2 et 3 seulement. En dessous de cinq tractions, commence par les négatives.",
    vient: "Le major Charles Armstrong, du corps des Marines, l'a écrit pour préparer un record.",
    adapte: "Quatre jours au lieu de cinq, et les pompes du matin rejoignent la séance.",
    d: [["Au maximum", "Cinq séries", "tractions 5xmax 90s* | Arrête quand la répétition n'est plus propre;pompes 3xmax 60s"], ["Pyramide", "1, 2, 3, 4, puis on redescend", "tractions @pyramide 45s*;pompes-diamant 3x8-12 60s"], ["Trois prises", "Large, supination, à l'horizontale", "tractions 3x4-6 60s*;tractions-supination 3x4-6 60s;rowing-inverse 3x8-12 60s"], ["Petites séries", "Beaucoup, jamais dures", "tractions 9x3 60s* | Trois répétitions faciles, dos bien engagé;pompes 3xmax 60s;suspension-barre 3x20-40_s 60s"]] },
  { id: "d41", fam: "pdc", sigle: "100", img: "aube", nom: "Cap sur cent pompes", but: "forme", niveau: "debutant", lieu: "corps", mat: "corps", alias: "hundred push ups cent pompes 100",
    mot: "Trois séances courtes : volume, variantes, puis maximum.", dif: "Rien à acheter, nulle part où aller", etudes: ["pompes", "charge"],
    pour: "Tu veux commencer quelque part, chez toi, ce soir.",
    monter: "Le troisième jour, additionne tes répétitions : c'est ton score. Quand toutes les séries du premier jour passent quinze, mets les pieds sur une chaise.",
    coince: "Passe sur les genoux ou les mains surélevées pour finir la série, plutôt que de creuser le dos.",
    vient: "L'idée du défi des cent pompes de Steve Speirs, en 2008.",
    adapte: "Des variantes d'angle au lieu de chiffres fixes : les épaules et les triceps suivent mieux.",
    d: [["Volume", "Cinq séries régulières", "pompes 5x10-15 60s* ~pompes-genoux,pompes-inclinees,pompes-declinees;planche 3x20-45_s 45s"], ["Variantes", "Triceps, haut des pectoraux, épaules", "pompes-diamant 3x6-12 60s* ~pompes-genoux;pompes-declinees 3x8-12 60s ~pompes-inclinees;pompes-pike 3x6-10 60s;hollow-hold 3x15-30_s 45s ~hollow-hold-groupe"], ["Maximum", "Ton score de la semaine", "pompes 5xmax 90s* ~pompes-genoux,pompes-inclinees;superman 3x10-15 45s;crunch 3x12-20 45s"]] },

  /* ---------- Haltères ---------- */
  { id: "d42", fam: "halt", sigle: "3 j", img: "halteres", nom: "Haltères, corps entier", but: "masse", niveau: "debutant", rythme: 3, lieu: "halteres", alias: "dumbbell full body maison home",
    mot: "Deux séances en alternance, deux haltères, un banc.", dif: "Trois fois par semaine, 40 minutes", etudes: ["split", "charge"],
    pour: "Tu t'entraînes chez toi et tu veux progresser partout sans machine.",
    monter: "Toutes les séries à 12 : prends l'haltère suivant. S'il n'y en a plus, ralentis la descente à quatre secondes.",
    coince: "Plus assez lourd : travaille une jambe ou un bras à la fois, et approche-toi de l'échec.",
    vient: "Le corps entier classique, avec les exercices qui marchent sans barre.",
    adapte: "Les exercices sur une jambe arrivent tôt : c'est ce qui évite d'acheter plus lourd.",
    d: [["Séance A", "Squat, pectoraux, dos", "squat-gobelet 3x8-12 2m* ~fentes-bulgares;developpe-couche-halteres 3x8-12 2m;rowing-haltere 3x8-12 90s;souleve-terre-jambes-tendues 3x8-12 90s;elevations-laterales 3x12-20 60s;curl-halteres-alterne 2x8-12 60s"], ["Séance B", "Une jambe, épaules, dos", "fentes-bulgares 3x8-12 90s*;developpe-halteres-assis 3x8-12 2m;rowing-haltere 3x8-12 90s;hip-thrust-unilateral 3x8-12 90s ~pont-fessier;developpe-incline-halteres 3x8-12 90s;extension-nuque-haltere 2x10-15 60s"]] },
  { id: "d43", fam: "halt", sigle: "PPL", img: "epaules", nom: "Haltères, push pull legs", but: "masse", niveau: "intermediaire", rythme: 6, lieu: "halteres", alias: "dumbbell ppl reddit gregarioushermit haltere maison",
    mot: "Trois séances courtes à faire deux fois par semaine, sans quitter la maison.", dif: "Plus de volume, séances plus courtes", etudes: ["muscle", "charge"],
    pour: "Tu as des haltères réglables et tu préfères 40 minutes par jour à une longue séance.",
    monter: "Douze répétitions partout : plus lourd. Trois ou quatre jours par semaine marchent aussi, la suite reprend où tu t'es arrêté.",
    coince: "Mêmes haltères depuis un mois : passe aux versions sur un bras ou sur une jambe.",
    vient: "Adapté du push pull legs aux haltères partagé sur le forum Fitness de Reddit.",
    adapte: "Les tractions sont remplacées par un second rowing et un pull-over, pour se passer de barre.",
    d: [["Pousser", "Pectoraux, épaules, triceps", "developpe-couche-halteres 4x8-12 2m*;developpe-arnold 3x8-12 90s;ecarte-incline-halteres 3x10-15 60s;elevations-laterales 3x12-20 60s;extension-nuque-haltere 3x10-15 60s"], ["Tirer", "Dos et biceps", "rowing-haltere 4x8-12 90s*;pull-over 3x10-15 60s;oiseau-halteres 3x12-20 60s;shrugs-halteres 3x10-15 60s;curl-halteres-alterne 3x8-12 60s;curl-marteau 2x10-15 60s"], ["Jambes", "Cuisses, fessiers, abdos", "squat-gobelet 4x8-12 2m*;souleve-terre-unijambiste 3x8-12 90s ~souleve-terre-jambes-tendues;fentes-marchees 3x10-12 90s;mollets-debout-halteres 4x12-20 60s;releve-jambes-sol 3x10-15 60s"]] }
];

/* ---------- Une ligne écrite court → la version du partage ---------- */
const CONNUS_NOM = { nom: "Ciselé", visage: null, carats: 0, maison: true };
function connuLigne(t) {
  const [tete, note = ""] = t.split(" | "), [id, sr, repos, ...o] = tete.trim().split(" "), onde = sr[0] === "@" ? sr.slice(1) : "", v = ondeDe(onde), [s, r] = onde ? [ondeLit(v.s[0]).length, v.t] : [Number(sr.split("x")[0]), sr.slice(sr.indexOf("x") + 1).replace("_", " ")];
  const fin = (/[+*]+$/.exec(repos) || [""])[0], rir = o.find(x => /^r\d/.test(x)), alt = o.find(x => x[0] === "~");
  return [id, s, r, repos.replace(/[+*]+$/, "").replace(/m$/, " min").replace(/(\d)s$/, "$1 s"), rir ? rir.slice(1) : "", "", 4 + (fin.includes("+") ? 1 : 0) + (fin.includes("*") ? 2 : 0), alt ? alt.slice(1).split(",") : [], note, onde];
}
const connuDe = id => CONNUS.find(p => p.id === id) || null;
const connuJours = p => p.rythme || p.d.length;
const connuCompact = p => ({ n: p.nom, o: p.but, v: p.niveau, m: p.mat || p.lieu || "salle", d: p.d.map(([titre, focus, l]) => [titre, focus, l.split(";").map(connuLigne)]), x: [], ...(p.rythme ? { r: p.rythme } : {}), p: 1 });
const connuOuvre = id => partageProgramme(connuCompact(connuDe(id)));
let connusCalcul = null;                                                   // durée moyenne d'une séance : calculée une fois
function connuDuree(id) {
  connusCalcul = connusCalcul || {}; if (!connusCalcul[id]) { const j = connuOuvre(id).programme.days.map(d => dureeSeanceMinutes(d.exercices)); connusCalcul[id] = Math.round(j.reduce((a, b) => a + b, 0) / j.length / 5) * 5; } return connusCalcul[id];
}
/* Les mêmes champs que les programmes du club, sans rien d'inventé. */
const connusClub = () => CONNUS.map(p => ({ id: p.id, img: p.img, nom: p.nom, mot: p.mot, connu: true, fam: p.fam, sigle: p.sigle, dif: p.dif, rang: p.rang || 0, preuve: p.preuve || 0, alias: `${p.alias} ${CONNUS_FAMILLES[p.fam][0]}`, sous: `${connuJours(p)} séances, ${CLUB_BUTS[p.but]}`,
  but: p.but, jours: connuJours(p), lieu: p.lieu || "salle", niveau: p.niveau, duree: connuDuree(p.id) }));

/* ---------- À l'écran ---------- */
const CONNUS_NIVEAUX = { debutant: "Débutant", intermediaire: "Intermédiaire", avance: "Avancé" }, CONNUS_LIEUX = { salle: "En salle", rue: "Une barre", halteres: "Haltères", corps: "Sans matériel" };
const connuVignette = p => `<span class="cn-vignette"><img src="${clubImg(p.img)}" alt="" loading="lazy" decoding="async"><b>${esc(p.sigle)}</b></span>`;
/* Une famille en liste : ce qui distingue chaque variante se lit d'un coup d'œil. */
const connusListeHtml = l => `<ul class="cn-liste">${l.map(p => `<li><button type="button" data-cl="voir" data-id="${p.id}">${connuVignette(p)}<span><strong>${esc(p.nom)}</strong><span>${esc(p.dif)}</span><small>${connuJours(p)} séances, ${connuDuree(p.id)} min, ${CONNUS_NIVEAUX[p.niveau].toLowerCase()}</small></span>${icon("chevron-right")}</button></li>`).join("")}</ul>`;
const connusDe = fam => CONNUS.filter(p => p.fam === fam);
const connusFamillesHtml = () => `<section class="cl-rangee"><header><h2>Les grandes méthodes</h2>${clubFleches}</header><ul class="cl-file" data-rang="familles">${Object.entries(CONNUS_FAMILLES).map(([k, [nom, sigle, img]]) => { const n = connusDe(k).length;
  return `<li><button type="button" class="cl-mini" data-cl="cat" data-k="fam-${k}"><span class="cl-mini-img"><img src="${clubImg(img)}" alt="" loading="lazy" decoding="async"><b class="cl-sigle">${esc(sigle)}</b></span><strong>${esc(nom)}</strong><span>${n} programmes</span></button></li>`; }).join("")}</ul></section>`;
/* Depuis l'onglet Programme : le catalogue entier, même sans compte et sans réseau. */
function connusOuvrir() {
  clubPage("connus", connusOuvrir);
  clubFeuille("Les programmes connus", "Les plus suivis au monde, ceux que les études soutiennent, et leurs variantes.", `<div class="part-jours">${Object.entries(CONNUS_FAMILLES).map(([k, [nom, , , mot]], i) => `<details class="part-jour"${i ? "" : " open"}><summary><strong>${esc(nom)}</strong><span>${connusDe(k).length}</span>${icon("chevron-down")}</summary><p class="cn-mot">${esc(mot)}</p>${connusListeHtml(connusDe(k))}</details>`).join("")}</div>`);
  applySheetSnap("full");
}
/* La fiche : l'essentiel avant les séances, le détail après les boutons. */
function connuFiche(z, id) {
  const p = connuDe(id), pr = partageRecu.programme, plus = (titre, corps, ouvert) => `<details class="part-jour"${ouvert ? " open" : ""}><summary><strong>${titre}</strong>${icon("chevron-down")}</summary>${corps}</details>`, t = x => `<p class="cn-mot">${esc(x)}</p>`;
  const sem = ondeSemainesHtml(pr), plan = pr.days.some(d => d.exercices.some(l => ondeDe(l.onde) && ONDES[l.onde].s.length > 1)), autres = connusDe(p.fam).filter(x => x.id !== id);
  z.querySelector(".part-jours").insertAdjacentHTML("beforebegin", `<div class="cn-haut"><p>${esc(p.pour)}</p><dl>${[["Par semaine", `${connuJours(p)} séances`], ["Une séance", `${connuDuree(id)} min`], ["Niveau", CONNUS_NIVEAUX[p.niveau]], ["Matériel", CONNUS_LIEUX[p.mat || p.lieu || "salle"]]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>${p.rythme ? `<p class="cn-tourne">${p.d.length > 1 ? `${p.d.length} séances à faire dans l'ordre, l'une après l'autre.` : "La même séance à chaque fois."}</p>` : ""}</div>`);
  z.querySelector(".cy-fin").insertAdjacentHTML("afterend", `<section class="cn-fiche"><h3>Comprendre ce programme</h3>
    ${plus("Monter les charges", t(p.monter) + `<p class="cn-mot"><strong>Quand ça coince.</strong> ${esc(p.coince)}</p>`, true)}
    ${sem ? plus(plan ? "Semaine par semaine" : "Série par série", `<p class="cn-mot">En pourcentage de ton max d'entraînement. Le signe + veut dire : autant de répétitions propres que possible.</p>${sem}`) : ""}
    ${plus("Séries par muscle et par semaine", `<div class="cn-volume">${renderVolumeTable(weeklyVolumeByMuscle(pr).filter(v => v.fractionnel).sort((a, b) => b.fractionnel - a.fractionnel))}</div><p class="cn-mot">Le trait marque un bon repère. Un exercice compte pour moitié sur les muscles qui aident.</p>`)}
    ${plus("Ce que disent les études", `<ul class="cn-etudes">${p.etudes.map(k => CONNUS_ETUDES[k]).map(([x, ref]) => `<li><p>${esc(x)}</p><small>${esc(ref)}</small></li>`).join("")}</ul>${p.direct ? "" : `<p class="cn-mot">Ces études portent sur la méthode. Ce programme précis n'a pas été testé.</p>`}`)}
    ${plus("D'où il vient", t(p.vient) + `<p class="cn-mot"><strong>Ce que Ciselé a adapté.</strong> ${esc(p.adapte)}</p><p class="cn-mot">Ciselé n'est lié à aucun auteur ni à aucune marque cités ici.</p>`)}
    <h3>${esc(CONNUS_FAMILLES[p.fam][0])}, les variantes</h3>${connusListeHtml(autres)}</section>`);
}
document.addEventListener("click", e => { const x = e.target.closest && e.target.closest("[data-cn]"); if (!x) return; if (x.dataset.cn === "tous") { ppMenu(false); connusOuvrir(); } else if (x.dataset.cn === "max") { const p = x.dataset.id && getPrograms().find(q => q.id === x.dataset.id) || loadJSON(STORAGE_KEYS.program, null); maxOuvrir(ondeBases(p)); } });
