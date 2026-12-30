/* Cisele : paiement de l'abonnement sur le site (Apple Pay, Google Pay ou carte, page sécurisée de Stripe).
   À coller dans Supabase > Edge Functions, sous le nom « paiement », vérification du JWT désactivée : Stripe n'a pas de compte Cisele.
   Chaque demande est vérifiée ici : la personne par son jeton de connexion, Stripe par sa signature.
   Réglages secrets (Edge Functions > Secrets) : STRIPE_CLE, STRIPE_SIGNATURE, PRIX_ANNUEL, PRIX_MENSUEL, REMISE_BIENVENUE, ADRESSE_APP.
   Aucun numéro de carte ne passe par ici : Stripe les garde. */
const env = (n) => Deno.env.get(n) || "";
const BASE = env("SUPABASE_URL"), CLE = env("SUPABASE_SERVICE_ROLE_KEY"), APP = env("ADRESSE_APP");
const PRIX = { annuel: env("PRIX_ANNUEL"), mensuel: env("PRIX_MENSUEL") };
const ESSAI_JOURS = 7, EN_COURS = ["trialing", "active", "past_due"];

class Refus extends Error { constructor(code, statut = 400) { super(code); this.statut = statut; } }
const entetes = { "Access-Control-Allow-Origin": APP ? new URL(APP).origin : "null", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST", "Content-Type": "application/json" };
const dit = (o, statut = 200) => new Response(JSON.stringify(o), { status: statut, headers: entetes });

async function stripe(methode, chemin, champs = {}, unique = "") {
  const corps = new URLSearchParams(champs).toString(), lire = methode === "GET";
  const r = await fetch(`https://api.stripe.com/v1/${chemin}${lire && corps ? "?" + corps : ""}`, { method: methode, body: lire || !corps ? undefined : corps,
    headers: { Authorization: "Bearer " + env("STRIPE_CLE"), ...(lire ? {} : { "Content-Type": "application/x-www-form-urlencoded" }), ...(unique ? { "Idempotency-Key": unique } : {}) } });
  const o = await r.json().catch(() => ({}));
  if (!r.ok) { console.error("stripe", chemin, r.status, o.error?.code || o.error?.type); throw new Refus("stripe", 502); }
  return o;
}
async function base(methode, chemin, corps, prefere = "return=representation") {
  const r = await fetch(`${BASE}/rest/v1/${chemin}`, { method: methode, headers: { apikey: CLE, Authorization: "Bearer " + CLE, "Content-Type": "application/json", Prefer: prefere }, body: corps && JSON.stringify(corps) });
  if (!r.ok) { console.error("base", methode, r.status); throw new Refus("base", 500); }
  return JSON.parse(await r.text() || "[]");
}
async function personne(q) {
  const jeton = q.headers.get("authorization") || "";
  const r = await fetch(BASE + "/auth/v1/user", { headers: { apikey: CLE, Authorization: jeton } });
  const u = r.ok ? await r.json() : null;
  if (!u?.id) throw new Refus("connexion", 401);
  return u;
}
const ligneDe = async (id) => (await base("GET", `abonnements?user_id=eq.${encodeURIComponent(id)}&select=*`))[0];
const abonnementsDe = async (client) => (await stripe("GET", "subscriptions", { customer: client, status: "all", limit: "100" })).data;

/* L'état vient toujours de Stripe, jamais du contenu d'un message : deux messages dans le désordre ne se contredisent pas. */
async function range(client) {
  const l = (await abonnementsDe(client)).filter((a) => a.status !== "incomplete" && a.status !== "incomplete_expired");
  const a = l.find((x) => EN_COURS.includes(x.status)) || l.sort((x, y) => y.created - x.created)[0]; if (!a) return;
  const ligne = a.items.data[0], fin = a.current_period_end ?? ligne.current_period_end;
  await base("PATCH", `abonnements?client=eq.${encodeURIComponent(client)}`, { abonnement: a.id, statut: a.status, plan: ligne.price.id === PRIX.annuel ? "annuel" : ligne.price.id === PRIX.mensuel ? "mensuel" : null,
    fin: fin ? new Date(fin * 1000).toISOString() : null, arrete: !!(a.cancel_at_period_end || a.cancel_at), maj: new Date().toISOString() });
}
/* Une page de paiement restée ouverte dans un autre onglet ne doit pas créer un second abonnement. */
async function fermePages(client) {
  for (const s of (await stripe("GET", "checkout/sessions", { customer: client, status: "open", limit: "20" })).data) await stripe("POST", `checkout/sessions/${s.id}/expire`).catch(() => {});
}

async function acheter(u, { plan, essai, bienvenue }) {
  if (!PRIX[plan]) throw new Refus("plan");
  let client = (await ligneDe(u.id))?.client;
  if (!client) {
    client = (await stripe("POST", "customers", { ...(u.email ? { email: u.email } : {}), "metadata[user_id]": u.id }, "client-" + u.id)).id;
    await base("POST", "abonnements?on_conflict=user_id", { user_id: u.id, client }, "resolution=merge-duplicates,return=representation");
  }
  const avant = (await abonnementsDe(client)).filter((a) => a.status !== "incomplete" && a.status !== "incomplete_expired"), neuf = !avant.length;
  if (avant.some((a) => EN_COURS.includes(a.status))) { await range(client); throw new Refus("deja", 409); }
  if (!!bienvenue !== neuf || essai && !neuf) { await range(client); throw new Refus("offre", 409); }       // jamais un autre prix que celui affiché dans l'app
  if (neuf && !env("REMISE_BIENVENUE")) throw new Refus("reglage", 500);
  await fermePages(client);
  const s = await stripe("POST", "checkout/sessions", {
    mode: "subscription", customer: client, client_reference_id: u.id, locale: "fr", "line_items[0][price]": PRIX[plan], "line_items[0][quantity]": "1",
    success_url: APP + "?paiement=ok", cancel_url: APP + "?paiement=non", "subscription_data[metadata][user_id]": u.id,
    ...(essai ? { "subscription_data[trial_period_days]": String(ESSAI_JOURS) } : {}), ...(neuf ? { "discounts[0][coupon]": env("REMISE_BIENVENUE") } : {})
  });
  return { url: s.url };
}
async function gerer(u) {
  const l = await ligneDe(u.id); if (!l?.client) throw new Refus("aucun", 404);
  return { url: (await stripe("POST", "billing_portal/sessions", { customer: l.client, return_url: APP, locale: "fr" })).url };
}
/* Avant de supprimer un compte : plus aucun prélèvement possible. */
async function arreter(u) {
  const l = await ligneDe(u.id); if (!l?.client) return { ok: true };
  await fermePages(l.client);
  for (const a of await abonnementsDe(l.client)) if (!["canceled", "incomplete_expired"].includes(a.status)) await stripe("DELETE", "subscriptions/" + a.id);
  await range(l.client);
  return { ok: true };
}

async function signe(texte, entete) {
  const cle = env("STRIPE_SIGNATURE"), p = entete.split(",").map((x) => x.split("=")), t = p.find((x) => x[0] === "t")?.[1];
  if (!cle || !t || !(Math.abs(Date.now() / 1000 - Number(t)) <= 300)) return false;
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(cle), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  for (const [n, v] of p) if (n === "v1" && /^[0-9a-f]{64}$/.test(v || "") && await crypto.subtle.verify("HMAC", k, Uint8Array.from(v.match(/../g), (h) => parseInt(h, 16)), new TextEncoder().encode(`${t}.${texte}`))) return true;
  return false;
}

Deno.serve(async (q) => {
  if (q.method === "OPTIONS") return new Response(null, { status: 204, headers: entetes });
  try {
    if (q.method !== "POST") throw new Refus("methode", 405);
    const texte = await q.text(), signature = q.headers.get("stripe-signature");
    if (signature) {
      if (!await signe(texte, signature)) throw new Refus("signature", 400);
      const e = JSON.parse(texte), o = e.data?.object;
      if (/^(checkout\.session\.completed|customer\.subscription\.)/.test(e.type) && typeof o?.customer === "string") await range(o.customer);
      return dit({ ok: true });
    }
    const u = await personne(q); let d; try { d = JSON.parse(texte); } catch { throw new Refus("corps"); }
    const f = new Map([["acheter", acheter], ["gerer", gerer], ["arreter", arreter]]).get(d?.action); if (!f) throw new Refus("action");
    return dit(await f(u, d));
  } catch (e) {
    if (!(e instanceof Refus)) console.error(e);
    return dit({ code: e instanceof Refus ? e.message : "panne" }, e instanceof Refus ? e.statut : 500);
  }
});
