/* ====================================================================
   shell.js — coquille de navigation (itération « accueil au centre »)

   Ce fichier ne réécrit aucune vue existante : il déplace des nœuds,
   ajoute un panneau et deux réglages. Tout ce qui marchait avant marche
   toujours, y compris les écouteurs déjà posés par les autres fichiers.
   ==================================================================== */

STORAGE_KEYS.restSound = "gymcoach.restSound";
STORAGE_KEYS.restVibrate = "gymcoach.restVibrate";
STORAGE_KEYS.restVolume = "gymcoach.restVolume";

/* ==================== PANNEAU DE VUE ==================== */
/* Nutrition et Bibliothèque n'ont plus d'onglet (points 1 et 2). Plutôt
   que de recopier leur HTML — ce qui dupliquerait des dizaines
   d'identifiants et casserait les écouteurs posés au chargement — on
   DÉPLACE le <main> dans le panneau, puis on le remet exactement où il
   était. Le DOM reste unique, le code de rendu n'est pas touché. */
let panelRetour = null;   // { noeud, parent, suivant }

function panelEl() { return document.getElementById("panel"); }

function openViewPanel(view, titre) {
  const noeud = document.getElementById("view-" + view);
  const host = document.getElementById("panel-host");
  if (!noeud || !host) return;
  if (panelRetour) closeViewPanel(true);

  document.getElementById("panel-retour").classList.add("hidden");
  panelRetour = { noeud, parent: noeud.parentNode, suivant: noeud.nextSibling };
  host.appendChild(noeud);
  noeud.classList.add("active", "as-panel");
  document.getElementById("panel-title").textContent = titre || "";

  const el = panelEl();
  el.classList.remove("hidden");
  /* Bibliothèque et nutrition sont des vues denses (grille, graphiques) :
     elles seules reçoivent le panneau large et centré, les autres usages
     de ce même panneau (réglages, formulaires) gardent la bande latérale. */
  el.classList.toggle("panel-wide", view === "bibliotheque" || view === "nutrition");
  focusEntre("panel", el.querySelector(".sheet-box") || el);
  const box = document.getElementById("panel-box"), deja = el._ouverte; el._ouverte = true; feuilleAuto(box); feuilleEntre(el, box, deja);
  const scroll = el.querySelector(".sheet-scroll");
  if (scroll) scroll.scrollTop = 0;

  /* Chaque vue a son rendu ; on le relance à l'ouverture pour que le
     panneau montre l'état courant et non celui du chargement. */
  try {
    if (view === "bibliotheque" && typeof renderLibrary === "function") renderLibrary();
    if (view === "nutrition" && typeof renderNutrition === "function") renderNutrition();
  } catch (e) { /* une vue non initialisée ne doit pas bloquer l'ouverture */ }
}

function closeViewPanel(immediat) {
  const el = panelEl();
  if (!el) return;
  el._ouverte = false; el.classList.remove("sheet-in"); document.body.classList.toggle("fenetre-pleine", sheetEl()._ouverte && !!document.querySelector("#sheet-box.plein"));
  focusRend("panel");
  const rendre = () => {
    if (panelRetour) {
      const { noeud, parent, suivant } = panelRetour;
      noeud.classList.remove("active", "as-panel"); plisRemettre(noeud);
      parent.insertBefore(noeud, suivant);    // remis à sa place exacte
      panelRetour = null;
    }
    el.classList.add("hidden");
    /* Toujours vider : un panneau généré laissé dans le DOM reste
       trouvable par les querySelectorAll globaux des autres fichiers,
       qui reprendraient des boutons invisibles pour des vivants. */
    const host = document.getElementById("panel-host");
    if (host) host.innerHTML = "";
  };
  const box = document.getElementById("panel-box"); if (immediat) { box._vie?.arrete(); rendre(); } else feuilleSort(el, box, rendre);
}

/* Panneau à contenu généré (réglages) : même feuille, sans déplacement */
function openHtmlPanel(titre, html) {
  if (panelRetour) closeViewPanel(true);
  const host = document.getElementById("panel-host");
  if (!host) return;
  host.innerHTML = html; document.getElementById("panel-retour").classList.add("hidden");
  document.getElementById("panel-title").textContent = titre;
  const el = panelEl();
  el.classList.remove("hidden");
  el.classList.remove("panel-wide");
  focusEntre("panel", el.querySelector(".sheet-box") || el);
  const box = document.getElementById("panel-box"), deja = el._ouverte; el._ouverte = true; feuilleAuto(box); feuilleEntre(el, box, deja);
  const scroll = el.querySelector(".sheet-scroll");
  if (scroll) scroll.scrollTop = 0;
}

document.getElementById("panel-close").addEventListener("click", () => closeViewPanel());
panelEl().addEventListener("click", e => { if (e.target === panelEl()) closeViewPanel(); });
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && !panelEl().classList.contains("hidden")) { if (rgPage && document.getElementById("rg-accueil")) rgVa(""); else closeViewPanel(); }
});

/* Changer d'onglet referme le panneau : sans ça, activateView retirerait
   la classe .active de la vue déplacée et laisserait un panneau vide. */
if (typeof activateView === "function") {
  const _activate = activateView;
  window.activateView = function (view) {
    /* Les deux vues sans onglet s'ouvrent en panneau, d'où qu'on les appelle
       (tuiles d'accueil, liens de programme, mini-barre…). L'onglet visible
       ne change pas : on reste sur l'accueil, comme demandé. */
    /* Sur grand écran (js/pc.js), ces deux vues sont de vraies pages du menu latéral. */
    if (!document.body.classList.contains("pc")) {
      if (view === "nutrition") return openViewPanel("nutrition", "Nutrition");
      if (view === "bibliotheque") return openViewPanel("bibliotheque", "Bibliothèque d'exercices");
    }
    if (panelRetour || !panelEl().classList.contains("hidden")) closeViewPanel(true);
    return _activate(view);
  };
  activateView = window.activateView;
}

/* ==================== RÉGLAGES ==================== */
function restSoundOn() { return localStorage.getItem(STORAGE_KEYS.restSound) !== "0"; }
/* Le volume est défini dans workout.js — restVolume() — avec le bip
   qu'il pilote. On l'appelle, on ne le redéclare PAS : deux fonctions du
   même nom dans deux fichiers non modulaires, c'est la seconde qui
   gagne, et laquelle dépend de l'ordre des <script>. */
function volPct() {
  return typeof restVolume === "function" ? restVolume() : 70;
}
function restVibrateOn() { return localStorage.getItem(STORAGE_KEYS.restVibrate) !== "0"; }
/* Un curseur sous son interrupteur : estompé et verrouillé quand le son est coupé. */
function curseurVolume(id, titre, pct, actif) {
  return `<div class="set-vol${actif ? "" : " off"}" id="${id}-bloc">
        <div class="set-vol-head">
          <span class="set-lab">${titre}</span>
          <span class="set-vol-val" id="${id}-val">${pct} %</span>
        </div>
        <input type="range" class="vol-range" id="${id}" min="0" max="100" step="5"
          value="${pct}" aria-label="${titre}" aria-valuetext="${pct} pour cent"${actif ? "" : " disabled"}>
      </div>`;
}
/* essai : faire ENTENDRE au relâchement, régler un volume sans l'entendre revient à choisir à l'aveugle. */
function lierVolume(id, caseId, cle, essai) {
  const vol = document.getElementById(id), c = document.getElementById(caseId);
  const peindre = () => vol.style.setProperty("--vol", vol.value);
  peindre();
  c.addEventListener("change", () => {          // après les autres écouteurs : une voix refusée reste décochée
    queueMicrotask(() => {
      document.getElementById(id + "-bloc").classList.toggle("off", !c.checked);
      vol.disabled = !c.checked;
    });
  });
  vol.addEventListener("input", () => {
    document.getElementById(id + "-val").textContent = vol.value + " %";
    vol.setAttribute("aria-valuetext", vol.value + " pour cent");
    peindre();
  });
  vol.addEventListener("change", () => { localStorage.setItem(cle, vol.value); essai(+vol.value); });
}
/* Cinq thèmes, cinq pierres, Labradorite par défaut (identifiant : opale). Les identifiants restent ceux déjà en mémoire
   sur les téléphones, plus vieux que les noms. Citrine se construit SUR Saphir (structure
   claire), Labradorite et Onyx SUR Émeraude (structure sombre) : d'où les deux classes sur <html>.
   Un thème = une pierre + la matière sur laquelle on la pose (voir l'en-tête de css/style.css). */
const THEMES = ["opale", "gamifie", "epure", "figma", "mono"];
const THEME_NOMS = { opale: "Labradorite", gamifie: "Émeraude", epure: "Saphir", figma: "Citrine", mono: "Onyx" };
const THEME_MATIERES = { opale: "la nuit", gamifie: "l'écrin vert et l'or", epure: "clair, encre bleue", figma: "clair, touche de jaune", mono: "noir et blanc" };
const THEME_COULEURS = { gamifie: "#0c1512", epure: "#f1f3f6", figma: "#f1f0ec", mono: "#000000", opale: "#070909" };
function themeClasses(theme) {
  return theme === "figma" ? "theme-figma theme-epure"
    : theme === "mono" ? "theme-mono theme-gamifie"
    : theme === "opale" ? "theme-opale theme-gamifie"
    : theme === "epure" ? "theme-saphir theme-epure" : "theme-emeraude theme-gamifie";
}
/* La tuile d'un thème : ses vraies couleurs, sa vraie police, la forme de ses boutons. Sert à l'arrivée et dans les réglages. */
function vignetteTheme(v) {
  return `<span class="oth-vue" aria-hidden="true"><b>82,5</b><i></i><i></i><em></em></span>
    <span class="oth-nom"><span>${THEME_NOMS[v]}<small>${THEME_MATIERES[v]}</small></span>${THEMES_PREMIUM.includes(v) && !estPremium() ? ` <span class="prem-pastille">${icon("gem")} Premium</span>` : ""}</span>`;
}
function themeSuivant(theme) {                                      // sans premium, la bascule saute les thèmes réservés
  const l = THEMES.filter(t => estPremium() || !THEMES_PREMIUM.includes(t));
  return l[(l.indexOf(theme) + 1) % l.length];
}
function currentTheme() {
  const t = localStorage.getItem("gymcoach.theme");
  return THEMES.includes(t) ? t : "opale";
}

function applyTheme(theme) {
  if (!THEMES.includes(theme)) theme = "opale";
  document.documentElement.className = themeClasses(theme);
  localStorage.setItem("gymcoach.theme", theme);
  const lab = document.getElementById("theme-toggle-label");
  if (lab) lab.textContent = THEME_NOMS[themeSuivant(theme)];     // le bouton propose le thème d'APRÈS
  /* Le bouton des réglages ne change plus de glyphe avec le thème : il
     portait ☾ ou ☀ et se lisait donc comme une bascule jour/nuit, alors
     qu'il ouvre tous les réglages — et que sur téléphone c'est le seul
     accès. Il porte un engrenage fixe. */
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", THEME_COULEURS[theme]);
  if (typeof Natif !== "undefined") Natif.barre(THEME_COULEURS[theme]);
  /* Les photos du club ont une version de jour et une de nuit. */
  const clair = document.documentElement.classList.contains("theme-epure");
  document.querySelectorAll('img[src^="images/club/"]').forEach(i => { const s = i.getAttribute("src").replace("club/clair/", "club/"), n = clair && !/club\/v\d/.test(s) ? s.replace("club/", "club/clair/") : s; if (n !== i.getAttribute("src")) i.src = n; });
}

/* ==================== NUMÉRO DE VERSION ====================

   « Est-ce que j'ai bien la nouvelle version ? » n'avait aucune réponse
   depuis le téléphone : rien, nulle part, ne disait ce qui tournait. Or
   une app installée sur l'écran d'accueil peut rester des jours sans
   jamais recharger sa page — le service worker se met à jour, le code
   DÉJÀ CHARGÉ ne change pas, et une fonctionnalité livrée reste
   invisible sans que personne puisse le constater.

   Ce numéro est porté par le CODE DE LA PAGE. Affiché dans Réglages, il
   dit donc ce qui tourne vraiment, pas ce qui est publié : s'il est en
   retard sur le site, c'est la preuve que la page est périmée. C'est
   précisément ce qu'on veut pouvoir lire.

   >>> À BUMPER AVEC `CACHE` DANS sw.js — les deux vont par paire <<<
   Et leur désaccord n'est pas un risque, c'est le capteur : quand le
   service worker actif annonce une version différente de celle-ci, la
   page est en retard sur lui, et l'app le dit (voir tracking.js). */
const APP_VERSION = "v261";

/* Recharger l'app pour prendre la dernière version : demande au service
   worker de chercher, lui dit de s'installer s'il attend, puis recharge la
   page. Le bouton vit à l'ACCUEIL ; il vivait dans Réglages, que la
   pastille de séance masquait justement quand on en avait besoin. */
async function rechargerApp(btn) {
  if (btn) { btn.disabled = true; btn.textContent = "Recherche…"; }
  try {
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (reg) { await reg.update(); if (reg.waiting) reg.waiting.postMessage({ type: "skip" }); }
  } catch { /* hors ligne : le rechargement reste utile */ }
  location.reload();
}

/* ---------- Réglages : une page courte, et une page par rubrique ----------
   L'accueil des réglages ne montre que des rubriques, avec leur état. Toucher une rubrique la fait glisser dans le même
   panneau ; la flèche y ramène. Toutes les pages sont dans le document : openSettings() branche tout en une fois. */
const RG_PAGES = { compte: "Compte et sauvegarde", entrainement: "Entraînement", seance: "Pendant la séance", sons: "Sons et vibrations", apparence: "Apparence", apropos: "À propos" };
function rgValeurs() {
  const s = typeof compteSession === "function" && compteSession(), bip = restSoundOn() && volPct() > 0;
  return {
    compte: s ? "Connecté" : comptePossible() ? "Non relié" : "",
    entrainement: `${goalStatus().goal} séance${goalStatus().goal > 1 ? "s" : ""}`,
    seance: `Repos ${getDefaultRest()} s`,
    sons: bip ? `Bip ${volPct()} %` : restVibrateOn() ? "Vibration" : "Muets",
    apparence: THEME_NOMS[currentTheme()],
    apropos: APP_VERSION
  };
}
function settingsHtml() {
  const t = currentTheme(), v = rgValeurs(), faits = completerFaits();
  const ligne = (attr, ic, mot, val = "") => `<button type="button" class="rg-ligne" ${attr}><span class="pg-ic">${icon(ic)}</span><span class="rg-mot">${mot}</span><span class="rg-val">${esc(val)}</span>${icon("chevron-right")}</button>`;
  const va = (k, ic) => ligne(`data-rg="${k}"`, ic, k === "compte" && !comptePossible() && !compteSession() ? "Sauvegarde" : RG_PAGES[k], v[k]);
  return `
    <div class="rg-accueil" id="rg-accueil">
      <div class="card rg-groupe">${va("compte", "user")}${ligne('id="set-premium"', "gem", "Premium", !PREMIUM_VERROUILLE ? "Version de test" : estPremium() ? "Actif" : "Gratuit")}</div>
      <div class="card rg-groupe">${va("entrainement", "target")}${va("seance", "timer")}${va("sons", "volume")}${va("apparence", "palette")}</div>
      <div class="card rg-groupe">${faits < COMPLETER.length ? ligne('id="set-completer"', "tick", "Compléter mon app", `${faits} sur ${COMPLETER.length}`) : ""}${ligne('id="set-decouvrir"', "bulb", "Découvrir Cisele")}${ligne('id="set-signaler"', "alert", "Signaler un bug")}${crCle() ? ligne('id="set-createur"', "settings", "Espace créateur") : ""}${va("apropos", "info")}</div>
    </div>
    <section class="rg-page" data-rg-page="compte" hidden>
    ${compteReglagesHtml()}
    <div class="card set-card"><h3 class="set-h">Sauvegarde</h3>
      <div class="program-actions">
        <button class="btn btn-primary" id="set-export" title="Exporter" aria-label="Exporter une sauvegarde">${icon("download")} Exporter</button>
        <button class="btn btn-ghost" id="set-import" title="Importer" aria-label="Importer une sauvegarde">${icon("upload")} Importer</button>
        <button class="btn btn-ghost" id="set-csv-in" title="Importer depuis Strong ou Hevy" aria-label="Importer l'historique d'un export Strong ou Hevy (CSV)">${icon("upload")} Strong / Hevy</button>
        <button class="btn btn-ghost" id="set-csv" title="Export CSV (premium)" aria-label="Exporter en CSV, réservé au premium">${icon("download")} CSV</button>
      </div>${sauvReglagesHtml()}
    </div>
    </section>
    <section class="rg-page" data-rg-page="entrainement" hidden>
    <div class="card set-card">
      <label class="set-row">
        <span class="set-lab">Objectif<span class="set-sub">séances par semaine</span></span>
        <input type="number" id="set-goal" class="set-num" min="1" max="14" value="${goalStatus().goal}" inputmode="numeric">
      </label>
      <label class="set-row">
        <span class="set-lab">Unité de poids<span class="set-sub">l'historique suit</span></span>
        <select id="set-unite" class="set-num">${["kg", "lb"].map(u => `<option value="${u}"${u === uPoids() ? " selected" : ""}>${u}</option>`).join("")}</select>
      </label>
    </div>
    <div class="card set-card">
      <div class="set-row">
        <span class="set-lab">Mes salles<span class="set-sub">${salleFavorite() ? esc(salleNom(salleFavorite())) + (sallesVives().length > 1 ? `, et ${sallesVives().length - 1} autre${sallesVives().length > 2 ? "s" : ""}` : "") : "les poulies et les machines changent d'une salle à l'autre"}</span></span>
        <button class="btn btn-ghost btn-sm" type="button" data-sl="ouvrir" aria-label="Voir et ajouter mes salles">${icon("pin")}</button>
      </div>
    </div>
    <div class="card set-card"><h3 class="set-h">Programme</h3>
      <label class="set-row set-check">
        <span class="set-lab">Progression guidée<span class="set-sub">semaines, deload et conseils de charge</span></span>
        <input type="checkbox" id="set-cycle" ${cycleMuet() ? "" : "checked"}>
      </label>
      <div class="set-row">
        <span class="set-lab">Mes semaines<span class="set-sub">${(s => s ? `semaine ${s.n} sur ${s.sur} : ${CYCLE_TYPES[s.type][0].toLowerCase()}` : "pas encore suivies")(cycleSemaine())}</span></span>
        <button class="btn btn-ghost btn-sm" id="set-cycle-voir" type="button" aria-label="Voir et modifier mes semaines">${icon("pencil")}</button>
      </div>
      <div class="set-row">
        <span class="set-lab">Mode vacances<span class="set-sub">${typeof vacancesEnCours === "function" && vacancesEnCours()
          ? "actif depuis le " + new Date(vacancesEnCours().debut).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) + ", série conservée"
          : "met la série en pause, sans rien perdre" + (estPremium() ? "" : " (Premium)")}</span></span>
        <button class="btn ${typeof vacancesEnCours === "function" && vacancesEnCours() ? "btn-primary" : "btn-ghost"} btn-sm" id="set-vacances" type="button"
          aria-pressed="${typeof vacancesEnCours === "function" && !!vacancesEnCours()}" aria-label="Mode vacances">${icon("sun")}</button>
      </div>
      ${(() => { const d = typeof vacancesDebutDepuisDerniere === "function" && !vacancesEnCours() ? vacancesDebutDepuisDerniere() : null;
        return d ? `<div class="set-row set-vac-choix hidden" id="set-vac-choix" role="group" aria-label="Début du mode vacances">
          <span class="set-lab">À partir de quand ?</span>
          <span class="set-vac-btns">
            <button class="btn btn-ghost btn-sm" type="button" data-vac-debut="${d}">Depuis le ${new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</button>
            <button class="btn btn-primary btn-sm" type="button" data-vac-debut="maintenant">Aujourd'hui</button>
          </span></div>` : ""; })()}
    </div>
    </section>
    <section class="rg-page" data-rg-page="seance" hidden>
    <div class="card set-card">
      <label class="set-row set-check">
        <span class="set-lab">Échauffement<span class="set-sub">chronométré au début de chaque séance</span></span>
        <input type="checkbox" id="set-echauffement" ${echauffementVoulu() ? "checked" : ""}>
      </label>
      <label class="set-row">
        <span class="set-lab">Repos après échauffement<span class="set-sub">secondes, 0 pour aucun</span></span>
        <input type="number" id="set-rest-w" class="set-num" min="0" max="600" step="5" value="${getReposEchauffement()}" inputmode="numeric">
      </label>
    </div>
    <div class="card set-card">
      <label class="set-row">
        <span class="set-lab">Repos par défaut<span class="set-sub">secondes, en séance libre</span></span>
        <input type="number" id="set-rest" class="set-num" min="5" max="600" step="5" value="${getDefaultRest()}" inputmode="numeric">
      </label>
      <label class="set-row set-check">
        <span class="set-lab">Astuces pendant le repos<span class="set-sub">conseils et constats sur tes séances</span></span>
        <input type="checkbox" id="set-astuces" ${astucesActives() ? "checked" : ""}>
      </label>
    </div>
    <div class="card set-card">
      <label class="set-row set-check">
        <span class="set-lab">Rappel si un exercice traîne
          <span class="set-sub">double vibration au-delà de la durée prévue</span></span>
        <input type="checkbox" id="set-debord" ${debordOn() ? "checked" : ""}>
      </label>
      <div class="set-row">
        <span class="set-lab">Arrêt automatique
          <span class="set-sub">après ce temps sans série validée</span></span>
        <select id="set-autostop" class="set-select" aria-label="Délai d'arrêt automatique">
          ${[[30, "30 min"], [60, "1 h"], [120, "2 h"], [240, "4 h"], [0, "Jamais"]]
            .map(([v, t]) => `<option value="${v}" ${autoStopMin() === v ? "selected" : ""}>${t}</option>`).join("")}
        </select>
      </div>
    </div>
    </section>
    <section class="rg-page" data-rg-page="sons" hidden>
    <div class="card set-card"><h3 class="set-h">Fin du repos</h3>
      <label class="set-row set-check">
        <span class="set-lab">Bip sonore</span>
        <input type="checkbox" id="set-sound" ${restSoundOn() ? "checked" : ""}>
      </label>
      ${curseurVolume("set-vol", "Volume du bip", volPct(), restSoundOn())}
      <label class="set-row set-check">
        <span class="set-lab">Vibration à la fin
          <span class="set-sub">une seule, longue, à la reprise</span></span>
        <input type="checkbox" id="set-vibrate" ${restVibrateOn() ? "checked" : ""}>
      </label>
      <label class="set-row set-check">
        <span class="set-lab">Vibrations sur 3, 2, 1
          <span class="set-sub">une par seconde du décompte, écran allumé</span></span>
        <input type="checkbox" id="set-vibre321" ${localStorage.getItem("gymcoach.restVibre321") === "1" ? "checked" : ""}>
      </label>
      <label class="set-row set-check">
        <span class="set-lab">Voix du décompte${estPremium() ? "" : ` <span class="prem-pastille">${icon("gem")} Premium</span>`}
          <span class="set-sub">« 3, 2, 1 ». Écran allumé</span></span>
        <input type="checkbox" id="set-voice" ${estPremium() && localStorage.getItem("gymcoach.restVoice") !== "0" ? "checked" : ""}>
      </label>
      ${curseurVolume("set-vol-voix", "Volume de la voix", volumeDe("gymcoach.voiceVolume"), estPremium() && localStorage.getItem("gymcoach.restVoice") !== "0")}
      ${typeof Natif !== "undefined" && Natif.estNatif() && window.Capacitor.getPlatform() === "ios" ? `<label class="set-row set-check">
        <span class="set-lab">Son même en silencieux
          <span class="set-sub">bip et voix. Ta musique baisse un instant</span></span>
        <input type="checkbox" id="set-silencieux" ${localStorage.getItem("gymcoach.sonSilencieux") === "1" ? "checked" : ""}>
      </label>` : ""}
      <label class="set-row set-check">
        <span class="set-lab">Notification de reprise
          <span class="set-sub" id="set-notif-sub">quand l'app est en arrière-plan. L'iPhone peut la retarder</span></span>
        <input type="checkbox" id="set-notif" ${typeof notifOn === "function" && notifOn() ? "checked" : ""}>
      </label>
      <button class="btn btn-ghost btn-sm" id="set-test-son">Tester le signal et la voix</button>
    </div>
    <div class="card set-card"><h3 class="set-h">Dans l'app</h3>
      <label class="set-row set-check">
        <span class="set-lab">Sons doux
          <span class="set-sub">étoile, défi, record</span></span>
        <input type="checkbox" id="set-sons" ${localStorage.getItem("gymcoach.sonsDoux") !== "0" ? "checked" : ""}>
      </label>
      ${curseurVolume("set-vol-sons", "Volume des petits sons", volumeDe("gymcoach.sonsVolume"), localStorage.getItem("gymcoach.sonsDoux") !== "0")}
      <label class="set-row set-check">
        <span class="set-lab">Retours tactiles
          <span class="set-sub">petites vibrations sous le doigt</span></span>
        <input type="checkbox" id="set-haptique" ${localStorage.getItem("gymcoach.haptique") !== "0" ? "checked" : ""}>
      </label>
    </div>
    </section>
    <section class="rg-page" data-rg-page="apparence" hidden>
    <div class="card set-card">
      <h3 class="set-h">Thème</h3>
      <div class="of-themes" role="group" aria-label="Choix du thème">
        ${THEMES.map(v => `<button class="oth ${themeClasses(v)}${t === v ? " active" : ""}" data-theme="${v}" aria-pressed="${t === v}">${vignetteTheme(v)}</button>`).join("")}
      </div>
    </div>
    <div class="card set-card"><h3 class="set-h">Mouvement</h3>
      <label class="set-row set-check">
        <span class="set-lab">Animations douces
          <span class="set-sub">plus lentes dans toute l'app</span></span>
        <input type="checkbox" id="set-douces" ${localStorage.getItem("gymcoach.animDouces") !== "0" ? "checked" : ""}>
      </label>
      <label class="set-row set-check">
        <span class="set-lab">Reflets selon l'inclinaison
          <span class="set-sub" id="set-tilt-sub">ta pierre suit le téléphone</span></span>
        <input type="checkbox" id="set-tilt" ${localStorage.getItem("gymcoach.tilt") === "1" ? "checked" : ""}>
      </label>
    </div>
    <div class="card set-card"><h3 class="set-h">Accueil</h3>
      <div id="hc-mount">${estPremium() ? homeCustomizePanel() : `<p class="set-sub">Personnaliser <span class="prem-pastille">${icon("gem")} Premium</span></p>${homeCustomizeApercu()}`}</div>
    </div>
    </section>
    <section class="rg-page" data-rg-page="apropos" hidden>
    <div class="card set-card">
      <div class="set-row">
        <span class="set-lab">Version installée
          <span class="set-sub" id="set-version-sub">sur cet appareil</span></span>
        <span class="set-version" id="set-version">${esc(APP_VERSION)}</span>
      </div>
      <p class="set-sub">Échauffe-toi avant chaque séance. En cas de doute, consulte un professionnel de santé.</p>
      <p class="set-sub set-liens"><a href="assistance.html" target="_blank" rel="noopener">Aide et règles du club</a> <a href="confidentialite.html" target="_blank" rel="noopener">Confidentialité</a></p>
      ${(() => { let n = 0; try { n = (JSON.parse(localStorage.getItem("gymcoach.diag")) || []).length; } catch { /* rien */ } return n
        ? `<div class="set-row"><span class="set-lab">Anomalies d'affichage<span class="set-sub">${n} relevé${n > 1 ? "s" : ""} (barre du bas décalée)</span></span>
           <button class="btn btn-ghost btn-sm" id="set-diag" aria-label="Copier le relevé d'anomalies">${icon("copy")}</button></div>` : ""; })()}
      ${window.Facturation && window.Facturation.disponible ? "" : `<label class="set-row set-check">
        <span class="set-lab">Voir comme un utilisateur gratuit<span class="set-sub">Version de test : montre les aperçus verrouillés</span></span>
        <input type="checkbox" id="set-gratuit" ${PREMIUM_VERROUILLE ? "checked" : ""}></label>`}
    </div>
    </section>
  `;
}
/* Aller à une rubrique, ou revenir à la liste (page vide). `net` : sans mouvement, à l'ouverture. */
let rgPage = "";
function rgVa(page, net) {
  const host = document.getElementById("panel-host"), liste = document.getElementById("rg-accueil"), retour = document.getElementById("panel-retour"); if (!liste) return;
  const avant = rgPage; rgPage = RG_PAGES[page] ? page : "";
  liste.hidden = !!rgPage; host.querySelectorAll(".rg-page").forEach(x => { x.hidden = x.dataset.rgPage !== rgPage; });
  document.getElementById("panel-title").textContent = rgPage ? RG_PAGES[rgPage] : "Réglages"; retour.classList.toggle("hidden", !rgPage);
  if (!rgPage) { const v = rgValeurs(); liste.querySelectorAll("[data-rg]").forEach(b => { b.querySelector(".rg-val").textContent = v[b.dataset.rg]; }); }
  const defile = document.querySelector("#panel .sheet-scroll"); if (net) return; if (defile) defile.scrollTop = 0;
  const vue = rgPage ? host.querySelector(`[data-rg-page="${rgPage}"]`) : liste;
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) vue.animate([{ opacity: 0, transform: `translateX(${rgPage ? 36 : -36}px)` }, { opacity: 1, transform: "none" }], { duration: 280, easing: "cubic-bezier(.2, .8, .2, 1)" });
  (rgPage ? retour : liste.querySelector(`[data-rg="${avant}"]`))?.focus({ preventScroll: true });
}
document.getElementById("panel-retour").addEventListener("click", () => rgVa(""));
/* Ouvrir les réglages droit sur un élément (js/decouvrir.js). */
function reglageMontrer(cible) {
  openSettings(); const e = document.querySelector("#panel-host " + cible); if (!e) return;
  rgVa(e.closest(".rg-page")?.dataset.rgPage || "", true); e.closest(".set-row, .set-card")?.scrollIntoView({ block: "center" });
}

function openSettings(page) {
  const ici = document.getElementById("rg-accueil") && panelEl()._ouverte, defile = document.querySelector("#panel .sheet-scroll"), y = ici ? defile.scrollTop : 0;
  openHtmlPanel("Réglages", settingsHtml());
  rgVa(typeof page === "string" ? page : ici ? rgPage : "", true); if (ici && typeof page !== "string") defile.scrollTop = y;      // redessiné sur place : on reste où on était
  document.querySelectorAll("#rg-accueil [data-rg]").forEach(b => b.addEventListener("click", () => rgVa(b.dataset.rg)));
  document.getElementById("set-decouvrir").addEventListener("click", () => { closeViewPanel(); ouvrirDecouvrir(); });
  const host = document.getElementById("panel-host");
  host.querySelectorAll("[data-theme]").forEach(b =>
    b.addEventListener("click", () => {
      if (THEMES_PREMIUM.includes(b.dataset.theme) && !estPremium()) { ouvrirPremium("Les thèmes Citrine et Onyx sont réservés au premium."); return; }
      applyTheme(b.dataset.theme);
      host.querySelectorAll("[data-theme]").forEach(x =>
        { const ici = x.dataset.theme === b.dataset.theme; x.classList.toggle("active", ici); x.setAttribute("aria-pressed", ici); });
    }));
  const goal = document.getElementById("set-goal");
  goal.addEventListener("change", () => {
    const g = Math.max(1, Math.min(14, parseInt(goal.value, 10) || 3));
    goal.value = g;
    saveJSON(STORAGE_KEYS.weeklyGoal, g);
    if (typeof renderHome === "function") renderHome();
    if (typeof renderDashboard === "function") renderDashboard();
  });
  /* Mode vacances à la main. Si la dernière séance date de plusieurs jours, on demande d'où partir :
     « depuis le … » couvre aussi les jours déjà manqués, comme la proposition de l'accueil. */
  const vacActiver = debut => { vacancesDemarrer(debut); openSettings(); };
  document.getElementById("set-vacances")?.addEventListener("click", () => {
    if (vacancesEnCours()) { vacancesArreter(); openSettings(); return; }
    if (!premiumPour("vacances")) return;
    const choix = document.getElementById("set-vac-choix");
    if (choix) { choix.classList.toggle("hidden"); return; }
    vacActiver();
  });
  document.querySelectorAll("[data-vac-debut]").forEach(b => b.addEventListener("click", () =>
    vacActiver(b.dataset.vacDebut === "maintenant" ? Date.now() : +b.dataset.vacDebut)));
  const reposDef = document.getElementById("set-rest");
  reposDef.addEventListener("change", () =>
  { const v = Math.max(5, Math.min(600, parseInt(reposDef.value, 10) || 90)); reposDef.value = v; saveJSON(STORAGE_KEYS.restDefault, v); });
  const reposW = document.getElementById("set-rest-w");
  reposW.addEventListener("change", () =>
  { const v = Math.max(0, Math.min(600, parseInt(reposW.value, 10) || 0)); reposW.value = v; saveJSON(STORAGE_KEYS.restEchauffement, v); });
  document.getElementById("set-unite").addEventListener("change", e => {
    saveJSON(STORAGE_KEYS.unite, e.target.value === "lb" ? "lb" : "kg");
    /* Ce qui est déjà dessiné se redessine dans la nouvelle unité. */
    for (const f of ["renderHome", "renderTools", "renderNutrition", "renderSuivi"]) if (typeof window[f] === "function") window[f]();
    if (typeof live !== "undefined" && live && typeof renderLiveExercises === "function") renderLiveExercises();
  });
  if (typeof homeCustomizeBind === "function") homeCustomizeBind();
  document.getElementById("set-diag")?.addEventListener("click", async () => {
    const txt = localStorage.getItem("gymcoach.diag") || "[]";
    try { await navigator.clipboard.writeText(txt); if (typeof toast === "function") toast("Relevé copié : colle-le dans la conversation.", 3000); }
    catch {                                                                              // copie refusée : le relevé s'affiche, déjà sélectionné
      const z = document.getElementById("set-releve") || Object.assign(document.createElement("textarea"), { id: "set-releve", readOnly: true, rows: 4 });
      z.setAttribute("aria-label", "Relevé à copier"); z.value = txt; document.getElementById("set-diag").closest(".set-row").after(z); z.focus(); z.select();
    }
  });
  document.getElementById("set-premium").addEventListener("click", () => ouvrirPremium());
  document.getElementById("set-csv").addEventListener("click", e => premiumPour("csv") && exporterCsv(e));
  document.getElementById("set-gratuit")?.addEventListener("change", e => {   // version de test seulement
    try { if (e.target.checked) { localStorage.setItem("gymcoach.verrou", "1"); localStorage.removeItem(PREMIUM_CLE); } else localStorage.removeItem("gymcoach.verrou"); } catch { /* stockage indisponible */ }
    location.reload();
  });
  document.getElementById("set-export").addEventListener("click", exportData);
  sauvReglagesLier();
  document.getElementById("set-import").addEventListener("click", () => document.getElementById("import-file").click());
  const s = document.getElementById("set-sound");
  const v = document.getElementById("set-vibrate");
  s.addEventListener("change", () => localStorage.setItem(STORAGE_KEYS.restSound, s.checked ? "1" : "0"));
  lierVolume("set-vol", "set-sound", STORAGE_KEYS.restVolume, v => {
    if (typeof beep === "function") beep(true, v);
  });
  /* Avant que le volume du bip ne change, ceux qui le suivaient gardent l'ancien : les trois sont indépendants. */
  document.getElementById("set-vol").addEventListener("input", () => {
    for (const cle of ["gymcoach.voiceVolume", "gymcoach.sonsVolume"])
      if (localStorage.getItem(cle) === null) localStorage.setItem(cle, volPct());
  });
  lierVolume("set-vol-voix", "set-voice", "gymcoach.voiceVolume", () => { if (typeof annonce === "function") annonce(3, true); });
  lierVolume("set-vol-sons", "set-sons", "gymcoach.sonsVolume", () => { if (typeof sonDoux === "function") sonDoux("etoile"); });
  const douces = document.getElementById("set-douces");
  if (douces) douces.addEventListener("change", () => {
    localStorage.setItem("gymcoach.animDouces", douces.checked ? "1" : "0");
    if (typeof appliqueVit === "function") appliqueVit();
  });
  const sons = document.getElementById("set-sons");
  if (sons) sons.addEventListener("change", () => {
    localStorage.setItem("gymcoach.sonsDoux", sons.checked ? "1" : "0");
    if (sons.checked && typeof sonDoux === "function") sonDoux("etoile");
  });
  const hap = document.getElementById("set-haptique");
  if (hap) hap.addEventListener("change", () => {
    localStorage.setItem("gymcoach.haptique", hap.checked ? "1" : "0");
    if (hap.checked && typeof haptique === "function") haptique("succes");     // un tic pour essayer
  });
  const tilt = document.getElementById("set-tilt");
  if (tilt) tilt.addEventListener("change", async () => {
    const ok = typeof opaleTiltActive === "function" ? await opaleTiltActive(tilt.checked) : false;
    if (!ok && tilt.checked) {
      tilt.checked = false; localStorage.setItem("gymcoach.tilt", "0");
      document.getElementById("set-tilt-sub").textContent = "Capteur de mouvement refusé ou indisponible sur cet appareil.";
    }
  });
  const nt = document.getElementById("set-notif");
  nt.addEventListener("change", async () => {
    if (!nt.checked) { localStorage.setItem(STORAGE_KEYS.restNotif, "0"); return; }
    if (typeof Natif !== "undefined" && Natif.estNatif()) {
      const accord = await Natif.notifPermission();
      nt.checked = accord; localStorage.setItem(STORAGE_KEYS.restNotif, accord ? "1" : "0");
      if (!accord) document.getElementById("set-notif-sub").textContent = "Notifications refusées : autorise-les dans les réglages de l'iPhone.";
      return;
    }
    let ok = "Notification" in window;
    if (ok && Notification.permission === "default") ok = (await Notification.requestPermission()) === "granted";
    else if (ok) ok = Notification.permission === "granted";
    if (ok && typeof pushAbonnement === "function") { try { await pushAbonnement(true); } catch { /* repli : notification locale */ } }
    nt.checked = ok;
    localStorage.setItem(STORAGE_KEYS.restNotif, ok ? "1" : "0");
    if (!ok) document.getElementById("set-notif-sub").textContent =
      "Notifications refusées ou indisponibles : autorise-les dans les réglages du navigateur.";
  });
  document.getElementById("set-voice").addEventListener("change", e => {
    if (e.target.checked && !premiumPour("voix")) { e.target.checked = false; return; }
    localStorage.setItem("gymcoach.restVoice", e.target.checked ? "1" : "0");
  });
  v.addEventListener("change", () => localStorage.setItem(STORAGE_KEYS.restVibrate, v.checked ? "1" : "0"));
  document.getElementById("set-vibre321").addEventListener("change", e => {
    localStorage.setItem("gymcoach.restVibre321", e.target.checked ? "1" : "0");
    if (e.target.checked && typeof vibreDecompte === "function") vibreDecompte();
  });
  document.getElementById("set-silencieux")?.addEventListener("change", e => {
    localStorage.setItem("gymcoach.sonSilencieux", e.target.checked ? "1" : "0");
    if (e.target.checked && typeof annonce === "function") annonce(3, true);     // pour entendre tout de suite
  });
  document.getElementById("set-cycle").addEventListener("change", e => { cycleSuivre(e.target.checked); openSettings(); });
  document.getElementById("set-cycle-voir").addEventListener("click", () => { closeViewPanel(); ouvrirCycle(cycleEtat().suivi === "oui"); });
  document.getElementById("set-completer")?.addEventListener("click", () => { closeViewPanel(); ouvrirCompleter(); });
  document.getElementById("set-createur")?.addEventListener("click", () => { closeViewPanel(); ouvrirCreateur(); });
  document.getElementById("set-signaler").addEventListener("click", () => { closeViewPanel(); ouvrirSignaler(); });
  document.getElementById("set-echauffement").addEventListener("change", e => echauffementChoisir(e.target.checked));
  document.getElementById("set-astuces").addEventListener("change", e => { saveJSON(ASTUCES_CLE, { ...astucesEtat(), non: e.target.checked ? 0 : 1 }); });
  const dbd = document.getElementById("set-debord");
  if (dbd) dbd.addEventListener("change", () =>
    localStorage.setItem(STORAGE_KEYS.exDeborde, dbd.checked ? "1" : "0"));
  /* Rejoue une fin de repos : « 3, 2, 1 » puis le signal. */
  document.getElementById("set-test-son").addEventListener("click", () => {
    [3, 2, 1].forEach((n, k) => setTimeout(() => { if (typeof annonce === "function") annonce(n, true); if (typeof vibreDecompte === "function") vibreDecompte(); }, k * 1000));
    setTimeout(() => { if (typeof beep === "function") beep(true); }, 3000);
  });
  const as = document.getElementById("set-autostop");
  if (as) as.addEventListener("change", () =>
    localStorage.setItem(STORAGE_KEYS.autoStop, as.value));

  /* MISE À JOUR MANUELLE. Le rechargement seul ne suffit pas toujours :
     si un service worker plus récent attend son tour, il faut d'abord le
     laisser prendre la main. On lui demande donc de s'installer, puis on
     recharge — et au pire, on recharge quand même. */
  /* Compare ce que la PAGE exécute avec ce que le service worker ACTIF
     a mis en cache. Un écart signifie que la page est restée sur
     l'ancien code — c'est le cas « je ne vois pas le changement ». */
  versionDuServiceWorker().then(v => {
    const sub = document.getElementById("set-version-sub");
    if (!sub || !v) return;
    if (v === APP_VERSION) { sub.textContent = "À jour, c'est la dernière version publiée."; return; }
    sub.innerHTML = `Une version plus récente (<strong>${esc(v)}</strong>) est déjà
      téléchargée : recharge pour l'utiliser.`;
  });
}

document.getElementById("settings-fab").addEventListener("click", () => openSettings(""));

/* Le bouton Réglages s'efface quand la mini-barre de séance occupe le bas
   de l'écran : deux pastilles superposées au même endroit, ce serait un
   piège au pouce. On observe la classe de la mini-barre plutôt que de
   sonder en boucle — aucun coût quand rien ne bouge. */
(function () {
  const barre = document.getElementById("live-minibar");
  if (!barre) return;
  const sync = () => document.body.classList.toggle("live-on", !barre.classList.contains("hidden"));
  new MutationObserver(sync).observe(barre, { attributes: true, attributeFilter: ["class"] });
  sync();
})();

/* L'ancienne bascule de la barre du haut reste fonctionnelle sur desktop :
   elle passe simplement par le même chemin que le panneau. */
(function () {
  const vieux = document.getElementById("theme-toggle");
  if (!vieux) return;
  const clone = vieux.cloneNode(true);      // retire l'écouteur d'origine
  vieux.parentNode.replaceChild(clone, vieux);
  clone.addEventListener("click", () =>
    applyTheme(themeSuivant(currentTheme())));
})();

applyTheme(currentTheme());
revenirAuThemeGratuit();   // js/premium.js : ici, car les thèmes ne sont connus qu'à partir de ce fichier

/* ==================== RETOUR AU CHRONO ==================== */
/* Le chrono se réduit en descendant, et il RESTE réduit : la remontée ne
   le ré-ouvre plus (voir onLiveScroll). Le geste de « flick » qui le
   rappelait automatiquement a été retiré pour la même raison — il se
   déclenchait sur des remontées que l'utilisateur ne destinait pas à ça.
   Reste ce bouton flottant, discret, qui ramène en haut et ré-ouvre le
   chrono : une action voulue, jamais une surprise. */
(function () {
  let tick2 = false;

  function surScroll() {
    const btn = document.getElementById("to-chrono");
    if (!btn) return;
    const live = document.getElementById("seance-live");
    const visible = live && !live.classList.contains("hidden")
      && document.getElementById("view-seance").classList.contains("active")
      && (window.scrollY || 0) > 140;   // dès que l'en-tête s'est réduit
    btn.classList.toggle("show", !!visible);
  }

  window.addEventListener("scroll", () => {
    if (tick2) return;
    tick2 = true;
    requestAnimationFrame(() => { tick2 = false; surScroll(); });
  }, { passive: true });

  const btn = document.createElement("button");
  btn.id = "to-chrono";
  btn.className = "to-chrono";
  btn.type = "button";
  btn.setAttribute("aria-label", "Revenir au chronomètre");
  btn.innerHTML = icon("chevron-up");
  btn.addEventListener("click", () => {
    if (typeof toggleHeaderManual === "function") toggleHeaderManual(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  document.body.appendChild(btn);
})();
