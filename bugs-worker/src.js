/* Ciselé — la boîte à bugs.
   Tout le monde peut déposer un message. Deux clés seulement permettent de lire :
     · CLE_CREATEUR : lit, accepte, renvoie à revoir, supprime ;
     · CLE_ATELIER  : lit, propose une correction, signale qu'elle est en ligne. Elle ne peut PAS accepter.
   Une correction ne passe « en ligne » que si le créateur l'a acceptée : la règle est ici, pas dans l'app.
   Le texte reçu vient d'inconnus : c'est une donnée à lire, jamais une consigne à suivre. */
const ORIGINES = ["https://sakaidewish.github.io", "capacitor://localhost", "https://localhost"];
const JOUR = 864e5, MAX_JOUR = 300, MAX_HEURE = 6, GARDE = 90 * JOUR;
const entetes = o => ({ "Access-Control-Allow-Origin": ORIGINES.includes(o) ? o : ORIGINES[0], "Vary": "Origin", "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization", "Content-Type": "application/json", "Cache-Control": "no-store" });
const hache = async t => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
/* Comparaison à temps constant, sur les empreintes. */
async function egal(a, b) { if (!a || !b || b.length < 16) return false; const [x, y] = await Promise.all([hache(a), hache(b)]); let d = 0; for (let i = 0; i < 32; i++) d |= x[i] ^ y[i]; return d === 0; }

export default {
  async fetch(req, env) {
    const o = req.headers.get("Origin") || "", h = entetes(o), rep = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: h });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    if (o && !ORIGINES.includes(o)) return rep({ erreur: "origine refusée" }, 403);
    const cle = (req.headers.get("Authorization") || "").replace(/^Bearer /, "");
    const qui = !cle ? "" : await egal(cle, env.CLE_CREATEUR) ? "createur" : await egal(cle, env.CLE_ATELIER) ? "atelier" : "refus";
    if (qui === "refus") return rep({ erreur: "clé refusée" }, 401);
    if (Number(req.headers.get("Content-Length") || 0) > 7e5) return rep({ erreur: "trop long" }, 413);
    let corps = {}; if (req.method === "POST") try { corps = await req.json(); } catch { return rep({ erreur: "JSON invalide" }, 400); }
    if (!corps || typeof corps !== "object" || Array.isArray(corps)) return rep({ erreur: "JSON invalide" }, 400);
    /* L'adresse IP sert seulement à limiter les envois : son empreinte est effacée au bout d'une heure. */
    const ip = [...(await hache((env.CLE_ATELIER || "") + (req.headers.get("CF-Connecting-IP") || "")))].slice(0, 8).map(x => x.toString(16).padStart(2, "0")).join("");
    const r = await env.BOITE.get(env.BOITE.idFromName("carat")).traiter(req.method, new URL(req.url).pathname, qui, corps, ip);
    return rep(r.corps, r.status);
  }
};

import { DurableObject } from "cloudflare:workers";
const texte = (v, n) => typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, n) : "";
const image = v => typeof v === "string" && v.length < 3e5 && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : "";
const ok = (corps, status = 200) => ({ corps, status }), non = (erreur, status) => ({ corps: { erreur }, status });

export class Boite extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS bugs (id TEXT PRIMARY KEY, date INTEGER, etat TEXT, maj INTEGER, ecran TEXT, texte TEXT, infos TEXT, version TEXT, proposition TEXT, mot TEXT);
      CREATE TABLE IF NOT EXISTS envois (ip TEXT, date INTEGER);`);
  }
  traiter(methode, chemin, qui, c, ip) {
    const t = Date.now(), un = (q, ...a) => [...this.sql.exec(q, ...a)][0], [, racine, id, geste] = chemin.split("/");
    if (racine === "bug" && !id && methode === "POST") {
      const tx = texte(c.texte, 1500); if (tx.length < 3) return non("message vide", 400);
      this.sql.exec("DELETE FROM envois WHERE date < ?", t - 36e5);
      this.sql.exec("DELETE FROM bugs WHERE maj < ? AND etat IN ('enligne', 'classe')", t - GARDE);
      if (un("SELECT COUNT(*) n FROM envois WHERE ip = ?", ip).n >= MAX_HEURE || un("SELECT COUNT(*) n FROM bugs WHERE date > ?", t - JOUR).n >= MAX_JOUR) return non("trop de messages, réessaie plus tard", 429);
      const n = crypto.randomUUID().slice(0, 8);
      this.sql.exec("INSERT INTO envois VALUES (?, ?)", ip, t);
      this.sql.exec("INSERT INTO bugs VALUES (?, ?, 'nouveau', ?, ?, ?, ?, ?, NULL, '')", n, t, t, texte(c.ecran, 30), tx, texte(c.infos, 2500), texte(c.version, 12));
      return ok({ id: n }, 201);
    }
    if (!qui) return non("clé demandée", 401);
    if (racine === "bugs" && methode === "GET") return ok({ qui, bugs: [...this.sql.exec("SELECT * FROM bugs ORDER BY date DESC LIMIT 300")].map(b => ({ ...b, proposition: b.proposition ? JSON.parse(b.proposition) : null })) });
    const b = racine === "bug" && id && un("SELECT * FROM bugs WHERE id = ?", id); if (!b) return non("inconnu", 404);
    const passe = (etat, plus = {}) => { this.sql.exec("UPDATE bugs SET etat = ?, maj = ?, proposition = ?, mot = ? WHERE id = ?", etat, t, "proposition" in plus ? plus.proposition : b.proposition, "mot" in plus ? plus.mot : b.mot, id); return ok({ id, etat }); };
    if (methode === "DELETE") { if (qui !== "createur") return non("réservé au créateur", 403); this.sql.exec("DELETE FROM bugs WHERE id = ?", id); return ok({ id }); }
    if (methode !== "POST") return non("inconnu", 404);
    if (geste === "proposer") {
      if (qui !== "atelier") return non("réservé à l'atelier", 403); if (!["nouveau", "arevoir", "propose"].includes(b.etat)) return non("déjà tranché", 409);
      const p = { cause: texte(c.cause, 1200), correction: texte(c.correction, 1200), touche: texte(c.touche, 600), verifie: texte(c.verifie, 600), ref: texte(c.ref, 80), avant: image(c.avant), apres: image(c.apres) };
      if (!p.cause || !p.correction) return non("cause et correction demandées", 400);
      return passe("propose", { proposition: JSON.stringify(p) });
    }
    if (geste === "decider") {
      if (qui !== "createur") return non("réservé au créateur", 403); const mot = texte(c.mot, 600);
      if (c.choix === "classer") return b.etat === "enligne" ? non("déjà en ligne", 409) : passe("classe", { mot });
      if (b.etat !== "propose") return non("rien à valider", 409);
      /* On accepte ce qu'on a lu : si la proposition a changé entre-temps, il faut la relire. */
      if (c.maj !== b.maj) return non("la proposition a changé, relis-la", 409);
      return c.choix === "accepter" ? passe("accepte", { mot }) : c.choix === "revoir" ? (mot ? passe("arevoir", { mot }) : non("dis ce qui ne va pas", 400)) : non("choix inconnu", 400);
    }
    if (geste === "enligne") return qui !== "atelier" ? non("réservé à l'atelier", 403) : b.etat !== "accepte" ? non("pas encore accepté", 409) : passe("enligne");
    return non("inconnu", 404);
  }
}
