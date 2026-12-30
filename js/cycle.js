/* =========================================================
   Ciselé — la progression, semaine par semaine
   Un cycle de semaines (repère, +charge, +1 série, deload, reprise…) calé sur le calendrier. Pendant la
   séance, l'app dit où tu en es et propose d'agir d'un bouton : alléger en semaine de deload, monter un poids
   quand la dernière séance le permet, ou le garder et pourquoi.
   Rien n'est imposé : le cycle se propose une fois, se modifie, et s'arrête dans les réglages. Arrêté, plus
   aucun message de charge pendant les séances. Les semaines de vacances ne comptent pas.
   `gymcoach.cycle` : { suivi: "oui" | "non" | null (pas encore répondu), debut (lundi de la semaine 1), semaines, moins, series, vu, cale }
   ========================================================= */
const CYCLE_CLE = "gymcoach.cycle", CYCLE_SEM = 7 * 864e5;
const CYCLE_TYPES = {
  repere: ["Charges de repère", "Trouve des poids qui te laissent 1 à 3 répétitions en réserve."],
  charge: ["Monter la charge", "Un peu plus lourd, ou une répétition de plus."],
  volume: ["Une série de plus", "Sur les gros muscles : dos et jambes."],
  deload: ["Deload", "Semaine allégée : tu récupères avant de repartir."],
  reprise: ["Reprise", "Tu reprends tes charges d'avant le deload."]
};
const CYCLE_DEFAUT = ["repere", "charge", "volume", "charge", "volume", "deload", "reprise", "charge"];
const CYCLE_GROS = ["dos", "quadriceps", "ischios-fessiers"];

function cycleEtat() {
  const o = loadJSON(CYCLE_CLE, null) || {}, l = Array.isArray(o.semaines) ? o.semaines.filter(t => CYCLE_TYPES[t]).slice(0, 16) : [];
  return { suivi: o.suivi === "oui" || o.suivi === "non" ? o.suivi : null, debut: Number.isFinite(o.debut) ? o.debut : cycleLundi(Date.now()),
    semaines: l.length >= 2 ? l : CYCLE_DEFAUT.slice(), moins: [10, 20, 30].includes(o.moins) ? o.moins : 20, series: o.series !== false, vu: !!o.vu, cale: o.cale || 0 };
}
const cycleEcrire = o => saveJSON(CYCLE_CLE, { ...cycleEtat(), ...o });
const cycleMuet = () => cycleEtat().suivi === "non";                   // progression refusée : aucun message de charge en séance
function cycleLundi(t, plus = 0) { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7 + plus * 7); return d.getTime(); }

/* Semaine du cycle à cette date : { i, n, sur, type }, ou null si le cycle n'est pas suivi. Il recommence une fois fini. */
function cycleSemaine(t = Date.now(), e = cycleEtat(), force = false) {
  if (e.suivi !== "oui" && !force) return null;
  const debut = cycleLundi(e.debut), ici = cycleLundi(t);
  const brut = Math.max(0, Math.round((ici - debut) / CYCLE_SEM));         // arrondi : les changements d'heure
  let n = brut;
  const vac = typeof vacancesPeriodes === "function" ? vacancesPeriodes() : [];
  if (vac.length) for (let k = Math.max(0, brut - 260); k < brut; k++) if (semaineEnPause(cycleLundi(debut, k), vac)) n--;
  const i = n % e.semaines.length;
  return { i, n: i + 1, sur: e.semaines.length, type: e.semaines[i] };
}
/* « Cette semaine, j'en suis à la semaine i » : on recule le départ, vacances comprises. */
function cyclePlacer(i, e = cycleEtat()) {
  e.debut = cycleLundi(Date.now(), -i);
  for (let k = 0; k < 60 && cycleSemaine(Date.now(), e, true).i !== i; k++) e.debut = cycleLundi(e.debut, -1);
  cycleEcrire({ debut: e.debut, cale: cycleLundi(Date.now()) });
}

/* ---------- Charges du deload ---------- */
function cycleAllege(kg, moins) {
  if (!(kg > 0)) return kg;
  const v = versAff(kg), pas = v >= (enLb() ? 45 : 20) ? (enLb() ? 5 : 2.5) : 1, r = Math.round(v * (1 - moins / 100) / pas) * pas;
  return r > 0 && r < v ? versKg(r) : kg;
}
const cycleSeriesDeload = n => n <= 1 ? n : Math.max(n >= 3 ? 2 : 1, Math.round(n * .6));
const cycleRef = ex => { const l = (ex.memoDepart || []).filter(Boolean).map(s => s.poids).filter(p => p > 0); return l.length ? Math.max(...l) : null; };
function cycleAppliqueSeries(ex) {
  const n = targetSetsOf(ex); if (!n || ex.paliers) return;
  ex.targetAvant = ex.target; fixeNbSeries(ex, Math.max(ex.sets.length, cycleSeriesDeload(n)));
}
function cycleDeloadOui() {
  const e = cycleEtat(); live.deload = { moins: e.moins, series: e.series }; delete live.deloadNon;
  if (e.series) live.exercises.forEach(cycleAppliqueSeries);
  cycleFait(`Charges allégées de ${e.moins}\u00a0%${e.series ? ", séries réduites" : ""}.`);
}
function cycleDeloadNon() {
  if (live.deload) live.exercises.forEach(ex => { const n = targetSetsOf({ target: ex.targetAvant }); if (ex.targetAvant) { ex.target = ex.targetAvant; if (n < ex.sets.length) fixeNbSeries(ex, ex.sets.length); delete ex.targetAvant; } });
  delete live.deload; live.deloadNon = true;
  cycleFait("Tu gardes tes charges habituelles.");
}
function cycleSerieEnPlus() {
  const noms = [];
  for (const g of CYCLE_GROS) { const ex = live.exercises.find(x => x.groupe === g && targetSetsOf(x)); if (ex) { fixeNbSeries(ex, targetSetsOf(ex) + 1); noms.push(ex.nom); } }
  live.seriePlus = true;
  cycleFait(noms.length ? `Une série de plus : ${noms.join(", ")}.` : "Pas d'exercice de dos ou de jambes dans cette séance.");
}
function cycleFait(msg) {
  /* Les valeurs tapées pour la série à venir laissent la place à celles qu'on vient de choisir. */
  for (const e of live.exercises) { const s = saisieDe(e); for (const k in s) if (/:(poids|reps)$/.test(k)) delete s[k]; }
  saveLive(); renderLiveExercises(); toast(msg, 3000);
}

/* ---------- Pendant la séance : la ligne du haut ---------- */
function cycleBandeauHtml() {
  const s = live && cycleSemaine(); if (!s || live.exercises.some(x => x.paliers)) return "";      // le programme a déjà ses propres semaines
  const e = cycleEtat(), [nom, aide] = CYCLE_TYPES[s.type], ou = `Semaine ${s.n} sur ${s.sur}`;
  const regler = `<button type="button" class="btn-ic cy-regler" data-cy="ouvrir" aria-label="Modifier mes semaines">${icon("pencil")}</button>`;
  const quoi = `Charges −${e.moins}\u00a0%${e.series ? ", moins de séries" : ""}`;
  if (s.type === "deload" && !live.deload && !live.deloadNon && live.exercises.length) return `
    <div class="card cy-bandeau cy-deload" role="region" aria-label="Semaine de deload">
      <div class="cy-tete"><p class="cy-titre">Semaine de deload</p>${regler}</div>
      <p class="cy-sous">${ou}. ${quoi} : tu récupères avant de repartir.</p>
      <div class="cy-actions"><button type="button" class="btn btn-primary btn-sm" data-cy="deload">Adapter mes charges</button>
        <button type="button" class="btn btn-ghost btn-sm" data-cy="garder">Pas aujourd'hui</button></div>
    </div>`;
  const action = live.deload ? ["garder", "Annuler"] : s.type === "deload" && live.exercises.length ? ["deload", "Adapter"]
    : s.type === "volume" && !live.seriePlus && live.exercises.some(x => CYCLE_GROS.includes(x.groupe) && targetSetsOf(x)) ? ["serie", "+1 série"] : null;
  return `<div class="cy-bandeau cy-ligne"><p><strong>${s.type === "deload" || live.deload ? "Semaine de deload" : nom}</strong><span>${ou}. ${live.deload ? quoi : s.type === "deload" ? "Tu gardes tes charges" : aide}</span></p>
    ${action ? `<button type="button" class="btn btn-ghost btn-sm" data-cy="${action[0]}">${action[1]}</button>` : ""}${regler}</div>`;
}

/* ---------- Pendant la séance : le conseil de chaque exercice ---------- */
function cycleConseilHtml(ex, i) {
  const bloc = (ic, cl, txt, boutons = "") => `<div class="progress-hint cy-conseil ${cl}">${icon(ic)}<div><p>${txt}</p>${boutons ? `<div class="cy-actions">${boutons}</div>` : ""}</div></div>`;
  const b = (act, txt, plein) => `<button type="button" class="btn ${plein ? "btn-primary" : "btn-ghost"} btn-sm" data-cy="${act}" data-i="${i}">${txt}</button>`;
  if (ex.paliers) return ondeConseilHtml(ex, i);
  if (ex.estime && !ex.sets.length && !live.deload) return bloc(ex.estime.rang ? "trend" : "pin", "", esc(lieuEstimeMot(ex)));
  if (cycleMuet()) return "";
  if (live.deload) {
    const ref = cycleRef(ex), v = ref && cycleAllege(ref, live.deload.moins);
    return bloc("trend", "cy-bas", `${ref && v < ref ? `Deload : <strong>${fmtPoids(v)}</strong> au lieu de ${fmtPoids(ref)}. ` : "Deload. "}Arrête-toi avec 3 ou 4 répétitions en réserve.`);
  }
  const c = conseilCharge(ex); if (!c) return "";
  const fini = exerciseProgress(ex).fini;
  if (c.sens !== "monte") return bloc(c.sens === "garde" ? "pause" : "trend", "", esc(c.txt));
  const de = fmtPoids(c.de), a = fmtPoids(c.poids);
  if (fini) return "";
  if (ex.charge) return bloc("tick", "cy-haut", `<strong>${a}</strong> aujourd'hui, vise ${c.reps} répétitions par série.`, b("revenir", `Revenir à ${de}`));
  if (ex.chargeNon) return bloc("pause", "", `Tu gardes ${de} aujourd'hui.`, b("monter", `Passer à ${a}`));
  return bloc(c.bas ? "arrow-down" : "arrow-up", c.bas ? "" : "cy-haut", esc(c.txt), b("monter", `Passer à ${a}`, true) + b("revenir", `Garder ${de}`));
}
document.addEventListener("click", ev => {
  const x = ev.target.closest && ev.target.closest("[data-cy]"); if (!x) return;
  const act = x.dataset.cy;
  if (act === "ouvrir") { ouvrirCycle(); return; }
  if (typeof live === "undefined" || !live) return;
  if (act === "deload") cycleDeloadOui(); else if (act === "garder") cycleDeloadNon(); else if (act === "serie") cycleSerieEnPlus();
  else {
    const ex = live.exercises[+x.dataset.i], c = ex && conseilCharge(ex); if (!c || c.sens !== "monte") return;
    if (act === "monter") { ex.charge = { poids: c.poids, reps: c.reps }; delete ex.chargeNon; } else { delete ex.charge; ex.chargeNon = true; }
    cycleFait(act === "monter" ? `${ex.nom} : ${fmtPoids(c.poids)}.` : `${ex.nom} : tu gardes ${fmtPoids(c.de)}.`);
  }
});

/* ---------- La fenêtre : proposer, voir, modifier ---------- */
let cycleEdite = false;
function ouvrirCycle(editer = false) { cycleEdite = editer; cycleFenetre(); openSheet(); applySheetSnap("full"); }
function cycleFenetre() {
  const box = document.getElementById("modal-content"), e = cycleEtat(), suit = e.suivi === "oui", ici = cycleSemaine(Date.now(), e, true).i, ed = cycleEdite;
  const lignes = e.semaines.map((t, k) => `<li class="cy-sem${k === ici ? " ici" : ""}${t === "deload" ? " leger" : ""}">
      <button type="button" class="cy-n" data-cyf="ici" data-k="${k}" aria-pressed="${k === ici}" aria-label="Semaine ${k + 1}${k === ici ? ", cette semaine" : " : en faire la semaine actuelle"}">S${k + 1}</button>
      ${ed ? `<select data-cyf="type" data-k="${k}" aria-label="Semaine ${k + 1}">${Object.entries(CYCLE_TYPES).map(([id, x]) => `<option value="${id}"${id === t ? " selected" : ""}>${x[0]}</option>`).join("")}</select>
        <button type="button" class="btn-ic" data-cyf="oter" data-k="${k}" aria-label="Retirer la semaine ${k + 1}"${e.semaines.length <= 2 ? " disabled" : ""}>${icon("trash")}</button>`
      : `<span class="cy-quoi"><strong>${t === "deload" ? `Deload, charges −${e.moins} %` : CYCLE_TYPES[t][0]}</strong>${k === ici || t === "deload" ? `<small>${CYCLE_TYPES[t][1]}</small>` : ""}</span>${k === ici ? `<em>Cette semaine</em>` : ""}`}
    </li>`).join("");
  box.innerHTML = `<div class="modal-header"><div><h2>${suit || ed ? "Ta progression" : "Suivre cette progression ?"}</h2>
      <p class="day-focus">${ed ? "Touche un numéro pour dire où tu en es cette semaine." : `${e.semaines.length} semaines, puis on recommence plus fort. Pendant tes séances, Ciselé te propose quand monter un poids, quand le garder, et allège tes charges en semaine de deload.`}</p></div></div>
    <ol class="cy-semaines">${lignes}</ol>
    ${ed ? `<button type="button" class="btn btn-ghost btn-sm" data-cyf="plus"${e.semaines.length >= 16 ? " disabled" : ""}>${icon("plus")} Ajouter une semaine</button>
      <div class="cy-reglage"><span class="cy-lab" id="cy-l-moins">Charges en deload</span><div class="ph-puces" role="group" aria-labelledby="cy-l-moins">${[10, 20, 30].map(m =>
        `<button type="button" class="chip${m === e.moins ? " active" : ""}" data-cyf="moins" data-m="${m}" aria-pressed="${m === e.moins}">−${m} %</button>`).join("")}</div></div>
      <label class="set-row set-check"><span class="set-lab">Moins de séries aussi<span class="set-sub">4 séries deviennent 2, 3 deviennent 2</span></span><input type="checkbox" data-cyf="series"${e.series ? " checked" : ""}></label>
      <div class="cy-fin">${suit ? `<button type="button" class="btn btn-primary" data-cyf="fermer">Terminé</button>` : `<button type="button" class="btn btn-primary" data-cyf="oui">Suivre cette progression</button>`}
        <button type="button" class="btn btn-ghost" data-cyf="defaut">Semaines d'origine</button></div>`
    : `<div class="cy-fin">${suit ? "" : `<button type="button" class="btn btn-primary" data-cyf="oui">Suivre cette progression</button>`}
        <button type="button" class="btn ${suit ? "btn-primary" : "btn-ghost"}" data-cyf="modifier">Modifier</button>
        <button type="button" class="btn btn-ghost" data-cyf="non">${suit ? "Ne plus suivre" : "Non merci"}</button></div>
      <p class="cy-note">${suit ? "Si tu arrêtes" : "Si tu refuses"}, plus aucun conseil de charge pendant tes séances. Tu peux changer d'avis dans les réglages.</p>`}`;
}
function cycleSuivre(oui) {
  const avant = cycleEtat(), lundi = cycleLundi(Date.now());
  /* Commencer, c'est être en semaine 1, sauf si on vient de dire où on en est. */
  cycleEcrire({ suivi: oui ? "oui" : "non", vu: true, ...(oui && avant.suivi !== "oui" && avant.cale !== lundi ? { debut: lundi } : {}) });
  if (!oui && typeof live !== "undefined" && live && live.deload) { cycleDeloadNon(); delete live.deloadNon; saveLive(); }
  cycleRedessine();
}
function cycleRedessine() {
  if (typeof live !== "undefined" && live && !live.endedAt) renderLiveExercises();
  if (typeof renderProgramsPanel === "function") renderProgramsPanel();
}
document.getElementById("modal-content").addEventListener("click", ev => {
  const x = ev.target.closest("[data-cyf]"); if (!x || x.matches("select, input")) return;
  const act = x.dataset.cyf, k = +x.dataset.k, e = cycleEtat(), ici = cycleSemaine(Date.now(), e, true).i;
  if (act === "oui") { cycleSuivre(true); closeSheet(); toast("C'est parti. Tu verras ta semaine en haut de chaque séance.", 3500); return; }
  if (act === "non") { cycleSuivre(false); closeSheet(); toast("Plus de conseils de charge en séance. Tu peux les remettre dans les réglages.", 4500); return; }
  if (act === "fermer") { closeSheet(); return; }
  if (act === "modifier") cycleEdite = true;
  else if (act === "ici") cyclePlacer(k);
  else if (act === "moins") cycleEcrire({ moins: +x.dataset.m });
  else if (act === "defaut") { cycleEcrire({ semaines: CYCLE_DEFAUT.slice(), moins: 20, series: true }); cyclePlacer(Math.min(ici, CYCLE_DEFAUT.length - 1)); }
  else if (act === "plus") { cycleEcrire({ semaines: [...e.semaines, "charge"] }); cyclePlacer(ici); }
  else if (act === "oter") { cycleEcrire({ semaines: e.semaines.filter((_, j) => j !== k) }); cyclePlacer(Math.min(k < ici ? ici - 1 : ici, e.semaines.length - 2)); }
  cycleFenetre(); cycleRedessine();
  const f = act === "modifier" ? ".cy-n[aria-pressed=true]" : act === "moins" ? `[data-cyf="moins"][data-m="${x.dataset.m}"]` : act === "ici" ? `.cy-n[data-k="${k}"]` : `[data-cyf="${act === "oter" ? "plus" : act}"]`;
  document.querySelector("#modal-content " + f)?.focus({ preventScroll: true });
});
document.getElementById("modal-content").addEventListener("change", ev => {
  const x = ev.target; if (!x.matches("[data-cyf]")) return;
  if (x.dataset.cyf === "series") cycleEcrire({ series: x.checked });
  else if (x.dataset.cyf === "type") { const l = cycleEtat().semaines; l[+x.dataset.k] = x.value; cycleEcrire({ semaines: l }); }
  cycleRedessine();
});

/* ---------- Première proposition : une seule fois, quand un programme existe et que rien d'autre n'est à l'écran ---------- */
function cycleProposer(essais = 25) {
  const e = cycleEtat(); if (e.suivi || e.vu || essais <= 0) return;
  const pr = loadJSON(STORAGE_KEYS.program, null), cache = id => { const x = document.getElementById(id); return !x || x.classList.contains("hidden"); };
  if (!pr || !(pr.days || []).length) return;
  if (document.getElementById("intro") || !cache("parcours") || !cache("modal") || !cache("builder") || document.hidden) { setTimeout(() => cycleProposer(essais - 1), 1000); return; }
  if (typeof live !== "undefined" && live) return;                                              // séance en cours : à la prochaine ouverture
  cycleEcrire({ vu: true }); ouvrirCycle();
}
window.addEventListener("load", () => setTimeout(cycleProposer, 1200));
