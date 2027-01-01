/* Cisele — l'achat intégré de l'App Store, dans l'app iPhone seulement (extension Capacitor NativePurchases, StoreKit 2).

   L'interface est celle de window.Facturation (js/premium.js). La vérité vient de l'historique d'achats d'Apple :
   il est relu à l'ouverture, au retour dans l'app et à chaque transaction. Rien n'est simulé ici : sans boutique, l'achat s'excuse et n'ouvre rien.
   Les deux abonnements sont à créer dans App Store Connect avec ces identifiants, même groupe, et la même offre de lancement :
   7 jours gratuits (docs/app-store.md). Apple n'accepte qu'une offre de lancement : la remise de bienvenue n'existe donc pas dans l'app. */
const ACHATS_IDS = { annuel: "cisele.premium.annuel", mensuel: "cisele.premium.mensuel" };
const ACHATS_SURSIS = 3 * 864e5;                                         // sans réponse d'Apple (téléphone hors ligne au renouvellement), le premium tient encore un peu
const achatsIci = () => PREMIUM_NATIF;
const achatsPlugin = () => (window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.NativePurchases) || null;
const achatsPlan = id => Object.keys(ACHATS_IDS).find(k => ACHATS_IDS[k] === id);
const achatsFin = t => Date.parse(t.expirationDate || "") || 0;
const achatsValide = t => !!achatsPlan(t.productIdentifier) && !t.revocationDate && achatsFin(t) > Date.now();

/* Les prix, dans la monnaie du compte Apple. */
async function achatsPrix() {
  const P = achatsPlugin(); if (!P) return false;
  const { products = [] } = await P.getProducts({ productIdentifiers: Object.values(ACHATS_IDS), productType: "subs" }), c = {};
  for (const x of products) { const k = achatsPlan(x.identifier); if (k && +x.price > 0) c[k] = { ...PREMIUM_PLANS[k], prix: +x.price, bienvenue: +x.price, devise: x.currencyCode || "EUR" }; }
  if (!c.annuel || !c.mensuel) return false;
  window.Facturation.catalogue = c;
  return true;
}
/* Premium offert (essais, proches) : une ligne « cadeau » posée à la main dans la table des abonnements, que seul le serveur écrit.
   Sans réseau, on garde ce qu'on savait. */
async function achatsCadeau(e) {
  if (!compteSession()) return null;
  try {
    const x = (await compteDonnees("/rest/v1/abonnements?select=fin&statut=eq.cadeau"))[0], fin = x && Date.parse(x.fin);
    return fin > Date.now() ? { actif: true, source: "cadeau", jusqua: fin } : null;
  } catch { return e && e.source === "cadeau" ? e : null; }
}
/* L'état de l'abonnement. Rend vrai si le premium est actif. */
async function achatsLit() {
  const P = achatsPlugin(); if (!P) return false;
  const { purchases = [] } = await P.getPurchases({ productType: "subs" }), nous = purchases.filter(t => achatsPlan(t.productIdentifier)), e = premiumEtat();
  /* Un abonnement déjà pris, même fini : Apple n'offre plus l'essai, l'app ne le promet plus. */
  for (const c of [ABONNE_CLE, ESSAI_CLE]) { if (nous.length) localStorage.setItem(c, "1"); else localStorage.removeItem(c); }
  const t = nous.filter(achatsValide).sort((a, b) => achatsFin(b) - achatsFin(a))[0], fin = t ? achatsFin(t) : 0;
  const v = t ? { actif: true, source: "store", plan: achatsPlan(t.productIdentifier), fin, jusqua: fin + (t.willCancel ? 0 : ACHATS_SURSIS), arrete: !!t.willCancel } : await achatsCadeau(e);
  if (JSON.stringify(v) !== JSON.stringify(e)) { premiumSet(v); if (!v) revenirAuThemeGratuit(); if (typeof renderHome === "function") renderHome(); }
  return !!v;
}
const achatsMot = e => { const m = String(e && e.message || e);
  return /cancel/i.test(m) ? "" : /pending/i.test(m) ? "Achat en attente d'accord. Le premium s'activera dès qu'il est validé." : "L'App Store ne répond pas. Rien n'a été débité, réessaie dans un moment."; };
async function achatsPrend(plan) {
  const P = achatsPlugin(), dit = m => { if (m) toast(m, 4500); return { ok: false, raison: "dit" }; };
  if (!P) return dit(achatsMot());
  try { await P.purchaseProduct({ productIdentifier: ACHATS_IDS[plan] || ACHATS_IDS.annuel, productType: "subs", quantity: 1 }); }
  catch (e) { return dit(achatsMot(e)); }
  /* Apple a dit oui : l'historique peut suivre une seconde plus tard. */
  for (let i = 0; i < 6; i++) { if (await achatsLit().catch(() => false)) return { ok: true, fait: true }; await new Promise(f => setTimeout(f, 800)); }
  return dit("Merci ! L'App Store confirme l'achat, le premium s'activera tout seul.");
}
if (achatsIci()) {
  window.Facturation = {
    disponible: true, surPlace: true, bienvenueEligible: () => false,
    essai: achatsPrend, acheter: achatsPrend,
    async gerer() { try { await achatsPlugin().manageSubscriptions(); } catch { toast("Ouvre Réglages, ton nom, Abonnements.", 4500); } await achatsLit().catch(() => {}); },
    async restaurer() {
      try { await achatsPlugin().restorePurchases(); return { ok: await achatsLit(), fait: true }; }
      catch (e) { const m = achatsMot(e); if (m) toast(m.replace("Rien n'a été débité, r", "R"), 4500); return { ok: false, raison: "dit" }; }
    }
  };
  let lu = 0; const relit = () => { lu = Date.now(); return Promise.all([achatsLit(), window.Facturation.catalogue || achatsPrix()]).catch(() => {}); };
  addEventListener("load", () => { relit(); try { const s = achatsPlugin().addListener("transactionUpdated", () => relit()); if (s && s.catch) s.catch(() => {}); } catch { /* extension absente */ } }, { once: true });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - lu > 20000) relit(); });
}
