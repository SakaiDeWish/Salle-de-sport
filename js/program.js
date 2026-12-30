/* =========================================================
   Ciselé — Générateur de programme personnalisé
   Adapte le split, les exercices, les séries, les répétitions
   et les temps de repos à l'objectif, au niveau, au nombre de
   séances et au matériel disponible.
   ========================================================= */

/* Paramètres d'entraînement selon l'objectif */
const GOAL_SCHEMES = {
  masse: {
    label: "Prise de masse musculaire",
    icone: "dumbbell",
    // Repos long : un repos court réduit le volume-charge réalisable, et
    // c'est lui qui porte l'hypertrophie (Schoenfeld 2016, Longo 2020).
    // RIR = répétitions en réserve à la fin de chaque série. Proche de
    // l'échec pour l'hypertrophie, mais pas l'échec systématique
    // (Refalo 2022, Robinson 2024).
    poly:  { series: 4, reps: "8-12",  repos: "2-3 min", rir: "1-3" },
    iso:   { series: 3, reps: "10-15", repos: "90 s",    rir: "1-3" },
    // Excentrique freiné + concentrique explosif : la variable de tempo qui
    // pèse sur l'hypertrophie (ACSM 2026, « How Slow Should You Go ? » 2025).
    // La durée totale de répétition, elle, n'a pas d'effet (Schoenfeld 2015).
    tempo: "2-3 s en descente, explosif en montée",
    conseils: [
      "Mange en léger surplus calorique (+250 à +400 kcal/jour) avec 1,8 à 2,2 g de protéines par kilo de poids de corps.",
      "Cherche la surcharge progressive : ajoute du poids ou des répétitions à chaque semaine si possible.",
      "Dors 7 à 9 h par nuit : c'est là que le muscle se construit.",
      "Termine tes séries à 1-3 répétitions de l'échec. Aller jusqu'à l'échec à chaque série coûte plus de fatigue sans gain supplémentaire.",
      "Prends des repos complets (2 à 3 min sur les gros mouvements) : c'est le volume que tu peux soulever qui construit le muscle, pas la course contre la montre."
    ]
  },
  force: {
    label: "Force maximale",
    icone: "trophy",
    poly:  { series: 5, reps: "3-6",   repos: "3-5 min", rir: "2-4" },
    iso:   { series: 3, reps: "6-10",  repos: "2-3 min", rir: "1-3" },
    tempo: "descente contrôlée, montée explosive",
    conseils: [
      "Prends des repos longs (3 à 5 min sur les gros mouvements) : la force exige une récupération complète entre les séries.",
      "Échauffe-toi avec des séries progressives avant tes séries de travail lourdes.",
      "La technique passe avant la charge : une répétition laide est une répétition qui ne compte pas.",
      "Garde 2-4 répétitions en réserve sur les séries lourdes. La force se construit sur une large plage de proximité de l'échec, sans le payer en fatigue.",
      "Filme tes séries lourdes pour vérifier ta technique."
    ]
  },
  seche: {
    label: "Sèche / Perte de gras",
    icone: "flame",
    // Même entraînement qu'en prise de masse : en déficit, l'objectif est
    // de CONSERVER le muscle, donc le stimulus doit être identique. À
    // effort égal l'hypertrophie ne dépend pas de la plage de répétitions
    // (Schoenfeld 2017) : il n'y a pas de « reps de définition ». La sèche
    // se joue dans l'assiette et le cardio, pas dans le schéma de séries.
    poly:  { series: 4, reps: "8-12",  repos: "2-3 min", rir: "1-3" },
    iso:   { series: 3, reps: "10-15", repos: "90 s",    rir: "1-3" },
    tempo: "2-3 s en descente, explosif en montée",
    conseils: [
      "L'entraînement est le même qu'en prise de masse : charges lourdes, mêmes séries et répétitions. C'est le déficit calorique qui fait perdre le gras.",
      "Crée un déficit calorique modéré (-300 à -500 kcal/jour) en gardant les protéines hautes (2 g/kg) pour préserver le muscle.",
      "Ajoute 20-30 min de cardio modéré ou 10-15 min de HIIT après la séance ou les jours off.",
      "Vise 8 000 à 10 000 pas par jour pour augmenter la dépense sans fatigue supplémentaire."
    ]
  },
  forme: {
    label: "Remise en forme / Tonification",
    icone: "bolt",
    poly:  { series: 3, reps: "8-12",  repos: "90 s", rir: "2-4" },
    iso:   { series: 2, reps: "12-15", repos: "75 s", rir: "2-4" },
    tempo: "descente contrôlée sur 2 s",
    conseils: [
      "La régularité bat l'intensité : mieux vaut 3 séances moyennes par semaine que 1 séance parfaite.",
      "Termine chaque séance par 5-10 min d'étirements ou de mobilité.",
      "Hydrate-toi (2 à 3 L d'eau par jour) et privilégie les aliments non transformés.",
      "Augmente les charges progressivement quand les dernières répétitions deviennent faciles."
    ]
  }
};

/* Nombre d'exercices par séance selon le niveau */
const LEVEL_VOLUME = { debutant: 5, intermediaire: 6, avance: 7 };

/* Modèles de séances : liste de créneaux { groupe, type préféré } */
const DAY_TEMPLATES = {
  fullbody: {
    titre: "Full body",
    focus: "Corps entier",
    slots: [
      { groupe: "quadriceps", type: "poly" },
      { groupe: "pectoraux", type: "poly" },
      { groupe: "dos", type: "poly" },
      { groupe: "epaules", type: "poly" },
      { groupe: "ischios-fessiers", type: "poly" },
      { groupe: "mollets", type: "iso" },
      { groupe: "biceps", type: "iso" },
      { groupe: "triceps", type: "iso" },
      { groupe: "abdos", type: "iso" },
      { groupe: "lombaires", type: "iso" }
    ]
  },
  push: {
    titre: "Push (poussée)",
    focus: "Pectoraux, épaules, triceps",
    slots: [
      { groupe: "pectoraux", type: "poly" },
      { groupe: "pectoraux", type: "poly" },
      { groupe: "epaules", type: "poly" },
      { groupe: "epaules", type: "iso" },
      { groupe: "triceps", type: "iso" },
      { groupe: "triceps", type: "iso" },
      { groupe: "pectoraux", type: "iso" }
    ]
  },
  pull: {
    titre: "Pull (tirage)",
    focus: "Dos, biceps, arrière d'épaules",
    slots: [
      { groupe: "dos", type: "poly" },
      { groupe: "dos", type: "poly" },
      { groupe: "dos", type: "poly" },
      { groupe: "epaules", type: "iso" },
      { groupe: "biceps", type: "iso" },
      { groupe: "biceps", type: "iso" },
      { groupe: "lombaires", type: "iso" }
    ]
  },
  legs: {
    titre: "Legs (jambes)",
    focus: "Quadriceps, ischios, fessiers, mollets",
    slots: [
      { groupe: "quadriceps", type: "poly" },
      { groupe: "quadriceps", type: "poly" },
      { groupe: "ischios-fessiers", type: "poly" },
      { groupe: "ischios-fessiers", type: "iso" },
      { groupe: "mollets", type: "iso" },
      { groupe: "abdos", type: "iso" },
      { groupe: "quadriceps", type: "iso" }
    ]
  },
  upper: {
    titre: "Haut du corps",
    focus: "Pectoraux, dos, épaules, bras",
    slots: [
      { groupe: "pectoraux", type: "poly" },
      { groupe: "dos", type: "poly" },
      { groupe: "epaules", type: "poly" },
      { groupe: "dos", type: "poly" },
      { groupe: "biceps", type: "iso" },
      { groupe: "triceps", type: "iso" },
      { groupe: "epaules", type: "iso" }
    ]
  },
  lower: {
    titre: "Bas du corps",
    focus: "Jambes, fessiers, abdos",
    slots: [
      { groupe: "quadriceps", type: "poly" },
      { groupe: "ischios-fessiers", type: "poly" },
      { groupe: "quadriceps", type: "poly" },
      { groupe: "ischios-fessiers", type: "iso" },
      { groupe: "mollets", type: "iso" },
      { groupe: "abdos", type: "iso" },
      { groupe: "lombaires", type: "iso" }
    ]
  }
};

/* Répartition sur mesure : on entrelace les blocs pour ne jamais enchaîner
   deux fois le même (récupération) — ex. {upper:3, lower:1} donne
   upper, lower, upper, upper. */
function splitFromRepartition(rep) {
  const items = Object.entries(rep)
    .filter(([k, n]) => n > 0 && DAY_TEMPLATES[k])
    .map(([k, n]) => ({ k, n }));
  const out = [];
  let last = null;
  let remaining = items.reduce((s, x) => s + x.n, 0);
  while (remaining > 0) {
    items.sort((a, b) => b.n - a.n);                 // le bloc le plus fourni d'abord
    const pick = items.find(x => x.n > 0 && x.k !== last) || items.find(x => x.n > 0);
    out.push(pick.k);
    pick.n--; remaining--; last = pick.k;
  }
  return out;
}

/* Choix du split selon le nombre de séances, le niveau et la préférence
   utilisateur : "auto" (recommandé), "fullbody", "split" ou "custom"
   (répartition exacte fournie par l'utilisateur). */
function chooseSplit(jours, niveau, splitPref, repartition) {
  if (splitPref === "custom" && repartition) {
    const s = splitFromRepartition(repartition);
    if (s.length) return s;
  }
  if (splitPref === "fullbody") {
    return Array(jours).fill("fullbody");
  }
  if (splitPref === "split") {
    switch (jours) {
      case 2: return ["upper", "lower"];
      case 3: return ["push", "pull", "legs"];
      case 4: return ["upper", "lower", "upper", "lower"];
      case 5: return ["push", "pull", "legs", "upper", "lower"];
      case 6: return ["push", "pull", "legs", "push", "pull", "legs"];
      default: return ["push", "pull", "legs"];
    }
  }
  // auto : full body tant que la fréquence est basse. À 2 ou 3 séances,
  // le full body répartit le volume sur toute la semaine et donne à
  // chaque muscle 2-3 stimulations ; un haut/bas ou un PPL concentrerait
  // le déficit sur les jours en minorité (le bas du corps à 3 séances).
  switch (jours) {
    case 2: return ["fullbody", "fullbody"];
    case 3: return ["fullbody", "fullbody", "fullbody"];
    case 4: return ["upper", "lower", "upper", "lower"];
    case 5: return ["push", "pull", "legs", "upper", "lower"];
    case 6: return ["push", "pull", "legs", "push", "pull", "legs"];
    default: return ["fullbody", "fullbody", "fullbody"];
  }
}

/* Matériel autorisé selon l'équipement déclaré */
const EQUIPMENT_POOLS = {
  salle: ["barre", "halteres", "machine", "poulie", "poids-du-corps"],
  halteres: ["halteres", "poids-du-corps"],
  corps: ["poids-du-corps"],
  rue: ["poids-du-corps"]                     // barres de street workout
};
/* Au poids du corps, mais pas sans une barre, des appuis hauts ou un accessoire : absents d'un programme « à la maison ».
   Le tirage horizontal reste : une table solide suffit. */
const IL_FAUT_UNE_BARRE = new Set(["tractions", "tractions-supination", "tractions-lestees", "tractions-negatives", "tractions-explosives", "suspension-barre", "muscle-up",
  "releve-jambes-suspendu", "dips-pectoraux", "roulette-abdos", "l-sit-leste", "marche-laterale-elastique"]);
const PAS_DANS_LA_RUE = new Set(["roulette-abdos", "marche-laterale-elastique", "tractions-lestees", "l-sit-leste"]);
/* Une figure s'apprend (js/figures.js) : elle n'arrive jamais au hasard dans un programme. */
const faisableAvec = (e, materiel) => !e.figure && (EQUIPMENT_POOLS[materiel] || EQUIPMENT_POOLS.salle).includes(e.materiel) && !(materiel === "corps" && IL_FAUT_UNE_BARRE.has(e.id)) && !(materiel === "rue" && PAS_DANS_LA_RUE.has(e.id));

/* Niveaux d'exercices accessibles selon le niveau du pratiquant */
const LEVEL_POOLS = {
  debutant: ["debutant"],
  intermediaire: ["debutant", "intermediaire"],
  avance: ["debutant", "intermediaire", "avance"]
};

function getAllExercises() {
  const custom = (typeof getCustomExercises === "function") ? getCustomExercises() : [];
  return EXERCISES.concat(custom);
}

/* Longueur musculaire sous charge. À entraînement égal, charger la position
   allongée donne une hypertrophie égale ou supérieure (Kassiano 2023,
   Pedrosa 2021, Wolf 2025) ; la position raccourcie seule est la moins
   efficace. Liste tenue à part pour rester relisable : tout ce qui n'y
   figure pas est considéré « neutre ». À compléter et corriger à l'usage. */
const LONGUEUR_ALLONGEE = new Set([
  // pectoraux
  "ecarte-halteres", "ecarte-incline-halteres", "ecarte-poulie-basse", "pull-over",
  "developpe-incline-halteres", "developpe-couche-halteres", "dips-pectoraux",
  // dos
  "tractions", "tractions-lestees", "tractions-supination", "tirage-vertical",
  "tirage-bras-tendus", "rowing-haltere",
  // épaules
  "elevations-laterales-poulie", "elevation-laterale-egyptienne",
  // biceps
  "curl-incline",
  // triceps
  "extension-nuque-haltere", "extension-corde-nuque-poulie", "barre-au-front",
  // quadriceps
  "front-squat", "hack-squat", "sissy-squat", "fentes-bulgares", "squat-gobelet",
  "presse-a-cuisses", "pistol-squat",
  // ischios / fessiers
  "souleve-terre-roumain", "souleve-terre-jambes-tendues", "good-morning",
  "leg-curl-assis", "nordic-curl", "souleve-terre-unijambiste", "pull-through-poulie",
  // mollets
  "mollets-debout", "mollets-presse", "mollets-unijambiste", "mollets-assis",
  // abdos
  "releve-jambes-suspendu", "dragon-flag",
  // lombaires
  "extension-lombaire-banc", "hyperextension-inversee", "extension-lombaire-lestee"
]);
const LONGUEUR_RACCOURCIE = new Set([
  "ecarte-poulie-vis-a-vis", "shrugs-halteres", "shrugs-barre",
  "face-pull", "pec-deck-inverse", "oiseau-halteres",
  "curl-concentration", "curl-spider", "curl-pupitre",
  "kickback-triceps", "extension-un-bras-poulie", "extension-corde-poulie-haute",
  "leg-extension", "wall-sit", "wall-sit-une-jambe",
  "hip-thrust", "hip-thrust-machine", "hip-thrust-unilateral", "pont-fessier",
  "frog-pumps", "kickback-fessier-poulie", "kickback-fessier-machine",
  "donkey-kicks", "clamshell", "fire-hydrant",
  "crunch", "crunch-poulie", "crunch-machine", "russian-twist",
  "superman", "bird-dog"
]);

/* Sélectionne un exercice pour un créneau, en évitant les doublons du jour
   et en variant entre les séances de la semaine. */
function pickExercise(slot, pool, usedToday, usedThisWeek) {
  const candidates = pool.filter(e => e.groupe === slot.groupe);
  if (candidates.length === 0) return null;

  const score = (e) => {
    let s = Math.random();
    if (e.type === slot.type) s += 2;                 // type préféré (poly/iso)
    if (!usedThisWeek.has(e.id)) s += 1.5;            // varier les angles sur la semaine
                                                      // (hypertrophie régionale)
    // Le choix position allongée / raccourcie pèse surtout en isolation ;
    // un polyarticulaire passe de toute façon par une grande amplitude.
    if (e.type === "iso") {
      if (LONGUEUR_ALLONGEE.has(e.id)) s += 1;
      else if (LONGUEUR_RACCOURCIE.has(e.id)) s -= 0.6;
    }
    return s;
  };

  const available = candidates.filter(e => !usedToday.has(e.id));
  if (available.length === 0) return null;

  available.sort((a, b) => score(b) - score(a));
  return available[0];
}

/* Repos affiché ("90 s", "2-3 min", "60-75 s") en secondes. */
function restToSecondsFR(str) {
  const m = String(str || "").match(/(\d+)/);
  if (!m) return 90;
  const n = parseInt(m[1], 10);
  return /min/i.test(str) ? n * 60 : n;
}

/* Durée estimée d'une séance : ~8 min d'échauffement, puis par exercice
   ~40 s d'effort par série, le repos prescrit ENTRE les séries seulement
   (pas après la dernière), et ~45 s d'installation. */
function dureeSeanceMinutes(exercices) {
  let sec = 8 * 60;
  for (const l of exercices || []) {
    const n = Number(l.series) || 0;
    sec += n * 40 + Math.max(0, n - 1) * restToSecondsFR(l.repos) + 45;
  }
  return Math.max(10, Math.round(sec / 60));
}

/* Combien d'exercices tiennent dans le temps imparti, à partir d'un
   exercice « moyen » de l'objectif (même modèle que dureeSeanceMinutes). */
function capExosPourDuree(dureeMin, objectif) {
  if (!dureeMin) return Infinity;
  const sc = GOAL_SCHEMES[objectif] || GOAL_SCHEMES.masse;
  const serieMoy = (sc.poly.series + sc.iso.series) / 2;
  const reposMoy = (restToSecondsFR(sc.poly.repos) + restToSecondsFR(sc.iso.repos)) / 2;
  const parExo = serieMoy * 40 + (serieMoy - 1) * reposMoy + 45;
  return Math.max(3, Math.floor((dureeMin * 60 - 8 * 60) / parExo));
}

/* Génère le programme complet */
function generateProgram(params) {
  const { prenom, objectif, niveau, jours, materiel, priorite, split: splitPref, repartition, duree } = params;
  const scheme = GOAL_SCHEMES[objectif];
  const split = chooseSplit(jours, niveau, splitPref || "auto", repartition);
  const capDuree = capExosPourDuree(duree, objectif);
  const maxExos = Math.min(LEVEL_VOLUME[niveau], capDuree);

  const allowedNiveaux = LEVEL_POOLS[niveau];
  const pool = getAllExercises().filter(e =>
    faisableAvec(e, materiel) && allowedNiveaux.includes(e.niveau)
  );

  const usedThisWeek = new Set();      // ids déjà placés cette semaine
  const couvertsSemaine = new Set();   // groupes ayant reçu ≥ 1 exercice cette semaine

  // Tous les groupes que la semaine doit couvrir (union des modèles + priorité).
  const groupesSemaine = new Set();
  split.forEach(k => DAY_TEMPLATES[k].slots.forEach(s => groupesSemaine.add(s.groupe)));
  if (priorite) groupesSemaine.add(priorite);

  function buildEntry(ex) {
    const p = scheme[ex.type === "poly" ? "poly" : "iso"], tenue = estStatique({ exId: ex.id });       // un maintien se compte en secondes
    return {
      exercice: ex,
      series: p.series,
      reps: tenue ? (ex.niveau === "avance" ? "15-30 s" : "30-60 s") : p.reps,
      repos: p.repos,
      rir: tenue ? null : (p.rir || null),
      tempo: tenue ? null : (scheme.tempo || null),
      prioritaire: ex.groupe === priorite
    };
  }

  const dayTemplateKeys = [];
  const days = split.map((templateKey, i) => {
    const template = DAY_TEMPLATES[templateKey];
    const usedToday = new Set();
    const budget = maxExos + (priorite ? 1 : 0);
    dayTemplateKeys[i] = templateKey;

    // Priorité : insérer un créneau supplémentaire pour le point faible
    let slots = template.slots.slice();
    if (priorite && (slots.some(s => s.groupe === priorite) || templateKey === "fullbody")) {
      slots = [{ groupe: priorite, type: "poly" }, ...slots];
    }

    // Un créneau par groupe d'abord (ordre du modèle), le volume en plus ensuite.
    // Les groupes pas encore vus de la semaine passent devant : la couverture se
    // répartit sur les séances au lieu de gonfler une seule séance.
    const premierDuGroupe = [];
    const supplement = [];
    const vus = new Set();
    for (const slot of slots) {
      if (vus.has(slot.groupe)) supplement.push(slot);
      else { vus.add(slot.groupe); premierDuGroupe.push(slot); }
    }
    premierDuGroupe.sort((a, b) =>
      (couvertsSemaine.has(a.groupe) ? 1 : 0) - (couvertsSemaine.has(b.groupe) ? 1 : 0));
    const ordered = premierDuGroupe.concat(supplement);

    const exercices = [];
    for (const slot of ordered) {
      if (exercices.length >= budget) break;
      const ex = pickExercise(slot, pool, usedToday, usedThisWeek);
      if (!ex) continue;
      usedToday.add(ex.id);
      usedThisWeek.add(ex.id);
      couvertsSemaine.add(ex.groupe);
      exercices.push(buildEntry(ex));
    }

    // un même bloc peut revenir plusieurs fois (haut/bas, répartition sur
    // mesure) : on numérote pour distinguer « Haut du corps » et « Haut du corps 2 »
    const occurrences = split.filter(k => k === templateKey).length;
    const rank = split.slice(0, i + 1).filter(k => k === templateKey).length;

    return {
      numero: i + 1,
      titre: occurrences > 1 ? `${template.titre} ${rank}` : template.titre,
      focus: template.focus,
      exercices
    };
  });

  // Rattrapage : un muscle attendu cette semaine et jamais placé est ajouté à
  // la séance la moins chargée dont le modèle le contient. Léger dépassement du
  // budget toléré plutôt que de sauter un muscle sur la semaine.
  for (const groupe of groupesSemaine) {
    if (couvertsSemaine.has(groupe)) continue;
    const candidats = days
      .map((d, idx) => ({ d, key: dayTemplateKeys[idx] }))
      .filter(x => DAY_TEMPLATES[x.key].slots.some(s => s.groupe === groupe))
      .sort((a, b) => a.d.exercices.length - b.d.exercices.length);
    for (const { d } of candidats) {
      const usedToday = new Set(d.exercices.map(e => e.exercice.id));
      const ex = pickExercise({ groupe, type: "iso" }, pool, usedToday, usedThisWeek);
      if (!ex) continue;
      usedThisWeek.add(ex.id);
      couvertsSemaine.add(ex.groupe);
      d.exercices.push(buildEntry(ex));
      break;
    }
  }

  // Ajustement au volume cible : tant qu'un muscle est à 2 séries ou plus
  // sous sa cible hebdomadaire, on ajoute un exercice (isolation de
  // préférence) à la séance la moins chargée qui peut l'accueillir. Trois
  // garde-fous : un plafond dur par séance (budget + 3), un plafond de
  // ~8 séries par muscle et par séance (au-delà le rendement s'effondre,
  // dose-réponse par séance 2025), et un muscle qu'on n'arrive plus à
  // placer est abandonné pour ne pas boucler.
  // La passe d'ajustement peut dépasser un peu le budget d'exercices, mais
  // pas le temps imparti par l'utilisateur : capDuree reste un plafond dur.
  const capParSeance = Math.min(maxExos + (priorite ? 1 : 0) + 3, capDuree);
  const CAP_MUSCLE_SEANCE = 8;
  const seriesDuGroupe = (d, g) => d.exercices
    .filter(e => e.exercice.groupe === g)
    .reduce((n, e) => n + (Number(e.series) || 0), 0);
  const abandon = new Set();
  for (let garde = 0; garde < 80; garde++) {
    const vol = fractionalSetsByMuscle(days).total;
    let cibleG = null, pireEcart = 1.9;
    for (const g of MUSCLE_ORDRE) {
      if (abandon.has(g)) continue;
      const ecart = cibleMuscle(g, niveau) - (vol[g] || 0);
      if (ecart > pireEcart) { pireEcart = ecart; cibleG = g; }
    }
    if (!cibleG) break;

    const candidats = days
      .map((d, idx) => ({ d, key: dayTemplateKeys[idx] }))
      .filter(x => x.d.exercices.length < capParSeance &&
        seriesDuGroupe(x.d, cibleG) < CAP_MUSCLE_SEANCE &&
        (x.key === "fullbody" || cibleG === priorite ||
         DAY_TEMPLATES[x.key].slots.some(s => s.groupe === cibleG)))
      .sort((a, b) => a.d.exercices.length - b.d.exercices.length);

    let ajoute = false;
    for (const { d } of candidats) {
      const usedToday = new Set(d.exercices.map(e => e.exercice.id));
      const ex = pickExercise({ groupe: cibleG, type: "iso" }, pool, usedToday, usedThisWeek)
              || pickExercise({ groupe: cibleG, type: "poly" }, pool, usedToday, usedThisWeek);
      if (!ex) continue;
      usedThisWeek.add(ex.id);
      d.exercices.push(buildEntry(ex));
      ajoute = true;
      break;
    }
    if (!ajoute) abandon.add(cibleG);
  }

  /* Barres de rue : la figure du jour ouvre la séance, quand on est frais. */
  if (materiel === "rue") days.forEach((d, i) => {
    const f = figuresDuJour(dayTemplateKeys[i], niveau, i); d.exercices = d.exercices.filter(l => l.exercice.id !== f.ex.id); while (d.exercices.length >= Math.max(3, capParSeance)) d.exercices.pop();
    d.exercices.unshift({ exercice: f.ex, series: f.series, reps: f.reps, repos: "2 min", rir: null, tempo: null, prioritaire: false });
  });

  return {
    prenom,
    objectif,
    objectifLabel: scheme.label,
    objectifIcone: scheme.icone,
    niveau,
    jours: split.length,
    materiel,
    priorite,
    duree: duree || null,
    split: splitPref || "auto",
    repartition: repartition || null,
    splitLabel: (splitPref === "fullbody") ? "Full body"
              : (splitPref === "split") ? "Split"
              : (splitPref === "custom") ? "Répartition sur mesure"
              : "Auto",
    genereLe: new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }),
    days,
    conseils: scheme.conseils
  };
}

/* =========================================================
   Volume hebdomadaire par muscle
   -----------------------------------------------------------
   La dose qui pilote l'hypertrophie est le nombre de séries
   par semaine et par muscle (ACSM 2026, Baz-Valle 2022). On
   le compte de façon FRACTIONNELLE : une série qui sollicite
   un muscle en second (le triceps sur un développé) vaut 0,5.
   ========================================================= */

/* Muscles travaillés en second par un polyarticulaire donné (0,5 série
   chacun). Approximation volontaire : l'isolation ne compte pas d'indirect. */
const MUSCLE_INDIRECT = {
  pectoraux:          ["triceps", "epaules"],
  dos:                ["biceps"],
  epaules:            ["triceps"],
  quadriceps:         ["ischios-fessiers"],
  "ischios-fessiers": ["lombaires", "quadriceps"]
};

/* Cible de séries hebdomadaires, niveau de référence (muscle « moyen »). */
const VOLUME_CIBLE = { debutant: 10, intermediaire: 14, avance: 18 };

const MUSCLE_ORDRE = [
  "pectoraux", "dos", "epaules", "biceps", "triceps",
  "quadriceps", "ischios-fessiers", "mollets", "abdos", "lombaires"
];

/* La cible varie par muscle : les gros groupes (dos, quadriceps, ischios /
   fessiers) tolèrent et exploitent un volume plus élevé, les petits
   (bras, mollets, abdos, lombaires) plafonnent plus bas et reçoivent déjà
   du travail indirect. Fenêtres tirées de Weightology 2025, Baz-Valle 2022. */
const MUSCLE_FACTEUR_CIBLE = {
  dos: 1.15, quadriceps: 1.15, "ischios-fessiers": 1.15,
  pectoraux: 1, epaules: 1,
  biceps: 0.85, triceps: 0.85,
  mollets: 0.7, abdos: 0.7, lombaires: 0.55
};
function cibleMuscle(groupe, niveau) {
  const base = VOLUME_CIBLE[niveau] || VOLUME_CIBLE.intermediaire;
  return Math.round(base * (MUSCLE_FACTEUR_CIBLE[groupe] || 1));
}

/* Séries hebdomadaires par muscle, comptage fractionnel (indirect = 0,5).
   Renvoie un objet plat { groupe: nombre }. */
function fractionalSetsByMuscle(days) {
  const direct = {}, indirect = {};
  MUSCLE_ORDRE.forEach(g => { direct[g] = 0; indirect[g] = 0; });
  for (const day of days || []) {
    for (const l of day.exercices || []) {
      const g = l.exercice && l.exercice.groupe;
      const n = Number(l.series) || 0;
      if (g != null && direct[g] != null) direct[g] += n;
      if ((l.exercice && l.exercice.type) === "poly" && g != null && MUSCLE_INDIRECT[g]) {
        for (const s of MUSCLE_INDIRECT[g]) if (indirect[s] != null) indirect[s] += n * 0.5;
      }
    }
  }
  const out = {};
  MUSCLE_ORDRE.forEach(g => { out[g] = Math.round((direct[g] + indirect[g]) * 2) / 2; });
  return { total: out, direct };
}

/* Renvoie [{ groupe, direct, fractionnel, cible, statut }] pour un
   programme. statut : "sous" (< 80 % de la cible), "ok", "haut" (> 160 %). */
function weeklyVolumeByMuscle(pr) {
  const niveau = pr && pr.niveau;
  const { total, direct } = fractionalSetsByMuscle((pr && pr.days) || []);
  if (pr && pr.rythme && pr.days.length) { const f = pr.rythme / pr.days.length; for (const g of MUSCLE_ORDRE) { total[g] = Math.round(total[g] * f * 2) / 2; direct[g] = Math.round(direct[g] * f * 2) / 2; } }   // deux séances en alternance, trois fois par semaine
  return MUSCLE_ORDRE.map(g => {
    const cible = cibleMuscle(g, niveau);
    const fractionnel = total[g];
    const statut = fractionnel < cible * 0.8 ? "sous"
                 : fractionnel > cible * 1.6 ? "haut" : "ok";
    return { groupe: g, direct: direct[g], fractionnel, cible, statut };
  });
}

/* Autorégulation du volume : à partir des données déjà collectées (RIR par
   série, RPE de séance, progression des charges), on suggère par muscle
   d'ajouter ou de retirer des séries la semaine prochaine. Suggestion
   seulement, jamais appliquée d'office. Renvoie [{ groupe, sens, raison }]
   avec sens = "plus" | "moins". */
function autoregulationHints(pr) {
  if (typeof loadJSON !== "function" || typeof STORAGE_KEYS === "undefined") return [];
  const history = loadJSON(STORAGE_KEYS.history, []);
  if (!history.length) return [];

  const recentes = history.filter(r => !r.deload).slice(0, 6);          // ~2 semaines
  const parGroupe = {};                            // groupe -> { rirs:[], meilleures:{exId:[poids]} }
  for (let k = recentes.length - 1; k >= 0; k--) {
    for (const ex of recentes[k].exercises || []) {
      const g = ex.groupe;
      if (!g) continue;
      const b = parGroupe[g] || (parGroupe[g] = { rirs: [], serie: {} });
      for (const s of ex.sets || []) if (s && s.rir != null) b.rirs.push(s.rir);
      const best = Math.max(0, ...(ex.sets || []).map(s => (s && s.poids) || 0));
      (b.serie[ex.exId] = b.serie[ex.exId] || []).push(best);
    }
  }

  const cibleRirLo = (() => {
    const sc = GOAL_SCHEMES[pr && pr.objectif];
    const m = sc && String(sc.poly.rir).match(/\d+/);
    return m ? +m[0] : 1;
  })();

  const hints = [];
  for (const g of MUSCLE_ORDRE) {
    const b = parGroupe[g];
    if (!b || b.rirs.length < 4) continue;
    const rirMoyen = b.rirs.reduce((a, x) => a + x, 0) / b.rirs.length;
    // stagnation : au moins un exercice du groupe suivi sur 3 séances sans progrès
    const stagne = Object.values(b.serie).some(arr => {
      const t = arr.slice(-3);
      return t.length === 3 && t[0] > 0 && t.every(x => x <= t[0]);
    });

    if (stagne) {
      hints.push({ groupe: g, sens: "moins", raison: "charges à l'arrêt depuis plusieurs séances : une semaine à volume réduit avant de repartir" });
    } else if (rirMoyen >= cibleRirLo + 3) {
      hints.push({ groupe: g, sens: "plus", raison: `tu gardes ${rirMoyen.toFixed(1)} reps en réserve en moyenne (cible ${cibleRirLo}-${cibleRirLo + 2}) : ajoute 1 à 2 séries` });
    }
  }
  return hints;
}
