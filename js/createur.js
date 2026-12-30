/* =========================================================
   Ciselé — l'espace du créateur : les bugs reçus, la correction proposée, et sa décision.
   Rien ne passe en ligne sans « Accepter » : le serveur (bugs-worker) le refuse, cet écran ne fait que le montrer.
   S'ouvre par l'adresse #createur, ou en touchant 5 fois le titre « Signaler un bug ». Il faut la clé du créateur.
   Tant que BUGS_URL est vide, l'écran montre des exemples et le dit.
   `gymcoach.createur` : la clé, sur cet appareil seulement (exclue des sauvegardes).
   ========================================================= */
const CREATEUR_CLE = "gymcoach.createur", CR_ETATS = { propose: "À valider", nouveau: "Nouveaux", arevoir: "À revoir par Claude", accepte: "Acceptés, bientôt en ligne", enligne: "En ligne", classe: "Classés" };
const crCle = () => { try { return localStorage.getItem(CREATEUR_CLE) || ""; } catch { return ""; } };
let crDonnees = null, crOuvert = null;

/* Exemples de l'aperçu : en mémoire, rien n'est envoyé ni gardé. */
const crExemples = () => { const h = 36e5, t = Date.now(), v = "Version : v198 (écran d'accueil)\nAppareil : iPhone iOS 19.1, écran 390 × 844\nThème : Labradorite", b = (id, etat, il, ecran, texte, proposition = null, mot = "") => ({ id, etat, date: t - il * h, maj: t - il * h, ecran, texte, infos: v, version: "v198", proposition, mot }); return [
  b("ex1", "propose", 5, "Séance", "Quand je valide ma troisième série, le chrono de repos ne démarre pas.", { cause: "Le temps de repos de l'exercice était vide. L'app attendait un nombre et s'arrêtait là.", correction: "Sans temps choisi, l'app prend 90 secondes.", touche: "Le chrono de repos, dans la séance et en plein écran.", verifie: "Repos vide, repos choisi, superset : les trois démarrent. Toute la vérification de l'app est passée." }),
  b("ex2", "nouveau", 2, "Suivi", "Le poids du 12 s'affiche en double sur la courbe."),
  b("ex3", "enligne", 70, "Programme", "Impossible de renommer une séance avec un accent.", { cause: "Les accents étaient refusés à l'enregistrement.", correction: "Tous les caractères sont acceptés.", touche: "Le nom des séances.", verifie: "" })]; };

async function crAppel(methode, chemin, corps) {
  if (!BUGS_URL) {                                                         // aperçu : même règles, en mémoire
    crDonnees ??= crExemples(); const b = crDonnees.find(x => chemin.startsWith("/bug/" + x.id));
    if (methode === "GET") return { bugs: crDonnees };
    if (methode === "DELETE") crDonnees = crDonnees.filter(x => x !== b); else { b.etat = { accepter: "accepte", revoir: "arevoir", classer: "classe" }[corps.choix]; b.mot = corps.mot || ""; b.maj = Date.now(); }
    return {};
  }
  let r; try { r = await fetch(BUGS_URL + chemin, { method: methode, headers: { Authorization: "Bearer " + crCle(), ...(corps ? { "Content-Type": "application/json" } : {}) }, body: corps ? JSON.stringify(corps) : undefined, cache: "no-store" }); } catch { throw new Error("Pas de connexion."); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) { try { localStorage.removeItem(CREATEUR_CLE); } catch { /* rien */ } throw Object.assign(new Error("Clé refusée."), { cle: true }); }
  if (!r.ok) throw new Error(j.erreur || "Le serveur n'a pas répondu."); return j;
}
const crFeuille = html => { document.getElementById("modal-content").innerHTML = html; openSheet(); applySheetSnap("full"); };
const crDate = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 60 ? `il y a ${Math.max(1, m)} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : `il y a ${Math.round(m / 1440)} j`; };

async function ouvrirCreateur() {
  crOuvert = null;
  if (BUGS_URL && !crCle()) { crFeuille(`<div class="modal-header"><div><h2>Espace créateur</h2><p class="day-focus">Réservé à la personne qui fait Ciselé.</p></div></div>
      <form id="cr-entree"><label class="sg-champ">Ta clé<input type="password" name="cle" autocomplete="current-password" required></label><p class="part-etat" id="cr-etat" role="status"></p><button type="submit" class="btn btn-primary cl-large">Ouvrir</button></form>`); return; }
  crFeuille(`<div class="modal-header"><div><h2>Espace créateur</h2></div></div><p class="part-etat" role="status">Chargement…</p>`);
  let l; try { l = (await crAppel("GET", "/bugs")).bugs; } catch (e) { if (e.cle) { await ouvrirCreateur(); document.getElementById("cr-etat").textContent = e.message; } else crFeuille(`<div class="modal-header"><div><h2>Espace créateur</h2></div></div><p class="part-etat" role="status">${esc(e.message)}</p><button type="button" class="btn btn-ghost cl-large" data-cr="liste">Réessayer</button>`); return; }
  crDonnees = l; const n = l.filter(b => b.etat === "propose").length;
  crFeuille(`<div class="modal-header"><div><h2>Espace créateur</h2><p class="day-focus">${n ? `${n} correction${n > 1 ? "s" : ""} à valider` : "Rien à valider"}</p></div></div>
    ${BUGS_URL ? "" : `<p class="cl-demo cr-demo">Aperçu : ces bugs sont des exemples. Les vrais arriveront ici quand le serveur sera en place.</p>`}
    ${Object.entries(CR_ETATS).map(([k, nom]) => { const x = l.filter(b => b.etat === k); return x.length ? `<section class="cr-groupe"><h3>${nom}</h3>${x.map(b => `<button type="button" class="cr-bug${k === "propose" ? " vif" : ""}" data-cr="voir" data-id="${esc(b.id)}"><span><strong>${esc(b.texte)}</strong><small>${esc(b.ecran || "Ailleurs")}, ${esc(b.version || "")}, ${crDate(b.date)}</small></span>${icon("chevron-right")}</button>`).join("")}</section>` : ""; }).join("") || `<p class="cl-vide">Aucun bug signalé.</p>`}`);
}
function crVoir(id) {
  const b = (crDonnees || []).find(x => x.id === id); if (!b) { ouvrirCreateur(); return; } crOuvert = b; const p = b.proposition, valide = b.etat === "propose";
  /* Tout vient d'inconnus ou du serveur : échappé, et les images limitées aux données d'image. */
  const img = (s, t) => /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(s || "") ? `<figure><img src="${s}" alt="${t}"><figcaption>${t}</figcaption></figure>` : "", bloc = (t, x) => x ? `<h3>${t}</h3><p>${esc(x)}</p>` : "";
  crFeuille(`<div class="modal-header"><div><button type="button" class="cr-retour" data-cr="liste">${icon("chevron-left")} Tous les bugs</button><h2>${CR_ETATS[b.etat] || ""}</h2></div></div>
    <blockquote class="cr-texte">${esc(b.texte)}</blockquote>
    <details class="part-jour"><summary><strong>${esc(b.ecran || "Ailleurs")}, ${crDate(b.date)}</strong>${icon("chevron-down")}</summary><pre>${esc(b.infos || "")}</pre></details>
    ${p ? `<div class="cr-prop">${bloc("Ce qui se passait", p.cause)}${bloc("La correction proposée", p.correction)}${bloc("Ce que ça touche", p.touche)}${bloc("Ce qui a été vérifié", p.verifie)}${p.avant || p.apres ? `<div class="cr-images">${img(p.avant, "Avant")}${img(p.apres, "Après")}</div>` : ""}</div>` : `<p class="cl-note">Claude n'a pas encore proposé de correction.</p>`}
    ${b.mot ? `<div class="cr-prop">${bloc("Ta remarque", b.mot)}</div>` : ""}
    ${valide ? `<label class="sg-champ">Une remarque ?<textarea id="cr-mot" rows="2" maxlength="600" placeholder="Obligatoire pour renvoyer à revoir"></textarea></label>` : ""}
    <p class="part-etat" id="cr-etat" role="status"></p>
    ${valide ? `<div class="cr-choix"><button type="button" class="btn btn-ghost" data-cr="revoir">À revoir</button><button type="button" class="btn btn-primary" data-cr="accepter">Accepter</button></div>` : ""}
    <div class="cr-bas">${["nouveau", "propose", "arevoir"].includes(b.etat) ? `<button type="button" class="btn btn-ghost btn-sm" data-cr="classer">Classer sans corriger</button>` : ""}<button type="button" class="btn btn-ghost btn-sm" data-cr="supprimer">Supprimer</button></div>`);
}
document.getElementById("modal-content").addEventListener("click", async e => {
  const x = e.target.closest("[data-cr]"); if (!x) return; const act = x.dataset.cr, b = crOuvert, dit = t => { const z = document.getElementById("cr-etat"); if (z) z.textContent = t; };
  if (act === "liste") { ouvrirCreateur(); return; } if (act === "voir") { crVoir(x.dataset.id); return; } if (!b) return;
  const mot = (document.getElementById("cr-mot") || {}).value || "";
  if (act === "revoir" && !mot.trim()) { dit("Dis en quelques mots ce qui ne va pas."); document.getElementById("cr-mot").focus(); return; }
  if (act === "supprimer" && !await demande("Supprimer ce signalement ? Il disparaît pour de bon.", { oui: "Supprimer" })) return;
  x.disabled = true;
  try { await (act === "supprimer" ? crAppel("DELETE", `/bug/${b.id}`) : crAppel("POST", `/bug/${b.id}/decider`, { choix: act, mot: mot.trim(), maj: b.maj })); toast({ accepter: "Accepté. La correction sera mise en ligne.", revoir: "Renvoyé avec ta remarque.", classer: "Classé.", supprimer: "Supprimé." }[act], 3000); await ouvrirCreateur(); } catch (er) { x.disabled = false; dit(er.message); }
});
document.getElementById("modal-content").addEventListener("submit", e => { if (e.target.id !== "cr-entree") return; e.preventDefault(); try { localStorage.setItem(CREATEUR_CLE, e.target.cle.value.trim()); } catch { /* la clé sera redemandée */ } ouvrirCreateur(); });
let crTouches = 0, crDernier = 0;
document.getElementById("modal-content").addEventListener("click", e => { if (!e.target.closest("[data-sgt]")) return; crTouches = Date.now() - crDernier < 700 ? crTouches + 1 : 1; crDernier = Date.now(); if (crTouches >= 5) { crTouches = 0; ouvrirCreateur(); } });
function crDepuisAdresse() { if (location.hash !== "#createur") return; history.replaceState(null, "", location.pathname + location.search); setTimeout(ouvrirCreateur, 60); }
window.addEventListener("hashchange", crDepuisAdresse); window.addEventListener("load", crDepuisAdresse);
