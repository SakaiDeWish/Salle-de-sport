/* =========================================================
   Cisele : les circuits sans matériel. On choisit un lieu, une durée et une façon de faire ; l'app compose, compte et enchaîne.
     chrono : effort puis repos, minuté ;
     tours  : le plus de tours possible avant la fin (AMRAP), on touche l'écran à chaque exercice fini ;
     minute : un exercice au début de chaque minute, le reste de la minute pour souffler (EMOM).
   Le temps se lit toujours sur l'horloge (début, pauses), jamais en additionnant des tics : écran verrouillé, rien ne dérive.
   À la fin, le circuit devient une séance comme une autre. Ses séries portent `tour` : la durée y est imposée, elles ne
   comptent donc pas dans les records.
   Le circuit en cours est gardé hors de `gymcoach.` (carat.circuit) : il ne part ni en ligne ni dans la sauvegarde.
   ========================================================= */
const CIRCUIT_CLE = "gymcoach.circuit", CI_COURS = "carat.circuit";
const CI_MODES = [["chrono", "Chronométré", "Effort, repos, tout seul"], ["tours", "Max de tours", "Autant que possible"], ["minute", "Chaque minute", "Fini tôt, tu souffles"]];
const CI_LIEUX = [["maison", "À la maison"], ["parc", "Barres au parc"]], CI_ZONES = [["tout", "Tout le corps"], ["haut", "Haut"], ["bas", "Bas"], ["abdos", "Abdos"]], CI_DUREES = [10, 15, 20, 30];
/* [exercice, niveau de 1 à 3, répétitions ou secondes, parc seulement ?] */
const CI_CHOIX = {
  pousser: [["pompes-genoux", 1, 10], ["pompes-inclinees", 1, 10], ["dips-banc", 1, 10], ["pompes", 2, 12], ["pompes-pike", 2, 8], ["pompes-diamant", 2, 8], ["pompes-declinees", 2, 10], ["dips-pectoraux", 2, 8, 1], ["pompes-claquees", 3, 6], ["pompes-archer", 3, 6]],
  tirer: [["superman", 1, 12], ["bird-dog", 1, 12], ["rowing-inverse", 1, 8, 1], ["tractions-negatives", 1, 3, 1], ["tractions", 2, 5, 1], ["tractions-supination", 2, 6, 1], ["tractions-explosives", 3, 4, 1]],
  jambes: [["squat-poids-du-corps", 1, 15], ["pont-fessier", 1, 15], ["wall-sit", 1, 30], ["frog-pumps", 1, 20], ["fentes-laterales", 2, 12], ["squat-jump", 2, 10], ["pistol-squat", 3, 6]],
  gainage: [["planche", 1, 30], ["dead-bug", 1, 12], ["crunch", 1, 15], ["releve-jambes-sol", 1, 12], ["hollow-hold", 2, 20], ["v-ups", 2, 10], ["russian-twist", 2, 20], ["gainage-lateral", 1, 30], ["releve-jambes-suspendu", 2, 8, 1]],
  cardio: [["jumping-jacks", 1, 30], ["mountain-climbers", 1, 24], ["burpees", 2, 8]]
};
const CI_TRAMES = { tout: ["pousser", "jambes", "tirer", "gainage", "cardio"], haut: ["pousser", "tirer", "gainage", "pousser", "tirer"], bas: ["jambes", "cardio", "jambes", "gainage", "jambes"], abdos: ["gainage", "cardio", "gainage", "gainage", "gainage"] };
const CI_RYTHMES = { 1: [30, 30], 2: [40, 20], 3: [45, 15] }, CI_PRET = 8;
const ciEx = id => allExercisesForUI().find(e => e.id === id);
const ciNiveau = () => ({ debutant: 1, intermediaire: 2, avance: 3 })[(loadJSON(STORAGE_KEYS.profil, null) || {}).niveau] || 1;
/* Ce que l'on peut proposer : à son niveau et juste en dessous, avec ou sans barres. Au parc, « tirer » veut dire des barres. */
function ciPeut(type, o) { const n = o.niveau, L = CI_CHOIX[type].filter(x => (o.lieu === "parc" || !x[3]) && x[1] <= n), forts = L.filter(x => x[1] >= n - 1), l = forts.length > 1 ? forts : L; return o.lieu === "parc" && type === "tirer" ? l.filter(x => x[3]) : l; }
function ciReglages() {
  const v = loadJSON(CIRCUIT_CLE, null) || {}, ok = (L, x, d) => L.some(y => (y[0] ?? y) === x) ? x : d;
  return { mode: ok(CI_MODES, v.mode, "chrono"), lieu: ok(CI_LIEUX, v.lieu, (loadJSON(STORAGE_KEYS.profil, null) || {}).materiel === "rue" ? "parc" : "maison"), zone: ok(CI_ZONES, v.zone, "tout"), duree: CI_DUREES.includes(v.duree) ? v.duree : 15, niveau: [1, 2, 3].includes(v.niveau) ? v.niveau : ciNiveau() };
}
function ciCompose(o) { const pris = new Set(); return CI_TRAMES[o.zone].map(type => { const L = ciPeut(type, o), l = L.filter(x => !pris.has(x[0])), x = (l.length ? l : L)[Math.floor(Math.random() * (l.length || L.length))]; pris.add(x[0]); return { type, id: x[0], n: x[2] }; }); }
/* Le déroulé. `chrono` : une suite d'étapes minutées ; `minute` : une par minute ; `tours` : une seule fenêtre de temps. */
function ciPlan(o, L) {
  const [effort, repos] = CI_RYTHMES[o.niveau], E = [{ t: "pret", s: CI_PRET, k: 0, tour: 1 }], N = L.length;
  if (o.mode === "tours") return { E: [...E, { t: "libre", s: o.duree * 60, k: 0, tour: 1 }], tours: null };
  const cases = o.mode === "minute" ? o.duree : Math.floor(o.duree * 60 / (effort + repos)), tours = Math.max(1, Math.round(cases / N)), tout = tours * N;
  for (let i = 0; i < tout; i++) { const e = { k: i % N, tour: Math.floor(i / N) + 1 }; if (o.mode === "minute") E.push({ t: "effort", s: 60, ...e }); else { E.push({ t: "effort", s: effort, ...e }); if (i < tout - 1) E.push({ t: "repos", s: repos, k: (i + 1) % N, tour: Math.floor((i + 1) / N) + 1 }); } }
  return { E, tours };
}
const ciDuree = P => Math.round(P.E.reduce((s, e) => s + e.s, 0) / 60), ciClair = (o, x) => o.mode === "chrono" ? "" : estStatique({ exId: x.id }) ? `${x.n} s` : `${x.n} rép.`;

/* ---------- Le choix ---------- */
let ciO = null, ciL = null;
function ouvrirCircuit() { ciO = ciReglages(); if (!ciL || ciL.o !== ciO.lieu + ciO.zone + ciO.niveau) { ciL = ciCompose(ciO); ciL.o = ciO.lieu + ciO.zone + ciO.niveau; } ciPeintChoix(); openSheet(); }
function ciPeintChoix() {
  const o = ciO, P = ciPlan(o, ciL), puces = (nom, cle, L) => `<div class="ci-choix" role="group" aria-label="${nom}">${L.map(x => { const [k, t] = Array.isArray(x) ? x : [x, `${x} min`]; return `<button type="button" class="chip${o[cle] === k ? " active" : ""}" data-ci="regle" data-c="${cle}" data-v="${k}" aria-pressed="${o[cle] === k}">${t}</button>`; }).join("")}</div>`;
  const [effort, repos] = CI_RYTHMES[o.niveau], dit = o.mode === "chrono" ? `${P.tours} tour${P.tours > 1 ? "s" : ""}, ${effort} s d'effort, ${repos} s de repos` : o.mode === "minute" ? `${P.tours} tour${P.tours > 1 ? "s" : ""}, un exercice par minute` : `${o.duree} minutes, le plus de tours possible`;
  const el = document.getElementById("modal-content"), y = el.closest(".sheet-scroll")?.scrollTop || 0, m = ciMeilleur(o, ciL);
  el.innerHTML = `<div class="modal-header"><div><h2>Circuit</h2><p class="day-focus">Sans charge, enchaîné, compté pour toi.</p></div></div><div class="ci-page">
    <div class="ci-modes" role="group" aria-label="Façon de faire">${CI_MODES.map(([k, n, d]) => `<button type="button" data-ci="regle" data-c="mode" data-v="${k}" class="${o.mode === k ? "on" : ""}" aria-pressed="${o.mode === k}"><strong>${n}</strong><small>${d}</small></button>`).join("")}</div>
    ${puces("Lieu", "lieu", CI_LIEUX)}${puces("Durée", "duree", CI_DUREES)}${puces("Zone", "zone", CI_ZONES)}${puces("Niveau", "niveau", [[1, "Débutant"], [2, "Intermédiaire"], [3, "Avancé"]])}
    <div class="ci-tete"><h3>${dit}</h3><button type="button" class="btn-ic" data-ci="melange" aria-label="Changer tous les exercices">${icon("refresh")}</button></div>
    <ol class="ci-liste">${ciL.map((x, i) => `<li><button type="button" data-ci="change" data-i="${i}" aria-label="${esc(ciEx(x.id).nom)}. Toucher pour en changer">${figDessin(x.id)}<span>${esc(ciEx(x.id).nom)}</span><b>${ciClair(o, x)}</b>${icon("swap")}</button></li>`).join("")}</ol>
    ${m ? `<p class="ci-record">Ton record sur ce circuit : <b>${m} tour${m > 1 ? "s" : ""}</b></p>` : ""}
    <div class="ci-pied"><button type="button" class="btn btn-primary btn-lg ci-lance" data-ci="lance">${icon("play")} Commencer</button></div></div>`;
  const s = el.closest(".sheet-scroll"); if (s) s.scrollTop = y;
}
/* Le record d'un circuit « max de tours » : mêmes exercices, même durée. */
const ciSigne = (o, L) => `${o.mode}|${o.duree}|${o.niveau}|${L.map(x => x.id).sort().join()}`;
function ciMeilleur(o, L, sauf) { if (o.mode !== "tours") return 0; const s = ciSigne(o, L); return Math.max(0, ...getHistory().filter(r => r.circuit && r.circuit.signe === s && r.id !== sauf).map(r => r.circuit.tours || 0)); }

/* ---------- Le lecteur ---------- */
let CI = null, ciTic = 0, ciVerrou = null, ciEl = null;
const ciPasse = () => ((CI.pause || Date.now()) - CI.debut - CI.pauses) / 1000;
function ciOu() { let t = ciPasse(); for (let i = 0; i < CI.P.E.length; i++) { const e = CI.P.E[i]; if (t < e.s) return { i, e, reste: e.s - t, t }; t -= e.s; } return null; }
const ciGarde = () => { try { localStorage.setItem(CI_COURS, JSON.stringify({ ...CI, vu: Date.now() })); } catch { /* plein : le circuit continue, il ne se reprendra juste pas */ } };
async function ciEcran() { if (ciVerrou || document.hidden || !CI || !("wakeLock" in navigator)) return; try { ciVerrou = await navigator.wakeLock.request("screen"); ciVerrou.addEventListener("release", () => { ciVerrou = null; }); } catch { ciVerrou = null; } }
document.addEventListener("visibilitychange", () => { if (!document.hidden && CI) { ciEcran(); ciAvance(); } });
function ciLance(o, L) {
  if (typeof live !== "undefined" && live) { toast("Une séance est en cours. Termine-la d'abord.", 3000); return; }
  if (typeof vacancesRetour === "function") vacancesRetour();
  CI = { o, L: L.map(x => ({ ...x })), P: ciPlan(o, L), debut: Date.now(), pauses: 0, pause: null, saute: 0, fait: [], k: 0, tour: 1, dernier: -1 }; saveJSON(CIRCUIT_CLE, o); closeSheet(); ciMonte();
}
function ciMonte() {
  audioContext(); ciEl?.remove(); ciEl = document.createElement("div"); ciEl.className = "ci"; ciEl.setAttribute("role", "dialog"); ciEl.setAttribute("aria-modal", "true"); ciEl.setAttribute("aria-label", "Circuit en cours"); ciEl.tabIndex = -1;
  ciEl.innerHTML = `<header><button type="button" class="btn-ic" data-ci="quitte" aria-label="Arrêter le circuit">${icon("x")}</button><p id="ci-tour"></p><button type="button" class="btn-ic" data-ci="pause" id="ci-pause" aria-label="Pause">${icon("pause")}</button></header>
    <div class="ci-barre" aria-hidden="true"><i></i></div><div class="ci-scene" id="ci-scene"></div>
    <div class="ci-bas"><p class="ci-phase" id="ci-phase" role="status"></p><h2 id="ci-nom"></h2><p class="ci-temps" id="ci-temps" role="timer" aria-live="off"></p><p class="ci-apres" id="ci-apres"></p>
    <div class="ci-boutons"><button type="button" class="btn btn-ghost" data-ci="avant" aria-label="Exercice précédent">${icon("chevron-left")}</button><button type="button" class="btn btn-primary" data-ci="suite" id="ci-suite"></button></div></div>`;
  document.body.appendChild(ciEl); document.body.classList.add("ci-ouvert"); ciEl.focus({ preventScroll: true }); CI.dernier = -1; CI.scene = null; ciEcran(); clearInterval(ciTic); ciTic = setInterval(ciAvance, 200); ciAvance();
}
function ciAvance() {
  if (!CI || !ciEl) return; const ou = ciOu();
  /* Les étapes passées écran éteint comptent : leur temps s'est écoulé. */
  for (let i = Math.max(0, CI.dernier); i < (ou ? ou.i : CI.P.E.length); i++) { const e = CI.P.E[i]; if (i >= (CI.compte || 0) && e.t === "effort") CI.fait.push({ k: e.k, tour: e.tour }); CI.compte = Math.max(CI.compte || 0, i + 1); }
  if (!ou) return ciFin();
  const { i, e, reste } = ou, libre = e.t === "libre", x = CI.L[libre ? CI.k : e.k], s = Math.ceil(reste - 1e-6);
  if (i !== CI.dernier) { const premier = CI.dernier < 0; CI.dernier = i; CI.bip = null; if (!premier && !CI.pause) { beep(); haptique(e.t === "repos" ? "selection" : "succes"); } ciPeint(); ciGarde(); }
  if (!CI.pause && s <= 3 && s >= 1 && CI.bip !== s) { CI.bip = s; annonce(s); haptique("leger"); }
  const T = document.getElementById("ci-temps"), t = fmtClock(s * 1000), tout = CI.P.E.reduce((a, b) => a + b.s, 0); if (T.textContent !== t) T.textContent = t; T.classList.toggle("fin", s <= 3 && !CI.pause);
  ciEl.querySelector(".ci-barre i").style.transform = `scaleX(${Math.min(1, ciPasse() / tout).toFixed(4)})`; if (Date.now() - (CI.vu || 0) > 5000) { CI.vu = Date.now(); ciGarde(); }
}
function ciPeint() {
  const { e } = ciOu() || {}; if (!e) return; const libre = e.t === "libre", k = libre ? CI.k : e.k, x = CI.L[k], N = CI.L.length, ex = ciEx(x.id), suite = CI.L[(k + 1) % N], fini = !libre && !CI.P.E.slice(CI.dernier + 1).some(z => z.t === "effort"), $ = id => document.getElementById(id);
  ciEl.dataset.t = e.t; $("ci-tour").textContent = libre ? `Tour ${CI.tour}` : `Tour ${e.tour} sur ${CI.P.tours}`; $("ci-phase").textContent = CI.pause ? "En pause" : { pret: "Prépare-toi", repos: "Repos, ensuite", effort: "C'est parti", libre: "À ton rythme" }[e.t];
  $("ci-nom").textContent = ex.nom + (CI.o.mode === "chrono" ? "" : `, ${ciClair(CI.o, x)}`); $("ci-apres").textContent = e.t === "effort" || libre ? fini ? "Dernier exercice" : `Ensuite : ${ciEx(suite.id).nom}` : ""; $("ci-suite").textContent = libre ? "Fait" : "Passer";
  if (CI.scene !== x.id) { CI.scene = x.id; $("ci-scene").innerHTML = motionSVG(ex); } ciEl.classList.toggle("pause", !!CI.pause); const b = $("ci-pause"); b.innerHTML = icon(CI.pause ? "play" : "pause"); b.setAttribute("aria-label", CI.pause ? "Reprendre" : "Pause");
}
/* Aller au début d'une étape : on décale l'origine de l'horloge. */
function ciVa(i) { let t = 0; for (let j = 0; j < i; j++) t += CI.P.E[j].s; CI.debut = (CI.pause || Date.now()) - CI.pauses - t * 1000; }
function ciFin(tot) {
  const C = CI, libre = C.o.mode === "tours"; clearInterval(ciTic); ciEl?.remove(); ciEl = null; document.body.classList.remove("ci-ouvert"); if (ciVerrou) ciVerrou.release().catch(() => {}); ciVerrou = null; CI = null; localStorage.removeItem(CI_COURS);
  if (!C.fait.length) { toast("Circuit arrêté. Rien n'a été enregistré.", 2500); return; }
  const fin = tot && C.pause ? C.pause : Math.min(Date.now(), C.debut + C.pauses + C.P.E.reduce((a, b) => a + b.s, 0) * 1000), N = C.L.length, dureeMs = Math.max(1000, fin - C.debut - C.pauses), effort = CI_RYTHMES[C.o.niveau][0], tours = Math.floor(C.fait.length / N);
  const exercises = C.L.map((x, k) => { const ex = ciEx(x.id), st = estStatique({ exId: x.id }), l = C.fait.filter(f => f.k === k); return { exId: ex.id, nom: ex.nom, groupe: ex.groupe, dureeMs: Math.round(dureeMs / N), sets: l.map(f => ({ poids: null, reps: C.o.mode === "chrono" || st ? null : x.n, rir: null, secondes: C.o.mode === "chrono" ? effort : st ? x.n : null, doneAt: fin, restAfter: null, note: "", tour: f.tour })) }; }).filter(e => e.sets.length);
  const pr = loadJSON(STORAGE_KEYS.program, null) || {}, r = { id: "seance-" + fin, nom: `Circuit ${CI_ZONES.find(z => z[0] === C.o.zone)[1].toLowerCase()}`, date: fin, dureeMs, echauffementMs: 0, reposMs: C.o.mode === "chrono" ? C.fait.length * CI_RYTHMES[C.o.niveau][1] * 1000 : 0, statut: "Terminée", programId: pr.id || null, programNom: pr.nom || pr.objectifLabel || null, libre: true, structure: exercises.map(e => e.exId), remplacements: [], liens: [], objectifLabel: pr.objectifLabel || null, rpe: null, notes: "", autoClos: false, recapAuto: null, recap: "",
    exercises, nbSeries: C.fait.length, volume: 0, circuit: { mode: C.o.mode, duree: C.o.duree, tours, reste: C.fait.length % N, signe: ciSigne(C.o, C.L), ...(libre ? { avant: ciMeilleur(C.o, C.L) } : {}) } };
  const h = getHistory(); h.unshift(r); saveJSON(STORAGE_KEYS.history, h); haptique("succes"); activateView("seance"); showSummary(r); window.scrollTo(0, 0);
}
/* Un circuit coupé (app fermée) se reprend là où il s'était arrêté, en pause. */
function ciInterrompu() { let v = null; try { v = JSON.parse(localStorage.getItem(CI_COURS)); } catch { /* abîmé */ } return v && v.P && Array.isArray(v.P.E) && Array.isArray(v.L) && v.L.every(x => ciEx(x.id)) && Date.now() - v.vu < 12 * 36e5 ? v : null; }
function ciReprend() { const v = ciInterrompu(); if (!v) return; if (!v.pause) v.pause = v.vu; CI = v; ciMonte(); ciPeint(); }
document.addEventListener("click", ev => {
  const b = ev.target.closest && ev.target.closest("[data-ci]"); if (!b) return; const a = b.dataset.ci;
  if (a === "ouvrir") { if (ciInterrompu()) ciReprend(); else ouvrirCircuit(); }
  else if (a === "regle") { const c = b.dataset.c, v = /duree|niveau/.test(c) ? +b.dataset.v : b.dataset.v; if (ciO[c] === v) return; ciO[c] = v; if (/lieu|zone|niveau/.test(c)) { ciL = ciCompose(ciO); ciL.o = ciO.lieu + ciO.zone + ciO.niveau; } saveJSON(CIRCUIT_CLE, ciO); haptique("selection"); ciPeintChoix(); }
  else if (a === "melange") { const o = ciL.o; ciL = ciCompose(ciO); ciL.o = o; haptique("selection"); ciPeintChoix(); }
  else if (a === "change") { const i = +b.dataset.i, L = ciPeut(ciL[i].type, ciO), d = L.findIndex(x => x[0] === ciL[i].id); for (let k = 1; k <= L.length; k++) { const x = L[(d + k) % L.length]; if (!ciL.some(y => y.id === x[0])) { ciL[i] = { type: ciL[i].type, id: x[0], n: x[2] }; break; } } haptique("selection"); ciPeintChoix(); document.querySelector(`[data-ci=change][data-i="${i}"]`)?.focus({ preventScroll: true }); }
  else if (a === "lance") ciLance(ciO, ciL);
  else if (!CI) return;
  else if (a === "pause") { if (CI.pause) { CI.pauses += Date.now() - CI.pause; CI.pause = null; ciEcran(); } else CI.pause = Date.now(); haptique("selection"); ciPeint(); ciGarde(); }
  else if (a === "suite") {
    const ou = ciOu(); if (!ou) return; haptique("leger");
    if (ou.e.t === "libre") { CI.fait.push({ k: CI.k, tour: CI.tour }); CI.k = (CI.k + 1) % CI.L.length; if (!CI.k) { CI.tour++; beep(); } ciPeint(); ciGarde(); }
    else { CI.compte = ou.i + 1; ciVa(ou.i + 1); ciAvance(); }                         // passé : pas compté
  }
  else if (a === "avant") {
    const ou = ciOu(); if (!ou) return; haptique("leger");
    if (ou.e.t === "libre") { if (!CI.fait.length) return; const f = CI.fait.pop(); CI.k = f.k; CI.tour = f.tour; ciPeint(); ciGarde(); }
    else { let i = ou.i; const debut = ou.e.t === "effort" && ou.e.s - ou.reste > 3; if (!debut) { i--; while (i > 0 && CI.P.E[i].t !== "effort") i--; } i = Math.max(0, i); const e = CI.P.E[i]; CI.fait = CI.fait.filter(f => f.tour < e.tour || f.tour === e.tour && f.k < e.k); CI.compte = i; CI.dernier = -1; ciVa(i); ciAvance(); }
  }
  else if (a === "quitte") { const n = CI.fait.length; if (!n) return ciFin(true); const etait = CI.pause; if (!CI.pause) CI.pause = Date.now(); ciPeint(); demande(`Arrêter ici ? ${n > 1 ? `Tes ${n} séries sont gardées` : "Ta série est gardée"}.`, { oui: "Arrêter", non: "Continuer" }).then(oui => { if (!CI) return; if (oui) ciFin(true); else if (!etait) { CI.pauses += Date.now() - CI.pause; CI.pause = null; ciPeint(); } }); }
});
