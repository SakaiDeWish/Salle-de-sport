/* La séance en direct, dans l'app iPhone : écran verrouillé, Dynamic Island, raccourcis de l'icône, Siri (native/ios/App/App/Direct).
   La page décrit où en est la séance ; l'iPhone l'affiche et fait avancer les chronos tout seul. Dans l'autre sens, un bouton
   touché sur l'écran verrouillé agit côté iPhone et laisse un mot, avec son heure : la page le lit à son réveil.
   Dans le navigateur, rien de tout cela n'existe : chaque fonction rend la main. */
const Direct = (function () {
  /* L'affichage est toujours sur fond noir : la couleur de chaque pierre, en clair. */
  const COULEURS = { opale: "#a8f0dc", gamifie: "#e2c17c", epure: "#9db8ff", figma: "#f3c73f", mono: "#f7f6f2" };
  const plug = () => (typeof Natif !== "undefined" && Natif.estNatif() && window.Capacitor.Plugins && window.Capacitor.Plugins.SeanceDirecte) || null;
  let dernier, minuterie = 0, pret = false;

  function etat() {
    if (!live || live.endedAt) return null;
    const i = live.currentIndex, ex = live.exercises[i], ech = warmupOn();
    return {
      id: String(live.startedAt), seance: nomSeance(live.nom) || "Séance",
      exercice: ech ? "Échauffement" : ex ? ex.nom : "Séance libre", detail: ech ? (ex ? `Ensuite, ${ex.nom}` : "") : ex ? peSousTitre(i) : "",
      debut: live.startedAt + (live.pauseMs || 0), ecoule: live.pausedAt ? liveElapsed() : 0, enPause: !!live.pausedAt,
      ...(rest && !live.pausedAt ? { reposDebut: rest.startAt, reposFin: rest.startAt + rest.targetSec * 1000 } : {}),
      couleur: COULEURS[localStorage.getItem("gymcoach.theme")] || COULEURS.opale
    };
  }
  function envoie() {
    const p = plug(); if (!p || !pret) return;
    let e = null; try { e = etat(); } catch { return; }                       // jamais une séance gênée par son affichage
    const cle = JSON.stringify(e); if (cle === dernier) return; dernier = cle;
    Promise.resolve(e ? p.montrer(e) : p.arreter()).catch(() => { dernier = undefined; });
  }
  /* Une série validée change plusieurs choses à la suite : un seul envoi. La fin de séance part tout de suite. */
  function maj() { if (!plug()) return; clearTimeout(minuterie); if (live) minuterie = setTimeout(envoie, 120); else envoie(); }

  function commencer() {
    if (live) { activateView("seance"); return; }                             // une séance en cours n'est jamais remplacée
    if (localStorage.getItem("gymcoach.onboarded") !== "1") return;           // première visite : la présentation d'abord
    closeSheet(); closeViewPanel(); activateView("accueil"); exempleCommencer();
  }
  function applique({ type, quand }) {
    if (type === "plus15") { if (rest) ajouteRepos(15, quand); }
    else if (type === "passer") { if (rest && quand >= rest.startAt) endRest(quand); }
    else if (type === "seance") commencer();
    else if (type === "suivi") { closeSheet(); closeViewPanel(); activateView("suivi"); }
  }
  async function lire() {
    const p = plug(); if (!p) return;
    try { for (const a of (await p.actions()).actions || []) applique(a); } catch { /* rien à lire */ }
  }
  addEventListener("load", async () => {
    const p = plug(); if (!p) return;
    try { p.addListener("action", lire); } catch { /* lu au prochain retour */ }
    document.addEventListener("visibilitychange", () => { if (!document.hidden) lire(); });
    await lire(); pret = true; envoie();                                      // sans séance en cours, un affichage resté là s'en va
  });
  return { maj, etat };
})();
