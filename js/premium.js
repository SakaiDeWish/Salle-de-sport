/* Ciselé — compte premium.
   Sur le site, rien n'est encore vendu : l'état premium est local et l'achat est simulé, ou passe par Stripe (js/paiement.js).
   Dans l'app iPhone, l'achat est celui de l'App Store (js/achats.js) et les verrous sont posés d'office.
   Chaque paiement remplace `window.Facturation` par un adaptateur qui respecte la même interface :
     Facturation.disponible            booléen : un vrai paiement existe-t-il ?
     Facturation.acheter(plan)         Promise<{ ok, jusqua? }>   plan : "mensuel" | "annuel" | "a-vie"
     Facturation.restaurer()           Promise<{ ok, jusqua? }>
   Le reste de l'app ne lit que estPremium() et exigePremium(). */

/* Le site reste la version de test : toutes les options y sont ouvertes. L'app native, elle, est toujours verrouillée :
   on ne peut pas l'envoyer à Apple en oubliant de fermer. Pour voir les verrous sur le site : Réglages, À propos,
   ou localStorage.setItem("gymcoach.verrou", "1") puis recharger. */
const PREMIUM_NATIF = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());     // js/natif.js : même test, disponible avant lui
const PREMIUM_VERROUILLE = PREMIUM_NATIF || (() => { try { return localStorage.getItem("gymcoach.verrou") === "1"; } catch { return false; } })();
const PREMIUM_CLE = "gymcoach.premium";
const LIMITE_PROGRAMMES_GRATUITS = 2;
const THEMES_PREMIUM = ["figma", "mono"];

/* Options réservées au premium : la raison affichée en ouvrant la page Premium depuis chacune. */
const PREMIUM_RAISONS = {
  vacances: "Le mode vacances est réservé au premium : ta série reste à l'abri pendant tes pauses.",
  voix: "La voix qui compte « 3, 2, 1 » avant la reprise est réservée au premium.",
  mensurations: "Le suivi des mensurations (bras, taille, cuisses…) est réservé au premium.",
  photos: "Les photos de progression sont réservées au premium : compare ton avant et ton après.",
  pleinEcran: `Le plein écran de cet exercice est réservé au premium. Les ${VUE3D_GRATUITS.length} plus connus restent gratuits.`,
  vue3d: `La 3D de cet exercice est réservée au premium. Les ${VUE3D_GRATUITS.length} plus connus restent gratuits.`,
  accueil: "La personnalisation de l'accueil est réservée au premium.",
  analyses: "Les analyses avancées sont réservées au premium : courbe du 1RM, volume, plateaux.",
  bilan: "La suite de ton année est réservée au premium : tu viens d'en voir le début.",
  csv: "L'export CSV est réservé au premium : toutes tes séries dans un tableur."
};
/* Plein écran de séance : gratuit sur les exercices dont la 3D est gratuite, premium sur les autres. */
const pleinEcranOuvert = exId => VUE3D_GRATUITS.includes(exId) || estPremium();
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
/* Un prix dans la monnaie de la boutique (euros par défaut). */
const argent = (n, p) => p && p.devise && p.devise !== "EUR" ? new Intl.NumberFormat("fr-FR", { style: "currency", currency: p.devise }).format(n) : n.toFixed(2).replace(".", ",") + " €";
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
/* [fonction, gratuit, premium, explication dépliée au toucher] : uniquement ce qui marche déjà
   (l'App Store refuse une page qui vend des options « à venir »). Du plus utile au plus accessoire. */
const PREMIUM_COMPARATIF = [
  ["Exercices en 3D", String(VUE3D_GRATUITS.length), String(VUE3D_EXERCICES.length), "Tourne autour du mouvement, fais-le avancer du doigt, lis l'angle et la consigne à chaque étape. Les plus connus restent gratuits."],
  ["Analyses avancées", false, true, "Ta force estimée sur chaque exercice (le 1RM : la charge que tu soulèverais une seule fois), ton année mois par mois dans ta pierre et dans ta salle, et les exercices qui stagnent."],
  ["Bilan de l'année", "Début", true, "Chaque fin d'année, tes chiffres étape par étape, dans ta pierre : un cristal par séance, et une image à partager à chaque étape."],
  ["Photos de progression", false, true, "Compare ton avant et ton après avec un curseur, et en chiffres : poids, mensurations, charges et séances entre les deux dates."],
  ["Mode plein écran", String(VUE3D_GRATUITS.length), "Tous", "L'exercice en cours en grand : série, charge et repos, lisibles de loin. Gratuit sur les mêmes exercices que la 3D."],
  ["Programmes", String(LIMITE_PROGRAMMES_GRATUITS), "Illimités", "Garde plusieurs programmes, par exemple un pour la salle et un pour la maison."],
  ["Mensurations", false, true, "Tour de bras, taille, cuisses… avec leur courbe."],
  ["Mode vacances", false, true, "Ta série de semaines est mise en pause et t'attend. Proposé dès 2 séances manquées."],
  ["Voix du décompte", false, true, "« 3, 2, 1 » à voix haute avant la reprise, sans regarder l'écran."],
  ["Accueil personnalisé", false, true, "Choisis les cartes de l'accueil et leur ordre."],
  ["Thèmes", "3", "5", "Citrine et Onyx s'ajoutent à Labradorite, Émeraude et Saphir."],
  ["Tailles de pierre", "6", "12", "Aurore, Titane, Diamant, Lagon, Nocturne et Tourmaline. L'éclat, lui, ne s'achète pas : il vient de tes séances."],
  ["Finitions de pierre", "1", "4", "Prisme, Braise et Givre : le feu de la pierre s'étale, palpite ou se couvre de givre."],
  ["Décors de ta salle", "32", "37", "La fresque aux couleurs de ta pierre, le marbre, l'aurore boréale, la lumière changeante et le cerisier s'ajoutent à ceux que tu prends avec tes étoiles."],
  ["Export pour tableur", false, true, "Toutes tes séries dans un fichier CSV, lisible par Excel ou Numbers."]
];
/* Les quatre plus gros avantages, en images. */
const premiumPhares = () => `<ul class="po-phares">${[
  [`<img src="3d/apercu.webp" alt="" width="644" height="630">`, "Tout en 3D", `${VUE3D_EXERCICES.length} mouvements à regarder sous tous les angles`, "po-v3d"],
  [`<svg viewBox="0 0 120 64" aria-hidden="true"><path class="po-aire" d="M4 54 24 46 42 48 62 32 80 28 98 16 116 8V64H4Z"/><path class="po-courbe" d="M4 54 24 46 42 48 62 32 80 28 98 16 116 8"/><circle cx="116" cy="8" r="4"/></svg>`, "Analyses", "Vois ta force monter et ce qui stagne", "po-van"],
  [`<span class="po-avant">${phFigure(22, 20)}</span><span class="po-apres-img">${phFigure(24, 14)}</span>`, "Avant et après", "Tes photos comparées avec un curseur", "po-vph"],
  [`<small>Série 2 / 4</small><strong>80 × 8</strong>`, "Plein écran", "Ta série en grand, lisible de loin", "po-vpe"]
].map(([v, t, d, c]) => `<li><div class="po-vis ${c}" aria-hidden="true">${v}</div><strong>${t}</strong><small>${d}</small></li>`).join("")}</ul>`;
let poOuvert = -1;                                       // ligne du tableau dépliée
document.addEventListener("remballe", () => { poOuvert = -1; });
let poPlan = "annuel";
const cellule = v => v === true ? `<span class="po-oui" aria-label="inclus">${icon("tick")}</span>`
  : v === false ? `<span class="po-non" role="img" aria-label="non inclus"></span>` : `<span class="po-val">${esc(v)}</span>`;

/* Phrase de prix d'une formule : « 23,99 € la 1re année, puis 39,99 €/an » ou « 39,99 €/an ». */
function phrasePrix(plan, bienvenue) {
  const p = plansPremium()[plan];
  return bienvenue ? `${argent(p.bienvenue, p)} ${p.premiere}, puis ${argent(p.prix, p)}/${p.periode}` : `${argent(p.prix, p)}/${p.periode}`;
}

function premiumOffreHtml(ctx = "fenetre", phares = true) {
  const P = plansPremium(), bv = bienvenueEligible(), e = premiumEtat();
  const essaiPris = (() => { try { return !!localStorage.getItem(ESSAI_CLE); } catch { return false; } })();
  const actif = !!(e && e.actif && (!e.jusqua || e.jusqua > Date.now()));
  const enEssai = actif && e.source === "essai";
  const id = (nom) => ctx === "fenetre" ? ` id="${nom}"` : "";
  const plan = k => {
    const p = P[k];
    const mois = k === "annuel" ? `soit ${argent((bv ? p.bienvenue : p.prix) / 12, p)} par mois` : "sans engagement";
    return `
      <label class="po-plan${poPlan === k ? " choisi" : ""}">
        <input type="radio" name="po-plan-${ctx}" value="${k}" data-po-plan ${poPlan === k ? "checked" : ""}>
        <span class="po-plan-nom">${p.nom}${k === "annuel" ? ` <em class="po-badge">−${remiseAnnuel()} %</em>` : ""}</span>
        <span class="po-plan-prix">${bv ? `<s>${argent(p.prix, p)}</s> <strong>${argent(p.bienvenue, p)}</strong> ${p.premiere}` : `<strong>${argent(p.prix, p)}</strong> par ${p.periode}`}</span>
        <span class="po-plan-aide">${mois}${bv ? `, puis ${argent(p.prix, p)}/${p.periode}` : ""}</span>
      </label>`;
  };
  let action;
  const vrai = window.Facturation.disponible, moyens = window.Facturation.moyens ? `<p class="po-apres">${window.Facturation.moyens}</p>` : "";
  if (vrai && actif && /^(stripe|store)$/.test(e.source)) action = `
      <p class="po-etat">${paiementEtatHtml(e)}</p>
      <button class="btn btn-ghost btn-sm" type="button" data-po="gerer">Gérer ou résilier</button>`;
  else if (vrai && ctx === "parcours" && !window.Facturation.surPlace) action = `<p class="po-apres">Tu pourras commencer l'essai une fois dans l'app, dans Réglages.</p>`;      // payer fait quitter la page : les réponses d'abord
  else if (enEssai) action = `
      <p class="po-etat">${icon("gem")} Essai gratuit actif jusqu'au ${new Date(e.jusqua).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}.</p>
      <button class="btn btn-primary btn-lg" type="button" data-po="achat"${id("prem-achat")}>S'abonner, ${phrasePrix(poPlan, bv)}</button>
      <button class="btn btn-ghost btn-sm" type="button" data-po="stop"${id("prem-stop")}>Arrêter l'essai</button>`;
  else if (actif) action = `
      <p class="po-etat">${icon("gem")} Premium actif${e.jusqua ? " jusqu'au " + new Date(e.jusqua).toLocaleDateString("fr-FR") : ""}${e.plan && P[e.plan] ? ", formule " + P[e.plan].nom.toLowerCase() : ""}. Merci ✦</p>
      ${e.source === "simulation" || e.source === "dev" ? `<button class="btn btn-ghost btn-sm" type="button" data-po="stop"${id("prem-stop")}>Arrêter (test)</button>` : ""}`;
  else if (!essaiPris) action = `
      <button class="btn btn-primary btn-lg" type="button" data-po="essai"${id("prem-go")}>${icon("play")} Essayer ${PREMIUM_ESSAI_JOURS} jours gratuits</button>
      <p class="po-apres">Puis ${phrasePrix(poPlan, bv)}. Rien à payer pendant l'essai, annulable à tout moment.</p>${moyens}`;
  else action = `
      <button class="btn btn-primary btn-lg" type="button" data-po="achat"${id("prem-achat")}>S'abonner, ${phrasePrix(poPlan, bv)}</button>
      <p class="po-apres">Ton essai gratuit a déjà été utilisé.</p>${moyens}`;
  return `
    <div class="po" data-po-ctx="${ctx}">
      ${bv && !actif ? `<p class="po-bienvenue">${icon("gem")} <span><strong>Offre de bienvenue</strong> : −${remiseBienvenue("annuel")} % sur ton 1er abonnement, puis prix normal.</span></p>` : ""}
      ${phares ? premiumPhares() : ""}
      <p class="po-gratuit"><strong>Gratuit, pour toujours</strong> Séances en direct, supersets, programme sur mesure, ${getAllExercises().length} exercices, autre sport, records, calendrier, nutrition et sauvegarde.</p>
      <table class="po-comp">
        <thead><tr><th scope="col"><span class="visually-hidden">Fonction</span></th><th scope="col">Gratuit</th><th scope="col" class="po-col-prem">Premium</th></tr></thead>
        <tbody>${PREMIUM_COMPARATIF.map(([t, g, pr, txt], i) => `<tr><th scope="row"><button type="button" class="po-ligne" data-po-ligne="${i}" aria-expanded="${i === poOuvert}">${esc(t)}${icon("chevron-down")}</button></th><td>${cellule(g)}</td><td class="po-col-prem">${cellule(pr)}</td></tr>
          <tr class="po-expl${i === poOuvert ? "" : " hidden"}"><td colspan="3">${esc(txt)}</td></tr>`).join("")}</tbody>
      </table>
      ${actif && !enEssai ? "" : `<div class="po-plans" role="radiogroup" aria-label="Formule">${plan("annuel")}${plan("mensuel")}</div>`}
      <div class="po-action">${action}</div>
      ${!PREMIUM_VERROUILLE ? `<p class="po-legal">Version de test : tout est déjà débloqué, l'essai et l'abonnement sont simulés (aucun paiement).</p>` : ""}
      <p class="po-legal">Abonnement renouvelé automatiquement à la fin de chaque période, sauf résiliation au moins 24 h avant, depuis les réglages de ton compte.${PREMIUM_NATIF ? " Le paiement est débité sur ton compte Apple." : ""}
        <a href="confidentialite.html" target="_blank" rel="noopener">Confidentialité</a>
        <a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" target="_blank" rel="noopener">Conditions</a>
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
    const l = ev.target.closest(".po-comp tbody tr:not(.po-expl)")?.querySelector("[data-po-ligne]");
    if (l) {                                             // une seule explication ouverte à la fois
      const i = +l.dataset.poLigne; poOuvert = poOuvert === i ? -1 : i;
      zone.querySelectorAll("[data-po-ligne]").forEach((x, k) => x.setAttribute("aria-expanded", String(k === poOuvert)));
      zone.querySelectorAll(".po-expl").forEach((x, k) => x.classList.toggle("hidden", k !== poOuvert));
      return;
    }
    const b = ev.target.closest("[data-po]");
    if (!b) return;
    const a = b.dataset.po;
    if (a === "essai") {
      const r = await window.Facturation.essai(poPlan);
      if (r && r.ok) { if (!r.fait) premiumSet({ actif: true, source: "essai", plan: poPlan, jusqua: r.jusqua }); if (typeof toast === "function") toast(`Essai gratuit de ${PREMIUM_ESSAI_JOURS} jours activé ✦`, 2500); }
      else if (r && r.raison === "compte") return;                                   // la fenêtre de connexion a pris la place
      else if (!(r && /^(parti|dit)$/.test(r.raison))) toast("Ton essai gratuit a déjà été utilisé.", 2500);
    } else if (a === "achat") {
      const bv = bienvenueEligible();
      const r = await window.Facturation.acheter(poPlan, { bienvenue: bv });
      if (r && r.ok) {
        try { localStorage.setItem(ABONNE_CLE, "1"); } catch { /* stockage indisponible */ }
        if (!r.fait) premiumSet({ actif: true, source: r.source || "store", plan: poPlan, jusqua: r.jusqua || null, prix: bv ? plansPremium()[poPlan].bienvenue : plansPremium()[poPlan].prix });
        if (typeof toast === "function") toast("Premium activé ✦ Merci !", 2500);
      } else if (r && r.raison === "compte") return;
    } else if (a === "restaurer") {
      const r = await window.Facturation.restaurer();
      if (r && r.raison === "compte") return;
      if (r && r.ok && r.fait) toast("Ton premium est là ✦", 2500);
      else if (r && r.raison === "dit") { /* déjà expliqué */ }
      else if (r && r.ok) { const e = premiumEtat() || {}; premiumSet({ ...e, actif: true, jusqua: r.jusqua || null }); }
      else if (typeof toast === "function") toast("Aucun achat à restaurer.", 2500);
    } else if (a === "gerer") { await window.Facturation.gerer();
    } else if (a === "stop") { premiumSet(null); revenirAuThemeGratuit(); if (typeof vacancesEnCours === "function" && vacancesEnCours()) vacancesTerminer(); if (typeof renderHome === "function") renderHome(); }
    apres();
  });
}

function ouvrirPremium(raison, option) {
  const box = document.getElementById("modal-content");
  if (!box) return;
  const mannequin = option === "vue3d" && box.querySelector(".v3-flou");     // celui de la fiche quittée : il passe ici sans se recharger
  box.innerHTML = `
    <div class="modal-header"><div><h2>Premium</h2>
      <p class="day-focus">${raison ? esc(raison) : !PREMIUM_VERROUILLE ? "Version de test : tout est débloqué" : "Va plus loin dans ton suivi"}</p></div></div>
    ${PREMIUM_APERCUS[option] ? premiumApercu(option, PREMIUM_APERCUS[option]()) : ""}
    ${premiumOffreHtml("fenetre", !PREMIUM_APERCUS[option])}`;
  if (mannequin) { const ap = box.querySelector(".prem-ap"); ap.querySelector(".prem-ap-vu").replaceChildren(mannequin); ap.querySelectorAll(".prem-ap-ex, .prem-ap-cache").forEach(x => x.remove()); }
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

/* Sans premium valide (essai terminé, arrêté, sauvegarde importée), les thèmes réservés laissent place au thème par défaut. */
function revenirAuThemeGratuit() {
  if (estPremium() || typeof currentTheme !== "function") return;
  if (THEMES_PREMIUM.includes(currentTheme()) && typeof applyTheme === "function") applyTheme("opale");
}
/* Sans premium valide, des vacances en cours s'arrêtent (les semaines déjà couvertes restent protégées). */
if (typeof vacancesEnCours === "function" && vacancesEnCours() && !estPremium()) {
  vacancesTerminer();
  if (typeof renderHome === "function") { try { renderHome(); } catch { /* accueil pas prêt */ } }
}

/* Mode développeur, sur le site seulement : 7 touchers sur le numéro de version, dans Réglages. */
document.addEventListener("click", e => {
  if (PREMIUM_NATIF || !e.target.closest || !e.target.closest("#set-version")) return;
  window.__devTaps = (window.__devTaps || 0) + 1;
  clearTimeout(window.__devT); window.__devT = setTimeout(() => { window.__devTaps = 0; }, 2500);
  if (window.__devTaps >= 7) {
    window.__devTaps = 0;
    premiumSet({ actif: true, source: "dev", jusqua: null });
    if (typeof toast === "function") toast("Mode développeur : premium actif.", 3000);
  }
});

/* ---------- Export CSV (premium) ---------- */
async function exporterCsv(e) {
  /* Une cellule texte qui commence par = + - @ serait lue comme une formule : on la neutralise. */
  const echap = v => { let t = String(v ?? ""); if (typeof v === "string" && /^[=+\-@\t\r]/.test(t)) t = "'" + t; return /[",;\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const lignes = [["date", "séance", "exercice", "série", "poids_kg", "reps", "secondes", "rir", "repos_s", "note"]];
  for (const r of getHistory()) for (const ex of (r.exercises || [])) (ex.sets || []).forEach((s, i) =>
    lignes.push([new Date(r.date).toISOString().slice(0, 10), r.nom, ex.nom, i + 1, s.poids ?? "", s.reps ?? "", s.secondes ?? "", s.rir ?? "", s.restAfter ?? "", s.note ?? ""]));
  const blob = new Blob(["﻿" + lignes.map(l => l.map(echap).join(";")).join("\n")], { type: "text/csv;charset=utf-8" });
  const j = jauge(e && e.currentTarget); j.va(1);
  if (await Natif.exporterFichier("cisele-seances-" + new Date().toISOString().slice(0, 10) + ".csv", blob)) j.fini(); else j.rate();
}
/* Une séance rouverte se dessine avant que ce fichier soit chargé : la liste se redessine pour signaler ce qui est gratuit ou premium. */
if (typeof live !== "undefined" && live && !estPremium()) renderLiveExercises();
