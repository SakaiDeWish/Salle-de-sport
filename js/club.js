/* =========================================================
   Carat — le Club : les programmes des autres, le classement de la semaine, le fil.
   Choix de fond (docs/club.md) :
     · les programmes d'abord : ils servent même seul ; les plus mis en favori passent devant, une place reste aux nouveaux ;
     · le classement compte les carats GAGNÉS CETTE SEMAINE, dans un groupe de 30 du même niveau ; on n'y montre jamais
       les derniers, et on peut ne pas y être ;
     · les programmes se feuillettent en grandes images (façon Nike Training Club) ; le fil montre des séances avec image,
       chiffres et visages de ceux qui ont mis « Bravo » (façon Strava), sans classement des bravos ni commentaires au départ ;
     · tout contenu se signale, toute personne se bloque ; 15 ans minimum pour publier.
   Le serveur n'existe pas encore : ClubDemo joue son rôle avec des personnes inventées, et l'écran le dit. Le jour venu,
   on remplace `Club` par la vraie source, avec les mêmes fonctions. Dans l'app native, sans serveur, l'onglet reste caché.
   Photos : images/club (origine et licence dans SOURCES.md) ; aucun visage reconnaissable, et du matériel pour les images de profil.
   `gymcoach.club` : { pseudo, visage: 0 à 7, "photo" ou null (la pierre), photo: la sienne en 192 px, rang: au classement, prive, favoris, bravos, suivis, masques, bloques, miens,
                     avis: [{ id du programme, n: 1 à 5, t: commentaire, d: date }], un seul par programme }
   ========================================================= */
const CLUB_CLE = "gymcoach.club", CLUB_VISAGES = 8;
const clubPhotoOk = s => typeof s === "string" && s.length < 2e5 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);
const clubImg = n => `images/club/${n}.webp`;
const clubEtat = () => { const o = loadJSON(CLUB_CLE, null) || {}, l = v => Array.isArray(v) ? v : [];
  return { pseudo: typeof o.pseudo === "string" ? o.pseudo : "", photo: clubPhotoOk(o.photo) ? o.photo : "", visage: Number.isInteger(o.visage) && o.visage >= 0 && o.visage < CLUB_VISAGES || o.visage === "photo" && clubPhotoOk(o.photo) ? o.visage : null, rang: o.rang !== false, prive: !!o.prive, suivis: l(o.suivis), favoris: l(o.favoris), bravos: l(o.bravos), masques: l(o.masques), bloques: l(o.bloques), miens: l(o.miens).filter(m => m && m.c), avis: l(o.avis).filter(a => a && typeof a.id === "string" && a.n >= 1 && a.n <= 5) }; };
const clubEcrire = o => saveJSON(CLUB_CLE, { ...clubEtat(), ...o });
const clubBascule = (cle, id) => { const l = clubEtat()[cle], y = l.includes(id); clubEcrire({ [cle]: y ? l.filter(x => x !== id) : [...l, id] }); return !y; };
/* Carats gagnés depuis lundi. */
function clubMaSemaine() { const lundi = weekKey(Date.now()), h = new Map(getHistory().map(r => [r.id, r.date])); let n = 0; for (const [id, g] of caratsParSeance()) if ((h.get(id) || 0) >= lundi) n += g.carats; return n; }

const clubMoi = () => { const e = clubEtat(); return { nom: e.pseudo, visage: e.visage, photo: e.photo, carats: maPierre().carats }; };

/* ---------- Source de démonstration ---------- */
const ClubDemo = (function () {
  const G = [["nora.lift", 320], ["Tom_B", 96], ["marius", 610], ["Inès", 1240], ["kévin.p", 44], ["Salomé", 205], ["yanis_r", 171], ["Léo F.", 890], ["Camille", 132], ["Oumar", 480]].map(([nom, carats], k) => ({ nom, carats, visage: k % CLUB_VISAGES }));
  const P = (id, img, nom, a, params, favoris, mois, jours, mot) => ({ id, img, nom, auteur: G[a], params: { prenom: "", materiel: "salle", priorite: null, split: "auto", ...params }, favoris, mois, age: jours, mot });
  const progs = [
    P("d1", "force", "Force tranquille", 3, { objectif: "force", niveau: "intermediaire", jours: 4 }, 412, 61, 210, "Les gros mouvements, et le temps de récupérer."),
    P("d2", "epaules", "Trois jours, tout le corps", 0, { objectif: "masse", niveau: "debutant", jours: 3, split: "fullbody" }, 365, 118, 95, "Mon programme quand j'ai repris après deux ans."),
    P("d3", "barre", "Haut / bas sans perdre de temps", 7, { objectif: "masse", niveau: "intermediaire", jours: 4, split: "split", duree: 45 }, 248, 74, 60, "Séances de 45 minutes, pas plus."),
    P("d4", "dos", "Dos large", 2, { objectif: "masse", niveau: "avance", jours: 5, priorite: "dos" }, 187, 29, 140, "Le dos deux fois par semaine, le reste en entretien."),
    P("d5", "halteres", "Haltères à la maison", 5, { objectif: "forme", niveau: "debutant", jours: 3, materiel: "halteres" }, 154, 88, 22, "Un banc, deux haltères, rien d'autre."),
    P("d6", "rack", "Reprise en douceur", 8, { objectif: "forme", niveau: "debutant", jours: 2 }, 9, 9, 3, "Deux séances pour retrouver l'habitude.")];
  const fil = [
    { id: "f1", auteur: G[3], il: "il y a 2 h", type: "seance", titre: "Bas du corps", img: "squat", chiffres: [["Temps", "58 min"], ["Volume", "7,4 t"], ["Séries", "18"]], carats: 2, mot: "Enfin 100 kg au squat.", bravos: [0, 7, 4, 9] },
    { id: "f2", auteur: G[8], il: "il y a 5 h", type: "programme", prog: "d6", bravos: [2, 5] },
    { id: "f3", auteur: G[0], il: "hier", type: "palier", titre: "Taillée", etape: 2, bravos: [1, 3, 5, 6, 8] },
    { id: "f4", auteur: G[1], il: "hier", type: "seance", titre: "Haut du corps", img: "mains", chiffres: [["Temps", "44 min"], ["Volume", "5,1 t"], ["Séries", "15"]], carats: 3, mot: "", bravos: [3, 9, 0] },
    { id: "f5", auteur: G[7], il: "il y a 2 jours", type: "seance", titre: "Soulevé de terre", img: "sol", chiffres: [["Temps", "39 min"], ["Volume", "3,8 t"], ["Séries", "14"]], carats: 1, mot: "Avec Camille et Salomé, ça passe plus vite.", bravos: [8, 5] }];
  /* Notes : [moyenne, nombre] et les commentaires (qui, note, quand, texte). */
  const notes = {
    d1: [4.7, 96, [[9, 5, "il y a 3 jours", "Mon squat a repris après des mois au même poids."], [1, 4, "il y a 2 semaines", "Très bien, mais compte une bonne heure par séance."], [6, 5, "il y a 1 mois", ""]]],
    d2: [4.8, 121, [[8, 5, "hier", "Parfait pour reprendre. Trois séances, et je n'en rate aucune."], [4, 5, "il y a 6 jours", "Simple à suivre, même sans expérience."], [6, 4, "il y a 3 semaines", "J'ai ajouté des mollets, le reste me va."]]],
    d3: [4.5, 58, [[1, 5, "il y a 4 jours", "45 minutes pour de vrai."], [5, 4, "il y a 2 semaines", ""]]],
    d4: [4.2, 41, [[9, 4, "il y a 1 semaine", "Efficace, mais cinq jours c'est beaucoup."], [3, 5, "il y a 1 mois", "Enfin des tractions propres."]]],
    d5: [4.6, 37, [[8, 5, "il y a 5 jours", "Je le fais dans mon salon."], [0, 4, "il y a 3 semaines", "Il faut vite des haltères plus lourds."]]],
    d6: [5, 2, [[2, 5, "hier", "Idéal après une pause."]]] };
  const garde = l => { const e = clubEtat(); return l.filter(x => !e.masques.includes(x.id) && !e.bloques.includes(x.auteur.nom)); };
  const libres = l => { const x = clubEtat().bloques; return l.map(k => G[k]).filter(g => !x.includes(g.nom)); };       // sans les personnes bloquées
  const publies = [];                                                      // publications pendant l'aperçu : en mémoire, jamais enregistrées
  return {
    demo: true,
    programmes(tri) {
      const e = clubEtat(), l = garde(progs).map(p => ({ ...p, moi: false, aime: e.favoris.includes(p.id), favoris: p.favoris + (e.favoris.includes(p.id) ? 1 : 0), fans: libres([0, 1, 2].map(k => (p.favoris + k * 3) % G.length)), sous: `${p.params.jours} séances, ${GOAL_SCHEMES[p.params.objectif].label.toLowerCase()}` }));
      const miens = e.miens.map(m => ({ id: m.id, nom: m.c.n, img: ["rack", "barre", "halteres"][m.c.d.length % 3], auteur: clubMoi(), moi: true, aime: false, favoris: 0, fans: [], mois: 0, age: 0, mot: m.mot, sous: `${m.c.d.length} séance${m.c.d.length > 1 ? "s" : ""}` }));
      const par = { moment: (a, b) => b.mois - a.mois, aimes: (a, b) => b.favoris - a.favoris, nouveaux: (a, b) => a.age - b.age,
        /* Une moyenne sur deux avis ne doit pas passer devant cent : chacun part avec dix avis à 4. */
        notes: (a, b) => { const x = p => { const v = this.avis(p.id); return (v.moy * v.n + 40) / (v.n + 10); }; return x(b) - x(a); } }[tri];
      l.push(...miens); l.sort(par);
      if (tri === "favoris") return l.filter(p => p.aime);
      return l;
    },
    /* La moyenne compte sa propre note, tout de suite. */
    avis(id) {
      const e = clubEtat(), mien = e.avis.find(a => a.id === id), [moy, nb, l] = notes[id] || [0, 0, []], n = nb + (mien ? 1 : 0);
      return { n, moy: n ? (moy * nb + (mien ? mien.n : 0)) / n : 0, mien, liste: garde(l.map(([k, note, il, t], i) => ({ id: `${id}-a${i}`, auteur: G[k], n: note, il, t }))) };
    },
    noter(id, n, t) { clubEcrire({ avis: [...clubEtat().avis.filter(a => a.id !== id), ...(n ? [{ id, n, t, d: Date.now() }] : [])] }); },
    ouvrir(id) { const m = clubEtat().miens.find(x => x.id === id), p = progs.find(x => x.id === id); return partageProgramme(m ? m.c : partageCompact({ ...generateProgram(p.params), nom: p.nom })); },
    classement() {
      const moi = clubMaSemaine(), noms = ["Lina", "Théo", "nora.lift", "Bastien", "Maëlle", "Tom_B", "sami.k", "Jade", "Hugo L.", "Anaïs", "Rayan", "Eva", "Paul-É.", "Mina", "Axel", "Zoé B.", "Nils", "Louna", "Idris", "Clara", "Gab", "Manon", "Élio", "Sarah", "Victor", "Nour", "Malo", "Alix", "Ismaël"], j = (new Date().getDay() + 6) % 7 + 1;
      const e = clubEtat(), l = noms.map((nom, k) => ({ nom, visage: k % CLUB_VISAGES, n: Math.round((18 - k * .6) * Math.min(1, j / 5)) })).filter(x => !e.bloques.includes(x.nom));
      if (e.rang) l.push({ ...clubMoi(), nom: e.pseudo || "Toi", n: moi, moi: true });
      l.sort((a, b) => b.n - a.n || (b.moi ? 1 : 0) - (a.moi ? 1 : 0)); return l.map((x, k) => ({ ...x, r: k + 1 }));
    },
    fil() { return [...publies, ...garde(fil)].map(f => ({ ...f, prog: f.prog && progs.find(p => p.id === f.prog), bravos: libres(f.bravos || []) })); },
    /* Le mois en commun : ses propres séances, et celles du groupe (inventées ici). */
    defi() { const d = new Date(), t = getHistory().filter(r => { const x = new Date(r.date); return x.getMonth() === d.getMonth() && x.getFullYear() === d.getFullYear(); }).length;
      return { mois: d.toLocaleDateString("fr-FR", { month: "long" }), but: 12, fait: t, groupe: Math.round(d.getDate() * 7.5) + t, avec: libres([3, 0, 8, 1, 7]) }; },
    publier(o) { publies.unshift({ ...o, id: "moi" + Date.now(), auteur: clubMoi(), il: "à l'instant", moi: true }); },
    retirer(id) { const k = publies.findIndex(x => x.id === id); if (k >= 0) publies.splice(k, 1); clubEcrire({ miens: clubEtat().miens.filter(m => m.id !== id) }); }
  };
})();
const Club = ClubDemo;
const clubOuvert = () => !Club.demo || !Natif.estNatif();
document.documentElement.toggleAttribute("data-sans-club", !clubOuvert());          // attribut : changer de thème réécrit les classes

/* ---------- L'écran ---------- */
const clubVue = { onglet: "programmes", tri: "moment", qui: "tous" };
const clubVisage = (a, cl = "") => `<span class="cl-visage ${cl}">${Number.isInteger(a.visage) || a.visage === "photo" && a.photo ? `<img src="${a.visage === "photo" ? a.photo : clubImg("v" + a.visage)}" alt="" loading="lazy" decoding="async">` : miniPierre(etatPierre(a.carats || 0).etape)}</span>`;
const clubPile = l => `<span class="cl-pile" aria-hidden="true">${l.slice(0, 3).map(a => clubVisage(a)).join("")}</span>`;
const clubQui = a => `<span class="cl-qui">${clubVisage(a)}<span>${esc(a.nom)}</span></span>`;
const clubPlus = (id, nom, moi) => `<button type="button" class="btn-ic cl-plus" data-cl="plus" data-id="${esc(id)}" data-nom="${esc(nom)}"${moi ? " data-moi" : ""} aria-label="${moi ? "Gérer" : "Signaler ou masquer"}"><span aria-hidden="true">···</span></button>`;
const clubMoy = m => m.toFixed(1).replace(".", ",");
const clubEtoiles = n => `<span class="cl-etoiles" role="img" aria-label="${n} sur 5">${[1, 2, 3, 4, 5].map(k => `<i class="${k <= Math.round(n) ? "on" : ""}">${icon("star")}</i>`).join("")}</span>`;
function clubProgHtml(p, une) {
  const v = Club.avis(p.id);
  return `<article class="cl-prog${une ? " cl-une" : ""}"><img class="cl-fond" src="${clubImg(p.img)}" alt="" ${une ? "" : `loading="lazy" `}decoding="async">
    <button type="button" class="cl-corps" data-cl="voir" data-id="${esc(p.id)}">${une ? `<span class="cl-tag">${{ moment: "Le plus aimé ce mois-ci", aimes: "Le plus aimé de tous", notes: "Le mieux noté" }[clubVue.tri]}</span>` : ""}
      <strong>${esc(p.nom)}</strong><span class="cl-sous">${esc(p.sous)}</span>${v.n ? `<span class="cl-note5">${icon("star")} ${clubMoy(v.moy)}<span> (${v.n} avis)</span></span>` : ""}${p.mot && une ? `<span class="cl-mot">${esc(p.mot)}</span>` : ""}
      ${une ? `<span class="cl-fans">${clubPile(p.fans)}<span>${p.favoris} personnes l'ont en favori</span></span>` : clubQui(p.auteur)}</button>
    ${p.moi ? clubPlus(p.id, p.auteur.nom, true) : `<button type="button" class="cl-coeur" data-cl="aimer" data-id="${esc(p.id)}" aria-pressed="${p.aime}" aria-label="${p.aime ? "Retirer des favoris" : "Mettre en favori"}, ${p.favoris} favoris">${icon("heart")}<span>${p.favoris}</span></button>`}
  </article>`;
}
function clubProgrammes() {
  const l = Club.programmes(clubVue.tri), une = ["moment", "aimes", "notes"].includes(clubVue.tri) && l[0] && !l[0].moi;
  /* Une place, juste après le premier, pour un programme récent : sans elle, les anciens resteraient devant pour toujours. */
  if (clubVue.tri === "moment") { const k = l.findIndex((p, i) => i > 1 && p.age <= 7); if (k > 1) l.splice(1, 0, l.splice(k, 1)[0]); }
  return `<div class="cl-tris" role="group" aria-label="Trier">${[["moment", "En ce moment"], ["aimes", "Les plus aimés"], ["notes", "Les mieux notés"], ["nouveaux", "Nouveaux"], ["favoris", "Mes favoris"]].map(([k, n]) =>
      `<button type="button" class="chip${clubVue.tri === k ? " active" : ""}" data-cl="tri" data-k="${k}" aria-pressed="${clubVue.tri === k}">${n}</button>`).join("")}</div>
    ${l.length ? `<div class="cl-grille">${l.map((p, k) => clubProgHtml(p, une && !k)).join("")}</div>` : `<p class="cl-vide">Touche le cœur d'un programme pour le retrouver ici.</p>`}
    <button type="button" class="btn btn-primary cl-large" data-cl="proposer">Proposer un programme</button>`;
}
function clubClassement() {
  const l = Club.classement(), moi = l.find(x => x.moi), fin = 7 - (new Date().getDay() + 6) % 7, haut = 5, e = etatPierre(maPierre().carats);
  const ligne = x => `<li class="cl-rang${x.moi ? " moi" : ""}"><b>${x.r <= 15 ? x.r : ""}</b>${clubVisage(x)}<span>${esc(x.nom)}</span><em>${x.n} ct</em></li>`;
  /* Les cinq premiers, puis soi et la personne juste devant. Passé la 15e place, le rang ne s'écrit plus : il décourage sans aider. */
  const pres = moi && moi.r > haut ? l.filter(x => x.r > haut && x.r >= moi.r - 1 && x.r <= moi.r) : [], devant = moi && moi.r > 1 ? l[moi.r - 2] : null;
  return `<div class="cl-banniere"><img class="cl-fond" src="${clubImg("salle")}" alt="" decoding="async"><div><h2>Groupe ${e.nom}</h2><p>30 personnes de ton niveau. ${fin === 1 ? "Dernier jour" : `Encore ${fin} jours`}, puis les 5 premières montent d'un groupe.</p></div></div>
    <ol class="cl-rangs">${l.slice(0, haut).map(ligne).join("")}${pres.length ? `${pres[0].r > haut + 1 ? `<li class="cl-saut" aria-hidden="true">···</li>` : ""}${pres.map(ligne).join("")}` : ""}</ol>
    ${moi ? `<p class="cl-note">${devant ? `Encore ${devant.n - moi.n + 1} carat${devant.n - moi.n ? "s" : ""} pour passer devant ${esc(devant.nom)}.` : "Tu es en tête de ton groupe."}</p>` : `<p class="cl-note">Tu n'apparais pas dans le classement.</p>`}
    <div class="cl-regle"><p>On compte les carats gagnés depuis lundi : 1 par séance, 1 par progrès, et le bonus de ta série. Chacun repart de zéro la semaine suivante.</p>
      <button type="button" class="btn btn-ghost btn-sm" data-cl="rang">${moi ? "Ne plus y apparaître" : "Rejoindre le classement"}</button></div>`;
}
function clubDefi() {
  const d = Club.defi(), pc = Math.min(100, Math.round(d.fait / d.but * 100));
  return `<section class="cl-defi"><h2>12 séances en ${esc(d.mois)}</h2><p>${d.fait >= d.but ? "C'est fait. Bravo." : d.fait ? `Tu en as fait ${d.fait}.` : "La première compte déjà."} Ensemble, ${d.groupe} ce mois-ci.</p>
    <div class="cl-jauge" role="img" aria-label="${d.fait} séances sur ${d.but}"><i style="width:${pc}%"></i></div>${d.avec.length ? `<span class="cl-fans">${clubPile(d.avec)}<span>${d.avec.slice(0, 2).map(a => esc(a.nom)).join(", ")}${d.avec.length > 2 ? " et d'autres" : ""} ${d.avec.length > 1 ? "le font" : "le fait"} aussi</span></span>` : ""}</section>`;
}
/* Qui a mis « Bravo » : des visages et un nom, comme sur Strava. */
function clubBravos(f, moi) { const l = moi ? [clubMoi(), ...f.bravos] : f.bravos; if (!l.length) return ""; const n = moi ? "Toi" : esc(l[0].nom), r = l.length - 1; return `<span class="cl-fans">${clubPile(l)}<span>${n}${r ? ` et ${r} autre${r > 1 ? "s" : ""}` : ""}</span></span>`; }
function clubPost(f, e) {
  const b = e.bravos.includes(f.id), suit = e.suivis.includes(f.auteur.nom), img = f.src || f.img && clubImg(f.img);
  return `<article class="cl-post"><header>${clubVisage(f.auteur, "grand")}<div><strong>${esc(f.auteur.nom)}</strong><time>${f.il}</time></div>
      ${f.moi ? "" : `<button type="button" class="cl-suivre" data-cl="suivre" data-nom="${esc(f.auteur.nom)}" aria-pressed="${suit}">${suit ? "Suivi" : "Suivre"}</button>`}${clubPlus(f.id, f.auteur.nom, f.moi)}</header>
    ${f.titre && f.type === "seance" ? `<h3>${esc(f.titre)}</h3>` : ""}${f.mot ? `<p>${esc(f.mot)}</p>` : ""}
    ${f.chiffres ? `<dl class="cl-chiffres">${f.chiffres.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}${f.carats ? `<div><dt>Carats</dt><dd class="ct">+${f.carats}</dd></div>` : ""}</dl>` : ""}
    ${img ? `<img class="cl-image" src="${img}" alt="${f.src ? "Photo publiée" : ""}" loading="lazy" decoding="async">` : ""}
    ${f.prog ? `<p>A proposé un programme</p><button type="button" class="cl-carte" data-cl="voir" data-id="${f.prog.id}"><img class="cl-fond" src="${clubImg(f.prog.img)}" alt="" loading="lazy" decoding="async"><strong>${esc(f.prog.nom)}</strong>${icon("chevron-right")}</button>` : ""}
    ${f.type === "palier" ? `<div class="cl-palier">${miniPierre(f.etape)}<p>Sa pierre est maintenant <strong>${f.titre}</strong></p></div>` : ""}
    <footer>${clubBravos(f, b) || "<span></span>"}${f.moi ? "" : `<button type="button" class="btn btn-ghost btn-sm cl-bravo" data-cl="bravo" data-id="${f.id}" aria-pressed="${b}">${icon("thumbs-up")} Bravo</button>`}</footer></article>`;
}
function clubFil() {
  const e = clubEtat(), l = Club.fil().filter(f => clubVue.qui === "tous" || f.moi || e.suivis.includes(f.auteur.nom));
  return `${clubDefi()}
    <div class="cl-barre"><div class="cl-tris" role="group" aria-label="Afficher">${[["tous", "Tout le monde"], ["suivis", "Que je suis"]].map(([k, n]) => `<button type="button" class="chip${clubVue.qui === k ? " active" : ""}" data-cl="qui" data-k="${k}" aria-pressed="${clubVue.qui === k}">${n}</button>`).join("")}</div>
      <button type="button" class="btn btn-primary btn-sm" data-cl="publier">${icon("plus")} Publier</button></div>
    ${l.map(f => clubPost(f, e)).join("") || `<p class="cl-vide">Touche « Suivre » sur une publication pour retrouver la personne ici.</p>`}`;
}
function renderClub() {
  const v = document.getElementById("club-contenu"); if (!v) return;
  const e = clubEtat(), o = clubVue.onglet;
  v.innerHTML = `<div class="cl-tete"><h1 class="display">Le club<span class="accent">.</span></h1>
      <button type="button" class="cl-moi" data-cl="profil" aria-label="Mon profil">${clubVisage(clubMoi())}<span>${esc(e.pseudo || "Mon profil")}</span></button></div>
    <div class="segmented cl-onglets" role="group" aria-label="Le club">${[["programmes", "Programmes"], ["fil", "Fil"], ["classement", "Classement"]].map(([k, n]) => `<button type="button" class="seg${o === k ? " active" : ""}" data-cl="onglet" data-k="${k}" aria-pressed="${o === k}">${n}</button>`).join("")}</div>
    ${Club.demo ? `<p class="cl-demo">Aperçu : ces membres sont inventés, les photos sont des illustrations, et rien n'est envoyé.</p>` : ""}
    <div class="cl-zone">${o === "classement" ? clubClassement() : o === "fil" ? clubFil() : clubProgrammes()}</div>`;
}

/* ---------- Fenêtres : profil, proposer, photo, signaler ---------- */
const clubFeuille = (titre, sous, corps) => { document.getElementById("modal-content").innerHTML = `<div class="modal-header"><div><h2>${titre}</h2>${sous ? `<p class="day-focus">${sous}</p>` : ""}</div></div>${corps}`; openSheet(); };
let clubEnsuite = null;                                                    // ce qu'on voulait faire avant de créer le profil
function clubAvecProfil(suite) { if (clubEtat().pseudo) suite(); else { clubEnsuite = suite; clubProfil(); } }
let clubPortrait = null;                                                   // photo choisie dans la fenêtre, gardée à l'enregistrement
/* Un carré de 192 px, un peu au-dessus du milieu : c'est là que se trouve un visage. Redessiné, donc sans lieu ni date. */
async function clubCarre(file) {
  const b = await photoReduite(file); if (b === file) throw new Error("image illisible");
  const im = await createImageBitmap(b), c = Math.min(im.width, im.height), t = document.createElement("canvas"); t.width = t.height = 192;
  t.getContext("2d").drawImage(im, (im.width - c) / 2, (im.height - c) * .35, c, c, 0, 0, 192, 192); im.close?.(); return t.toDataURL("image/jpeg", .85);
}
function clubProfil() {
  clubPortrait = null; const e = clubEtat(), neuf = !e.pseudo;
  clubFeuille(neuf ? "Rejoindre le club" : "Mon profil", neuf ? "Un pseudo suffit. Pas d'adresse, pas de vrai nom." : "", `<form id="cl-profil">
      <label class="sg-champ">Ton pseudo<input type="text" name="pseudo" maxlength="20" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(e.pseudo)}" placeholder="2 à 20 caractères"></label>
      <fieldset class="cl-choix-visage"><legend>Ton image</legend>${[null, ...Array(CLUB_VISAGES).keys()].map(k => `<label><input type="radio" name="visage" value="${k ?? ""}" aria-label="${k === null ? "Ma pierre" : `Image ${k + 1}`}"${e.visage === k ? " checked" : ""}>${clubVisage({ visage: k, carats: maPierre().carats })}</label>`).join("")}
        <label class="cl-ma-photo" id="cl-ma-photo"${e.photo ? "" : " hidden"}><input type="radio" name="visage" value="photo" aria-label="Ma photo"${e.visage === "photo" ? " checked" : ""}><span class="cl-visage"><img src="${e.photo}" alt=""></span></label>
        <label class="cl-ajout"><input type="file" name="portrait" accept="image/*" aria-label="Choisir une photo"><span class="cl-visage">${icon("camera")}</span></label></fieldset>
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
/* Une publication de séance : un nom et quatre chiffres. Ni charges, ni lieu, ni notes. */
function clubSeance(r) {
  const v = Math.round(r.volume || 0), g = caratsParSeance().get(r.id);
  return { titre: r.nom || "Séance", chiffres: [["Temps", `${Math.max(1, Math.round((r.dureeMs || 0) / 6e4))} min`], ...(v ? [["Volume", v >= 1000 ? `${(v / 1000).toFixed(1).replace(".", ",")} t` : `${v} kg`]] : []), ["Séries", String(r.nbSeries || 0)]], carats: g ? g.carats : 0 };
}
function clubPublier() {
  const r = getHistory().filter(x => x && x.date && x.nbSeries).sort((a, b) => a.date - b.date).at(-1), c = r && clubSeance(r);
  clubFeuille("Publier", "", `<form id="cl-photo">
      ${c ? `<label class="set-row set-check"><span class="set-lab">Ma dernière séance<span class="set-sub">${esc(c.titre)}, ${c.chiffres.map(x => x[0] === "Séries" ? `${x[1]} séries` : x[1]).join(", ")}</span></span><input type="checkbox" name="seance" checked></label>` : ""}
      <label class="cl-choix"><input type="file" name="photo" accept="image/*" class="visually-hidden"><span>${icon("image")} Ajouter une photo</span><img alt="" hidden></label>
      <label class="sg-champ">Un mot<textarea name="mot" rows="2" maxlength="140"></textarea></label>
      <p class="part-etat" id="cl-etat" role="status"></p><button type="submit" class="btn btn-primary cl-large">Publier</button></form>`);
}
function clubActions(id, nom, moi) {
  clubFeuille(moi ? "Ta publication" : "Un problème ?", "", moi ? `<button type="button" class="btn btn-danger-ghost cl-large" data-cl="retirer" data-id="${esc(id)}">Retirer</button>`
    : `<div class="cl-motifs">${["Photo choquante ou nudité", "Insulte ou harcèlement", "Conseil dangereux ou dopage", "Ce contenu n'est pas à cette personne", "Autre chose"].map(m => `<button type="button" data-cl="signaler" data-id="${esc(id)}">${m}${icon("chevron-right")}</button>`).join("")}</div>
      <button type="button" class="btn btn-danger-ghost cl-large" data-cl="bloquer" data-nom="${esc(nom)}">Bloquer ${esc(nom)}</button>`);
}
/* L'aperçu d'un programme du club, suivi de ses avis. */
let clubProg = null;
function clubVoir(id, bas) {
  const r = Club.ouvrir(id); if (!r) return; clubProg = id; partageMontrer(r, "", "Programme du club");
  const v = Club.avis(id), moi = clubEtat().miens.some(m => m.id === id), z = document.getElementById("modal-content");
  const un = (a, c) => `<li><div class="cl-avis-tete">${clubVisage(a.auteur)}<div><strong>${esc(a.auteur.nom)}</strong><span>${clubEtoiles(a.n)}<small>${a.il}</small></span></div>${c}</div>${a.t ? `<p>${esc(a.t)}</p>` : ""}</li>`;
  z.insertAdjacentHTML("beforeend", `<section class="cl-avis" id="cl-avis"><div class="cl-avis-titre"><h3>Avis</h3>${v.n ? `<span>${clubEtoiles(v.moy)} <b>${clubMoy(v.moy)}</b> sur ${v.n} avis</span>` : ""}</div>
    ${moi ? "" : v.mien ? "" : `<button type="button" class="btn btn-ghost cl-large" data-cl="avis" data-id="${esc(id)}">${icon("star")} Donner mon avis</button>`}
    <ul>${v.mien ? un({ auteur: { ...clubMoi(), nom: clubEtat().pseudo || "Toi" }, n: v.mien.n, il: "ton avis", t: v.mien.t }, `<button type="button" class="cl-suivre" data-cl="avis" data-id="${esc(id)}">Modifier</button>`) : ""}${v.liste.map(a => un(a, clubPlus(a.id, a.auteur.nom))).join("")}</ul>
    ${v.n ? "" : `<p class="cl-vide">Pas encore d'avis.</p>`}</section>`);
  if (v.n) z.querySelector(".modal-header .day-focus").insertAdjacentHTML("afterend", `<button type="button" class="cl-vers-avis" data-cl="vers-avis">${icon("star")} ${clubMoy(v.moy)}, ${v.n} avis</button>`);
  if (bas) requestAnimationFrame(() => document.getElementById("cl-avis")?.scrollIntoView({ block: "start" }));
}
function clubAvis(id) {
  const a = Club.avis(id).mien, p = Club.programmes("aimes").find(x => x.id === id); if (!p) return; clubProg = id;
  clubFeuille("Ton avis", esc(p.nom), `<form id="cl-avis-form">
      <fieldset class="cl-noter"><legend>Ta note</legend>${[5, 4, 3, 2, 1].map(k => `<input type="radio" name="n" id="cl-n${k}" value="${k}"${a && a.n === k ? " checked" : ""}><label for="cl-n${k}">${icon("star")}<span class="visually-hidden">${k} sur 5</span></label>`).join("")}</fieldset>
      <label class="sg-champ">Un commentaire, si tu veux<textarea name="t" rows="3" maxlength="300" placeholder="Ce qui t'a plu, ce que tu as changé…">${a ? esc(a.t) : ""}</textarea></label>
      <p class="part-etat" id="cl-etat" role="status"></p><button type="submit" class="btn btn-primary cl-large">Publier</button></form>
      <div class="cr-bas"><button type="button" class="btn btn-ghost btn-sm" data-cl="voir" data-id="${esc(id)}">Annuler</button>${a ? `<button type="button" class="btn btn-ghost btn-sm" data-cl="avis-retirer">Supprimer mon avis</button>` : ""}</div>`);
}
const clubFini = msg => { closeSheet(); renderClub(); toast(msg, 3500); };

document.addEventListener("click", e => {
  const x = e.target.closest && e.target.closest("[data-cl]"); if (!x) return;
  const act = x.dataset.cl, id = x.dataset.id;
  if (act === "onglet") { clubVue.onglet = x.dataset.k; renderClub(); document.querySelector(`[data-cl="onglet"][data-k="${x.dataset.k}"]`).focus({ preventScroll: true }); }
  else if (act === "tri") { clubVue.tri = x.dataset.k; renderClub(); document.querySelector(`[data-cl="tri"][data-k="${x.dataset.k}"]`).focus({ preventScroll: true }); }
  else if (act === "voir") clubVoir(id);
  else if (act === "vers-avis") document.getElementById("cl-avis").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  else if (act === "avis") clubAvecProfil(() => clubAvis(id));
  else if (act === "avis-retirer") { Club.noter(clubProg, 0); renderClub(); clubVoir(clubProg, true); toast("Avis supprimé.", 2500); }
  else if (act === "aimer") { const on = clubBascule("favoris", id); haptique(on ? "succes" : "selection"); renderClub(); document.querySelector(`.cl-coeur[data-id="${id}"]`)?.focus({ preventScroll: true }); }
  else if (act === "bravo") { clubBascule("bravos", id); haptique("leger"); renderClub(); document.querySelector(`.cl-bravo[data-id="${id}"]`)?.focus({ preventScroll: true }); }
  else if (act === "profil") clubProfil();
  else if (act === "proposer") clubAvecProfil(clubProposer);
  else if (act === "publier") clubAvecProfil(clubPublier);
  else if (act === "qui") { clubVue.qui = x.dataset.k; renderClub(); document.querySelector(`[data-cl="qui"][data-k="${x.dataset.k}"]`).focus({ preventScroll: true }); }
  else if (act === "suivre") { const nom = x.dataset.nom, k = [...document.querySelectorAll(".cl-suivre")].indexOf(x); clubBascule("suivis", nom); haptique("selection"); renderClub(); document.querySelectorAll(".cl-suivre")[k]?.focus({ preventScroll: true }); }
  else if (act === "rang") { clubEcrire({ rang: !clubEtat().rang }); renderClub(); }
  else if (act === "plus") clubActions(id, x.dataset.nom, x.hasAttribute("data-moi"));
  else if (act === "signaler") { clubBascule("masques", id); clubFini("Merci. Ce contenu est masqué pour toi."); }
  else if (act === "bloquer") { clubBascule("bloques", x.dataset.nom); clubFini(`Tu ne verras plus ${x.dataset.nom}.`); }
  else if (act === "retirer") { Club.retirer(id); clubFini("Retiré."); }
  else if (act === "quitter") { if (confirm("Supprimer ton profil du club ? Tes programmes proposés, tes avis, tes favoris et tes photos publiées seront retirés. Tes séances ne bougent pas.")) { Club.fil().filter(f => f.moi).forEach(f => Club.retirer(f.id)); localStorage.removeItem(CLUB_CLE); clubFini("Ton profil est supprimé."); } }
});
document.getElementById("modal-content").addEventListener("change", async e => {
  if (e.target.matches('#cl-profil [name="portrait"]')) {
    const f = e.target.files[0], z = document.getElementById("cl-ma-photo"), dit = document.getElementById("cl-etat"); e.target.value = ""; if (!f) return;
    try { const s = await clubCarre(f); if (!z.isConnected) return; clubPortrait = s; z.hidden = false; z.querySelector("img").src = s; z.querySelector("input").checked = true; dit.textContent = ""; } catch { dit.textContent = "Cette image n'a pas pu être lue."; }
    return;
  }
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
    clubEcrire({ pseudo: p, photo: clubPortrait ?? clubEtat().photo, visage: f.visage.value === "" ? null : f.visage.value === "photo" ? "photo" : Number(f.visage.value), rang: f.rang.checked, prive: f.prive.checked });
    const suite = clubEnsuite; clubEnsuite = null; renderClub(); if (neuf && suite) suite(); else clubFini(neuf ? `Bienvenue, ${p}.` : "Profil enregistré.");
  } else if (f.id === "cl-avis-form") {
    e.preventDefault(); const n = Number(f.elements.n.value); if (!n) { dit("Choisis une note, de 1 à 5 étoiles."); return; }
    Club.noter(clubProg, n, partTexte(f.elements.t.value, 300)); haptique("succes"); renderClub(); clubVoir(clubProg, true); toast("Merci pour ton avis.", 2500);
  } else if (f.id === "cl-proposer") {
    e.preventDefault(); const p = getPrograms().find(x => x.id === f.prog.value); if (!p) return;
    clubEcrire({ miens: [...clubEtat().miens, { id: "m" + Date.now(), c: partageCompact(p), mot: partTexte(f.mot.value, 140) }] }); clubVue.onglet = "programmes"; clubVue.tri = "nouveaux"; clubFini("Programme proposé.");
  } else if (f.id === "cl-photo") {
    e.preventDefault(); const src = f.querySelector("img").src, photo = /^data:image\/jpeg/.test(src), avec = f.seance && f.seance.checked, mot = partTexte(f.mot.value, 140);
    if (!photo && !avec) { dit("Ajoute une photo" + (f.seance ? " ou ta séance." : ".")); return; }
    const r = avec && getHistory().filter(x => x && x.date && x.nbSeries).sort((a, b) => a.date - b.date).at(-1);
    Club.publier({ ...(r ? clubSeance(r) : {}), type: r ? "seance" : "photo", src: photo ? src : undefined, mot }); clubVue.onglet = "fil"; clubVue.qui = "tous"; clubFini("Publié.");
  }
});
new MutationObserver(() => { const v = document.getElementById("view-club"); if (v.classList.contains("active")) renderClub(); }).observe(document.getElementById("view-club"), { attributes: true, attributeFilter: ["class"] });
