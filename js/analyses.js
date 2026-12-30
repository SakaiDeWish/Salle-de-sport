/* Ciselé — analyses avancées (premium).
   Calculées sur l'historique local : courbe du 1RM estimé par exercice, plateaux détectés. Affichées par js/suivi.js. */

const e1rmDe = s => (s && s.poids > 0 && s.reps > 0) ? s.poids * (1 + s.reps / 30) : null;      // formule d'Epley

function analysesDonnees() {
  const h = getHistory().slice().sort((a, b) => a.date - b.date);
  const parEx = new Map();
  for (const r of h) for (const ex of (r.exercises || [])) {
    const meilleur = Math.max(0, ...(ex.sets || []).map(e1rmDe).filter(v => v));
    if (!meilleur) continue;
    if (!parEx.has(exoCle(ex))) parEx.set(exoCle(ex), { nom: ex.nom, pts: [] });
    parEx.get(exoCle(ex)).pts.push({ date: r.date, poids: Math.round(meilleur * 10) / 10, deload: !!r.deload });
  }
  return { h, parEx };
}

/* Un exercice stagne si, sur ses 3 dernières séances, il n'a pas dépassé le meilleur d'avant (à 0,5 % près). */
function analysesPlateaux(parEx) {
  const out = [];
  for (const [id, ex] of parEx) {
    const pts = ex.pts.filter(p => !p.deload);              // une semaine de deload n'est pas une stagnation
    if (pts.length < 4) continue;
    const derniers = pts.slice(-3), avant = pts.slice(0, -3);
    const mAvant = Math.max(...avant.map(p => p.poids)), mDerniers = Math.max(...derniers.map(p => p.poids));
    if (mDerniers <= mAvant * 1.005) out.push({ id, nom: ex.nom, best: mAvant });
  }
  return out.slice(0, 5);
}
