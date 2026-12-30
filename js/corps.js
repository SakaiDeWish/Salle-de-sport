/* =========================================================
   Ciselé — Le corps : mensurations et récupération par muscle

   Deux manques relevés chez la concurrence (docs/CONCURRENCE.md) :
   - Hevy et Fitbod suivent les mensurations (tour de bras, de taille…),
     souvent en option payante ; ici c'est gratuit et local.
   - Fitbod est seule à dire quels muscles sont reposés. Ici une
     estimation simple, lisible, calculée depuis l'historique : rien
     de plus à saisir.
   ========================================================= */

STORAGE_KEYS.mensurations = "gymcoach.mensurations";

const MENSURATIONS = [
  ["poitrine", "Poitrine"], ["epaules", "Épaules"], ["taille", "Taille"], ["hanches", "Hanches"],
  ["bras", "Bras"], ["cuisse", "Cuisse"], ["mollet", "Mollet"]
];

function getMensurations() {
  const l = loadJSON(STORAGE_KEYS.mensurations, []);
  return Array.isArray(l) ? l.filter(x => x && typeof x === "object" && x.v).sort((a, b) => a.date - b.date) : [];
}

/* Dernière valeur de chaque mesure, et l'écart avec la précédente. */
function mensurationsResume(liste = getMensurations()) {
  const out = {};
  for (const [k] of MENSURATIONS) {
    const pts = liste.filter(x => x.v[k] > 0).map(x => ({ date: x.date, poids: x.v[k] }));
    if (pts.length) out[k] = { dernier: pts[pts.length - 1], delta: pts.length > 1 ? Math.round((pts[pts.length - 1].poids - pts[pts.length - 2].poids) * 10) / 10 : null, pts };
  }
  return out;
}

/* ==================== RÉCUPÉRATION PAR MUSCLE ====================

   Pour chaque muscle : combien de temps depuis la dernière séance qui l'a
   travaillé, et combien il lui faut. La règle tient en une phrase, pour
   qu'on puisse la contester : 36 h + 6 h par série de cette séance-là,
   bornées entre 48 h et 96 h. Une estimation, pas une mesure : le sommeil,
   l'âge et la proximité de l'échec changent tout, et ton ressenti prime. */
function recuperationMuscles(maintenant = Date.now()) {
  const out = {};
  for (const g of Object.keys(VOLUME_REPERES)) {
    const seance = getHistory().filter(r => (r.groupes || []).includes(g) || (r.exercises || []).some(e => e.groupe === g))   // groupes : un autre sport, compté au minimum (48 h)
      .sort((a, b) => b.date - a.date)[0];
    if (!seance) { out[g] = null; continue; }
    const series = seance.exercises.filter(e => e.groupe === g).reduce((n, e) => n + (e.sets || []).length, 0);
    const besoin = Math.min(96, Math.max(48, 36 + 6 * series)) * 3600000;
    const ecoule = Math.max(0, maintenant - seance.date);
    out[g] = { series, besoin, ecoule, pc: Math.min(1, ecoule / besoin), reste: Math.max(0, besoin - ecoule) };
  }
  return out;
}
