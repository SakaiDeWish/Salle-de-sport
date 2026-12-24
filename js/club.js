/* =========================================================
   Carat — le Club : les programmes des autres, le classement de la semaine, le fil.
   Choix de fond (docs/club.md) :
     · les programmes d'abord : ils servent même seul ; les plus mis en favori passent devant, une place reste aux nouveaux ;
     · le classement compte les carats GAGNÉS CETTE SEMAINE, dans un groupe de 30 du même niveau ; on n'y montre jamais
       les derniers, et on peut ne pas y être ;
     · le nombre de bravos n'est montré qu'à l'auteur ; pas de commentaires au départ ;
     · tout contenu se signale, toute personne se bloque ; 15 ans minimum pour publier.
   Le serveur n'existe pas encore : ClubDemo joue son rôle avec des personnes inventées, et l'écran le dit. Le jour venu,
   on remplace `Club` par la vraie source, avec les mêmes fonctions. Dans l'app native, sans serveur, l'onglet reste caché.
   `gymcoach.club` : { pseudo, rang: au classement, prive, favoris, bravos, masques, bloques, miens }
   ========================================================= */
const CLUB_CLE = "gymcoach.club";
const clubEtat = () => { const o = loadJSON(CLUB_CLE, null) || {}, l = v => Array.isArray(v) ? v : [];
  return { pseudo: typeof o.pseudo === "string" ? o.pseudo : "", rang: o.rang !== false, prive: !!o.prive, favoris: l(o.favoris), bravos: l(o.bravos), masques: l(o.masques), bloques: l(o.bloques), miens: l(o.miens).filter(m => m && m.c) }; };
const clubEcrire = o => saveJSON(CLUB_CLE, { ...clubEtat(), ...o });
const clubBascule = (cle, id) => { const l = clubEtat()[cle], y = l.includes(id); clubEcrire({ [cle]: y ? l.filter(x => x !== id) : [...l, id] }); return !y; };
/* Carats gagnés depuis lundi. */
function clubMaSemaine() { const lundi = weekKey(Date.now()), h = new Map(getHistory().map(r => [r.id, r.date])); let n = 0; for (const [id, g] of caratsParSeance()) if ((h.get(id) || 0) >= lundi) n += g.carats; return n; }

/* ---------- Source de démonstration ---------- */
const ClubDemo = (function () {
  const G = [["nora.lift", 320], ["Tom_B", 96], ["marius", 610], ["Inès", 1240], ["kévin.p", 44], ["Salomé", 205], ["yanis_r", 171], ["Léo F.", 890], ["Camille", 132], ["Oumar", 480]].map(([nom, carats]) => ({ nom, carats }));
  const P = (id, nom, a, params, favoris, mois, jours, mot) => ({ id, nom, auteur: G[a], params: { prenom: "", materiel: "salle", priorite: null, split: "auto", ...params }, favoris, mois, age: jours, mot });
  const progs = [
    P("d1", "Force tranquille", 3, { objectif: "force", niveau: "intermediaire", jours: 4 }, 412, 61, 210, "Les gros mouvements, et le temps de récupérer."),
    P("d2", "Trois jours, tout le corps", 0, { objectif: "masse", niveau: "debutant", jours: 3, split: "fullbody" }, 365, 118, 95, "Mon programme quand j'ai repris après deux ans."),
    P("d3", "Haut / bas sans perdre de temps", 7, { objectif: "masse", niveau: "intermediaire", jours: 4, split: "split", duree: 45 }, 248, 74, 60, "Séances de 45 minutes, pas plus."),
    P("d4", "Dos large", 2, { objectif: "masse", niveau: "avance", jours: 5, priorite: "dos" }, 187, 29, 140, "Le dos deux fois par semaine, le reste en entretien."),
    P("d5", "Haltères à la maison", 5, { objectif: "forme", niveau: "debutant", jours: 3, materiel: "halteres" }, 154, 88, 22, "Un banc, deux haltères, rien d'autre."),
    P("d6", "Reprise en douceur", 8, { objectif: "forme", niveau: "debutant", jours: 2 }, 9, 9, 3, "Deux séances pour retrouver l'habitude.")];
  const fil = [
    { id: "f1", auteur: G[3], il: "il y a 2 h", type: "seance", titre: "Bas du corps", detail: "58 min, 18 séries", carats: 2 },
    { id: "f2", auteur: G[8], il: "il y a 5 h", type: "programme", prog: "d6" },
    { id: "f3", auteur: G[0], il: "hier", type: "palier", titre: "Taillée", etape: 2 },
    { id: "f4", auteur: G[1], il: "hier", type: "seance", titre: "Haut du corps", detail: "44 min, 15 séries, un record", carats: 3 }];
  const garde = l => { const e = clubEtat(); return l.filter(x => !e.masques.includes(x.id) && !e.bloques.includes(x.auteur.nom)); };
  const photos = [];                                                       // photos publiées pendant l'aperçu : en mémoire, jamais enregistrées
  return {
    demo: true,
    programmes(tri) {
      const e = clubEtat(), l = garde(progs).map(p => ({ ...p, moi: false, aime: e.favoris.includes(p.id), favoris: p.favoris + (e.favoris.includes(p.id) ? 1 : 0), sous: `${p.params.jours} séances, ${GOAL_SCHEMES[p.params.objectif].label.toLowerCase()}` }));
      const miens = e.miens.map(m => ({ id: m.id, nom: m.c.n, auteur: { nom: e.pseudo, carats: maPierre().carats }, moi: true, aime: false, favoris: 0, mois: 0, age: 0, mot: m.mot, sous: `${m.c.d.length} séance${m.c.d.length > 1 ? "s" : ""}` }));
      const par = { moment: (a, b) => b.mois - a.mois, aimes: (a, b) => b.favoris - a.favoris, nouveaux: (a, b) => a.age - b.age }[tri];
      l.push(...miens); l.sort(par);
      if (tri === "favoris") return l.filter(p => p.aime);
      return l;
    },
    ouvrir(id) { const m = clubEtat().miens.find(x => x.id === id), p = progs.find(x => x.id === id); return partageProgramme(m ? m.c : partageCompact({ ...generateProgram(p.params), nom: p.nom })); },
    classement() {
      const moi = clubMaSemaine(), noms = ["Lina", "Théo", "nora.lift", "Bastien", "Maëlle", "Tom_B", "sami.k", "Jade", "Hugo L.", "Anaïs", "Rayan", "Eva", "Paul-É.", "Mina", "Axel", "Zoé B.", "Nils", "Louna", "Idris", "Clara", "Gab", "Manon", "Élio", "Sarah", "Victor", "Nour", "Malo", "Alix", "Ismaël"], j = (new Date().getDay() + 6) % 7 + 1;
      const e = clubEtat(), l = noms.map((nom, k) => ({ nom, n: Math.round((18 - k * .6) * Math.min(1, j / 5)) })).filter(x => !e.bloques.includes(x.nom));
      if (e.rang) l.push({ nom: e.pseudo || "Toi", n: moi, moi: true });
      l.sort((a, b) => b.n - a.n || (b.moi ? 1 : 0) - (a.moi ? 1 : 0)); return l.map((x, k) => ({ ...x, r: k + 1 }));
    },
    fil() { return [...photos, ...garde(fil)].map(f => f.prog ? { ...f, prog: progs.find(p => p.id === f.prog) } : f); },
    publierPhoto(src, mot) { photos.unshift({ id: "moi" + Date.now(), auteur: { nom: clubEtat().pseudo, carats: maPierre().carats }, il: "à l'instant", type: "photo", src, mot, moi: true }); },
    retirer(id) { const k = photos.findIndex(x => x.id === id); if (k >= 0) photos.splice(k, 1); clubEcrire({ miens: clubEtat().miens.filter(m => m.id !== id) }); }
  };
})();
const Club = ClubDemo;
const clubOuvert = () => !Club.demo || !Natif.estNatif();
document.documentElement.toggleAttribute("data-sans-club", !clubOuvert());          // attribut : changer de thème réécrit les classes

/* ---------- L'écran ---------- */
const clubVue = { onglet: "programmes", tri: "moment", rang: "semaine" };
const clubQui = a => `<span class="cl-qui">${miniPierre(etatPierre(a.carats).etape)}<span>${esc(a.nom)}</span></span>`;
const clubPlus = (id, nom, moi) => `<button type="button" class="btn-ic cl-plus" data-cl="plus" data-id="${esc(id)}" data-nom="${esc(nom)}"${moi ? " data-moi" : ""} aria-label="${moi ? "Gérer" : "Signaler ou masquer"}"><span aria-hidden="true">···</span></button>`;
function clubProgHtml(p, une) {
  return `<article class="cl-prog${une ? " card cl-une" : ""}">
    <button type="button" class="cl-corps" data-cl="voir" data-id="${esc(p.id)}">${une ? `<span class="cl-tag">Le plus aimé ${clubVue.tri === "moment" ? "ce mois-ci" : "de tous"}</span>` : ""}
      <strong>${esc(p.nom)}</strong><span class="cl-sous">${esc(p.sous)}</span>${p.mot && une ? `<span class="cl-mot">${esc(p.mot)}</span>` : ""}${clubQui(p.auteur)}</button>
    ${p.moi ? clubPlus(p.id, p.auteur.nom, true) : `<button type="button" class="cl-coeur" data-cl="aimer" data-id="${esc(p.id)}" aria-pressed="${p.aime}" aria-label="${p.aime ? "Retirer des favoris" : "Mettre en favori"}, ${p.favoris} favoris">${icon("heart")}<span>${p.favoris}</span></button>`}
  </article>`;
}
function clubProgrammes() {
  const l = Club.programmes(clubVue.tri), une = ["moment", "aimes"].includes(clubVue.tri) && l[0] && !l[0].moi;
  /* Une place, juste après le premier, pour un programme récent : sans elle, les anciens resteraient devant pour toujours. */
  if (clubVue.tri === "moment") { const k = l.findIndex((p, i) => i > 1 && p.age <= 7); if (k > 1) l.splice(1, 0, l.splice(k, 1)[0]); }
  return `<div class="chip-row cl-tris" role="group" aria-label="Trier">${[["moment", "En ce moment"], ["aimes", "Les plus aimés"], ["nouveaux", "Nouveaux"], ["favoris", "Mes favoris"]].map(([k, n]) =>
      `<button type="button" class="chip${clubVue.tri === k ? " active" : ""}" data-cl="tri" data-k="${k}" aria-pressed="${clubVue.tri === k}">${n}</button>`).join("")}</div>
    ${l.map((p, k) => clubProgHtml(p, une && !k)).join("") || `<p class="cl-vide">Touche le cœur d'un programme pour le retrouver ici.</p>`}
    <button type="button" class="btn btn-primary cl-large" data-cl="proposer">Proposer un programme</button>`;
}
function clubClassement() {
  const l = Club.classement(), moi = l.find(x => x.moi), fin = 7 - (new Date().getDay() + 6) % 7, haut = 5, e = etatPierre(maPierre().carats);
  const ligne = x => `<li class="cl-rang${x.moi ? " moi" : ""}"><b>${x.r <= 15 ? x.r : ""}</b><span>${esc(x.nom)}</span><em>${x.n} ct</em></li>`;
  /* Les cinq premiers, puis soi et la personne juste devant. Passé la 15e place, le rang ne s'écrit plus : il décourage sans aider. */
  const pres = moi && moi.r > haut ? l.filter(x => x.r > haut && x.r >= moi.r - 1 && x.r <= moi.r) : [], devant = moi && moi.r > 1 ? l[moi.r - 2] : null;
  return `<div class="cl-ligue"><h2>Groupe ${e.nom}</h2><p>30 personnes de ton niveau. ${fin === 1 ? "Dernier jour" : `Encore ${fin} jours`}, puis les 5 premières montent d'un groupe.</p></div>
    <ol class="cl-rangs">${l.slice(0, haut).map(ligne).join("")}${pres.length ? `${pres[0].r > haut + 1 ? `<li class="cl-saut" aria-hidden="true">···</li>` : ""}${pres.map(ligne).join("")}` : ""}</ol>
    ${moi ? `<p class="cl-note">${devant ? `Encore ${devant.n - moi.n + 1} carat${devant.n - moi.n ? "s" : ""} pour passer devant ${esc(devant.nom)}.` : "Tu es en tête de ton groupe."}</p>` : `<p class="cl-note">Tu n'apparais pas dans le classement.</p>`}
    <div class="cl-regle"><p>On compte les carats gagnés depuis lundi : 1 par séance, 1 par progrès, et le bonus de ta série. Chacun repart de zéro la semaine suivante.</p>
      <button type="button" class="btn btn-ghost btn-sm" data-cl="rang">${moi ? "Ne plus y apparaître" : "Rejoindre le classement"}</button></div>`;
}
function clubFil() {
  const e = clubEtat(), l = Club.fil();
  return `<button type="button" class="btn btn-primary cl-large" data-cl="photo">${icon("camera")} Publier une photo</button>
    ${l.map(f => { const b = e.bravos.includes(f.id);
      return `<article class="card cl-post"><header>${clubQui(f.auteur)}<time>${f.il}</time>${clubPlus(f.id, f.auteur.nom, f.moi)}</header>
        ${f.type === "photo" ? `<img src="${f.src}" alt="${esc(f.mot || "Photo publiée")}">${f.mot ? `<p>${esc(f.mot)}</p>` : ""}`
        : f.type === "programme" ? `<p>A proposé un programme</p><button type="button" class="cl-lien" data-cl="voir" data-id="${f.prog.id}"><strong>${esc(f.prog.nom)}</strong>${icon("chevron-right")}</button>`
        : f.type === "palier" ? `<p class="cl-palier">${miniPierre(f.etape)} Sa pierre est maintenant <strong>${f.titre}</strong></p>`
        : `<p><strong>${esc(f.titre)}</strong><br>${esc(f.detail)}</p>`}
        ${f.moi ? `<p class="cl-sous">Les bravos reçus ne sont visibles que par toi.</p>` : `<button type="button" class="btn btn-ghost btn-sm cl-bravo" data-cl="bravo" data-id="${f.id}" aria-pressed="${b}">${icon("thumbs-up")} ${b ? "Bravo envoyé" : "Bravo"}</button>`}</article>`; }).join("")}`;
}
function renderClub() {
  const v = document.getElementById("club-contenu"); if (!v) return;
  const e = clubEtat(), o = clubVue.onglet;
  v.innerHTML = `<div class="cl-tete"><h1 class="display">Le club<span class="accent">.</span></h1>
      <button type="button" class="cl-moi" data-cl="profil" aria-label="Mon profil">${miniPierre(maPierre().etape)}<span>${esc(e.pseudo || "Mon profil")}</span></button></div>
    ${Club.demo ? `<p class="cl-demo">Aperçu : ces personnes sont inventées et rien n'est envoyé. Tes programmes et tes photos restent sur ton appareil.</p>` : ""}
    <div class="segmented cl-onglets" role="group" aria-label="Le club">${[["programmes", "Programmes"], ["classement", "Classement"], ["fil", "Fil"]].map(([k, n]) => `<button type="button" class="seg${o === k ? " active" : ""}" data-cl="onglet" data-k="${k}" aria-pressed="${o === k}">${n}</button>`).join("")}</div>
    <div class="cl-zone">${o === "classement" ? clubClassement() : o === "fil" ? clubFil() : clubProgrammes()}</div>`;
}

/* ---------- Fenêtres : profil, proposer, photo, signaler ---------- */
const clubFeuille = (titre, sous, corps) => { document.getElementById("modal-content").innerHTML = `<div class="modal-header"><div><h2>${titre}</h2>${sous ? `<p class="day-focus">${sous}</p>` : ""}</div></div>${corps}`; openSheet(); };
let clubEnsuite = null;                                                    // ce qu'on voulait faire avant de créer le profil
function clubAvecProfil(suite) { if (clubEtat().pseudo) suite(); else { clubEnsuite = suite; clubProfil(); } }
function clubProfil() {
  const e = clubEtat(), neuf = !e.pseudo;
  clubFeuille(neuf ? "Rejoindre le club" : "Mon profil", neuf ? "Un pseudo suffit. Pas d'adresse, pas de vrai nom." : "Ta pierre sert d'image, elle montre ton niveau.", `<form id="cl-profil">
      <label class="sg-champ">Ton pseudo<input type="text" name="pseudo" maxlength="20" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(e.pseudo)}" placeholder="2 à 20 caractères"></label>
      <label class="set-row set-check"><span class="set-lab">Apparaître au classement<span class="set-sub">Ton pseudo et tes carats de la semaine</span></span><input type="checkbox" name="rang"${e.rang ? " checked" : ""}></label>
      <label class="set-row set-check"><span class="set-lab">Profil privé<span class="set-sub">Seules les personnes que tu acceptes voient ton fil</span></span><input type="checkbox" name="prive"${e.prive ? " checked" : ""}></label>
      ${neuf ? `<label class="set-row set-check"><span class="set-lab">J'ai 15 ans ou plus, et je respecte les règles<span class="set-sub">Pas de nudité, pas d'insultes, pas de produits dopants, et seulement tes propres photos</span></span><input type="checkbox" name="regles"></label>` : ""}
      <p class="part-etat" id="cl-etat" role="status"></p>
      <button type="submit" class="btn btn-primary cl-large">${neuf ? "Rejoindre" : "Enregistrer"}</button></form>
      ${neuf ? "" : `<button type="button" class="btn btn-ghost btn-sm cl-quitter" data-cl="quitter">Supprimer mon profil</button>`}`);
}
function clubProposer() {
  syncActive(); const l = getPrograms(); if (!l.length) { toast("Crée d'abord un programme.", 3000); return; }
  clubFeuille("Proposer un programme", "Les autres verront les séances, les exercices et tes notes. Pas tes charges.", `<form id="cl-proposer">
      <label class="sg-champ">Lequel ?<select name="prog">${l.map(p => `<option value="${esc(p.id)}"${p.id === getActiveId() ? " selected" : ""}>${esc(p.nom)}</option>`).join("")}</select></label>
      <label class="sg-champ">En une phrase, pour qui ?<textarea name="mot" rows="2" maxlength="140" placeholder="Ex. : pour reprendre après une pause."></textarea></label>
      <button type="submit" class="btn btn-primary cl-large">Proposer</button></form>`);
}
function clubPhoto() {
  clubFeuille("Publier une photo", "Ta salle, ta séance, ton progrès. Seulement tes propres photos.", `<form id="cl-photo">
      <label class="cl-choix"><input type="file" name="photo" accept="image/*" class="visually-hidden"><span>${icon("image")} Choisir une photo</span><img alt="" hidden></label>
      <label class="sg-champ">Un mot<textarea name="mot" rows="2" maxlength="140"></textarea></label>
      <p class="part-etat" id="cl-etat" role="status"></p><button type="submit" class="btn btn-primary cl-large">Publier</button></form>`);
}
function clubActions(id, nom, moi) {
  clubFeuille(moi ? "Ta publication" : "Un problème ?", "", moi ? `<button type="button" class="btn btn-danger-ghost cl-large" data-cl="retirer" data-id="${esc(id)}">Retirer</button>`
    : `<div class="cl-motifs">${["Photo choquante ou nudité", "Insulte ou harcèlement", "Conseil dangereux ou dopage", "Ce contenu n'est pas à cette personne", "Autre chose"].map(m => `<button type="button" data-cl="signaler" data-id="${esc(id)}">${m}${icon("chevron-right")}</button>`).join("")}</div>
      <button type="button" class="btn btn-danger-ghost cl-large" data-cl="bloquer" data-nom="${esc(nom)}">Bloquer ${esc(nom)}</button>`);
}
const clubFini = msg => { closeSheet(); renderClub(); toast(msg, 3500); };

document.addEventListener("click", e => {
  const x = e.target.closest && e.target.closest("[data-cl]"); if (!x) return;
  const act = x.dataset.cl, id = x.dataset.id;
  if (act === "onglet") { clubVue.onglet = x.dataset.k; renderClub(); document.querySelector(`[data-cl="onglet"][data-k="${x.dataset.k}"]`).focus({ preventScroll: true }); }
  else if (act === "tri") { clubVue.tri = x.dataset.k; renderClub(); document.querySelector(`[data-cl="tri"][data-k="${x.dataset.k}"]`).focus({ preventScroll: true }); }
  else if (act === "voir") { const r = Club.ouvrir(id); if (r) partageMontrer(r, "", "Programme du club"); }
  else if (act === "aimer") { const on = clubBascule("favoris", id); haptique(on ? "succes" : "selection"); renderClub(); document.querySelector(`.cl-coeur[data-id="${id}"]`)?.focus({ preventScroll: true }); }
  else if (act === "bravo") { clubBascule("bravos", id); haptique("leger"); renderClub(); document.querySelector(`.cl-bravo[data-id="${id}"]`)?.focus({ preventScroll: true }); }
  else if (act === "profil") clubProfil();
  else if (act === "proposer") clubAvecProfil(clubProposer);
  else if (act === "photo") clubAvecProfil(clubPhoto);
  else if (act === "rang") { clubEcrire({ rang: !clubEtat().rang }); renderClub(); }
  else if (act === "plus") clubActions(id, x.dataset.nom, x.hasAttribute("data-moi"));
  else if (act === "signaler") { clubBascule("masques", id); clubFini("Merci. Ce contenu est masqué pour toi."); }
  else if (act === "bloquer") { clubBascule("bloques", x.dataset.nom); clubFini(`Tu ne verras plus ${x.dataset.nom}.`); }
  else if (act === "retirer") { Club.retirer(id); clubFini("Retiré."); }
  else if (act === "quitter") { if (confirm("Supprimer ton profil du club ? Tes programmes proposés, tes favoris et tes photos publiées seront retirés. Tes séances ne bougent pas.")) { Club.fil().filter(f => f.moi).forEach(f => Club.retirer(f.id)); localStorage.removeItem(CLUB_CLE); clubFini("Ton profil est supprimé."); } }
});
document.getElementById("modal-content").addEventListener("change", async e => {
  if (!e.target.matches('#cl-photo input[type="file"]')) return;
  const f = e.target.files[0], img = document.querySelector("#cl-photo img"); if (!f) return;
  /* Redessinée : plus petite, et sans les informations cachées du fichier (lieu, date, appareil). */
  try { const b = await photoReduite(f); if (b === f) throw new Error("non redessinée"); img.src = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(b); }); img.hidden = false; document.getElementById("cl-etat").textContent = ""; } catch { document.getElementById("cl-etat").textContent = "Cette image n'a pas pu être lue."; }
});
document.getElementById("modal-content").addEventListener("submit", e => {
  const f = e.target, dit = t => { document.getElementById("cl-etat").textContent = t; };
  if (f.id === "cl-profil") {
    e.preventDefault(); const p = f.pseudo.value.trim().replace(/\s+/g, " "), neuf = !!f.regles;
    if (!/^[\p{L}\p{N} ._-]{2,20}$/u.test(p)) { dit("2 à 20 lettres, chiffres, points ou tirets."); f.pseudo.focus(); return; }
    if (neuf && !f.regles.checked) { dit("Il faut avoir 15 ans et accepter les règles."); return; }
    clubEcrire({ pseudo: p, rang: f.rang.checked, prive: f.prive.checked });
    const suite = clubEnsuite; clubEnsuite = null; renderClub(); if (neuf && suite) suite(); else clubFini(neuf ? `Bienvenue, ${p}.` : "Profil enregistré.");
  } else if (f.id === "cl-proposer") {
    e.preventDefault(); const p = getPrograms().find(x => x.id === f.prog.value); if (!p) return;
    clubEcrire({ miens: [...clubEtat().miens, { id: "m" + Date.now(), c: partageCompact(p), mot: partTexte(f.mot.value, 140) }] }); clubVue.onglet = "programmes"; clubVue.tri = "nouveaux"; clubFini("Programme proposé.");
  } else if (f.id === "cl-photo") {
    e.preventDefault(); const src = f.querySelector("img").src; if (!/^data:image\//.test(src)) { dit("Choisis d'abord une photo."); return; }
    Club.publierPhoto(src, partTexte(f.mot.value, 140)); clubFini("Photo publiée.");
  }
});
new MutationObserver(() => { const v = document.getElementById("view-club"); if (v.classList.contains("active")) renderClub(); }).observe(document.getElementById("view-club"), { attributes: true, attributeFilter: ["class"] });
