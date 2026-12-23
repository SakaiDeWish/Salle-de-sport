/* Carat — ta pierre, c'est toi.
   La pierre de l'accueil part brute et se polit facette par facette avec l'entraînement :
     · une séance terminée = 1 carat ;
     · un progrès dans la séance (plus lourd, plus de répétitions, plus longtemps que jamais) = 1 carat de plus.
   Tout se déduit de l'historique : rien à enregistrer, et rien ne se perd pendant une pause.
   Le polissage ne s'achète pas ; l'Atelier change la teinte et la taille, jamais l'éclat gagné.
   `poli` va de 0 (brute) à 1 (parfaite) ; js/pierre.js le lit dans --poli. */
/* Chargé avant workout.js : une séance oubliée peut se clore (et montrer son résumé) dès l'ouverture. */
const historiquePierre = () => loadJSON(STORAGE_KEYS.history, []);
const PIERRE_ETAPES = [
  { nom: "Brute",     de: 0,   poli: 0 },
  { nom: "Dégrossie", de: 5,   poli: 0.22 },
  { nom: "Taillée",   de: 20,  poli: 0.46 },
  { nom: "Polie",     de: 50,  poli: 0.7 },
  { nom: "Éclatante", de: 100, poli: 0.88 },
  { nom: "Parfaite",  de: 200, poli: 1 }
];

/* Le meilleur d'une série : 1RM estimé si elle est chargée, sinon les répétitions, sinon la durée. */
function valeurSerie(s) {
  if (s.poids > 0 && s.reps > 0) return ["kg", s.poids * (1 + s.reps / 30)];
  if (s.reps > 0) return ["reps", s.reps];
  return s.secondes > 0 ? ["s", s.secondes] : null;
}
/* Le meilleur de chaque exercice dans une liste d'exercices : « id|unité » → valeur. */
function meilleurs(exercices) {
  const m = new Map();
  for (const ex of exercices || []) for (const s of ex.sets || []) {
    const v = s && valeurSerie(s); if (!v) continue;
    const cle = (ex.exId || ex.nom) + "|" + v[0];
    if (v[1] > (m.get(cle) || 0)) m.set(cle, v[1]);
  }
  return m;
}
/* Carats de chaque séance, dans l'ordre des dates : la première fois sur un exercice sert de repère, pas de progrès. */
function caratsParSeance(historique) {
  const best = new Map(), gains = new Map();
  for (const r of [...(historique || historiquePierre())].filter(r => r && r.date).sort((a, b) => a.date - b.date)) {
    let progres = false;
    for (const [cle, v] of meilleurs(r.exercises)) {
      if (best.has(cle) && v > best.get(cle) + 1e-6) progres = true;
      if (v > (best.get(cle) || 0)) best.set(cle, v);
    }
    gains.set(r.id ?? r.date, { carats: progres ? 2 : 1, progres });
  }
  return gains;
}
/* Pendant la séance : cette série fait-elle mieux que tout l'historique de l'exercice ? */
function serieEnProgres(ex, serie) {
  const v = valeurSerie(serie); if (!v) return false;
  const cle = (ex.exId || ex.nom) + "|" + v[0], avant = meilleurs(historiquePierre().filter(Boolean).flatMap(r => r.exercises || [])).get(cle);
  return avant != null && v[1] > avant + 1e-6;
}
function etatPierre(carats) {
  let i = 0; while (i + 1 < PIERRE_ETAPES.length && carats >= PIERRE_ETAPES[i + 1].de) i++;
  const e = PIERRE_ETAPES[i], suite = PIERRE_ETAPES[i + 1] || null, part = suite ? (carats - e.de) / (suite.de - e.de) : 1;
  return { carats, etape: i, nom: e.nom, suite, reste: suite ? suite.de - carats : 0, poli: suite ? e.poli + (suite.poli - e.poli) * part : 1 };
}
const maPierre = historique => etatPierre([...caratsParSeance(historique).values()].reduce((s, g) => s + g.carats, 0));
const enCarats = n => `${n.toLocaleString("fr-FR")} carat${n > 1 ? "s" : ""}`;
const suitePierre = e => e.suite ? `Encore ${enCarats(e.reste)} avant « ${e.suite.nom} »` : "Plus une facette à polir";

/* Accueil : une seule ligne sous la pierre. */
const pierreLigneHtml = e => `<p class="op-carats"><strong>${enCarats(e.carats)}</strong> · ${e.nom}</p>`;

/* Fin de séance : la pierre passe sous les yeux de son éclat d'avant à celui d'après. */
function pierreSeance(r) {
  const tous = historiquePierre(), cle = r.id ?? r.date, gains = caratsParSeance(tous), gain = gains.get(cle);
  if (!gain) return null;                                            // séance absente de l'historique
  const apres = maPierre(tous), avant = etatPierre(apres.carats - gain.carats);
  return { ...gain, avant, apres, monte: apres.etape > avant.etape };
}
function pierreGainHtml(p) {
  if (!p) return "";
  return `<p class="pierre-gain"><strong>+${enCarats(p.carats)}</strong>${p.progres ? " · tu as progressé" : ""}
    <span>${p.monte ? `Ta pierre est maintenant ${p.apres.nom.toLowerCase()}` : suitePierre(p.apres)}</span></p>`;
}

/* La mini-pierre : le même signe partout dans l'app. Six facettes, une de plus allumée à chaque état. */
const FACETTES = [["2,10 9,10 12,21", .62], ["6,4 9,10 2,10", .95], ["6,4 18,4 15,10 9,10", .8], ["18,4 22,10 15,10", .6], ["15,10 22,10 12,21", .45], ["9,10 15,10 12,21", .85]];
const miniPierre = etape => `<svg class="mini-pierre" viewBox="0 0 24 24" aria-hidden="true">${FACETTES.map(([pts, o], i) =>
  `<polygon points="${pts}"${i <= etape ? ` class="on" style="--o:${o}"` : ""}/>`).join("")}</svg>`;

/* Suivi : les six états, celui d'aujourd'hui mis en avant. */
const pierreFriseHtml = e => `<ol class="pierre-frise">${PIERRE_ETAPES.map((x, i) =>
  `<li class="${i === e.etape ? "ici" : i < e.etape ? "fait" : ""}"${i === e.etape ? ' aria-current="step"' : ""}>${miniPierre(i)}<span>${x.nom}</span><small>${x.de}</small></li>`).join("")}</ol>`;
/* Historique et calendrier : un éclat sur les séances où tu as fait mieux que jamais. */
const marqueProgres = g => g && g.progres ? '<span class="eclat-progres" title="Tu as progressé : +2 carats" role="img" aria-label="Séance en progrès, 2 carats"></span>' : "";

/* L'app brille avec toi : --eclat (0 à 1) règle le reflet du bouton de séance. */
function majEclat(e = maPierre()) { document.documentElement.style.setProperty("--eclat", e.poli.toFixed(3)); return e; }

/* Au lancement, la pierre du logo est déjà la tienne. */
(function () {
  const e = majEclat(), intro = document.querySelector(".op-gem-intro");
  if (intro) intro.style.setProperty("--poli", e.poli.toFixed(4));
})();
