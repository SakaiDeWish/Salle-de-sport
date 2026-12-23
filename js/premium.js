/* GymCoach — compte premium.
   Rien n'est encore vendu : l'état premium est local et s'active en « mode essai ».
   Le jour où les achats des stores sont branchés (StoreKit, Google Play Billing ou RevenueCat),
   il suffit de remplacer `window.Facturation` par un adaptateur qui respecte la même interface :
     Facturation.disponible            booléen : un vrai paiement existe-t-il ?
     Facturation.acheter(plan)         Promise<{ ok, jusqua? }>   plan : "mensuel" | "annuel" | "a-vie"
     Facturation.restaurer()           Promise<{ ok, jusqua? }>
   Le reste de l'app ne lit que estPremium() et exigePremium(). */

/* Tant que l'app n'est pas publiée, rien n'est verrouillé : toutes les options sont ouvertes.
   AU MOMENT DE PUBLIER : mettre `true` (ou brancher le vrai paiement). Pour tester les verrous sans modifier le code :
   localStorage.setItem("gymcoach.verrou", "1") puis recharger. */
const PREMIUM_VERROUILLE = (() => { try { return localStorage.getItem("gymcoach.verrou") === "1"; } catch { return false; } })();
const PREMIUM_CLE = "gymcoach.premium";
const LIMITE_PROGRAMMES_GRATUITS = 2;
const THEMES_PREMIUM = ["figma", "mono", "opale"];

/* Ce qu'apporte le premium. `dispo` : déjà dans l'app ; sinon « à venir » (demande un serveur ou l'app native). */
const PREMIUM_AVANTAGES = [
  { ico: "rotate",   titre: "Tous les exercices en 3D",    txt: `Tourne autour du mouvement : ${VUE3D_EXERCICES.length} exercices. Gratuit : les ${VUE3D_GRATUITS.length} plus connus.`, dispo: true },
  { ico: "chart",    titre: "Analyses avancées",           txt: "Courbe du 1RM par exercice, volume sur 12 semaines, plateaux détectés.", dispo: true },
  { ico: "stack",    titre: "Programmes illimités",        txt: "Gratuit : " + LIMITE_PROGRAMMES_GRATUITS + " programmes.", dispo: true },
  { ico: "gem",      titre: "Thèmes Studio, Mono, Opale",  txt: "Sombre et Clair restent gratuits.", dispo: true },
  { ico: "gem",      titre: "6 pierres exclusives",        txt: "Aurore, Titane, Diamant, Lagon, Nocturne et Tourmaline : six tailles absentes de la collection gratuite.", dispo: true },
  { ico: "gem",      titre: "Finitions de pierre",         txt: "Prisme, Braise et Givre : le feu de la pierre s'étale, palpite ou se couvre de givre.", dispo: true },
  { ico: "download", titre: "Export CSV",                  txt: "Toutes tes séries dans un tableur.", dispo: true },
  { ico: "sun",      titre: "Mode vacances",               txt: "Ta série reste à l'abri pendant une pause, proposé dès 2 séances manquées.", dispo: true },
  { ico: "bolt",     titre: "Voix du décompte",            txt: "« 3, 2, 1 » à voix haute avant la reprise, sans regarder l'écran.", dispo: true },
  { ico: "scale",    titre: "Mensurations",                txt: "Tour de bras, taille, cuisses… avec leur courbe.", dispo: true },
  { ico: "camera",   titre: "Photos de progression",       txt: "Compare ton avant et ton après avec un curseur, écart de poids entre les deux dates.", dispo: true },
  { ico: "expand",   titre: "Mode plein écran",            txt: "L'exercice en cours en grand : série, charge, repos et chronologie modifiable, d'un coup d'œil.", dispo: true },
  { ico: "settings", titre: "Accueil personnalisé",        txt: "Choisis les cartes de l'accueil et leur ordre.", dispo: true },
  { ico: "refresh",  titre: "Sauvegarde multi-appareils",  txt: "Retrouve tes données sur un nouveau téléphone.", dispo: false },
  { ico: "target",   titre: "Apple Santé / Google Fit",    txt: "Séances et poids envoyés automatiquement.", dispo: false },
  { ico: "timer",    titre: "Chrono sur l'écran verrouillé", txt: "Le repos reste visible sans ouvrir l'app.", dispo: false }
];

/* Options réservées au premium : la raison affichée en ouvrant la page Premium depuis chacune. */
const PREMIUM_RAISONS = {
  vacances: "Le mode vacances est réservé au premium : ta série reste à l'abri pendant tes pauses.",
  voix: "La voix qui compte « 3, 2, 1 » avant la reprise est réservée au premium.",
  mensurations: "Le suivi des mensurations (bras, taille, cuisses…) est réservé au premium.",
  photos: "Les photos de progression sont réservées au premium : compare ton avant et ton après.",
  pleinEcran: "Le mode plein écran de l'exercice est réservé au premium : tout en grand, sans chercher.",
  vue3d: `La 3D de cet exercice est réservée au premium. Les ${VUE3D_GRATUITS.length} plus connus restent gratuits.`,
  accueil: "La personnalisation de l'accueil est réservée au premium.",
  analyses: "Les analyses avancées sont réservées au premium : courbe du 1RM, volume, plateaux.",
  csv: "L'export CSV est réservé au premium : toutes tes séries dans un tableur."
};
/* Vrai si premium ; sinon ouvre la page Premium avec la raison et l'aperçu de l'option, et renvoie faux. */
function premiumPour(option) {
  if (estPremium()) return true;
  ouvrirPremium(PREMIUM_RAISONS[option], option);
  return false;
}
/* Aperçu verrouillé : `vu` reste net, `cache` est flouté et fondu, puis (si `texte`) le bouton pour débloquer.
   Règle de l'app : une option premium montre toujours son interface réelle, début net, suite bloquée.
   `reel` : les données sont celles de l'utilisateur ; sinon l'aperçu s'annonce « Exemple ». */
function premiumApercu(option, { vu, cache, texte = "", reel = false }) {
  return `<div class="prem-ap">
      ${reel ? "" : `<p class="prem-ap-ex">Exemple</p>`}
      <div class="prem-ap-vu" aria-hidden="true" inert>${vu}</div>
      <div class="prem-ap-cache" aria-hidden="true" inert>${cache}</div>
      ${texte ? `<div class="prem-ap-pied"><p class="prem-ap-txt">${esc(texte)}</p>
        <button class="btn btn-primary btn-sm" type="button" data-premium-pour="${option}">${icon("gem")} Débloquer</button></div>` : ""}
    </div>`;
}
/* Aperçus montrés dans la fenêtre Premium quand une option sans carte à elle (réglage, bouton) est touchée. */
const PREMIUM_APERCUS = {
  csv: () => {
    const l = (cls, ...c) => `<div class="prem-csv-l${cls}">${c.map(x => `<span>${x}</span>`).join("")}</div>`;
    return {
      vu: l(" prem-csv-t", "date", "exercice", "kg", "reps") + l("", "03/12", "Développé couché", "80", "8") + l("", "03/12", "Développé couché", "80", "7"),
      cache: l("", "03/12", "Développé couché", "80", "6") + l("", "05/12", "Squat", "100", "5") + l("", "05/12", "Squat", "100", "5") + l("", "07/12", "Tractions", "0", "9")
    };
  },
  vacances: () => ({
    vu: `<div class="an-ligne"><span>Série</span><strong>14 semaines</strong><span class="an-delta haut">conservée</span></div>
      <div class="an-ligne"><span>Pause</span><strong>du 4 au 18 août</strong><span class="an-delta"></span></div>`,
    cache: `<div class="an-ligne"><span>Semaine du 4 août</span><strong>protégée</strong><span class="an-delta"></span></div>
      <div class="an-ligne"><span>Semaine du 11 août</span><strong>protégée</strong><span class="an-delta"></span></div>
      <div class="an-ligne"><span>Retour</span><strong>14 semaines</strong><span class="an-delta"></span></div>`
  }),
  voix: () => ({
    vu: `<p class="prem-ap-chiffres"><strong>3</strong></p>`,
    cache: `<p class="prem-ap-chiffres"><strong>2</strong><strong>1</strong><strong>Go</strong></p>`
  }),
  photos: () => photosExemple(),
  vue3d: () => vue3dExemple(),
  pleinEcran: () => ({
    vu: `<div class="prem-ap-pe"><p class="prem-ap-pe-nom">Développé couché</p>
      <p class="prem-ap-pe-serie">Série 2 / 4</p></div>`,
    cache: `<div class="prem-ap-pe"><p class="prem-ap-chiffres"><strong>80</strong><strong>×8</strong></p>
      <p class="prem-ap-pe-serie">Repos 1:30</p></div>`
  })
};
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-premium-pour]");
  if (b) premiumPour(b.dataset.premiumPour);
});

function premiumEtat() { try { return JSON.parse(localStorage.getItem(PREMIUM_CLE)) || null; } catch { return null; } }
function estPremium() {
  if (!PREMIUM_VERROUILLE) return true;                  // version de test : tout est ouvert
  const e = premiumEtat();
  if (!e || !e.actif) return false;
  return !e.jusqua || e.jusqua > Date.now();            // abonnement échu : plus premium
}
function premiumSet(etat) {
  try { if (etat) localStorage.setItem(PREMIUM_CLE, JSON.stringify(etat)); else localStorage.removeItem(PREMIUM_CLE); } catch { /* stockage indisponible */ }
  document.documentElement.classList.toggle("est-premium", estPremium());
  if (typeof appliqueTeinte === "function") { appliqueTeinte(); window.majAtelier?.(); }   // une pierre exclusive redevient Classique si le premium s'arrête
  if (typeof renderDashboard === "function" && document.getElementById("panel-dashboard")?.innerHTML) { try { renderDashboard(); } catch { /* vue non prête */ } }
  if (typeof renderPhotos === "function" && document.getElementById("panel-photos") && !document.getElementById("panel-photos").classList.contains("hidden")) renderPhotos();
}

/* ---------- Formules et prix ----------
   Prix de départ, à confirmer dans App Store Connect / Google Play : la vraie boutique fournit
   ses prix (devise du pays) via `Facturation.catalogue`, qui remplace celui-ci.
   Offre de bienvenue : la PREMIÈRE période du premier abonnement est remisée, ensuite prix normal. */
const PREMIUM_PLANS = {
  annuel:  { nom: "Annuel",  prix: 39.99, bienvenue: 23.99, periode: "an",   premiere: "la 1re année", jours: 365 },
  mensuel: { nom: "Mensuel", prix: 4.99,  bienvenue: 2.99,  periode: "mois", premiere: "le 1er mois",  jours: 30 }
};
const PREMIUM_ESSAI_JOURS = 7;
const ABONNE_CLE = "gymcoach.dejaAbonne";        // un abonnement a déjà été pris : plus d'offre de bienvenue
const plansPremium = () => (window.Facturation && window.Facturation.catalogue) || PREMIUM_PLANS;
const euros = n => n.toFixed(2).replace(".", ",") + " €";
/* Remise de l'annuel par rapport à 12 mois au prix mensuel, et remise de bienvenue. */
const remiseAnnuel = () => { const P = plansPremium(); return Math.round((1 - P.annuel.prix / (12 * P.mensuel.prix)) * 100); };
const remiseBienvenue = plan => { const p = plansPremium()[plan]; return Math.round((1 - p.bienvenue / p.prix) * 100); };
function bienvenueEligible() {
  try { if (localStorage.getItem(ABONNE_CLE)) return false; } catch { /* stockage indisponible */ }
  return !(window.Facturation && window.Facturation.bienvenueEligible && window.Facturation.bienvenueEligible() === false);
}

/* Adaptateur de facturation : ici, tout est local (essai et achat SIMULÉS, aucun paiement).
   À remplacer par le vrai paiement, qui respecte la même interface :
     essai(plan)                 Promise<{ ok, jusqua, raison? }>   un seul essai par appareil / compte
     acheter(plan, { bienvenue }) Promise<{ ok, jusqua, source }>
     restaurer()                 Promise<{ ok, jusqua? }>
     catalogue (facultatif)      mêmes champs que PREMIUM_PLANS, prix de la boutique */
const ESSAI_CLE = "gymcoach.essai";
window.Facturation = window.Facturation || {
  disponible: false,
  async essai() {
    if (localStorage.getItem(ESSAI_CLE)) return { ok: false, raison: "essai-utilise" };
    try { localStorage.setItem(ESSAI_CLE, "1"); } catch { /* stockage indisponible */ }
    return { ok: true, jusqua: Date.now() + PREMIUM_ESSAI_JOURS * 86400000, source: "essai" };
  },
  async acheter(plan) {
    const p = PREMIUM_PLANS[plan] || PREMIUM_PLANS.annuel;
    return { ok: true, jusqua: Date.now() + p.jours * 86400000, source: "simulation" };
  },
  /* Restaurer ne rend jamais plus que ce qui est valide : un essai échu ne se « restaure » pas. */
  async restaurer() { const e = premiumEtat(); return estPremium() ? { ok: true, jusqua: e && e.jusqua || null } : { ok: false }; }
};

/* ---------- Offre : comparatif, formules, essai ----------
   Partagée par la fenêtre Premium et l'étape « Premium » du parcours de bienvenue. */
const PREMIUM_COMPARATIF = [
  ["Séances, suivi et records", true, true],
  ["Programmes", String(LIMITE_PROGRAMMES_GRATUITS), "Illimités"],
  ["Exercices en 3D", String(VUE3D_GRATUITS.length), String(VUE3D_EXERCICES.length)],
  ["Thèmes", "2", "5"],
  ["Analyses avancées (1RM, plateaux)", false, true],
  ["Mode vacances", false, true],
  ["Voix du décompte", false, true],
  ["Mensurations", false, true],
  ["Photos de progression", false, true],
  ["Mode plein écran", false, true],
  ["Accueil personnalisé", false, true],
  ["Export CSV", false, true],
  ["Pierres de collection", "6", "12"],
  ["Finitions de pierre", "1", "4"]
];
let poPlan = "annuel";
const cellule = v => v === true ? `<span class="po-oui" aria-label="inclus">${icon("tick")}</span>`
  : v === false ? `<span class="po-non" aria-label="non inclus">—</span>` : `<span class="po-val">${esc(v)}</span>`;

/* Phrase de prix d'une formule : « 23,99 € la 1re année, puis 39,99 €/an » ou « 39,99 €/an ». */
function phrasePrix(plan, bienvenue) {
  const p = plansPremium()[plan];
  return bienvenue ? `${euros(p.bienvenue)} ${p.premiere}, puis ${euros(p.prix)}/${p.periode}` : `${euros(p.prix)}/${p.periode}`;
}

function premiumOffreHtml(ctx = "fenetre") {
  const P = plansPremium(), bv = bienvenueEligible(), e = premiumEtat();
  const essaiPris = (() => { try { return !!localStorage.getItem(ESSAI_CLE); } catch { return false; } })();
  const actif = !!(e && e.actif && (!e.jusqua || e.jusqua > Date.now()));
  const enEssai = actif && e.source === "essai";
  const id = (nom) => ctx === "fenetre" ? ` id="${nom}"` : "";
  const plan = k => {
    const p = P[k];
    const mois = k === "annuel" ? `soit ${euros((bv ? p.bienvenue : p.prix) / 12)} par mois` : "sans engagement";
    return `
      <label class="po-plan${poPlan === k ? " choisi" : ""}">
        <input type="radio" name="po-plan-${ctx}" value="${k}" data-po-plan ${poPlan === k ? "checked" : ""}>
        <span class="po-plan-nom">${p.nom}${k === "annuel" ? ` <em class="po-badge">−${remiseAnnuel()} %</em>` : ""}</span>
        <span class="po-plan-prix">${bv ? `<s>${euros(p.prix)}</s> <strong>${euros(p.bienvenue)}</strong> ${p.premiere}` : `<strong>${euros(p.prix)}</strong> par ${p.periode}`}</span>
        <span class="po-plan-aide">${mois}${bv ? `, puis ${euros(p.prix)}/${p.periode}` : ""}</span>
      </label>`;
  };
  let action;
  if (enEssai) action = `
      <p class="po-etat">${icon("gem")} Essai gratuit actif jusqu'au ${new Date(e.jusqua).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}.</p>
      <button class="btn btn-primary btn-lg" type="button" data-po="achat"${id("prem-achat")}>S'abonner · ${phrasePrix(poPlan, bv)}</button>
      <button class="btn btn-ghost btn-sm" type="button" data-po="stop"${id("prem-stop")}>Arrêter l'essai</button>`;
  else if (actif) action = `
      <p class="po-etat">${icon("gem")} Premium actif${e.jusqua ? " jusqu'au " + new Date(e.jusqua).toLocaleDateString("fr-FR") : ""}${e.plan && P[e.plan] ? " · formule " + P[e.plan].nom.toLowerCase() : ""}. Merci ✦</p>
      ${e.source === "simulation" || e.source === "dev" ? `<button class="btn btn-ghost btn-sm" type="button" data-po="stop"${id("prem-stop")}>Arrêter (test)</button>` : ""}`;
  else if (!essaiPris) action = `
      <button class="btn btn-primary btn-lg" type="button" data-po="essai"${id("prem-go")}>${icon("play")} Essayer ${PREMIUM_ESSAI_JOURS} jours gratuits</button>
      <p class="po-apres">Puis ${phrasePrix(poPlan, bv)}. Rien à payer pendant l'essai, annulable à tout moment.</p>`;
  else action = `
      <button class="btn btn-primary btn-lg" type="button" data-po="achat"${id("prem-achat")}>S'abonner · ${phrasePrix(poPlan, bv)}</button>
      <p class="po-apres">Ton essai gratuit a déjà été utilisé.</p>`;
  return `
    <div class="po" data-po-ctx="${ctx}">
      ${bv && !actif ? `<p class="po-bienvenue">${icon("gem")} <span><strong>Offre de bienvenue</strong> : −${remiseBienvenue("annuel")} % sur ton 1er abonnement, puis prix normal.</span></p>` : ""}
      <table class="po-comp">
        <thead><tr><th scope="col"><span class="visually-hidden">Fonction</span></th><th scope="col">Gratuit</th><th scope="col" class="po-col-prem">Premium</th></tr></thead>
        <tbody>${PREMIUM_COMPARATIF.map(([t, g, pr]) => `<tr><th scope="row">${esc(t)}</th><td>${cellule(g)}</td><td class="po-col-prem">${cellule(pr)}</td></tr>`).join("")}</tbody>
      </table>
      ${actif && !enEssai ? "" : `<div class="po-plans" role="radiogroup" aria-label="Formule">${plan("annuel")}${plan("mensuel")}</div>`}
      <div class="po-action">${action}</div>
      ${!PREMIUM_VERROUILLE ? `<p class="po-legal">Version de test : tout est déjà débloqué, l'essai et l'abonnement sont simulés (aucun paiement).</p>` : ""}
      <p class="po-legal">Abonnement renouvelé automatiquement à la fin de chaque période, sauf résiliation au moins 24 h avant, depuis les réglages de ton compte.
        <a href="confidentialite.html" target="_blank" rel="noopener">Confidentialité</a> ·
        <a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" target="_blank" rel="noopener">Conditions</a> ·
        <button class="po-lien" type="button" data-po="restaurer"${id("prem-restaure")}>Restaurer mon achat</button></p>
    </div>`;
}

/* Branche une offre affichée dans `racine`. `apres()` redessine l'endroit qui l'affiche. */
function premiumOffreLier(racine, apres) {
  const zone = racine.querySelector(".po");
  if (!zone) return;
  zone.addEventListener("change", ev => {
    if (!ev.target.matches("[data-po-plan]")) return;
    poPlan = ev.target.value;
    apres();
  });
  zone.addEventListener("click", async ev => {
    const b = ev.target.closest("[data-po]");
    if (!b) return;
    const a = b.dataset.po;
    if (a === "essai") {
      const r = await window.Facturation.essai(poPlan);
      if (r && r.ok) { premiumSet({ actif: true, source: "essai", plan: poPlan, jusqua: r.jusqua }); if (typeof toast === "function") toast(`Essai gratuit de ${PREMIUM_ESSAI_JOURS} jours activé ✦`, 2500); }
      else if (typeof toast === "function") toast("Ton essai gratuit a déjà été utilisé.", 2500);
    } else if (a === "achat") {
      const bv = bienvenueEligible();
      const r = await window.Facturation.acheter(poPlan, { bienvenue: bv });
      if (r && r.ok) {
        try { localStorage.setItem(ABONNE_CLE, "1"); } catch { /* stockage indisponible */ }
        premiumSet({ actif: true, source: r.source || "store", plan: poPlan, jusqua: r.jusqua || null, prix: bv ? plansPremium()[poPlan].bienvenue : plansPremium()[poPlan].prix });
        if (typeof toast === "function") toast("Premium activé ✦ Merci !", 2500);
      }
    } else if (a === "restaurer") {
      const r = await window.Facturation.restaurer();
      if (r && r.ok) { const e = premiumEtat() || {}; premiumSet({ ...e, actif: true, jusqua: r.jusqua || null }); }
      else if (typeof toast === "function") toast("Aucun achat à restaurer.", 2500);
    } else if (a === "stop") { premiumSet(null); revenirAuThemeGratuit(); if (typeof vacancesEnCours === "function" && vacancesEnCours()) vacancesTerminer(); if (typeof renderHome === "function") renderHome(); }
    apres();
  });
}

function ouvrirPremium(raison, option) {
  const box = document.getElementById("modal-content");
  if (!box) return;
  box.innerHTML = `
    <div class="modal-header"><div><h2>Premium</h2>
      <p class="day-focus">${raison ? esc(raison) : !PREMIUM_VERROUILLE ? "Version de test : tout est débloqué" : "Va plus loin dans ton suivi"}</p></div></div>
    ${PREMIUM_APERCUS[option] ? premiumApercu(option, PREMIUM_APERCUS[option]()) : ""}
    ${premiumOffreHtml("fenetre")}
    <details class="po-detail"><summary>Tout ce que contient Premium</summary>
    <ul class="prem-liste">
      ${PREMIUM_AVANTAGES.map(a => `<li class="${a.dispo ? "" : "prem-bientot"}">
        <span class="prem-ico">${icon(a.ico)}</span>
        <span><strong>${esc(a.titre)}</strong>${a.dispo ? "" : ' <em class="prem-tag">à venir</em>'}<small>${esc(a.txt)}</small></span></li>`).join("")}
    </ul></details>`;
  premiumOffreLier(box, () => ouvrirPremium(raison, option));
  openSheet();
}

/* Exécute `fn` si premium ; sinon ouvre la page premium. Renvoie vrai si l'action a pu se faire. */
function exigePremium(raison, fn) {
  if (estPremium()) { if (typeof fn === "function") fn(); return true; }
  ouvrirPremium(raison);
  return false;
}

/* Création d'un programme : les deux premiers sont gratuits, les existants sont toujours conservés. */
function programmeAutorise() {
  if (estPremium()) return true;
  const n = typeof getPrograms === "function" ? getPrograms().length : 0;
  if (n < LIMITE_PROGRAMMES_GRATUITS) return true;
  ouvrirPremium("Tu as déjà " + n + " programmes. Le premium en autorise autant que tu veux.");
  return false;
}

document.documentElement.classList.toggle("est-premium", estPremium());

/* Sans premium valide (essai terminé, arrêté, sauvegarde importée), les thèmes réservés laissent place au thème Sombre. */
function revenirAuThemeGratuit() {
  if (estPremium() || typeof currentTheme !== "function") return;
  if (THEMES_PREMIUM.includes(currentTheme()) && typeof applyTheme === "function") applyTheme("gamifie");
}
revenirAuThemeGratuit();
/* Sans premium valide, des vacances en cours s'arrêtent (les semaines déjà couvertes restent protégées). */
if (typeof vacancesEnCours === "function" && vacancesEnCours() && !estPremium()) {
  vacancesTerminer();
  if (typeof renderHome === "function") { try { renderHome(); } catch { /* accueil pas prêt */ } }
}

/* Mode développeur : 7 touchers sur le numéro de version, dans Réglages. À retirer avant la publication,
   quand le vrai paiement existe. */
document.addEventListener("click", e => {
  if (!e.target.closest || !e.target.closest("#set-version")) return;
  window.__devTaps = (window.__devTaps || 0) + 1;
  clearTimeout(window.__devT); window.__devT = setTimeout(() => { window.__devTaps = 0; }, 2500);
  if (window.__devTaps >= 7) {
    window.__devTaps = 0;
    premiumSet({ actif: true, source: "dev", jusqua: null });
    if (typeof toast === "function") toast("Mode développeur : premium actif.", 3000);
  }
});

/* ---------- Export CSV (premium) ---------- */
function exporterCsv() {
  /* Une cellule texte qui commence par = + - @ serait lue comme une formule : on la neutralise. */
  const echap = v => { let t = String(v ?? ""); if (typeof v === "string" && /^[=+\-@\t\r]/.test(t)) t = "'" + t; return /[",;\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const lignes = [["date", "séance", "exercice", "série", "poids_kg", "reps", "secondes", "rir", "repos_s", "note"]];
  for (const r of getHistory()) for (const ex of (r.exercises || [])) (ex.sets || []).forEach((s, i) =>
    lignes.push([new Date(r.date).toISOString().slice(0, 10), r.nom, ex.nom, i + 1, s.poids ?? "", s.reps ?? "", s.secondes ?? "", s.rir ?? "", s.restAfter ?? "", s.note ?? ""]));
  const blob = new Blob(["﻿" + lignes.map(l => l.map(echap).join(";")).join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "gymcoach-seances-" + new Date().toISOString().slice(0, 10) + ".csv";
  a.click();
  URL.revokeObjectURL(a.href);
}
