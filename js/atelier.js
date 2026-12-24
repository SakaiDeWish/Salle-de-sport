/* Carat — le monde de l'opale : ciel de l'heure, lune du streak, atelier de teintes,
   sons doux, aurore des records et défis de la semaine. Thème Opale uniquement. */

/* ---------- 1. Le ciel suit l'heure ---------- */
const CIELS = {
  aube:       { a: "rgba(255, 170, 120, 0.11)", b: "rgba(255, 120, 170, 0.06)", etoiles: 0.55, filantes: 0.7 },
  jour:       { a: "rgba(120, 180, 255, 0.10)", b: "rgba(150, 220, 255, 0.05)", etoiles: 0.35, filantes: 0.5 },
  crepuscule: { a: "rgba(190, 120, 255, 0.11)", b: "rgba(255, 140, 90, 0.07)",  etoiles: 0.8,  filantes: 1 },
  nuit:       { a: "rgba(120, 220, 200, 0.07)", b: "rgba(150, 130, 255, 0.04)", etoiles: 1,    filantes: 1.4 }
};
function phaseDuCiel(h = new Date().getHours()) {
  return h >= 5 && h < 8 ? "aube" : h >= 8 && h < 17 ? "jour" : h >= 17 && h < 21 ? "crepuscule" : "nuit";
}
function appliqueCiel() {
  const c = CIELS[phaseDuCiel()];
  const s = document.documentElement.style;
  s.setProperty("--ciel-1", c.a); s.setProperty("--ciel-2", c.b);
  window.__cielFacteur = c.etoiles; window.__cielFilantes = c.filantes;
}
appliqueCiel();
setInterval(appliqueCiel, 10 * 60 * 1000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) appliqueCiel(); });

/* ---------- 2. Sons doux (synthèse Web Audio, aucun fichier) ---------- */
const SONS_CLE = "gymcoach.sonsDoux";
const sonsOn = () => localStorage.getItem(SONS_CLE) !== "0";
const SONS_MOTIFS = {
  etoile:    [[880, 0], [1318.5, 0.09]],
  fusion:    [[392, 0], [523.3, 0.08], [659.3, 0.16], [784, 0.24], [1046.5, 0.34]],
  defi:      [[523.3, 0], [659.3, 0.1], [784, 0.2]],
  record:    [[392, 0], [587.3, 0.12], [784, 0.24], [1174.7, 0.4]],
  deblocage: [[523.3, 0], [784, 0.1], [1046.5, 0.2]],
  choix:     [[660, 0]]
};
function sonDoux(type) {
  if (!sonsOn() || !vivantOk()) return;
  try {
    const ctx = typeof audioContext === "function" ? audioContext() : null;
    if (!ctx) return;
    const vol = (typeof restVolume === "function" ? restVolume() : 70) / 100;
    const pic = 0.11 * vol * vol;
    if (pic < 0.002) return;
    if (typeof baisseLesAutres === "function") baisseLesAutres();
    const t0 = ctx.currentTime;
    (SONS_MOTIFS[type] || SONS_MOTIFS.choix).forEach(([f, d]) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
      o.type = "sine"; o.frequency.setValueAtTime(f, t0 + d);
      lp.type = "lowpass"; lp.frequency.value = 3200;
      g.gain.setValueAtTime(0.0001, t0 + d);
      g.gain.exponentialRampToValueAtTime(pic, t0 + d + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.75);
      o.connect(lp); lp.connect(g); g.connect(ctx.destination);
      o.start(t0 + d); o.stop(t0 + d + 0.8);
    });
  } catch { /* audio indisponible : silencieux, jamais bloquant */ }
}

/* ---------- 3. La lune du streak ---------- */
const LUNES = ["Nouvelle lune", "Premier croissant", "Premier croissant", "Croissant", "Premier quartier",
               "Lune gibbeuse", "Lune gibbeuse", "Presque pleine", "Pleine lune"];
function luneSvg(semaines) {
  const f = Math.min(semaines, 8) / 8, r = 11, cx = 13, cy = 13;
  const rx = Math.abs(1 - 2 * f) * r;
  const sweep = f < 0.5 ? 0 : 1;
  const eclairee = f <= 0 ? "" : f >= 1
    ? `<circle cx="${cx}" cy="${cy}" r="${r}" class="lune-pleine"/>`
    : `<path class="lune-clair" d="M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${sweep} ${cx} ${cy - r} Z"/>`;
  return `<svg viewBox="0 0 26 26" width="26" height="26" aria-hidden="true"><circle cx="${cx}" cy="${cy}" r="${r}" class="lune-fond"/>${eclairee}</svg>`;
}
function monteLune() {
  const stat = document.querySelector(".op-stats .op-stat");
  if (!stat) return;
  const vieille = stat.querySelector(".op-lune");
  if (vieille) vieille.remove();                                   // le streak a pu changer depuis
  let s = 0;
  try { s = goalStatus().streak; } catch { /* pas de données */ }
  const b = document.createElement("button");
  b.type = "button"; b.className = "op-lune" + (s >= 8 ? " pleine" : "");
  b.setAttribute("aria-label", `${LUNES[Math.min(s, 8)]} : ${s} semaine(s) d'affilée`);
  b.innerHTML = luneSvg(s);
  b.addEventListener("click", () => {
    haptique("selection");
    b.animate([{ transform: "scale(1)" }, { transform: "scale(1.4) rotate(12deg)" }, { transform: "scale(1)" }], { duration: 600 * vitV(), easing: "cubic-bezier(0.34, 1.5, 0.64, 1)" });
    opaleToast(s >= 8 ? `${LUNES[8]} · ${s} semaines d'affilée` : `${LUNES[s]} · encore ${8 - s} semaine${8 - s > 1 ? "s" : ""} avant la pleine lune`);
  });
  stat.appendChild(b);
}

/* ---------- 4. Atelier : choisir la teinte de l'opale avec ses étoiles ---------- */
const TEINTES = [
  { id: "opale",    nom: "Classique", cout: 0, forme: 0, taille: "Taille brillant" },
  { id: "saphir",   nom: "Saphir",    cout: 3, forme: 1, taille: "Taille ovale", c: ["#3d7bff", "#35c3ff", "#9ab4ff", "#0b1d4d"] },
  { id: "amethyste",nom: "Améthyste", cout: 4, forme: 5, taille: "Cristal", c: ["#a45cff", "#e06bff", "#7a8cff", "#25104a"] },
  { id: "rubis",    nom: "Rubis",     cout: 5, forme: 2, taille: "Taille navette", c: ["#ff2f4f", "#ff6a5c", "#ff9a7a", "#4a0a14"] },
  { id: "ambre",    nom: "Ambre",     cout: 6, forme: 3, taille: "Taille poire", c: ["#ffa51f", "#ffd05a", "#ff7a1a", "#4a2a06"] },
  { id: "emeraude", nom: "Émeraude",  cout: 8, forme: 4, taille: "Taille émeraude", c: ["#12c46f", "#5ef0a0", "#1aa59b", "#06301e"] },
  /* Pierres exclusives : pas d'étoiles, elles suivent l'abonnement (estPremium). */
  { id: "aurore",   nom: "Aurore",    premium: true, forme: 6, taille: "Taille trillion", c: ["#ff7ab8", "#ffd36b", "#6fe3ff", "#3a1030"] },
  { id: "titane",    nom: "Titane",     premium: true, forme: 7, taille: "Taille coussin", c: ["#59617f", "#aab4d6", "#2e3555", "#020309"] },
  { id: "diamant",    nom: "Diamant",    premium: true, forme: 8, taille: "Taille princesse", c: ["#5d9bff", "#b9dcff", "#ff9fe6", "#081426"] },
  { id: "lagon",      nom: "Lagon",      premium: true, forme: 9, taille: "Taille hexagone", c: ["#12d6c8", "#7cf5e6", "#2b8cff", "#032a30"] },
  { id: "nocturne",   nom: "Nocturne",   premium: true, forme: 10, taille: "Taille rose", c: ["#4a3aa8", "#8f6bff", "#ffcf6b", "#07041a"] },
  { id: "tourmaline", nom: "Tourmaline", premium: true, forme: 11, taille: "Taille écusson", c: ["#ff4f9a", "#2fe0a0", "#ffd0ea", "#1a0a20"] }
];
const possedee = (t, ok) => t.premium ? estPremium() : ok.includes(t.id);

/* Finitions de la pierre : le poli est offert, les trois autres suivent l'abonnement. `n` est lu par le shader (--gem-finition). */
const FINITIONS = [
  { id: "poli",   nom: "Poli",   n: 0, txt: "la pierre telle qu'elle sort de l'atelier" },
  { id: "prisme", nom: "Prisme", n: 1, premium: true, txt: "le feu de la pierre s'étale en arcs-en-ciel" },
  { id: "braise", nom: "Braise", n: 2, premium: true, txt: "le cœur de la pierre palpite doucement" },
  { id: "givre",  nom: "Givre",  n: 3, premium: true, txt: "la pierre se voile de givre et de paillettes" }
];
const FIN_CLE = "gymcoach.finition";
const finitionCourante = () => { const id = localStorage.getItem(FIN_CLE); return FINITIONS.find(f => f.id === id && (!f.premium || estPremium())) || FINITIONS[0]; };
/* Chaque teinte a ses vraies couleurs (le reflet ne dépend plus du thème, donc l'aperçu dit vrai).
   Classique n'en a pas : la pierre garde celles du thème. */
function colore(el, t, f = finitionCourante()) {
  ["--gem-1", "--gem-2", "--gem-3", "--gem-core"].forEach((k, i) => t.c ? el.style.setProperty(k, t.c[i]) : el.style.removeProperty(k));
  el.style.setProperty("--gem-irise", t.c ? "0" : "1");
  el.style.setProperty("--gem-forme", t.forme);
  el.style.setProperty("--gem-finition", f.n);
  if (window.relitPierres) window.relitPierres();
}
const TEINTE_CLE = "gymcoach.teinte", TEINTES_OK_CLE = "gymcoach.teintes";
const teintesDebloquees = () => { try { const t = JSON.parse(localStorage.getItem(TEINTES_OK_CLE)); return Array.isArray(t) ? t : ["opale"]; } catch { return ["opale"]; } };
const teinteCourante = () => { const id = localStorage.getItem(TEINTE_CLE); return TEINTES.find(t => t.id === id && possedee(t, teintesDebloquees())) || TEINTES[0]; };
function appliqueTeinte() { colore(document.documentElement, teinteCourante()); }
appliqueTeinte();

let atelier = null, selection = null, selFin = null, dernier = "pierre";   // dernier : ce que le bouton du bas concerne
function construitAtelier() {
  atelier = document.createElement("div");
  atelier.id = "opale-atelier"; atelier.className = "opale-atelier hidden";
  atelier.setAttribute("role", "dialog"); atelier.setAttribute("aria-modal", "true");
  atelier.innerHTML = `
    <button type="button" class="oj-close at-close" aria-label="Fermer">${icon("x")}</button>
    <h2 class="oj-titre">Atelier</h2>
    <p class="at-sous">Choisis la teinte et la taille de ta pierre. Son éclat, lui, ne se gagne qu'à l'entraînement. Les étoiles se gagnent en attrapant les étoiles filantes, en relevant les défis, en battant des records et en obtenant des badges.</p>
    <div class="at-scene"><div class="op-gem op-gem-atelier" id="at-gem"></div><p class="at-taille" id="at-taille"></p></div>
    <div class="at-solde">Tes étoiles <b>★ <span class="at-solde-n">0</span></b><span class="at-coll">Collection <b id="at-coll"></b></span></div>
    <div class="at-nuancier" id="at-nuancier" role="listbox" aria-label="Teintes"></div>
    <div class="at-fins-zone" id="at-fins-zone"></div>
    <button type="button" class="btn btn-primary at-action" id="at-action"></button>`;
  document.body.appendChild(atelier);
  atelier.querySelector(".at-close").addEventListener("click", fermeAtelier);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !atelier.classList.contains("hidden")) fermeAtelier(); });
  atelier.querySelector("#at-nuancier").addEventListener("click", e => {
    const b = e.target.closest("[data-teinte]"); if (!b) return;
    selection = b.dataset.teinte; dernier = "pierre"; haptique("selection"); sonDoux("choix"); rendAtelier();
  });
  atelier.querySelector("#at-fins-zone").addEventListener("click", e => {
    const b = e.target.closest("[data-fin]"); if (!b) return;
    selFin = b.dataset.fin; dernier = "finition"; haptique("selection"); sonDoux("choix"); rendAtelier();
  });
  atelier.querySelector("#at-action").addEventListener("click", () => {
    if (dernier === "finition") {
      const f = FINITIONS.find(x => x.id === selFin); if (!f) return;
      if (f.premium && !estPremium()) { haptique("selection"); ouvrirPremium(`${f.nom} est une finition réservée au premium : ${f.txt}.`); return; }
      try { localStorage.setItem(FIN_CLE, f.id); } catch { /* stockage indisponible */ }
      sonDoux("deblocage"); haptique("succes");
      appliqueTeinte(); rendAtelier();
      return;
    }
    const t = TEINTES.find(x => x.id === selection); if (!t) return;
    const ok = teintesDebloquees();
    if (t.premium && !estPremium()) { haptique("selection"); ouvrirPremium(`${t.nom} est une pierre exclusive : ${t.taille.toLowerCase()}, absente de la collection gratuite.`); return; }
    if (!possedee(t, ok)) {
      if (nbEtoiles() < t.cout) { haptique("erreur"); opaleToast(`Il te manque ${t.cout - nbEtoiles()} étoile(s)`); return; }
      gagneEtoiles(-t.cout);
      try { localStorage.setItem(TEINTES_OK_CLE, JSON.stringify([...ok, t.id])); } catch { /* stockage indisponible */ }
      sonDoux("deblocage"); haptique("succes");
      const g = atelier.querySelector("#at-gem"), r = g.getBoundingClientRect();
      jaillit(document.body, r.left + r.width / 2, r.top + r.height / 2, 24, 130, true);
      opaleToast(`${t.nom} débloquée ✦`);
    }
    try { localStorage.setItem(TEINTE_CLE, t.id); } catch { /* stockage indisponible */ }
    appliqueTeinte(); rendAtelier();
  });
}
function rendAtelier() {
  const ok = teintesDebloquees(), cour = teinteCourante();
  if (!selection) selection = cour.id;
  const t = TEINTES.find(x => x.id === selection) || TEINTES[0];
  const finCour = finitionCourante();
  if (!selFin) selFin = finCour.id;
  const fSel = FINITIONS.find(x => x.id === selFin) || finCour;
  const voit3d = typeof window.pierre3dOk === "function" && window.pierre3dOk();   // sans WebGL, une finition ne se verrait pas : on ne la vend pas
  colore(atelier.querySelector("#at-gem"), t, voit3d ? fSel : FINITIONS[0]);
  const verrouPrem = t.premium && !estPremium();
  atelier.querySelector("#at-taille").textContent = t.taille + (t.premium ? ", pierre exclusive" : "") + (voit3d && fSel.n ? `, finition ${fSel.nom.toLowerCase()}` : "");
  atelier.querySelector("#at-coll").textContent = `${TEINTES.filter(x => possedee(x, ok)).length} sur ${TEINTES.length}`;
  let nPrem = 0;
  atelier.querySelector("#at-nuancier").innerHTML = TEINTES.map(x => `${x.premium && !nPrem++ ? '<p class="at-groupe" role="presentation">Pierres exclusives du premium</p>' : ""}
    <button type="button" role="option" class="at-sw${x.id === selection ? " sel" : ""}${possedee(x, ok) ? "" : " verrou"}${x.premium ? " excl" : ""}" data-teinte="${x.id}" aria-selected="${x.id === selection}" style="${(x.c || []).map((v, i) => `--d${i + 1}:${v}`).join(";")}">
      <span class="at-dot"></span><span class="at-nom">${x.nom}</span>
      <span class="at-prix">${x.id === cour.id ? "En cours" : possedee(x, ok) ? "Débloquée" : x.premium ? "Premium" : "★ " + x.cout}</span>
    </button>`).join("");
  atelier.querySelector("#at-fins-zone").innerHTML = !voit3d ? "" : `<p class="at-groupe" role="presentation">Finition de la pierre</p>
    <div class="at-fins" role="listbox" aria-label="Finitions">${FINITIONS.map(f => `
      <button type="button" role="option" class="at-fin${f.id === selFin ? " sel" : ""}${f.premium && !estPremium() ? " verrou" : ""}" data-fin="${f.id}" aria-selected="${f.id === selFin}">
        <span class="at-nom">${f.nom}</span>
        <span class="at-prix">${f.id === finCour.id ? "En cours" : !f.premium ? "Offerte" : estPremium() ? "Débloquée" : "Premium"}</span>
      </button>`).join("")}</div>`;
  const btn = atelier.querySelector("#at-action");
  const possede = possedee(t, ok);
  if (dernier === "finition" && voit3d) {
    const verrouFin = fSel.premium && !estPremium();
    btn.disabled = !verrouFin && fSel.id === finCour.id;
    btn.textContent = verrouFin ? `Obtenir la finition ${fSel.nom} avec Premium` : fSel.id === finCour.id ? "Finition en cours" : `Choisir la finition ${fSel.nom}`;
  } else {
    btn.disabled = possede && t.id === cour.id;
    btn.textContent = verrouPrem ? `Obtenir ${t.nom} avec Premium` : possede ? (t.id === cour.id ? "Teinte en cours" : `Choisir ${t.nom}`) : `Débloquer ${t.nom} · ★ ${t.cout}`;
  }
  majCompteursEtoiles();
}
function ouvrirAtelier() {
  if (!atelier) construitAtelier();
  selection = teinteCourante().id; selFin = finitionCourante().id; dernier = "pierre";
  rendAtelier();
  atelier.classList.remove("hidden");
  document.body.classList.add("atelier-ouvert");
  haptique("selection");
}
function fermeAtelier() { if (atelier) atelier.classList.add("hidden"); document.body.classList.remove("atelier-ouvert"); }
/* Appelée par premiumSet : l'essai commencé depuis l'Atelier débloque les pierres exclusives sous les yeux de l'utilisateur. */
window.majAtelier = () => { if (atelier && !atelier.classList.contains("hidden")) rendAtelier(); };

/* ---------- 5. Record battu : l'aurore ---------- */
function meilleurHistorique(exId) {
  let max = null;
  try {
    getHistory().forEach(r => (r.exercises || []).forEach(ex => {
      if (ex.exId !== exId) return;
      (ex.sets || []).forEach(s => { if (s.reps && s.poids != null && (max == null || s.poids > max)) max = s.poids; });
    }));
  } catch { /* pas d'historique */ }
  return max;
}
function aurore() {
  if (vivantReduit()) return;
  document.querySelectorAll("#opale-aurore").forEach(n => n.remove());
  const a = document.createElement("div");
  a.id = "opale-aurore"; a.className = "op-aurore"; a.setAttribute("aria-hidden", "true");
  a.innerHTML = "<i></i><i></i><i></i>";
  document.body.appendChild(a);
  setTimeout(() => a.remove(), 2300);
}
function opaleRecordCheck(ex, set) {
  if (!vivantOk() || !ex || !set) return;
  /* Premier progrès de la séance : le carat est annoncé tout de suite, une seule fois. */
  const carat = typeof live !== "undefined" && live && !live.carat && serieEnProgres(ex, set);
  if (carat) { live.carat = true; saveLive(); majCaratSeance(true); }
  const avant = set.reps && set.poids != null ? meilleurHistorique(ex.exId) : null;
  if (avant == null || set.poids <= avant || (ex.__recordPoids != null && set.poids <= ex.__recordPoids)) {   // une première fois n'est pas un record
    if (carat) setTimeout(() => { sonDoux("choix"); haptique("leger"); opaleToast("Mieux que jamais · +1 carat"); }, 700);
    return;
  }
  ex.__recordPoids = set.poids;
  setTimeout(() => {
    aurore(); sonDoux("record"); haptique("succes");
    gagneEtoiles(1);
    opaleToast(`Record ! ${fmtPoids(set.poids)} · ${ex.nom} (+1 ★${carat ? ", +1 carat" : ""})`);
  }, 700);                                                         // après l'onde de validation
}

/* ---------- 6. Défis de la semaine ---------- */
const DEFIS_CLE = "gymcoach.defis";
const DEFI_GAIN = 2;
function semainesPrecedentes(n = 4) {
  const h = getHistory(), out = [];
  for (let k = 1; k <= n; k++) {
    const d = new Date(); d.setDate(d.getDate() - 7 * k);
    const cle = cleSemaine(d);
    const sem = h.filter(r => cleSemaine(new Date(r.date)) === cle);
    if (sem.length) out.push({ vol: sem.reduce((s, r) => s + (r.volume || 0), 0), series: sem.reduce((s, r) => s + (r.nbSeries || 0), 0) });
  }
  return out;
}
function defisDeLaSemaine() {
  let h = [], gs = { goal: 3 };
  try { h = getHistory(); gs = goalStatus(); } catch { /* données absentes */ }
  const cle = cleSemaine();
  const sem = h.filter(r => cleSemaine(new Date(r.date)) === cle);
  const vol = sem.reduce((s, r) => s + (r.volume || 0), 0), series = sem.reduce((s, r) => s + (r.nbSeries || 0), 0);
  const prec = semainesPrecedentes();
  const arr500 = v => Math.max(500, Math.round(v / 500) * 500);
  const cibleVol = prec.length ? arr500(prec.reduce((s, p) => s + p.vol, 0) / prec.length * 1.05) : 5000;
  const cibleSeries = prec.length ? Math.max(6, Math.round(prec.reduce((s, p) => s + p.series, 0) / prec.length)) : Math.max(6, 5 * (gs.goal || 3));
  return [
    { id: "seances", nom: `${gs.goal || 3} séances`, val: sem.length, cible: gs.goal || 3 },
    { id: "series", nom: `${cibleSeries} séries`, val: series, cible: cibleSeries },
    { id: "volume", nom: `${cibleVol.toLocaleString("fr-FR")} kg soulevés`, val: Math.round(vol), cible: cibleVol },
    { id: "filantes", nom: "Attraper 2 étoiles filantes (touche-les à l'accueil)", val: filantesSemaine(), cible: 2 }
  ];
}
function defisReclames() {
  try { const o = JSON.parse(localStorage.getItem(DEFIS_CLE)); return o && o.cle === cleSemaine() ? o.ids : []; } catch { return []; }
}
function majDefis() {
  const bloc = document.querySelector(".op-defis");
  if (!bloc) return;
  const reclames = defisReclames();
  const liste = defisDeLaSemaine();
  bloc.querySelector(".op-defis-liste").innerHTML = liste.map(d => {
    const pris = reclames.includes(d.id), fini = d.val >= d.cible, part = Math.min(1, d.val / d.cible);
    return `<li class="defi${pris ? " pris" : fini ? " pret" : ""}" data-defi="${d.id}">
      <div class="defi-haut"><span class="defi-nom">${d.nom}</span>
        ${pris ? `<span class="defi-etat">${icon("tick")} +${DEFI_GAIN} ★</span>`
               : fini ? `<button type="button" class="defi-btn">Récupérer +${DEFI_GAIN} ★</button>`
               : `<span class="defi-etat">${Math.min(d.val, d.cible).toLocaleString("fr-FR")} / ${d.cible.toLocaleString("fr-FR")}</span>`}</div>
      <div class="defi-barre"><span style="width:${Math.round(part * 100)}%"></span></div>
    </li>`;
  }).join("");
}
function monteDefis() {
  const place = document.querySelector("#home-content [data-defis]");                    // là où l'accueil personnalisé les veut, ou nulle part
  if (!place || place.querySelector(".op-defis")) return;
  const b = document.createElement("div");
  b.className = "op-defis";
  b.innerHTML = `<div class="op-const-tete"><span class="op-k">Défis de la semaine</span>
    <button type="button" class="op-atelier-btn" id="op-atelier-btn">${icon("gem")} Atelier</button></div><ul class="op-defis-liste"></ul>`;
  place.appendChild(b);
  majDefis();
  b.querySelector("#op-atelier-btn").addEventListener("click", ouvrirAtelier);
  b.addEventListener("click", e => {
    const btn = e.target.closest(".defi-btn"); if (!btn) return;
    const li = btn.closest(".defi"), id = li.dataset.defi;
    const ids = defisReclames();
    if (ids.includes(id)) return;
    try { localStorage.setItem(DEFIS_CLE, JSON.stringify({ cle: cleSemaine(), ids: [...ids, id] })); } catch { /* stockage indisponible */ }
    gagneEtoiles(DEFI_GAIN);
    sonDoux("defi"); haptique("succes");
    const r = btn.getBoundingClientRect();
    jaillit(document.body, r.left + r.width / 2, r.top + r.height / 2, 16, 70, true);
    opaleToast(`Défi relevé ! +${DEFI_GAIN} ★`);
    majDefis();
  });
}

/* Accueil rendu : on y branche lune et défis (après la constellation de vivant.js). */
(function () {
  const cible = document.getElementById("home-content");
  if (!cible) return;
  const maj = () => setTimeout(() => { if (!vivantOk()) return; avecExemple(() => { monteLune(); monteDefis(); majDefis(); majCompteursEtoiles(); }); }, 0);
  new MutationObserver(maj).observe(cible, { childList: true });
  const vue = document.getElementById("view-accueil");
  if (vue) new MutationObserver(maj).observe(vue, { attributes: true, attributeFilter: ["class"] });
  new MutationObserver(maj).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  setTimeout(maj, 450);
})();
