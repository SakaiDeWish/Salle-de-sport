/* =========================================================
   Ciselé : la continuité
   1. Un vrai ressort, calculé (position et vitesse connues à chaque instant) : tout mouvement peut être rattrapé en
      route par le doigt, puis repart de là où il est, à la vitesse où il est. Les images sont confiées au téléphone
      d'un bloc : le mouvement reste fluide même quand la page travaille.
   2. Une fenêtre naît de ce qu'on a touché et y retourne. On la tire vers le bas, ou depuis le bord gauche ; elle suit
      le doigt, l'élan compte, et la lâcher trop tôt la remet en place.
   Mouvements réduits : un simple fondu.
   ========================================================= */
const ressortCalme = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const ressortLent = () => (typeof vit === "function" ? vit() : 1.45) / 1.45;       // « animations douces » coupées : tout est plus vif

/* Écart et vitesse à l'instant t (s) d'un ressort lâché à l'écart x0, à la vitesse v0. w : raideur, z : amorti (1 : sans rebond). */
function ressortLit(x0, v0, w, z, t) {
  if (z >= 1) { const c = v0 + w * x0, e = Math.exp(-w * t); return [(x0 + c * t) * e, (c - w * (x0 + c * t)) * e]; }
  const wd = w * Math.sqrt(1 - z * z), b = (v0 + z * w * x0) / wd, e = Math.exp(-z * w * t), c = Math.cos(wd * t), s = Math.sin(wd * t);
  return [e * (x0 * c + b * s), e * ((b * wd - z * w * x0) * c - (x0 * wd + z * w * b) * s)];
}
/* Au-delà d'une limite, ça résiste de plus en plus, sans jamais bloquer net. */
const elastique = (d, taille) => (1 - 1 / (Math.abs(d) * .55 / taille + 1)) * taille * Math.sign(d);
/* Où s'arrêterait le doigt s'il continuait sur sa lancée (px, px/s). */
const elan = (d, v) => d + v * .3;

/* Un mouvement : un état (des nombres), et de quoi le dessiner. `peint(état)` rend [[élément, styles], …]. */
function mouvement(peint, depart) {
  let e = { ...depart }, v = {}, vol = null;
  const m = {
    /* L'état et la vitesse à cet instant, même en plein vol. */
    lit() {
      if (vol) { const t = Math.min(vol.T, Math.max(0, (vol.anims[0]?.currentTime ?? 0) / 1000)); for (const k in e) [e[k], v[k]] = vol.a(k, t); }
      return { e: { ...e }, v: { ...v } };
    },
    enVol: () => !!vol,
    pose(etat, vitesse = {}) { m.arrete(); Object.assign(e, etat); v = { ...vitesse }; for (const [n, s] of peint(e)) Object.assign(n.style, s); },
    arrete() { if (!vol) return; m.lit(); const { anims, filet } = vol; vol = null; clearTimeout(filet); for (const [n, s] of peint(e)) Object.assign(n.style, s); anims.forEach(a => a.cancel()); },
    va(but, { reponse = .42, amorti = 1, vitesse, fini } = {}) {
      m.arrete(); if (vitesse) v = { ...vitesse }; const w = 2 * Math.PI / (reponse * ressortLent()), de = { ...e }, dv = { ...v }, vers = { ...e, ...but };
      const a = (k, t) => { const [x, u] = ressortLit(de[k] - vers[k], dv[k] || 0, w, amorti, t); return [vers[k] + x, u]; }, fin = k => k === "p" || k === "s" ? .0012 : .4;
      let T = .12; while (T < 1.6 && Object.keys(vers).some(k => { const [x, u] = a(k, T); return Math.abs(x - vers[k]) > fin(k) || Math.abs(u) > fin(k) * 30; })) T += 1 / 60;
      const n = Math.ceil(T * 60), pistes = [];
      for (let i = 0; i <= n; i++) { const x = {}; for (const k in vers) x[k] = i === n ? vers[k] : a(k, i / 60)[0]; peint(x).forEach(([el, s], j) => (pistes[j] ||= [el, []])[1].push(s)); }
      T = n / 60; const anims = pistes.map(([el, f]) => el.animate(f, { duration: T * 1000, fill: "both" })), ici = vol = { T, a, anims, filet: 0 };
      const pose = () => { if (vol !== ici) return; vol = null; clearTimeout(ici.filet); e = vers; v = {}; for (const [el, s] of peint(e)) Object.assign(el.style, s); anims.forEach(x => x.cancel()); fini?.(); };
      anims[0].finished.then(pose, () => {}); ici.filet = setTimeout(pose, T * 1000 + 250);          // téléphone en veille : la fin arrive quand même
      return m;
    }
  };
  return m;
}

/* ---------- D'où vient une fenêtre ----------
   Le dernier objet touché, avec sa place au moment du toucher : un menu qui se referme ne la fait pas perdre. */
let ressortTouche = null;
const RESSORT_CARTES = "[data-zoom], .ex-card", RESSORT_SOURCES = "button, a[href], [role=button], summary, li";
const ressortCadre = el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, r: Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, r.height / 2, 60) }; };
const ressortBon = c => c && c.w >= 20 && c.h >= 20 && c.h < innerHeight * .75 && c.y < innerHeight - 8 && c.y + c.h > 8 && c.x < innerWidth - 8 && c.x + c.w > 8;
addEventListener("click", e => {
  const el = e.target.closest?.(RESSORT_CARTES) || e.target.closest?.(RESSORT_SOURCES), c = el && ressortCadre(el); ressortTouche = ressortBon(c) ? { el, c, t: performance.now() } : null;
}, true);
/* La page a pu être redessinée pendant que la fenêtre était ouverte : on cherche le même objet. */
function ressortRetrouve(s) {
  const la = x => x.getClientRects().length > 0; let el = s.el; if (el.isConnected && la(el)) return el;      // offsetParent est nul pour un objet fixe
  const d = Object.entries(el.dataset).filter(([, v]) => v && v.length < 80), q = el.id ? "#" + CSS.escape(el.id) : d.length ? el.tagName.toLowerCase() + d.map(([k, v]) => `[data-${k.replace(/[A-Z]/g, c => "-" + c.toLowerCase())}="${CSS.escape(v)}"]`).join("") : "";
  if (!q) return null; const loin = x => { const r = x.getBoundingClientRect(); return Math.hypot(r.left - s.c.x, r.top - s.c.y); };
  return [...document.querySelectorAll(q)].filter(la).sort((a, b) => loin(a) - loin(b))[0] || null;
}

/* ---------- Une fenêtre ----------
   Pendant qu'une fenêtre voyage, la pierre et le ciel attendent : le téléphone ne s'occupe que du trajet. Sous le doigt, ils vivent.
   Le ciel attend aussi sous une fenêtre qui le couvre en entier. */
const feuillesVole = document.getElementsByClassName("vole");                      // liste tenue à jour par le navigateur
const enVoyage = () => feuillesVole.length > 0 && !feuillesVole[0].classList.contains("tire");
const cielCouvert = () => enVoyage() || !feuillesVole.length && document.body.classList.contains("fenetre-pleine");
const FEUILLE_PRETE = { p: 1, x: 0, y: 0, s: 1, b: 0 };                            // p : de la source (0) à sa place (1) ; x, y, s : le doigt ; b : 1, elle part par le côté
function feuilleVie(box) {
  if (box._vie) return box._vie;
  const voile = document.createElement("div"); voile.className = "feuille-voile"; voile.setAttribute("aria-hidden", "true"); box.before(voile);
  let F = null, S = null, src = null, cache = null, ancre = { x: 0, y: 0 }, tour = 0;
  const mix = (a, b, t) => a + (b - a) * t, borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), plein = () => box.classList.contains("plein");
  const mesure = () => { part(); box.style.transform = "none"; const r = box.getBoundingClientRect(); F = { x: r.left, y: r.top, w: r.width, h: r.height }; };
  const peint = e => {
    const P = borne(e.p, 0, 1.2), d = Math.max(0, Math.hypot(e.x, e.y)), v = [voile, { opacity: String((plein() ? borne(P) * (1 - borne(d / F.h) * .7) : 0).toFixed(4)) }], coin = plein() ? 44 : 24;
    const r1 = plein() ? coin * Math.max(borne((1 - P) * 12), borne(d / 26)) : coin;
    if (!S) return [[box, { transform: e.b ? `translate3d(${Math.max(0, (1 - P) * (F.w + 12) + e.x).toFixed(2)}px, 0, 0)` : `translate3d(0, ${Math.max(0, (1 - P) * (F.h + 12) + e.y).toFixed(2)}px, 0)`, clipPath: `inset(${plein() ? 0 : -40}px 0 0 0 round ${r1.toFixed(1)}px ${r1.toFixed(1)}px 0 0)`, opacity: "1" }], v];
    const w = Math.max(8, mix(S.w, F.w, P)), h = Math.max(8, mix(S.h, F.h, P)), k = w / F.w, bas = Math.max(0, F.h - h / k), r = mix(S.r, Math.max(r1, coin * borne((1 - P) * 4)), borne(P * 3)) / k, sol = plein() ? r : mix(r, 0, borne(P * 1.4 - .4)), K = k * e.s;
    return [[box, { transform: `translate3d(${((S.x - F.x) * (1 - P) + e.x + ancre.x * (1 - e.s)).toFixed(2)}px, ${((S.y - F.y) * (1 - P) + e.y + ancre.y * (1 - e.s)).toFixed(2)}px, 0) scale(${K.toFixed(4)})`,
      clipPath: `inset(0 0 ${bas.toFixed(2)}px 0 round ${r.toFixed(1)}px ${r.toFixed(1)}px ${sol.toFixed(1)}px ${sol.toFixed(1)}px)`, opacity: borne(P / .13).toFixed(3) }], v];
  };
  const net = () => { for (const k of ["transform", "clipPath", "opacity", "willChange", "transformOrigin", "pointerEvents"]) box.style[k] = ""; voile.style.opacity = ""; box.classList.remove("tire", "vole"); box._tire = false; };
  /* Pendant le vol, l'objet touché laisse sa place vide : il est devenu la fenêtre. */
  const montre = () => { cache?.cancel(); cache = null; }, efface = () => { montre(); if (S && src?.isConnected) cache = src.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: "both" }); };
  const m = mouvement(peint, { ...FEUILLE_PRETE, p: 0 });
  /* Sans source, la course du doigt compte dans le trajet : un seul nombre à amener au bout. */
  const fond = (e, v) => { const L = (e.b ? F.w : F.h) + 12, k = e.b ? "x" : "y"; e.p = Math.min(1, e.p) - (e[k] + ancre[k] * (1 - e.s)) / L; e.x = e.y = 0; e.s = 1; v.p = (v.p || 0) - (v[k] || 0) / L; v.x = v.y = v.s = 0; };
  const part = () => { box.style.willChange = "transform"; box.style.transformOrigin = "0 0"; box.classList.add("vole"); };
  return box._vie = {
    enVol: m.enVol, nee: 0,
    ouvre() {
      const ici = ++tour, dejaLa = m.enVol(); box._vie.nee = performance.now(); box.style.pointerEvents = "";
      if (!dejaLa) { const t = ressortTouche; ressortTouche = null; S = null; src = null; if (t && performance.now() - t.t < 900 && !box.contains(t.el)) { S = t.c; src = t.el; } }
      /* Après le code qui ouvre : la taille de la fenêtre peut encore changer. Rien n'est affiché entre-temps. */
      queueMicrotask(() => {
        if (ici !== tour) return; const { e, v } = dejaLa ? m.lit() : { e: { ...FEUILLE_PRETE, p: 0 }, v: {} };
        if (ressortCalme()) { m.arrete(); net(); if (!dejaLa) box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 }); return; }
        m.arrete(); mesure(); if (!dejaLa) efface();
        m.pose(e, v); m.va(FEUILLE_PRETE, { reponse: S ? .46 : .42, amorti: S && !plein() ? .86 : 1, fini() { net(); const c = cache; cache = null; if (c) { const el = src; c.cancel(); if (!plein()) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 }); } } });
      });
    },
    /* `fini` : la fenêtre n'est plus à l'écran. La page dessous répond dès le début du retour. */
    ferme(fini) {
      const ici = ++tour, bout = () => { if (ici !== tour) return; net(); montre(); fini(); }; box.style.pointerEvents = "none";
      if (ressortCalme()) { m.arrete(); box.style.transform = "none"; const a = box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: "both" }); setTimeout(() => { bout(); a.cancel(); }, 130); return; }
      const { e, v } = F && (m.enVol() || box._tire) ? m.lit() : { e: { ...FEUILLE_PRETE }, v: {} }; m.arrete(); mesure();
      /* La source a pu bouger, disparaître ou sortir de l'écran : elle descend alors simplement. */
      const el = src && ressortRetrouve({ el: src, c: S }), c = el && ressortCadre(el); if (ressortBon(c) && !box.contains(el)) { S = c; src = el; } else { S = null; src = null; }
      if (!S) fond(e, v);
      efface(); m.pose(e, v); m.va({ ...FEUILLE_PRETE, p: 0, b: e.b }, { reponse: S ? .42 : .36, fini: bout });
      if (S && src) { cache?.cancel(); cache = src.animate([{ opacity: 0 }, { opacity: 0, offset: .3 }, { opacity: 1, offset: .62 }, { opacity: 1 }], { duration: 420 * ressortLent(), fill: "both" }); }
    },
    /* Le doigt prend la fenêtre, même en plein vol. */
    prend(x, y) { const { e } = m.enVol() ? m.lit() : { e: { ...FEUILLE_PRETE } }; m.arrete(); if (!m.enVol()) mesure(); m.pose(e); ancre = { x: x - F.x - e.x, y: y - F.y - e.y }; box._tire = true; box.classList.add("tire"); efface(); return e; },
    suit(e, vx, vy, cote) { if (!S) m.pose(cote ? { ...e, y: 0, b: 1 } : { ...e, x: 0, y: Math.max(0, e.y), b: 0 }, cote ? { x: vx } : { y: vy }); else m.pose({ ...e, s: 1 - borne(Math.hypot(e.x, Math.max(0, e.y)) / F.h * .55, 0, .3) }, { x: vx, y: vy }); },
    revient() {
      const { e, v } = m.lit(); if (!S) fond(e, v); m.pose(e, v); box._tire = false; m.va({ ...FEUILLE_PRETE, b: e.b }, { reponse: .38, amorti: 1, fini() { net(); montre(); } });
    },
    arrete() { tour++; m.arrete(); net(); montre(); }
  };
}

/* ---------- Tirer pour fermer ----------
   D'où qu'on parte : la barre, le titre, ou la page si elle est tout en haut. La barre seule ne suffit pas : sur iPhone elle
   touche le bord de l'écran, où le système prend le geste pour lui. Depuis le bord gauche, la fenêtre part de côté ; s'il y a
   une page précédente dans la fenêtre, on y revient. Un doigt qui part sur un champ, un curseur ou un objet qui se manipule
   (touch-action: none) garde son usage. */
const TIRE_FERME = 110, TIRE_BORD = 26;                                            // px
function tirable(box) {
  if (!box) return;
  const feuille = box.classList.contains("sheet-box"), grip = box.querySelector(".sheet-grip"), zone = box.querySelector(".sheet-scroll") || box, croix = () => box.querySelector(".modal-close");
  const simple = feuille ? null : mouvement(e => [[box, { transform: `translateY(${e.y.toFixed(2)}px)` }]], { y: 0 });
  const retour = () => [...box.querySelectorAll(".panel-retour:not(.hidden), .fg-retour")].find(b => b.offsetParent);
  let g = null, avale = 0;
  /* Un double toucher sur une carte ne doit pas appuyer sur ce qui arrive dessous : le toucher qui rattrape une fenêtre ne clique pas. */
  box.addEventListener("click", e => { if (performance.now() < avale) { avale = 0; e.stopPropagation(); e.preventDefault(); } }, true);
  /* La vitesse des 90 dernières millisecondes : un doigt posé un instant avant de lâcher ne lance plus rien. */
  const vitesse = t => { const b = g.pas.at(-1), l = g.pas.filter(p => b[0] - p[0] < 90); if (l.length < 2 || t - b[0] > 110) return [0, 0]; const a = l[0], d = Math.max(8, b[0] - a[0]) / 1000; return [(b[1] - a[1]) / d, (b[2] - a[2]) / d]; };
  const pose = (x, y, t, cible) => {
    g = { x, y, bord: feuille && sheetIsMobile() && x < TIRE_BORD, haut: libre(cible), sens: "", e: null, d: 0, pas: [[t, x, y]], cran: false };
    if (feuille && box._vie?.enVol() && box.parentElement._ouverte) { g.sens = "y"; g.e = box._vie.prend(x, y); g.attrape = true; avale = cible.closest(".modal-close") && performance.now() - box._vie.nee > 200 ? 0 : performance.now() + 500; }              // rattrapée en plein vol
    if (!g.bord && !g.haut && !g.sens) g = null;
  };
  const suit = (x, y, t) => {                                                     // vrai : le geste est à nous
    if (!g) return false;
    const dx = x - g.x, dy = y - g.y;
    if (!g.sens) {
      if (!dx && !dy) return false;
      if (g.bord && dx > 6 && dx > Math.abs(dy)) g.sens = "x"; else if (g.haut && dy > Math.abs(dx)) g.sens = "y";
      else { if (Math.abs(dx) + Math.abs(dy) > (g.bord ? 9 : 3)) g = null; return false; }
      g.retour = g.sens === "x" ? retour() : null;
      if (g.retour) box._tire = true; else if (feuille) g.e = feuilleVie(box).prend(x, y); else { box._tire = true; box.classList.add("tire"); g.e = { y: 0 }; }
    }
    g.pas.push([t, x, y]); if (g.pas.length > 24) g.pas.shift(); const [vx, vy] = vitesse(t);
    if (g.retour) { g.d = dx; const c = box.querySelector("#modal-content, #panel-host"); c.style.transform = `translateX(${elastique(Math.max(0, dx), innerWidth * .4).toFixed(1)}px)`; c.style.opacity = (1 - Math.min(.5, Math.max(0, dx) / innerWidth)).toFixed(3); }
    else {
      g.d = g.sens === "x" ? dx : dy; const bx = Math.max(dx, 0), y1 = dy < 0 && !g.attrape ? 0 : dy;
      if (feuille) box._vie.suit({ ...g.e, x: g.e.x + (g.sens === "x" ? bx : dx), y: g.e.y + (g.sens === "x" ? dy * .5 : y1) }, vx, vy, g.sens === "x"); else simple.pose({ y: Math.max(0, dy) }, { y: vy });
    }
    const cran = g.d > TIRE_FERME; if (cran !== g.cran) { g.cran = cran; haptique("leger"); }                                              // « tu peux lâcher »
    return true;
  };
  const lache = (t, annule) => {
    if (!g) return; const [vx, vy] = vitesse(t), fin = g; g = null; if (!fin.sens) return;
    const v = fin.sens === "x" ? vx : vy, ferme = !annule && v > -250 && (fin.d > TIRE_FERME || fin.d > 24 && elan(fin.d, v) > 190);
    if (fin.retour) {
      box._tire = false; const c = box.querySelector("#modal-content, #panel-host"), de = { transform: c.style.transform, opacity: c.style.opacity }; c.style.transform = c.style.opacity = "";
      if (ferme) { haptique("leger"); fin.retour.click(); } else if (!ressortCalme()) c.animate([de, { transform: "none", opacity: 1 }], { duration: 260, easing: "cubic-bezier(.2, .8, .2, 1)" });
      return;
    }
    if (feuille) { if (ferme) { croix().click(); box._tire = false; } else box._vie.revient(); return; }
    box._tire = false; const fini = () => { box.classList.remove("tire"); if (ferme) croix().click(); box.style.transform = ""; };
    if (ressortCalme()) { simple.pose({ y: 0 }); fini(); } else simple.va({ y: ferme ? box.offsetHeight + 20 : 0 }, { reponse: .36, vitesse: { y: vy }, fini });
  };
  const libre = cible => {
    if (!sheetIsMobile() || cible.closest("input, textarea, select, .modal-close, .panel-retour")) return false;
    if (grip && grip.contains(cible)) return true;
    for (let e = cible; e && e !== box.parentElement; e = e.parentElement) if (e.scrollTop > 0 && e.scrollHeight > e.clientHeight || getComputedStyle(e).touchAction === "none") return false;
    if (zone.scrollTop > 0) return false;
    return !!cible.closest(".modal-header, .panel-title") || ![...box.querySelectorAll("textarea")].some(t => t.value.trim());      // un texte commencé : seulement par le titre ou la barre
  };
  box.addEventListener("touchstart", e => { if (e.touches.length > 1) { lache(e.timeStamp, true); return; } pose(e.touches[0].clientX, e.touches[0].clientY, e.timeStamp, e.target); }, { passive: true });
  box.addEventListener("touchmove", e => { if (g && suit(e.touches[0].clientX, e.touches[0].clientY, e.timeStamp) && e.cancelable) e.preventDefault(); }, { passive: false });
  box.addEventListener("touchend", e => lache(e.timeStamp)); box.addEventListener("touchcancel", e => lache(e.timeStamp, true));
  if (!grip) return;
  /* à la souris (petite fenêtre d'ordinateur) : par la barre. Un simple appui, ou Entrée, ferme aussi. */
  grip.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" && sheetIsMobile()) { pose(e.clientX, e.clientY, e.timeStamp, grip); try { grip.setPointerCapture(e.pointerId); } catch { /* sans effet */ } } });
  grip.addEventListener("pointermove", e => { if (e.pointerType === "mouse") suit(e.clientX, e.clientY, e.timeStamp); });
  let tire = 0;
  grip.addEventListener("pointerup", e => { if (e.pointerType === "mouse") { if (g && g.sens) tire = Date.now(); lache(e.timeStamp); } });
  grip.addEventListener("click", () => { if (Date.now() - tire > 300) croix().click(); });
  grip.addEventListener("keydown", e => { if (["Enter", " ", "ArrowDown"].includes(e.key)) { e.preventDefault(); croix().click(); } });
}

/* ---------- La barre du bas ----------
   Elle répond dès que le doigt se pose. Glisser le doigt dessus fait défiler les onglets sous lui, avec un cran à chacun ;
   on arrive là où on lâche. Sortir par le haut annule. */
(function () {
  const nav = document.querySelector(".bottom-nav"); if (!nav) return;
  let g = null; const onglets = () => [...nav.querySelectorAll(".tab")].filter(t => t.offsetWidth);
  const vise = t => { nav.querySelectorAll("[data-vise]").forEach(x => { if (x !== t) delete x.dataset.vise; }); if (t) t.dataset.vise = ""; };
  nav.addEventListener("pointerdown", e => { const t = e.target.closest(".tab"); if (!t || e.button) return; g = { id: e.pointerId, x: e.clientX, t, l: null }; vise(t); });
  addEventListener("pointermove", e => {
    if (!g || e.pointerId !== g.id) return;
    if (!g.l) { if (Math.abs(e.clientX - g.x) < 10) return; g.l = onglets(); g.r = nav.getBoundingClientRect(); g.b = parseFloat(getComputedStyle(nav).borderLeftWidth) || 0; nav.classList.add("balaie"); try { nav.setPointerCapture(e.pointerId); } catch { /* sans effet */ } }
    const l = g.l, dehors = e.clientY < g.r.top - 70, x = e.clientX - g.r.left - g.b, t = l.reduce((a, b) => Math.abs(b.offsetLeft + b.offsetWidth / 2 - x) < Math.abs(a.offsetLeft + a.offsetWidth / 2 - x) ? b : a);
    const min = l[0].offsetLeft, max = l.at(-1).offsetLeft, w = t.offsetWidth, v = x - w / 2, p = v < min ? min + elastique(v - min, 40) : v > max ? max + elastique(v - max, 40) : v;
    const pilule = nav.querySelector(".nav-pill"); if (pilule) { pilule.style.setProperty("--x", p.toFixed(1) + "px"); pilule.style.setProperty("--w", w + "px"); }
    const c = dehors ? null : t; if (c !== g.t) { g.t = c; vise(c); if (c) haptique("selection"); }
  }, { passive: true });
  const fin = e => {
    if (!g || e.pointerId !== g.id) return; const { l, t } = g; g = null; vise(null); if (!l) return; nav.classList.remove("balaie");
    nav.dataset.glisse = "1"; setTimeout(() => delete nav.dataset.glisse, 80);
    if (e.type === "pointerup" && t && !t.classList.contains("active")) { haptique("leger"); activateView(t.dataset.view); }
  };
  addEventListener("pointerup", fin); addEventListener("pointercancel", fin);
  nav.addEventListener("click", e => { if (nav.dataset.glisse) { e.stopPropagation(); e.preventDefault(); } }, true);                   // le clic qui suit un glissement ne compte pas
})();
