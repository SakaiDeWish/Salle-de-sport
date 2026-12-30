/* =========================================================
   Cisele — les défis
   Trois rythmes : la semaine (quatre petits, différents d'une semaine à l'autre), le mois (trois, à trois paliers), et de temps
   en temps un grand défi, qu'on choisit de relever. Tout est réglé sur ce que tu fais d'habitude, jamais très au-dessus :
   un défi donne envie de venir, il ne pousse pas à trop en faire. Rien n'est tiré au hasard : même semaine, mêmes défis.
   ========================================================= */
const DEFIS_CLE = "gymcoach.defis", DEFIS_MOIS_CLE = "gymcoach.defisMois", GRAND_CLE = "gymcoach.grandDefi", DEFIS_FAITS_CLE = "gymcoach.defisFaits";
const DEFI_GAIN = 2, DEFI_PALIERS = [3, 5, 8], GRAND_GAIN = 15, JOUR = 864e5;
const dfNb = v => Math.round(v).toLocaleString("fr-FR");
const dfPl = (n, un, des = un + "s") => `${dfNb(n)} ${n > 1 ? des : un}`;
const dfPoids = v => fmtPoids(v, true);
const dfHeures = v => { const m = Math.round(v / 6e4); return m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + String(m % 60).padStart(2, "0") : ""); };
const dfSeries = (r, g) => (r.exercises || []).filter(e => !g || g.includes(e.groupe)).reduce((n, e) => n + (e.sets || []).length, 0);
const dfTotal = (l, f) => l.reduce((s, r) => s + f(r), 0);
const DF_JAMBES = ["quadriceps", "ischios-fessiers", "mollets"], DF_CENTRE = ["abdos", "lombaires"];

/* ---------- Ce qu'on sait mesurer sur une période : l = ses séances, a et b = ses bornes ---------- */
const DF_MESURE = {
  seances: l => l.length,
  series: l => dfTotal(l, r => r.nbSeries || 0),
  volume: l => dfTotal(l, r => r.volume || 0),
  temps: l => dfTotal(l, r => r.dureeMs || 0),
  reps: l => dfTotal(l, r => (r.exercises || []).reduce((n, e) => n + (e.sets || []).reduce((s, x) => s + (x.reps || 0), 0), 0)),
  dos: l => dfTotal(l, r => dfSeries(r, ["dos"])),
  muscles: l => { const s = new Set(); for (const r of l) for (const e of r.exercises || []) if (e.groupe in VOLUME_REPERES && (e.sets || []).length) s.add(e.groupe); return s.size; },
  jambes: l => l.filter(r => dfSeries(r, DF_JAMBES) > 0).length,
  centre: l => dfTotal(l, r => dfSeries(r, DF_CENTRE)),
  ressenti: l => l.filter(r => r.rpe).length,
  records: (l, a, b) => dfRecords(a, b),
  nouveau: (l, a) => { const vus = new Set(); for (const r of getHistory()) if (r.date < a) for (const e of r.exercises || []) vus.add(e.exId); const n = new Set(); for (const r of l) for (const e of r.exercises || []) if (!vus.has(e.exId)) n.add(e.exId); return n.size; },
  complets: l => { const n = {}; for (const r of l) for (const e of r.exercises || []) if (e.groupe in VOLUME_REPERES) n[e.groupe] = (n[e.groupe] || 0) + (e.sets || []).length; return Object.values(n).filter(x => x >= 10).length; },
  semaines: (l, a, b) => { const gs = goalStatus(); let n = 0; for (let k = weekKey(a); k < b; k = semaineSuivante(k)) if (k >= a - 6 * JOUR && gs.tenue(k)) n++; return n; },
  filantes: () => filantesSemaine()
};
/* Exercices dont la meilleure charge a été battue dans la période (une première fois n'est pas un record). */
function dfRecords(a, b) {
  const max = new Map(), battus = new Set();
  for (const r of getHistory().slice().sort((x, y) => x.date - y.date)) for (const e of r.exercises || []) {
    const m = Math.max(0, ...(e.sets || []).filter(s => s.reps).map(s => s.poids || 0)); if (!m) continue;
    const cle = exoCle(e), av = max.get(cle); if (av && m > av && r.date >= a && r.date < b) battus.add(cle);
    if (!av || m > av) max.set(cle, m);
  }
  return battus.size;
}
const dfEntre = (a, b) => getHistory().filter(r => r.date >= a && r.date < b);
const dfVal = (type, a, b) => DF_MESURE[type](dfEntre(a, b), a, b);
/* Un chiffre rond, à la bonne échelle : 4 317 → 4 300, 38 240 → 38 000. */
const dfRond = v => { const p = v < 20 ? 1 : v < 200 ? 5 : v < 2000 ? 50 : v < 20000 ? 500 : v < 200000 ? 1000 : 5000; return Math.max(p, Math.round(v / p) * p); };

/* ---------- 1. La semaine : les séances toujours, puis trois familles qui tournent ---------- */
const DF_NUMERO = () => Math.round(weekKey(Date.now()) / 6048e5);
function defisDeLaSemaine() {
  const a = weekKey(Date.now()), b = semaineSuivante(a), n = DF_NUMERO(), but = getWeeklyGoal() || 3, prec = [];
  for (let k = semainePrecedente(a), i = 0; i < 4; i++, k = semainePrecedente(k)) if (dfEntre(k, semaineSuivante(k)).length) prec.push([k, semaineSuivante(k)]);
  const moy = (t, defaut, plus = 1) => prec.length ? prec.reduce((s, [x, y]) => s + dfVal(t, x, y), 0) / prec.length * plus : defaut;
  const travail = [
    () => { const c = dfRond(moy("volume", 1700 * but, 1.05)); return { id: "volume", nom: `${dfPoids(c)} soulevés`, cible: c, dit: dfPoids }; },
    () => { const c = Math.max(6, dfRond(moy("series", 5 * but))); return { id: "series", nom: `${dfNb(c)} séries`, cible: c }; },
    () => { const c = dfRond(moy("reps", 50 * but, 1.03)); return { id: "reps", nom: `${dfNb(c)} répétitions`, cible: c }; },
    () => { const c = Math.max(30, Math.round(moy("temps", 40 * 6e4 * but) / 9e5) * 15) * 6e4; return { id: "temps", nom: `${dfHeures(c)} à la salle`, cible: c, dit: dfHeures }; }];
  const facon = [
    () => { const c = Math.min(8, Math.max(5, but + 3)); return { id: "muscles", nom: `${c} muscles différents`, cible: c }; },
    () => ({ id: "jambes", nom: but > 2 ? "Les jambes deux fois" : "Une séance avec les jambes", cible: but > 2 ? 2 : 1 }),
    () => ({ id: "centre", nom: "8 séries d'abdos ou de lombaires", cible: 8 }),
    () => ({ id: "dos", nom: "10 séries pour le dos", cible: 10 })];
  const plaisir = [
    () => ({ id: "records", nom: "Battre un record", cible: 1 }),
    () => ({ id: "filantes", nom: "2 étoiles filantes, à toucher sur l'accueil", cible: 2 }),
    () => ({ id: "nouveau", nom: "Essayer un nouvel exercice", cible: 1 }),
    () => ({ id: "ressenti", nom: `Noter ton ressenti ${Math.min(2, but)} fois`, cible: Math.min(2, but) }),
    () => ({ id: "filantes", nom: "2 étoiles filantes, à toucher sur l'accueil", cible: 2 })];
  const vieux = getHistory().some(r => r.date < a);                            // la première semaine : ni record ni « nouvel » exercice possibles
  let p = plaisir[n % plaisir.length](); if (!vieux && (p.id === "records" || p.id === "nouveau")) p = plaisir[1]();
  return [{ id: "seances", nom: dfPl(but, "séance"), cible: but }, travail[n % travail.length](), facon[Math.floor(n / 2 + n) % facon.length](), p].map(d => ({ ...d, val: dfVal(d.id, a, b) }));
}
function defisReclames() {
  const o = loadJSON(DEFIS_CLE, null); return o && o.cle === cleSemaine() && Array.isArray(o.ids) ? o.ids : [];
}

/* ---------- 2. Le mois : trois défis à trois paliers, posés sur les mois d'avant ---------- */
const dfMois = (d = new Date(), k = 0) => +new Date(d.getFullYear(), d.getMonth() + k, 1);
const dfMoisCle = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
function defisDuMois() {
  const now = new Date(), a = dfMois(now), b = dfMois(now, 1), num = now.getFullYear() * 12 + now.getMonth(), but = getWeeklyGoal() || 3, pris = dfMoisPris(), prec = [];
  for (let i = 1; i <= 3; i++) if (dfEntre(dfMois(now, -i), dfMois(now, 1 - i)).length >= 4) prec.push([dfMois(now, -i), dfMois(now, 1 - i)]);
  const base = (t, defaut) => prec.length ? prec.reduce((s, [x, y]) => s + dfVal(t, x, y), 0) / prec.length : defaut;
  const paliers = (v, min = 1) => { const p = [.5, .8, 1.05].map(k => Math.max(min, dfRond(v * k))); for (let i = 1; i < 3; i++) if (p[i] <= p[i - 1]) p[i] = p[i - 1] + 1; return p; };
  const S = { id: "seances", nom: "Séances", p: paliers(Math.max(4, base("seances", but * 4.3))) };
  const A = [() => ({ id: "volume", nom: "Poids soulevé", p: paliers(base("volume", but * 4.3 * 1700)), dit: dfPoids }), () => ({ id: "temps", nom: "Temps à la salle", p: paliers(base("temps", but * 4.3 * 24e5) / 36e5).map(h => h * 36e5), dit: dfHeures }),
    () => ({ id: "reps", nom: "Répétitions", p: paliers(base("reps", but * 4.3 * 50)) }), () => ({ id: "series", nom: "Séries", p: paliers(base("series", but * 4.3 * 5)) })];
  const B = [() => ({ id: "records", nom: "Records battus", p: [1, 3, 5] }), () => ({ id: "semaines", nom: "Semaines tenues", p: [1, 2, 4] }), () => ({ id: "complets", nom: "Muscles à 10 séries", p: [3, 6, 9] }), () => ({ id: "jambes", nom: "Séances avec les jambes", p: [2, 4, 6] })];
  return [S, A[num % A.length](), B[num % B.length]()].map(d => ({ ...d, val: dfVal(d.id, a, b), pris: pris[d.id] || 0 }));
}
function dfMoisPris() { const o = loadJSON(DEFIS_MOIS_CLE, null); return o && o.cle === dfMoisCle() && o.pris ? o.pris : {}; }

/* ---------- 3. Le grand défi : proposé, jamais imposé ---------- */
const DF_MASSES = [[6000, "Un éléphant d'Afrique"], [12000, "Un bus"], [30000, "Une baleine à bosse"], [42000, "Un avion de ligne vide"], [78000, "Une navette spatiale"], [120000, "Une baleine bleue"], [225000, "La statue de la Liberté"]];
function grandsPossibles() {
  const h30 = dfEntre(Date.now() - 30 * JOUR, Date.now()), V = DF_MESURE.volume(h30), T = DF_MESURE.temps(h30), R = DF_MESURE.reps(h30), but = getWeeklyGoal() || 3, out = [];
  if (h30.length < 4) return out;
  for (const [kg, nom] of DF_MASSES.filter(m => m[0] <= V * 1.1 && m[0] >= V * .3).slice(-2).reverse()) out.push({ id: "masse-" + kg, type: "volume", nom, quoi: `Soulève son poids, ${dfNb(kg / 1000)} tonnes, en 30 jours.`, cible: kg, jours: 30 });
  out.push({ id: "pleines", type: "semaines", nom: "Quatre semaines pleines", quoi: `${dfPl(but, "séance")} par semaine, quatre fois en cinq semaines.`, cible: 4, jours: 35 });
  out.push({ id: "tour", type: "complets", nom: "Le tour du corps", quoi: "Dix séries pour chacun de tes dix muscles, en 30 jours.", cible: 10, jours: 30 });
  if (computePRs().length >= 4) out.push({ id: "records", type: "records", nom: "Le triplé", quoi: "Un record sur trois exercices différents, en 21 jours.", cible: 3, jours: 21 });
  const h = Math.max(4, Math.round(T / 36e5)); out.push({ id: "marathon", type: "temps", nom: "Le marathon", quoi: `${h} heures à la salle en 30 jours.`, cible: h * 36e5, jours: 30 });
  const m = dfRond(R * .5); if (m >= 200) out.push({ id: "mille", type: "reps", nom: `${dfNb(m)} répétitions`, quoi: "Toutes comptent, en 14 jours.", cible: m, jours: 14 });
  return out;
}
const grandLu = () => { const g = loadJSON(GRAND_CLE, null); return g && typeof g === "object" ? g : {}; };
/* L'état du jour : { etat: "ferme" | "repos" | "offre" | "cours" | "gagne" | "passe", d: le défi, … } */
function grandDefi() {
  const g = grandLu(), now = Date.now();
  if (g.cours) {
    const d = g.cours; let fin = d.debut + d.jours * JOUR;
    for (const p of vacancesPeriodes()) { const x = Math.max(p.debut, d.debut), y = Math.min(p.fin == null ? now : p.fin, now); if (y > x) fin += y - x; }     // les vacances repoussent la fin
    const val = dfVal(d.type, d.debut, fin), part = Math.min(1, val / d.cible);
    return { etat: val >= d.cible ? "gagne" : now >= fin ? "passe" : "cours", d, val, part, reste: Math.max(1, Math.ceil((fin - now) / JOUR)) };
  }
  if (getHistory().length < 4 || goalStatus().vacances) return { etat: "ferme" };
  if (g.repos && now < g.repos) return { etat: "repos", reste: Math.ceil((g.repos - now) / JOUR) };
  const l = grandsPossibles(); if (!l.length) return { etat: "ferme" };
  const l2 = l.length > 1 ? l.filter(x => x.id !== g.dernier) : l;
  return { etat: "offre", d: l2[((g.tour || 0) + Math.floor(DF_NUMERO() / 2)) % l2.length], val: 0, part: 0, autres: l2.length > 1 };
}
const dfDit = (type, v) => type === "volume" ? dfPoids(v) : type === "temps" ? dfHeures(v) : dfNb(v);

/* La pierre du grand défi, vue de dessus : quarante facettes, qui s'allument avec l'avancée. */
const GRANDE_PIERRE = (() => {
  const P = (r, a) => [50 + 46 * r * Math.sin(a * Math.PI / 180), 50 - 46 * r * Math.cos(a * Math.PI / 180)], f = [];
  for (let i = 0; i < 8; i++) {
    const a = i * 45, T = P(.44, a), T2 = P(.44, a + 45), M = P(.7, a + 22.5), M0 = P(.7, a - 22.5), G = P(1, a), G1 = P(1, a + 22.5), G2 = P(1, a + 45);
    f.push([i, [M, G, G1]], [i + .3, [M, G1, G2]], [i + 8, [T, M0, G, M]], [i + 16, [T, T2, M]], [i + 24, [[50, 50], T, T2]]);
  }
  return f.sort((x, y) => x[0] - y[0]).map(([, pts]) => { const c = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]); return { p: pts.map(q => q.map(v => v.toFixed(1)).join(",")).join(" "), o: (.62 + .38 * Math.abs(Math.sin(c[0] * .11 + c[1] * .07))).toFixed(2), m: Math.round(100 - c[0] * .5 - c[1] * .5) }; });
})();
const grandePierre = (part, cls = "") => { const n = Math.round(part * GRANDE_PIERRE.length); return `<svg class="df-pierre ${cls}" viewBox="0 0 100 100" aria-hidden="true">${GRANDE_PIERRE.map((f, i) => `<polygon points="${f.p}" class="${i < n ? "on" : ""}" style="--o:${f.o};--m:${f.m}%;--k:${i}"/>`).join("")}</svg>`; };

/* ---------- Dessin ---------- */
function defiLigneHtml(d, pris) {
  const fini = d.val >= d.cible, dit = d.dit || dfNb;
  return `<li class="defi${pris ? " pris" : fini ? " pret" : ""}" data-defi="${d.id}"><div class="defi-haut"><span class="defi-nom">${d.nom}</span>
      ${pris ? `<span class="defi-etat">${icon("tick")} +${DEFI_GAIN} ★</span>` : fini ? `<button type="button" class="defi-btn" data-df="semaine" data-id="${d.id}">Récupérer +${DEFI_GAIN} ★</button>` : `<span class="defi-etat">${dit(Math.min(d.val, d.cible))} / ${dit(d.cible)}</span>`}</div>
    <div class="defi-barre"><span style="width:${Math.round(Math.min(1, d.val / d.cible) * 100)}%"></span></div></li>`;
}
function defiMoisHtml(d) {
  const dit = d.dit || dfNb, max = d.p[2], suite = d.p.find(x => d.val < x), aPrendre = d.pris < 3 && d.val >= d.p[d.pris];
  return `<li class="df-mois" data-mois="${d.id}"><div class="defi-haut"><span class="defi-nom">${d.nom}</span>${aPrendre ? `<button type="button" class="defi-btn" data-df="mois" data-id="${d.id}">Récupérer +${DEFI_PALIERS[d.pris]} ★</button>`
      : `<span class="defi-etat">${suite ? `<b>${dit(d.val)}</b> / ${dit(suite)}` : `${icon("tick")} ${dit(d.val)}`}</span>`}</div>
    <div class="df-piste" role="img" aria-label="${dit(d.val)}, paliers à ${d.p.map(dit).join(", ")}"><i style="width:${Math.min(100, d.val / max * 100).toFixed(1)}%"></i>${d.p.map((x, i) => `<span class="${d.val >= x ? "on" : ""}${i < d.pris ? " pris" : ""}" style="left:${(x / max * 100).toFixed(1)}%"><b>${i < d.pris ? icon("tick") : `${DEFI_PALIERS[i]}★`}</b><small>${dit(x)}</small></span>`).join("")}</div></li>`;
}
function grandHtml() {
  const g = grandDefi(), d = g.d;
  if (g.etat === "ferme") return `<div class="df-grand">${grandePierre(0)}<h2>Le grand défi</h2><p>${goalStatus().vacances ? "Il t'attend à ton retour de vacances." : "Il s'ouvre après quatre séances dans le mois, réglé sur toi."}</p></div>`;
  if (g.etat === "repos") return `<div class="df-grand">${grandePierre(1, "faite")}<h2>Bien joué</h2><p>Prochain grand défi dans ${dfPl(g.reste, "jour")}.</p></div>`;
  const boutons = { offre: `<button type="button" class="btn btn-primary" data-df="relever">Relever, +${GRAND_GAIN} ★</button>${g.autres ? `<button type="button" class="btn btn-ghost" data-df="autre">Un autre</button>` : ""}`,
    gagne: `<button type="button" class="btn btn-primary" data-df="grand">Récupérer +${GRAND_GAIN} ★</button>`, passe: `<button type="button" class="btn btn-primary" data-df="passe">Voir le suivant</button>`, cours: `<button type="button" class="sv-lien" data-df="abandon">Abandonner</button>` }[g.etat];
  return `<div class="df-grand ${g.etat}">${grandePierre(g.part)}<h2>${esc(d.nom)}</h2><p>${g.etat === "passe" ? `Le temps est écoulé, à ${dfDit(d.type, g.val)} sur ${dfDit(d.type, d.cible)}. Rien n'est perdu.` : g.etat === "gagne" ? "Défi relevé. La pierre est complète." : esc(d.quoi)}</p>
    ${g.etat === "cours" ? `<p class="df-compte"><b>${dfDit(d.type, g.val)}</b> sur ${dfDit(d.type, d.cible)}<span>${dfPl(g.reste, "jour")} ${g.reste > 1 ? "restants" : "restant"}</span></p>` : ""}<div class="df-actes">${boutons}</div></div>`;
}
function renderDefis() {
  const z = document.getElementById("defis-contenu"); if (!z) return;
  const now = new Date(), nomMois = now.toLocaleDateString("fr-FR", { month: "long" }), finMois = Math.ceil((dfMois(now, 1) - now) / JOUR), finSem = Math.ceil((semaineSuivante(weekKey(+now)) - now) / JOUR), pris = defisReclames(), faits = dfFaits();
  z.innerHTML = `<section aria-label="Grand défi">${grandHtml()}</section>
    <section class="df-zone"><div class="sv-titre"><h2>${nomMois.charAt(0).toUpperCase() + nomMois.slice(1)}</h2><span class="df-fin">${dfPl(finMois, "jour")}</span></div><ul class="df-liste">${defisDuMois().map(defiMoisHtml).join("")}</ul></section>
    <section class="df-zone"><div class="sv-titre"><h2>Cette semaine</h2><span class="df-fin">${dfPl(finSem, "jour")}</span></div><ul class="df-liste">${defisDeLaSemaine().map(d => defiLigneHtml(d, pris.includes(d.id))).join("")}</ul></section>
    ${faits.length ? `<section class="df-zone"><div class="sv-titre"><h2>Relevés</h2><span class="df-fin">${faits.length}</span></div><ul class="df-faits">${faits.slice(-8).reverse().map(f => `<li><span>${esc(f.nom)}</span><small>${new Date(f.t).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</small><b>+${f.n} ★</b></li>`).join("")}</ul></section>` : ""}`;
  document.querySelectorAll("#view-defis .op-etoiles-n").forEach(x => { x.textContent = nbEtoiles(); });
}

/* ---------- Sur l'accueil : la semaine, et une ligne pour le grand défi ---------- */
function majDefis() {
  if (document.getElementById("view-defis")?.classList.contains("active")) renderDefis();
  const bloc = document.querySelector(".op-defis"); if (!bloc) return;
  const pris = defisReclames(), g = grandDefi(), attend = defisDuMois().filter(d => d.pris < 3 && d.val >= d.p[d.pris]).length;
  bloc.querySelector(".op-defis-liste").innerHTML = defisDeLaSemaine().map(d => defiLigneHtml(d, pris.includes(d.id))).join("");
  bloc.querySelector(".df-tout").textContent = attend ? `Tout voir, ${attend} à prendre` : "Tout voir";
  const l = bloc.querySelector(".df-ligne"), mot = { offre: "Un grand défi t'attend", cours: g.d && `${dfDit(g.d.type, g.val)} sur ${dfDit(g.d.type, g.d.cible)}, ${dfPl(g.reste, "jour")}`, gagne: "Relevé ! Récupère tes étoiles", passe: "Temps écoulé" }[g.etat];
  l.hidden = !mot; if (mot) l.innerHTML = `${grandePierre(g.part)}<span><strong>${esc(g.d.nom)}</strong><small>${mot}</small></span>${icon("chevron-right")}`;
}
function monteDefis() {
  const place = document.querySelector("#home-content [data-defis]");                    // là où l'accueil personnalisé les veut, ou nulle part
  if (!place || place.querySelector(".op-defis")) return;
  const b = document.createElement("div"); b.className = "op-defis";
  b.innerHTML = `<div class="op-const-tete"><span class="op-k">Défis</span><button type="button" class="op-atelier-btn" id="op-atelier-btn">${icon("gem")} Atelier</button></div>
    <button type="button" class="df-ligne" data-df="page" hidden></button><ul class="op-defis-liste"></ul><button type="button" class="sv-lien df-tout" data-df="page">Tout voir</button>`;
  place.appendChild(b);
  b.querySelector("#op-atelier-btn").addEventListener("click", ouvrirAtelier);
}
function ouvrirDefis() { if (typeof closeSheet === "function") closeSheet(); renderDefis(); activateView("defis"); }

/* ---------- Gagner ---------- */
const dfFaits = () => { const l = loadJSON(DEFIS_FAITS_CLE, []); return Array.isArray(l) ? l : []; };
function dfGagne(btn, n, nom, grand) {
  const r = btn.getBoundingClientRect();
  saveJSON(DEFIS_FAITS_CLE, [...dfFaits(), { t: Date.now(), nom, n }].slice(-80));
  sonDoux("defi"); haptique("succes"); jaillit(document.body, r.left + r.width / 2, r.top + r.height / 2, grand ? 34 : 16, grand ? 130 : 70, true); opaleToast(`Défi relevé ! +${n} ★`);
  gagneEtoiles(n);                                                             // redessine la page et l'accueil
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-df]"); if (!b) return;
  const a = b.dataset.df, id = b.dataset.id, g = grandLu();
  if (a === "page") { haptique("selection"); return ouvrirDefis(); }
  if (a === "retour") return activateView("accueil");
  if (a === "semaine") {
    const ids = defisReclames(), d = defisDeLaSemaine().find(x => x.id === id); if (!d || ids.includes(id) || d.val < d.cible) return;
    saveJSON(DEFIS_CLE, { cle: cleSemaine(), ids: [...ids, id] }); return dfGagne(b, DEFI_GAIN, d.nom);
  }
  if (a === "mois") {
    const d = defisDuMois().find(x => x.id === id); if (!d || d.pris > 2 || d.val < d.p[d.pris]) return;
    saveJSON(DEFIS_MOIS_CLE, { cle: dfMoisCle(), pris: { ...dfMoisPris(), [id]: d.pris + 1 } }); return dfGagne(b, DEFI_PALIERS[d.pris], `${d.nom}, palier ${d.pris + 1}`);
  }
  const G = grandDefi();
  if (a === "relever" && G.etat === "offre") { const { id, type, nom, quoi, cible, jours } = G.d; saveJSON(GRAND_CLE, { ...g, cours: { id, type, nom, quoi, cible, jours, debut: type === "semaines" ? weekKey(Date.now()) : new Date().setHours(0, 0, 0, 0) } }); haptique("succes"); sonDoux("defi"); }
  else if (a === "autre") { saveJSON(GRAND_CLE, { ...g, tour: (g.tour || 0) + 1 }); haptique("selection"); }
  else if (a === "grand" && G.etat === "gagne") { saveJSON(GRAND_CLE, { tour: (g.tour || 0) + 1, dernier: G.d.id, repos: Date.now() + 7 * JOUR }); return dfGagne(b, GRAND_GAIN, G.d.nom, true); }
  else if (a === "passe") saveJSON(GRAND_CLE, { tour: (g.tour || 0) + 1, dernier: G.d.id });
  else if (a === "abandon") { saveJSON(GRAND_CLE, { tour: (g.tour || 0) + 1, dernier: G.d.id }); setTimeout(() => annulable("Grand défi abandonné.", () => { saveJSON(GRAND_CLE, g); renderDefis(); majDefis(); })); }
  renderDefis(); majDefis();
});
