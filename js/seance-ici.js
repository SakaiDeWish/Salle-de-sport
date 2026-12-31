/* =========================================================
   Cisele : une séance sans fenêtres. Chaque réponse apparaît là où on a touché.
   1. Le repos se loge sous la série cochée (js/workout.js le lance, tick() le fait avancer).
   2. Toucher la charge : la barre se charge, une règle graduée règle le poids.
   3. Garder le doigt sur une ligne, ou « ••• » : le menu naît sous le doigt.
   4. La loupe comprend « 82,5 kg », « 8 x 80 », « repos 2 min », « note genou ok », ou un nom d'exercice.
   5. Terminer : garder le doigt appuyé.
   Rien n'est dupliqué : tout passe par les fonctions de js/workout.js, et les <input> restent la source de vérité.
   ========================================================= */
const iciCalme = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const iciTic = t => { if (typeof haptique === "function") haptique(t); };
/* Une ligne qui vient de changer s'éclaire un instant. */
function iciEclaire(cle) {
  const e = elLiveExercises.querySelector(`.live-ex-open [data-cle="${cle}"]`); if (!e || !e.animate) return;
  const a = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#a8f0dc";
  e.animate([{ backgroundColor: `color-mix(in srgb, ${a} 34%, transparent)` }, { backgroundColor: getComputedStyle(e).backgroundColor }], { duration: 700, easing: "ease-out" });
}

/* ---------- 1. Le repos, sous la série ---------- */
function reposEtat() {
  const reste = rest.targetSec - (nowRef() - rest.startAt) / 1000, fini = reste <= 0;
  return { fini, k: fini ? 0 : Math.min(1, reste / rest.targetSec), texte: fini ? "+" + iciDuree(Math.floor(-reste)) : iciDuree(Math.ceil(reste)) };
}
const iciDuree = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
/* Une seule ligne de repos : dans la carte ouverte, si c'est l'exercice en cours ou celui qui se repose. */
function reposIciHtml(ex, i) {
  if (!rest || reordering || i !== expandedIndex || (i !== live.currentIndex && ex !== restEx)) return "";
  const r = reposEtat();
  return `<li class="ri${r.fini ? " fini" : ""}" data-cle="repos">
      <div class="ri-in"><i class="ri-jauge" style="transform:scaleX(${r.k.toFixed(4)})"></i>
        <button type="button" class="ri-temps" data-repos="grand" aria-label="Agrandir le minuteur de repos"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="17"/><circle class="plein" cx="22" cy="22" r="17" pathLength="1" style="stroke-dashoffset:${(1 - r.k).toFixed(4)}"/></svg><b>${r.texte}</b></button>
        <button type="button" data-repos="-15" aria-label="Quinze secondes de moins">−15</button>
        <button type="button" data-repos="15" aria-label="Quinze secondes de plus">+15</button>
        <button type="button" class="ri-fin" data-repos="fin">${r.fini ? "Fermer" : "Passer"}</button></div>
      ${typeof astuceLigneHtml === "function" ? astuceLigneHtml() : ""}
    </li>`;
}
/* À chaque tic : la ligne, et le rappel dans l'en-tête, qui suit même quand on a défilé. */
let reposDit = "";
function peindRepos() {
  const li = elLiveExercises.querySelector(".ri"), pilule = document.getElementById("hdr-pill-left");
  if (!rest) { if (reposDit) { reposDit = ""; elLive.classList.remove("en-repos", "repos-fini"); updateProgress(); } return; }
  const r = reposEtat();
  if (li) {
    li.querySelector("b").textContent = r.texte;
    li.querySelector(".plein").style.strokeDashoffset = 1 - r.k;
    li.querySelector(".ri-jauge").style.transform = `scaleX(${r.k})`;
    if (r.fini !== li.classList.contains("fini")) { li.classList.toggle("fini", r.fini); li.querySelector(".ri-fin").textContent = r.fini ? "Fermer" : "Passer"; }
  }
  reposDit = r.fini ? `Repos fini, ${r.texte}` : `Repos ${r.texte}`;
  elLive.classList.add("en-repos"); elLive.classList.toggle("repos-fini", r.fini);
  if (pilule && pilule.textContent !== reposDit) pilule.textContent = reposDit;
  const haut = document.querySelector("#live-progress-label .prog-strong");
  if (haut && haut.textContent !== reposDit) haut.textContent = reposDit;
}
elLiveExercises.addEventListener("click", e => {
  const b = e.target.closest("[data-repos]"); if (!b || !rest) return;
  const a = b.dataset.repos;
  if (a === "fin") endRest();
  else if (a === "grand") { restMinimized = false; elRestOverlay.classList.remove("hidden"); tick(); }
  else if (a === "astuce") { astuceRepos(restEx); iciTic("selection"); if (!iciCalme()) b.querySelector(".rt-txt").animate([{ opacity: 0, transform: "translateX(12px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "ease-out" }); }
  else ajouteRepos(+a);
});
/* Depuis la mini-barre : on revient sur la ligne du repos. */
function reposVu() {
  if (!elLiveExercises.querySelector(".ri")) { expandedIndex = live.currentIndex; renderLiveExercises(); }
  const li = elLiveExercises.querySelector(".ri");
  if (li) setTimeout(() => li.scrollIntoView({ block: "center", behavior: iciCalme() ? "auto" : "smooth" }), 60);
}

/* ---------- 2. La charge : la barre se charge, la règle glisse ---------- */
const BARRE_HAUT = { 45: 1, 35: .88, 25: 1, 20: 1, 15: .88, 10: .74, 5: .56, 2.5: .45, 1.25: .37 };
const hautDisque = d => (enLb() && d === 25 ? .74 : enLb() && d === 10 ? .6 : BARRE_HAUT[d] || .4);
/* Les disques d'un côté, du plus lourd au plus léger ; `reste` : ce qu'aucun disque ne sait faire. */
function disquesVisibles(total, barre) {
  const l = []; let r = Math.round((total - barre) / 2 * 100) / 100;
  for (const d of DISQUES()) while (r >= d - 1e-9 && l.length < 12) { l.push(d); r = Math.round((r - d) * 100) / 100; }
  return { l, reste: Math.max(0, r) };
}
/* Seuls les disques qui changent bougent : ils glissent depuis le bout de la barre. */
function chargeBarre(zone, l) {
  const la = [...zone.children];
  l.forEach((d, i) => {
    if (la[i] && +la[i].dataset.d === d) return;
    const n = document.createElement("i");
    n.dataset.d = d; n.style.cssText = `--c:${couleurDisque(d)};--h:${hautDisque(d)};--l:${d >= 10 ? 15 : 11}px`;
    n.classList.toggle("clair", couleurDisque(d) === "#e3e8e5"); n.textContent = d >= 5 ? fmtNb(d) : "";
    if (la[i]) la[i].replaceWith(n); else zone.append(n);
    if (!iciCalme()) n.animate([{ transform: "translateX(70px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 240, easing: "cubic-bezier(.2,.9,.3,1.15)" });
  });
  la.slice(l.length).forEach(n => n.remove());
}
const CRAN_MOT = { 1: 5, 2: 5, 2.5: 4, 5: 4, 10: 5, 25: 4 };
function monteCharge(bloc) {
  const champ = document.getElementById(bloc.dataset.charge); if (!champ || bloc.dataset.pret) return;
  bloc.dataset.pret = "1";
  const exId = bloc.dataset.exid, def = allExercisesForUI().find(e => e.id === exId), aBarre = !!def && def.materiel === "barre", lest = bloc.hasAttribute("data-lest");
  const mot = bloc.querySelector(".ch-mot span"), hote = bloc.querySelector(".ch-regle"), zoneBarre = bloc.querySelector(".ch-barre");
  bloc.classList.toggle("a-barre", aBarre);
  if (aBarre) zoneBarre.innerHTML = '<i class="ch-tige"></i><div class="ch-disques"></div>'; else zoneBarre.remove();
  const lu = () => { const v = parseFloat(champ.value); return Number.isFinite(v) ? v : null; };
  let R = null, pas = 1, max = 0, delaregle = false;
  const montre = () => {
    const v = lu(); champ.style.width = Math.max(champ.value ? 0 : 4, String(champ.value).length + (String(champ.value).includes(".") ? .55 : .35)) + "ch";
    if (aBarre) {
      const barre = poidsBarre(exId), { l, reste } = disquesVisibles(v ?? barre, barre);
      chargeBarre(zoneBarre.lastElementChild, l);
      mot.textContent = v == null ? `Barre de ${fmtNb(barre)} ${uPoids()}` : v < barre ? `Plus léger que la barre de ${fmtNb(barre)}` : reste ? "Pas faisable avec ces disques" : l.length ? `${l.map(fmtNb).join(" + ")} de chaque côté` : `Barre à vide, ${fmtNb(barre)} ${uPoids()}`;
    } else mot.textContent = lest ? (v ? "En plus de ton poids" : "Au poids du corps") : "";
  };
  const regle = () => {
    pas = pasPoids(exId); const v = lu() ?? (aBarre ? poidsBarre(exId) : 0), cran = CRAN_MOT[pas] || 5;
    max = Math.ceil(Math.max(aBarre ? 200 : 100, v * 1.6) / (pas * cran)) * pas * cran;
    R = Regle(hote, { n: Math.round(max / pas), pas: 13, haut: 54, nom: lest ? "Lest" : "Charge", aimant: true, trait: i => i % cran ? 9 : 18, mot: i => i % cran ? "" : fmtNb(i * pas), lire: i => `${fmtNb(i * pas)} ${uPoids()}`,
      auChange: x => { const k = Math.round(Math.round(x) * pas * 100) / 100; if (k === lu()) return; champ.value = lest && !k ? "" : String(k); delaregle = true; champ.dispatchEvent(new Event("input", { bubbles: true })); delaregle = false; iciTic("leger"); } });
    const cale = () => R.place((lu() ?? (aBarre ? poidsBarre(exId) : 0)) / pas);
    cale(); requestAnimationFrame(cale); setTimeout(cale, 60);
  };
  champ.addEventListener("input", () => { montre(); if (delaregle) return; const v = lu() ?? 0; if (v > max) regle(); else R.place(v / pas); });
  champ.addEventListener("change", montre);                                  // le pavé a pu changer la barre
  bloc.regler = () => { regle(); montre(); };
  regle(); montre();
}
document.addEventListener("click", e => { const p = e.target.closest(".step-pas"); if (p) document.querySelectorAll(`.charge[data-exid="${p.dataset.exid}"]`).forEach(b => b.regler && b.regler()); });

/* Appelé à la fin de chaque rendu de la liste. */
function seanceIci() {
  elLiveExercises.querySelectorAll(".live-ex-open .cb-edit:not(.live-detail-off) .charge").forEach(monteCharge);
  const fin = document.getElementById("live-tenir");
  if (fin) fin.classList.toggle("pret", live.exercises.length > 0 && live.exercises.every(e => exerciseProgress(e).fini));
}

/* ---------- 3. Le menu naît sous le doigt ---------- */
let menuIci = null;
function fermeMenuIci(rendre = true) {
  if (!menuIci) return; const { el, retour } = menuIci; menuIci = null;
  el.classList.add("sort"); el.inert = true;
  const b = el.lastElementChild, a = b.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: iciCalme() ? "none" : "scale(.86)" }], { duration: 130, easing: "ease-out", fill: "forwards" });
  a.finished.catch(() => {}).then(() => el.remove());
  if (rendre && retour && retour.isConnected) retour.focus({ preventScroll: true });
}
/* `pres` : le rectangle du bouton touché. Le menu se range alors contre lui, dessous, ou dessus si la place manque. */
function ouvreMenuIci({ x, y, pres, titre, items, retour }) {
  fermeMenuIci(false);
  const el = document.createElement("div"); el.className = "mi";
  el.innerHTML = `<div class="mi-fond"></div><div class="mi-boite" role="menu" aria-label="${esc(titre)}"><p aria-hidden="true">${esc(titre)}</p>${items.map((t, k) =>
    `<button type="button" role="${t.coche == null ? "menuitem" : "menuitemcheckbox"}"${t.coche == null ? "" : ` aria-checked="${t.coche}"`} data-k="${k}"${t.id ? ` data-act="${t.id}"` : ""}${t.rouge ? ' class="rouge"' : ""}>${t.ic ? icon(t.ic) : ""}<span>${esc(t.mot)}</span>${t.coche ? icon("tick", "mi-coche") : ""}</button>`).join("")}</div>`;
  document.body.appendChild(el);
  const b = el.lastElementChild, w = b.offsetWidth, h = b.offsetHeight, W = innerWidth, H = innerHeight;
  const place = r => {
    if (r) { x = r.left + r.width / 2; y = r.top + r.height / 2; }
    const g = Math.min(W - w - 10, Math.max(10, r ? r.right - w : x - w / 2));
    const t = !r ? Math.min(H - h - 84, Math.max(64, y - 26)) : Math.max(10, r.bottom + 6 + h <= H - 84 ? r.bottom + 6 : r.top - 6 - h);
    b.style.cssText = `left:${g}px;top:${Math.max(10, t)}px;transform-origin:${x - g}px ${y - t}px`;
  };
  place(pres);
  b.animate(iciCalme() ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: "scale(.4)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 230, easing: "cubic-bezier(.2,.9,.3,1.1)" });
  menuIci = { el, retour, place: pres && place };
  b.addEventListener("click", e => { const k = e.target.closest("button"); if (!k || el.inert) return; fermeMenuIci(false); items[+k.dataset.k].fait(); });
  b.addEventListener("keydown", e => {
    const l = [...b.querySelectorAll("button")], k = l.indexOf(document.activeElement), d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (e.key === "Tab") { e.preventDefault(); fermeMenuIci(); } if (d) { e.preventDefault(); l[(k + d + l.length) % l.length].focus(); }
  });
  /* Le doigt est encore posé quand le menu naît : son lever ne doit ni choisir ni refermer. */
  setTimeout(() => el.firstElementChild.addEventListener("pointerdown", e => { e.preventDefault(); fermeMenuIci(); }), 60);
  b.querySelector("button").focus({ preventScroll: true });
}
document.addEventListener("keydown", e => { if (e.key === "Escape" && menuIci) { e.stopPropagation(); e.preventDefault(); fermeMenuIci(); } }, true);
/* Rangé contre un bouton, le menu le suit si la page glisse encore (une photo finit de charger, l'élan du doigt) et part avec lui hors de l'écran. */
addEventListener("scroll", () => {
  const m = menuIci; if (m && m.place) {
    if (!m.retour.isConnected) return;                                       // redessiné entre-temps : le menu reste où il est
    const r = m.retour.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) { m.place(r); return; }
  }
  fermeMenuIci(false);
}, { passive: true, capture: true });

/* Le menu d'une ligne : ce qu'on peut faire de CETTE série, rien d'autre. */
function menuLigne(ligne, x, y, retour) {
  const i = +ligne.dataset.i, j = +ligne.dataset.j, quoi = ligne.dataset.ligne, ex = live && live.exercises[i]; if (!ex) return;
  const items = [], serie = ex.sets[j], type = quoi === "serie" ? serie && serie.type : ex.typeProchaine, note = quoi === "serie" ? serie && serie.note : ex.noteProchaine;
  const T = (id, ic) => ({ id, ic, mot: typeNom(id), coche: type === id, fait: () => { typeSerie(i, j, id); iciEclaire(quoi === "serie" ? "s" + (serie.doneAt || j) : "suite"); } });
  if (quoi === "suite") items.push(T("echauffement", "flame"));
  if (quoi === "serie" || quoi === "suite") items.push({ id: "note", ic: "pencil", mot: note ? "Modifier la note" : "Ajouter une note", fait: () => openSetNote(i, j) }, T("degressive", "descend"), T("echec", "zap"));
  const p = exerciseProgress(ex), prevues = Math.max(p.target ?? 0, ex.sets.length);
  if (quoi === "serie") items.push({ id: "oter", ic: "trash", mot: "Supprimer", rouge: true, fait: () => unvalidateSet(i, j, casse(ligneSerie("serie", i, j))) });
  if (quoi === "ech") items.push({ id: "oter", ic: "trash", mot: "Supprimer", rouge: true, fait: () => { casse(ligneSerie("ech", i, j)); retireEchauffement(i, j); } });
  if ((quoi === "suite" || quoi === "avenir") && p.target != null && prevues > Math.max(ex.sets.length, 1)) items.push({ id: "oter", ic: "trash", mot: "Retirer cette série", rouge: true, fait: () => retireSeriePrevue(i) });
  if (!items.length) return;
  iciTic("moyen");
  ouvreMenuIci({ x, y, titre: quoi === "ech" ? `Échauffement ${j + 1}` : `Série ${j + 1}`, items, retour: retour || ligne.querySelector(".cb-plus") });
}
function retireSeriePrevue(i) {
  const ex = live.exercises[i], cible = ex.target, seance = live;
  changerNbSeries(i, -1);
  if (ex.target !== cible) annulable("Une série de moins.", () => { if (live !== seance) return; ex.target = cible; saveLive(); renderLiveExercises(); });
}
elLiveExercises.addEventListener("click", e => {
  const b = e.target.closest(".cb-plus"); if (!b) return;
  const r = b.getBoundingClientRect(); menuLigne(b.closest(".cb-row"), r.left + r.width / 2, r.top + r.height / 2, b);
});
/* Appui long : 420 ms sans bouger. Le clic qui suit le lever est avalé, sinon la ligne s'ouvrirait en plus du menu.
   Un nouveau toucher rend la main tout de suite : cocher juste après avoir choisi dans le menu doit marcher. */
(function () {
  let p = null, avale = 0;
  const fin = () => { if (!p) return; clearTimeout(p.t); p.l.classList.remove("presse"); p = null; };
  elLiveExercises.addEventListener("pointerdown", e => {
    avale = 0;
    if (reordering || ssPicking || e.button > 0) return;
    const l = e.target.closest(".cb-row"); if (!l || e.target.closest(".cb-plus")) return;
    fin(); l.classList.add("presse");
    p = { l, x: e.clientX, y: e.clientY, t: setTimeout(() => { const { x, y } = p; fin(); avale = performance.now() + 900; menuLigne(l, x, y); }, 420) };
  });
  addEventListener("pointermove", e => { if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 9) fin(); }, { passive: true });
  for (const n of ["pointerup", "pointercancel"]) addEventListener(n, fin);
  elLiveExercises.addEventListener("click", e => { if (performance.now() < avale && e.target.closest(".cb-row")) { avale = 0; e.stopPropagation(); e.preventDefault(); } }, true);
  elLiveExercises.addEventListener("contextmenu", e => {
    const l = e.target.closest(".cb-row"); if (!l) return; e.preventDefault();
    if (!menuIci && e.pointerType === "mouse") menuLigne(l, e.clientX, e.clientY);      // clic droit, sur ordinateur
  });
})();

/* ---------- 4. Un seul champ : une charge, un repos, une note, un exercice ---------- */
const champEl = document.getElementById("live-champ"), champIn = document.getElementById("lf-saisie"), champRep = document.getElementById("lf-rep");
/* La série visée : la prochaine de l'exercice en cours. */
function champSuite() {
  const i = Math.max(0, live.currentIndex), ex = live.exercises[i]; if (!ex) return null;
  const p = exerciseProgress(ex), n = ex.sets.length;
  return { i, ex, n, statique: estStatique(ex), reste: p.target == null || n < p.target || bonusRows.has(ex) };
}
function champEcrit(i, valeurs) {
  expandedIndex = i; fermeCorrection(); renderLiveExercises();
  for (const [c, v] of Object.entries(valeurs)) { const e = document.getElementById(`${c}-${i}`); if (e) { e.value = String(v); e.dispatchEvent(new Event("input", { bubbles: true })); } }
  iciEclaire("suite"); iciTic("succes"); const l = elLiveExercises.querySelector('.live-ex-open [data-cle="suite"]'); if (l) l.scrollIntoView({ block: "nearest", behavior: "smooth" });
}
function champRepos(sec) {
  if (rest) { rest.targetSec = Math.floor((nowRef() - rest.startAt) / 1000) + sec; rest.beeped = false; rest.preavis = 0; armeRepos(); saveLive(); renderLiveExercises(); tick(); return; }
  const i = Math.max(0, live.currentIndex), ex = live.exercises[i]; if (!ex) return;
  expandedIndex = i; lancerRepos(i, ex, ex.sets.length - 1, sec, Date.now(), ex.nom); tick();
}
/* Ce que veut dire la phrase : [{ ic, mot, fait }], la première est celle que « Entrée » exécute. `fait` absent : une réponse, rien à faire. */
function comprendre(brut) {
  const t = brut.trim().toLowerCase().replace(/(\d)\s*[.,]\s*(\d)/g, "$1.$2").replace(/\s+/g, " "); if (!t) return [];
  const c = champSuite(), u = uPoids(), num = v => fmtNb(+v), rep = []; let m;
  const duree = (a, b, unite) => { const s = /^s/.test(unite || ""), v = +a; return b != null && b !== "" ? v * 60 + +b : s || (!unite && v > 10) ? v : v * 60; };
  const dit = s => s % 60 ? (s > 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`) : `${s / 60} min`;
  if (m = t.match(/^(?:repos|pause)\s*(\d+(?:\.\d+)?)?\s*(?::|h|min|mn|m|s|sec)?\s*(\d{1,2})?\s*(s|sec|secondes?)?$/)) {
    if (/^pause$/.test(t)) return [{ ic: "pause", mot: live.pausedAt ? "Reprendre la séance" : "Mettre la séance en pause", fait: () => (live.pausedAt ? resumeSession() : pauseSession()) }];
    const unite = (t.match(/\d\s*(min|mn|m|sec|s)\b/) || [])[1], sec = Math.min(3600, Math.round(m[1] ? duree(m[1], m[2], unite) : (c && c.ex.restSec) || 120));
    if (sec >= 5 && c) return [{ ic: "timer", mot: rest ? `Mettre le repos à ${dit(sec)}` : `Lancer ${dit(sec)} de repos`, fait: () => champRepos(sec) }];
  }
  if (m = t.match(/^note\s+(.+)/)) {
    if (!c) return []; const j = c.n ? c.n - 1 : 0, txt = brut.trim().replace(/^note\s+/i, ""), beau = txt[0].toUpperCase() + txt.slice(1);
    return [{ ic: "pencil", mot: `Noter « ${beau} » sur la série ${j + 1}`, fait: () => { expandedIndex = c.i; noteSerie(c.ex, j, beau); renderLiveExercises(); iciEclaire(c.n ? "s" + (c.ex.sets[j].doneAt || j) : "suite"); } }];
  }
  if (/^note$/.test(t) && c) return [{ ic: "pencil", mot: `Écrire une note sur la série ${Math.max(1, c.n)}`, fait: () => openSetNote(c.i, c.n ? c.n - 1 : 0) }];
  if (/^record/.test(t) && c) {
    const r = computePRs().find(x => x.cle === exoCle(c.ex)), d = r && r.best;
    return [{ ic: "trophy", mot: d ? `${c.ex.nom} : ${fmtPoids(d.poids)} × ${d.reps}, le ${new Date(d.date).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}` : `Pas encore de record sur « ${c.ex.nom} »` }];
  }
  if (/^(fin|fini|finir|termin\S*|stop)$/.test(t)) return [{ ic: "tick", mot: "Terminer la séance", fait: demanderFin }];
  if (c && c.reste) {
    const S = `sur la série ${c.n + 1}`, ok = kg => kg >= 0 && versKg(kg) <= 1000, met = (mot, v) => rep.push({ ic: "dumbbell", mot, fait: () => champEcrit(c.i, v) });
    if (c.statique) { if (m = t.match(/^(\d{1,4})\s*(?:s|sec|secondes?)$/)) met(`Mettre ${+m[1]} s ${S}`, { temps: +m[1] }); }
    else if (m = t.match(/^(\d+(?:\.\d+)?)\s*(?:kg|lb)?\s*[x×*]\s*(\d+(?:\.\d+)?)\s*(?:kg|lb|reps?)?$/)) {
      /* « 8 x 80 » : huit fois 80 kg. « 80 x 8 » veut dire la même chose : le petit nombre entier, ce sont les répétitions. */
      let r = +m[1], kg = +m[2]; if ((r > 30 && kg <= 30) || /^\S+\s*(kg|lb)/.test(t) || !Number.isInteger(r)) [r, kg] = [kg, r];
      if (Number.isInteger(r) && r >= 1 && r <= 100 && ok(kg)) met(`Mettre ${r} fois ${num(kg)} ${u} ${S}`, { reps: r, poids: kg });
    } else if (m = t.match(/^(\d{1,3})\s*(?:r|rep|reps|r[ée]p[ée]titions?)$/)) { if (+m[1] >= 1) met(`Mettre ${+m[1]} répétitions ${S}`, { reps: +m[1] }); }
    if (m = t.match(/^(\d+(?:\.\d+)?)\s*(?:kg|kilos?|lb)?$/)) { if (ok(+m[1])) met(`Mettre ${num(m[1])} ${u} ${S}`, { poids: +m[1] }); }
    if (rep.length) return rep;
  }
  if (c && (m = t.match(/^(\d{1,2})\s*s[ée]ries?$/)) && +m[1] >= Math.max(1, c.n) && +m[1] <= 20) return [{ ic: "stack", mot: `Prévoir ${+m[1]} séries de « ${c.ex.nom} »`, fait: () => { bonusRows.delete(c.ex); fixeNbSeries(c.ex, +m[1]); expandedIndex = c.i; saveLive(); renderLiveExercises(); } }];
  if (t.length < 2) return [];
  /* Un nom : aller à cet exercice s'il est dans la séance, l'ajouter sinon. */
  const q = normalize(t), poids = e => (normalize(e.nom).startsWith(q) ? 0 : normalize(e.nom).includes(q) ? 1 : 2);
  let l = allExercisesForUI().filter(e => exMatches(e, q)).sort((a, b) => poids(a) - poids(b)); if (typeof favoritesFirst === "function" && l.length > 4) l = [...l.filter(e => poids(e) < 2), ...favoritesFirst(l.filter(e => poids(e) === 2))];
  return l.slice(0, 4).map(e => {
    const k = live.exercises.findIndex(x => x.exId === e.id);
    return k >= 0 ? { ic: "arrow-right", mot: `Passer à « ${e.nom} »`, fait: () => { setCurrentExercise(k); iciVers(k); } }
      : { ic: "plus", mot: `Ajouter « ${e.nom} »`, fait: () => champAjoute(e) };
  });
}
function iciVers(k) { const c = elLiveExercises.querySelector(`.live-ex[data-i="${k}"]`); if (c) setTimeout(() => c.scrollIntoView({ block: "start", behavior: iciCalme() ? "auto" : "smooth" }), 80); }
function champAjoute(e) {
  const seance = live, ex = newLiveExercise(e, null, getDefaultRest());
  live.exercises.push(ex); if (live.currentIndex === -1) live.currentIndex = 0;
  saveLive(); renderLiveExercises();
  annulable(`« ${e.nom} » ajouté à la fin.`, () => { const k = live === seance ? live.exercises.indexOf(ex) : -1; if (k >= 0 && !ex.sets.length) sansPerdreLeFil(() => live.exercises.splice(k, 1)); });
}
/* Champ vide : quatre exemples qui servent vraiment, pris dans la série à venir. */
function champIdees() {
  const c = champSuite(), l = [];
  if (c && c.reste) {
    const pre = prefillSet(c.ex), pas = pasPoids(c.ex.exId);
    if (c.statique) l.push(`${(pre.secondes || 30) + 5} s`);
    else { if (pre.poids != null) l.push(`${fmtNb(versAff(pre.poids) + pas)} ${uPoids()}`); l.push(`${(pre.reps || 8) + 1} reps`); }
  }
  if (c) l.push("repos 2 min", "note", "record");
  return l;
}
let champL = [];
function champLit() {
  const t = champIn.value;
  if (!t.trim()) { champL = []; champRep.innerHTML = `<div class="lf-idees">${champIdees().map(x => `<button type="button" class="chip" data-idee="${esc(x)}">${esc(x)}</button>`).join("")}</div>`; return; }
  champL = comprendre(t);
  champRep.innerHTML = champL.length ? champL.map((x, k) => x.fait ? `<button type="button" class="lf-choix" data-k="${k}">${icon(x.ic)}<span>${esc(x.mot)}</span></button>` : `<p class="lf-choix lf-dit">${icon(x.ic)}<span>${esc(x.mot)}</span></p>`).join("")
    : `<p class="lf-vide">Rien trouvé. Essaie « 8 x 80 », « repos 90 s » ou un nom d'exercice.</p>`;
}
function champOuvre(v) {
  if (!live && v) return;
  champEl.classList.toggle("on", v); champEl.inert = !v;
  document.querySelectorAll("#live-loupe, #hdr-pill-loupe").forEach(b => b.setAttribute("aria-expanded", v));
  if (v) { champIn.value = ""; champLit(); champIn.focus({ preventScroll: true }); }
  else { champIn.blur(); champIn.value = ""; }
}
function champFait(k) { const x = champL[k]; if (!x || !x.fait) return; champOuvre(false); setTimeout(x.fait, 40); }
if (champEl) {
  champEl.inert = true;
  for (const id of ["live-loupe", "hdr-pill-loupe"]) { const b = document.getElementById(id); if (b) b.addEventListener("click", () => champOuvre(true)); }
  document.getElementById("lf-fermer").addEventListener("click", () => champOuvre(false));
  champIn.addEventListener("input", champLit);
  champIn.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); champFait(0); } if (e.key === "Escape") { e.stopPropagation(); champOuvre(false); } });
  champRep.addEventListener("click", e => {
    const i = e.target.closest("[data-idee]"), k = e.target.closest("[data-k]");
    if (i) { champIn.value = i.dataset.idee; champLit(); if (champL.length === 1 && champL[0].fait) champFait(0); }
    else if (k) champFait(+k.dataset.k);
  });
  document.addEventListener("pointerdown", e => { if (champEl.classList.contains("on") && !champEl.contains(e.target)) champOuvre(false); }, true);
}

/* ---------- 5. Garder le doigt appuyé pour terminer ---------- */
/* Un toucher bref pose la question en bas : même chose au clavier ou avec VoiceOver, personne n'est bloqué par le geste. */
const TENIR_MS = 1100;
function aTenir(b) {
  if (!b) return;
  let plein = b.querySelector(".tenir-plein"), t = 0, avale = 0;
  if (!plein) { plein = document.createElement("i"); plein.className = "tenir-plein"; plein.setAttribute("aria-hidden", "true"); b.prepend(plein); }
  b.classList.add("a-tenir");
  const vide = () => { clearTimeout(t); t = 0; b.classList.remove("tenu"); };
  b.addEventListener("pointerdown", e => {
    avale = 0;
    if (e.button > 0 || !live) return;
    /* Aucune série : tenir pose la question (l'iPhone n'envoie pas de clic après un appui long). */
    if (!setCount()) { t = setTimeout(() => { t = 0; avale = performance.now() + 900; demanderFin(); }, TENIR_MS); return; }
    b.classList.add("tenu"); iciTic("selection");
    t = setTimeout(() => { vide(); avale = performance.now() + 900; iciTic("succes"); if (live) finishSession(); }, TENIR_MS);
  });
  for (const n of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(n, () => { if (t) vide(); });
  b.addEventListener("contextmenu", e => e.preventDefault());
  b.addEventListener("click", () => { if (performance.now() > avale) demanderFin(); });
}
["live-tenir", "live-finish", "hdr-pill-finish"].forEach(id => aTenir(document.getElementById(id)));
if (live && !live.endedAt) renderLiveExercises();                            // séance rouverte au chargement : elle s'était dessinée sans ce fichier
