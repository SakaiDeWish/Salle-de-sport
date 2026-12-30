/* Cisele : retrouver un programme perdu.
   Trois sources, de la plus sûre à la plus approchée : les versions que l'app garde toute seule (programme supprimé ou
   modifié), un fichier de sauvegarde (seuls ses programmes sont lus), et les séances déjà faites, qui gardent leurs
   exercices. Le programme retrouvé s'AJOUTE : rien n'est jamais écrit à la place d'un autre. */
let retrouves = [], retrouveVu = null;
const retrouveCopie = p => ({ ...JSON.parse(JSON.stringify(p)), id: "prog-" + Date.now() });
const retrouveJour = t => new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });

/* Les séances numérotées d'un même programme : la plus récente de chaque numéro redonne sa séance. */
function retrouveSeances() {
  const parProg = new Map();
  for (const r of getHistory().filter(r => !r.sport && (r.exercises || []).length).sort((a, b) => b.date - a.date)) {
    const m = /^Séance (\d+)/.exec(r.nom || ""); if (!m) continue;
    const g = parProg.get(r.programId || "") || { nom: r.programNom, date: r.date, jours: new Map() }, n = +m[1], vu = g.jours.get(n);
    if (!vu || vu.deload && !r.deload) g.jours.set(n, r);                     // une semaine allégée a moins de séries : on préfère une vraie
    parProg.set(r.programId || "", g);
  }
  const tous = new Map(allExercisesForUI().map(e => [e.id, e]));
  return [...parProg.values()].map(g => {
    const p = { ...newEmptyProgram(), nom: g.nom || "Programme", source: "seance", days: [] };
    [...g.jours].sort((a, b) => a[0] - b[0]).forEach(([, r], i) => {
      const jour = seanceDeProgrammeDepuis(r, i + 1), remp = new Map((r.remplacements || []).map(([de, a]) => [a, de]));
      const lignes = new Map(jour.exercices.map(l => [l.exercice.id, l]));
      /* Un exercice pris à la place d'un autre redevient l'alternative de celui du programme. */
      for (const [a, de] of remp) { const l = lignes.get(a), ref = tous.get(de); if (l && ref && !lignes.has(de)) { l.alternatives = [l.exercice]; l.exercice = builderLine(ref).exercice; l.note = ""; } }
      /* Ceux qui étaient prévus mais pas faits ce jour-là gardent leur place. */
      if (Array.isArray(r.structure) && new Set(r.structure).size === r.structure.length) jour.exercices = [...r.structure.map(id => lignes.get(id) || tous.get(id) && builderLine(tous.get(id))).filter(Boolean), ...jour.exercices.filter(l => ![...lignes].some(([id, x]) => x === l && r.structure.includes(id)))];
      p.days.push(jour);
    });
    p.jours = p.days.length;
    return { p, ic: "clock", dit: `D'après tes séances, la dernière le ${retrouveJour(g.date)}`, sur: "Refait d'après tes séances", note: "Les séries et les répétitions sont celles de ta dernière fois. Tu pourras tout corriger." };
  });
}
const retrouveGardees = () => loadJSON(PROGRAMMES_AVANT, []).filter(x => x && x.p && Array.isArray(x.p.days)).map(x => ({ p: x.p, ic: "stack", dit: `${x.supprime ? "Supprimé" : "Avant tes changements"}, le ${retrouveJour(x.date)}`, sur: "Gardé par l'app", note: "" }));

function retrouveListe() {
  retrouves = [...retrouveGardees(), ...retrouveSeances()];
  document.getElementById("modal-content").innerHTML = `<div class="modal-header"><div><h2>Retrouver un programme</h2>
      <p class="day-focus">Il s'ajoute à tes programmes, sans en remplacer un.</p></div></div>
    <ul class="cp-liste">${retrouves.map((x, i) => `<li><button type="button" class="cp-ligne" data-rt="${i}"><span class="pg-ic">${icon(x.ic)}</span><span class="cp-txt"><strong>${esc(x.p.nom)}, ${x.p.days.length} séance${x.p.days.length > 1 ? "s" : ""}</strong><span>${esc(x.dit)}</span></span>${icon("chevron-right")}</button></li>`).join("")}
      <li><button type="button" class="cp-ligne" data-rt="fichier"><span class="pg-ic">${icon("download")}</span><span class="cp-txt"><strong>Un fichier de sauvegarde</strong><span>Seuls ses programmes sont lus</span></span>${icon("chevron-right")}</button></li></ul>`;
}
function ouvrirRetrouver() { retrouveListe(); openSheet(); applySheetSnap("full"); }
function retrouveMontrer(x) {
  retrouveVu = x; const p = x.p;
  document.getElementById("modal-content").innerHTML = `<div class="modal-header"><div><p class="part-sur">${esc(x.sur)}</p><h2>${esc(p.nom)}</h2><p class="day-focus">${partageResume(p)}</p></div></div>
    <div class="part-jours">${p.days.map(d => `<details class="part-jour"><summary><strong>${esc(titreSeul(d.titre))}</strong><span>${d.exercices.length} ex.</span>${icon("chevron-down")}</summary>
      <ul>${d.exercices.map(l => `<li><span>${esc(l.exercice.nom)}</span><span>${+l.series || 0} × ${esc(String(l.reps))}</span></li>`).join("")}</ul></details>`).join("")}</div>
    ${x.note ? `<p class="cy-note">${x.note}</p>` : ""}
    <div class="cy-fin"><button type="button" class="btn btn-primary part-large" data-rt="prendre">Reprendre ce programme</button>
      <button type="button" class="btn btn-ghost" data-rt="retour">Voir les autres</button></div>`;
}
function retrouvePrendre() {
  if (!retrouveVu) return;
  const p = retrouveCopie(retrouveVu.p); retrouveVu = null;
  if (getPrograms().some(x => x.nom === p.nom)) p.nom = p.nom.slice(0, 48) + " (retrouvé)";
  setActiveProgram(p); renderProgram(p); renderProgramsPanel(); renderHome();
  closeSheet(); activateView("programme"); document.querySelector('.pp-bar [data-ppanel="actuel"]')?.click();
  toast(`« ${p.nom} » est de nouveau ton programme.`, 4000);
}

/* Une sauvegarde : le programme actif et la liste, sans toucher au reste. Rien du fichier n'est écrit avant l'accord. */
const retrouveFichier = Object.assign(document.createElement("input"), { type: "file", accept: "application/json,.json", id: "retrouver-fichier", className: "visually-hidden", tabIndex: -1 });
retrouveFichier.setAttribute("aria-hidden", "true"); document.body.append(retrouveFichier);
retrouveFichier.addEventListener("change", async () => {
  const f = retrouveFichier.files[0]; if (!f) return;
  let d = null; try { d = JSON.parse(await f.text()); } catch { /* dit plus bas */ } retrouveFichier.value = "";
  const lit = k => { try { return JSON.parse(d[k]); } catch { return null; } }, vus = new Set();
  const l = d && typeof d === "object" ? [lit("gymcoach.program"), ...[lit("gymcoach.programs")].flat()] : [];
  const bons = l.filter(p => p && typeof p.nom === "string" && Array.isArray(p.days) && p.days.length && p.days.every(j => j && Array.isArray(j.exercices) && j.exercices.every(x => x && x.exercice && typeof x.exercice.nom === "string")) && !vus.has(p.id) && vus.add(p.id));
  if (!bons.length) { toast("Aucun programme dans ce fichier.", 3500); return; }
  if (bons.length === 1) { retrouveMontrer({ p: bons[0], sur: "Dans ta sauvegarde", note: "" }); return; }
  retrouveListe(); const n = retrouves.length; retrouves.push(...bons.map(p => ({ p, ic: "download", dit: "Dans ta sauvegarde", sur: "Dans ta sauvegarde", note: "" })));
  document.querySelector("#modal-content .cp-liste").innerHTML = bons.map((p, i) => `<li><button type="button" class="cp-ligne" data-rt="${n + i}"><span class="pg-ic">${icon("download")}</span><span class="cp-txt"><strong>${esc(p.nom)}, ${p.days.length} séance${p.days.length > 1 ? "s" : ""}</strong><span>Dans ta sauvegarde</span></span>${icon("chevron-right")}</button></li>`).join("");
});
document.addEventListener("click", e => { if (e.target.closest?.("[data-retrouver]")) { ppMenu(false); ouvrirRetrouver(); } });
document.getElementById("modal-content").addEventListener("click", e => {
  const b = e.target.closest("[data-rt]"); if (!b) return; const a = b.dataset.rt;
  if (a === "fichier") retrouveFichier.click(); else if (a === "retour") retrouveListe(); else if (a === "prendre") retrouvePrendre(); else if (retrouves[+a]) retrouveMontrer(retrouves[+a]);
});
