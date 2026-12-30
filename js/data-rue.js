/* =========================================================
   Cisele : street workout. Les exercices sans charge qui mènent aux figures (js/figures.js) et leurs schémas.
   `figure: true` : une figure s'apprend, on ne la reçoit pas au hasard dans un programme de salle (js/program.js).

   Les schémas sont CALCULÉS, pas dessinés à l'œil : mêmes longueurs que le L-sit (tronc 29, cuisse 26, tibia 26, bras 18 + 18),
   coudes résolus à chaque image, et pour les maintiens l'angle des bras est celui qui met le poids du corps à l'aplomb des
   mains, comme dans la réalité : c'est lui qui fait pencher les épaules devant (planche) ou derrière la barre (front lever).
   ========================================================= */
const EXERCISES_RUE = [
  { id: "suspension-barre", nom: "Suspension à la barre", groupe: "dos", materiel: "poids-du-corps", niveau: "debutant", type: "iso",
    muscles: "Avant-bras, grand dorsal, bas des trapèzes",
    description: "Tenir, tout simplement. C'est la première marche vers une traction : la poigne, puis les épaules qui apprennent à porter le corps.",
    execution: ["Attrape la barre un peu plus large que les épaules, pouces autour.", "Laisse le corps pendre, bras tendus, jambes serrées.", "Éloigne les épaules des oreilles sans plier les coudes.", "Respire calmement et descends avant de lâcher."],
    erreurs: ["Épaules collées aux oreilles du début à la fin.", "Se balancer.", "Sauter de la barre quand la poigne cède : pose les pieds."], videoQuery: "suspension barre dead hang technique" },
  { id: "tractions-negatives", nom: "Tractions négatives", groupe: "dos", materiel: "poids-du-corps", niveau: "debutant", type: "poly",
    muscles: "Grand dorsal, biceps, rhomboïdes",
    description: "Tu pars du haut et tu freines la descente. On est plus fort en freinant qu'en tirant : c'est le chemin le plus court vers la première traction.",
    execution: ["Monte sur un banc ou une caisse, menton au-dessus de la barre.", "Décolle les pieds, corps gainé.", "Descends en 4 à 5 secondes, sans à-coup.", "Bras tendus, repose les pieds et remonte sur l'appui."],
    erreurs: ["Se laisser tomber sur la fin.", "Remonter en tirant : ici, seule la descente compte.", "Enchaîner quand la descente dure moins de 3 secondes : repose-toi."], videoQuery: "tractions négatives débutant technique" },
  { id: "tractions-explosives", nom: "Tractions explosives", groupe: "dos", materiel: "poids-du-corps", niveau: "avance", type: "poly", figure: true,
    muscles: "Grand dorsal, biceps, trapèzes",
    description: "Tirer jusqu'à la poitrine, le plus vite possible. C'est la hauteur gagnée ici qui fait passer les coudes au-dessus de la barre dans le muscle-up.",
    execution: ["Suspendu, bras tendus, corps un peu creusé vers l'avant.", "Tire d'un coup, coudes vers les hanches.", "Amène le bas de la poitrine à la barre.", "Redescends en contrôlant et repars sans balancer."],
    erreurs: ["S'aider d'un grand coup de jambes.", "S'arrêter au menton : c'est une traction classique.", "Enchaîner alors que la hauteur baisse : fais des séries courtes."], videoQuery: "tractions explosives poitrine barre muscle up technique" },
  { id: "tractions-archer", nom: "Tractions archer", groupe: "dos", materiel: "poids-du-corps", niveau: "avance", type: "poly", figure: true,
    muscles: "Grand dorsal, biceps, avant-bras",
    description: "Un bras tire, l'autre reste tendu et n'aide qu'un peu. La marche entre la traction à deux bras et celle à un bras.",
    execution: ["Prise très large, bras tendus.", "Monte vers une main, l'autre bras se tend le long de la barre.", "Menton au-dessus de la barre, côté main qui travaille.", "Redescends au centre, puis change de côté."],
    erreurs: ["Plier le bras qui doit rester tendu.", "Prise trop étroite : le bras tendu n'a plus la place.", "Ne compter que le côté fort : une répétition, c'est chaque côté."], videoQuery: "archer pull up tractions archer technique" },
  { id: "traction-un-bras", nom: "Traction à un bras", groupe: "dos", materiel: "poids-du-corps", niveau: "avance", type: "poly", figure: true,
    muscles: "Grand dorsal, biceps, avant-bras, obliques",
    description: "Tout le corps, une seule main. Elle demande des coudes solides : avance lentement et espace les séances d'au moins deux jours.",
    execution: ["Suspendu à une main, épaule active, l'autre bras le long du corps.", "Serre les abdos pour ne pas tourner.", "Tire le coude vers la hanche.", "Menton au-dessus de la barre, puis redescends en freinant."],
    erreurs: ["Partir épaule relâchée : c'est là qu'on se blesse.", "Travailler malgré une douleur au coude.", "Lancer les jambes."], videoQuery: "one arm pull up progression technique" },
  { id: "front-lever-groupe", nom: "Front lever groupé", groupe: "dos", materiel: "poids-du-corps", niveau: "intermediaire", type: "iso", figure: true,
    muscles: "Grand dorsal, grand rond, abdominaux",
    description: "Le dos à l'horizontale sous la barre, genoux contre la poitrine. Bras tendus : ce sont les dorsaux qui portent.",
    execution: ["Suspendu, épaules basses, bras tendus.", "Ramène les genoux à la poitrine et bascule le dos à l'horizontale.", "Pousse la barre vers tes hanches, sans plier les coudes.", "Tiens, puis redescends lentement."],
    erreurs: ["Plier les coudes.", "Dos en pente, épaules plus hautes que les hanches ou l'inverse.", "Retenir sa respiration."], videoQuery: "tuck front lever technique progression" },
  { id: "front-lever-avance", nom: "Front lever groupé, dos plat", groupe: "dos", materiel: "poids-du-corps", niveau: "avance", type: "iso", figure: true,
    muscles: "Grand dorsal, grand rond, abdominaux",
    description: "Les cuisses s'éloignent de la poitrine jusqu'à la verticale. Le levier s'allonge, le dos doit rester plat.",
    execution: ["Pars du front lever groupé.", "Ouvre les hanches jusqu'à avoir les cuisses à la verticale.", "Garde le dos plat et les bras tendus.", "Tiens, puis regroupe avant de descendre."],
    erreurs: ["Dos rond : les cuisses se sont éloignées, pas les hanches.", "Hanches qui tombent.", "Passer à l'étape suivante avant 15 secondes propres."], videoQuery: "advanced tuck front lever technique" },
  { id: "front-lever-une-jambe", nom: "Front lever une jambe", groupe: "dos", materiel: "poids-du-corps", niveau: "avance", type: "iso", figure: true,
    muscles: "Grand dorsal, grand rond, abdominaux, fessiers",
    description: "Une jambe tendue, l'autre repliée. Change de jambe à chaque série pour rester équilibré.",
    execution: ["Pars du front lever groupé, dos plat.", "Tends une jambe dans l'axe du corps.", "Serre le fessier de la jambe tendue.", "Tiens, puis change de jambe à la série suivante."],
    erreurs: ["Jambe tendue sous la ligne du corps.", "Bassin qui tourne.", "Toujours la même jambe."], videoQuery: "one leg front lever technique" },
  { id: "front-lever", nom: "Front lever", groupe: "dos", materiel: "poids-du-corps", niveau: "avance", type: "iso", figure: true,
    muscles: "Grand dorsal, grand rond, abdominaux, fessiers",
    description: "Le corps entier à l'horizontale sous la barre, ventre vers le ciel. Des mois de travail pour quelques secondes.",
    execution: ["Suspendu, épaules basses, bras tendus.", "Monte le corps d'un bloc jusqu'à l'horizontale.", "Serre fessiers et abdos, pointes tendues.", "Tiens, puis redescends sans lâcher la ligne."],
    erreurs: ["Hanches cassées : la ligne va des épaules aux pieds.", "Coudes pliés.", "Travailler tous les jours : les coudes ont besoin de repos."], videoQuery: "front lever technique tutoriel" },
  { id: "back-lever-groupe", nom: "Back lever groupé", groupe: "dos", materiel: "poids-du-corps", niveau: "intermediaire", type: "iso", figure: true,
    muscles: "Grand dorsal, avant des épaules, biceps",
    description: "Passé sous la barre, dos vers le ciel, genoux contre la poitrine. Les épaules partent loin en arrière : va doucement.",
    execution: ["Suspendu, passe les jambes groupées entre tes bras.", "Bascule jusqu'à avoir le dos vers le ciel, à l'horizontale.", "Bras tendus, paumes vers le sol.", "Tiens, puis reviens par le même chemin."],
    erreurs: ["Forcer si l'avant des épaules tire.", "Plier les coudes.", "Lâcher la barre en bas : reviens d'abord."], videoQuery: "tuck back lever technique progression" },
  { id: "back-lever", nom: "Back lever", groupe: "dos", materiel: "poids-du-corps", niveau: "avance", type: "iso", figure: true,
    muscles: "Grand dorsal, avant des épaules, biceps, lombaires",
    description: "Le corps à l'horizontale sous la barre, ventre vers le sol. Souvent la première grande figure que l'on tient.",
    execution: ["Pars du back lever groupé.", "Tends les jambes vers l'arrière, dans l'axe du corps.", "Serre fessiers et abdos, regard vers le sol.", "Tiens, regroupe, puis reviens par le même chemin."],
    erreurs: ["Dos cambré.", "Épaules froides : échauffe-les longtemps.", "Coudes pliés."], videoQuery: "back lever technique tutoriel" },
  { id: "appui-planche", nom: "Appui planche, épaules devant", groupe: "epaules", materiel: "poids-du-corps", niveau: "intermediaire", type: "iso", figure: true,
    muscles: "Avant des épaules, dentelé antérieur, triceps",
    description: "Une position de pompe où les épaules avancent loin devant les mains. Les pieds touchent encore le sol, mais ils portent de moins en moins.",
    execution: ["En position de pompe, bras tendus, doigts vers l'extérieur.", "Avance les épaules devant les mains.", "Repousse le sol, haut du dos arrondi, fessiers serrés.", "Tiens, puis recule doucement."],
    erreurs: ["Plier les coudes pour avancer plus.", "Bassin qui tombe.", "Oublier d'échauffer les poignets."], videoQuery: "planche lean technique street workout" },
  { id: "planche-tendue-groupee", nom: "Planche sur les mains, groupée", groupe: "epaules", materiel: "poids-du-corps", niveau: "avance", type: "iso", figure: true,
    muscles: "Avant des épaules, dentelé antérieur, triceps, abdominaux",
    description: "Les pieds quittent le sol, genoux contre la poitrine, bras tendus. À ne pas confondre avec la planche de gainage.",
    execution: ["Mains au sol ou sur des barres basses, bras tendus.", "Avance les épaules, genoux contre la poitrine.", "Décolle les pieds, hanches à hauteur des épaules.", "Tiens, haut du dos arrondi."],
    erreurs: ["Genoux posés sur les coudes : c'est le corbeau, un autre exercice.", "Hanches trop basses.", "Coudes pliés."], videoQuery: "tuck planche technique progression" },
  { id: "planche-tendue-ecartee", nom: "Planche sur les mains, jambes écartées", groupe: "epaules", materiel: "poids-du-corps", niveau: "avance", type: "iso", figure: true,
    muscles: "Avant des épaules, dentelé antérieur, triceps, lombaires",
    description: "Jambes tendues mais ouvertes : elles pèsent moins loin des mains. La dernière étape avant la planche complète.",
    execution: ["Pars de la planche groupée.", "Ouvre les hanches et tends les jambes sur les côtés.", "Garde le corps à l'horizontale et les bras tendus.", "Tiens, puis regroupe avant de poser."],
    erreurs: ["Jambes sous la ligne du corps.", "Dos cambré.", "Sauter l'étape groupée."], videoQuery: "straddle planche technique" },
  { id: "planche-tendue", nom: "Planche sur les mains, complète", groupe: "epaules", materiel: "poids-du-corps", niveau: "avance", type: "iso", figure: true,
    muscles: "Avant des épaules, dentelé antérieur, triceps, fessiers",
    description: "Tout le corps à l'horizontale, sur les mains seules. L'une des figures les plus longues à obtenir.",
    execution: ["Pars de la planche jambes écartées.", "Resserre les jambes, pointes tendues.", "Épaules loin devant les mains, bras tendus.", "Tiens, puis écarte avant de poser."],
    erreurs: ["Bras pliés.", "Hanches plus hautes que les épaules.", "S'entraîner avec les poignets douloureux."], videoQuery: "full planche technique tutoriel" },
  { id: "equilibre-mur", nom: "Équilibre ventre au mur", groupe: "epaules", materiel: "poids-du-corps", niveau: "intermediaire", type: "iso", figure: true,
    muscles: "Épaules, trapèzes, abdominaux",
    description: "Sur les mains, ventre face au mur. Le mur oblige à garder le corps droit : on y apprend la bonne ligne.",
    execution: ["Dos au mur, mains au sol, monte les pieds le long du mur.", "Approche les mains à une vingtaine de centimètres.", "Repousse le sol, épaules aux oreilles.", "Descends en reculant les mains, avant d'être fatigué."],
    erreurs: ["Dos cambré, mains trop loin du mur.", "Coudes pliés.", "Tenir jusqu'à l'échec : garde de quoi redescendre."], videoQuery: "handstand face au mur technique" },
  { id: "equilibre", nom: "Équilibre sur les mains", groupe: "epaules", materiel: "poids-du-corps", niveau: "avance", type: "iso", figure: true,
    muscles: "Épaules, trapèzes, avant-bras, abdominaux",
    description: "Le corps droit, sans appui. On ne tient pas immobile : on se rattrape sans cesse avec les doigts.",
    execution: ["Lance une jambe, puis l'autre, sans élan de trop.", "Bras tendus, épaules aux oreilles, regard entre les mains.", "Corrige avec les doigts et les paumes.", "Pour sortir, tourne d'un quart et pose un pied."],
    erreurs: ["Dos cambré.", "Regarder loin devant : la tête casse la ligne.", "Ne pas savoir sortir : apprends la sortie d'abord."], videoQuery: "équilibre sur les mains handstand tutoriel" },
  { id: "pompes-claquees", nom: "Pompes claquées", groupe: "pectoraux", materiel: "poids-du-corps", niveau: "intermediaire", type: "poly", figure: true,
    muscles: "Grand pectoral, triceps, épaules",
    description: "Pousser assez fort pour quitter le sol et claquer des mains. De la vitesse, en séries courtes.",
    execution: ["Position de pompe, corps gainé.", "Descends en contrôlant.", "Pousse d'un coup, les mains quittent le sol, claque.", "Retombe bras fléchis pour amortir."],
    erreurs: ["Retomber bras tendus.", "Bassin qui s'affaisse à la réception.", "Continuer quand la hauteur disparaît."], videoQuery: "pompes claquées technique" },
  { id: "pompes-archer", nom: "Pompes archer", groupe: "pectoraux", materiel: "poids-du-corps", niveau: "avance", type: "poly", figure: true,
    muscles: "Grand pectoral, triceps, épaules",
    description: "Mains très écartées : tu descends vers une main pendant que l'autre bras se tend. La marche vers la pompe à un bras.",
    execution: ["Mains très larges, bras tendus.", "Descends vers une main, l'autre bras se tend.", "Poitrine près de la main qui travaille.", "Pousse pour revenir au centre, puis change de côté."],
    erreurs: ["Plier le bras qui doit rester tendu.", "Bassin qui tourne.", "Ne compter qu'un côté : une répétition, c'est chaque côté."], videoQuery: "archer push up pompes archer technique" },
  { id: "pompes-un-bras", nom: "Pompe à un bras", groupe: "pectoraux", materiel: "poids-du-corps", niveau: "avance", type: "poly", figure: true,
    muscles: "Grand pectoral, triceps, obliques",
    description: "Une main au sol, l'autre dans le dos. Autant une affaire d'abdos que de pectoraux : le corps ne doit pas tourner.",
    execution: ["Pieds écartés, une main sous la poitrine, l'autre dans le dos.", "Serre tout, du talon à l'épaule.", "Descends coude près du corps.", "Pousse d'un bloc, sans tourner le bassin."],
    erreurs: ["Épaules qui basculent d'un côté.", "Pieds serrés trop tôt.", "Demi-descente."], videoQuery: "pompe à un bras technique progression" },
  { id: "v-sit", nom: "V-sit", groupe: "abdos", materiel: "poids-du-corps", niveau: "avance", type: "iso", figure: true,
    muscles: "Grand droit, fléchisseurs de hanche, triceps",
    description: "Le L-sit, jambes montées bien au-dessus de l'horizontale. Il demande autant de souplesse que de force.",
    execution: ["Pars du L-sit, bras tendus, épaules basses.", "Avance le bassin et monte les jambes tendues.", "Le corps dessine un V, pointes tendues.", "Tiens, puis reviens au L-sit."],
    erreurs: ["Genoux pliés.", "Dos très rond et épaules hautes.", "Négliger la souplesse des ischios."], videoQuery: "v-sit technique progression l-sit" },
  { id: "drapeau-groupe", nom: "Drapeau groupé", groupe: "abdos", materiel: "poids-du-corps", niveau: "avance", type: "iso", figure: true,
    muscles: "Obliques, épaules, grand dorsal",
    description: "À l'horizontale le long d'un poteau, genoux repliés. Le bras du haut tire, celui du bas pousse.",
    execution: ["Une main haute, une main basse, bras tendus.", "Le bras du bas pousse, celui du haut tire.", "Décolle les pieds, genoux repliés, bassin à hauteur des épaules.", "Tiens, puis change de côté."],
    erreurs: ["Bras du bas plié.", "Poteau qui bouge ou qui glisse : vérifie-le avant.", "Toujours le même côté."], videoQuery: "tuck human flag drapeau technique" },
  { id: "drapeau", nom: "Drapeau", groupe: "abdos", materiel: "poids-du-corps", niveau: "avance", type: "iso", figure: true,
    muscles: "Obliques, épaules, grand dorsal, fessiers",
    description: "Le corps tendu à l'horizontale, accroché à un poteau. La figure la plus connue du street workout.",
    execution: ["Une main haute, une main basse, bras tendus.", "Lance le corps, puis stabilise à l'horizontale.", "Pousse fort en bas, tire fort en haut.", "Tiens, puis redescends jambes groupées."],
    erreurs: ["Bras du bas plié.", "Hanches cassées.", "S'entraîner sur un poteau fragile."], videoQuery: "human flag drapeau tutoriel" }
];
EXERCISES.push(...EXERCISES_RUE);

/* ---------- Les schémas ---------- */
(() => {
  const R = Math.PI / 180, f = n => String(Math.round(n * 100) / 100), P = (p, a, l) => [p[0] + Math.cos(a * R) * l, p[1] + Math.sin(a * R) * l], mid = (a, b, k = .5) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const lg = (c, a, b) => `<line class="${c}" x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}"/>`, art = (p, r = 2.6) => `<circle class="mo-joint" cx="${f(p[0])}" cy="${f(p[1])}" r="${r}"/>`, main = p => `<circle class="mo-hand" cx="${f(p[0])}" cy="${f(p[1])}" r="3.2"/>`;
  const mus = (a, b, e = 0, r = 3.2, k = .36) => { const m = mid(a, b), l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.atan2(b[1] - a[1], b[0] - a[0]); return `<ellipse cx="${f(m[0] - Math.sin(t) * e)}" cy="${f(m[1] + Math.cos(t) * e)}" rx="${f(l * k)}" ry="${r}" transform="rotate(${f(t / R)} ${f(m[0] - Math.sin(t) * e)} ${f(m[1] + Math.cos(t) * e)})"/>`; };
  const T = 29, C = 26, J = 26, B = 36, sol = (x0, x1, y) => lg("mo-ground", [x0, y], [x1, y]);

  /* Un corps vu de côté, depuis l'épaule. `a` : tronc, cuisse, tibia, pied ; `face` : où regarde le visage, pour distinguer ventre et dos. */
  const corps = (E, a, face) => { const H = P(E, a.tronc, T), G = P(H, a.cuisse, C), K = P(G, a.tibia, J), O = P(K, a.pied, 8), t = P(E, a.tete ?? a.tronc + 180, 12), nez = P(t, face, 7), H2 = a.cuisse2 == null ? null : P(H, a.cuisse2, C), K2 = H2 && P(H2, a.tibia2, J), O2 = K2 && P(K2, a.pied2 ?? a.tibia2, 8);
    /* Centre de gravité : part de chaque segment dans le poids du corps (tables de De Leva, arrondies, bras compris à part). */
    const jambe = (g, k, h) => [[mid(h, g, .42), 14.2], [mid(g, k, .44), 4.4], [k, 1.4]], M = [[t, 7], [mid(E, H, .47), 43], ...jambe(G, K, H), ...(H2 ? jambe(H2, K2, H) : jambe(G, K, H))], s = M.reduce((x, m) => x + m[1], 0);
    return { E, H, G, K, O, t, nez, H2, K2, O2, cg: M.reduce((x, m) => x + m[0][0] * m[1], 0) / s,
      svg: `${H2 ? `<g opacity=".55">${lg("mo-limb", H, H2)}${lg("mo-limb", H2, K2)}${lg("mo-limb", K2, O2)}${art(H2)}</g>` : ""}<circle class="mo-head" cx="${f(t[0])}" cy="${f(t[1])}" r="7"/>${lg("mo-limb", nez, P(nez, face, 3))}${lg("mo-body", E, H)}${lg("mo-limb", H, G)}${lg("mo-limb", G, K)}${lg("mo-limb", K, O)}${art(E, 3)}${art(H, 3)}${art(G)}` }; };
  /* Bras tendus, mains à l'aplomb du centre de gravité. haut : -1 suspendu (mains au-dessus), 1 en appui (mains dessous). */
  const pose = (a, face, haut) => { const c = corps([0, 0], a, face), dx = c.cg, m = [dx, haut * Math.sqrt(B * B - dx * dx)]; return { c, m }; };
  const cadre = (pts, m = 14) => { const x = pts.map(p => p[0]), y = pts.map(p => p[1]), x0 = Math.min(...x) - m, y0 = Math.min(...y) - m; return [f(x0), f(y0), f(Math.max(...x) + m - x0), f(Math.max(...y) + m - y0)].join(" "); };
  const tient = (id, alt, vb, fixe, muscles, rond) => { EXERCISE_MOTIONS[id] = { vb, dur: 4, isometrique: true, maintien: rond.map(f).join(" "), alt, fixe, muscles, parts: [] }; };
  /* Une famille garde le même cadre d'une étape à l'autre : on compare des leviers, pas des échelles. */
  const famille = (haut, L) => {
    const faits = L.map(([id, a, face, alt, muscles]) => ({ id, alt, muscles, ...pose(a, face, haut) })), pts = faits.flatMap(({ c, m }) => [c.t, c.E, c.H, c.G, c.K, c.O, m, ...(c.O2 ? [c.O2, c.H2] : [])].map(p => [p[0] - m[0], p[1] - m[1]])).concat(haut < 0 ? [[-20, -6], [20, -6]] : [[-20, 4], [20, 4]]);
    const vb = cadre(pts), [x0, y0, l, h] = vb.split(" ").map(Number);
    for (const { id, alt, muscles, c, m } of faits) {
      const g = s => `<g transform="translate(${f(-m[0])} ${f(-m[1])})">${s}</g>`;
      tient(id, alt, vb, (haut < 0 ? `${lg("mo-rom", [0, 0], [0, y0 + h - 8])}<circle class="mo-pulley" cx="0" cy="0" r="4.4"/>` : sol(x0 + 6, x0 + l - 6, 3)) + g(c.svg + lg("mo-limb", c.E, m) + art(mid(c.E, m), 2.4) + main(m)), muscles(c, m).map(([nom, s]) => ({ nom, svg: g(s) })), haut < 0 ? [x0 + 15, y0 + h - 15] : [x0 + l - 18, -13]);
    }
  };
  /* Suspendu : tête à gauche. Front lever : visage vers le ciel ; back lever : vers le sol. */
  const fl = (c, m) => [["Grand dorsal", mus(c.E, c.H, 5)], ["Abdominaux", mus(c.E, c.H, -5, 2.4, .3)], ["Triceps", mus(c.E, mid(c.E, m), 3, 2.2)]], bl = (c, m) => [["Grand dorsal", mus(c.E, c.H, -5)], ["Biceps", mus(c.E, mid(c.E, m), 3, 2.4)], ["Avant de l'épaule", `<circle cx="${f(c.E[0])}" cy="${f(c.E[1] + 5)}" r="3.6"/>`]];
  famille(-1, [
    ["front-lever-groupe", { tronc: 0, cuisse: 236, tibia: 64, pied: 40 }, 270, "Suspendu à la barre, bras tendus, dos à l'horizontale et ventre vers le ciel, genoux ramenés contre la poitrine. La position se tient sans bouger.", fl],
    ["front-lever-avance", { tronc: 0, cuisse: 270, tibia: 20, pied: 20 }, 270, "Suspendu à la barre, bras tendus, dos plat à l'horizontale, cuisses à la verticale. La position se tient sans bouger.", fl],
    ["front-lever-une-jambe", { tronc: 0, cuisse: 0, tibia: 0, pied: 0, cuisse2: 262, tibia2: 30 }, 270, "Suspendu à la barre, corps à l'horizontale, une jambe tendue dans l'axe et l'autre repliée. La position se tient sans bouger.", fl],
    ["front-lever", { tronc: 0, cuisse: 0, tibia: 0, pied: 0 }, 270, "Suspendu à la barre, bras tendus, tout le corps à l'horizontale, ventre vers le ciel. La position se tient sans bouger.", (c, m) => [...fl(c, m), ["Fessiers", mus(c.H, c.G, 4, 2.6, .3)]]],
    ["back-lever-groupe", { tronc: 0, cuisse: 124, tibia: 296, pied: 320 }, 90, "Passé sous la barre, bras tendus derrière le dos, ventre vers le sol, genoux ramenés contre la poitrine. La position se tient sans bouger.", bl],
    ["back-lever", { tronc: 0, cuisse: 0, tibia: 0, pied: 0 }, 90, "Suspendu à la barre, bras tendus derrière le dos, tout le corps à l'horizontale, ventre vers le sol. La position se tient sans bouger.", (c, m) => [...bl(c, m), ["Lombaires", mus(mid(c.E, c.H, .6), mid(c.H, c.G, .2), -4, 2.4, .4)]]]
  ]);
  const pl = (c, m) => [["Avant des épaules", `<circle cx="${f(c.E[0] - 1)}" cy="${f(c.E[1] + 5)}" r="4"/>`], ["Triceps", mus(mid(c.E, m), c.E, -3, 2.4)], ["Dentelé et abdominaux", mus(c.E, c.H, 5, 2.8, .34)]];
  famille(1, [
    ["planche-tendue-groupee", { tronc: 0, cuisse: 124, tibia: 296, pied: 320, tete: 172 }, 110, "En appui sur les mains, bras tendus, épaules devant les mains, genoux contre la poitrine, pieds décollés. La position se tient sans bouger.", pl],
    ["planche-tendue-ecartee", { tronc: 0, cuisse: 4, tibia: 4, pied: 4, cuisse2: -14, tibia2: -14, tete: 172 }, 110, "En appui sur les mains, bras tendus, corps à l'horizontale, jambes tendues et écartées. La position se tient sans bouger.", (c, m) => [...pl(c, m), ["Lombaires", mus(mid(c.E, c.H, .6), mid(c.H, c.G, .2), -4, 2.4, .4)]]],
    ["planche-tendue", { tronc: 0, cuisse: 0, tibia: 0, pied: 0, tete: 172 }, 110, "En appui sur les mains, bras tendus, épaules loin devant les mains, tout le corps à l'horizontale. La position se tient sans bouger.", (c, m) => [...pl(c, m), ["Fessiers", mus(c.H, c.G, -4, 2.6, .3)]]]
  ]);
  /* Appui planche : les pieds portent encore ; épaules 14 devant les mains, le corps en ligne jusqu'aux orteils. */
  { const m = [40, 146], E = [26, 146 - Math.sqrt(B * B - 14 * 14)], L = T + C + J, O = [E[0] + Math.sqrt(L * L - (146 - 5 - E[1]) ** 2), 141], a = Math.atan2(O[1] - E[1], O[0] - E[0]) / R, c = corps(E, { tronc: a, cuisse: a, tibia: a, pied: 62, tete: a + 172 }, 110);
    tient("appui-planche", "En position de pompe, bras tendus, les épaules avancent loin devant les mains, le corps reste en ligne. La position se tient sans bouger.", "-4 88 128 72", sol(2, 122, 150) + lg("mo-rom", [40, 92], [40, 144]) + `<g transform="translate(0 1)">${c.svg}${lg("mo-limb", E, m)}${art(mid(E, m), 2.4)}${main(m)}</g>`, pl(c, m).map(([nom, svg]) => ({ nom, svg })), [112, 102]); }
  /* Équilibres : le corps droit au-dessus des mains. Au mur, les pieds touchent, les mains à une vingtaine de centimètres. */
  { const L = B + T + C + J, dresse = (id, dx, alt, mur) => { const m = [100, 146], p = Math.asin(dx / L) / R, haut = 270 - p, E = P(m, haut, B), c = corps(E, { tronc: haut, cuisse: haut, tibia: haut, pied: haut + 4, tete: haut + 168 }, mur ? 180 + 20 : 100 + 80), g = c.svg + lg("mo-limb", E, m) + art(mid(E, m), 2.4) + main(m);
      tient(id, alt, "46 10 108 144", sol(52, 148, 149) + (mur ? `<rect class="mo-gear" x="62" y="16" width="8" height="133" rx="2"/>` : lg("mo-rom", [100, 14], [100, 144])) + g, [{ nom: "Épaules", svg: `<circle cx="${f(E[0])}" cy="${f(E[1])}" r="5"/>` }, { nom: "Trapèzes", svg: mus(E, mid(E, c.H), mur ? 4 : 4, 2.6, .4) }, { nom: "Abdominaux", svg: mus(mid(E, c.H, .4), c.H, -4, 2.6, .4) }], [136, 130]); };
    dresse("equilibre-mur", 28, "Sur les mains, ventre face au mur, bras tendus, corps droit, pointes de pieds au mur. La position se tient sans bouger.", true);
    dresse("equilibre", 0, "Sur les mains sans appui, bras tendus, corps droit à la verticale. La position se tient sans bouger.", false); }
  /* V-sit : le bassin avance entre les bras, jambes à 55° ; mêmes barres et même cadre que le L-sit. */
  { const E = [96, 88], m = [96, 124], c = corps(E, { tronc: 72, cuisse: -55, tibia: -55, pied: -50, tete: 262 }, 350);
    tient("v-sit", "En appui sur deux barres basses, bras tendus, bassin décollé, jambes tendues montées en diagonale : le corps dessine un V. La position se tient sans bouger.", "72 60 88 98", sol(82, 154, 150) + lg("mo-bar3", [84, 124], [112, 124]) + lg("mo-gear", [88, 124], [88, 150]) + lg("mo-gear", [108, 124], [108, 150]) + c.svg + lg("mo-limb", E, m) + main(m), [{ nom: "Grand droit", svg: mus(E, c.H, -4, 3, .34) }, { nom: "Fléchisseurs de hanche", svg: mus(c.H, c.G, -3.5, 2.6, .3) }, { nom: "Triceps", svg: mus(mid(E, m), E, 3, 2.4, .4) }], [144, 138]); }
  /* Drapeau, vu de face : la ligne des épaules suit le poteau, le corps part à l'horizontale. */
  { const drapeau = (id, replie, alt) => { const S1 = [58, 66], S2 = [58, 90], M1 = [30, 66 - Math.sqrt(B * B - 28 * 28)], M2 = [30, 90 + Math.sqrt(B * B - 28 * 28)], E = mid(S1, S2), H = P(E, 0, T), jambe = (y, k) => { const h = [H[0], H[1] + y]; const g = replie ? P(h, 32 + k, C * .8) : P(h, 0, C), p = replie ? P(g, 148, J * .8) : P(g, 0, J), o = P(p, replie ? 120 : 0, 8); return lg("mo-limb", h, g) + lg("mo-limb", g, p) + lg("mo-limb", p, o) + art(g); };
      tient(id, alt, "8 28 152 102", `<rect class="mo-gear" x="26" y="30" width="8" height="98" rx="3"/>` + lg("mo-body", S1, S2) + lg("mo-body", E, H) + lg("mo-body", [H[0], H[1] - 6], [H[0], H[1] + 6]) + `<circle class="mo-head" cx="46" cy="78" r="7"/>` + lg("mo-limb", S1, M1) + lg("mo-limb", S2, M2) + art(mid(S1, M1), 2.4) + art(mid(S2, M2), 2.4) + jambe(-6, -6) + jambe(6, 0) + art(S1, 3) + art(S2, 3) + main(M1) + main(M2), [{ nom: "Obliques", svg: mus(E, H, -7, 3.2, .34) }, { nom: "Grand dorsal", svg: mus(S1, mid(S1, M1), 4, 2.6, .34) }, { nom: "Épaule du bas", svg: `<circle cx="58" cy="90" r="5"/>` }], [146, 116]); };
    drapeau("drapeau-groupe", true, "Accroché à un poteau, bras du haut et du bas tendus, corps à l'horizontale, genoux repliés. La position se tient sans bouger.");
    drapeau("drapeau", false, "Accroché à un poteau, bras du haut et du bas tendus, corps et jambes à l'horizontale. La position se tient sans bouger."); }

  /* ---------- Les mouvements ---------- */
  const PAS = 16, lisse = x => (1 - Math.cos(Math.PI * x)) / 2;
  /* temps : [[%, position 0..1], …] ; rend les images, serrées pendant le mouvement. */
  const images = etapes => { const out = []; etapes.slice(0, -1).forEach(([a, x], i) => { const [b, y] = etapes[i + 1], n = x === y ? 1 : PAS; for (let k = 0; k < n; k++) out.push([Math.round((a + (b - a) * k / n) * 100) / 100, x + (y - x) * lisse(k / n)]); }); out.push(etapes.at(-1)); return out; };
  const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) / R, tour = x => ((x + 540) % 360) - 180;
  const coude = (M, S, l1, l2, s) => { const d = Math.min(l1 + l2 - .02, Math.hypot(S[0] - M[0], S[1] - M[1])), k = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))) / R; return P(M, ang(M, S) + s * k, l1); };
  /* Un bras enraciné à la main fixe ; l'épaule suit `ou(x)`. Le tout premier dessin est l'image 0. */
  const bras = (I, M, ou, s, o = {}) => { const l1 = o.l1 || 18, l2 = o.l2 || 18, A = I.map(([, x]) => { const S = ou(x), K = coude(M, S, l1, l2, s); return [ang(M, K), ang(K, S), K, S]; }), [a0, b0, K0, S0] = A[0]; let va = 0, vb = 0; const ka = [], kb = [];
    A.forEach(([a, b], i) => { va += i ? tour(a - A[i - 1][0]) : 0; vb += i ? tour(b - A[i - 1][1]) : 0; ka.push([I[i][0], `rotate(${f(va)}deg)`]); kb.push([I[i][0], `rotate(${f(vb - va)}deg)`]); });
    return { o: `${f(M[0])}px ${f(M[1])}px`, k: ka, svg: lg("mo-limb", M, K0) + main(M) + art(K0, 2.5), childrenFirst: true, children: [{ o: `${f(K0[0])}px ${f(K0[1])}px`, k: kb, svg: lg("mo-limb", K0, S0), ...(o.nom ? { muscleNom: o.nom, muscle: mus(K0, S0, o.cote ?? 3, 2.8) } : {}) }] }; };
  const glisse = (I, d, svg, nom, muscle) => ({ k: I.map(([t, x]) => { const [a, b] = d(x); return [t, `translate(${f(a)}px,${f(b)}px)`]; }), svg, ...(nom ? { muscleNom: nom, muscle } : {}) });
  const bouge = (id, o) => { EXERCISE_MOTIONS[id] = { continu: true, ...o }; };

  /* Tractions vues de face : barre à y = 24, bras 21 + 21, épaules à ±16, comme les tractions du catalogue. */
  const barre = (x0 = 44, x1 = 196) => lg("mo-bar3", [x0, 24], [x1, 24]) + lg("mo-gear", [x0 + 6, 24], [x0 + 6, 150]) + lg("mo-gear", [x1 - 6, 24], [x1 - 6, 150]) + sol(40, 200, 150), deFace = (x = 120, y = 64, bg = "", l = 16) => `<circle class="mo-head" cx="${x}" cy="${y - 14}" r="9"/>` + lg("mo-body", [x - l, y], [x + l, y]) + lg("mo-body", [x, y], [x, y + 40]) + (bg || lg("mo-body", [x, y + 40], [x - 7, y + 76]) + lg("mo-body", [x, y + 40], [x + 7, y + 76])), dos = (x, y) => mus([x - 9, y + 4], [x - 6, y + 28], 0, 3.6, .46) + mus([x + 9, y + 4], [x + 6, y + 28], 0, 3.6, .46);
  const Y0 = 24 + Math.sqrt(42 * 42 - 18 * 18) - .4;
  tient("suspension-barre", "Suspendu à une barre fixe, bras tendus, mains un peu plus larges que les épaules, jambes serrées. La position se tient sans bouger.", "34 6 172 154", barre() + deFace(120, Y0) + [-1, 1].map(s => lg("mo-limb", [120 + 34 * s, 24], [120 + 16 * s, Y0]) + main([120 + 34 * s, 24])).join(""), [{ nom: "Avant-bras", svg: [-1, 1].map(s => mus([120 + 34 * s, 24], [120 + 25 * s, 24 + (Y0 - 24) / 2], 0, 2.8, .34)).join("") }, { nom: "Grand dorsal", svg: dos(120, Y0) }], [180, 128]);
  const deuxBras = (I, haut, o) => { const ou = s => x => [120 + 16 * s, Y0 - haut * x]; return [glisse(I, x => [0, -haut * x], deFace(120, Y0, o.bg), "Grand dorsal", dos(120, Y0)), ...[-1, 1].map(s => bras(I, [120 + 34 * s, 24], ou(s), s, { l1: 21, l2: 21, nom: s < 0 ? "Biceps" : null }))]; };
  { const I = images([[0, 1], [6, 1], [72, 0], [78, 0], [94, 1], [100, 1]]);
    bouge("tractions-negatives", { vb: "34 -6 172 166", dur: 6, phases: { con: [6, 72], ecc: [6, 72] }, alt: "Départ menton au-dessus de la barre, le corps descend lentement jusqu'aux bras tendus, puis les pieds se reposent sur une caisse pour remonter.", fixe: barre() + `<rect class="mo-gear" x="98" y="${f(Y0 + 38)}" width="44" height="${f(112 - Y0)}" rx="2"/>`, parts: deuxBras(I, 40, {}), arrows: [{ phase: "ecc", svg: `<path class="mo-arr" d="M184 62 L184 98 M179 92 L184 98 L189 92"/>` }] }); }
  { const I = images([[0, 0], [6, 0], [24, 1], [30, 1], [78, 0], [100, 0]]);
    bouge("tractions-explosives", { vb: "34 -28 172 188", dur: 3.2, phases: { con: [6, 24], ecc: [30, 78] }, alt: "Suspendu à une barre fixe, le corps monte d'un coup jusqu'à ce que la barre touche le haut de la poitrine, puis redescend en contrôlant.", fixe: barre(), parts: deuxBras(I, 45, {}), arrows: [{ phase: "con", svg: `<path class="mo-arr" d="M184 98 L184 56 M179 62 L184 56 L189 62"/>` }] }); }
  { const M = 44, y0 = 24 + Math.sqrt(42 * 42 - 28 * 28) - .4, I = images([[0, 0], [5, 0], [22, 1], [27, 1], [48, 0], [53, 0], [70, -1], [75, -1], [96, 0], [100, 0]]);
    /* Le bras tendu garde sa longueur : le corps monte donc sur un arc de cercle autour de la main d'appui. */
    const d = x => { const s = 13 * Math.abs(x), y = 24 + Math.sqrt(Math.max(1, 41.8 ** 2 - (28 + s) ** 2)); return [Math.sign(x) * s, y - y0]; };
    bouge("tractions-archer", { vb: "34 -10 172 170", dur: 7, phases: { con: [5, 22], ecc: [27, 48] }, alt: "Suspendu en prise très large, le corps monte vers une main pendant que l'autre bras reste tendu, redescend au centre, puis monte vers l'autre main.", fixe: barre(), parts: [glisse(I, d, deFace(120, y0), "Grand dorsal", dos(120, y0)), ...[-1, 1].map(s => bras(I, [120 + M * s, 24], x => { const [a, b] = d(x); return [120 + 16 * s + a, y0 + b]; }, s, { l1: 21, l2: 21, nom: s < 0 ? "Biceps" : null }))], arrows: [{ phase: "con", svg: `<path class="mo-arr" d="M168 96 L178 62 M171 66 L178 62 L182 69"/>` }] }); }
  { const y0 = 24 + 41.8, I = images([[0, 0], [6, 0], [36, 1], [42, 1], [86, 0], [100, 0]]), d = x => [0, -39 * x];
    bouge("traction-un-bras", { vb: "34 -10 172 170", dur: 4.6, phases: { con: [6, 36], ecc: [42, 86] }, alt: "Suspendu à une seule main, l'autre bras le long du corps, le corps monte jusqu'au menton au-dessus de la barre puis redescend en freinant.", fixe: barre(), parts: [glisse(I, d, `<circle class="mo-head" cx="99" cy="${f(y0 - 12)}" r="9"/>` + lg("mo-body", [88, y0 + 4], [120, y0]) + lg("mo-body", [104, y0 + 2], [110, y0 + 42]) + lg("mo-body", [110, y0 + 42], [105, y0 + 78]) + lg("mo-body", [110, y0 + 42], [117, y0 + 78]) + lg("mo-limb", [88, y0 + 4], [84, y0 + 24]) + lg("mo-limb", [84, y0 + 24], [89, y0 + 43]) + art([84, y0 + 24], 2.5), "Grand dorsal", mus([114, y0 + 4], [112, y0 + 30], 0, 3.8, .46)), bras(I, [120, 24], x => [120, y0 - 39 * x], 1, { l1: 21, l2: 21, nom: "Biceps" })], arrows: [{ phase: "con", svg: `<path class="mo-arr" d="M154 98 L154 60 M149 66 L154 60 L159 66"/>` }] }); }

  /* Pompes vues de côté : le corps pivote sur les orteils. Le bras part de la main, au sol. */
  const L = T + C + J, O = [128, 144], corpsPompe = th => { const E = P(O, 180 + th, L + 4), a = th; return { E, a }; };
  const pompe = (I, haut, bas) => { const ou = x => haut + (bas - haut) * x, c0 = corpsPompe(ou(I[0][1])), c = corps(c0.E, { tronc: c0.a, cuisse: c0.a, tibia: c0.a, pied: 74, tete: c0.a + 176 }, 100); return { c0, c, ou, corps: { o: `${O[0]}px ${O[1]}px`, k: I.map(([t, x]) => [t, `rotate(${f(ou(x) - ou(I[0][1]))}deg)`]), svg: c.svg, muscleNom: "Grand pectoral", muscle: mus(c.E, mid(c.E, c.H, .7), 5, 3.2, .36) } }; };
  { const I = images([[0, 0], [5, 0], [48, 1], [53, 1], [80, 0], [100, 0]]), p = pompe(I, 23.5, 6), M = [p.c0.E[0] + 3, 147], dosMain = P(p.c0.E, p.c0.a, 24);
    p.corps.svg += `<g opacity=".7">${lg("mo-limb", p.c.E, [mid(p.c.E, p.c.H, .4)[0] + 4, mid(p.c.E, p.c.H, .4)[1] - 13])}${lg("mo-limb", [mid(p.c.E, p.c.H, .4)[0] + 4, mid(p.c.E, p.c.H, .4)[1] - 13], [dosMain[0], dosMain[1] - 2])}</g>`;
    bouge("pompes-un-bras", { vb: "18 84 126 74", dur: 4, phases: { ecc: [5, 48], con: [53, 80] }, alt: "En appui sur une main, l'autre dans le dos, le corps gainé descend d'un bloc près du sol puis remonte.", fixe: sol(22, 140, 150), parts: [p.corps, bras(I, M, x => corpsPompe(p.ou(x)).E, 1, { nom: "Triceps", cote: -3 })], arrows: [{ phase: "con", svg: `<path class="mo-arr" d="M114 118 L114 94 M109 100 L114 94 L119 100"/>` }] }); }
  { const I = images([[0, 0], [4, 0], [38, 1], [42, 1], [54, 0], [64, -.42], [74, 0], [84, .35], [96, 0], [100, 0]]), p = pompe(I, 23.5, 7), M = [p.c0.E[0] + 3, 147];
    /* En l'air, la main suit l'épaule : même écart qu'au moment où elle quitte le sol, puis elle va claquer sous la poitrine. */
    const K = I.map(([t, x]) => { const E = corpsPompe(p.ou(x)).E, v = Math.min(1, Math.max(0, -x) / .42), m = [M[0] + 5 * v, M[1] - 20 * v]; return { t, E, m, c: coude(m, E, 18, 18, 1) }; }), k0 = K[0]; let va = 0, vb = 0; const ka = [], kb = [], kc = [];
    K.forEach((q, i) => { const a = ang(q.m, q.c), b = ang(q.c, q.E); va += i ? tour(a - ang(K[i - 1].m, K[i - 1].c)) : 0; vb += i ? tour(b - ang(K[i - 1].c, K[i - 1].E)) : 0; ka.push([q.t, `translate(${f(q.m[0] - k0.m[0])}px,${f(q.m[1] - k0.m[1])}px)`]); kb.push([q.t, `rotate(${f(va)}deg)`]); kc.push([q.t, `rotate(${f(vb - va)}deg)`]); });
    bouge("pompes-claquees", { vb: "18 74 126 84", dur: 3, phases: { ecc: [4, 38], con: [42, 64] }, alt: "En position de pompe, le corps descend puis repart d'un coup : les mains quittent le sol, claquent sous la poitrine et reviennent amortir.", fixe: sol(22, 140, 150), parts: [p.corps, { k: ka, svg: "", children: [{ o: `${f(k0.m[0])}px ${f(k0.m[1])}px`, k: kb, svg: lg("mo-limb", k0.m, k0.c) + main(k0.m) + art(k0.c, 2.5), childrenFirst: true, children: [{ o: `${f(k0.c[0])}px ${f(k0.c[1])}px`, k: kc, svg: lg("mo-limb", k0.c, k0.E), muscleNom: "Triceps", muscle: mus(k0.c, k0.E, -3, 2.8) }] }] }], arrows: [{ phase: "con", svg: `<path class="mo-arr" d="M114 114 L114 86 M109 92 L114 86 L119 92"/>` }] }); }
  /* Pompes archer, vues de face : on voit les épaules, la tête et les bras ; les pieds restent au centre, derrière. */
  { const Mx = 46, y0 = 146 - Math.sqrt(36 * 36 - 30 * 30) - 0, I = images([[0, 0], [5, 0], [24, 1], [28, 1], [46, 0], [53, 0], [72, -1], [76, -1], [94, 0], [100, 0]]);
    const l = 20, yh = 147 - Math.sqrt(l * l * 4 - 30 * 30), d = x => { const s = 7 * Math.abs(x), y = 147 - Math.sqrt(Math.max(9, (2 * l - .1) ** 2 - (30 + s) ** 2)); return [Math.sign(x) * s, y - yh]; };
    bouge("pompes-archer", { vb: "50 88 140 72", dur: 7, phases: { ecc: [5, 24], con: [28, 46] }, vue: "De face", alt: "Vu de face, mains très écartées au sol : les épaules descendent vers une main pendant que l'autre bras reste tendu, reviennent au centre, puis descendent de l'autre côté.", fixe: sol(54, 186, 150) + [114, 126].map(x => `<circle class="mo-joint" cx="${x}" cy="147" r="2.6"/>`).join(""), parts: [glisse(I, d, lg("mo-body", [104, yh], [136, yh]) + `<circle class="mo-head" cx="120" cy="${f(yh - 6)}" r="9" style="fill:var(--card)"/>`, "Grand pectoral", mus([104, yh + 4], [119, yh + 4], 0, 3.2, .5) + mus([121, yh + 4], [136, yh + 4], 0, 3.2, .5)), ...[-1, 1].map(s => bras(I, [120 + Mx * s, 147], x => { const [a, b] = d(x); return [120 + 16 * s + a, yh + b]; }, s, { l1: l, l2: l, nom: s < 0 ? "Triceps" : null }))], arrows: [{ phase: "ecc", svg: `<path class="mo-arr" d="M150 104 L164 114 M156 114 L164 114 L161 106"/>` }] }); }
})();
