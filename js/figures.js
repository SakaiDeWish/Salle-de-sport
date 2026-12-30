/* =========================================================
   Cisele : les figures au poids du corps (muscle-up, front lever, équilibre…), étape par étape.
   Rien n'est stocké en double : une étape est franchie quand l'historique le montre. `gymcoach.figures` ne garde que ce que
   l'on dit savoir déjà faire : { acquis: { famille: nombre d'étapes } }.
   Une étape : [exercice, objectif] ; l'objectif est en secondes pour un maintien, en répétitions sinon.
   ========================================================= */
const FIGURES_CLE = "gymcoach.figures";
const FIGURES = [
  { id: "premiere-traction", nom: "Première traction", mot: "De la suspension à la vraie traction.", groupe: "tirer", avec: ["rowing-inverse", "hollow-hold-groupe"], etapes: [["suspension-barre", 30], ["rowing-inverse", 12], ["tractions-negatives", 5], ["tractions", 1]] },
  { id: "premiere-pompe", nom: "Pompes au sol", mot: "Des genoux au sol jusqu'à dix pompes complètes.", groupe: "pousser", avec: ["planche", "dips-banc"], etapes: [["pompes-genoux", 12], ["pompes-inclinees", 15], ["pompes", 10]] },
  { id: "muscle-up", nom: "Muscle-up", mot: "Passer au-dessus de la barre d'un seul geste.", groupe: "tirer", avec: ["dips-pectoraux", "releve-jambes-suspendu"], etapes: [["tractions", 8], ["dips-pectoraux", 10], ["tractions-explosives", 5], ["muscle-up", 1]] },
  { id: "traction-un-bras", nom: "Traction à un bras", mot: "Tout le corps, une seule main.", groupe: "tirer", avec: ["tractions-supination", "releve-jambes-suspendu"], etapes: [["tractions", 12], ["tractions-archer", 5], ["traction-un-bras", 1]] },
  { id: "front-lever", nom: "Front lever", mot: "À l'horizontale sous la barre, ventre vers le ciel.", groupe: "tirer", avec: ["tractions", "releve-jambes-suspendu"], etapes: [["tractions", 8], ["front-lever-groupe", 15], ["front-lever-avance", 15], ["front-lever-une-jambe", 10], ["front-lever", 5]] },
  { id: "back-lever", nom: "Back lever", mot: "À l'horizontale sous la barre, ventre vers le sol.", groupe: "tirer", avec: ["rowing-inverse", "superman"], etapes: [["releve-jambes-suspendu", 10], ["back-lever-groupe", 15], ["back-lever", 5]] },
  { id: "planche", nom: "Planche sur les mains", mot: "Le corps à l'horizontale, porté par les mains.", groupe: "pousser", avec: ["pompes-pike", "hollow-hold"], etapes: [["pompes", 20], ["appui-planche", 20], ["planche-tendue-groupee", 10], ["planche-tendue-ecartee", 6], ["planche-tendue", 3]] },
  { id: "equilibre", nom: "Équilibre et pompes en équilibre", mot: "Tenir sur les mains, puis pousser.", groupe: "pousser", avec: ["pompes-pike", "hollow-hold"], etapes: [["pompes-pike", 10], ["equilibre-mur", 45], ["equilibre", 15], ["handstand-pushup", 5]] },
  { id: "pompe-un-bras", nom: "Pompe à un bras", mot: "Pousser sans tourner.", groupe: "pousser", avec: ["pompes-claquees", "gainage-lateral"], etapes: [["pompes", 20], ["pompes-diamant", 15], ["pompes-archer", 8], ["pompes-un-bras", 3]] },
  { id: "pistol", nom: "Squat une jambe", mot: "De la force, et de la souplesse de cheville.", groupe: "jambes", avec: ["fentes-laterales", "mollets-unijambiste"], etapes: [["squat-poids-du-corps", 25], ["fentes-laterales", 12], ["pistol-squat", 5]] },
  { id: "v-sit", nom: "L-sit et V-sit", mot: "Assis dans le vide, bras tendus.", groupe: "abdos", avec: ["releve-jambes-sol", "v-ups"], etapes: [["l-sit-groupe", 20], ["l-sit-jambes-tendues", 15], ["v-sit", 5]] },
  { id: "dragon-flag", nom: "Dragon flag", mot: "Le corps d'un bloc, accroché derrière la tête.", groupe: "abdos", avec: ["dead-bug", "planche"], etapes: [["releve-jambes-sol", 15], ["hollow-hold", 40], ["dragon-flag", 5]] },
  { id: "drapeau", nom: "Drapeau", mot: "À l'horizontale, accroché à un poteau.", groupe: "abdos", avec: ["pompes-pike", "tractions"], etapes: [["gainage-lateral", 60], ["gainage-lateral-jambe", 30], ["drapeau-groupe", 10], ["drapeau", 5]] }
];
const figEx = id => allExercisesForUI().find(e => e.id === id), figStat = id => estStatique({ exId: id });
const figBut = (id, n) => figStat(id) ? (n < 60 ? `${n} s` : fmtSec(n)) : `${n} répétition${n > 1 ? "s" : ""}`;
function figAcquis() { const v = loadJSON(FIGURES_CLE, null), a = v && typeof v === "object" && v.acquis && typeof v.acquis === "object" ? v.acquis : {}; return a; }
/* Le meilleur de chaque exercice sans charge, sur l'historique. Les tours de circuit ne comptent pas : la durée y est imposée. */
function figMeilleurs(h = getHistory()) {
  const m = new Map();
  for (const r of h) for (const ex of r.exercises || []) { const st = figStat(ex.exId); for (const s of ex.sets || []) { if (!s || s.tour) continue; const v = st ? s.secondes : s.reps; if (v > (m.get(ex.exId)?.v || 0)) m.set(ex.exId, { v, date: r.date }); } }
  return m;
}
/* Où en est une figure : nombre d'étapes franchies. Réussir une étape valide toutes celles d'avant. */
function figEtat(f, m = figMeilleurs(), acquis = figAcquis()) {
  let n = Math.min(f.etapes.length, Math.max(0, Math.floor(+acquis[f.id]) || 0)); f.etapes.forEach(([id, but], i) => { if ((m.get(id)?.v || 0) >= but) n = Math.max(n, i + 1); });
  const fait = n === f.etapes.length, i = fait ? n - 1 : n, [id, but] = f.etapes[i], v = m.get(id)?.v || 0;
  return { n, fait, i, id, but, v, part: fait ? 1 : Math.min(1, v / but), total: f.etapes.length, vu: f.etapes.reduce((d, [e]) => Math.max(d, m.get(e)?.date || 0), 0) };
}

/* ---------- Les dessins : le schéma de l'exercice, arrêté à l'instant qui le résume ---------- */
function figDessin(id) {
  const s = EXERCISE_MOTIONS[id], ex = figEx(id); if (!s || !ex || s.statique) return `<span class="fg-dessin">${icon("dumbbell")}</span>`;
  const p = s.phases, t = !p ? 0 : (p.con[0] < p.ecc[0] ? p.con[1] : p.ecc[1]) / 100 * s.dur + .02;
  /* Le dessin seul : ni légende ni boutons, il vit lui-même dans des boutons. */
  const h = renderDedicatedMotion(ex, s), css = /<style>[\s\S]*?<\/style>/.exec(h), svg = /<svg[\s\S]*?<\/svg>/.exec(h); return `<span class="fg-dessin motion-dedie" aria-hidden="true" style="--t:-${t.toFixed(2)}s;--mo-dur:${s.dur}s;--mo-k:1">${css ? css[0] : ""}${svg ? svg[0] : ""}</span>`;
}
const figPoints = e => `<span class="fg-points" role="img" aria-label="${e.n} étape${e.n > 1 ? "s" : ""} sur ${e.total}">${Array.from({ length: e.total }, (_, k) => `<i class="${k < e.n ? "ok" : k === e.n ? "la" : ""}"${k === e.n ? ` style="--p:${e.part.toFixed(2)}"` : ""}></i>`).join("")}</span>`;

/* ---------- Les fenêtres ---------- */
const FG_GROUPES = [["", "Toutes"], ["tirer", "Tirer"], ["pousser", "Pousser"], ["jambes", "Jambes"], ["abdos", "Abdos"]];
let fgGroupe = "", fgVue = null;
const fgFeuille = (tete, corps) => { document.getElementById("modal-content").innerHTML = `<div class="modal-header">${tete}</div><div class="fg">${corps}</div>`; openSheet(); };
function ouvrirFigures() {
  fgVue = null; const m = figMeilleurs(), a = figAcquis();
  const l = FIGURES.filter(f => !fgGroupe || f.groupe === fgGroupe).map((f, k) => ({ f, k, e: figEtat(f, m, a) }))
    .sort((x, y) => (x.e.fait - y.e.fait) || (y.e.n > 0 || y.e.v > 0) - (x.e.n > 0 || x.e.v > 0) || x.k - y.k);
  fgFeuille(`<div><h2>Figures</h2><p class="day-focus">Sans charge, étape par étape. Tes séances valident les étapes toutes seules.</p></div>`, `
    <div class="fg-filtres" role="group" aria-label="Type de figure">${FG_GROUPES.map(([k, n]) => `<button type="button" class="chip${k === fgGroupe ? " active" : ""}" data-fg="groupe" data-v="${k}" aria-pressed="${k === fgGroupe}">${n}</button>`).join("")}</div>
    <ul class="fg-liste">${l.map(({ f, e }) => `<li><button type="button" data-fg="voir" data-id="${f.id}">${figDessin(f.etapes.at(-1)[0])}<span class="fg-mot"><strong>${esc(f.nom)}</strong><small>${e.fait ? "Obtenue" : esc(figEx(e.id).nom)}</small>${figPoints(e)}</span>${icon("chevron-right")}</button></li>`).join("")}</ul>`);
}
function figureVoir(id, i) {
  const f = FIGURES.find(x => x.id === id); if (!f) return ouvrirFigures(); const m = figMeilleurs(), e = figEtat(f, m), k = i ?? e.i, [xid, but] = f.etapes[k], ex = figEx(xid), v = m.get(xid)?.v || 0, enSeance = typeof live !== "undefined" && !!live; fgVue = { id, i: k };
  fgFeuille(`<button type="button" class="btn-ic fg-retour" data-fg="liste" aria-label="Toutes les figures">${icon("chevron-left")}</button><div><h2>${esc(f.nom)}</h2><p class="day-focus">${esc(f.mot)}</p></div>`, `
    <section class="fg-une"><div class="fg-schema">${motionSVG(ex)}</div>
      <h3>${esc(ex.nom)}</h3><p class="fg-but">${k < e.n ? `${icon("tick")} Étape franchie` : `Objectif : <b>${figBut(xid, but)}</b>${v ? `, ton meilleur : ${figBut(xid, v)}` : ""}`}</p>
      ${k < e.n ? "" : `<i class="fg-jauge" style="--p:${Math.min(1, v / but).toFixed(3)}"></i>`}<p class="fg-dit">${esc(ex.description)}</p>
      <div class="fg-actions"><button type="button" class="btn btn-primary" data-fg="${enSeance ? "ajoute" : "lance"}">${enSeance ? "Ajouter à ma séance" : "S'entraîner"}</button><button type="button" class="btn btn-ghost" data-fg="fiche">Technique</button></div></section>
    <ol class="fg-etapes">${f.etapes.map(([x, b], j) => `<li class="${j < e.n ? "ok" : j === e.n ? "la" : ""}${j === k ? " ici" : ""}"><button type="button" data-fg="etape" data-i="${j}"${j === k ? ` aria-current="step"` : ""}>${figDessin(x)}<span class="fg-mot"><strong>${esc(figEx(x).nom)}</strong><small>${figBut(x, b)}</small></span>${j < e.n ? icon("tick") : ""}</button></li>`).join("")}</ol>
    ${k >= e.n ? `<button type="button" class="linklike fg-sais" data-fg="sais">Je sais déjà faire cette étape</button>` : (figAcquis()[f.id] || 0) > k ? `<button type="button" class="linklike fg-sais" data-fg="oublie">Finalement, pas encore</button>` : ""}`);
}
/* La séance d'une étape : la figure d'abord, frais ; l'étape d'avant pour le volume ; deux exercices qui la servent. */
const figCible = (id, but) => figStat(id) ? `5 × ${Math.max(3, Math.ceil(but / 2))}-${but} s` : but <= 5 ? `5 × ${Math.max(1, Math.ceil(but / 2))}-${but}` : `4 × ${Math.ceil(but * .6)}-${but}`;
function figSeance(f, i) {
  const L = [[f.etapes[i][0], figCible(...f.etapes[i]), 120]], pris = new Set([f.etapes[i][0]]), plus = (id, c, r) => { if (id && !pris.has(id)) { pris.add(id); L.push([id, c, r]); } };
  if (i > 0) { const [id, b] = f.etapes[i - 1]; plus(id, figStat(id) ? `3 × ${Math.ceil(b / 2)}-${b} s` : `3 × ${Math.max(1, Math.ceil(b * .6))}-${b}`, 120); }
  f.avec.forEach(id => plus(id, figStat(id) ? "3 × 20-40 s" : "3 × 8-12", 90));
  return L.map(([id, c, r]) => newLiveExercise(figEx(id), c, r));
}
document.addEventListener("click", ev => {
  const b = ev.target.closest && ev.target.closest("[data-fg]"); if (!b) return; const a = b.dataset.fg, f = fgVue && FIGURES.find(x => x.id === fgVue.id);
  if (a === "ouvrir") { if (document.getElementById("panel")?._ouverte) closeViewPanel(); ouvrirFigures(); }
  else if (a === "liste") ouvrirFigures();
  else if (a === "groupe") { fgGroupe = b.dataset.v; haptique("selection"); ouvrirFigures(); }
  else if (a === "voir") figureVoir(b.dataset.id);
  else if (!f) return;
  else if (a === "etape") { haptique("selection"); figureVoir(f.id, +b.dataset.i); }
  else if (a === "fiche") openExercise(f.etapes[fgVue.i][0]);
  else if (a === "lance") { const l = figSeance(f, fgVue.i); closeSheet(); activateView("seance"); startSession(f.nom, l); }
  else if (a === "ajoute") { const [id, but] = f.etapes[fgVue.i]; live.exercises.push(newLiveExercise(figEx(id), figCible(id, but), 120)); if (live.currentIndex < 0) live.currentIndex = 0; saveLive(); renderLiveExercises(); closeSheet(); activateView("seance"); toast("Ajouté à ta séance.", 1800); }
  else if (a === "sais" || a === "oublie") { const avant = loadJSON(FIGURES_CLE, null), ac = { ...figAcquis(), [f.id]: a === "sais" ? fgVue.i + 1 : fgVue.i }; saveJSON(FIGURES_CLE, { acquis: ac }); haptique("succes"); figureVoir(f.id);
    annulable("C'est noté.", () => { avant ? saveJSON(FIGURES_CLE, avant) : localStorage.removeItem(FIGURES_CLE); if (fgVue) figureVoir(f.id); }); }
});

/* ---------- Dans le bilan de séance : les étapes franchies ce jour-là ---------- */
function figuresGagnees(r) {
  const h = getHistory(), avant = figMeilleurs(h.filter(x => x.id !== r.id && x.date <= r.date)), apres = figMeilleurs(h.filter(x => x.date <= r.date)), ici = new Set((r.exercises || []).map(e => e.exId));
  return FIGURES.filter(f => f.etapes.some(([id]) => ici.has(id))).map(f => ({ f, a: figEtat(f, avant), b: figEtat(f, apres) })).filter(x => x.b.n > x.a.n);
}
function figuresGainHtml(r) {
  const l = figuresGagnees(r).sort((x, y) => y.b.fait - x.b.fait || y.b.n - x.b.n).slice(0, 2); if (!l.length) return "";
  return `<div class="fg-gain">${l.map(({ f, b }) => `<button type="button" data-fg="voir" data-id="${f.id}">${figDessin(f.etapes[b.n - 1][0])}<span class="fg-mot"><strong>${b.fait ? `${esc(f.nom)} : figure obtenue` : "Étape franchie"}</strong><small>${b.fait ? esc(figEx(f.etapes[b.n - 1][0]).nom) : `${esc(f.nom)}, ensuite : ${esc(figEx(b.id).nom)}`}</small>${figPoints(b)}</span></button>`).join("")}</div>`;
}

/* ---------- Dans le suivi : les records sans charge ---------- */
function libreRecords() {
  const m = new Map();
  for (const r of [...getHistory()].sort((a, b) => a.date - b.date)) for (const ex of r.exercises || []) {
    const def = figEx(ex.exId); if (!def || def.materiel !== "poids-du-corps") continue; const st = estStatique(ex); let v = 0;
    for (const s of ex.sets || []) if (s && !s.tour && !s.poids) v = Math.max(v, (st ? s.secondes : s.reps) || 0); if (!v) continue;
    const e = m.get(ex.exId) || m.set(ex.exId, { id: ex.exId, nom: def.nom, st, best: 0, points: [] }).get(ex.exId); e.points.push({ date: r.date, poids: v }); e.best = Math.max(e.best, v);
  }
  return [...m.values()].sort((a, b) => b.points.length - a.points.length || b.best - a.best);
}
function svLibreHtml() {
  const l = libreRecords().slice(0, 6); if (!l.length) return ""; const m = figMeilleurs(), f = FIGURES.map(f => ({ f, e: figEtat(f, m) })).filter(x => x.e.vu && !x.e.fait).sort((a, b) => b.e.vu - a.e.vu || b.e.n - a.e.n)[0];
  return `<section class="sv-zone sv-libre" aria-label="Poids du corps">
    <div class="sv-titre"><h2>Poids du corps</h2><button type="button" class="sv-lien" data-fg="ouvrir">Figures</button></div>
    <ul>${l.map(e => `<li><button type="button" data-lib="${esc(e.id)}"><span>${esc(e.nom)}</span>${sparkline(e.points, 90, 28) || "<i></i>"}<b>${e.st ? fmtSec(e.best) : `${e.best} <small>rép.</small>`}</b></button></li>`).join("")}</ul>
    ${f ? `<button type="button" class="fg-suite" data-fg="voir" data-id="${f.f.id}">${figDessin(f.e.id)}<span class="fg-mot"><strong>${esc(f.f.nom)}</strong><small>${esc(figEx(f.e.id).nom)}, objectif ${figBut(f.e.id, f.e.but)}</small>${figPoints(f.e)}</span>${icon("chevron-right")}</button>` : ""}</section>`;
}
document.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("[data-lib]"); if (b) openExercise(b.dataset.lib); });

/* ---------- Dans un programme « barres de rue » : chaque séance commence par une figure, à l'étape où tu en es ---------- */
function figuresDuJour(jour, niveau, rang) {
  const deb = niveau === "debutant", T = deb ? ["premiere-traction"] : ["muscle-up", "front-lever"], P = deb ? ["premiere-pompe"] : ["equilibre", "planche"], J = ["pistol"];
  const choix = { push: P, pull: T, legs: J, lower: J, upper: [...T, ...P] }[jour] || [T[0], P[0], J[0], T.at(-1)], f = FIGURES.find(x => x.id === choix[rang % choix.length]), e = figEtat(f), [n, reps] = figCible(e.id, e.but).split(" × ");
  return { ex: figEx(e.id), series: +n, reps };
}
