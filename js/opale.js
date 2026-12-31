/* Cisele — animations du thème « Labradorite » (identifiant interne : opale, gardé pour ne pas perdre le réglage de chacun).
   Une seule idée, déclinée partout : la lumière. Elle arrive en cascade, elle
   glisse d'un onglet à l'autre, elle suit le doigt, elle onde quand on valide,
   elle respire pendant le repos. Rien ne bouge sans raison, et tout s'éteint si
   le thème n'est pas Labradorite ou si l'appareil demande de réduire les animations. */
const opaleOn = () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/* Les fonctions nées avec ce thème (opale interactive, ciel, défis, atelier, jalons, sons) sont
   disponibles dans TOUS les thèmes : seul leur habillage change, via des variables CSS. */
const opaleThemeActif = () => true;
const estOpale = () => document.documentElement.classList.contains("theme-opale");

/* ---------- 1. Pastille d'onglet qui glisse ---------- */
(function () {
  const nav = document.querySelector(".bottom-nav");
  if (!nav) return;
  const pastille = document.createElement("span");
  pastille.className = "nav-pill";
  pastille.setAttribute("aria-hidden", "true");
  nav.prepend(pastille);
  let ici = null, enVol = null;
  const place = () => {
    const act = nav.querySelector(".tab.active");
    if (!act || !estOpale() || nav.offsetWidth === 0 || nav.classList.contains("balaie")) return;   // doigt posé : c'est lui qui mène la pastille (js/ressort.js)
    const a = { x: act.offsetLeft, y: act.offsetTop, w: act.offsetWidth, h: act.offsetHeight }, avant = ici; ici = a;
    /* La goutte part d'où la pastille est vraiment (lâcher après un glissement, second appui en vol), pas de l'ancien onglet. */
    let d = null;
    if (avant && avant.x !== a.x && !pastille.classList.contains("sans-transition")) { const r = pastille.getBoundingClientRect(), n = nav.getBoundingClientRect(); d = { x: r.left - n.left - nav.clientLeft, y: r.top - n.top - nav.clientTop, w: r.width, h: r.height }; }
    for (const k in a) pastille.style.setProperty("--" + k, a[k] + "px");
    const v = d && goutte(pastille, d, a);
    if (!v) return;
    enVol = v; pastille.classList.add("en-goutte");                  // une seule animation à la fois : pas de transition CSS sous la goutte
    const fin = () => { if (enVol === v) pastille.classList.remove("en-goutte"); };
    v.finished.then(fin, fin);
  };
  new MutationObserver(place).observe(nav, { subtree: true, attributes: true, attributeFilter: ["class"] });
  new MutationObserver(() => { pastille.classList.add("sans-transition"); place(); requestAnimationFrame(() => requestAnimationFrame(() => pastille.classList.remove("sans-transition"))); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("resize", place);
  window.addEventListener("load", () => setTimeout(place, 50));
  setTimeout(place, 150);
})();

/* ---------- 3. Chiffres qui comptent ---------- */
function opaleCompte(racine) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !racine) return;
  const cibles = racine.querySelectorAll(".chrono-value, .streak-num, .goal-big, .stat-tile .chrono-value");
  cibles.forEach(el => {
    if (el.__compte || el.childNodes.length !== 1 || el.firstChild.nodeType !== 3) return;
    const texte = el.textContent;
    if (texte.includes(":")) return;                              // un chrono n'est pas un compteur
    const m = /^(\D*?)(\d(?:[\d\s  ]*\d)?(?:[.,]\d+)?)(\D*)$/.exec(texte.trim());
    if (!m) return;
    const brut = m[2].replace(/[\s  ]/g, "").replace(",", ".");
    const cible = parseFloat(brut);
    if (!Number.isFinite(cible) || cible === 0) return;
    const dec = (brut.split(".")[1] || "").length;
    const debut = performance.now(), duree = 900 * (typeof vit === "function" ? vit() : 1);
    el.__compte = true;
    const fin = () => { el.textContent = texte; el.__compte = false; };
    const pas = t => {
      const k = Math.min(1, (t - debut) / duree), e = k === 1 ? 1 : 1 - Math.pow(2, -10 * k);   // easeOutExpo
      if (k === 1) return fin();
      el.textContent = m[1] + (cible * e).toLocaleString("fr-FR", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + m[3];
      requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
  });
}
(function () {
  const vues = document.querySelectorAll(".view");
  const obs = new MutationObserver(lot => lot.forEach(m => {
    if (m.target.classList.contains("active") && !(m.oldValue || "").split(" ").includes("active"))
      setTimeout(() => opaleCompte(m.target), 120);              // après le rendu de la vue
  }));
  vues.forEach(v => obs.observe(v, { attributes: true, attributeFilter: ["class"], attributeOldValue: true }));
  window.addEventListener("load", () => setTimeout(() => opaleCompte(document.querySelector(".view.active")), 350));
})();

/* ---------- 5. Éclats de pierre à la validation + balayage quand on progresse ---------- */
function opaleValidation(cb) {
  /* Après le rendu : ils suivent la carte si la page défile. Une série recollée par « Annuler » a déjà son geste. */
  queueMicrotask(() => {
    const carte = cb && cb.closest(".live-ex"), v = appuiVu(cb); if (!carte || !v || document.querySelector(".casse")) return;
    const c = carte.getBoundingClientRect(); if (getComputedStyle(carte).position === "static") carte.style.position = "relative";
    eclats(carte, v.left - c.left - carte.clientLeft + v.width / 2, v.top - c.top - carte.clientTop + v.height / 2);
  });
  if (!opaleOn() || !cb) return;
  const ligne = cb.closest(".cb-row");
  if (ligne) {
    if (ligne.querySelector(".set-trend-up")) {                    // mieux que la dernière fois : reflet sur toute la carte
      const carte = cb.closest(".live-ex");
      if (carte) {
        const b = document.createElement("span");
        b.className = "balayage";
        carte.appendChild(b);
        setTimeout(() => b.remove(), 700);
      }
    }
  }
}

/* ---------- 6. Lueur qui suit le doigt ---------- */
(function () {
  const SEL = ".card, .btn-ghost, .chip";
  let actif = null, minuteur = null;
  const pose = e => {
    if (!opaleOn()) return;
    const el = e.target.closest && e.target.closest(SEL);
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", (e.clientX - r.left) + "px");
    el.style.setProperty("--my", (e.clientY - r.top) + "px");
    if (actif !== el) { if (actif) actif.classList.remove("lueur"); actif = el; }
    el.classList.add("lueur");
    clearTimeout(minuteur);
  };
  const eteint = () => { minuteur = setTimeout(() => { if (actif) { actif.classList.remove("lueur"); actif = null; } }, 40); };
  document.addEventListener("pointerdown", pose, { passive: true });
  document.addEventListener("pointermove", e => { if (e.pressure > 0 || e.pointerType === "mouse") pose(e); }, { passive: true });
  document.addEventListener("pointerup", eteint, { passive: true });
  document.addEventListener("pointercancel", eteint, { passive: true });
})();

/* ---------- 7. Reflet selon l'inclinaison (sur demande) ---------- */
const OPALE_TILT_CLE = "gymcoach.tilt";
let opaleTilt = null;
async function opaleTiltActive(on) {
  try { localStorage.setItem(OPALE_TILT_CLE, on ? "1" : "0"); } catch { /* stockage indisponible */ }
  if (!on) {
    if (opaleTilt) { window.removeEventListener("deviceorientation", opaleTilt.ecoute); cancelAnimationFrame(opaleTilt.raf); opaleTilt = null; }
    document.documentElement.style.removeProperty("--tx"); document.documentElement.style.removeProperty("--ty");
    return true;
  }
  if (!("DeviceOrientationEvent" in window)) return false;
  if (typeof DeviceOrientationEvent.requestPermission === "function") {   // iOS : permission explicite, geste requis
    try { if ((await DeviceOrientationEvent.requestPermission()) !== "granted") return false; } catch { return false; }
  }
  if (opaleTilt) return true;
  const etat = { tx: 0, ty: 0, cx: 0, cy: 0, raf: 0 };
  etat.ecoute = e => {
    if (e.gamma == null) return;
    etat.cx = Math.max(-1, Math.min(1, e.gamma / 28));
    etat.cy = Math.max(-1, Math.min(1, ((e.beta || 0) - 45) / 28));
  };
  const boucle = () => {
    etat.tx += (etat.cx - etat.tx) * 0.1; etat.ty += (etat.cy - etat.ty) * 0.1;      // lissage : pas de saccade
    if (opaleOn()) {
      const s = document.documentElement.style;
      const x = etat.tx.toFixed(2), y = etat.ty.toFixed(2);            // téléphone immobile : on n'écrit rien, rien n'est recalculé
      if (x !== etat.x) s.setProperty("--tx", etat.x = x);
      if (y !== etat.y) s.setProperty("--ty", etat.y = y);
    }
    etat.raf = requestAnimationFrame(boucle);
  };
  window.addEventListener("deviceorientation", etat.ecoute);
  etat.raf = requestAnimationFrame(boucle);
  opaleTilt = etat;
  return true;
}
if (localStorage.getItem(OPALE_TILT_CLE) === "1" && !(typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function")) opaleTiltActive(true);

/* =========================================================
   INTERFACE OPALE — menu « + », jalons en plein écran, fin de séance
   ========================================================= */

/* ---------- Bouton « + » : Programme, Ajouter, Bibliothèque, Nutrition ----------
   La barre du bas se réduit à Accueil / Suivi / Séance ; ce qui sert moins
   souvent s'ouvre ici, en haut à droite de chaque écran. */
(function () {
  const bouton = document.createElement("button");
  bouton.id = "opale-plus";
  bouton.type = "button";
  bouton.className = "opale-plus";
  bouton.setAttribute("aria-label", "Plus d'écrans");
  bouton.setAttribute("aria-haspopup", "menu");
  bouton.setAttribute("aria-expanded", "false");
  bouton.innerHTML = icon("plus");
  const menu = document.createElement("div");
  menu.id = "opale-menu";
  menu.className = "opale-menu hidden";
  menu.setAttribute("role", "menu");
  const ITEMS = [["ajouter", "plus", "Ajouter un exercice"], ["sport", "swap", "J'ai fait un autre sport"],
                 ["bibliotheque", "book", "Bibliothèque"], ["nutrition", "apple", "Nutrition"], ["defis", "target", "Défis"], ["atelier", "gem", "Atelier de la pierre"],
                 ["vacances", "sun", "Mode vacances"], ["decouvrir", "bulb", "Découvrir Cisele"]];
  const item = (attr, ic, lab) => `<button type="button" role="menuitem" ${attr}>${icon(ic)}<span>${lab}</span></button>`;
  /* Le libellé du mode vacances suit son état : on reconstruit le menu à chaque ouverture. */
  const remplit = () => {
    const enVac = typeof vacancesEnCours === "function" && !!vacancesEnCours();
    menu.innerHTML = ITEMS.map(([v, ic, lab]) =>
      item(`data-go-opale="${v}"`, ic, v === "vacances" && enVac ? "Terminer les vacances"
        : v === "vacances" && typeof estPremium === "function" && !estPremium() ? lab + ' <em class="om-prem">Premium</em>' : lab)).join("");
  };
  /* Dernière séance vieille de plusieurs jours : d'où partir ? (même choix que dans Réglages) */
  const choixVacances = debut => {
    menu.innerHTML = `<p class="om-titre">Mode vacances, à partir de quand ?</p>`
      + item(`data-vac-menu="${debut}"`, "calendar", "Depuis le " + new Date(debut).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }))
      + item(`data-vac-menu="maintenant"`, "sun", "Aujourd'hui")
      + item(`data-vac-menu="retour"`, "chevron-left", "Retour");
    menu.querySelector("[data-vac-menu]").focus();
  };
  remplit();
  document.body.append(bouton, menu);
  const ferme = () => { menu.classList.add("hidden"); bouton.setAttribute("aria-expanded", "false"); bouton.classList.remove("ouvert"); };
  /* Une fenêtre ouverte (fiche, réglages, bibliothèque…) laisse voir le bouton au-dessus d'elle : il devient sa croix. */
  const fiches = ["modal", "panel"].map(id => document.getElementById(id)).filter(Boolean);     // la fiche passe devant le panneau
  const fiche = () => fiches.find(f => f._ouverte);
  /* « Ajouter un exercice » et « Défis » s'ouvrent en pleine page, sans onglet à elles : la croix ramène à l'écran d'avant. */
  const pages = ["ajouter", "defis"].map(v => document.getElementById("view-" + v)); let avant = "accueil";
  const surPage = () => pages.some(p => p.classList.contains("active") && !p.classList.contains("as-panel"));
  const croix = () => { const f = !!fiche() || surPage(); bouton.classList.toggle("croix", f); bouton.classList.toggle("page", f && !fiche()); bouton.setAttribute("aria-label", f ? "Fermer la fenêtre" : "Plus d'écrans"); };
  [...fiches, ...pages].forEach(f => new MutationObserver(croix).observe(f, { attributes: true, attributeFilter: ["class"] }));
  bouton.addEventListener("click", e => {
    e.stopPropagation();
    const f = fiche();
    if (f) { ferme(); f.querySelector(".modal-close").click(); return; }
    if (surPage()) { ferme(); activateView(avant); avant = "accueil"; return; }
    const ouvre = menu.classList.contains("hidden");
    if (ouvre) remplit();
    menu.classList.toggle("hidden", !ouvre);
    bouton.setAttribute("aria-expanded", String(ouvre));
    bouton.classList.toggle("ouvert", ouvre);
  });
  menu.addEventListener("click", e => {
    const v = e.target.closest("[data-vac-menu]");
    if (v) {
      if (v.dataset.vacMenu === "retour") { remplit(); return; }
      ferme(); vacancesDemarrer(v.dataset.vacMenu === "maintenant" ? Date.now() : +v.dataset.vacMenu); return;
    }
    const b = e.target.closest("[data-go-opale]");
    if (!b) return;
    if (b.dataset.goOpale === "vacances") {
      if (vacancesEnCours()) { ferme(); vacancesArreter(); return; }
      if (typeof estPremium === "function" && !estPremium()) { ferme(); premiumPour("vacances"); return; }
      const debut = vacancesDebutDepuisDerniere();
      if (debut) { choixVacances(debut); return; }               // le menu reste ouvert
      ferme(); vacancesDemarrer(Date.now()); return;
    }
    ferme();
    if (["ajouter", "defis"].includes(b.dataset.goOpale)) avant = (document.querySelector(".view.active:not(.as-panel)")?.id || "view-accueil").slice(5);
    if (b.dataset.goOpale === "decouvrir") { ouvrirDecouvrir(); return; }
    if (b.dataset.goOpale === "defis") { ouvrirDefis(); return; }
    if (b.dataset.goOpale === "sport") { ouvrirSport(); return; }
    if (b.dataset.goOpale === "atelier") { if (typeof ouvrirAtelier === "function") ouvrirAtelier(); return; }
    activateView(b.dataset.goOpale);
  });
  /* composedPath : un clic sur une entrée remplacée entre-temps (sous-menu) reste « dans » le menu. */
  document.addEventListener("click", e => { if (!e.composedPath().includes(menu) && e.target !== bouton) ferme(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") ferme(); });
  /* « + » et Réglages flottent sur l'écran : ils s'effacent quand on descend, pour ne rien recouvrir, et reviennent quand on remonte. */
  let repere = 0;                                          // un attribut, pas une classe : js/pierre.js redessine tout quand les classes de <html> changent
  window.addEventListener("scroll", () => {
    const y = window.scrollY, d = y - repere, fin = defileur().scrollHeight - innerHeight - y < 40;     // tout en bas, le rebond d'iOS n'est pas une remontée
    if (y < 60) { document.documentElement.removeAttribute("data-haut-cache"); repere = y; return; }
    if (Math.abs(d) < 14 || (d < 0 && fin)) return;
    repere = y; document.documentElement.toggleAttribute("data-haut-cache", d > 0); if (d > 0) ferme();
  }, { passive: true });
})();

/* ---------- Jalons : un badge, un écran ---------- */
(function () {
  let jalon = null, indice = 0, balayage = null;
  const construit = () => {
    jalon = document.createElement("div");
    jalon.id = "opale-jalon";
    jalon.className = "opale-jalon hidden";
    jalon.setAttribute("role", "dialog");
    jalon.setAttribute("aria-modal", "true");
    jalon.innerHTML = `
      <button type="button" class="oj-close" aria-label="Fermer">${icon("x")}</button>
      <div class="oj-scene" id="oj-scene"><div class="op-gem op-gem-jalon" id="oj-gem"><span class="op-gem-ico" id="oj-ico"></span></div></div>
      <h2 class="oj-titre" id="oj-titre"></h2>
      <span class="oj-pill" id="oj-pill"></span>
      <p class="oj-desc" id="oj-desc"></p>
      <p class="oj-gain" id="oj-gain"></p>
      <div class="oj-barre" id="oj-barre"><span class="oj-fill" id="oj-fill"></span><span class="oj-val" id="oj-val"></span></div>
      <div class="oj-nav">
        <button type="button" class="oj-fleche" data-oj="-1" aria-label="Jalon précédent">${icon("chevron-left")}</button>
        <span class="oj-compte" id="oj-compte"></span>
        <button type="button" class="oj-fleche" data-oj="1" aria-label="Jalon suivant">${icon("chevron-right")}</button>
      </div>`;
    document.body.appendChild(jalon);
    jalon.querySelector(".oj-close").addEventListener("click", ferme);
    jalon.querySelectorAll("[data-oj]").forEach(b => b.addEventListener("click", () => va(+b.dataset.oj)));
    const scene = jalon.querySelector("#oj-scene");
    scene.addEventListener("pointerdown", e => { balayage = { x: e.clientX }; });
    window.addEventListener("pointerup", e => {
      if (!balayage || jalon.classList.contains("hidden")) { balayage = null; return; }
      const dx = e.clientX - balayage.x; balayage = null;
      if (Math.abs(dx) > 50) va(dx < 0 ? 1 : -1);
    });
    document.addEventListener("keydown", e => {
      if (jalon.classList.contains("hidden")) return;
      if (e.key === "Escape") ferme(); else if (e.key === "ArrowRight") va(1); else if (e.key === "ArrowLeft") va(-1);
    });
  };
  const rend = (sens) => {
    const B = computeBadges(), b = B[indice];
    if (!b) return;
    const gem = jalon.querySelector("#oj-gem");
    gem.classList.toggle("allume", b.ok);
    const v = badgeVu(b), metal = badgeMetal(b);
    jalon.querySelector("#oj-ico").innerHTML = icon(v.ico);
    jalon.querySelector("#oj-titre").textContent = v.nom;
    const pill = jalon.querySelector("#oj-pill");
    pill.textContent = metal[1] + ", " + (b.ok ? "obtenu" + (b.date ? " le " + new Date(b.date).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "") : "à débloquer");
    pill.dataset.metal = metal[0];
    pill.classList.toggle("ok", b.ok);
    jalon.querySelector("#oj-desc").textContent = v.desc;
    jalon.querySelector("#oj-gain").innerHTML = `${icon("star")} ${b.ok ? `${b.etoiles} étoile${b.etoiles > 1 ? "s" : ""} gagnée${b.etoiles > 1 ? "s" : ""}` : `+${b.etoiles} étoile${b.etoiles > 1 ? "s" : ""} à l'obtention`}`;
    const part = b.ok ? 1 : (b.binaire ? 0 : Math.max(0, Math.min(1, b.val / b.cible)));
    jalon.querySelector("#oj-barre").classList.toggle("sans", !b.ok && b.binaire);
    jalon.querySelector("#oj-fill").style.width = Math.round(part * 100) + "%";
    jalon.querySelector("#oj-val").textContent = b.ok ? "Accompli" : (b.binaire ? "Pas encore" : badgeAvance(b));
    jalon.querySelector("#oj-compte").textContent = (indice + 1) + " / " + B.length;
    if (sens && !window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      gem.animate([{ transform: `translateX(${sens * 90}px) scale(0.85)`, opacity: 0 }, { transform: "none", opacity: 1 }],
        { duration: 460, easing: "cubic-bezier(0.34, 1.4, 0.64, 1)" });
  };
  const va = d => { const n = computeBadges().length; indice = (indice + d + n) % n; rend(d); };
  const ferme = () => { if (jalon) jalon.classList.add("hidden"); };
  document.addEventListener("click", e => {
    if (!opaleThemeActif()) return;
    const t = e.target.closest("[data-badge]");
    if (!t) return;
    ouvre(+t.dataset.badge);
  });
  const ouvre = window.ouvrirBadge = i => {
    if (!jalon) construit();
    indice = i;
    rend(0);
    jalon.classList.remove("hidden");
    jalon.querySelector(".oj-close").focus({ preventScroll: true });
  };
})();

/* ---------- Fin de séance : le joyau s'illumine et les chiffres comptent ---------- */
(function () {
  const resume = document.getElementById("seance-summary");
  if (!resume) return;
  new MutationObserver(() => {
    if (!opaleOn() || !resume.querySelector(".summary-card")) return;
    setTimeout(() => opaleCompte(resume), 450);
  }).observe(resume, { childList: true });
})();
