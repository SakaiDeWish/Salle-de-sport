/* =========================================================
   GymCoach — coque PC
   Au-delà de 1100 px de large, <body> reçoit la classe « pc » et
   css/pc.css prend la main : menu latéral, pages en colonnes.
   Les DONNÉES et le code de rendu sont les mêmes que sur téléphone,
   seule la mise en page change. Sous 1100 px la classe disparaît et
   plus rien de ce fichier n'a d'effet.
   ========================================================= */
(function () {
  const mq = window.matchMedia("(min-width: 1100px)");

  function appliquer() {
    const pc = mq.matches;
    document.body.classList.toggle("pc", pc);
    /* Un panneau (nutrition, bibliothèque) ouvert sur téléphone n'a pas
       de sens en page : on le referme avant de changer de mise en page. */
    if (pc && typeof closeViewPanel === "function" && document.getElementById("panel") &&
        !document.getElementById("panel").classList.contains("hidden")) closeViewPanel(true);
  }
  appliquer();
  mq.addEventListener("change", appliquer);

  /* Sur PC les jours du programme sont tous ouverts : la place ne manque
     pas, et c'est tout l'intérêt d'une vue d'ensemble. On ouvre à l'arrivée
     et à chaque rendu (ajout de nœuds) : replier un jour à la main reste
     possible, car un simple changement d'attribut ne relance rien. */
  const sortie = document.getElementById("panel-actuel");
  function ouvrirJours() {
    if (!sortie || !document.body.classList.contains("pc")) return;
    sortie.querySelectorAll("details.day-fold:not([open])").forEach(d => d.setAttribute("open", ""));
  }
  if (sortie) new MutationObserver(ouvrirJours).observe(sortie, { childList: true, subtree: true });
  ouvrirJours();
  mq.addEventListener("change", ouvrirJours);
})();
