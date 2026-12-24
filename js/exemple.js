/* =========================================================
   Carat — l'accueil d'exemple
   Tant qu'aucune séance n'est faite, l'accueil se montre rempli comme après six mois, clairement marqué « Exemple ».
   Rien n'est enregistré : pendant le dessin, loadJSON() (js/app.js) répond avec ces données et saveJSON() se tait.
   La séance à lancer, elle, reste toujours la vraie. L'exemple disparaît à la première séance, ou d'un toucher sur « Masquer ».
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
/* Exécute un dessin de l'accueil : avec les données d'exemple si besoin, sinon tel quel. Uniquement du code synchrone. */
function avecExemple(dessin) {
  if (!exempleActif()) return dessin();
  const d = exempleCree();
  exempleDonnees = d;
  try { return dessin(); } finally { exempleDonnees = null; exempleFige(); }
}
/* Ce qui est montré en exemple ne se manipule pas : un toucher ouvre la liste de ce qu'il reste à remplir. */
function exempleFige() { document.querySelectorAll("#home-content .op-hero[data-exemple] > :not(.op-gem), #home-content .ex-bloc > *").forEach(e => { e.inert = true; }); }
const exempleTete = () => `<div class="ex-tete"><p><strong>Ton accueil dans 6 mois</strong><span>Un exemple. Le tien commence à ta première séance.</span></p>
  <button type="button" class="btn btn-ghost btn-sm" data-ex="masquer">Masquer</button></div>`;
document.addEventListener("click", e => {
  const c = e.target.closest && e.target; if (!c) return;
  if (c.closest('[data-ex="masquer"]')) { saveJSON(EXEMPLE_CLE, "non"); renderHome(); return; }
  if (c.closest("#home-content .ex-bloc, #home-content .op-hero[data-exemple]") && !c.closest(".op-gem")) ouvrirCompleter();
});
