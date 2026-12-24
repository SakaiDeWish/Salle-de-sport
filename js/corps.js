/* =========================================================
   Carat — Le corps : mensurations et récupération par muscle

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
let mensCourbe = "bras";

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

function mensurationsCarte() {
  /* Premium : sans lui, la carte montre l'option avec un exemple (les relevés déjà faits sont gardés). */
  if (typeof estPremium === "function" && !estPremium()) {
    const ligne = (nom, v, d) => `<div class="mens-row"><span class="mens-nom">${nom}</span><span class="mens-val">${v} cm</span><span class="mens-delta">${d}</span></div>`;
    const pts = [37, 37.4, 37.8, 38, 38.5].map((poids, i, a) => ({ date: Date.now() - (a.length - i) * 12096e5, poids }));
    return `<div class="card">
      <p class="chrono-label">Mensurations <span class="prem-pastille">${icon("gem")} Premium</span></p>
      ${premiumApercu("mensurations", {
        vu: `<div class="mens-liste">${ligne("Bras", "38,5", "+0,5 cm")}${ligne("Taille", "82", "−1 cm")}</div>`,
        cache: `<div class="mens-liste">${ligne("Cuisse", "58", "+1 cm")}${ligne("Poitrine", "101", "stable")}</div>${evolutionChart(pts, { w: 340, unit: "cm" })}`,
        texte: "Tour de bras, de taille, de cuisses… avec la courbe de chaque zone."
      })}
    </div>`;
  }
  const liste = getMensurations(), res = mensurationsResume(liste);
  const n = Object.keys(res).length;
  const fr = v => String(v).replace(".", ",");
  const signe = d => (d > 0 ? "+" : d < 0 ? "−" : "") + fr(Math.abs(d));
  return `<div class="card" id="mens-carte">
    ${disclosure("dash.mens", {
      summary: `<span class="disc-title">Mensurations</span>
        <span class="disc-meta">${liste.length ? `${n} mesure${n > 1 ? "s" : ""}, dernier relevé le ${new Date(liste[liste.length - 1].date).toLocaleDateString("fr-FR")}` : "aucun relevé"}</span>`,
      what: "Tour de chaque zone en centimètres, à mesurer au même endroit, le matin à jeun. Laisse vide ce que tu ne mesures pas.",
      label: "Relever",
      detail: `<form id="mens-form" class="mens-form" autocomplete="off">
          ${MENSURATIONS.map(([k, nom]) => `<label class="mens-champ">${nom}
            <input type="number" inputmode="decimal" min="5" max="250" step="0.1" name="${k}" placeholder="cm"></label>`).join("")}
          <button class="btn btn-ghost mens-ok" type="submit">Enregistrer</button>
        </form>
        ${n ? `<div class="mens-liste">${MENSURATIONS.filter(([k]) => res[k]).map(([k, nom]) => `
          <div class="mens-row"><span class="mens-nom">${nom}</span>
            <span class="mens-val">${fr(res[k].dernier.poids)} cm</span>
            <span class="mens-delta">${res[k].delta == null ? "" : res[k].delta === 0 ? "stable" : signe(res[k].delta) + " cm"}</span></div>`).join("")}</div>
          <label class="mens-courbe">Courbe
            <select id="mens-courbe">${MENSURATIONS.filter(([k]) => res[k] && res[k].pts.length > 1).map(([k, nom]) =>
              `<option value="${k}" ${k === mensCourbe ? "selected" : ""}>${nom}</option>`).join("")}</select></label>
          ${res[mensCourbe] && res[mensCourbe].pts.length > 1 ? evolutionChart(res[mensCourbe].pts, { w: 340, unit: "cm" }) : ""}` : ""}`
    })}
  </div>`;
}

document.addEventListener("submit", e => {
  if (e.target.id !== "mens-form") return;
  e.preventDefault();
  if (typeof premiumPour === "function" && !premiumPour("mensurations")) return;
  const v = {};
  for (const [k] of MENSURATIONS) {
    const x = parseFloat(String(e.target.elements[k].value).replace(",", "."));
    if (x >= 5 && x <= 250) v[k] = Math.round(x * 10) / 10;
  }
  if (!Object.keys(v).length) { toast("Entre au moins une mesure en centimètres (5 à 250).", 3500); return; }
  const liste = getMensurations(), jour = new Date().toDateString();
  const meme = liste.find(x => new Date(x.date).toDateString() === jour);            // un relevé par jour : on complète
  if (meme) Object.assign(meme.v, v); else liste.push({ date: Date.now(), v });
  saveJSON(STORAGE_KEYS.mensurations, liste);
  renderDashboard();
});
document.addEventListener("change", e => {
  if (e.target.id !== "mens-courbe") return;
  mensCourbe = e.target.value;
  renderDashboard();
});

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

function recuperationBloc() {
  if (!getHistory().length || typeof VOLUME_REPERES === "undefined") return "";
  const r = recuperationMuscles();
  const frais = Object.keys(r).filter(g => !r[g] || r[g].pc >= 1).length;
  const duree = ms => ms >= 36 * 3600000 ? Math.round(ms / 86400000) + " j" : Math.max(1, Math.round(ms / 3600000)) + " h";
  const ordre = Object.keys(r).sort((a, b) => (r[a] ? r[a].pc : 2) - (r[b] ? r[b].pc : 2));
  return `<div class="card">
    ${disclosure("dash.recup", {
      summary: `<span class="disc-title">Récupération</span>
        <span class="disc-meta">${frais} muscle${frais > 1 ? "s" : ""} sur ${ordre.length} prêt${frais > 1 ? "s" : ""}</span>`,
      what: "Estimation : 36 h + 6 h par série de la dernière séance sur ce muscle, entre 48 h et 96 h. Ton ressenti prime.",
      detail: `<div class="vc-liste">${ordre.map(g => {
        const x = r[g], pret = !x || x.pc >= 1;
        return `<div class="rec-row" role="img" aria-label="${esc(LABELS.groupes[g])} : ${!x ? "pas encore travaillé" : pret ? "prêt" : "prêt dans " + duree(x.reste)}">
          <span class="vc-nom">${esc(LABELS.groupes[g])}</span>
          <div class="vc-jauge rec-jauge"><i class="vc-fill" data-z="${pret ? 1 : 3}" style="width:${x ? Math.round(x.pc * 100) : 100}%"></i></div>
          <span class="rec-etat">${!x ? "jamais" : pret ? "prêt" : "dans " + duree(x.reste)}</span></div>`;
      }).join("")}</div>`
    })}
  </div>`;
}
