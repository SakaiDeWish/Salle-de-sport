/* =========================================================
   Carat — Socle d'interface partagé
   - Disclosure progressive : résumé court visible + « Détails »
     qui explique ce que c'est ET à quoi ça sert. Tout se replie quand on quitte la page.
   - Favoris d'exercices (remontés en tête des sélecteurs)
   - Statistiques par exercice + graphique d'évolution
   - Typage des séances (code couleur du calendrier)
   - Configuration de l'accueil (cartes affichées + ordre)
   Chargé après app.js : loadJSON/saveJSON/esc sont disponibles.
   ========================================================= */

STORAGE_KEYS.favorites = "gymcoach.favorites";     // [exId]
STORAGE_KEYS.homeCards = "gymcoach.homeCards";     // [{ key, on }]
STORAGE_KEYS.liveHeaderMin = "gymcoach.liveHeaderMin";

/* ==================== DISCLOSURE PROGRESSIVE ==================== */
/* L'état vit dans `plis` (js/app.js) : le temps de la visite, pas plus. */
const discOpen = (key, dflt = false) => pliOuvert(key, dflt);
const discSet = (key, open) => { plis[key] = open; };

/* ==================== MESSAGE ÉPHÉMÈRE ====================
   Pour ce que l'app doit dire sans interrompre : une séance close
   toute seule, un import terminé. `role="status"` le fait annoncer
   par les lecteurs d'écran sans voler le focus. */
let toastTimer = null;
function toast(msg, ms = 6000) {
  let el = document.getElementById("toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    el.className = "toast";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("on"), ms);
}

/* ==================== BADGE DE VARIATION ====================
   Un triangle de sens et un pourcentage : hausse, baisse, ou stable.

   DEUX CHOSES QUE CE BADGE NE CONFOND PAS.

   1. Le SENS et le JUGEMENT. Le triangle dit ce qui s'est passé, la
      couleur dit si c'est bien — et « plus » n'est pas toujours
      « mieux ». Prendre du poids est un progrès en prise de masse et
      un recul en sèche. L'appelant le sait, le badge non : d'où
      l'option `bon`, qui peut valoir "haut", "bas" ou "neutre". En
      neutre, le triangle indique toujours la direction mais la
      couleur reste cendre : un fait sans verdict.

   2. Le ZÉRO et l'ABSENCE. Sans point de comparaison, ou quand le
      précédent vaut zéro, la variation en pourcentage n'existe pas
      — une division par zéro donnerait « +Infini % ». Le badge ne
      s'affiche alors PAS. Un premier mois n'a pas de mois précédent,
      et le dire par un blanc est plus honnête qu'un faux chiffre. */
const DELTA_TRIANGLES = {
  up: '<path d="M6 3.5 L10 8.5 L2 8.5 Z"/>',
  down: '<path d="M6 8.5 L2 3.5 L10 3.5 Z"/>',
  flat: '<path d="M9 6 L4 9.5 L4 2.5 Z"/>'
};

function deltaBadge(actuel, precedent, opts = {}) {
  const { bon = "haut", seuil = 2, contexte = "" } = opts;
  const a = Number(actuel), p = Number(precedent);
  if (!Number.isFinite(a) || !Number.isFinite(p) || p === 0) return "";

  const pct = ((a - p) / Math.abs(p)) * 100;
  const abs = Math.abs(pct);
  const stable = abs < seuil;
  const hausse = pct > 0;

  /* Sous le seuil, on ne colore pas : une variation de 1 % sur un
     volume mensuel est du bruit, pas une tendance. */
  let ton = "neutre";
  if (!stable && bon !== "neutre") ton = (hausse === (bon === "haut")) ? "bon" : "mauvais";

  const sens = stable ? "flat" : (hausse ? "up" : "down");
  const chiffre = abs.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  const mot = stable ? "stable" : (hausse ? "en hausse de" : "en baisse de");
  const lu = stable
    ? `Stable${contexte ? " " + contexte : ""}`
    : `${mot} ${chiffre} %${contexte ? " " + contexte : ""}`;

  return `<span class="delta delta-${ton}" role="img" aria-label="${esc(lu)}">
    <svg class="delta-tri" viewBox="0 0 12 12" aria-hidden="true" focusable="false">${DELTA_TRIANGLES[sens]}</svg>
    <span class="delta-n">${chiffre} %</span>
  </span>`;
}

/* Bloc dépliable standard.
   summary : ce qu'on voit toujours (court, l'essentiel)
   detail  : ce qui se déplie — DOIT expliquer quoi/pourquoi (`what`)
   what    : phrase d'explication ajoutée en tête du détail */
function disclosure(key, { summary, detail, what = "", label = "Détails", dflt = false }) {
  const open = discOpen(key, dflt);
  return `<div class="disc${open ? " disc-open" : ""}" data-disc="${esc(key)}"${dflt ? " data-dflt" : ""}>
    <button type="button" class="disc-toggle" aria-expanded="${open}">
      <span class="disc-sum">${summary}</span>
      <span class="disc-more">${esc(label)}<span class="disc-chev" aria-hidden="true">${icon("chevron-down")}</span></span>
    </button>
    <div class="disc-body">
      ${what ? `<p class="disc-what">${what}</p>` : ""}
      ${detail}
    </div>
  </div>`;
}

/* Un seul écouteur délégué : les re-rendus ne perdent jamais le binding */
document.addEventListener("click", e => {
  const btn = e.target.closest(".disc-toggle");
  if (!btn) return;
  const box = btn.closest(".disc");
  const open = !box.classList.contains("disc-open");
  box.classList.toggle("disc-open", open);
  btn.setAttribute("aria-expanded", String(open));
  if (box.dataset.disc) discSet(box.dataset.disc, open);
});

/* ==================== FENÊTRES (fiche et panneau) ====================
   Téléphone : une fenêtre prend tout l'écran dès qu'elle a de quoi le remplir, ou un champ à écrire (le clavier en
   mange la moitié). Un contenu court garde une petite fenêtre, exactement à sa taille. Jamais de mi-hauteur.
   Tirer la fenêtre vers le bas la ferme (tirable). Ordinateur : panneau latéral.
   ==================================================================== */
const SHEET_COURT = 0.62;                            // au-delà, une petite fenêtre n'apporte rien
let sheetSnap = "full";

function sheetEl() { return document.getElementById("modal"); }
function sheetIsMobile() { return window.matchMedia("(max-width: 760px)").matches; }

/* full (tout l'écran) ou court (à la taille du contenu). */
function feuilleTaille(box, snap) {
  if (!box) return;
  box._snap = snap; if (box.id === "sheet-box") sheetSnap = snap;
  box.style.transition = ""; box.style.transform = "";
  const tel = sheetIsMobile(); box.classList.toggle("plein", tel && snap === "full");
  box.style.height = !tel || snap === "full" ? "" : box._court + "px";
  document.body.classList.toggle("fenetre-pleine", [...document.querySelectorAll(".sheet-box.plein")].some(b => b.parentElement._ouverte));
}
function applySheetSnap(snap) { feuilleTaille(document.getElementById("sheet-box"), snap); }

/* Mesure le contenu et choisit. */
function feuilleAuto(box) {
  if (!box || !sheetIsMobile()) return feuilleTaille(box, "full");
  if (box.querySelector(".sheet-scroll :is(form, textarea, input:is([type=text], [type=email], [type=search], [type=number], :not([type]))), .sheet-scroll main")) return feuilleTaille(box, "full");
  const avant = box.style.height, mvt = box.style.transition; box.style.transition = "none"; box.classList.remove("plein"); box.style.height = "auto";
  box._court = Math.ceil(box.offsetHeight); box.style.height = avant; void box.offsetHeight; box.style.transition = mvt;
  feuilleTaille(box, box._court <= window.innerHeight * SHEET_COURT ? "court" : "full");
}
/* Le contenu d'une petite fenêtre peut grandir après l'ouverture (liste chargée, repli ouvert) : elle suit. */
if (typeof ResizeObserver === "function") {
  const suit = new ResizeObserver(es => es.forEach(e => { const box = e.target.closest(".sheet-box"); if (box && box._snap === "court" && box.parentElement._ouverte && !box._tire) feuilleAuto(box); }));
  ["modal-content", "panel-host"].forEach(i => { const e = document.getElementById(i); if (e) suit.observe(e); });
}

/* Focus des fenêtres : à l'ouverture il entre dans la fenêtre (le conteneur, pas un champ : un champ ferait
   surgir le clavier sur téléphone), à la fermeture il revient à l'élément qui l'avait. */
const focusRetour = {};
function focusEntre(cle, racine) {
  if (!racine) return;
  if (!focusRetour[cle]) focusRetour[cle] = document.activeElement;
  racine.setAttribute("tabindex", "-1");
  try { racine.focus({ preventScroll: true }); } catch { /* sans effet */ }
}
function focusRend(cle) {
  const e = focusRetour[cle]; delete focusRetour[cle];
  if (e && e !== document.body && document.contains(e) && e.focus) { try { e.focus({ preventScroll: true }); } catch { /* sans effet */ } }
}

function openSheet() {
  const el = sheetEl();
  if (!el) return;
  el.classList.remove("hidden");
  focusEntre("sheet", document.getElementById("sheet-box"));
  el._ouverte = true; feuilleAuto(document.getElementById("sheet-box"));                                               // refermée avant l'image suivante : elle ne doit pas réapparaître
  requestAnimationFrame(() => { if (el._ouverte) el.classList.add("sheet-in"); });
  const scroll = el.querySelector(".sheet-scroll");
  if (scroll) scroll.scrollTop = 0;
}

function closeSheet() {
  const el = sheetEl();
  if (!el) return;
  Object.keys(plis).forEach(k => { if (k.startsWith("exstats.")) delete plis[k]; }); el.querySelectorAll("[data-disc]").forEach(d => delete plis[d.dataset.disc]); el.dispatchEvent(new CustomEvent("remballe", { bubbles: true }));   // la prochaine fiche s'ouvre repliée
  focusRend("sheet");
  if (typeof vue3dArreter === "function" && (el.querySelector(".v3-scene, .v3-flou") || document.getElementById("v3-plein"))) vue3dArreter();   // libère la vue d'une fiche, pas celle du plein écran de séance
  el._ouverte = false; el.classList.remove("sheet-in");
  const box = document.getElementById("sheet-box");
  if (box) { box.style.transition = ""; box.style.transform = ""; }
  document.body.classList.toggle("fenetre-pleine", [...document.querySelectorAll(".sheet-box.plein")].some(b => b.parentElement._ouverte));
  // laisse l'animation de sortie se jouer avant de masquer
  setTimeout(() => { if (!el._ouverte) el.classList.add("hidden"); },
    Math.round(240 * (typeof vit === "function" ? vit() : 1)) + 40);
}

/* Tirer vers le bas ferme, d'où qu'on parte : la barre, le titre, ou la page si elle est tout en haut. La barre seule ne
   suffit pas : sur iPhone elle touche le bord de l'écran, où le système prend le geste pour lui. Un doigt qui part sur un
   champ, un curseur ou un objet qui se manipule (touch-action: none) garde son usage. */
const TIRE_FERME = 110;                              // px, ou un geste vif
function tirable(box) {
  if (!box) return;
  const feuille = box.classList.contains("sheet-box"), grip = box.querySelector(".sheet-grip"), zone = box.querySelector(".sheet-scroll") || box;
  let g = null;
  const pose = (x, y, t) => { g = { x, y, d: 0, v: 0, t, t0: t, pris: false }; };
  const suit = (x, y, t) => {                                                     // vrai : le geste est à nous
    if (!g) return false;
    const dy = y - g.y, dx = x - g.x;
    if (!g.pris) {
      if (!dx && !dy) return false;
      if (dy <= Math.abs(dx)) { if (Math.abs(dy) + Math.abs(dx) > 3) g = null; return false; }
      g.pris = true; box._tire = true; box.style.transition = "none"; box.classList.add("tire");
    }
    const d = Math.max(0, dy);
    if (t > g.t) g.v = 0.6 * (d - g.d) / (t - g.t) + 0.4 * g.v;
    g.d = d; g.t = t; box.style.transform = `translateY(${d}px)`;
    return true;
  };
  const lache = (t, annule) => {
    if (!g) return; const fin = g; g = null; if (!fin.pris) return;
    box._tire = false; box.classList.remove("tire");
    const vif = t - fin.t < 120 && fin.d > 40 && (fin.v > 0.55 || fin.d / Math.max(1, t - fin.t0) > 0.4), ferme = !annule && (fin.d > TIRE_FERME || vif), croix = box.querySelector(".modal-close");
    box.style.transition = ""; box.style.transform = "";
    if (feuille) { if (ferme) croix.click(); return; }                         // la fiche et le panneau ont déjà leur sortie en glissant
    const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const a = box.animate([{ transform: `translateY(${fin.d}px)` }, { transform: ferme ? "translateY(100%)" : "none" }], { duration: calme ? 1 : 220, easing: "cubic-bezier(.32, .72, 0, 1)", fill: ferme ? "forwards" : "none" });
    if (ferme) a.finished.then(() => { croix.click(); a.cancel(); }).catch(() => {});
  };
  const libre = cible => {
    if (!sheetIsMobile() || cible.closest("input, textarea, select, .modal-close, .panel-retour")) return false;
    if (grip && grip.contains(cible)) return true;
    for (let e = cible; e && e !== box.parentElement; e = e.parentElement) if (e.scrollTop > 0 && e.scrollHeight > e.clientHeight || getComputedStyle(e).touchAction === "none") return false;
    if (zone.scrollTop > 0) return false;
    return !!cible.closest(".modal-header, .panel-title") || ![...box.querySelectorAll("textarea")].some(t => t.value.trim());      // un texte commencé : seulement par le titre ou la barre
  };
  box.addEventListener("touchstart", e => { if (e.touches.length > 1) { lache(e.timeStamp, true); return; } if (libre(e.target)) pose(e.touches[0].clientX, e.touches[0].clientY, e.timeStamp); else g = null; }, { passive: true });
  box.addEventListener("touchmove", e => { if (g && suit(e.touches[0].clientX, e.touches[0].clientY, e.timeStamp) && e.cancelable) e.preventDefault(); }, { passive: false });
  box.addEventListener("touchend", e => lache(e.timeStamp)); box.addEventListener("touchcancel", e => lache(e.timeStamp, true));
  if (!grip) return;
  /* à la souris (petite fenêtre d'ordinateur) : par la barre. Un simple appui, ou Entrée, ferme aussi. */
  grip.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" && sheetIsMobile()) { pose(e.clientX, e.clientY, e.timeStamp); try { grip.setPointerCapture(e.pointerId); } catch { /* sans effet */ } } });
  grip.addEventListener("pointermove", e => { if (e.pointerType === "mouse") suit(e.clientX, e.clientY, e.timeStamp); });
  let tire = 0;
  grip.addEventListener("pointerup", e => { if (e.pointerType === "mouse") { if (g && g.pris) tire = Date.now(); lache(e.timeStamp); } });
  grip.addEventListener("click", () => { if (Date.now() - tire > 300) box.querySelector(".modal-close").click(); });
  grip.addEventListener("keydown", e => { if (["Enter", " ", "ArrowDown"].includes(e.key)) { e.preventDefault(); box.querySelector(".modal-close").click(); } });
}
["#sheet-box", "#panel-box", "#session-modal .modal-box", "#picker .modal-box"].forEach(s => tirable(document.querySelector(s)));
window.addEventListener("resize", () => ["sheet-box", "panel-box"].forEach(id => {
  const box = document.getElementById(id);
  if (box && box._snap && box.parentElement._ouverte && !box._tire) box._snap === "court" ? feuilleAuto(box) : feuilleTaille(box, box._snap);
}));

/* ==================== FAVORIS ==================== */
function getFavorites() { return loadJSON(STORAGE_KEYS.favorites, []); }
function isFavorite(exId) { return getFavorites().includes(exId); }
function toggleFavorite(exId) {
  const list = getFavorites();
  const i = list.indexOf(exId);
  if (i >= 0) list.splice(i, 1); else list.push(exId);
  saveJSON(STORAGE_KEYS.favorites, list);
  return i < 0;
}
/* Tri stable qui remonte les favoris sans changer l'ordre relatif du reste */
function favoritesFirst(list) {
  const fav = new Set(getFavorites());
  return list.slice().sort((a, b) => (fav.has(b.id) ? 1 : 0) - (fav.has(a.id) ? 1 : 0));
}
function favButton(exId, cls = "") {
  const on = isFavorite(exId);
  return `<button type="button" class="fav-btn ${cls} ${on ? "fav-on" : ""}" data-fav="${esc(exId)}"
    aria-pressed="${on}" title="${on ? "Retirer des favoris" : "Ajouter aux favoris"}"
    aria-label="${on ? "Retirer des favoris" : "Ajouter aux favoris"}">${icon("star", on ? "on" : "")}</button>`;
}

/* Écouteur délégué : marche partout (bibliothèque, fiche, sélecteur) */
document.addEventListener("click", e => {
  const btn = e.target.closest(".fav-btn");
  if (!btn) return;
  e.stopPropagation();          // ne pas ouvrir la fiche en cliquant l'étoile
  const on = toggleFavorite(btn.dataset.fav);
  btn.classList.toggle("fav-on", on);
  btn.innerHTML = icon("star", on ? "on" : "");
  verse(btn.firstElementChild, on); haptique(on ? "succes" : "selection");
  btn.setAttribute("aria-pressed", String(on));
  btn.title = on ? "Retirer des favoris" : "Ajouter aux favoris";
  if (typeof renderLibrary === "function" && libState.favOnly) renderLibrary();
});

/* ==================== STATISTIQUES PAR EXERCICE ==================== */
/* Tout est recalculé depuis l'historique : aucune stat stockée en double. */
function exerciseStats(exId, lieu) {                                       // `lieu` : une seule salle (js/salles.js), undefined comprise ; sans deuxième argument, tout
  const h = (typeof getHistory === "function" ? getHistory() : [])
    .slice().sort((a, b) => a.date - b.date);
  const out = { seances: 0, series: 0, reps: 0, volume: 0, best: null, points: [], parPoids: [] };
  const byWeight = new Map();   // poids -> { reps, sets, repsMax }
  const tri = arguments.length > 1;
  for (const r of h) {
    let dayMax = null, seen = false;
    for (const ex of r.exercises || []) {
      if (ex.exId !== exId || tri && ex.lieu !== lieu) continue;
      seen = true;
      for (const s of ex.sets) {
        out.series++;
        out.reps += (s.reps || 0);
        out.tempsTenu = (out.tempsTenu || 0) + (s.secondes || 0);
        out.volume += (s.poids || 0) * (s.reps || 0);
        /* Les paliers de charge n'ont de sens que pour ce qui se
           compte en répétitions : un maintien n'entre pas dans ce
           tableau, il a sa propre unité. */
        if (s.reps && s.poids != null) {
          if (dayMax === null || s.poids > dayMax) dayMax = s.poids;
          if (!out.best || s.poids > out.best.poids ||
              (s.poids === out.best.poids && s.reps > out.best.reps))
            out.best = { poids: s.poids, reps: s.reps, date: r.date };
          // répartition des répétitions par palier de charge
          const w = byWeight.get(s.poids) || { poids: s.poids, reps: 0, sets: 0, repsMax: 0 };
          w.reps += s.reps; w.sets++; w.repsMax = Math.max(w.repsMax, s.reps);
          byWeight.set(s.poids, w);
        }
      }
    }
    if (seen) out.seances++;
    if (dayMax !== null) out.points.push({ date: r.date, poids: dayMax });
  }
  out.parPoids = [...byWeight.values()].sort((a, b) => b.poids - a.poids);
  // 1RM estimé (Epley) à partir du meilleur set : charge × (1 + reps/30)
  out.rm = out.best ? Math.round(out.best.poids * (1 + out.best.reps / 30)) : null;
  return out;
}

/* ==================== SCORE DE FORCE ==================== */
/* Force relative (1RM / poids de corps) placée dans les déciles de
   van den Hoek et al. 2024, J Sci Med Sport 27:734-742, tableaux 3 et 4
   (doi:10.1016/j.jsams.2024.07.005, licence CC BY 4.0) : 809 986
   participations en powerlifting sans équipement, contrôlé antidopage.
   Valeurs recopiées telles quelles, du 90e au 10e percentile. */
const FORCE_AGES = [[12, 17], [18, 35], [36, 59], [60, 79], [80, 200]];
const FORCE_PCT = [90, 80, 70, 60, 50, 40, 30, 20, 10];
const BAREME_FORCE = {
  "squat-barre": {
    f: [[1.95,1.77,1.65,1.55,1.45,1.36,1.26,1.15,1.01],[2.26,2.07,1.93,1.82,1.72,1.62,1.52,1.40,1.23],
        [2.05,1.85,1.73,1.61,1.51,1.41,1.30,1.17,1.01],[1.65,1.48,1.36,1.26,1.17,1.08,0.99,0.87,0.72],
        [1.01,0.96,0.90,0.78,0.67,0.55,0.49,0.32,0.29]],
    h: [[2.50,2.30,2.16,2.04,1.92,1.80,1.67,1.52,1.32],[2.83,2.63,2.50,2.38,2.28,2.17,2.06,1.93,1.75],
        [2.58,2.38,2.24,2.13,2.03,1.92,1.81,1.67,1.48],[2.16,1.98,1.85,1.74,1.62,1.50,1.38,1.23,1.04],
        [1.72,1.52,1.37,1.22,1.11,0.99,0.89,0.79,0.52]]
  },
  "developpe-couche-barre": {
    f: [[1.14,1.02,0.94,0.87,0.81,0.75,0.70,0.63,0.56],[1.35,1.20,1.10,1.03,0.96,0.90,0.84,0.77,0.67],
        [1.28,1.14,1.04,0.97,0.90,0.84,0.77,0.70,0.62],[1.04,0.93,0.85,0.77,0.72,0.67,0.62,0.56,0.49],
        [0.92,0.74,0.67,0.59,0.55,0.49,0.46,0.43,0.41]],
    h: [[1.63,1.49,1.40,1.32,1.24,1.17,1.09,0.99,0.85],[1.96,1.81,1.71,1.63,1.56,1.48,1.40,1.31,1.19],
        [1.92,1.77,1.67,1.59,1.51,1.44,1.36,1.26,1.13],[1.60,1.47,1.38,1.30,1.23,1.16,1.09,1.00,0.88],
        [1.31,1.21,1.10,1.00,0.93,0.86,0.80,0.73,0.61]]
  },
  "souleve-de-terre": {
    f: [[2.30,2.11,1.98,1.87,1.76,1.66,1.55,1.43,1.26],[2.66,2.45,2.30,2.17,2.06,1.94,1.82,1.68,1.49],
        [2.51,2.28,2.13,2.00,1.88,1.76,1.64,1.50,1.32],[2.19,1.98,1.85,1.71,1.60,1.49,1.39,1.27,1.11],
        [1.68,1.61,1.47,1.28,1.16,0.97,0.84,0.70,0.61]],
    h: [[2.90,2.69,2.53,2.41,2.28,2.15,2.01,1.85,1.61],[3.25,3.03,2.87,2.75,2.63,2.51,2.40,2.24,2.03],
        [2.98,2.75,2.59,2.46,2.34,2.22,2.09,1.95,1.75],[2.64,2.44,2.27,2.14,2.02,1.89,1.75,1.61,1.42],
        [2.30,2.07,1.81,1.63,1.50,1.40,1.24,1.12,0.96]]
  }
};

/* Score de force d'un exercice, ou la raison pour laquelle il manque.
   Renvoie { ratio, rang, age } ou { manque: "..." }. */
function scoreForce(exId, s) {
  const bareme = BAREME_FORCE[exId];
  if (!bareme) return null;
  const n = loadJSON(STORAGE_KEYS.nutrition, null) || {};
  const pesees = loadJSON(STORAGE_KEYS.weights, []);
  const derniere = pesees.reduce((a, w) => (!a || w.date > a.date ? w : a), null);
  const pdc = (derniere && derniere.kg) || +n.poids;
  if (n.sexe !== "h" && n.sexe !== "f") return { manque: "ton sexe" };
  if (!pdc) return { manque: "ton poids" };
  if (!s.best) return { manque: "une série lourde" };
  if (s.best.reps > 10) return { manque: "une série de 10 répétitions ou moins" };
  const age = +n.age || null;
  if (age && age < 12) return null;
  const tranche = age ? FORCE_AGES.findIndex(([a, b]) => age >= a && age <= b) : 1;
  const d = bareme[n.sexe][tranche];
  const ratio = Math.round(s.rm / pdc * 100) / 100;
  const k = d.findIndex(v => ratio >= v);   // premier décile atteint, du plus haut au plus bas
  const rang = k === 0 ? "au-dessus du 90e percentile"
    : k === -1 ? "sous le 10e percentile"
    : `entre le ${FORCE_PCT[k]}e et le ${FORCE_PCT[k - 1]}e percentile`;
  const [a, b] = FORCE_AGES[tranche];
  return { ratio, rang, age: b > 100 ? `${a} ans et plus` : `${a} à ${b} ans`, ageDevine: !age, qui: n.sexe === "f" ? "compétitrices" : "compétiteurs" };
}

/* Case « Score de force » du bloc de stats, vide si l'exercice n'a pas de barème */
function scoreForceItem(ex, s) {
  const sf = scoreForce(ex.id, s);
  if (!sf) return "";
  const source = `Référence : van den Hoek et al. 2024, <cite>Journal of Science and Medicine in Sport</cite>
    (licence CC BY), 809 986 participations de powerlifters sans équipement et contrôlés antidopage.
    Ce sont des compétiteurs : le 50e percentile y est déjà un très bon niveau de salle.`;
  if (sf.manque) return `<div class="exs-item exs-force"><span class="exs-lab">Score de force</span>
      <span class="exs-help">Il me manque ${sf.manque} pour te situer${sf.manque.startsWith("ton") ? " (à remplir dans Nutrition)" : ""}. ${source}</span></div>`;
  return `<div class="exs-item exs-force"><span class="exs-val">${sf.ratio.toLocaleString("fr-FR")} × ton poids</span>
      <span class="exs-lab">Score de force</span>
      <span class="exs-help">Ton 1RM estimé rapporté à ton poids de corps te place <strong>${sf.rang}</strong>
      des ${sf.qui} de ${sf.age}${sf.ageDevine ? " (âge non renseigné)" : ""}. ${source}</span></div>`;
}

/* Répartition des répétitions par palier de charge.
   Barres HORIZONTALES : l'étiquette est du texte ("72,5 kg") qui se lit
   de gauche à droite, et la longueur est le canal le plus précis pour
   comparer des quantités. Chaque barre porte sa valeur en clair. */
function repsPerWeightChart(parPoids, { max = 8 } = {}) {
  if (!parPoids.length) return "";
  const rows = parPoids.slice(0, max);
  const maxReps = Math.max(...rows.map(r => r.reps));
  return `<figure class="rpw" role="img"
      aria-label="Répétitions par charge : ${rows.map(r => `${fmtPoids(r.poids)}, ${r.reps} répétitions en ${r.sets} série(s)`).join(" ; ")}">
    ${rows.map(r => `
      <div class="rpw-row">
        <span class="rpw-lab">${fmtPoids(r.poids)}</span>
        <span class="rpw-track"><span class="rpw-bar" style="width:${Math.max(4, Math.round(r.reps / maxReps * 100))}%"></span></span>
        <span class="rpw-val"><strong>${r.reps}</strong> reps<span class="rpw-sets">, ${r.sets} série${r.sets > 1 ? "s" : ""}</span></span>
      </div>`).join("")}
    ${parPoids.length > max ? `<p class="video-hint">+ ${parPoids.length - max} autre(s) palier(s) plus léger(s).</p>` : ""}
  </figure>`;
}

/* Graphique d'évolution : une seule série (le poids max par séance).
   Série unique = pas de légende, le titre nomme la donnée. Trait 2 px,
   dernier point marqué (≥ 8 px) avec anneau de fond, valeur étiquetée
   uniquement au dernier point, grille discrète, info-bulle par point. */
function evolutionChart(points, { w = 320, h = 132, unit = "kg" } = {}) {
  if (points.length < 2) return "";
  if (unit === "kg") { points = points.map(p => ({ ...p, poids: versAff(p.poids) })); unit = uPoids(); }   // stocké en kg, lu dans l'unité choisie
  const padL = 32, padR = 58, padT = 14, padB = 22;   // padR : place pour l'étiquette de valeur
  const xs = points.map(p => p.date), ys = points.map(p => p.poids);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  let minY = Math.min(...ys), maxY = Math.max(...ys);
  if (minY === maxY) { minY -= 1; maxY += 1; }          // série plate : on aère
  const px = x => maxX === minX ? padL : padL + (x - minX) / (maxX - minX) * (w - padL - padR);
  const py = y => h - padB - (y - minY) / (maxY - minY) * (h - padT - padB);
  const last = points[points.length - 1];
  const fmtD = d => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

  return `<figure class="evo">
    <svg viewBox="0 0 ${w} ${h}" role="img"
         aria-label="Évolution du poids maximum : de ${ys[0]} ${unit} le ${fmtD(minX)} à ${last.poids} ${unit} le ${fmtD(last.date)}">
      <line class="evo-axis" x1="${padL}" y1="${h - padB}" x2="${w - padR}" y2="${h - padB}"/>
      <line class="evo-grid" x1="${padL}" y1="${padT}" x2="${w - padR}" y2="${padT}"/>
      <text class="evo-tick" x="${padL - 6}" y="${padT + 4}" text-anchor="end">${maxY}</text>
      <text class="evo-tick" x="${padL - 6}" y="${h - padB + 4}" text-anchor="end">${minY}</text>
      <text class="evo-tick" x="${padL}" y="${h - 6}">${fmtD(minX)}</text>
      <text class="evo-tick" x="${w - padR}" y="${h - 6}" text-anchor="end">${fmtD(last.date)}</text>
      <polyline class="evo-line" points="${points.map(p => `${px(p.date).toFixed(1)},${py(p.poids).toFixed(1)}`).join(" ")}"/>
      ${points.map(p => `<circle class="evo-dot" cx="${px(p.date).toFixed(1)}" cy="${py(p.poids).toFixed(1)}" r="6">
        <title>${fmtD(p.date)} : ${p.poids} ${unit}</title></circle>`).join("")}
      <circle class="evo-last-ring" cx="${px(last.date).toFixed(1)}" cy="${py(last.poids).toFixed(1)}" r="6"/>
      <circle class="evo-last" cx="${px(last.date).toFixed(1)}" cy="${py(last.poids).toFixed(1)}" r="4"/>
      <text class="evo-val" x="${(px(last.date) + 9).toFixed(1)}" y="${(py(last.poids) + 4).toFixed(1)}">${last.poids} ${unit}</text>
    </svg>
  </figure>`;
}

/* Bloc « mes stats » d'un exercice : replié par défaut, chiffres expliqués */
function exerciseStatsBlock(ex) {
  const ou = lieuxDe(ex.id), s = ou.length > 1 ? exerciseStats(ex.id, ou[0].lieu) : exerciseStats(ex.id);        // plusieurs salles : la dernière où tu l'as fait
  if (s.seances === 0) {
    return `<div class="disc-flat">
      <p class="disc-what">Tes statistiques personnelles sur ce mouvement apparaîtront ici
      dès ta première série validée en séance : évolution de la charge, meilleur set, volume cumulé.</p>
    </div>`;
  }
  const summary = `<span class="disc-title">Mes stats</span>
    <span class="disc-meta">${s.best ? `record ${fmtPoids(s.best.poids)} × ${s.best.reps}` : s.series + " séries"},
    ${s.seances} séance${s.seances > 1 ? "s" : ""}</span>`;
  const detail = `${ou.length > 1 ? lieuxHtml(ex.id, ou[0].lieu) + `<p class="exs-cap">À ${esc(lieuNom(ou[0].lieu))}, la dernière fois</p>` : ""}
    ${s.points.length >= 2 ? `<p class="exs-cap">Poids maximum par séance</p>${evolutionChart(s.points)}` : ""}
    ${s.parPoids.length ? `<p class="exs-cap">Répétitions par charge</p>${repsPerWeightChart(s.parPoids)}` : ""}
    <div class="exs-grid">
      ${s.best ? `<div class="exs-item"><span class="exs-val">${fmtPoids(s.best.poids)} × ${s.best.reps}</span>
        <span class="exs-lab">Meilleur set</span>
        <span class="exs-help">Ta série la plus lourde, le ${new Date(s.best.date).toLocaleDateString("fr-FR")}. C'est le repère à battre.</span></div>` : ""}
      ${s.rm ? `<div class="exs-item"><span class="exs-val">${fmtPoids(s.rm)}</span>
        <span class="exs-lab">1RM estimé</span>
        <span class="exs-help">La charge que tu lèverais une seule fois (formule d'Epley, à partir de ton meilleur set). C'est une <em>estimation</em> : ne la teste pas à froid.</span></div>` : ""}
      <div class="exs-item"><span class="exs-val">${s.reps ?? 0}</span>
        <span class="exs-lab">Répétitions</span>
        <span class="exs-help">Total de reps accumulées sur cet exercice, en ${s.series} série${s.series > 1 ? "s" : ""} et ${s.seances} séance${s.seances > 1 ? "s" : ""}.</span></div>
      <div class="exs-item"><span class="exs-val">${fmtPoids(s.volume, true)}</span>
        <span class="exs-lab">Volume cumulé</span>
        <span class="exs-help">Poids × reps additionnés. C'est le meilleur indicateur du travail total fourni : le faire grimper mois après mois, c'est progresser.</span></div>
      ${scoreForceItem(ex, s)}
    </div>`;
  return disclosure("exstats." + ex.id, {
    summary, detail, label: "Détails",
    what: `Deux lectures complémentaires. La <strong>courbe</strong> suit ton poids maximum par séance :
      elle monte = surcharge progressive réussie, un plateau de 3 séances dit qu'il faut changer quelque chose.
      Les <strong>barres</strong> montrent combien de répétitions tu as faites à chaque charge : c'est là qu'on
      voit si tu passes ton temps trop léger, ou si une charge lourde ne tient que 3 reps.`
  });
}

/* ==================== TYPE DE SÉANCE (calendrier) ==================== */
/* 7 types, chacun avec une couleur ET une initiale : la couleur ne porte
   jamais l'information seule (l'initiale + la légende la doublent). */
const SESSION_TYPES = {
  push:   { nom: "Push",   court: "PS", desc: "Poussée : pectoraux, épaules, triceps" },
  pull:   { nom: "Pull",   court: "PL", desc: "Tirage : dos, biceps" },
  jambes: { nom: "Jambes", court: "J",  desc: "Quadriceps, ischios, fessiers, mollets" },
  haut:   { nom: "Haut",   court: "H",  desc: "Haut du corps complet" },
  bas:    { nom: "Bas",    court: "B",  desc: "Bas du corps complet" },
  full:   { nom: "Full",   court: "F",  desc: "Full body : haut et bas dans la même séance" },
  libre:  { nom: "Libre",  court: "L",  desc: "Séance libre, hors modèle de split" }
};

const UPPER_GROUPS = ["pectoraux", "dos", "epaules", "biceps", "triceps"];
const LOWER_GROUPS = ["quadriceps", "ischios-fessiers", "mollets"];
const PUSH_GROUPS = ["pectoraux", "epaules", "triceps"];
const PULL_GROUPS = ["dos", "biceps"];

/* Type d'une séance enregistrée : d'abord son intitulé (issu du
   programme), sinon déduit des muscles réellement travaillés. */
function sessionType(r) {
  const n = r.sport ? "" : normalize(r.nom || "");             // un autre sport : seulement ses muscles
  if (n.includes("push") || n.includes("poussee")) return "push";
  if (n.includes("pull") || n.includes("tirage")) return "pull";
  if (n.includes("haut du corps") || n.includes("upper")) return "haut";
  if (n.includes("bas du corps") || n.includes("lower")) return "bas";
  if (n.includes("jambe") || n.includes("legs")) return "jambes";
  if (n.includes("full")) return "full";

  const groups = [...new Set([...(r.exercises || []).map(e => e.groupe), ...(r.groupes || [])])]
    .filter(g => g !== "abdos" && g !== "lombaires");
  if (groups.length === 0) return "libre";
  const up = groups.filter(g => UPPER_GROUPS.includes(g));
  const low = groups.filter(g => LOWER_GROUPS.includes(g));
  if (up.length && low.length) return "full";
  if (low.length) return low.length === 1 && low[0] === "mollets" ? "libre" : "jambes";
  if (up.every(g => PUSH_GROUPS.includes(g))) return "push";
  if (up.every(g => PULL_GROUPS.includes(g))) return "pull";
  return "haut";
}

/* Pastille de type : couleur de fond + initiale en encre contrastée */
function typeChip(type, extraCls = "") {
  const t = SESSION_TYPES[type] || SESSION_TYPES.libre;
  return `<span class="type-chip t-${type} ${extraCls}" title="${esc(t.nom)} : ${esc(t.desc)}">${t.court}</span>`;
}

function typeLegend() {
  return `<div class="type-legend">
    ${Object.keys(SESSION_TYPES).map(k =>
      `<span class="tl-item">${typeChip(k)}<span class="tl-nom">${SESSION_TYPES[k].nom}</span></span>`).join("")}
  </div>`;
}

/* ==================== CONFIGURATION DE L'ACCUEIL ==================== */
/* Ordre ET visibilité choisis par l'utilisateur, mémorisés. */
const HOME_CARDS_DEFAULT = [
  { key: "defis", on: true },
  { key: "next", on: true },
  { key: "acces", on: false },
  { key: "objectif", on: false },
  { key: "pr", on: false },
  { key: "mois", on: false },
  { key: "streak", on: false },
  { key: "serieCard", on: false },
  { key: "poids", on: false },
  { key: "liens", on: false }
];

const HOME_CARD_LABELS = {
  defis: "Défis de la semaine",
  next: "Prochaine séance",
  acces: "Accès Programme & Nutrition",
  objectif: "Objectif de la semaine",
  pr: "Dernier record",
  mois: "Résumé du mois",
  streak: "Streak (semaines d'affilée)",
  serieCard: "Carte série (calendrier + records)",
  poids: "Poids de corps",
  liens: "Liens rapides"
};

function getHomeCards() {
  /* Accueil épuré (v104) : les blocs doublons de l'onglet Suivi sont
     masqués une fois pour tous ; ils restent réactivables ensuite. */
  try {
    if (!localStorage.getItem("gymcoach.homeEpure")) {
      localStorage.removeItem(STORAGE_KEYS.homeCards); localStorage.setItem("gymcoach.homeEpure", "1");
    }
  } catch (e) { /* stockage indisponible */ }
  /* Accueil personnalisé : premium. Sans lui, l'accueil par défaut ; le choix est gardé pour un retour au premium. */
  if (typeof estPremium === "function" && !estPremium()) return HOME_CARDS_DEFAULT.slice();
  const saved = loadJSON(STORAGE_KEYS.homeCards, null);
  if (!Array.isArray(saved)) return HOME_CARDS_DEFAULT.slice();
  // fusion : les cartes ajoutées par une mise à jour apparaissent à la fin, sauf les défis, qui étaient déjà tout en haut
  const known = new Set(saved.map(c => c.key));
  const merged = saved.filter(c => HOME_CARD_LABELS[c.key]);
  for (const d of HOME_CARDS_DEFAULT) if (!known.has(d.key)) merged[d.key === "defis" ? "unshift" : "push"]({ ...d });
  return merged;
}
function saveHomeCards(list) { saveJSON(STORAGE_KEYS.homeCards, list); }
/* Repaint initial : app.js a rendu la bibliothèque avant que les
   favoris ne soient disponibles. */
if (typeof renderLibrary === "function") renderLibrary();

/* ---------- Info-bulle à l'appui long sur les boutons en icône seule ----------
   Pas de survol sur téléphone : maintenir le doigt 0,45 s affiche le nom du bouton. */
(function () {
  let minuteur = null, tip = null, jusqua = 0;
  const cache = () => { clearTimeout(minuteur); if (tip) { tip.remove(); tip = null; } };
  document.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse") return;
    const b = e.target.closest && e.target.closest("button[aria-label], [role=button][aria-label]");
    if (!b || (b.textContent || "").replace(/\s+/g, "").length > 2) return;      // seulement les boutons sans texte
    cache();
    minuteur = setTimeout(() => {
      const r = b.getBoundingClientRect();
      tip = document.createElement("div");
      tip.className = "tip-nom"; tip.textContent = b.getAttribute("aria-label");
      tip.style.left = Math.min(innerWidth - 80, Math.max(80, r.left + r.width / 2)) + "px";
      tip.style.top = Math.max(40, r.top - 8) + "px";
      document.body.appendChild(tip);
      jusqua = Date.now() + 500;
      setTimeout(cache, 1800);
    }, 450);
  }, { passive: true });
  ["pointerup", "pointercancel", "pointermove", "scroll"].forEach(t => document.addEventListener(t, () => clearTimeout(minuteur), { passive: true, capture: true }));
  document.addEventListener("click", e => { if (Date.now() < jusqua) { e.stopPropagation(); e.preventDefault(); } }, true);
})();
