/* =========================================================
   Cisele — séries en pourcentages, semaine par semaine
   Les programmes de force les plus suivis (5/3/1, Texas, Madcow, nSuns…) ne donnent pas une fourchette mais une
   charge par série, qui change chaque semaine. Une ligne de programme peut porter le nom d'une vague (`onde`) :
   la séance calcule alors chaque série à partir du max d'entraînement, soit 90 % de ce qu'on soulèverait une fois.
   Ce max se donne au départ (un poids, un nombre de répétitions), se corrige à tout moment, et monte ou descend
   tout seul en fin de séance selon la règle du programme.
   « 5*50x10 » : cinq séries de dix à 50 % ; « 85x5+ » : cinq ou plus ; « 0x4 » : quatre répétitions, sans charge.
   fin : semaines où le max bouge ; plus : [haut du corps, bas du corps] en kg ; fois : multiplicateur ; ouvert : selon
   les répétitions en plus ; de : le max d'un autre exercice ; auto : le max lu dans les dernières séances.
   ========================================================= */
const MAX_CLE = "gymcoach.maxTravail";                                    // { exId: { m: kg, d: date } }
const ONDES = {
  "531": { t: "5/3/1+", s: ["65x5 75x5 85x5+", "70x3 80x3 90x3+", "75x5 85x3 95x1+", "40x5 50x5 60x5"], fin: [2], plus: [2.5, 5] },
  "531bbb": { t: "5/3/1+ puis 10", s: ["65x5 75x5 85x5+ 5*50x10", "70x3 80x3 90x3+ 5*50x10", "75x5 85x3 95x1+ 5*50x10", "40x5 50x5 60x5"], fin: [2], plus: [2.5, 5] },
  "531fsl": { t: "5/3/1+ puis 5", s: ["65x5 75x5 85x5+ 5*65x5", "70x3 80x3 90x3+ 5*70x5", "75x5 85x3 95x1+ 5*75x5", "65x5 75x5 85x5+ 5*65x5", "70x3 80x3 90x3+ 5*70x5", "75x5 85x3 95x1+ 5*75x5", "40x5 50x5 60x5"], fin: [2, 5], plus: [2.5, 5] },
  "texas-volume": { t: "5", s: ["5*83x5"] },
  "texas-leger": { t: "5", s: ["2*66x5"] },
  "texas-record": { t: "5+", s: ["92x5+"], fin: [0], plus: [2.5, 2.5] },
  "rampe": { t: "5", s: ["45x5 56x5 68x5 79x5 90x5"] },
  "rampe-legere": { t: "5", s: ["45x5 56x5 68x5 68x5"] },
  "rampe-quatre": { t: "5", s: ["50x5 63x5 77x5 90x5"], fin: [0], fois: 1.025 },
  "rampe-record": { t: "5, 3 puis 8", s: ["45x5 56x5 68x5 79x5 92.25x3 68x8"], fin: [0], fois: 1.025 },
  "ns-force": { t: "5/3/1+ puis 5", s: ["75x5 85x3 95x1+ 90x3 85x5 80x3 75x5 70x3 65x5+"], fin: [0], ouvert: true },
  "ns-squat": { t: "5/3/1+ puis 5", s: ["75x5 85x3 95x1+ 90x3 85x3 80x3 75x5 70x5 65x5+"], fin: [0], ouvert: true },
  "ns-terre": { t: "5/3/1+ puis 3", s: ["75x5 85x3 95x1+ 90x3 85x3 80x3 75x3 70x3 65x3+"], fin: [0], ouvert: true },
  "ns-volume": { t: "8 à 4", s: ["65x8 75x6 85x4 85x4 85x4 80x5 75x6 70x7 65x8+"] },
  "ns-epaules": { t: "3 à 8", s: ["50x6 60x5 70x3 70x5 70x7 70x4 70x6 70x8"], fin: [0], plus: [1.25, 1.25] },
  "ns-sumo": { t: "3 à 8", s: ["50x5 60x5 70x3 70x5 70x7 70x4 70x6 70x8"], de: "souleve-de-terre" },
  "ns-serre": { t: "3 à 8", s: ["40x6 50x5 60x3 60x5 60x7 60x4 60x6 60x8"], de: "developpe-couche-barre" },
  "ns-front": { t: "3 à 8", s: ["35x5 45x5 55x3 55x5 55x7 55x4 55x6 55x8"], de: "squat-barre" },
  "vagues": { t: "10, 8, 5, 3", s: ["4*60x10 60x10+", "55x5 62.5x5 2*67.5x10 67.5x10+", "50x5 60x3 70x1 75x10+", "40x5 50x5 60x5",
    "4*65x8 65x8+", "60x3 67.5x3 2*72.5x8 72.5x8+", "50x5 60x3 70x2 75x1 80x8+", "40x5 50x5 60x5",
    "5*70x5 70x5+", "65x2 72.5x2 3*77.5x5 77.5x5+", "50x5 60x3 70x2 75x1 80x1 85x5+", "40x5 50x5 60x5",
    "6*75x3 75x3+", "70x1 77.5x1 4*82.5x3 82.5x3+", "50x5 60x3 70x2 75x1 80x1 85x1 90x3+", "40x5 50x5 60x5"], fin: [2, 6, 10, 14], plus: [2.5, 5], ouvert: true },
  "operateur": { t: "5, 3 ou 2", s: ["4*70x5", "4*80x5", "4*90x3", "4*75x5", "4*85x3", "4*95x2"], fin: [5], plus: [2.5, 5] },
  "operateur-terre": { t: "5, 3 ou 2", s: ["2*70x5", "2*80x5", "2*90x3", "2*75x5", "2*85x3", "2*95x2"], fin: [5], plus: [2.5, 5] },
  "ondule-volume": { t: "8", s: ["4*78x8"] },
  "ondule-vitesse": { t: "2", s: ["5*88x2"] },
  "ondule-force": { t: "4+", s: ["2*94x4 94x4+"], fin: [0], ouvert: true },
  "vitesse": { t: "3", s: ["6*70x3"], auto: true },
  "pyramide": { t: "1 à 4 à 1", s: ["0x1 0x2 0x3 0x4 0x3 0x2 0x1"] }
};
const ondeDe = k => typeof k === "string" && Object.hasOwn(ONDES, k) ? ONDES[k] : null;
const ondeLit = t => t.split(" ").flatMap(x => { const m = /^(?:(\d+)\*)?([\d.]+)x(\d+)(\+?)$/.exec(x); return Array.from({ length: +(m[1] || 1) }, () => ({ pc: +m[2], r: +m[3], plus: !!m[4] })); });
/* « 5/3/1+ », « 5 » quand toutes les séries se ressemblent, « 1 à 8 » quand elles changent trop pour tout écrire. */
const ondeReps = l => { const s = l.map(x => x.r + (x.plus ? "+" : "")).filter((x, i, a) => x !== a[i - 1]), r = l.map(x => x.r); return s.length > 4 ? `${Math.min(...r)} à ${Math.max(...r)}` : s.join("/"); };
const ondeLourd = l => Math.max(...l.map(x => x.pc));
const ondeLegere = o => l => o.s.length > 1 && ondeLourd(l) <= 60 && !l.some(x => x.plus);

/* ---------- Le max d'entraînement ---------- */
const maxLire = () => { const o = loadJSON(MAX_CLE, null); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; };
const maxDe = id => { const v = maxLire()[id]; return v && v.m > 0 ? v.m : null; };
function maxPose(id, kg) { if (kg > 0) saveJSON(MAX_CLE, { ...maxLire(), [id]: { m: versKg(Math.round(versAff(kg) * 2) / 2), d: Date.now() } }); }
const maxEstime = (p, r) => r <= 1 ? p : p * (1 + r / 30);                 // Epley, comme partout dans l'app
const maxSeries = l => Math.max(0, ...(l || []).filter(s => s && s.poids > 0 && s.reps > 0 && s.reps <= 12).map(s => maxEstime(s.poids, s.reps)));
/* La meilleure série des dernières semaines, au plus proche de ce que la personne vaut aujourd'hui. */
function maxVu(id, jours = 70) {
  const h = getHistory().filter(r => !r.deload), de = Date.now() - jours * 864e5; let v = null;
  for (const r of h) if (r.date >= de) for (const e of r.exercises || []) if (e.exId === id) for (const s of e.sets || []) { const m = maxSeries([s]); if (m > (v ? v.max : 0)) v = { max: m, poids: s.poids, reps: s.reps }; }
  return v;
}
const ondeBas = ex => LOWER_BODY.has(ex.groupe) || /^souleve/.test(ex.exId) ? 1 : 0;
/* Arrondi à ce qu'on peut vraiment charger, jamais sous la barre à vide. */
function ondePoids(max, pc, id) {
  const pas = enLb() ? 5 : 2.5, f = allExercisesForUI().find(e => e.id === id), v = Math.round(versAff(max * pc / 100) / pas) * pas;
  return versKg(Math.max(v, f && f.materiel === "barre" ? poidsBarre(id) : pas));
}

/* ---------- Dans la séance ---------- */
const ondeDuJour = (h, id, onde, numero, prog) => h.filter(r => r.programId === prog && Number((/^Séance (\d+)/.exec(r.nom || "") || [])[1]) === numero && (r.exercises || []).some(e => e.exId === id && e.onde === onde));
function ondePose(ex, onde, numero, prog) {
  const o = ondeDe(onde); if (!o) return ex;
  ex.onde = onde; ex.semaine = o.s.length < 2 ? 0 : ondeDuJour(getHistory(), ex.exId, onde, numero, prog).length % o.s.length;
  return ondeCalcule(ex);
}
function ondeCalcule(ex) {
  const o = ONDES[ex.onde], base = o.de || ex.exId, l = ondeLit(o.s[ex.semaine]), vu = o.auto && maxVu(base), m = o.auto ? vu && vu.max * .9 : maxDe(base);
  ex.max = m || null; ex.memoDepart = []; delete ex.estime;
  ex.paliers = l.map(x => ({ r: x.r, pc: x.pc, ...(x.plus ? { plus: 1 } : {}), p: m && x.pc ? ondePoids(m, x.pc, ex.exId) : null }));
  ex.target = `${l.length} × ${ondeReps(l)}`; return ex;
}
const palierDe = (ex, n) => ex.paliers && !ex.typeProchaine && ex.paliers[n] || null;
const palierTexte = p => `${p.p ? fmtPoids(p.p) + " × " : ""}${p.r}${p.plus ? "+" : ""}${p.p ? "" : p.r > 1 ? " répétitions" : " répétition"}`;
const ondeSansMax = ex => !ex.max && ex.paliers.some(p => p.pc) && !ONDES[ex.onde].auto;
function ondeConseilHtml(ex, i) {
  const o = ONDES[ex.onde], l = ondeLit(o.s[ex.semaine]), bouton = (t, plein) => `<div class="cy-actions"><button type="button" class="btn ${plein ? "btn-primary" : "btn-ghost"} btn-sm" data-on="max" data-i="${i}">${t}</button></div>`;
  const bloc = (ic, t, b = "") => `<div class="progress-hint cy-conseil">${icon(ic)}<div><p>${t}</p>${b}</div></div>`;
  if (!l.some(x => x.pc)) return "";
  if (o.auto) return bloc("bolt", ex.max ? "Séries rapides : la charge est légère exprès. Descends sous contrôle, remonte le plus vite possible." : "Séries rapides : prends environ les deux tiers de ta charge de force, et remonte le plus vite possible.");
  if (ondeSansMax(ex)) return bloc("trend", "Ce programme calcule chaque série à partir de ce que tu sais soulever. Donne une série récente, Cisele fait le reste.", bouton("Donner mon repère", true));
  const ou = o.s.length > 1 ? `Semaine ${ex.semaine + 1} sur ${o.s.length}${ondeLegere(o)(l) ? ", légère exprès" : ""}. ` : "";
  return bloc("trend", `${ou}Max d'entraînement : <strong>${fmtPoids(ex.max)}</strong>.${l.some(x => x.plus) ? " Sur la série marquée +, continue tant que le geste reste propre." : ""}`, exerciseProgress(ex).fini ? "" : bouton("Corriger mon max"));
}

/* ---------- Fin de séance : le max suit la règle du programme ---------- */
/* Une série lourde pas faite, trop courte ou allégée : la semaine est manquée. */
const ondeManque = ex => !!ex.max && ex.paliers.some((p, k) => { const s = ex.sets[k]; return p.pc === ondeLourd(ex.paliers) && !(s && s.reps >= p.r && (s.poids || 0) >= p.p * .97); });
function ondeMonte(max, kg) { return versKg(versAff(max) + (enLb() ? kg * 2 : kg)); }
/* Répétitions faites au-delà du minimum sur la série ouverte la plus lourde. */
function ondeEnPlus(ex) { let k = -1; ex.paliers.forEach((p, i) => { if (p.plus && (k < 0 || p.pc > ex.paliers[k].pc)) k = i; }); const s = k >= 0 && ex.sets[k]; return s ? s.reps - ex.paliers[k].r : -1; }
function ondeBilan(numero, exercices, prog) {
  const out = [], h = getHistory();
  for (const ex of exercices) {
    const o = ondeDe(ex.onde); if (!o || o.auto || !ex.sets.length || !ex.paliers.some(p => p.pc)) continue;
    const base = o.de || ex.exId, dit = a => { if (out.some(x => x.id === base)) return; maxPose(base, a); out.push({ id: base, nom: o.de ? (allExercisesForUI().find(e => e.id === base) || ex).nom : ex.nom, de: ex.max, a: maxDe(base) }); };
    if (!ex.max) { const m = o.de ? 0 : maxSeries(ex.sets); if (m && !maxDe(base)) dit(m * .9); continue; }
    if (!o.fin || !o.fin.includes(ex.semaine)) continue;
    const jours = prog ? prog.days.filter(d => d.exercices.some(l => l.exercice.id === ex.exId && l.onde === ex.onde)).map(d => d.numero) : [];
    if (jours.length && Math.max(...jours) !== numero) continue;            // le même exercice revient plus tard dans la semaine
    const b = ondeBas(ex), rate = ondeManque(ex), avant = o.fin[o.fin.indexOf(ex.semaine) - 1] ?? -1, n = Math.max(1, (ex.semaine - avant) * Math.max(1, jours.length) - 1);
    const vus = h.filter(r => r.programId === (prog && prog.id)).flatMap(r => (r.exercises || []).filter(e => e.exId === ex.exId && e.onde === ex.onde)).slice(0, n), rates = vus.filter(e => e.manque).length;
    if (o.s.length > 1 ? rate || rates : rate && rates) { dit(ondeMonte(ex.max * .9, 0)); continue; }                                      // cycle manqué, ou deux semaines de suite
    if (rate) { dit(ex.max); continue; }
    const en = ondeEnPlus(ex);
    dit(o.fois ? ex.max * o.fois : !o.ouvert ? ondeMonte(ex.max, o.plus[b]) : o.plus ? ondeMonte(ex.max, o.plus[b] * Math.min(3, Math.max(1, Math.ceil(en / 3)))) : ondeMonte(ex.max, en < 1 ? 0 : en < 3 ? 2.5 : en < 5 ? [2.5, 5][b] : [5, 7.5][b]));
  }
  return out;
}
const ondeBilanHtml = r => !(r.maxs || []).length ? "" : `<div class="card on-bilan"><p class="chrono-label">Tes charges pour la suite</p><ul>${r.maxs.map(x => `<li>${icon(!x.de || x.a > x.de ? "arrow-up" : x.a < x.de ? "arrow-down" : "pause")}<span><strong>${esc(x.nom)}</strong>${
  !x.de ? `Max d'entraînement trouvé : ${fmtPoids(x.a)}.` : x.a > x.de ? `Ton max d'entraînement passe de ${fmtPoids(x.de)} à ${fmtPoids(x.a)}.` : x.a < x.de ? `Séries lourdes manquées : on repart de ${fmtPoids(x.a)}, c'est prévu.` : `Tu restes à ${fmtPoids(x.a)} pour cette fois.`}</span></li>`).join("")}</ul></div>`;

/* ---------- La fenêtre : donner ses repères ---------- */
const ondeBases = pr => [...new Set((pr && pr.days || []).flatMap(d => d.exercices).map(l => { const o = ondeDe(l.onde); return o && !o.auto && /[1-9][\d.]*x/.test(o.s[0]) ? o.de || l.exercice.id : null; }).filter(Boolean))];
function maxOuvrir(ids, seul, nom) {
  const tous = allExercisesForUI(), l = ids.map(id => tous.find(e => e.id === id)).filter(Boolean); if (!l.length) return;
  document.getElementById("modal-content").innerHTML = `<div class="modal-header"><div><h2>${seul ? "Ton repère" : "Tes repères"}</h2><p class="day-focus">${nom ? `« ${esc(nom)} » est ton programme. ` : ""}Donne une série dure et propre que tu sais faire aujourd'hui. Vise plutôt un peu trop léger.</p></div></div>
    <form id="on-form" autocomplete="off">${l.map(e => { const m = maxDe(e.id), v = maxVu(e.id), p = v && (!m || seul) ? v : null; return `<fieldset class="on-ligne" data-ex="${esc(e.id)}"><legend>${esc(e.nom)}</legend>
      <label><input type="text" inputmode="decimal" name="p" maxlength="6" value="${p ? fmtNb(versAff(p.poids)) : ""}" placeholder="${m ? fmtNb(Math.round(versAff(m / .9 / maxEstime(1, 5)))) : "?"}" aria-label="Poids, ${esc(e.nom)}"><span>${uPoids()}</span></label><b aria-hidden="true">×</b>
      <label><input type="text" inputmode="numeric" name="r" maxlength="2" value="${p ? p.reps : 5}" aria-label="Répétitions, ${esc(e.nom)}"><span>reps</span></label><output></output></fieldset>`; }).join("")}
      <p class="part-etat" id="on-etat" role="status"></p>
      <button type="submit" class="btn btn-primary part-large">Calculer mes charges</button><button type="button" class="btn btn-ghost part-large" data-on="fermer">Plus tard</button></form>
    <p class="cy-note">Le max d'entraînement vaut 90 % de ton max estimé : la marge fait partie de la méthode.</p>`;
  document.querySelectorAll("#on-form .on-ligne").forEach(maxLit); openSheet(); applySheetSnap("full");
}
function maxLit(f) {
  const n = k => parseFloat(String(f.querySelector(`[name="${k}"]`).value).replace(",", ".")), p = n("p"), r = n("r"), ok = p > 0 && p < 1500 && r >= 1 && r <= 12, m = ok ? maxEstime(versKg(p), r) * .9 : null, deja = maxDe(f.dataset.ex);
  f.querySelector("output").textContent = m ? `Max d'entraînement : ${fmtPoids(Math.round(m * 2) / 2)}` : r > 12 && p > 0 ? "12 répétitions au plus" : deja ? `Aujourd'hui : ${fmtPoids(deja)}` : ""; return m;
}
document.addEventListener("input", e => { const f = e.target.closest && e.target.closest("#on-form .on-ligne"); if (f) maxLit(f); });
document.addEventListener("submit", e => {
  if (e.target.id !== "on-form") return; e.preventDefault(); let n = 0;
  e.target.querySelectorAll(".on-ligne").forEach(f => { const m = maxLit(f); if (m) { maxPose(f.dataset.ex, m); n++; } });
  if (!n) { document.getElementById("on-etat").textContent = "Donne au moins une série."; return; }
  closeSheet();
  if (typeof live !== "undefined" && live) { live.exercises.forEach(x => { if (x.onde && !x.sets.length) { ondeCalcule(x); const s = saisieDe(x); for (const k in s) if (/:(poids|reps)$/.test(k)) delete s[k]; } }); saveLive(); renderLiveExercises(); }
  toast(n > 1 ? `${n} repères notés. Tes charges sont calculées.` : "Repère noté. Tes charges sont calculées.", 3000);
});
document.addEventListener("click", e => {
  const x = e.target.closest && e.target.closest("[data-on]"); if (!x) return;
  if (x.dataset.on === "fermer") closeSheet();
  else if (x.dataset.on === "max" && live) { const ex = live.exercises[+x.dataset.i]; if (ex && ex.onde) maxOuvrir([ONDES[ex.onde].de || ex.exId], true); }
});

/* ---------- La fiche d'un programme : ce qui change d'une semaine à l'autre ---------- */
const ondePhrase = l => { const out = []; for (const x of l) { const t = `${x.r}${x.plus ? "+" : ""}`, d = out.at(-1); if (d && d.t === t && d.pc === x.pc) d.n++; else out.push({ n: 1, t, pc: x.pc }); } return out.map(x => `<span>${x.n > 1 ? x.n + " × " : ""}${x.t}${x.pc ? ` à ${fmtNb(x.pc)} %` : ""}</span>`).join(""); };
function ondeSemainesHtml(pr) {
  const vus = new Map(); for (const d of pr.days) for (const l of d.exercices) if (ondeDe(l.onde)) { if (!vus.has(l.onde)) vus.set(l.onde, []); const n = vus.get(l.onde); if (!n.includes(l.exercice.nom)) n.push(l.exercice.nom); }
  return [...vus].map(([k, noms]) => `<section class="on-table"><h4>${esc(noms.join(", "))}</h4><ol${ONDES[k].s.length < 2 ? ` class="une"` : ""}>${ONDES[k].s.map((s, i) => `<li>${ONDES[k].s.length > 1 ? `<b>S${i + 1}</b>` : ""}<p>${ondePhrase(ondeLit(s))}</p></li>`).join("")}</ol></section>`).join("");
}
