/* GymCoach — garde la barre du bas collée au bas de l'écran.
   Sur iPhone, après un changement de barre d'outils, un clavier, un retour d'arrière-plan ou un défilement
   brusque, la barre (position: fixed) peut se retrouver à mi-hauteur, avec du vide dessous.
   Plutôt que de deviner la cause, on MESURE : où est réellement le bas de la barre, et où devrait-il être
   (bas de la zone visible moins sa marge CSS) ? L'écart, s'il y en a un, est répercuté dans --vv-bas, utilisé
   en marge basse de tous les éléments fixés en bas. En temps normal l'écart est nul et rien ne bouge.
   Chaque anomalie est notée dans localStorage (gymcoach.diag) pour pouvoir être étudiée dans Réglages. */
(function () {
  const vv = window.visualViewport;
  const racine = document.documentElement;
  const DIAG = "gymcoach.diag";
  let raf = 0, courant = 0, derniereAnomalie = 0;

  const champActif = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !a.readOnly; };
  const note = d => {
    const maintenant = Date.now();
    if (maintenant - derniereAnomalie < 4000) return;          // une trace toutes les 4 s au plus
    derniereAnomalie = maintenant;
    try {
      const liste = JSON.parse(localStorage.getItem(DIAG)) || [];
      liste.push(d); localStorage.setItem(DIAG, JSON.stringify(liste.slice(-8)));
    } catch { /* stockage indisponible */ }
  };

  function mesure() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const nav = document.querySelector(".bottom-nav");
      if (!nav || !nav.offsetParent && getComputedStyle(nav).position !== "fixed") return;
      const cs = getComputedStyle(nav);
      if (cs.display === "none") { if (courant) { courant = 0; racine.style.setProperty("--vv-bas", "0px"); } return; }
      const haut = vv ? vv.offsetTop : 0, hauteur = vv ? vv.height : window.innerHeight;
      /* Clavier ouvert : la zone visible rétrécit, la barre reste sous le clavier. */
      if (champActif() && window.innerHeight - hauteur > 80) return;
      const r = nav.getBoundingClientRect();
      /* Fenêtre de l'app installée plus courte que l'écran sans clavier : bug iOS connu, invisible pour
         la mesure ci-dessous (tout rétrécit ensemble). On le note pour pouvoir le constater. */
      const installee = !!(navigator.standalone || matchMedia("(display-mode: standalone)").matches);
      if (installee && !champActif() && screen && screen.height) {
        const portrait = matchMedia("(orientation: portrait)").matches;
        const ecran = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
        if (ecran - window.innerHeight > 120) note({ t: new Date().toISOString(), cas: "fenetre-courte", ecran, innerH: window.innerHeight,
          vvH: Math.round(hauteur), vvTop: Math.round(haut), barreBas: Math.round(r.bottom), docTop: Math.round(racine.scrollTop),
          coque: racine.hasAttribute("data-coque"), vue: (document.querySelector(".view.active") || {}).id || "" });
      }
      const marge = parseFloat(cs.bottom) || 0;                      // marge CSS voulue sous la barre
      const cible = haut + hauteur - marge;                          // où devrait être le bas de la barre
      const ecart = r.bottom - cible;                                // < 0 : trop haut (détachée) ; > 0 : trop bas
      if (Math.abs(ecart) <= 2) return;
      const nouveau = Math.max(-900, Math.min(900, Math.round(courant + ecart)));
      if (nouveau === courant) return;
      note({ t: new Date().toISOString(), ecart: Math.round(ecart), innerH: window.innerHeight, vvH: Math.round(hauteur), vvTop: Math.round(haut),
             barreBas: Math.round(r.bottom), scrollY: Math.round(window.scrollY), docH: racine.scrollHeight,
             standalone: installee, coque: racine.hasAttribute("data-coque"), docTop: Math.round(racine.scrollTop), vue: (document.querySelector(".view.active") || {}).id || "" });
      courant = nouveau;
      racine.style.setProperty("--vv-bas", nouveau + "px");
    });
  }
  const mesureEtSuite = () => { mesure(); setTimeout(mesure, 250); setTimeout(mesure, 900); };

  if (vv) { vv.addEventListener("resize", mesure); vv.addEventListener("scroll", mesure); }
  window.addEventListener("resize", mesureEtSuite);
  window.addEventListener("orientationchange", mesureEtSuite);
  window.addEventListener("pageshow", mesureEtSuite);
  window.addEventListener("scroll", () => { clearTimeout(window.__ancrageT); window.__ancrageT = setTimeout(mesure, 160); }, { passive: true });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) mesureEtSuite(); });
  document.addEventListener("focusout", mesureEtSuite, true);
  document.addEventListener("touchend", () => setTimeout(mesure, 350), { passive: true });
  /* Filet de sécurité : une vérification toutes les 700 ms tant que la page est visible (un seul calcul de position). */
  setInterval(() => { if (!document.hidden) mesure(); }, 700);
  mesure();
})();
