/* Fonction Supabase « apple-revoquer » : retire l'accès « Se connecter avec Apple » quand un compte est supprimé
   (exigence de l'App Store). L'app redemande la feuille d'Apple, envoie le code obtenu ; ici on l'échange contre un
   jeton, qu'on révoque aussitôt. Rien n'est gardé. Secrets : APPLE_KEY_ID, APPLE_PRIVATE_KEY (le contenu du .p8).
   Réglage de la fonction : « Verify JWT » coupé, l'utilisateur est vérifié ci-dessous. */
const EQUIPE = "HZ272A3W63", APP = "fr.crescit.cisele";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };

const b64 = (o) => btoa(String.fromCharCode(...(o instanceof Uint8Array ? o : new TextEncoder().encode(JSON.stringify(o))))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function secretClient() {                                   // le « mot de passe » d'Apple : un jeton signé avec la clé, valable 5 minutes
  const pem = Deno.env.get("APPLE_PRIVATE_KEY").replace(/-----[A-Z ]+-----|\\n|\s/g, "");
  const cle = await crypto.subtle.importKey("pkcs8", Uint8Array.from(atob(pem), (c) => c.charCodeAt(0)), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const t = Math.floor(Date.now() / 1000);
  const texte = `${b64({ alg: "ES256", kid: Deno.env.get("APPLE_KEY_ID") })}.${b64({ iss: EQUIPE, iat: t, exp: t + 300, aud: "https://appleid.apple.com", sub: APP })}`;
  const signe = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, cle, new TextEncoder().encode(texte));
  return `${texte}.${b64(new Uint8Array(signe))}`;
}

const apple = (chemin, champs) => fetch("https://appleid.apple.com/auth/" + chemin, { method: "POST", body: new URLSearchParams(champs) });
const dit = (statut, corps) => new Response(JSON.stringify(corps), { status: statut, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (q) => {
  if (q.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const moi = await fetch(Deno.env.get("SUPABASE_URL") + "/auth/v1/user", { headers: { apikey: q.headers.get("apikey") ?? "", Authorization: q.headers.get("Authorization") ?? "" } });
  if (!moi.ok) return dit(401, { error: "connexion" });
  try {
    const { code } = await q.json();
    if (typeof code !== "string" || !code) return dit(400, { error: "code" });
    const client = { client_id: APP, client_secret: await secretClient() };
    const t = await apple("token", { ...client, code, grant_type: "authorization_code" }), jetons = await t.json();
    if (!t.ok || !jetons.refresh_token) { console.error("echange", t.status, jetons.error); return dit(502, { error: "echange" }); }
    const r = await apple("revoke", { ...client, token: jetons.refresh_token, token_type_hint: "refresh_token" });
    if (!r.ok) { console.error("revocation", r.status); return dit(502, { error: "revocation" }); }
    return dit(200, { ok: true });
  } catch (e) { console.error(e); return dit(500, { error: "serveur" }); }
});
