/* =========================================================
   Carat — « Découvrir Carat » : toutes les fonctions, rangées par thème.
   Une phrase chacune, une pastille si elle est premium, et un appui
   pour y aller. Ouvert depuis les réglages et le menu « + ».
   Une fonction ajoutée à l'app s'ajoute ici.
   ========================================================= */
const DECOUVRIR = (() => {
  const vue = v => () => { closeSheet(); activateView(v); };
  const suivi = panneau => () => { closeSheet(); activateView("suivi"); document.querySelector(`.seg[data-panel="${panneau}"]`)?.click(); };
  const programme = panneau => () => { closeSheet(); activateView("programme"); document.querySelector(`[data-ppanel="${panneau}"]`)?.click(); };
  const reglage = cible => () => { closeSheet(); reglageMontrer(cible); };
  const nbEx = () => getAllExercises().length;
  /* [icône, titre, phrase, action, option premium (la pastille), vrai si une partie est gratuite] */
  return [
    ["seance", "Séance", [
      ["timer", "Séance en direct", "Chrono, repos et séries à cocher, d'un pouce.", vue("seance")],
      ["link", "Supersets", "Enchaîne deux exercices et ne te repose qu'après.", vue("seance")],
      ["rotate", "Exercices en 3D", () => `Fais tourner la molette : le mannequin suit, l'angle s'affiche sur l'articulation. ${VUE3D_GRATUITS.length} gratuits sur ${VUE3D_EXERCICES.length}.`, () => openExercise(VUE3D_GRATUITS[1]), "vue3d", true],
      ["bulb", "Astuces de repos", "Un conseil, une anecdote ou un constat sur toi à chaque pause.", reglage("#set-astuces")],
      ["swap", "Machine prise ?", "Remplace l'exercice par un équivalent, sans perdre ta séance.", vue("seance")],
      ["bolt", "Autre sport", "Foot, natation, vélo… il peut remplacer une séance de la semaine.", () => ouvrirSport()],
      ["expand", "Mode plein écran", () => `L'exercice en grand, lisible de loin. Gratuit sur ${VUE3D_GRATUITS.length} exercices, ceux de la 3D gratuite.`, vue("seance"), "pleinEcran", true],
      ["message", "Voix du décompte", "« 3, 2, 1 » à voix haute avant la reprise.", reglage("#set-voice"), "voix"]]],
    ["programme", "Programme", [
      ["target", "Programme sur mesure", "Construit selon ton objectif, ton niveau et ton matériel.", programme("generer")],
      ["upload", "Importer un programme", "Un lien reçu, une photo, un fichier ou un texte collé.", programme("importer")],
      ["edit", "Modifier et créer", "Change l'ordre, les séries, les noms, ou pars de zéro.", programme("programmes")],
      ["stack", "Plusieurs programmes", () => `Garde-les tous et change quand tu veux. ${LIMITE_PROGRAMMES_GRATUITS} gratuits.`, programme("programmes"), "programmes", true],
      ["share", "Partager un programme", "Un lien à envoyer : la personne l'ajoute d'un toucher.", () => { const p = loadJSON(STORAGE_KEYS.program, null); if (p) partageOuvrir(p.id); else toast("Crée d'abord un programme.", 3000); }],
      ["people", "Le club", "Programmes des autres, fil, amis et classement. En aperçu.", vue("club")],
      ["trend", "Progression par semaines", "Quand monter un poids, quand faire un deload. Tout se modifie.", () => ouvrirCycle(cycleEtat().suivi === "oui")],
      ["bulb", "Conseils", "Ce que ton programme oublie, et comment progresser avec.", () => { discSet("prog.conseils", true); const pr = loadJSON(STORAGE_KEYS.program, null); if (pr) renderProgram(pr); programme(pr ? "actuel" : "generer")(); document.querySelector(".conseils-card")?.scrollIntoView({ block: "start" }); }],
      ["arrow-up", "Figures", "Muscle-up, front lever, équilibre : chacune en étapes, validées par tes séances.", () => ouvrirFigures()],
      ["timer", "Circuits", "Sans matériel ou au parc, composés et minutés pour toi.", () => ouvrirCircuit()],
      ["book", "Bibliothèque", () => `${nbEx()} exercices avec fiche, muscles et conseils.`, vue("bibliotheque")],
      ["plus", "Tes propres exercices", "Ajoute celui qui manque, il s'utilise partout.", vue("ajouter")],
      ["apple", "Nutrition", "Tes calories et tes protéines du jour, selon ton objectif.", vue("nutrition")]]],
    ["suivi", "Suivi", [
      ["chart", "Tableau de bord", "Séances, volume, records et muscles travaillés.", suivi("dashboard")],
      ["gem", "Ton année dans ta pierre", "Elle s'ouvre en tranches, une par mois. Épaisse, le mois était chargé.", () => { svEtat.periode = "annee"; suivi("dashboard")(); }, "analyses", true],
      ["dumbbell", "Ta salle", "Tes records posés sur les barres. Touche un mur, le sol ou la fenêtre : tes étoiles les changent.", suivi("salle"), "analyses", true],
      ["trophy", "Ton bilan de l'année", "Chaque fin d'année, tes chiffres un par un, dans ta pierre, à partager.", () => { closeSheet(); bilanAnnees().length ? bilanOuvre() : bilanExemple(); }, "bilan", true],
      ["calendar", "Calendrier", "Tes jours d'entraînement, mois par mois.", suivi("calendrier")],
      ["trend", "Analyses avancées", "Ta force estimée, ton volume et les exercices qui stagnent.", suivi("dashboard"), "analyses"],
      ["camera", "Photos de progression", "Compare avant et après, avec ton poids, tes mesures et tes charges.", suivi("photos"), "photos"],
      ["scale", "Mensurations", "Bras, taille, cuisses, avec leur courbe.", suivi("dashboard"), "mensurations"],
      ["sun", "Mode vacances", "Mets ta série en pause sans la perdre.", reglage("#set-vacances"), "vacances"],
      ...(comptePossible() ? [["refresh", "Compte", "Facultatif : tes séances en ligne, et sur tous tes appareils.", reglage("#set-compte")]] : []),
      ["download", "Sauvegarde", "Une copie de tout, photos comprises. L'app te la rappelle.", reglage("#set-export")],
      ["file", "Export pour tableur", "Toutes tes séries dans un fichier CSV.", reglage("#set-csv"), "csv"]]],
    ["pierre", "Ta pierre", [
      ["gem", "Carats", "Tes séances polissent ta pierre, sur des mois et des années.", () => ouvrirPierre()],
      ["flame", "Série de semaines", "Plus tu tiens de semaines d'affilée, plus elle rapporte.", () => ouvrirPierre()],
      ["star", "Atelier", "Dépense tes étoiles pour changer la taille de ta pierre.", () => { closeSheet(); ouvrirAtelier(); }, "pierres", true],
      ["target", "Défis", "Chaque semaine, chaque mois, et parfois un grand. Ils rapportent des étoiles.", () => ouvrirDefis()],
      ["trophy", "Badges", () => `${computeBadges().length} à gagner pour toujours, dont quelques-uns secrets.`, () => { discSet("dash.xp", true); suivi("dashboard")(); const c = document.querySelector(".xp-card"); if (c) c.scrollIntoView({ block: "start" }); else ouvrirBadge(0); }],
      ["moon", "Thèmes", () => `Change les couleurs de l'app. ${THEMES.length - THEMES_PREMIUM.length} gratuits sur ${THEMES.length}.`, reglage("[data-theme]"), "themes", true],
      ["home", "Accueil personnalisé", "Choisis les cartes de l'accueil et leur ordre.", reglage("#hc-mount"), "accueil"],
      ["tick", "Compléter mon app", "La liste de ce qu'il reste à renseigner.", () => ouvrirCompleter()],
      ["alert", "Signaler un bug", "Raconte le problème, l'app joint les détails techniques.", () => ouvrirSignaler()]]]
  ];
})();
let decouvrirTheme = "seance";

function ouvrirDecouvrir(theme = "seance") {
  decouvrirTheme = theme;
  const box = document.getElementById("modal-content");
  const dessiner = () => {
    const lignes = DECOUVRIR.find(t => t[0] === decouvrirTheme)[2];
    box.innerHTML = `
      <div class="modal-header"><div><h2>Découvrir Carat</h2>
        <p class="day-focus">Touche une fonction pour l'essayer.</p></div></div>
      <div class="dc-themes" role="group" aria-label="Thème">${DECOUVRIR.map(([id, nom]) =>
        `<button type="button" class="chip${id === decouvrirTheme ? " active" : ""}" data-dc="${id}" aria-pressed="${id === decouvrirTheme}">${nom}</button>`).join("")}</div>
      <ul class="dc-liste">${lignes.map(([ic, titre, txt, , prem, partie], i) => `
        <li><button type="button" class="dc-ligne" data-dcl="${i}">
          <span class="pg-ic">${icon(ic)}</span>
          <span class="pg-txt"><strong>${titre}${prem && !partie ? ` <span class="prem-pastille">${icon("gem")} Premium</span>` : ""}</strong><small>${typeof txt === "function" ? txt() : txt}</small></span>
          ${icon("chevron-right")}</button></li>`).join("")}</ul>
      <button type="button" class="btn btn-ghost dc-premium">${icon("gem")} Comparer gratuit et premium</button>`;
    box.querySelectorAll("[data-dc]").forEach(b => b.addEventListener("click", () => { decouvrirTheme = b.dataset.dc; dessiner(); box.querySelector(`[data-dc="${decouvrirTheme}"]`).focus({ preventScroll: true }); }));
    box.querySelectorAll("[data-dcl]").forEach(b => b.addEventListener("click", () => {
      const [, , , action, prem, partie] = lignes[+b.dataset.dcl];
      if (prem && !partie && !estPremium()) { ouvrirPremium(PREMIUM_RAISONS[prem], prem); return; }     // l'aperçu réel, puis l'offre
      action();
    }));
    box.querySelector(".dc-premium").addEventListener("click", () => ouvrirPremium());
  };
  dessiner(); openSheet();
}
