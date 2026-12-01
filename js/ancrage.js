/* GymCoach — garde la barre du bas collée au bas de l'écran.
   Sur iPhone, après un changement de barre d'outils, un clavier ou un retour d'arrière-plan, la barre
   (position: fixed) peut rester calée sur une hauteur périmée : elle « se détache » du bas.
   On mesure l'écart entre la fenêtre de mise en page (innerHeight) et la fenêtre réellement visible
   (visualViewport), et on le répercute dans --vv-bas, utilisé en marge basse des éléments fixés en bas.
   Valeur nulle dans le cas normal : aucun effet quand tout va bien. */
(function () {
  const vv = window.visualViewport;
  if (!vv) return;
  const racine = document.documentElement;
  let raf = 0, courant = 0;
  const champActif = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !a.readOnly; };
  function mesure() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      let ecart = Math.round(window.innerHeight - (vv.height + vv.offsetTop));
      /* Un clavier ouvert réduit la fenêtre visible : la barre reste sous lui, on ne la remonte pas. */
      if (champActif() && ecart > 80) ecart = 0;
      if (Math.abs(ecart) <= 1 || Math.abs(ecart) > 600) ecart = 0;                // bruit d'arrondi, ou mesure aberrante
      if (ecart === courant) return;
      courant = ecart;
      racine.style.setProperty("--vv-bas", ecart + "px");
    });
  }
  /* iOS met parfois la mesure à jour avec retard : on remesure aussi un instant plus tard. */
  const mesureEtSuite = () => { mesure(); setTimeout(mesure, 250); setTimeout(mesure, 900); };
  vv.addEventListener("resize", mesure);
  vv.addEventListener("scroll", mesure);
  window.addEventListener("resize", mesureEtSuite);
  window.addEventListener("orientationchange", mesureEtSuite);
  window.addEventListener("pageshow", mesureEtSuite);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) mesureEtSuite(); });
  document.addEventListener("focusout", mesureEtSuite, true);
  mesure();
})();
