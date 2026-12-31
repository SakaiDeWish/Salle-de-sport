/* Cisele — « coque » de l'app installée sur iPhone.

   LE BUG : sur iPhone, dans l'app posée sur l'écran d'accueil, la barre du bas (position: fixed) se
   retrouve parfois à mi-hauteur, avec la page visible dessous. Les mesures faites dans la page
   (innerHeight, visualViewport, position de la barre) restent cohérentes entre elles pendant le bug :
   aucune correction calculée ne peut donc le voir (essais v127 et v133). Le décalage vient de la
   fenêtre de la page elle-même : iOS la fait défiler ou la décale (clavier, rebond, retour
   d'arrière-plan) et oublie de la remettre en place.

   LA PARADE : le document ne défile plus du tout. <html> a la hauteur de l'écran et ne déborde pas ;
   c'est <body> qui défile, comme un panneau à l'intérieur. La fenêtre de la page n'a plus de raison de
   bouger, et la barre, fixée à cette fenêtre, reste en bas. Les mêmes rapports de développeurs (forums
   Apple, iOS 26) citent ce montage comme celui qui échappe au bug.

   Activée seulement dans la PWA installée, pas dans l'app native (voir index.html) (ou de force avec localStorage gymcoach.coque = "1", pour les
   tests ; "0" la coupe). Le reste du code continue d'utiliser window.scrollY / scrollTo / l'évènement
   « scroll » de window : ils sont redirigés ici vers <body>. */
(function () {
  const racine = document.documentElement;
  if (!racine.hasAttribute("data-coque")) return;
  const corps = document.body;
  const vraiScrollTo = window.scrollTo.bind(window);
  const lire = () => corps.scrollTop;
  try {
    Object.defineProperty(window, "scrollY", { configurable: true, get: lire });
    Object.defineProperty(window, "pageYOffset", { configurable: true, get: lire });
  } catch { /* propriété non redéfinissable : le reste fonctionne quand même */ }
  /* Défilement instantané quand le code a coupé le défilement doux (glisser-déposer). */
  const opts = (a, b) => {
    const o = a && typeof a === "object" ? { ...a } : { left: +a || 0, top: +b || 0 };
    if (!o.behavior && racine.style.scrollBehavior === "auto") o.behavior = "instant";
    return o;
  };
  window.scrollTo = window.scroll = (a, b) => corps.scrollTo(opts(a, b));
  window.scrollBy = (a, b) => corps.scrollBy(opts(a, b));
  corps.addEventListener("scroll", () => window.dispatchEvent(new Event("scroll")), { passive: true });

  /* Le document lui-même doit rester à 0. iOS peut encore le pousser (champ de texte qui prend le
     focus, clavier) : dès que c'est fini, on le remet à sa place. */
  const recale = () => {
    const a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !a.readOnly) return;   // clavier ouvert : on attend
    if (racine.scrollTop || racine.scrollLeft || (document.scrollingElement && document.scrollingElement.scrollTop)) {
      racine.scrollTop = 0; racine.scrollLeft = 0; vraiScrollTo(0, 0);
    }
  };
  const recaleSuite = () => { recale(); setTimeout(recale, 300); setTimeout(recale, 800); };
  document.addEventListener("focusout", recaleSuite, true);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) recaleSuite(); });
  window.addEventListener("pageshow", recaleSuite);
  window.addEventListener("orientationchange", recaleSuite);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", () => setTimeout(recale, 120));
})();

/* L'élément qui défile vraiment : <body> dans la coque, le document ailleurs. */
function defileur() {
  return document.documentElement.hasAttribute("data-coque") ? document.body : (document.scrollingElement || document.documentElement);
}
