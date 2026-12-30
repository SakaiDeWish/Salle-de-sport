/* Ciselé — le vrai paiement, sur le site : Apple Pay, Google Pay ou carte, sur la page de Stripe.

   Tant que PAIEMENT_PRET est faux, rien ne change : l'essai et l'achat restent simulés (js/premium.js). Mise en place : serveur/README.md, étape 6.
   L'app ne voit jamais de carte. Elle demande une page de paiement à la fonction serveur/paiement, puis lit l'état de l'abonnement dans le compte.
   Dans l'app de l'App Store, Apple impose son achat intégré pour un abonnement : ce fichier s'y efface. */
const PAIEMENT_PRET = false;
const paiementIci = () => PAIEMENT_PRET && comptePret() && !(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
const PAIEMENT_SURSIS = 3 * 864e5;                                       // sans réseau, ou pendant qu'une carte refusée est représentée
const paiementMot = e => ({ reseau: "Pas de réseau pour l'instant. Réessaie.", deja: "Tu as déjà un abonnement en cours.", offre: "L'offre a changé pour ton compte. Regarde le nouveau prix avant de continuer.", perdu: "Reconnecte-toi pour continuer.", connexion: "Reconnecte-toi pour continuer.", aucun: "Aucun abonnement à gérer." })[e.code] || "La page de paiement ne répond pas. Rien n'a été débité, réessaie.";
const paiementAppel = (action, o = {}) => compteDonnees("/functions/v1/paiement", { methode: "POST", corps: { action, ...o } });

/* L'état de l'abonnement, lu dans le compte. Rend vrai si le premium est actif. */
let paiementLu = 0;
async function paiementLit() {
  if (!paiementIci()) return false;
  const e = premiumEtat(), pose = v => { if (JSON.stringify(v) !== JSON.stringify(premiumEtat())) { premiumSet(v); if (!v) revenirAuThemeGratuit(); renderHome(); } };
  if (!compteSession()) { if (e) pose(null); return false; }
  const x = (await compteDonnees("/rest/v1/abonnements?select=plan,statut,fin,arrete&statut=not.is.null"))[0]; paiementLu = Date.now();
  if (x) { localStorage.setItem(ABONNE_CLE, "1"); localStorage.setItem(ESSAI_CLE, "1"); } else { localStorage.removeItem(ABONNE_CLE); localStorage.removeItem(ESSAI_CLE); }
  const fin = x && x.fin ? Date.parse(x.fin) : 0, actif = !!x && ["trialing", "active", "past_due"].includes(x.statut) && fin + PAIEMENT_SURSIS > Date.now();
  pose(actif ? { actif: true, source: "stripe", plan: x.plan, fin, jusqua: fin + PAIEMENT_SURSIS, statut: x.statut, arrete: !!x.arrete } : null);
  return actif;
}
async function paiementAller(action, o) {
  if (!navigator.onLine) { toast(paiementMot({ code: "reseau" }), 3500); return { ok: false, raison: "dit" }; }
  if (!compteSession()) { compteOuvrir(); toast("Connecte-toi d'abord : ton abonnement te suivra sur tous tes appareils.", 4500); return { ok: false, raison: "compte" }; }
  try { const { url } = await paiementAppel(action, o); if (!/^https:\/\/[a-z.]+\.stripe\.com\//.test(url)) throw new Error("adresse"); location.href = url; return { ok: false, raison: "parti" }; }
  catch (e) { toast(paiementMot(e), 4500); if (e.code === "deja" || e.code === "offre") await paiementLit().catch(() => {}); return { ok: false, raison: "dit" }; }
}
const paiementGerer = () => paiementAller("gerer");
/* La ligne du bas quand l'abonnement est réel. */
function paiementEtatHtml(e) {
  const jour = new Date(e.fin).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  return `${icon("gem")} ${e.arrete ? `Premium jusqu'au ${jour}. L'abonnement ne se renouvellera pas.` : e.statut === "past_due" ? "Le dernier paiement n'est pas passé. Mets ta carte à jour." : e.statut === "trialing" ? `Essai gratuit jusqu'au ${jour}, puis l'abonnement commence.` : `Premium actif. Prochain paiement le ${jour}.`}`;
}
if (paiementIci()) {
  window.Facturation = { disponible: true, moyens: "Apple Pay, Google Pay ou carte, sur la page sécurisée de Stripe.",
    essai: plan => paiementAller("acheter", { plan, essai: true, bienvenue: true }),
    acheter: (plan, { bienvenue } = {}) => paiementAller("acheter", { plan, essai: false, bienvenue: !!bienvenue }),
    gerer: paiementGerer,
    async restaurer() { if (!compteSession()) { compteOuvrir(); return { ok: false, raison: "compte" }; } try { return { ok: await paiementLit(), fait: true }; } catch (e) { toast(paiementMot(e), 4000); return { ok: false, raison: "dit" }; } } };
  const doux = () => paiementLit().catch(() => {});
  addEventListener("load", async () => {
    const q = new URLSearchParams(location.search).get("paiement");
    if (q) history.replaceState(null, "", location.pathname + location.hash);
    if (q === "non") toast("Paiement annulé. Rien n'a été débité.", 4000);
    if (q !== "ok") return doux();
    toast("Merci ! J'active ton premium.", 3000);
    for (let i = 0; i < 12; i++) { if (await paiementLit().catch(() => false)) { toast("Premium activé ✦ Merci !", 3500); return; } await new Promise(f => setTimeout(f, 1500)); }
    toast("Ton paiement est en cours de traitement. Le premium s'activera tout seul.", 6000);
  }, { once: true });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - paiementLu > 20000) doux(); });
}
