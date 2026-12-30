/* =========================================================
   Cisele — les conseils de la page Programme
   Calculés à partir du programme affiché, qu'il soit généré, importé ou
   construit à la main : ce qui manque, ce qui déborde, comment progresser
   avec ses propres exercices, puis l'objectif et la récupération.
   Des repères, pas des normes : chaque phrase dit quoi faire.
   ========================================================= */
function conseilsProgramme(pr) {
  const jours = (pr && pr.days || []).filter(d => (d.exercices || []).some(l => l.exercice));
  const lignes = jours.flatMap(d => d.exercices.filter(l => l.exercice).map(l => ({ ...l, jour: d })));
  const nom = g => LABELS.groupes[g], s = n => `${String(n).replace(".", ",")} série${n >= 2 ? "s" : ""}`, voir = [], bien = [];
  const profil = loadJSON(STORAGE_KEYS.profil, null) || {};

  /* ---------- Ton programme : ce qu'on peut améliorer ---------- */
  if (lignes.length) {
    const vol = weeklyVolumeByMuscle(pr), materiels = new Set([...lignes.map(l => l.exercice.materiel), "corps"]), pris = new Set(lignes.map(l => l.exercice.id));
    const sous = vol.filter(v => v.statut === "sous").sort((a, b) => a.fractionnel / a.cible - b.fractionnel / b.cible);
    for (const v of sous.slice(0, 3)) {
      const ex = getAllExercises().find(e => e.groupe === v.groupe && !e.custom && e.niveau !== "avance" && materiels.has(e.materiel) && !pris.has(e.id));
      const n = Math.min(4, Math.max(2, Math.round(v.cible - v.fractionnel)));
      voir.push(["plus", `<strong>${nom(v.groupe)}</strong> : ${v.fractionnel ? s(v.fractionnel) : "aucune série"} par semaine, pour un repère de ${v.cible}. ${ex ? `Ajoute par exemple ${n} séries de <button class="linklike ex-link" data-id="${esc(ex.id)}">${esc(ex.nom)}</button>.` : "Ajoute-lui un exercice."}`]);
    }
    if (sous.length > 3) voir.push(["plus", `Aussi un peu justes : ${sous.slice(3).map(v => nom(v.groupe).toLowerCase()).join(", ")}. Occupe-toi d'abord des premiers.`]);
    for (const v of vol.filter(v => v.statut === "haut").slice(0, 2))
      voir.push(["trend", `<strong>${nom(v.groupe)}</strong> : ${s(v.fractionnel)} par semaine, bien au-dessus du repère de ${v.cible}. Si tu récupères mal, retire 2 ou 3 séries.`]);

    if (jours.length >= 2) for (const g of MUSCLE_ORDRE) {                                    // tout le travail d'un muscle le même jour
      const l = lignes.filter(x => x.exercice.groupe === g), n = l.reduce((t, x) => t + (Number(x.series) || 0), 0);
      if (n >= 12 && new Set(l.map(x => x.jour)).size === 1) { voir.push(["calendar", `<strong>${nom(g)}</strong> : tes ${n} séries tombent le même jour. Les répartir sur deux séances garde de meilleures charges.`]); break; }
    }
    const directes = Object.fromEntries(vol.map(v => [v.groupe, v.direct]));
    if (directes.pectoraux >= 6 && directes.dos < directes.pectoraux * .8) voir.push(["scale", `Tu pousses plus que tu ne tires : ${s(directes.pectoraux)} de pectoraux, ${s(directes.dos)} de dos. Vise au moins autant de dos, tes épaules te diront merci.`]);
    for (const d of jours) {                                                                    // une isolation qui fatigue le muscle avant son gros mouvement
      const L = d.exercices.filter(l => l.exercice), i = L.findIndex((l, k) => l.exercice.type === "iso" && L.slice(k + 1).some(x => x.exercice.type === "poly" && x.exercice.groupe === l.exercice.groupe));
      if (i > -1) { const gros = L.slice(i + 1).find(x => x.exercice.type === "poly" && x.exercice.groupe === L[i].exercice.groupe); voir.push(["arrows-v", `Dans « ${esc(d.titre)} », passe <strong>${esc(gros.exercice.nom)}</strong> avant ${esc(L[i].exercice.nom)} : les gros mouvements d'abord, tant que tu as de l'énergie.`]); break; }
    }
    const longue = jours.map(d => [d, estimateDayMinutes(d)]).sort((a, b) => b[1] - a[1])[0];
    if (longue[1] > 90) voir.push(["clock", `« ${esc(longue[0].titre)} » dure environ ${longue[1]} min. Un superset, ou un exercice déplacé, la rendrait plus facile à tenir.`]);

    if (!sous.length) bien.push("Tous tes muscles atteignent leur repère de la semaine.");
    if (jours.length >= 2 && MUSCLE_ORDRE.slice(0, 7).every(g => new Set(lignes.filter(x => x.exercice.groupe === g).map(x => x.jour)).size !== 1)) bien.push("Chaque grand muscle revient plusieurs fois dans la semaine.");
    if (longue[1] <= 75) bien.push(`Tes séances tiennent en ${longue[1]} min au plus : c'est facile à garder dans la durée.`);
  }

  /* ---------- Progresser, avec un exercice du programme ---------- */
  const progres = [], fourchette = l => /^\s*(\d+)\s*(?:-|–|à)\s*(\d+)\s*$/.exec(String(l.reps || ""));
  const phare = lignes.find(l => l.exercice.type === "poly" && l.exercice.materiel !== "poids-du-corps" && fourchette(l)) || lignes.find(fourchette);
  if (phare) {
    const [, bas, haut] = fourchette(phare), n = esc(phare.exercice.nom);
    progres.push(phare.exercice.materiel === "poids-du-corps"
      ? `<strong>${n}</strong> : quand tu fais ${haut} répétitions sur tes ${phare.series} séries, passe à une variante plus dure ou ajoute du lest.`
      : `<strong>${n}</strong> : quand tu fais ${haut} répétitions sur tes ${phare.series} séries, ajoute ${enLb() ? "5 lb" : "2,5 kg"} et repars autour de ${bas}.`);
  }
  progres.push("Avant le premier gros exercice, fais 2 ou 3 séries légères en montant la charge.",
    "Garde les mêmes exercices au moins 6 à 8 semaines : c'est ce qui rend tes progrès visibles.",
    "Machine prise ? Remplace l'exercice pendant la séance, puis garde-le ou non dans ton programme à la fin.");

  /* ---------- Objectif : celui du programme généré, sinon celui du profil. Inconnu, on ne parle pas de calories. ---------- */
  const aMoi = pr.importe || pr.source === "perso", objectif = GOAL_SCHEMES[aMoi ? profil.objectif : pr.objectif];

  /* ---------- Récupération, selon le nombre de séances ---------- */
  const N = jours.length, recup = [
    N <= 1 ? "Une séance par semaine entretient. En ajouter une deuxième change vraiment la donne."
      : N <= 3 ? `Avec ${N} séances, laisse au moins un jour de repos entre deux.`
      : N <= 5 ? `Avec ${N} séances, évite de travailler le même muscle deux jours de suite.`
      : `${N} séances par semaine, c'est beaucoup : garde un vrai jour de repos et surveille ton sommeil.`,
    "Fatigue qui s'installe ou charges qui baissent ? Fais une semaine plus légère, avec moitié moins de séries.",
    "Une séance manquée ne se rattrape pas en double : reprends simplement à la suivante."];

  return { voir, bien, vide: !lignes.length, sections: [
    ["Progresser", progres], ...(objectif ? [[objectif.label, objectif.conseils]] : []), ["Récupérer", recup]] };
}

const csLier = h => h.replace(/ ([:;?!»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");                    // la ponctuation ne part jamais seule à la ligne
function conseilsHtml(pr) {
  const c = conseilsProgramme(pr), n = c.voir.length;
  const detail = `
    ${c.vide ? `<p class="cs-vide">Ajoute des exercices à ton programme : les conseils s'adapteront à ce que tu fais.</p>` : `
    <h4 class="cs-titre">Ton programme</h4>
    <ul class="cs-liste">${c.voir.map(([ic, t]) => `<li>${icon(ic)}<span>${csLier(t)}</span></li>`).join("")}${c.bien.map(t => `<li class="cs-bien">${icon("tick")}<span>${csLier(t)}</span></li>`).join("")}</ul>
    ${n ? `<button type="button" class="btn btn-ghost btn-sm prog-edit" data-prog="${esc(pr.id || "")}">${icon("pencil")} Modifier le programme</button>` : ""}`}
    ${c.sections.map(([t, l]) => `<h4 class="cs-titre">${esc(t)}</h4><ul class="conseils">${l.map(x => `<li>${csLier(x)}</li>`).join("")}</ul>`).join("")}`;
  return `<div class="card conseils-card">${disclosure("prog.conseils", {
    summary: `<span class="disc-title">Conseils</span><span class="disc-meta">${c.vide ? "" : n ? `${n} point${n > 1 ? "s" : ""} à améliorer` : "Programme équilibré"}</span>`, detail })}</div>`;
}
