/* Cisele — compte facultatif : se connecter (Google, e-mail, Apple) et garder ses données en ligne, sans y penser.

   Tant que COMPTE_URL est vide, rien ne s'affiche et rien n'est envoyé. Mise en place : serveur/README.md.
   La clé « publishable » est faite pour être publique : ce sont les règles de serveur/schema.sql qui protègent les données.

   Comment ça marche : l'appareil reste la référence, l'app marche sans réseau et sans compte. À chaque passage, on compare trois
   états de chaque donnée : ici, en ligne, et la dernière fois qu'ils étaient pareils (« la base »).
     changée ici seulement      → envoyée, sauf si quelqu'un d'autre l'a changée entre-temps (le serveur refuse, on recompare) ;
     changée ailleurs seulement → reprise ici ;
     changée des deux côtés     → les listes se réunissent (séances, programmes, pesées…), le reste garde la version d'ici.
   Rien ne se remplace sous les yeux : ce qui vient d'ailleurs s'applique à l'ouverture, jamais pendant une séance ou une saisie.
   Hors du préfixe « gymcoach. », donc absents des fichiers de sauvegarde : compte.session, compte.base, compte.verif. */
const COMPTE_URL = "https://ryceufbmbitxnshjoupn.supabase.co";
const COMPTE_CLE = "sb_publishable_5CgCfQAye9emUSQJcudz2Q_IT0wrgwq";   // clé « publishable », publique
const COMPTE_GOOGLE = true, COMPTE_MAIL = true, COMPTE_APPLE = true;   // e-mail : demande un service d'envoi (serveur/README.md, étape 4)

const COMPTE_PHOTOS = "gymcoach.comptePhotos", PHOTOS_OTEES = "gymcoach.photosOtees";
const comptePret = () => /^https:\/\//.test(COMPTE_URL) && !!COMPTE_CLE;
/* Google : le site et l'app iPhone. Apple : l'app iPhone seulement (sur le site, il faudrait une clé à renouveler tous les six mois). */
const compteNatif = () => window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform() ? Capacitor.getPlatform() : "";     // js/natif.js n'est pas encore chargé au premier lancement
const compteGoogle = () => COMPTE_GOOGLE && compteNatif() !== "android";
const compteApple = () => COMPTE_APPLE && compteNatif() === "ios";
const comptePossible = () => comptePret() && (compteGoogle() || compteApple() || COMPTE_MAIL);
const COMPTE_SCHEMA = "fr.crescit.cisele";                              // adresse de retour dans l'app iPhone
const compteLire = k => { try { return JSON.parse(localStorage.getItem("compte." + k)); } catch { return null; } };
const compteEcrire = (k, v) => { try { v === null ? localStorage.removeItem("compte." + k) : localStorage.setItem("compte." + k, JSON.stringify(v)); return true; } catch { return false; } };
const compteSession = () => { const s = compteLire("session"); return comptePret() && s && s.refresh && s.id ? s : null; };
let compteEtat = compteLire("perdu") ? "perdu" : "", compteAttend = false, compteCours = null;       // "" | "reseau" | "serveur" | "place" | "perdu"

/* ---------- Le serveur ---------- */
class CompteErreur extends Error { constructor(code, statut) { super(code); this.code = code; this.statut = statut; } }
async function compteAppel(chemin, { methode = "GET", corps, jeton, entetes = {}, brut } = {}) {
  const arret = new AbortController(), minuteur = setTimeout(() => arret.abort(), brut || corps instanceof Blob ? 60000 : 20000);
  let r;
  try {
    r = await fetch(COMPTE_URL + chemin, { method: methode, signal: arret.signal, cache: "no-store",
      headers: { apikey: COMPTE_CLE, ...(jeton ? { Authorization: "Bearer " + jeton } : {}), ...(corps !== undefined && !(corps instanceof Blob) ? { "Content-Type": "application/json" } : {}), ...entetes },
      body: corps === undefined ? undefined : corps instanceof Blob ? corps : JSON.stringify(corps) });
    if (r.ok) return brut ? await r.blob() : r.status === 204 ? null : JSON.parse(await r.text() || "null");
  } catch { throw new CompteErreur("reseau", 0); } finally { clearTimeout(minuteur); }
  const e = await r.json().catch(() => ({}));
  const x = new CompteErreur(e.error_code || e.code || e.error || "refus", r.status); x.mot = e.message; throw x;
}
function compteGarde(t) {                    // réponse de connexion ou de renouvellement
  if (!t || !t.access_token || !t.refresh_token) throw new CompteErreur("refus", 0);
  const avant = compteLire("session") || {}, u = t.user || {};
  const s = { access: t.access_token, refresh: t.refresh_token, fin: Date.now() + (Number(t.expires_in) || 3600) * 1000, id: u.id || avant.id, mail: u.email || avant.mail || "", par: u.identities ? u.identities.map(i => i.provider) : avant.par || [] };
  if (!compteEcrire("session", s)) throw new CompteErreur("place", 0);
  compteEcrire("perdu", null);
  return s;
}
async function compteJeton(force) {
  const s = compteSession(); if (!s) throw new CompteErreur("perdu", 401);
  if (!force && s.fin - Date.now() > 90000) return s.access;
  try { return compteGarde(await compteAppel("/auth/v1/token?grant_type=refresh_token", { methode: "POST", corps: { refresh_token: s.refresh } })).access; }
  catch (e) {                                                         // refus net : la connexion n'est plus valable. Panne ou réseau : on réessaiera.
    if (e.statut >= 400 && e.statut < 500 && e.statut !== 429) { compteEcrire("session", null); compteEcrire("perdu", true); throw new CompteErreur("perdu", 401); }
    throw e;
  }
}
async function compteDonnees(chemin, o = {}) {
  try { return await compteAppel(chemin, { ...o, jeton: await compteJeton() }); }
  catch (e) { if (e.statut !== 401 || e.code === "perdu") throw e; return compteAppel(chemin, { ...o, jeton: await compteJeton(true) }); }
}

/* ---------- Comparer et réunir ---------- */
/* Propre à l'appareil, ou décidé ailleurs (achats) : jamais en ligne. */
const COMPTE_LOCALES = ["liveSession", "liveHeaderMin", "liveCompact", "message", "intro", "coque", "diag", "verrou", "restNotif", "apercu", "exemple", "sauvegarde", "animDouces"].map(k => "gymcoach." + k);
const compteSuivie = k => /^gymcoach\.[A-Za-z0-9]{1,40}$/.test(k) && !sauvExclue(k) && !COMPTE_LOCALES.includes(k);
/* Les listes et les carnets se réunissent ; tout le reste se prend d'un bloc, pour ne jamais fabriquer un mélange faux. */
const COMPTE_LISTES = ["history", "programs", "customExercises", "weights", "mensurations", "favorites", "photosOtees"].map(k => "gymcoach." + k);
const COMPTE_CARNETS = ["lastWeights", "maxTravail", "videoOverrides", "photosInfos", "badgesDates"].map(k => "gymcoach." + k);
function compteEmpreinte(t) {                                         // deux nombres de 53 bits environ : assez pour voir un changement
  if (t === null) return "";
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  return t.length + "." + (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
const compteId = x => x && typeof x === "object" ? x.id ?? x.date : x;
const compteJson = t => { try { return JSON.parse(t); } catch { return undefined; } };
/* Les identifiants présents la dernière fois : ce qui manque depuis a été supprimé, et ne doit pas revenir. */
function compteNoms(k, t) {
  const v = t === null ? undefined : compteJson(t);
  if (COMPTE_LISTES.includes(k) && Array.isArray(v)) return v.map(x => String(compteId(x)));
  if (COMPTE_CARNETS.includes(k) && v && typeof v === "object" && !Array.isArray(v)) return Object.keys(v);
}
/* `premier` : première rencontre entre cet appareil et le compte. Le compte existe déjà : ses réglages passent devant. */
function compteFusion(k, ici, la, noms, premier) {
  if (la === null || ici === null) return la === null ? ici : la;      // retirée d'un côté, changée de l'autre : on garde
  const bloc = premier ? la : ici, a = ici === null ? undefined : compteJson(ici), b = la === null ? undefined : compteJson(la), vus = new Set(noms || []);
  if (COMPTE_LISTES.includes(k) && Array.isArray(a) && Array.isArray(b) && [...a, ...b].every(x => compteId(x) !== undefined && compteId(x) !== null)) {
    const A = new Map(a.map(x => [String(compteId(x)), x])), B = new Map(b.map(x => [String(compteId(x)), x])), l = [];
    for (const [n, x] of A) if (B.has(n)) l.push(premier ? B.get(n) : x); else if (!vus.has(n)) l.push(x);
    for (const [n, x] of B) if (!A.has(n) && !vus.has(n)) l.push(x);
    if (l.length && l.every(x => x && Number.isFinite(x.date))) { const ordre = [...a, ...b].length > 1 && (a.length > 1 ? a : b), haut = ordre && ordre.length > 1 && ordre[0].date >= ordre.at(-1).date; l.sort((x, y) => k === "gymcoach.history" || haut ? y.date - x.date : x.date - y.date); }
    return JSON.stringify(l);
  }
  const carnet = x => x && typeof x === "object" && !Array.isArray(x);
  if (COMPTE_CARNETS.includes(k) && carnet(a) && carnet(b)) {
    const o = premier ? { ...a, ...b } : { ...b, ...a };
    for (const n in o) if (vus.has(n) && !(n in a && n in b)) delete o[n];
    return JSON.stringify(o);
  }
  return bloc;
}

/* ---------- Un passage ---------- */
/* Peut-on remplacer des données sans gêner ? Pas pendant une séance, une saisie ou une fenêtre ouverte. */
const compteCalme = () => !(typeof live !== "undefined" && live) && !document.querySelector(".sheet:not(.hidden), .modal:not(.hidden), #parcours:not(.hidden), #bas.on") && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "");
function compteSync(o = {}) {
  if (!compteSession()) return Promise.resolve(false);
  if (compteCours) return o.appliquer ? compteCours.then(() => compteSync(o)) : compteCours;
  const tour = () => compteTour(o).then(r => { compteEtat = ""; return r; }, e => { compteEtat = ["perdu", "place", "reseau"].includes(e.code) ? e.code : "serveur"; return false; });
  /* Deux onglets ouverts : un seul passage à la fois. */
  compteCours = (navigator.locks ? navigator.locks.request("carat-compte", tour) : tour()).finally(() => { compteCours = null; compteDire(); });
  compteDire(); return compteCours;
}
async function compteTour({ appliquer = false, essai = 0 } = {}) {
  const s = compteSession(); let base = compteLire("base"); if (!base || base.user !== s.id) base = { user: s.id, cles: {} };
  const enLigne = new Map((await compteDonnees("/rest/v1/donnees?select=cle,maj")).filter(x => compteSuivie(x.cle)).map(x => [x.cle, x.maj]));
  const premier = !Object.keys(base.cles).length && enLigne.size > 0;
  const cles = new Set([...enLigne.keys(), ...Object.keys(base.cles)]); for (let i = 0; i < localStorage.length; i++) if (compteSuivie(localStorage.key(i))) cles.add(localStorage.key(i));
  /* Ce qui a changé là-bas se lit d'abord, en une fois. */
  const lues = new Map(), aLire = [...cles].filter(k => enLigne.has(k) && enLigne.get(k) !== base.cles[k]?.maj);
  for (let i = 0; i < aLire.length; i += 40) for (const x of await compteDonnees("/rest/v1/donnees?select=cle,valeur,maj&cle=in." + encodeURIComponent(`(${aLire.slice(i, i + 40).map(k => `"${k}"`).join(",")})`))) lues.set(x.cle, x);
  const envois = [], poser = [];
  const note = (k, v, maj) => { base.cles[k] = { h: compteEmpreinte(v), maj, noms: compteNoms(k, v) }; };
  for (const k of cles) {
    const ici = localStorage.getItem(k), b = base.cles[k], x = lues.get(k), bouge = b ? compteEmpreinte(ici) !== b.h : ici !== null;
    if (!x) { if (enLigne.has(k) && !b) continue;                     // apparue pendant la lecture : au prochain passage
      if (bouge || b && !enLigne.has(k) && ici !== null) envois.push({ k, v: ici, maj: enLigne.has(k) ? b.maj : null }); continue; }
    if (x.valeur === ici) { note(k, ici, x.maj); continue; }
    if (!bouge) { poser.push({ k, avant: ici, v: x.valeur, maj: x.maj }); continue; }
    const v = compteFusion(k, ici, x.valeur, b?.noms, premier);
    if (v !== ici) poser.push({ k, avant: ici, v, maj: x.maj, envoi: v !== x.valeur });
    else envois.push({ k, v, maj: x.maj });
  }
  /* Ce qui doit changer ici attend un moment calme ; ce qui part d'ici n'attend pas. */
  const peut = appliquer && (appliquer === "force" || compteCalme());
  if (peut) for (const p of poser) if (p.envoi) envois.push({ k: p.k, v: p.v, maj: p.maj, pose: p });
  let rate = 0;
  const neuves = envois.filter(e => e.maj === null && e.v !== null), autres = envois.filter(e => e.maj !== null);
  for (let i = 0, lot = [], poids = 0; i <= neuves.length; i++) {     // par paquets d'environ 1 Mo
    const e = neuves[i]; if (lot.length && (!e || lot.length >= 40 || poids + e.v.length > 1e6)) {
      const faits = new Map((await compteDonnees("/rest/v1/donnees?select=cle,maj&on_conflict=user_id,cle", { methode: "POST", entetes: { Prefer: "resolution=ignore-duplicates,return=representation" }, corps: lot.map(x => ({ cle: x.k, valeur: x.v })) })).map(x => [x.cle, x.maj]));
      for (const x of lot) if (faits.has(x.k)) note(x.k, x.v, faits.get(x.k)); else rate++;
      compteEcrire("base", base); lot = []; poids = 0; }
    if (e) { lot.push(e); poids += e.v.length; }
  }
  for (const e of autres) {                                            // seulement si personne ne l'a changée depuis
    const r = await compteDonnees(`/rest/v1/donnees?select=cle,maj&cle=eq.${encodeURIComponent(e.k)}&maj=eq.${encodeURIComponent(e.maj)}`, { methode: "PATCH", entetes: { Prefer: "return=representation" }, corps: { valeur: e.v } });
    if (r.length) { if (e.pose) e.pose.maj = r[0].maj; else note(e.k, e.v, r[0].maj); } else { rate++; if (e.pose) e.pose.saute = true; }
  }
  let pose = 0;
  if (peut) for (const p of poser) {
    if (p.saute || localStorage.getItem(p.k) !== p.avant) continue;    // modifiée pendant ce passage : on recomparera
    try { p.v === null ? localStorage.removeItem(p.k) : localStorage.setItem(p.k, p.v); } catch { compteEcrire("base", base); throw new CompteErreur("place", 0); }
    note(p.k, p.v, p.maj); pose++;
  }
  compteAttend = !peut && poser.length > 0;
  base.date = Date.now(); compteEcrire("base", base);
  if (pose) return pose;                                              // l'app se recharge tout de suite : la suite au prochain passage
  if (rate && essai < 2) return compteTour({ appliquer, essai: essai + 1 });
  if (await comptePhotosTour(s) && typeof renderPhotos === "function") renderPhotos();
  return 0;
}

/* ---------- Photos de progression, si on l'a choisi ---------- */
const comptePhotosOn = () => localStorage.getItem(COMPTE_PHOTOS) === "1";
const comptePhotoNom = p => `${Math.round(p.date)}_${p.blob.size}.${(p.blob.type.split("/")[1] || "jpeg").replace("jpeg", "jpg")}`;
const comptePhotoCle = nom => nom.replace(/\.[a-z]+$/, "");
/* Une photo supprimée ici se supprime partout ; remise, elle revient. */
function comptePhotoOtee(p, otee) { if (!p || !p.blob) return; const c = comptePhotoCle(comptePhotoNom(p)), l = loadJSON(PHOTOS_OTEES, []).filter(x => x !== c); if (otee) l.push(c); saveJSON(PHOTOS_OTEES, l.slice(-500)); }
async function comptePhotosListe(id) {
  const l = []; for (let d = 0; ; d += 1000) { const r = await compteDonnees("/storage/v1/object/list/photos", { methode: "POST", corps: { prefix: id, limit: 1000, offset: d, sortBy: { column: "name", order: "asc" } } }); l.push(...r.map(x => x.name).filter(n => /^\d+_\d+\.[a-z]+$/.test(n))); if (r.length < 1000) return l; }
}
async function comptePhotosOter(id, noms) { for (let i = 0; i < noms.length; i += 500) await compteDonnees("/storage/v1/object/photos", { methode: "DELETE", corps: { prefixes: noms.slice(i, i + 500).map(n => id + "/" + n) } }); }
async function comptePhotosTour(s) {
  if (!comptePhotosOn()) return 0;
  const otees = new Set(loadJSON(PHOTOS_OTEES, [])), la = await comptePhotosListe(s.id), ici = await photosTout(); let change = 0;
  await comptePhotosOter(s.id, la.filter(n => otees.has(comptePhotoCle(n))));
  const enLigne = new Set(la.map(comptePhotoCle)), presentes = new Set();
  for (const p of ici) {
    const nom = comptePhotoNom(p), c = comptePhotoCle(nom);
    if (otees.has(c)) { if (compteCalme()) { window.Coffre?.oublierPhoto(p.id); await photosTx("readwrite", st => st.delete(p.id)); change++; } continue; }
    presentes.add(c); if (!enLigne.has(c)) await compteDonnees(`/storage/v1/object/photos/${s.id}/${nom}`, { methode: "POST", corps: p.blob, entetes: { "Content-Type": p.blob.type || "image/jpeg", "x-upsert": "true" } });
  }
  for (const nom of la) {
    const c = comptePhotoCle(nom); if (presentes.has(c) || otees.has(c)) continue;
    const blob = await compteDonnees(`/storage/v1/object/authenticated/photos/${s.id}/${nom}`, { brut: true }); if (!blob.size) continue;
    await photosTx("readwrite", st => st.add({ date: Number(nom.split("_")[0]), blob })); window.Coffre?.photos(); presentes.add(c); change++;
  }
  return change;
}

/* ---------- Se connecter ---------- */
const compteB64 = o => btoa(String.fromCharCode(...o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const compteHasard = () => compteB64(crypto.getRandomValues(new Uint8Array(48)));
const compteSha = async t => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
/* `lier` : ajouter cette façon de se connecter au compte déjà ouvert. */
async function compteAller(fournisseur, lier) {
  if (!navigator.onLine) { toast("Pas de réseau pour l'instant. Réessaie.", 3500); return; }     // sinon l'iPhone afficherait une page d'erreur, sans retour
  const natif = compteNatif() && Capacitor.Plugins.Connexion, v = compteHasard();
  try {
    if (fournisseur === "apple") {                                     // la feuille d'Apple rend un jeton signé, que le serveur vérifie
      const { jeton } = await natif.apple({ nonce: [...await compteSha(v)].map(o => o.toString(16).padStart(2, "0")).join("") });
      await compteFini(await compteAppel("/auth/v1/token?grant_type=id_token", { methode: "POST", jeton: lier ? await compteJeton() : undefined, corps: { provider: "apple", id_token: jeton, nonce: v, ...(lier ? { link_identity: true } : {}) } }));
    } else {
      if (!compteEcrire("verif", { v, t: Date.now() })) { toast("L'appareil manque de place.", 3500); return; }
      const suite = `?provider=${fournisseur}&redirect_to=${encodeURIComponent(natif ? COMPTE_SCHEMA + "://retour" : location.origin + location.pathname)}&code_challenge=${compteB64(await compteSha(v))}&code_challenge_method=s256`;
      const url = lier ? (await compteDonnees("/auth/v1/user/identities/authorize" + suite + "&skip_http_redirect=true")).url : COMPTE_URL + "/auth/v1/authorize" + suite;
      if (!natif) { location.href = url; return; }
      const q = new URL((await natif.web({ url, schema: COMPTE_SCHEMA })).url).searchParams;
      compteEcrire("verif", null);
      if (!q.get("code")) { toast(compteRefus(q.get("error_description") || q.get("error") || ""), 4500); return; }
      await compteFini(await compteAppel("/auth/v1/token?grant_type=pkce", { methode: "POST", corps: { auth_code: q.get("code"), code_verifier: v } }));
    }
  } catch (e) { if (e.code !== "annule") toast(compteMot(e), 4500); }
  finally { if (compteNatif()) window.parcoursSuite?.(); }             // dans l'app, la page ne se recharge pas : ce qui attendait la connexion reprend ici
}
const compteRefus = e => /denied|cancel/i.test(e) ? "Connexion annulée." : /already linked/i.test(e) ? "Ce compte Google sert déjà à un autre compte Cisele." : "La connexion n'a pas abouti. Réessaie.";
const compteRevient = () => comptePret() && new URLSearchParams(location.search).has("code") && !!compteLire("verif");
/* Retour de Google ou d'Apple : l'adresse porte un code, valable une fois et seulement pour cet appareil. */
async function compteRetour() {
  const q = new URLSearchParams(location.search), code = q.get("code"), erreur = q.get("error_description") || q.get("error"), verif = compteLire("verif");
  if (!comptePret() || !code && !erreur) return false;
  history.replaceState(null, "", location.pathname + (/[#&]error=/.test(location.hash) ? "" : location.hash)); compteEcrire("verif", null);
  if (!code) { toast(compteRefus(erreur), 4000); return false; }
  if (!verif || Date.now() - verif.t > 15 * 60000) { toast("Ouvre Cisele depuis ton écran d'accueil et recommence.", 6000); return false; }
  try { const t = await compteAppel("/auth/v1/token?grant_type=pkce", { methode: "POST", corps: { auth_code: code, code_verifier: verif.v } }); await compteEntre(t); return true; }
  catch (e) { toast(compteMot(e), 4500); return false; }
}
const compteMot = e => e.code === "identity_already_exists" ? "Ce compte sert déjà à un autre compte Cisele." : e.code === "reseau" ? "Pas de réseau pour l'instant. Réessaie." : e.code === "invalid_credentials" ? "E-mail ou mot de passe incorrect. Pas encore de mot de passe ? « Mot de passe oublié » t'en crée un." : e.code === "weak_password" ? "Ce mot de passe est trop faible : allonge-le." : e.code === "same_password" ? "C'est déjà ton mot de passe : choisis-en un autre." : /^(user_already_exists|email_exists)$/.test(e.code) ? "Un compte existe déjà avec cette adresse." : e.code === "place" ? "L'appareil manque de place." : /otp|token/.test(e.code) && e.statut < 429 ? "Ce code n'est pas bon, ou il a expiré." : e.statut === 429 ? "Trop d'essais. Attends une minute." : /email|validation/.test(e.code) ? "Cette adresse n'est pas acceptée." : "La connexion n'a pas abouti. Réessaie.";
/* Connecté. Si les séances d'ici appartiennent à un autre compte, on demande avant de les ajouter. */
let compteRecharge = false;
async function compteEntre(t) {
  const base = compteLire("base"), id = t.user && t.user.id;
  if (base && base.user && base.user !== id && getHistory().length && !await demande("Les séances de ce téléphone viennent d'un autre compte. Les ajouter à celui-ci ?", { oui: "Ajouter", non: "Annuler" })) {
    compteAppel("/auth/v1/logout?scope=local", { methode: "POST", jeton: t.access_token }).catch(() => {}); toast("Connexion annulée. Rien n'a changé.", 4000); return;
  }
  const s = compteGarde(t); const n = await compteSync({ appliquer: "force" });
  if (typeof achatsIci === "function" && achatsIci()) achatsLit().catch(() => {});     // ce compte a peut-être le premium offert
  if (compteEtat) { toast("Tu es connecté. La sauvegarde se fera dès que possible.", 4500); compteDire(); return; }
  sessionStorage.setItem("compte.dit", n ? "Connecté. Tes données sont là." : "Connecté. Tes séances s'enregistrent maintenant toutes seules.");
  if (n && (getHistory().length || loadJSON(STORAGE_KEYS.program, null))) localStorage.setItem(STORAGE_KEYS.onboarded, "1");     // il connaît déjà l'app : pas de présentation
  if (n) { compteRecharge = true; location.reload(); return; }
  compteBonjour(); if (document.getElementById("cp-fenetre")) closeSheet(); compteDire(); renderHome();
}
function compteBonjour() { const m = sessionStorage.getItem("compte.dit"); if (m) { sessionStorage.removeItem("compte.dit"); toast(m, 4000); } }
async function compteSortir() {
  const s = compteSession(); if (!s) return;
  await Promise.race([compteSync(), new Promise(ok => setTimeout(ok, 4000))]); const vu = !compteCours && compteEtat === "";
  if (!await demande(vu ? "Te déconnecter ? Tes séances restent sur ce téléphone, mais ne s'enregistrent plus en ligne." : "Te déconnecter ? Les derniers changements ne sont pas encore en ligne. Ils restent sur ce téléphone.", { oui: "Me déconnecter", non: "Rester" })) return;
  const j = compteSession(); compteEcrire("session", null); if (j) compteAppel("/auth/v1/logout?scope=local", { methode: "POST", jeton: j.access }).catch(() => {});
  ClubVrai.oublie(); clubChoisir(); compteDire(); toast("Tu es déconnecté.", 2500);
}
/* À la suppression du compte, l'accès « Se connecter avec Apple » est retiré aussi (exigence de l'App Store).
   Rend null si la personne ferme la feuille d'Apple (on ne supprime alors rien), false s'il reste à le retirer à la main. */
async function compteRevoquerApple(s) {
  if (!(s.par || []).includes("apple")) return true;
  if (!compteApple()) return false;                                   // hors de l'iPhone, pas de feuille d'Apple
  try {
    const { code } = await Capacitor.Plugins.Connexion.apple({});
    if (!code) return false;
    await compteDonnees("/functions/v1/apple-revoquer", { methode: "POST", corps: { code } });
    return true;
  } catch (e) {
    if (e.code === "annule") return null;
    if (e.code === "reseau") throw e;
    return false;
  }
}
async function compteSupprimer() {
  if (!await demande(`Supprimer ton compte et tout ce qu'il garde en ligne ? C'est définitif.${paiementIci() && premiumEtat()?.source === "stripe" ? " Ton abonnement s'arrête aussi, tout de suite." : ""}${compteApple() && compteSession()?.par?.includes("apple") ? " Apple te demandera de confirmer." : ""} Tes séances restent sur ce téléphone.`, { oui: "Supprimer", perte: true })) return;
  let apple;
  try { const s = compteSession(); if (compteCours) await compteCours; apple = await compteRevoquerApple(s); if (apple === null) return; if (paiementIci()) await paiementAppel("arreter"); await comptePhotosOter(s.id, await comptePhotosListe(s.id)); if (!Club.demo) await ClubVrai.photosOter(); await compteDonnees("/rest/v1/rpc/supprimer_mon_compte", { methode: "POST", corps: {} }); }
  catch (e) { toast(e.code === "reseau" ? "Pas de réseau : rien n'a été supprimé." : "La suppression n'a pas abouti. Réessaie.", 4500); return; }
  compteEcrire("session", null); compteEcrire("base", null); localStorage.removeItem(COMPTE_PHOTOS); ClubVrai.oublie(); clubChoisir(); compteDire();
  toast(apple ? "Ton compte est supprimé." : "Compte supprimé. Retire aussi Cisele dans les réglages de ton iPhone, à « Se connecter avec Apple ».", apple ? 3000 : 9000);
}

/* ---------- L'écran ---------- */
function compteQuand() {
  if (compteCours) return "Enregistrement en cours…";
  if (compteEtat === "reseau") return "Pas de réseau. Tes séances partiront dès qu'il revient.";
  if (compteEtat === "serveur") return "Le serveur ne répond pas. Nouvel essai dans une minute.";
  if (compteEtat === "place") return "L'appareil manque de place pour recevoir tes données.";
  if (compteAttend) return "Tes autres appareils ont du nouveau. Il arrive à la prochaine ouverture.";
  const d = (compteLire("base") || {}).date; if (!d) return "Première sauvegarde bientôt.";
  const m = Math.floor((Date.now() - d) / 60000); return m < 1 ? "Tout est enregistré." : `Tout est enregistré, il y a ${m < 60 ? m + " min" : m < 1440 ? Math.floor(m / 60) + " h" : Math.floor(m / 1440) + " j"}.`;
}
/* Les façons d'entrer dans ce compte : on ajoute celles qui manquent. Le mot de passe passe par un code envoyé à l'adresse du compte. */
function compteFaconsHtml(s) {
  const ligne = (id, nom, ici) => !ici ? "" : (s.par || []).includes(id) ? `<div class="set-row"><span class="set-lab">${nom}<span class="set-sub">Relié à ce compte</span></span></div>`
    : `<div class="set-row"><span class="set-lab">${nom}</span><button type="button" class="btn btn-ghost btn-sm" data-compte="lier-${id}">Relier</button></div>`;
  return ligne("google", "Google", compteGoogle()) + ligne("apple", "Apple", compteApple()) + (COMPTE_MAIL && s.mail ? `<div class="set-row"><span class="set-lab">E-mail et mot de passe</span><button type="button" class="btn btn-ghost btn-sm" data-compte="mdp">Choisir un mot de passe</button></div>` : "");
}
function compteReglagesHtml() {
  const s = compteSession(); if (!s && !comptePossible()) return "";
  return `<div class="card set-card" id="set-compte"><h3 class="set-h">Compte</h3>${s ? `
      <div class="set-row"><span class="set-lab">${esc(s.mail || "Connecté")}<span class="set-sub" id="cp-quand" role="status">${compteQuand()}</span></span>
        <button type="button" class="btn-ic" data-compte="sync" aria-label="Enregistrer maintenant">${icon("refresh")}</button></div>
      ${compteFaconsHtml(s)}
      <label class="set-row set-check"><span class="set-lab">Photos de progression<span class="set-sub">Les garder aussi en ligne, visibles par toi seul</span></span><input type="checkbox" id="cp-photos"${comptePhotosOn() ? " checked" : ""}></label>
      <div class="program-actions"><button type="button" class="btn btn-ghost btn-sm" data-compte="sortir">Me déconnecter</button><button type="button" class="btn btn-danger-ghost btn-sm" data-compte="supprimer">Supprimer mon compte</button></div>`
    : `<p class="set-sub">${compteEtat === "perdu" ? "Ta connexion a expiré. Tes séances sont toujours là." : "Tes séances s'enregistrent toutes seules, et te suivent si tu changes de téléphone."}</p>
      <button type="button" class="btn btn-primary" data-compte="ouvrir">${compteEtat === "perdu" ? "Me reconnecter" : "Me connecter"}</button>`}</div>`;
}
function compteDire() {
  const z = document.getElementById("set-compte"); if (!z) return;
  const q = document.getElementById("cp-quand"); if (q && compteSession()) { q.textContent = compteQuand(); return; }
  z.outerHTML = compteReglagesHtml();
}
let compteAdresse = "", compteEnvoi = null;                            // le dernier code parti : { a: quoi + adresse, t: quand }
let compteQuoi = "code", compteRecup = null;                           // ce que le code confirme : "code" (connexion), "signup", "oubli" ; session d'un mot de passe à refaire
const COMPTE_ATTENTE = 60, COMPTE_MDP_MIN = 8;                         // Supabase refuse deux codes à moins d'une minute
const compteCle = () => compteQuoi + " " + compteAdresse.toLowerCase();
const compteReste = () => compteEnvoi && compteEnvoi.a === compteCle() ? Math.max(0, Math.ceil(COMPTE_ATTENTE - (Date.now() - compteEnvoi.t) / 1000)) : 0;
async function compteEnvoyer() {
  const [chemin, corps] = compteQuoi === "oubli" ? ["/auth/v1/recover", { email: compteAdresse }]
    : compteQuoi === "signup" ? ["/auth/v1/resend", { type: "signup", email: compteAdresse }]
    : ["/auth/v1/otp", { email: compteAdresse, create_user: true }];
  await compteAppel(chemin, { methode: "POST", corps }); compteEnvoi = { a: compteCle(), t: Date.now() };
}
/* Envoie le code (sauf s'il vient de partir) et ouvre l'écran pour le taper. */
async function compteCodeVers() {
  if (!compteReste()) await compteEnvoyer();
  compteOuvrir(compteQuoi === "oubli" ? "nouveau" : "code"); document.querySelector("#cp-code input").focus();
}
const compteMotEnvoi = x => x.statut >= 500 ? "Le mail n'a pas pu partir. Réessaie dans un moment." : compteMot(x);
/* Le bouton « Renvoyer le code » compte les secondes, puis s'ouvre. */
function compteCompte() {
  const b = document.getElementById("cp-renvoi"); if (!b) return; const r = compteReste();
  b.disabled = r > 0; b.textContent = r ? `Renvoyer le code dans ${r} s` : "Renvoyer le code"; if (r) setTimeout(() => { if (b.isConnected) compteCompte(); }, 1000);
}
async function compteRenvoyer(b) {
  const dit = t => { const z = document.getElementById("cp-etat"); if (z) z.textContent = t; }; b.disabled = true; dit("Un instant…");
  try { await compteEnvoyer(); if (!b.isConnected) return; const c = document.querySelector("#cp-code input"); c.value = ""; c.focus(); dit("Un nouveau code est parti. Seul le dernier reçu marche."); compteCompte(); }
  catch (x) { dit(compteMotEnvoi(x)); if (x.statut === 429) { compteEnvoi = { a: compteCle(), t: Date.now() }; compteCompte(); } else b.disabled = false; }
}
const COMPTE_A = `<span class="cp-a" aria-hidden="true">\uF8FF</span>`;   // le logo d'Apple, présent dans les polices de l'iPhone
const COMPTE_G = `<svg viewBox="0 0 24 24" class="icon cp-g" aria-hidden="true"><path fill="#4285F4" d="M23 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.5z"/><path fill="#34A853" d="M12 23.5c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.3 1.1-3.9 1.1-3 0-5.5-2-6.4-4.7H1.8v3A11.5 11.5 0 0 0 12 23.5z"/><path fill="#FBBC05" d="M5.600 14.200a6.900 6.900 0 0 1 0-4.400v-3H1.800a11.500 11.500 0 0 0 0 10.400z"/><path fill="#EA4335" d="M12 5.100c1.700 0 3.200.6 4.400 1.700l3.300-3.300A11.500 11.500 0 0 0 1.800 6.800l3.800 3C6.500 7.100 9 5.100 12 5.100z"/></svg>`;
function compteOuvrir(etape) {
  if (etape !== "nouveau") compteRecup = null;
  const code = etape === "code" || etape === "nouveau", vers = esc(compteAdresse);
  const titre = code ? "Regarde tes e-mails" : etape === "creer" ? "Créer un compte" : etape === "oubli" ? "Mot de passe oublié" : "Me connecter";
  const phrase = etape === "code" ? `Un code est parti vers ${vers}. Rien reçu ? Regarde aussi dans les indésirables.`
    : etape === "nouveau" ? `Si un compte existe pour ${vers}, un code vient de partir. Tape-le et choisis ton nouveau mot de passe.`
    : etape === "oubli" ? "Un code par e-mail, et tu choisis un nouveau mot de passe." : "Facultatif. L'app marche aussi sans compte et sans réseau.";
  const champMdp = (nom, auto) => `<label class="sg-champ">${nom}<input type="password" name="mdp" autocomplete="${auto}" maxlength="72"></label>`;
  const champMail = `<label class="sg-champ">Ton e-mail<input type="email" name="mail" autocomplete="email" autocapitalize="off" spellcheck="false" maxlength="200" value="${vers}"></label>`;
  const etat = '<p class="part-etat" id="cp-etat" role="status"></p>';
  const bouton = (quoi, mot) => `<button type="button" class="btn btn-ghost cl-large" data-compte="${quoi}">${mot}</button>`;
  const envoi = mot => `<button type="submit" class="btn btn-primary cl-large">${mot}</button>`;
  const google = `${compteGoogle() ? `<button type="button" class="btn btn-ghost cl-large" data-compte="google">${COMPTE_G} Continuer avec Google</button>` : ""}
    ${compteApple() ? bouton("apple", COMPTE_A + " Continuer avec Apple") : ""}`;
  const form = code ? `<form id="cp-code" data-mode="${etape}"><label class="sg-champ">Ton code<input type="text" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="Les chiffres reçus"></label>
      ${etape === "nouveau" ? champMdp("Ton nouveau mot de passe", "new-password") : ""}${etat}${envoi(etape === "nouveau" ? "Changer mon mot de passe" : "Valider")}<button type="button" class="btn btn-ghost cl-large" id="cp-renvoi" data-compte="renvoyer">Renvoyer le code</button>${bouton("ouvrir", "Changer d'adresse")}</form>`
    : etape === "creer" ? `${google}<form id="cp-mail" data-mode="creer">${champMail}${champMdp(`Choisis un mot de passe (${COMPTE_MDP_MIN} caractères au moins)`, "new-password")}${etat}${envoi("Créer mon compte")}${bouton("ouvrir", "J'ai déjà un compte")}</form>`
    : etape === "oubli" ? `<form id="cp-mail" data-mode="oubli">${champMail}${etat}${envoi("Recevoir un code")}${bouton("ouvrir", "Retour")}</form>`
    : `${google}${COMPTE_MAIL ? `<form id="cp-mail" data-mode="entrer">${champMail}${champMdp("Ton mot de passe", "current-password")}${etat}${envoi("Se connecter")}
      <div class="program-actions"><button type="button" class="btn btn-ghost btn-sm" data-compte="creer">Créer un compte</button><button type="button" class="btn btn-ghost btn-sm" data-compte="oubli">Mot de passe oublié</button></div>
      ${bouton("parcode", "Recevoir un code à la place")}</form>` : ""}`;
  document.getElementById("modal-content").innerHTML = `<div class="modal-header"><div><h2>${titre}</h2><p class="day-focus">${phrase}</p></div></div>
    <div id="cp-fenetre">${form}${code ? "" : `<p class="set-sub cp-note">Tes séances, programmes, mesures et réglages sont gardés en ligne, visibles par toi seul. Les photos restent sur ce téléphone, sauf si tu l'actives. Dès 15 ans. <a href="confidentialite.html" target="_blank" rel="noopener">Confidentialité</a></p>`}</div>`;
  compteCompte();
  document.getElementById("modal").inert = false;                     // ouverte par-dessus le parcours de bienvenue
  openSheet();
}
document.addEventListener("click", async e => {
  const b = e.target.closest && e.target.closest("[data-compte]"); if (!b) return; const a = b.dataset.compte;
  if (a === "ouvrir") { if (document.getElementById("panel-host")?.contains(b)) closeViewPanel(); compteOuvrir(); }
  else if (a === "google" || a === "apple") { b.disabled = true; await compteAller(a); b.disabled = false; }
  else if (a === "lier-google" || a === "lier-apple") { b.disabled = true; await compteAller(a.slice(5), true); b.disabled = false; compteDire(); }
  else if (a === "mdp") { b.disabled = true; compteAdresse = compteSession().mail; compteQuoi = "oubli"; if (document.getElementById("panel-host")?.contains(b)) closeViewPanel(); try { await compteCodeVers(); } catch (x) { toast(compteMotEnvoi(x), 4500); } b.disabled = false; }
  else if (a === "sync") { if (await compteSync() !== false && !compteEtat) haptique("succes"); }
  else if (a === "renvoyer") compteRenvoyer(b);
  else if (a === "creer" || a === "oubli") { compteAdresse = document.querySelector("#cp-mail [name=mail]")?.value.trim() ?? compteAdresse; compteOuvrir(a); }
  else if (a === "parcode") {
    const f = b.closest("form"), dit = t => { const z = document.getElementById("cp-etat"); if (z) z.textContent = t; }; if (!compteLitAdresse(f, b, dit)) return;
    b.disabled = true; dit("Un instant…"); compteQuoi = "code";
    try { await compteCodeVers(); } catch (x) { dit(compteMotEnvoi(x)); refuse(b); } finally { if (b.isConnected) b.disabled = false; }
  }
  else if (a === "sortir") compteSortir();
  else if (a === "supprimer") compteSupprimer();
});
document.addEventListener("change", async e => {
  if (e.target.id !== "cp-photos") return; const c = e.target;
  if (c.checked) { localStorage.setItem(COMPTE_PHOTOS, "1"); compteSync(); return; }
  if (!await demande("Retirer tes photos du serveur ? Elles restent sur ce téléphone.", { oui: "Retirer", non: "Laisser" })) { c.checked = true; return; }
  try { localStorage.setItem(COMPTE_PHOTOS, "0"); if (compteCours) await compteCours; const s = compteSession(); await comptePhotosOter(s.id, await comptePhotosListe(s.id)); compteSync(); }
  catch { localStorage.setItem(COMPTE_PHOTOS, "1"); c.checked = true; toast("Les photos n'ont pas pu être retirées. Réessaie.", 4000); }
});
function compteLitAdresse(f, b, dit) {
  compteAdresse = f.mail.value.trim(); if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(compteAdresse)) return true;
  dit("Vérifie ton adresse."); refuse(b); f.mail.focus(); return false;
}
async function compteFini(t) { await compteEntre(t); if (!compteRecharge) window.parcoursPorte?.(!!compteSession()); }
const comptePost = (chemin, corps) => compteAppel(chemin, { methode: "POST", corps });
document.getElementById("modal-content").addEventListener("submit", async e => {
  const f = e.target; if (f.id !== "cp-mail" && f.id !== "cp-code") return; e.preventDefault();
  const b = f.querySelector('[type="submit"]'), mode = f.dataset.mode, dit = t => { const z = document.getElementById("cp-etat"); if (z) z.textContent = t; }; if (b.disabled) return;
  const refuser = (mot, champ) => { dit(mot); refuse(b); champ?.focus(); };
  if (f.id === "cp-mail" && !compteLitAdresse(f, b, dit)) return;
  const code = f.code ? f.code.value.replace(/\D/g, "") : ""; if (f.id === "cp-code" && code.length < 6 && !compteRecup) return refuser("Le code a au moins 6 chiffres.", f.code);
  const mdp = f.mdp ? f.mdp.value : "";                                 // jamais rogné ni gardé
  if (mode === "entrer" && !mdp) return refuser("Écris ton mot de passe, ou reçois un code.", f.mdp);
  if ((mode === "creer" || mode === "nouveau") && mdp.length < COMPTE_MDP_MIN) return refuser(`Le mot de passe doit faire au moins ${COMPTE_MDP_MIN} caractères.`, f.mdp);
  b.disabled = true; dit("Un instant…");
  try {
    if (mode === "entrer") {
      try { await compteFini(await comptePost("/auth/v1/token?grant_type=password", { email: compteAdresse, password: mdp })); }
      catch (x) { if (x.code !== "email_not_confirmed") throw x; compteQuoi = "signup"; await compteCodeVers(); }
    } else if (mode === "creer") {
      const t = await comptePost("/auth/v1/signup", { email: compteAdresse, password: mdp });
      if (t.access_token) await compteFini(t);                          // confirmation d'adresse désactivée côté serveur
      else if (t.identities && !t.identities.length) refuser("Un compte existe déjà avec cette adresse : connecte-toi, ou passe par « Mot de passe oublié ».");   // Supabase n'envoie alors rien
      else { compteQuoi = "signup"; compteEnvoi = { a: compteCle(), t: Date.now() }; await compteCodeVers(); }
    } else if (mode === "oubli") { compteQuoi = "oubli"; await compteCodeVers(); }
    else if (mode === "nouveau") {                                      // le code ne sert qu'une fois : la session est gardée si le mot de passe est refusé
      compteRecup = compteRecup || await comptePost("/auth/v1/verify", { type: "recovery", email: compteAdresse, token: code });
      await compteAppel("/auth/v1/user", { methode: "PUT", jeton: compteRecup.access_token, corps: { password: mdp } });
      const t = compteRecup; compteRecup = null; await compteFini(t);
    } else await compteFini(await comptePost("/auth/v1/verify", { type: "email", email: compteAdresse, token: code }));
  } catch (x) { dit(mode === "oubli" ? compteMotEnvoi(x) : compteMot(x)); refuse(b); } finally { if (b.isConnected) b.disabled = false; }
});

/* ---------- Quand ---------- */
if (comptePret()) {
  const vers = o => compteSync(o).then(n => { if (n && o.appliquer) { sessionStorage.setItem("compte.dit", "Tes données sont à jour."); location.reload(); } });
  addEventListener("load", async () => { compteBonjour(); if (!await compteRetour()) setTimeout(() => vers({ appliquer: true }), 600); if (compteRecharge) return; window.parcoursPorte?.(!!compteSession()); window.parcoursSuite?.(); }, { once: true });
  let dernier = Date.now();
  document.addEventListener("visibilitychange", () => { if (document.hidden) { compteSync(); dernier = Date.now(); } else if (Date.now() - dernier > 60000) vers({ appliquer: true }); });
  addEventListener("online", () => compteSync());
  setInterval(() => { if (!document.hidden) compteSync(); }, 60000);
}
