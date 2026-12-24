/* =========================================================
   Carat — l'app encore éteinte
   Tant qu'aucune séance n'est faite, l'accueil et le suivi montrent leur vraie interface éteinte (grise), à la vraie place.
   Rien n'est enregistré : pendant le dessin, loadJSON() (js/app.js) répond avec ces données et saveJSON() se tait.
   La séance à lancer, elle, reste toujours la vraie. Tout s'allume pour de bon à la première séance.
   ========================================================= */
const EXEMPLE_CLE = "gymcoach.exemple";
const EXEMPLE_SEANCES = [
  ["Haut du corps", [["developpe-couche-barre", 62.5, 8], ["rowing-barre", 55, 9], ["elevations-laterales", 8, 14], ["curl-barre", 25, 11]]],
  ["Jambes", [["squat-barre", 75, 8], ["developpe-militaire", 35, 9], ["tirage-vertical", 50, 11]]],
  ["Corps complet", [["developpe-incline-halteres", 22, 10], ["rowing-barre", 57.5, 8], ["squat-barre", 70, 10], ["curl-barre", 27.5, 9]]]];
let exemplePret = null;

const exempleActif = () => !exempleDonnees && !getHistory().length && loadJSON(EXEMPLE_CLE, "") !== "non" && !(typeof live !== "undefined" && live);
function exempleCree() {
  const goal = getWeeklyGoal(), jour = new Date().toDateString(), cle = jour + goal;
  if (exemplePret && exemplePret.cle === cle) return exemplePret.d;
  const jours = [0, 2, 4, 1, 5, 3, 6].slice(0, Math.min(7, Math.max(1, goal))).sort((a, b) => a - b), noms = new Map(EXERCISES.map(e => [e.id, e])), h = [], lundi = weekKey(Date.now());
  for (let s = 25, n = 0; s >= 0; s--) {
    if (s === 15) continue;                                                // une semaine manquée : une vraie série n'est jamais parfaite
    for (const j of jours) {
      const d = new Date(lundi); d.setDate(d.getDate() - s * 7 + j); d.setHours(18, 10, 0, 0);
      if (s === 0 && new Date(d).setHours(0, 0, 0, 0) > Date.now()) break;
      const [nom, l] = EXEMPLE_SEANCES[n++ % EXEMPLE_SEANCES.length], plus = Math.floor((25 - s) / 3) * 2.5;
      const exercises = l.map(([id, kg, reps]) => { const e = noms.get(id), poids = kg > 15 ? kg + plus : kg + Math.floor((25 - s) / 8); return { exId: id, nom: e.nom, groupe: e.groupe, sets: Array.from({ length: 4 }, (_, k) => ({ poids, reps: reps - (k > 2 ? 1 : 0), rir: 2 })) }; });
      const date = Math.min(d.getTime(), Date.now() - 6e4);
      h.push({ id: "exemple-" + n, nom, date, dureeMs: 3.3e6 + (n % 5) * 24e4, nbSeries: exercises.length * 4, volume: exercises.reduce((t, e) => t + e.sets.reduce((a, x) => a + x.poids * x.reps, 0), 0), exercises });
    }
  }
  const poids = [76.4, 76.9, 77.2, 77.8, 78.1, 78.6].map((kg, k) => ({ date: lundi - (5 - k) * 28 * 864e5, kg }));
  const d = { [STORAGE_KEYS.history]: JSON.stringify(h.reverse()) };       // la plus récente d'abord, comme le vrai historique
  if (!loadJSON(STORAGE_KEYS.weights, []).length) d[STORAGE_KEYS.weights] = JSON.stringify(poids);
  d[OBJECTIFS_CLE] = JSON.stringify([{ de: 0, goal }]);
  exemplePret = { cle, d };
  return d;
}
/* Exécute un dessin avec les données d'exemple. Uniquement du code synchrone. */
function dansExemple(dessin) {
  exempleDonnees = exempleCree();
  try { return dessin(); } finally { exempleDonnees = null; }
}
/* Pour l'accueil : avec l'exemple si besoin, sinon tel quel. */
function avecExemple(dessin) {
  if (!exempleActif()) return dessin();
  try { return dansExemple(dessin); } finally { fantomeAccueil(); }
}

/* ---------- Les cases éteintes ----------
   L'interface finale, à sa vraie place, mais grise : les textes deviennent des barres, comme pendant un chargement. Les noms
   restent lisibles, pour apprendre où est quoi. Toucher une case l'allume quelques secondes, en couleurs, avec un exemple.
   Pas d'ondulation sans fin : elle ferait croire que ça charge. Un seul passage de lumière, à l'arrivée. */
const FANT_NOMS = ".op-k, .op-d, .chrono-label, h2, .disc-title, .sv-per, .chip, .sv-onglets, .stat-i, .sv-lien, .cj text, .sv-col em, .sv-l-nom, .op-etoiles";
function fantomise(el, titre, texte, k = 0) {
  if (!el) return;
  if (!el.dataset.fant) { el.dataset.fant = titre; el.classList.add("fant"); el.style.setProperty("--k", k); el.tabIndex = 0; el.setAttribute("role", "button"); el.setAttribute("aria-label", `${titre}, encore vide. ${texte}`); el._texte = texte; }
  for (const c of el.children) if (!c.classList.contains("fant-mot")) c.inert = true;
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), l = []; while (w.nextNode()) l.push(w.currentNode);
  for (const t of l) {
    const p = t.parentElement;
    if (!t.data.trim() || p.closest(".fant-t, .fant-mot, svg") || p.closest(FANT_NOMS)) continue;
    if (p.childNodes.length === 1) p.classList.add("fant-t");                 // un chiffre animé réécrit son texte : la marque est sur l'élément
    else { const s = document.createElement("span"); s.className = "fant-t"; t.replaceWith(s); s.append(t); }
  }
}
function fantomeAccueil() {
  const z = document.getElementById("home-content"); if (!z) return;
  fantomise(z.querySelector(".op-stats"), "Tes trois chiffres", "Tes semaines d'affilée, tes séances et le poids soulevé ce mois-ci.", 0);
  fantomise(z.querySelector(".op-const"), "Ta semaine", "Chaque jour où tu t'entraînes allume une étoile.", 1);
  z.querySelectorAll(".ex-bloc > *").forEach((e, i) => fantomise(e, "Cette carte", "Elle se remplit toute seule avec tes séances.", 2 + i));
}
function fantomeSuivi(p) {
  const gs = goalStatus(), bas = svPierreHtml(gs) + svMesuresHtml();          // la pierre et les mesures : les vraies, déjà utilisables
  dansExemple(() => { p.innerHTML = svRythmeHtml(goalStatus()) + svCorpsHtml() + svForceHtml(); svDessineRythme(); svPeintCorps(); svPeintForce(); });
  p.insertAdjacentHTML("beforeend", bas);
  p.querySelector(".sv-obj").outerHTML = `<div class="sv-obj sv-allume"><p><strong>Ton suivi est encore éteint.</strong> Ta première séance l'allume.</p><button type="button" class="btn btn-primary btn-sm" data-ex="commencer">${icon("play")} Commencer</button></div>`;
  fantomise(p.querySelector(".sv-bloc"), "Ton rythme", "Séances, volume, temps : tout se lit sur ce graphique, en glissant le doigt.", 0);
  fantomise(p.querySelector(".sv-corps"), "Ton corps", "Chaque muscle se colore selon ton travail. Touche-le pour savoir s'il est prêt.", 1);
  fantomise(p.querySelector(".sv-force"), "Ta force", "Tes mouvements, tes records et leur courbe.", 2);
}
let fantFin = 0;
function fantomeAllume(el) {
  const deja = el && el.classList.contains("vu");
  clearTimeout(fantFin);
  document.querySelectorAll(".fant.vu").forEach(x => { x.classList.remove("vu"); x.querySelector(".fant-mot")?.remove(); });
  if (!el || deja) return;
  el.classList.add("vu"); haptique("leger");
  el.insertAdjacentHTML("beforeend", `<div class="fant-mot" role="status"><p><strong>${esc(el.dataset.fant)}</strong> <em>Exemple</em><span>${esc(el._texte)}</span></p><button type="button" class="btn btn-primary btn-sm" data-ex="commencer">Commencer</button></div>`);
  const r = el.querySelector(".fant-mot").getBoundingClientRect(), bas = innerHeight - 110; if (r.bottom > bas) scrollBy({ top: r.bottom - bas, behavior: "smooth" });
  fantFin = setTimeout(() => fantomeAllume(null), 9000);
}
function exempleCommencer() {
  const b = document.querySelector("#view-accueil.active #home-start"); if (b) return b.click();
  if (!loadJSON(STORAGE_KEYS.program, null)) return ouvrirParcours(PARCOURS_PREMIERE_QUESTION);
  activateView("seance");
}
const exempleTete = () => `<p class="ex-tete">Ton accueil est encore éteint. Touche une case grise pour voir ce qu'elle deviendra. <button type="button" class="sv-lien" data-ex="masquer">Masquer</button></p>`;
document.addEventListener("click", e => {
  const c = e.target.closest && e.target; if (!c) return;
  if (c.closest('[data-ex="commencer"]')) return exempleCommencer();
  if (c.closest('[data-ex="masquer"]')) { saveJSON(EXEMPLE_CLE, "non"); renderHome(); return; }
  if (c.closest(".fant-mot")) return;
  const f = c.closest(".fant"); if (f || document.querySelector(".fant.vu")) fantomeAllume(f);
});
document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.classList?.contains("fant")) { e.preventDefault(); fantomeAllume(e.target); } });
