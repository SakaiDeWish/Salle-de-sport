/* Ciselé — ta pierre, c'est toi.
   La pierre de l'accueil part brute et se polit facette par facette, sur des mois et des années :
     · une séance terminée = 1 carat ;
     · un progrès dans la séance (plus lourd, plus de répétitions, plus longtemps que jamais) = 1 carat de plus ;
     · une semaine tenue (objectif atteint) = un bonus de série, qui grandit avec les semaines d'affilée.
   Tout se déduit de l'historique, et rien ne se perd : une série cassée repart au petit bonus, les carats restent.
   Le polissage ne s'achète pas ; l'Atelier change la teinte et la taille, jamais l'éclat gagné.
   `poli` va de 0 (brute) à 1 (parfaite) ; js/pierre.js le lit dans --poli. */
const historiquePierre = () => loadJSON(STORAGE_KEYS.history, []);
/* `paliers` : nombre de petites étapes dans l'état ; `effet` : ce que la pierre gagne à l'écran en y arrivant (.gem-aura).
   À 3 séances par semaine sans rien lâcher : Dégrossie vers 6 semaines, Taillée 4 mois, Polie 11 mois, Éclatante 2 ans, Parfaite 3 ans. */
const PIERRE_ETAPES = [
  { nom: "Brute",     de: 0,    poli: 0, seuils: [0, 5, 12, 24] },        // les premiers paliers viennent vite
  { nom: "Dégrossie", de: 40,   poli: 0.2,  paliers: 5,  effet: "un halo", vers: "6 semaines" },
  { nom: "Taillée",   de: 150,  poli: 0.42, paliers: 10, effet: "des étincelles", vers: "4 mois" },
  { nom: "Polie",     de: 500,  poli: 0.66, paliers: 12, effet: "une couronne de rayons", vers: "11 mois" },
  { nom: "Éclatante", de: 1100, poli: 0.86, paliers: 14, effet: "des rayons qui tournent", vers: "2 ans" },
  { nom: "Parfaite",  de: 1800, poli: 1, effet: "une lumière blanche", vers: "3 ans" }   // ensuite, un palier tous les 50 carats, sans fin
];
const PALIER_PARFAITE = 50, ETOILES_PALIER = 3, ETOILES_ETAT = 15;
const PIERRE_PALIERS = PIERRE_ETAPES.flatMap((x, i) => {
  const fin = PIERRE_ETAPES[i + 1] && PIERRE_ETAPES[i + 1].de;
  const l = x.seuils || (fin ? Array.from({ length: x.paliers }, (_, k) => Math.round(x.de + (fin - x.de) * k / x.paliers)) : [x.de]);
  return l.map((de, k) => ({ de, etape: i, n: k + 1, sur: fin ? l.length : null }));
});
/* Bonus d'une semaine tenue, selon le nombre de semaines d'affilée. */
const bonusSerie = n => n <= 0 ? 0 : n < 5 ? n : n < 12 ? 5 : n < 26 ? 6 : n < 52 ? 7 : 8;

/* Le meilleur d'une série : 1RM estimé si elle est chargée, sinon les répétitions, sinon la durée. */
function valeurSerie(s) {
  if (s.tour) return null;                                                          // un tour de circuit : durée et répétitions imposées, ni record ni progrès
  if (s.poids > 0 && s.reps > 0) return ["kg", s.poids * (1 + s.reps / 30)];
  if (s.reps > 0) return ["reps", s.reps];
  return s.secondes > 0 ? ["s", s.secondes] : null;
}
/* Le meilleur de chaque exercice dans une liste d'exercices : « id|unité » → valeur. */
function meilleurs(exercices) {
  const m = new Map();
  for (const ex of exercices || []) for (const s of ex.sets || []) {
    const v = s && valeurSerie(s); if (!v) continue;
    const cle = exoCle(ex) + "|" + v[0];
    if (v[1] > (m.get(cle) || 0)) m.set(cle, v[1]);
  }
  return m;
}
/* Carats de chaque séance, dans l'ordre des dates. La première fois sur un exercice sert de repère, pas de progrès.
   Le bonus de série tombe sur la séance qui fait atteindre l'objectif de la semaine ; une semaine en pause
   (mode vacances) ne casse pas la série, comme dans goalStatus(). */
function caratsParSeance(historique) {
  const best = new Map(), gains = new Map(), parSemaine = new Map(), journal = objectifsJournal(), pauses = vacancesPeriodes();
  let serie = 0, derniere = null;
  for (const r of [...(historique || historiquePierre())].filter(r => r && r.date).sort((a, b) => a.date - b.date)) {
    let progres = false, bonus = 0;
    for (const [cle, v] of meilleurs(r.exercises)) {
      if (best.has(cle) && v > best.get(cle) + 1e-6) progres = true;
      if (v > (best.get(cle) || 0)) best.set(cle, v);
    }
    const sem = weekKey(r.date), n = (parSemaine.get(sem) || 0) + 1; parSemaine.set(sem, n);
    if (n === objectifSemaine(sem, journal)) {
      let c = semainePrecedente(sem);
      while (derniere != null && c > derniere && semaineEnPause(c, pauses)) c = semainePrecedente(c);
      serie = c === derniere ? serie + 1 : 1; derniere = sem; bonus = bonusSerie(serie);
    }
    gains.set(r.id ?? r.date, { carats: 1 + (progres ? 1 : 0) + bonus, progres, bonus, serie: bonus ? serie : 0, semaine: sem });
  }
  return gains;
}
/* Pendant la séance : cette série fait-elle mieux que tout l'historique de l'exercice ? */
function serieEnProgres(ex, serie) {
  const v = valeurSerie(serie); if (!v) return false;
  const cle = exoCle(ex) + "|" + v[0], avant = meilleurs(historiquePierre().filter(Boolean).flatMap(r => r.exercises || [])).get(cle);
  return avant != null && v[1] > avant + 1e-6;
}
function etatPierre(carats) {
  let k = 0; while (k + 1 < PIERRE_PALIERS.length && carats >= PIERRE_PALIERS[k + 1].de) k++;
  const p = PIERRE_PALIERS[k], e = PIERRE_ETAPES[p.etape], suite = PIERRE_ETAPES[p.etape + 1] || null;
  const enPlus = suite ? 0 : Math.floor((carats - e.de) / PALIER_PARFAITE);
  const de = p.de + enPlus * PALIER_PARFAITE, vers = suite ? PIERRE_PALIERS[k + 1] : { de: de + PALIER_PARFAITE, etape: p.etape };
  const nouvelEtat = vers.etape > p.etape;
  return { carats, etape: p.etape, nom: e.nom, suite, rang: k + enPlus, palier: p.n + enPlus, sur: p.sur,
    part: (carats - de) / (vers.de - de), reste: vers.de - carats, nouvelEtat, etoiles: nouvelEtat ? ETOILES_ETAT : ETOILES_PALIER,
    poli: suite ? e.poli + (suite.poli - e.poli) * (carats - e.de) / (suite.de - e.de) : 1 };
}
const maPierre = historique => etatPierre([...caratsParSeance(historique).values()].reduce((s, g) => s + g.carats, 0));
const enCarats = n => `${n.toLocaleString("fr-FR")} carat${n > 1 ? "s" : ""}`;
const palierPierre = e => `Palier ${e.palier}${e.sur ? ` sur ${e.sur}` : ""}`;
const suitePierre = e => `Encore ${enCarats(e.reste)} avant ${e.nouvelEtat ? `« ${e.suite.nom} »` : `le palier ${e.palier + 1}`}`;
const nbSemaines = n => `${n} semaine${n > 1 ? "s" : ""}`;
const serieForce = gs => Math.min(5, gs.streak) / 5;                 // 0 à 1 : la lueur de la pierre suit la série en cours

/* Ce que rapporte la semaine en cours : l'encouragement à ne pas lâcher la série. */
function seriePierre(gs) {
  const bonus = `+${enCarats(bonusSerie(gs.streak + 1))}`, reste = gs.objectif(weekKey(Date.now())) - gs.doneThisWeek;
  return { bonus, reste, texte: reste <= 0 ? `${nbSemaines(gs.streak)} d'affilée. La prochaine : ${bonus}`
    : `Encore ${reste} séance${reste > 1 ? "s" : ""} pour tenir la semaine : ${bonus}` };
}

/* Accueil : une ligne et une barre fine sous la pierre ; une seconde ligne seulement quand une séance suffit à tenir la semaine. */
function pierreLigneHtml(e, gs) {
  const s = gs && !gs.vacances && !gs.semainePause ? seriePierre(gs) : null;
  return `<p class="op-carats"><strong>${enCarats(e.carats)}</strong>, ${e.nom.toLowerCase()} ${e.palier}${e.sur ? "/" + e.sur : ""}
    <button type="button" class="pierre-aide" data-pierre-aide aria-label="Comment marche ta pierre">i</button>
    <i class="palier-barre" style="--a:${e.part.toFixed(3)}" role="img" aria-label="${suitePierre(e)}"></i>${s && s.reste === 1 ? `<span class="op-serie">Encore 1 séance : ${s.bonus} de série</span>` : ""}</p>`;
}
/* Autour de la pierre de l'accueil : chaque état garde les effets des précédents, la série règle l'intensité. */
const pierreAuraHtml = (e, gs) => `<i class="gem-aura ${PIERRE_ETAPES.map((_, i) => i && i <= e.etape ? "e" + i : "").join(" ")}" style="--serie:${serieForce(gs).toFixed(2)}"></i>`;

/* Étoiles des paliers : versées une seule fois chacune (`gymcoach.paliersPayes`, repris par l'export). */
const PALIERS_PAYES_CLE = "gymcoach.paliersPayes";
function encaissePaliers(e = maPierre()) {
  if (typeof gagneEtoiles !== "function") return 0;
  let payes = 0;
  try { payes = Math.max(0, parseInt(localStorage.getItem(PALIERS_PAYES_CLE), 10) || 0); } catch { return 0; }
  if (e.rang <= payes) return 0;
  let total = 0;
  for (let k = payes + 1; k <= e.rang; k++) total += PIERRE_PALIERS[k] && PIERRE_PALIERS[k].n === 1 ? ETOILES_ETAT : ETOILES_PALIER;
  try { localStorage.setItem(PALIERS_PAYES_CLE, String(e.rang)); } catch { return 0; }   // sans stockage, pas d'étoiles
  gagneEtoiles(total);
  return total;
}
/* À l'ouverture : les paliers déjà franchis (après une mise à jour ou une importation). Après le message des badges. */
window.addEventListener("load", () => setTimeout(() => {
  const n = encaissePaliers();
  if (n && typeof opaleToast === "function") opaleToast(`Les paliers de ta pierre rapportent ${n}\u00a0★`);
}, 9000));

/* Fin de séance : la pierre passe sous les yeux de son éclat d'avant à celui d'après. */
function pierreSeance(r) {
  const tous = historiquePierre(), cle = r.id ?? r.date, gain = caratsParSeance(tous).get(cle);
  if (!gain) return null;                                            // séance absente de l'historique
  const apres = maPierre(tous), avant = etatPierre(apres.carats - gain.carats);
  return { ...gain, avant, apres, monte: apres.etape > avant.etape, palier: apres.rang > avant.rang, etoiles: apres.rang > avant.rang ? encaissePaliers(apres) : 0 };
}
const detailGain = g => ["Séance +1", g.progres && "progrès +1", g.bonus && `${g.serie === 1 ? "semaine tenue" : `${g.serie} semaines d'affilée`} +${g.bonus}`].filter(Boolean).join(", ");
function pierreGainHtml(p) {
  if (!p) return "";
  const titre = p.monte ? `Ta pierre est maintenant ${p.apres.nom.toLowerCase()}` : p.palier ? `${palierPierre(p.apres)} atteint` : suitePierre(p.apres);
  return `<div class="pierre-gain"><strong>+${enCarats(p.carats)}</strong><span>${detailGain(p)}</span>
    <i class="palier-barre anime" style="--de:${(p.palier ? 0 : p.avant.part).toFixed(3)};--a:${p.apres.part.toFixed(3)}"></i>
    <span class="${p.palier ? "palier-ok" : ""}">${titre}${p.etoiles ? `, +${p.etoiles} ★` : ""}</span></div>`;
}

/* La mini-pierre : le même signe partout dans l'app. Six facettes, une de plus allumée à chaque état. */
const FACETTES = [["2,10 9,10 12,21", .62], ["6,4 9,10 2,10", .95], ["6,4 18,4 15,10 9,10", .8], ["18,4 22,10 15,10", .6], ["15,10 22,10 12,21", .45], ["9,10 15,10 12,21", .85]];
const miniPierre = etape => `<svg class="mini-pierre" viewBox="0 0 24 24" aria-hidden="true">${FACETTES.map(([pts, o], i) =>
  `<polygon points="${pts}"${i <= etape ? ` class="on" style="--o:${o}"` : ""}/>`).join("")}</svg>`;

/* Suivi : les six états, le palier en cours, la série et ce qui attend au prochain état. */
const pierreFriseHtml = (e, gs) => `<ol class="pierre-frise">${PIERRE_ETAPES.map((x, i) =>
  `<li class="${i === e.etape ? "ici" : i < e.etape ? "fait" : ""}"${i === e.etape ? ' aria-current="step"' : ""}>${miniPierre(i)}<span>${x.nom}</span><small>${x.de.toLocaleString("fr-FR")}</small></li>`).join("")}</ol>
  <div class="pierre-suite">
    <p><strong>${palierPierre(e)}</strong><span>${suitePierre(e)}, +${e.etoiles} ★</span></p>
    <i class="palier-barre" style="--a:${e.part.toFixed(3)}"></i>
    <p>${icon("flame")}<span>${gs.vacances || gs.semainePause ? "Série en pause, elle t'attend" : seriePierre(gs).texte}</span></p>
    ${e.suite ? `<p>${icon("gem")}<span>« ${e.suite.nom} » apporte ${e.suite.effet} et ${ETOILES_ETAT} ★</span></p>` : ""}
  </div>`;
/* ---------- Comment ça marche ----------
   Les trois façons de gagner des carats : dans le parcours de bienvenue, et en tête de la fiche ouverte par le « i » de l'accueil. */
const BONUS_PALIERS = [[1, "1re semaine"], [2, "2e"], [3, "3e"], [4, "4e"], [5, "5e à 11e"], [12, "12e à 25e"], [26, "26e à 51e"], [52, "Après 1 an"]];
const pierreGainsHtml = () => `<ul class="pierre-gains">${[
  ["dumbbell", "Une séance terminée", "Quelle que soit sa durée.", "+1"],
  ["trend", "Un progrès", "Plus lourd, plus de répétitions ou plus longtemps que jamais.", "+1"],
  ["flame", "Une semaine tenue", "Plus tu en enchaînes, plus elle rapporte.", `+1 à +${bonusSerie(52)}`]].map(([ic, t, d, n]) =>
  `<li><span class="pg-ic">${icon(ic)}</span><span class="pg-txt"><strong>${t}</strong><small>${d}</small></span><b>${n}</b></li>`).join("")}</ul>`;
const pierreEtatsHtml = () => `<ol class="pierre-frise pierre-frise-guide">${PIERRE_ETAPES.map((x, i) => `<li style="--k:${i}">${miniPierre(i)}<span>${x.nom}</span></li>`).join("")}</ol>`;

function ouvrirPierre() {
  const box = document.getElementById("modal-content"), e = maPierre(), gs = goalStatus(), prochaine = Math.max(1, gs.tenue(weekKey(Date.now())) ? gs.streak : gs.streak + 1);
  const iBonus = BONUS_PALIERS.reduce((k, [de], i) => prochaine >= de ? i : k, 0);
  const question = (q, r) => `<details><summary>${q}</summary><p>${r}</p></details>`;
  box.innerHTML = `
    <div class="modal-header"><div><h2>Ta pierre, c'est toi</h2>
      <p class="day-focus">Elle se polit avec des carats, sur des mois et des années.</p></div></div>
    <div class="pierre-guide">
      <section><h3>Où tu en es</h3><p class="pg-total"><strong>${enCarats(e.carats)}</strong>, pierre ${e.nom.toLowerCase()}</p>${pierreFriseHtml(e, gs)}</section>
      <section><h3>Gagner des carats</h3>${pierreGainsHtml()}</section>
      <section><h3>Ta série de semaines</h3><p class="set-sub">Une semaine est tenue quand tu atteins ton objectif : ${gs.goal} séance${gs.goal > 1 ? "s" : ""}. Voici ce qu'elle rapporte.</p>
        <ol class="pierre-bonus">${BONUS_PALIERS.map(([de, t], i) => `<li class="${i === iBonus ? "ici" : ""}"${i === iBonus ? ' aria-current="step"' : ""}><small>${t}</small><b>+${bonusSerie(de)}</b></li>`).join("")}</ol></section>
      <section><h3>Les six états</h3><ul class="pierre-etats">${PIERRE_ETAPES.map((x, i) => `<li class="${i === e.etape ? "ici" : ""}">${miniPierre(i)}<span><strong>${x.nom}</strong><small>${i ? `${x.effet[0].toUpperCase()}${x.effet.slice(1)}` : "Le point de départ"}</small></span>
        <span class="pe-de">${enCarats(x.de)}<small>${i ? "vers " + x.vers : ""}</small></span></li>`).join("")}</ul>
        <p class="set-sub">Durées pour 3 séances par semaine, sans interruption.</p></section>
      <section><h3>Bon à savoir</h3>
        ${question("Et si je rate une semaine ?", "Le bonus de série repart à +1. Tes carats restent : ta pierre ne redevient jamais plus brute.")}
        ${question("Je pars en vacances", "Le mode vacances (premium) met ta série en pause. Elle reprend où tu l'as laissée.")}
        ${question("J'ai fait un autre sport", "Il peut remplacer une séance : il rapporte 1 carat et compte pour ta semaine.")}
        ${question("À quoi servent les paliers ?", `Entre deux états, ta pierre passe des paliers. Chacun rapporte ${ETOILES_PALIER} ★, un nouvel état ${ETOILES_ETAT} ★. Les étoiles se dépensent dans l'Atelier et dans ta salle.`)}
        ${question("La lumière autour de la pierre", "Elle suit ta série : plus tu enchaînes de semaines, plus elle est vive.")}</section>
    </div>`;
  openSheet();
}
document.addEventListener("click", ev => { if (ev.target.closest && ev.target.closest("[data-pierre-aide]")) ouvrirPierre(); });

/* Historique et calendrier : un éclat sur les séances où tu as fait mieux que jamais. */
const marqueProgres = g => g && g.progres ? '<span class="eclat-progres" title="Tu as progressé" role="img" aria-label="Séance en progrès"></span>' : "";

/* L'app brille avec toi : --eclat (0 à 1) règle le reflet du bouton de séance. */
function majEclat(e = maPierre()) { document.documentElement.style.setProperty("--eclat", e.poli.toFixed(3)); return e; }

/* Au lancement, le logo dit où en est ta pierre (une fois tous les fichiers lus, et seulement si la phrase n'est pas déjà apparue). */
document.addEventListener("DOMContentLoaded", () => {
  const e = majEclat(), devise = document.querySelector(".in-devise");
  if (devise && e.carats > 0 && Number(getComputedStyle(devise).opacity) < 0.05) devise.textContent = `Ta pierre : ${e.nom.toLowerCase()}, ${enCarats(e.carats)}`;
});
