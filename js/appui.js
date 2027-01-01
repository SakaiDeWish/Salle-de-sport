/* =========================================================
   Cisele : les boutons répondent
   Une onde part du doigt sur tous les boutons, et neuf gestes précis : le bouton devient la séance, la série validée en
   éclats de pierre, le poids qui roule, pause et lecture fondues, le mot qui roule, la loupe qui s'ouvre, la goutte entre
   les onglets, le refus, la suppression qui se casse. Rien ne bloque : l'action est toujours faite avant l'animation.
   Mouvements réduits : tout arrive sur place.
   ========================================================= */
const appuiCalme = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const APPUI_RESSORT = "cubic-bezier(.3, 1.5, .5, 1)", APPUI_DOUX = "cubic-bezier(.2, .8, .2, 1)";
const appuiVu = e => { if (!e || !e.isConnected) return null; const r = e.getBoundingClientRect(); return r.width && r.height && r.bottom > 0 && r.top < innerHeight ? r : null; };

/* ---------- L'onde ----------
   Elle attend 60 ms sous un doigt : un défilement qui part d'un bouton n'allume rien. */
const ONDE_NON = ".a-tenir, .btn-go, .tab, .cl-onglet, .cb, .pe-lecture, .op-gem-hero, .en-jauge, .bl *, .regle *, .onde-non, :disabled";
let ondeEn = null;
function ondeDoigt(b, x, y) {
  if (appuiCalme() || !b.isConnected) return null;
  const r = b.getBoundingClientRect(), s = getComputedStyle(b); if (!r.width) return null;
  if (s.position === "static") b.classList.add("onde-place");
  const c = document.createElement("span"), o = document.createElement("i"), dx = x - r.left, dy = y - r.top, R = Math.hypot(Math.max(dx, r.width - dx), Math.max(dy, r.height - dy));
  c.className = "onde-doigt"; c.setAttribute("aria-hidden", "true"); c.style.color = s.color;      // la couleur du moment : un onglet choisi passe au texte foncé, pas son onde if (parseFloat(s.borderTopLeftRadius) < 1) c.style.borderRadius = "12px";
  o.style.cssText = `left:${dx - R}px;top:${dy - R}px;width:${2 * R}px;height:${2 * R}px`; c.append(o); b.append(c);
  o.animate([{ transform: "scale(.06)" }, { transform: "none" }], { duration: Math.min(460, 280 + R * .5), easing: "cubic-bezier(.2, .7, .3, 1)", fill: "both" });
  return () => { const fin = () => c.remove(); o.animate([{ opacity: .2 }, { opacity: 0 }], { duration: 360, delay: 110, fill: "forwards" }).finished.then(fin, fin); };
}
document.addEventListener("pointerdown", e => {
  const b = e.button ? null : e.target.closest?.("button, a.btn, [role=button]"); if (ondeEn) ondeFin(false); if (!b || b.matches(ONDE_NON)) return;
  const m = ondeEn = { b, x: e.clientX, y: e.clientY, id: e.pointerId, fin: null, t: 0 }, part = () => { m.t = 0; m.fin = ondeDoigt(b, m.x, m.y); };
  if (e.pointerType === "touch") m.t = setTimeout(part, 60); else part();
}, { passive: true });
/* `touche` : le doigt s'est levé sur place, l'onde se joue même s'il est parti avant les 60 ms. */
function ondeFin(touche) { const m = ondeEn; ondeEn = null; if (!m) return; if (m.t) { clearTimeout(m.t); if (touche) m.fin = ondeDoigt(m.b, m.x, m.y); } m.fin?.(); }
document.addEventListener("pointermove", e => { if (ondeEn && ondeEn.t && e.pointerId === ondeEn.id && Math.hypot(e.clientX - ondeEn.x, e.clientY - ondeEn.y) > 8) ondeFin(false); }, { passive: true });
document.addEventListener("pointerup", () => ondeFin(true)); document.addEventListener("pointercancel", () => ondeFin(false));

/* ---------- Le bouton devient la séance ----------
   La séance est déjà ouverte dessous. Le bouton grandit, la pierre se pose, le nom et les exercices arrivent un par un, on a le
   temps de lire, puis le tout se referme sur l'en-tête de la séance. Un toucher passe la suite. */
let naitDe = null;
document.addEventListener("click", e => { const b = e.target.closest?.("button"), r = appuiVu(b?.querySelector(".home-cta-go, .jour-go") || b); naitDe = r && { r, t: performance.now() }; }, true);
const NAIT_MAX = 6, NAIT_LIT = 1500;            // exercices montrés ; temps de lecture une fois tout affiché
function seanceNait(nom, exos) {
  const d = naitDe, r = d && d.r, n = exos.length; naitDe = null; if (!d || !n || performance.now() - d.t > 2500 || appuiCalme()) return;
  document.querySelector(".nait")?.remove();
  const v = document.createElement("div"), k = Math.min(r.height / 2, 30), plus = n > NAIT_MAX + 1 ? n - NAIT_MAX : 0, vus = plus ? exos.slice(0, NAIT_MAX) : exos;
  const min = Math.max(10, Math.round((480 + exos.reduce((s, e) => { const x = parseInt(e.target, 10) || 3; return s + x * 40 + (x - 1) * (e.restSec || 90) + 45; }, 0)) / 60));
  const titre = nomSeance(nom).replace(/^Séance \d+\s*[:,-]?\s*/, "") || nomSeance(nom);
  v.className = "nait"; v.setAttribute("aria-hidden", "true");
  v.innerHTML = `<i class="nait-lueur" style="left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px"></i>
    <div class="nait-c"><div class="op-gem op-gem-nait" style="--poli:${maPierre().poli.toFixed(4)}"></div>
      <strong>${esc(titre)}</strong><p>~${min} min, ${n} exercice${n > 1 ? "s" : ""}</p>
      <ol>${vus.map(e => `<li><span>${esc(e.nom)}</span>${e.target ? `<b>${esc(e.target)}</b>` : ""}</li>`).join("")}${plus ? `<li class="nait-plus"><span>et ${plus} autres</span></li>` : ""}</ol></div>`;
  document.body.append(v);
  const c = v.querySelector(".nait-c"), pose = (e, t, K, ms = 420) => e.animate(K, { duration: ms, delay: t, easing: APPUI_DOUX, fill: "both" }), monte = y => [{ opacity: 0, transform: `translateY(${y}px)` }, { opacity: 1, transform: "none" }];
  v.animate([{ clipPath: `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round ${k}px)` }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], { duration: 620, easing: "cubic-bezier(.5, .05, .15, 1)", fill: "both" });
  v.animate([{ "--nuit": 0 }, { "--nuit": 1 }], { duration: 520, delay: 160, easing: "ease-in-out", fill: "both" });
  v.querySelector(".nait-lueur").animate([{ transform: "scale(.2)", opacity: .55 }, { transform: "none", opacity: 0 }], { duration: 1100, delay: 180, easing: "ease-out", fill: "both" });
  pose(c.children[0], 300, [{ opacity: 0, transform: "scale(.5) rotate(-24deg)" }, { opacity: 1, transform: "none" }], 640); pose(c.children[1], 420, monte(26), 500); pose(c.children[2], 500, monte(18));
  const L = [...c.querySelectorAll("li")]; L.forEach((l, i) => pose(l, 640 + i * 75, monte(14)));
  /* La sortie : le nom rejoint le titre de la séance et le voile se referme sur son en-tête. */
  let parti = false; const oter = () => v.remove();
  const sort = () => {
    if (parti) return; parti = true; clearTimeout(t); v.style.pointerEvents = "none";
    const h = appuiVu(document.getElementById("live-header")), q = appuiVu(document.getElementById("live-title")), s = c.children[1], o = s.getBoundingClientRect(), F = { duration: 520, easing: "cubic-bezier(.5, 0, .15, 1)", fill: "forwards" };
    for (const e of [c.children[0], c.children[2], c.children[3]]) e.animate([{ opacity: getComputedStyle(e).opacity }, { opacity: 0 }], { duration: 200, fill: "forwards" });
    if (q && o.width) s.animate([{ transform: "none" }, { transform: `translate(${q.left - o.left}px, ${q.top + q.height / 2 - o.top - o.height / 2}px) scale(.5)` }], F);
    v.animate([{ clipPath: "inset(0px 0px 0px 0px round 0px)", opacity: 1 }, { opacity: 1, offset: .9 }, { clipPath: h ? `inset(${Math.max(0, h.top)}px ${innerWidth - h.right}px ${Math.max(0, innerHeight - h.bottom)}px ${h.left}px round 28px)` : "inset(0px 0px 0px 0px round 0px)", opacity: 0 }], F).finished.then(oter, oter); setTimeout(oter, 900);
  };
  const t = setTimeout(sort, 640 + L.length * 75 + 420 + NAIT_LIT);
  v.addEventListener("click", sort);
}

/* ---------- Les éclats de pierre ----------
   Une demi-seconde, sans lumière qui reste. `x`, `y` : dans l'hôte, ou à l'écran si `fixe`. */
function eclats(hote, x, y, { n = 12, loin = 46, fixe = false } = {}) {
  if (appuiCalme()) return;
  for (let i = 0; i < n; i++) {
    const e = document.createElement("i"), a = i / n * Math.PI * 2 + Math.random() * .5, d = loin * (.6 + Math.random() * .6), t = 7 + Math.random() * 8, dx = Math.cos(a) * d, dy = Math.sin(a) * d;
    e.className = `eclat e${i % 3}${fixe ? " fixe" : ""}`; e.setAttribute("aria-hidden", "true"); e.style.cssText = `left:${x - t / 2}px;top:${y - t / 2}px;width:${t}px;height:${t}px;clip-path:polygon(50% 0,100% 62%,${20 + Math.random() * 40}% 100%,0 40%)`; hote.append(e);
    const fin = () => e.remove(); e.animate([{ transform: "scale(.4)", opacity: 1 }, { transform: `translate(${dx}px,${dy}px) rotate(${(Math.random() - .5) * 320}deg)`, opacity: 1, offset: .82 }, { transform: `translate(${dx * 1.15}px,${dy * 1.15 + 8}px) rotate(${(Math.random() - .5) * 420}deg) scale(.2)`, opacity: 0 }], { duration: 460, easing: "cubic-bezier(.2, .6, .45, 1)" }).finished.then(fin, fin);
  }
}

/* ---------- Le poids roule ----------
   Le champ garde la vraie valeur : les chiffres qui tournent sont posés dessus, en contenu CSS, le temps du geste. */
function rouleChamp(champ, avant, sens) {
  const boite = champ.parentElement, apres = champ.value; boite.querySelector(".roule")?.remove(); champ.classList.remove("roule-cache");
  if (appuiCalme() || avant === "" || apres === "" || avant === apres || !champ.offsetWidth) return;
  const s = getComputedStyle(champ), r = document.createElement("span"), h = champ.offsetHeight, dec = apres.length - avant.length;
  r.className = "roule"; r.setAttribute("aria-hidden", "true"); r.style.cssText = `left:${champ.offsetLeft}px;top:${champ.offsetTop}px;width:${champ.offsetWidth}px;height:${h}px;--h:${h}px;font-family:${s.fontFamily.replace(/"/g, "'")};font-size:${s.fontSize};font-weight:${s.fontWeight};font-variant-numeric:${s.fontVariantNumeric};letter-spacing:${s.letterSpacing};color:${s.color};justify-content:${s.textAlign === "center" ? "center" : "flex-end"}`;
  r.innerHTML = [...apres].map((c, i) => { const v = avant[i - dec] ?? ""; return `<i class="${v === c ? "" : sens > 0 ? "monte" : "descend"}" data-c="${c === "." ? "," : c}" data-v="${v === "." ? "," : v}"></i>`; }).join(""); boite.append(r); champ.classList.add("roule-cache");
  const fin = () => { r.remove(); if (!boite.querySelector(".roule")) champ.classList.remove("roule-cache"); };
  Promise.all([...r.children].filter(i => i.className).map((i, k, L) => i.animate(sens > 0 ? [{ "--y": "0px" }, { "--y": -h + "px" }] : [{ "--y": -h + "px" }, { "--y": "0px" }], { duration: 240, delay: (L.length - 1 - k) * 18, easing: APPUI_DOUX, fill: "both" }).finished)).then(fin, fin);
}

/* ---------- Pause et lecture ----------
   `mot` : « play » ou « pause », l'icône à montrer. Le triangle se coupe en deux barres. */
const FONDU = { play: ["polygon(33.3% 22.9%, 56.4% 36.5%, 56.4% 63.5%, 33.3% 77.1%)", "polygon(56.1% 36.4%, 79.2% 50%, 79.2% 50%, 56.1% 63.6%)"], pause: ["polygon(24% 16%, 41% 16%, 41% 84%, 24% 84%)", "polygon(59% 16%, 76% 16%, 76% 84%, 59% 84%)"] };
function fonduLecture(b, mot) {
  const avant = b.dataset.lecture || (b.querySelector('[href="#ic-play"]') ? "play" : "pause"); b.dataset.lecture = mot; if (avant === mot && b.querySelector("svg")) return;
  for (const s of b.querySelectorAll(":scope > svg, .fondu")) s.remove(); b.insertAdjacentHTML("beforeend", icon(mot));
  const svg = b.lastElementChild; if (appuiCalme() || !svg.getBoundingClientRect().width) return;
  if (getComputedStyle(b).position === "static") b.classList.add("onde-place");
  const r = svg.getBoundingClientRect(), o = b.getBoundingClientRect(), f = document.createElement("span"), fin = () => { f.remove(); svg.style.opacity = ""; };
  f.className = "fondu"; f.setAttribute("aria-hidden", "true"); f.style.cssText = `left:${r.left - o.left - b.clientLeft}px;top:${r.top - o.top - b.clientTop}px;width:${r.width}px;height:${r.height}px`; f.innerHTML = "<i></i><i></i>"; b.append(f); svg.style.opacity = 0;
  Promise.all([0, 1].map(i => f.children[i].animate([{ clipPath: FONDU[avant][i] }, { clipPath: FONDU[mot][i] }], { duration: 240, easing: APPUI_DOUX, fill: "both" }).finished)).then(fin, fin);
}

/* ---------- Le mot qui roule ---------- */
/* `change` pose le nouvel état du bouton : l'ancien mot part dans son ancienne couleur, le nouveau arrive dans la sienne. */
function motRoule(b, mot, change = () => {}) {
  b._mot?.();                                                                 // un second appui repart du mot affiché, sans doubler
  const texte = [...b.childNodes].find(x => x.nodeType === 3), avant = texte.nodeValue, teinte = getComputedStyle(b).color; change(); texte.nodeValue = mot;
  if (appuiCalme() || avant === mot || !appuiVu(b)) return;
  const z = document.createElement("span"), couleur = getComputedStyle(b).color; z.className = "roule mot"; z.setAttribute("aria-hidden", "true"); z.innerHTML = "<i></i><i></i>";
  const [part, vient] = z.children; part.dataset.c = avant; part.style.color = teinte; vient.dataset.c = mot; vient.style.color = couleur; b.classList.add("mot-cache"); b.append(z);
  const o = { duration: 260, easing: APPUI_DOUX, fill: "both" }, jeux = [part.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(-14px)", opacity: 0, offset: .5 }, { transform: "translateY(-14px)", opacity: 0 }], o), vient.animate([{ transform: "translateY(14px)", opacity: 0 }, { transform: "translateY(10px)", opacity: 0, offset: .25 }, { transform: "none", opacity: 1 }], o)];
  const fin = b._mot = () => { if (b._mot !== fin) return; b._mot = null; jeux.forEach(j => j.cancel()); z.remove(); b.classList.remove("mot-cache"); };
  Promise.all(jeux.map(j => j.finished)).then(fin, () => {});
}

/* ---------- La loupe ----------
   Un rond, qui se déroule en champ sur toute sa rangée (.rang-loupe). Il se replie quand on l'efface ou qu'on le quitte vide. */
const loupeHtml = (id, invite, nom, valeur = "", attrs = "") => `<div class="loupe"><button type="button" class="loupe-b" aria-label="${nom}" aria-expanded="${!!valeur}" aria-controls="${id}">${icon("search")}</button>
    <div class="loupe-z">${icon("search")}<input type="search" id="${id}" placeholder="${invite}" aria-label="${nom}" value="${esc(valeur)}" ${attrs}><button type="button" class="loupe-x onde-non" aria-label="Fermer la recherche">${icon("x")}</button></div></div>`;
function loupeOuvre(l, v, anime = true) {
  const g = l.closest(".rang-loupe"), b = l.querySelector(".loupe-b"), z = l.querySelector(".loupe-z"), i = l.querySelector("input"); if (g.classList.contains("ouverte") === v) return;
  const o = b.getBoundingClientRect(); g.classList.toggle("ouverte", v); b.setAttribute("aria-expanded", v);
  if (v) { if (document.activeElement !== i) i.focus({ preventScroll: true }); } else if (l.contains(document.activeElement)) b.focus({ preventScroll: true });
  const r = z.getBoundingClientRect(); if (!anime || appuiCalme() || !r.width) return;
  const rond = `inset(0px ${r.right - o.right}px 0px ${o.left - r.left}px round 24px)`, plein = "inset(0px 0px 0px 0px round 24px)";
  z.animate(v ? [{ clipPath: rond, opacity: 1 }, { clipPath: plein, opacity: 1 }] : [{ clipPath: plein, opacity: 1, visibility: "visible" }, { clipPath: rond, opacity: 1, visibility: "visible" }], { duration: v ? 340 : 240, easing: v ? "cubic-bezier(.3, 1.15, .4, 1)" : "ease-out" });
}
document.addEventListener("click", e => {
  const b = e.target.closest?.(".loupe-b, .loupe-x"); if (!b) return; const l = b.closest(".loupe"), i = l.querySelector("input"); e.preventDefault();
  if (b.matches(".loupe-b")) { haptique("leger"); loupeOuvre(l, true); return; }
  if (i.value) { i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); } loupeOuvre(l, false);
});
document.addEventListener("focusin", e => { const l = e.target.matches?.(".loupe input") && e.target.closest(".loupe"); if (l) loupeOuvre(l, true); });
document.addEventListener("focusout", e => { const i = e.target, l = i.matches?.(".loupe input") && i.closest(".loupe"); if (l) setTimeout(() => { if (l.isConnected && !i.value && !l.contains(document.activeElement)) loupeOuvre(l, false); }, 0); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && e.target.matches?.(".loupe input")) { e.stopPropagation(); e.target.closest(".loupe").querySelector(".loupe-x").click(); } }, true);

/* ---------- La goutte entre les onglets ----------
   `p` : la pastille, déjà posée à sa nouvelle place (js/opale.js). `d` : d'où elle vient. */
/* Deux bords, deux départs : celui de devant part, celui de derrière suit. Chacun sur une seule courbe, sans à-coup. */
const GOUTTE_MS = 550;
function goutte(p, d, a) {
  if (appuiCalme() || !d.w || !a.w) return;
  const doux = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, droite = a.x > d.x;
  return p.animate(Array.from({ length: 33 }, (_, i) => {
    const devant = doux(i / 32 / .75), derriere = doux((i / 32 - .25) / .75), h = a.h * (1 - .35 * (devant - derriere));
    const g = d.x + (a.x - d.x) * (droite ? derriere : devant), f = d.x + d.w + (a.x + a.w - d.x - d.w) * (droite ? devant : derriere);
    return { transform: `translate(${g}px, ${a.y + (a.h - h) / 2}px)`, width: f - g + "px", height: h + "px" };
  }), GOUTTE_MS);
}

/* Les onglets en haut d'une page (Suivi, Programme) : la pastille coule de l'ancien au nouveau. Le vrai fond revient à l'arrivée. */
document.addEventListener("click", e => {
  const b = e.target.closest?.(".segmented > .seg"), g = b?.parentElement, a = g?.querySelector(":scope > .seg.active"); if (!a || a === b || appuiCalme()) return;
  const place = e => { const G = g.getBoundingClientRect(), r = e.getBoundingClientRect(); return { x: r.left - G.left - g.clientLeft, y: r.top - G.top - g.clientTop, w: r.width, h: r.height }; }, de = place(a), teintes = [a, b].map(x => getComputedStyle(x).color);
  requestAnimationFrame(() => {
    if (!b.isConnected || !b.classList.contains("active") || !b.offsetWidth || Math.abs(place(b).y - de.y) > 2) return;
    g.querySelector(".goutte")?.remove(); g.querySelectorAll(".goutte-cache").forEach(x => x.classList.remove("goutte-cache"));
    /* Sans les fondus de .seg : sinon on lit le fond de départ (transparent), pas celui d'arrivée. */
    a.style.transition = b.style.transition = "none";
    const s = getComputedStyle(b), p = document.createElement("span");
    p.className = "goutte"; p.setAttribute("aria-hidden", "true"); p.style.backgroundImage = s.backgroundImage; p.style.backgroundColor = s.backgroundColor; p.style.borderRadius = s.borderRadius; p.style.clipPath = s.clipPath;
    g.classList.add("a-goutte"); g.prepend(p); b.classList.add("goutte-cache");
    /* La teinte de l'icône change quand la pastille passe dessous, pas au toucher. */
    [[a, teintes[0], .4, .6], [b, teintes[1], .38, .58]].forEach(([x, avant, t1, t2]) => { const apres = getComputedStyle(x).color; x.animate([{ color: avant }, { color: avant, offset: t1 }, { color: apres, offset: t2 }, { color: apres }], GOUTTE_MS); });
    /* Le fond revient avant les fondus, sinon il réapparaît en fondu à l'arrivée. */
    const v = goutte(p, de, place(b)), fin = () => { p.remove(); b.classList.remove("goutte-cache"); getComputedStyle(b).backgroundColor; a.style.transition = b.style.transition = ""; };
    v ? v.finished.then(fin, fin) : fin();
  });
}, true);

/* ---------- Non, pas encore ----------
   L'élément secoue la tête. `mot` : le bouton dit ce qui manque, puis reprend son texte. */
const refusMots = new WeakMap();
function refuse(e, mot) {
  if (!e) return; if (typeof haptique === "function") haptique("seuil");
  if (mot) { const g = refusMots.get(e) || { html: e.innerHTML }; clearTimeout(g.t); e.textContent = mot; e.classList.add("refuse"); g.t = setTimeout(() => { refusMots.delete(e); if (!e.classList.contains("refuse")) return; e.innerHTML = g.html; e.classList.remove("refuse"); }, 1700); refusMots.set(e, g); }
  if (!appuiCalme()) e.animate([0, -9, 8, -6, 4, 0].map(x => ({ translate: x + "px 0" })), { duration: 360, easing: "ease-out" });
}

/* ---------- Supprimer, ça se casse ----------
   À appeler juste avant de retirer `e`. Rend `recolle(e2)` pour « Annuler » : les morceaux reviennent former la ligne. */
function casse(e) {
  const r0 = appuiVu(e), rien = { recolle() {} }; if (appuiCalme() || !r0) return rien;
  const joue = (r, envers) => {
    const haut = Math.max(0, r.top), h = Math.min(innerHeight, r.bottom) - haut, grand = h > 260, C = r.width < 200 ? 4 : grand ? 5 : 7, L = Math.min(7, Math.max(1, Math.round(h / (grand ? 90 : 58)))), w = r.width / C, k = h / L, c = document.createElement("div");
    c.className = "casse"; c.setAttribute("aria-hidden", "true"); c.style.cssText = `left:${r.left}px;top:${haut}px;width:${r.width}px;height:${h}px`; document.body.append(c);
    for (let j = 0; j < L; j++) for (let i = 0; i < C * 2; i++) {
      const m = document.createElement("i"); m.className = "m" + Math.floor(Math.random() * 5); m.style.cssText = `left:${Math.floor(i / 2) * w}px;top:${j * k}px;width:${w + 1}px;height:${k + 1}px;clip-path:${i % 2 ? "polygon(0 0,100% 0,100% 100%)" : "polygon(0 0,100% 100%,0 100%)"}`; c.append(m);
      const K = [{ transform: "none", opacity: 1 }, ...(grand ? [{ opacity: 1, offset: .45 }] : []), { transform: `translate(${(Math.random() - .5) * 60}px,${50 + Math.random() * 50}px) rotate(${(Math.random() - .5) * 130}deg)`, opacity: 0 }];
      m.animate(envers ? K.reverse() : K, { duration: envers ? 300 : 460, delay: Math.random() * 60, easing: envers ? APPUI_DOUX : "cubic-bezier(.45, .05, .8, .6)", fill: "both" });
    }
    setTimeout(() => c.remove(), envers ? 370 : 540);
  };
  joue(r0, false);
  return { recolle(e2) { const r = appuiVu(e2); if (!r) return; joue(r, true); e2.animate([{ opacity: 0 }, { opacity: 0, offset: .8 }, { opacity: 1 }], { duration: 400 }); } };
}

/* ---------- Retirer un exercice : sa carte part sur le côté ----------
   `glisse(carte, autres)` à appeler juste avant de redessiner la liste : une copie s'en va, les suivantes remontent.
   `glisseRetour(autres)` avant de la redessiner pour « Annuler » : rend une fonction à qui donner la carte revenue.
   `autres` rend les éléments de la liste, dans l'ordre, carte comprise. Seule la position bouge, rien n'est recalculé en route. */
const glissePlace = x => { const r = x.getBoundingClientRect(); return [r.left, r.top]; };
function glisseSuit(T, autres, saut, attente) {                    // T : les places d'avant ; saut : rang de la carte partie (ou revenue si négatif)
  autres().forEach((x, j) => {
    const rang = saut >= 0 ? (j >= saut ? j + 1 : j) : (j === ~saut ? -1 : j > ~saut ? j - 1 : j), r = x.getBoundingClientRect(), a = T[rang]; if (!a) return;
    const d = a[1] - r.top, l = a[0] - r.left; if (Math.abs(d) + Math.abs(l) < 1 || Math.min(r.top, r.top + d) > innerHeight || Math.max(r.bottom, r.bottom + d) < 0) return;
    x.animate([{ transform: `translate(${l}px, ${d}px)` }, { transform: "none" }], { duration: 420, delay: attente, easing: "cubic-bezier(.25, 1, .35, 1)", fill: "backwards" });
  });
}
function glisse(e, autres) {
  const r = appuiVu(e); if (!r || appuiCalme()) return;
  const L = autres(), i = L.indexOf(e), T = L.map(glissePlace), f = e.cloneNode(true), dessus = e.closest(".modal, .panel-host, .builder, [role=dialog]");
  for (const x of [f, ...f.querySelectorAll("*")]) for (const a of [...x.attributes]) if (/^(id|name|for|data-.*)$/.test(a.name)) x.removeAttribute(a.name);
  f.classList.add("glisse"); f.inert = true; f.setAttribute("aria-hidden", "true");
  f.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;z-index:${dessus ? 3000 : 20}`;
  document.body.append(f); const oter = () => f.remove();
  f.animate([{ opacity: 1, transform: "none" }, { opacity: 1, offset: .55 }, { opacity: 0, transform: `translateX(${-Math.round(r.right + 12)}px)` }], { duration: 340, easing: "cubic-bezier(.5, 0, .75, .3)", fill: "forwards" }).finished.then(oter, oter); setTimeout(oter, 700);
  if (i >= 0) queueMicrotask(() => glisseSuit(T, autres, i, 130));
}
function glisseRetour(autres) {
  if (appuiCalme()) return () => {};
  const T = autres().map(glissePlace);
  return e => {
    const r = appuiVu(e), i = autres().indexOf(e); if (i < 0) return;
    glisseSuit(T, autres, ~i, 0);
    if (r) e.animate([{ opacity: 0, transform: `translateX(${-Math.round(r.right + 12)}px)` }, { opacity: 1, offset: .4 }, { opacity: 1, transform: "none" }], { duration: 400, easing: "cubic-bezier(.2, .8, .2, 1)", fill: "backwards" });
  };
}
