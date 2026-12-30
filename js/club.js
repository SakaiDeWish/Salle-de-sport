/* =========================================================
   Ciselé — le Club : les programmes des autres, le classement de la semaine, le fil.
   Choix de fond (docs/club.md) :
     · les programmes d'abord, en rangées qui défilent : la phrase « Je veux… » règle la première, les autres vont par catégorie,
       celle de son objectif en tête ; chaque proposition dit pourquoi, sans pourcentage inventé ; rien ne défile tout seul ;
     · ils servent même seul ; les plus mis en favori passent devant, une place reste aux nouveaux ;
     · le classement s'ouvre sur ses amis ; dans un groupe de 30 du même niveau, on n'y montre jamais
       les derniers, et on peut ne pas y être ;
     · les programmes se feuillettent en grandes images (façon Nike Training Club) ; le fil montre des séances avec image,
       chiffres et visages de ceux qui ont mis « Bravo » (façon Strava), sans classement des bravos ni commentaires au départ ;
     · tout contenu se signale, toute personne se bloque ; 15 ans minimum pour publier.
   Les personnes (classement, profils, séances à refaire) : js/club-gens.js.
   Deux sources aux mêmes fonctions : ClubVrai (js/club-serveur.js), quand on est connecté et que serveur/club.sql est installé ;
   sinon ClubDemo, avec des personnes inventées, et l'écran le dit. Dans l'app native, l'aperçu reste caché.
   Photos : images/club (origine et licence dans SOURCES.md) ; aucun visage reconnaissable, et du matériel pour les images de profil.
   `gymcoach.club` : { pseudo, visage: 0 à 7, "photo" ou null (la pierre), photo: la sienne en 192 px, rang: au classement, prive, salle: où l'on s'entraîne, voit: { records, programme, salle } : "amis" au départ, "tous" ou "personne", favoris, bravos, suivis, masques, bloques, miens,
                     avis: [{ id du programme, n: 1 à 5, t: commentaire, d: date }], un seul par programme }
   ========================================================= */
const CLUB_BUTS = { masse: "prise de muscle", force: "force", forme: "remise en forme" };
const CLUB_CLE = "gymcoach.club", CLUB_VISAGES = 8;
const clubPhotoOk = s => typeof s === "string" && s.length < 2e5 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);
const clubPlat = t => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const clubMemeSalle = (a, b) => { const x = t => clubPlat(t || "").replace(/[^a-z0-9]+/g, " ").trim(); return !!x(a) && x(a) === x(b); };
/* La même adresse OpenStreetMap, ou le même nom complet. */
const clubChezMoi = m => { const s = typeof salleFavorite === "function" && salleFavorite(); return !!m.salle && (!!(m.osm && s && s.osm === m.osm) || clubMemeSalle(m.salle, clubEtat().salle)); };
const clubForce = s => s.p ? s.p * (1 + s.r / 30) : s.r;                    // charge et répétitions en un seul nombre, comme les records de l'app
const CLUB_VOIT = [["amis", "Mes amis"], ["tous", "Tout le monde"], ["personne", "Personne"]];
const clubImg = n => `images/club/${!/^v\d/.test(n) && document.documentElement.classList.contains("theme-epure") ? "clair/" : ""}${n}.webp`;      // thèmes clairs : photos de jour
const clubEtat = () => Club.demo ? clubIci() : Club.etat(clubIci());
const clubIci = () => { const o = loadJSON(CLUB_CLE, null) || {}, l = v => Array.isArray(v) ? v : [];
  return { pseudo: typeof o.pseudo === "string" ? o.pseudo : "", photo: clubPhotoOk(o.photo) ? o.photo : "", visage: Number.isInteger(o.visage) && o.visage >= 0 && o.visage < CLUB_VISAGES || o.visage === "photo" && clubPhotoOk(o.photo) ? o.visage : null, rang: o.rang !== false, prive: !!o.prive, salle: typeof o.salle === "string" ? o.salle.slice(0, 60) : "", voit: Object.fromEntries(["records", "programme", "salle"].map(k => [k, o.voit && ["tous", "personne"].includes(o.voit[k]) ? o.voit[k] : "amis"])), suivis: l(o.suivis), attente: [], favoris: l(o.favoris), bravos: l(o.bravos), masques: l(o.masques), bloques: l(o.bloques), miens: l(o.miens).filter(m => m && m.c), avis: l(o.avis).filter(a => a && typeof a.id === "string" && a.n >= 1 && a.n <= 5) }; };
const clubEcrire = o => Club.demo ? saveJSON(CLUB_CLE, { ...clubIci(), ...o }) : Club.ecrire(o);
const clubBascule = (cle, id) => { if (!Club.demo) return Club.bascule(cle, id); const l = clubEtat()[cle], y = l.includes(id); clubEcrire({ [cle]: y ? l.filter(x => x !== id) : [...l, id] }); return !y; };
/* Carats gagnés depuis lundi. */
function clubMaSemaine() { const lundi = weekKey(Date.now()), h = new Map(getHistory().map(r => [r.id, r.date])); let n = 0; for (const [id, g] of caratsParSeance()) if ((h.get(id) || 0) >= lundi) n += g.carats; return n; }

/* Un classement : ses voisins, puis soi, du premier au dernier. */
function clubClasser(gens, qui, quoi, voisin, semaine) {
  const e = clubEtat(), avec = { amis: clubAmi, salle: clubChezMoi, niveau: voisin }[qui], exo = quoi !== "semaine" && quoi !== "mois";
  const val = m => quoi === "semaine" ? { n: semaine(m) } : quoi === "mois" ? { n: m.mois } : m.records && m.records[quoi] ? { s: m.records[quoi], n: clubForce(m.records[quoi]) } : null;
  const l = gens.filter(avec).map(m => { const v = val(m); return v && { nom: m.nom, visage: m.visage, photo: m.photo, carats: m.carats, ...v }; }).filter(Boolean), mien = exo && clubMesRecords()[quoi];
  if (e.rang && (!exo || mien)) l.push({ ...clubMoi(), nom: e.pseudo || "Toi", moi: true, ...(exo ? { s: mien, n: clubForce(mien) } : { n: quoi === "mois" ? Club.defi().fait : clubMaSemaine() }) });
  l.sort((a, b) => b.n - a.n || (b.moi ? 1 : 0) - (a.moi ? 1 : 0)); return l.map((x, k) => ({ ...x, r: k + 1 }));
}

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
    P("d6", "rack", "Reprise en douceur", 8, { objectif: "forme", niveau: "debutant", jours: 2 }, 9, 9, 3, "Deux séances pour retrouver l'habitude."),
    P("d7", "tapis", "Rien que le corps", 1, { objectif: "forme", niveau: "debutant", jours: 3, materiel: "corps" }, 203, 52, 80, "Un tapis et un peu de place."),
    P("d8", "disques", "Fort en cinq jours", 9, { objectif: "force", niveau: "avance", jours: 5 }, 131, 24, 190, "Pour qui dort bien et mange assez."),
    P("d9", "cordes", "Trente minutes, terminé", 4, { objectif: "masse", niveau: "debutant", jours: 3, duree: 30 }, 226, 97, 26, "Avant le travail, ou à la pause."),
    P("d10", "soir", "Jambes d'abord", 7, { objectif: "masse", niveau: "intermediaire", jours: 4, priorite: "quadriceps" }, 119, 33, 75, "Deux séances de jambes, pas une de moins."),
    P("d11", "course", "Courir sans se blesser", 0, { objectif: "forme", niveau: "intermediaire", jours: 2, priorite: "ischios-fessiers" }, 98, 40, 18, "Deux séances à côté de la course."),
    P("d12", "garage", "Le garage", 3, { objectif: "force", niveau: "intermediaire", jours: 3 }, 142, 21, 160, "Une barre, un banc, trois mouvements."),
    P("d13", "epaule", "Épaules solides", 5, { objectif: "masse", niveau: "intermediaire", jours: 4, priorite: "epaules" }, 176, 45, 50, "Beaucoup de tirages, pour des épaules qui tiennent."),
    P("d14", "aube", "Le corps avant le café", 8, { objectif: "forme", niveau: "debutant", jours: 2, materiel: "corps", duree: 30 }, 61, 38, 9, "Deux matins par semaine, chez soi.")];
  const fil = [
    { id: "f1", auteur: G[3], il: "il y a 2 h", type: "seance", titre: "Bas du corps", img: "squat", chiffres: [["Temps", "58 min"], ["Volume", "7,4 t"], ["Séries", "18"]], carats: 2, exos: [{ id: "squat-barre", n: 5, r: 5, p: 92.5 }, { id: "presse-a-cuisses", n: 4, r: 8, p: 90 }, { id: "leg-extension", n: 4, r: 12, p: 25 }, { id: "leg-curl", n: 5, r: 10, p: 20 }], mot: "Enfin plus de 90 kg au squat, cinq fois cinq.", bravos: [0, 7, 4, 9] },
    { id: "f2", auteur: G[8], il: "il y a 5 h", type: "programme", prog: "d6", bravos: [2, 5] },
    { id: "f3", auteur: G[0], il: "hier", type: "palier", titre: "Taillée", etape: 2, bravos: [1, 3, 5, 6, 8] },
    { id: "f4", auteur: G[1], il: "hier", type: "seance", titre: "Haut du corps", img: "mains", chiffres: [["Temps", "44 min"], ["Volume", "5,1 t"], ["Séries", "15"]], carats: 3, exos: [{ id: "developpe-couche-barre", n: 4, r: 8, p: 60 }, { id: "rowing-barre", n: 4, r: 10, p: 45 }, { id: "developpe-militaire", n: 3, r: 8, p: 30 }, { id: "curl-barre", n: 4, r: 11, p: 15 }], mot: "", bravos: [3, 9, 0] },
    { id: "f5", auteur: G[7], il: "il y a 2 jours", type: "seance", titre: "Soulevé de terre", img: "sol", chiffres: [["Temps", "39 min"], ["Volume", "3,8 t"], ["Séries", "14"]], carats: 1, exos: [{ id: "souleve-de-terre", n: 5, r: 3, p: 130 }, { id: "rowing-barre", n: 5, r: 6, p: 45 }, { id: "leg-curl", n: 4, r: 10, p: 12.5 }], mot: "Avec Camille et Salomé, ça passe plus vite.", bravos: [8, 5] }];
  /* Toutes les personnes de l'aperçu : but, rythme, et si elles te suivent. L'auteur d'un programme a le but et le rythme de son programme. */
  const NOMS = ["Lina", "Théo", "nora.lift", "Bastien", "Maëlle", "Tom_B", "sami.k", "Jade", "Hugo L.", "Anaïs", "Rayan", "Eva", "Paul-É.", "Mina", "Axel", "Zoé B.", "Nils", "Louna", "Idris", "Clara", "Gab", "Manon", "Élio", "Sarah", "Victor", "Nour", "Malo", "Alix", "Ismaël"];
  const M = [...G, ...NOMS.filter(n => !G.some(g => g.nom === n)).map((nom, k) => ({ nom, carats: 40 + k * 73 % 560, visage: (k + 3) % CLUB_VISAGES }))];
  M.forEach((m, k) => { const p = progs.find(x => x.auteur === m); Object.assign(m, { but: p ? p.params.objectif : ["masse", "forme", "force"][k % 3], jours: p ? p.params.jours : 2 + k % 4, teSuit: k % 4 === 0, abonnes: 12 + k * 37 % 210, suit: 8 + k * 23 % 90 }); });
  const plat = clubPlat;
  /* Leur salle, leur régularité, le programme suivi et leurs meilleures séries : inventés, mais cohérents entre eux (qui a plus de carats soulève plus lourd). */
  const SALLES = ["Le Hangar, Lyon", "Salle du Canal, Paris", "Atelier Fonte, Nantes", "La Grange, Lille"];
  const MAX = { "squat-barre": 115, "developpe-couche-barre": 85, "souleve-de-terre": 145, "developpe-militaire": 52, "rowing-barre": 82, "hip-thrust": 135, "presse-a-cuisses": 190, "souleve-terre-roumain": 115, "tirage-vertical": 75, "leg-extension": 65, "leg-curl": 50, "curl-barre": 42, "tractions": 8, "dips-pectoraux": 12 }, CORPS = ["tractions", "dips-pectoraux"];
  const SEANCES = [["Haut du corps", ["developpe-couche-barre", "rowing-barre", "developpe-militaire", "tirage-vertical"]], ["Bas du corps", ["squat-barre", "presse-a-cuisses", "leg-curl", "leg-extension"]], ["Corps entier", ["squat-barre", "developpe-couche-barre", "rowing-barre"]], ["Dos et biceps", ["tractions", "rowing-barre", "tirage-vertical", "curl-barre"]], ["Pectoraux et épaules", ["developpe-couche-barre", "developpe-militaire", "dips-pectoraux"]]];
  const rond = (id, x) => Math.max(["squat-barre", "developpe-couche-barre", "souleve-de-terre", "rowing-barre", "hip-thrust", "souleve-terre-roumain"].includes(id) ? 20 : 10, Math.round(x / 2.5) * 2.5);
  const faites = (m, l) => l.map((id, i) => { const rec = m.records[id], r = [5, 8, 10, 12][i]; return { id, n: 4, r: rec.p ? r : Math.max(3, Math.round(rec.r * .7)), p: rec.p ? rond(id, clubForce(rec) * .84 / (1 + r / 30)) : 0 }; });
  M.forEach((m, k) => {
    const f = .55 + .75 * Math.sqrt(m.carats / 1300), jour = new Date().getDate(), pr = progs.find(x => x.auteur === m) || (k % 5 !== 2 && progs.find(x => x.params.objectif === m.but && x.params.jours === m.jours));
    const records = Object.fromEntries(Object.entries(MAX).map(([id, b], i) => { const v = b * f * (1 + ((k * 31 + i * 17) % 25 - 12) / 100), r = [3, 5, 6, 8][(k + i) % 4]; return [id, CORPS.includes(id) ? { p: 0, r: Math.max(1, Math.round(v)) } : { p: rond(id, v / (1 + r / 30)), r }]; }));
    Object.assign(m, { records, salle: k % 6 === 5 ? "" : SALLES[k * 3 % 4], prog: pr ? pr.id : null, semaines: 1 + Math.min(Math.round(m.carats / 18), k * 5 % 23 + 2), mois: Math.max(1, Math.round(m.jours * jour / 7 * (.75 + k % 3 * .12))), voit: { records: k % 5 !== 3, programme: k % 7 !== 6, salle: k % 3 !== 2 } });
  });
  /* Une séance publiée ne peut pas dépasser le record de la même personne. */
  fil.forEach(f => (f.exos || []).forEach(x => { const o = f.auteur.records, s = { p: x.p, r: x.r }; if (clubForce(s) >= clubForce(o[x.id])) o[x.id] = s; }));
  /* Ce qu'une personne a réservé à ses amis ne sort pas d'ici. */
  const vue = m => { const ami = clubAmi(m), v = k => ami || m.voit[k]; return { ...m, records: v("records") ? m.records : null, salle: v("salle") ? m.salle : "", prog: v("programme") ? m.prog : null }; };
  /* Notes : [moyenne, nombre] et les commentaires (qui, note, quand, texte). */
  const notes = {
    d1: [4.7, 96, [[9, 5, "il y a 3 jours", "Mon squat a repris après des mois au même poids."], [1, 4, "il y a 2 semaines", "Très bien, mais compte une bonne heure par séance."], [6, 5, "il y a 1 mois", ""]]],
    d2: [4.8, 121, [[8, 5, "hier", "Parfait pour reprendre. Trois séances, et je n'en rate aucune."], [4, 5, "il y a 6 jours", "Simple à suivre, même sans expérience."], [6, 4, "il y a 3 semaines", "J'ai ajouté des mollets, le reste me va."]]],
    d3: [4.5, 58, [[1, 5, "il y a 4 jours", "45 minutes pour de vrai."], [5, 4, "il y a 2 semaines", ""]]],
    d4: [4.2, 41, [[9, 4, "il y a 1 semaine", "Efficace, mais cinq jours c'est beaucoup."], [3, 5, "il y a 1 mois", "Enfin des tractions propres."]]],
    d5: [4.6, 37, [[8, 5, "il y a 5 jours", "Je le fais dans mon salon."], [0, 4, "il y a 3 semaines", "Il faut vite des haltères plus lourds."]]],
    d6: [5, 2, [[2, 5, "hier", "Idéal après une pause."]]],
    d7: [4.6, 49, [[2, 5, "il y a 2 jours", "Fait en vacances, dans une chambre d'hôtel."]]], d8: [4.4, 27, [[3, 4, "il y a 3 semaines", "Exigeant."]]], d9: [4.7, 63, [[8, 5, "il y a 4 jours", "Je tiens enfin le rythme."], [0, 4, "il y a 2 semaines", ""]]],
    d10: [4.3, 22, []], d11: [4.5, 19, [[6, 5, "il y a 1 semaine", "Mes genoux disent merci."]]], d12: [4.6, 31, [[9, 5, "il y a 1 mois", "Tout ce qu'il faut, rien de trop."]]], d13: [4.5, 34, [[2, 4, "il y a 5 jours", "Les épaules brûlent, dans le bon sens."]]], d14: [4.8, 11, []] };
  const garde = l => { const e = clubEtat(); return l.filter(x => !e.masques.includes(x.id) && !e.masques.includes("@" + x.auteur.nom) && !e.bloques.includes(x.auteur.nom)); };
  const libres = l => { const x = clubEtat().bloques; return l.map(k => G[k]).filter(g => !x.includes(g.nom)); };       // sans les personnes bloquées
  const publies = [];                                                      // publications pendant l'aperçu : en mémoire, jamais enregistrées
  return {
    demo: true,
    /* Les programmes de l'app, sans personne inventée : le vrai club les signe Ciselé. */
    maison() { return progs.map(p => ({ id: p.id, img: p.img, nom: p.nom, mot: p.id === "d2" ? "Trois séances, tous les muscles à chaque fois." : p.mot, params: p.params, sous: `${p.params.jours} séances, ${CLUB_BUTS[p.params.objectif]}`, but: p.params.objectif, jours: p.params.jours, lieu: p.params.materiel, niveau: p.params.niveau, duree: p.params.duree || 0 })).concat(connusClub()); },
    programmes(tri) {
      const e = clubEtat(), l = garde(progs).map(p => ({ ...p, moi: false, aime: e.favoris.includes(p.id), favoris: p.favoris + (e.favoris.includes(p.id) ? 1 : 0), fans: libres([0, 1, 2].map(k => (p.favoris + k * 3) % G.length)), sous: `${p.params.jours} séances, ${CLUB_BUTS[p.params.objectif]}`,
        but: p.params.objectif, jours: p.params.jours, lieu: p.params.materiel, niveau: p.params.niveau, duree: p.params.duree || 0 }));
      const miens = e.miens.map(m => ({ id: m.id, nom: m.c.n, img: ["rack", "barre", "halteres"][m.c.d.length % 3], auteur: clubMoi(), moi: true, aime: false, favoris: 0, fans: [], mois: 0, age: 0, but: m.but || "", jours: m.c.d.length, lieu: "", niveau: "", duree: 0, mot: m.mot, sous: `${m.c.d.length} séance${m.c.d.length > 1 ? "s" : ""}` }));
      const par = { moment: (a, b) => b.mois - a.mois, aimes: (a, b) => b.favoris - a.favoris, nouveaux: (a, b) => a.age - b.age,
        /* Une moyenne sur deux avis ne doit pas passer devant cent : chacun part avec dix avis à 4. */
        notes: (a, b) => { const x = p => { const v = this.avis(p.id); return (v.moy * v.n + 40) / (v.n + 10); }; return x(b) - x(a); } }[tri];
      l.push(...garde(connusClub().map(p => ({ ...p, params: {}, auteur: CONNUS_NOM, moi: false, aime: e.favoris.includes(p.id), favoris: e.favoris.includes(p.id) ? 1 : 0, fans: [], mois: 0, age: 999 }))), ...miens); l.sort(par);
      if (tri === "favoris") return l.filter(p => p.aime);
      return l;
    },
    /* La moyenne compte sa propre note, tout de suite. */
    avis(id) {
      const e = clubEtat(), mien = e.avis.find(a => a.id === id), [moy, nb, l] = notes[id] || [0, 0, []], n = nb + (mien ? 1 : 0);
      return { n, moy: n ? (moy * nb + (mien ? mien.n : 0)) / n : 0, mien, liste: garde(l.map(([k, note, il, t], i) => ({ id: `${id}-a${i}`, auteur: G[k], n: note, il, t }))) };
    },
    noter(id, n, t) { clubEcrire({ avis: [...clubEtat().avis.filter(a => a.id !== id), ...(n ? [{ id, n, t, d: Date.now() }] : [])] }); },
    ouvrir(id) { if (connuDe(id)) return connuOuvre(id); const m = clubEtat().miens.find(x => x.id === id), p = progs.find(x => x.id === id); return partageProgramme(m ? m.c : partageCompact({ ...generateProgram(p.params), nom: p.nom })); },
    /* Les personnes : ni celles qu'on a bloquées, ni celles qu'on a signalées. */
    membres() { const e = clubEtat(); return M.filter(m => !e.bloques.includes(m.nom) && !e.masques.includes("@" + m.nom)).map(vue); },
    membre(nom) {
      const m = this.membres().find(x => x.nom === nom); if (!m) return null; const k = M.findIndex(x => x.nom === nom), n = clubEtat().suivis.includes(nom) ? 1 : 0;
      const vues = this.fil().filter(f => f.auteur.nom === nom && f.type === "seance").map(f => ({ titre: f.titre, il: f.il, chiffres: f.chiffres, exos: f.exos })), quand = ["il y a 3 jours", "il y a 5 jours", "il y a 1 semaine"];
      const sans = l => m.records ? l : l.map(x => ({ ...x, p: 0 }));
      for (let i = 0; vues.length < 3; i++) { const s = SEANCES[(k + i) % SEANCES.length], exos = faites(M[k], s[1]); vues.push({ titre: s[0], il: quand[i], chiffres: [["Temps", `${34 + (k * 7 + i * 11) % 32} min`], ["Séries", String(exos.reduce((t, x) => t + x.n, 0))]], exos }); }
      return { ...m, abonnes: m.abonnes + n, seances: vues.map(x => ({ ...x, exos: sans(x.exos) })), programmes: this.programmes("aimes").filter(p => !p.moi && p.auteur.nom === nom), suitProg: m.prog && this.programmes("aimes").find(p => p.id === m.prog) || null };
    },
    salles() { return SALLES; },
    /* Par pseudo, sans tenir compte des accents ni des majuscules : les pseudos qui commencent ainsi d'abord. */
    chercher(t) { const q = plat(t); return q ? this.membres().filter(m => plat(m.nom).includes(q) || q.length > 2 && plat(m.salle).includes(q)).map(m => plat(m.nom).includes(q) ? m : { ...m, raison: esc(m.salle) }).sort((a, b) => plat(b.nom).startsWith(q) - plat(a.nom).startsWith(q) || plat(a.nom).localeCompare(plat(b.nom))) : []; },
    /* Qui suivre : la raison est toujours dite, et jamais inventée quand l'app ne sait rien de toi. */
    decouvrir() {
      const e = clubEtat(), p = loadJSON(STORAGE_KEYS.profil, null) || {}, mien = maPierre().etape;
      return this.membres().filter(m => !e.suivis.includes(m.nom)).map(m => {
        const la = clubChezMoi(m), but = !!p.objectif && m.but === p.objectif, jours = !!p.jours && m.jours === Number(p.jours), pierre = etatPierre(m.carats).etape === mien;
        return { ...m, n: (la ? 6 : 0) + (m.teSuit ? 4 : 0) + (but ? 3 : 0) + (jours ? 2 : 0) + (pierre ? 1 : 0), raison: la ? "S'entraîne dans ta salle" : m.teSuit ? "Te suit déjà" : but && jours ? "Même objectif et même rythme que toi" : but ? "Même objectif que toi" : jours ? "Même rythme que toi" : pierre ? "Une pierre proche de la tienne" : "" };
      }).sort((a, b) => b.n - a.n).slice(0, 8);
    },
    pris(nom) { const q = plat(nom); return M.some(m => plat(m.nom) === q); },
    /* Avec qui : amis, salle ou niveau (30 personnes). Sur quoi : les carats de la semaine, les séances du mois, ou un exercice. */
    classement(qui = "niveau", quoi = "semaine") {
      const j = (new Date().getDay() + 6) % 7 + 1; return clubClasser(this.membres(), qui, quoi, m => NOMS.includes(m.nom), m => Math.round((NOMS.includes(m.nom) ? 18 - NOMS.indexOf(m.nom) * .6 : 4 + m.carats % 9) * Math.min(1, j / 5)));
    },
    fil() { return [...publies, ...garde(fil)].map(f => ({ ...f, prog: f.prog && progs.find(p => p.id === f.prog), bravos: libres(f.bravos || []) })); },
    /* Le mois en commun : ses propres séances, et celles du groupe (inventées ici). */
    defi() { const d = new Date(), t = getHistory().filter(r => { const x = new Date(r.date); return x.getMonth() === d.getMonth() && x.getFullYear() === d.getFullYear(); }).length;
      return { mois: d.toLocaleDateString("fr-FR", { month: "long" }), but: 12, fait: t, groupe: Math.round(d.getDate() * 7.5) + t, avec: libres([3, 0, 8, 1, 7]) }; },
    publier(o) { publies.unshift({ ...o, id: "moi" + Date.now(), auteur: clubMoi(), il: "à l'instant", moi: true }); },
    retirer(id) { const k = publies.findIndex(x => x.id === id); if (k >= 0) publies.splice(k, 1); clubEcrire({ miens: clubEtat().miens.filter(m => m.id !== id) }); }
  };
})();
let Club = ClubDemo;                                                       // js/club-serveur.js le remplace par le vrai quand il répond
/* Dans l'app de l'App Store, pas de membres inventés : sans compte, l'onglet montre une porte d'entrée (clubPorte). */
const clubFerme = () => Club.demo && Natif.estNatif();
const clubOuvert = () => !clubFerme() || (typeof comptePossible === "function" && comptePossible());
document.documentElement.toggleAttribute("data-sans-club", !clubOuvert());          // attribut : changer de thème réécrit les classes

/* ---------- L'écran ---------- */
const clubVue = { onglet: "programmes", tri: "moment", qui: "tous", cherche: "", cat: null, envie: null, rangs: {}, haut: 0, ys: {} };
const clubVisage = (a, cl = "") => `<span class="cl-visage ${cl}">${Number.isInteger(a.visage) || a.visage === "photo" && a.photo ? `<img src="${a.visage === "photo" ? a.photo : clubImg("v" + a.visage)}" alt="" loading="lazy" decoding="async">` : miniPierre(etatPierre(a.carats || 0).etape)}</span>`;
const clubPile = l => `<span class="cl-pile" aria-hidden="true">${l.slice(0, 3).map(a => clubVisage(a)).join("")}</span>`;
const clubQui = a => `<span class="cl-qui">${clubVisage(a)}<span>${esc(a.nom)}</span></span>`;
const clubPlus = (id, nom, moi) => `<button type="button" class="btn-ic cl-plus" data-cl="plus" aria-haspopup="menu" data-id="${esc(id)}" data-nom="${esc(nom)}"${moi ? " data-moi" : ""} aria-label="${moi ? "Gérer" : "Signaler ou masquer"}"><span aria-hidden="true">···</span></button>`;
const clubMoy = m => m.toFixed(1).replace(".", ",");
const clubEtoiles = n => `<span class="cl-etoiles" role="img" aria-label="${n} sur 5">${[1, 2, 3, 4, 5].map(k => `<i class="${k <= Math.round(n) ? "on" : ""}">${icon("star")}</i>`).join("")}</span>`;
function clubProgHtml(p, une) {
  const v = Club.avis(p.id);
  return `<article class="cl-prog${une ? " cl-une" : ""}"><img class="cl-fond" src="${clubImg(p.img)}" alt="" ${une ? "" : `loading="lazy" `}decoding="async">${p.sigle ? `<b class="cl-sigle">${esc(p.sigle)}</b>` : ""}
    <button type="button" class="cl-corps" data-cl="voir" data-id="${esc(p.id)}">${une && p.favoris && !p.connu ? `<span class="cl-tag">${{ moment: "Le plus aimé ce mois-ci", aimes: "Le plus aimé de tous", notes: "Le mieux noté" }[clubVue.tri]}</span>` : ""}
      <strong>${esc(p.nom)}</strong><span class="cl-sous">${esc(p.sous)}</span>${v.n ? `<span class="cl-note5">${icon("star")} ${clubMoy(v.moy)}<span> (${v.n} avis)</span></span>` : ""}${p.mot && une ? `<span class="cl-mot">${esc(p.mot)}</span>` : ""}
      ${une ? `${p.favoris ? `<span class="cl-fans">${clubPile(p.fans)}<span>${p.favoris > 1 ? `${p.favoris} personnes l'ont` : "1 personne l'a"} en favori</span></span>` : ""}` : clubQui(p.auteur)}</button>
    ${p.moi ? clubPlus(p.id, p.auteur.nom, true) : clubCoeur(p)}
  </article>`;
}
/* ---------- Trouver un programme : la phrase, puis les rangées ---------- */
const CLUB_ENVIES = {
  but: [["masse", "prendre du muscle"], ["force", "devenir plus fort"], ["forme", "retrouver la forme"]],
  jours: [[2, "2 séances"], [3, "3 séances"], [4, "4 séances"], [5, "5 séances"], [6, "6 séances"]],
  lieu: [["salle", "en salle"], ["halteres", "avec des haltères"], ["corps", "sans matériel"]] };
/* Au départ, la phrase reprend ce que la personne a déjà dit à l'app. */
function clubEnvie() {
  if (clubVue.envie) return clubVue.envie;
  const p = loadJSON(STORAGE_KEYS.profil, null) || {}, ou = (k, v, d) => CLUB_ENVIES[k].some(x => x[0] === v) ? v : d;
  return clubVue.envie = { but: ou("but", p.objectif, "masse"), jours: ou("jours", Math.min(6, Math.max(2, Number(p.jours) || 3)), 3), lieu: ou("lieu", p.materiel === "rue" ? "corps" : p.materiel, "salle") };
}
/* Le plus proche de la demande d'abord. Ce qui diffère est dit en toutes lettres. */
function clubPourToi() {
  const v = clubEnvie(), niv = (loadJSON(STORAGE_KEYS.profil, null) || {}).niveau, chez = { salle: "en salle", halteres: "aux haltères", corps: "sans matériel" };
  return Club.programmes("aimes").filter(p => !p.moi).map(p => {
    const e = [], d = Math.abs(p.jours - v.jours), possible = p.lieu === v.lieu || v.lieu === "salle" || v.lieu === "halteres" && p.lieu === "corps";
    let n = (p.but === v.but ? 6 : 0) + (p.lieu === v.lieu ? 2 : 0) - d * 1.5 + (niv && p.niveau === niv ? 1 : 0);
    if (p.but !== v.but) e.push(CLUB_BUTS[p.but]); if (d) e.push(`${p.jours} séances au lieu de ${v.jours}`); if (p.lieu !== v.lieu) e.push(chez[p.lieu]);
    return { ...p, n, possible, pourquoi: e.length ? "Presque : " + e.join(", ") : "Exactement ta demande", juste: !e.length };
  }).filter(p => p.possible).sort((a, b) => b.n - a.n).slice(0, 6);             // ce qu'on ne peut pas faire n'est pas proposé ; le reste, toujours
}
const CLUB_CATS = [["connus", "Les plus suivis au monde", p => p.rang, (a, b) => a.rang - b.rang], ["etudes", "Soutenus par les études", p => p.preuve, (a, b) => a.preuve - b.preuve], ["force", "Devenir plus fort", p => p.but === "force"], ["masse", "Prendre du muscle", p => p.but === "masse"], ["forme", "Retrouver la forme", p => p.but === "forme"],
  ["court", "En moins de 45 minutes", p => p.duree && p.duree <= 45], ["maison", "Sans aller à la salle", p => p.lieu && p.lieu !== "salle"], ["debut", "Pour commencer", p => p.niveau === "debutant"], ["neuf", "Tout juste arrivés", p => p.age <= 30]];
const clubFam = k => String(k || "").startsWith("fam-") && CONNUS_FAMILLES[k.slice(4)] || null;
function clubCats() {
  const l = Club.programmes("moment"), but = clubEnvie().but, p = loadJSON(STORAGE_KEYS.profil, null) || {}, fav = Club.programmes("favoris");
  const r = CLUB_CATS.filter(c => c[0] !== "debut" || !p.niveau || p.niveau === "debutant").map(([k, nom, f, ordre]) => ({ k, nom, l: ordre ? l.filter(f).sort(ordre) : l.filter(f), rang: k === "connus" })).filter(c => c.l.length > 1), poids = c => c.k === "connus" ? 3 : c.k === "etudes" ? 2 : c.k === but ? 1 : 0;
  r.sort((a, b) => poids(b) - poids(a));
  return [...(fav.length ? [{ k: "favoris", nom: "Mes favoris", l: fav }] : []), ...r.splice(0, r.filter(c => poids(c) > 1).length), { k: "familles", l: [] }, { k: "top", nom: "Les plus aimés", l: Club.programmes("aimes").filter(x => !x.moi && x.favoris).slice(0, 5), rang: true }, ...r.map(c => c.k === "neuf" ? { ...c, l: [...c.l].sort((a, b) => a.age - b.age) } : c)].filter(c => c.k !== "top" || c.l.length > 2);
}
const clubSemaine = n => `<span class="cl-semaine" role="img" aria-label="${n} séances par semaine">${"LMMJVSD".split("").map((j, i) => `<i class="${({ 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4] }[n] || [0, 1, 2, 3, 4, 5]).includes(i) ? "on" : ""}">${j}</i>`).join("")}</span>`;
const clubCoeur = p => `<button type="button" class="cl-coeur" data-cl="aimer" data-id="${esc(p.id)}" aria-pressed="${p.aime}" aria-label="${p.aime ? "Retirer des favoris" : "Mettre en favori"}, ${p.favoris} favoris">${icon("heart")}<span>${p.connu && !p.favoris ? "" : p.favoris}</span></button>`;
const clubCarteToi = p => `<article class="cl-prog cl-toi" data-p="${esc(p.id)}"><img class="cl-fond" src="${clubImg(p.img)}" alt="" decoding="async">
    <button type="button" class="cl-corps" data-cl="voir" data-id="${esc(p.id)}"><span class="cl-tag${p.juste ? "" : " presque"}">${esc(p.pourquoi)}</span><strong>${esc(p.nom)}</strong><span class="cl-mot">${esc(p.mot || "")}</span>${clubSemaine(p.jours)}</button>${clubCoeur(p)}</article>`;
const clubMini = (p, k) => { const v = Club.avis(p.id); return `<li${k ? ` class="rang"` : ""}>${k ? `<b aria-hidden="true">${k}</b>` : ""}<button type="button" class="cl-mini" data-cl="voir" data-id="${esc(p.id)}"><span class="cl-mini-img"><img src="${clubImg(p.img)}" alt="" loading="lazy" decoding="async">${p.sigle ? `<b class="cl-sigle">${esc(p.sigle)}</b>` : ""}</span><strong>${esc(p.nom)}</strong><span>${esc(p.sous)}</span>${v.n ? `<span class="cl-note5">${icon("star")} ${clubMoy(v.moy)}</span>` : ""}</button></li>`; };
const clubFleches = `<span class="cl-fleches"><button type="button" class="btn-ic" data-cl="defile" data-k="-1" aria-label="Précédents">${icon("chevron-left")}</button><button type="button" class="btn-ic" data-cl="defile" data-k="1" aria-label="Suivants">${icon("chevron-right")}</button></span>`;
function clubProgrammes() {
  if (clubVue.cat) return clubGrille();
  const v = clubEnvie(), mot = (k, fin) => `<span class="cl-mot-fin"><span class="cl-choisir"><span>${CLUB_ENVIES[k].find(x => x[0] === v[k])[1]}</span><select data-envie="${k}" aria-label="${{ but: "Objectif", jours: "Séances par semaine", lieu: "Matériel" }[k]}">${CLUB_ENVIES[k].map(([x, n]) => `<option value="${x}"${x === v[k] ? " selected" : ""}>${n}</option>`).join("")}</select></span>${fin}</span>`;
  return `<p class="cl-phrase">Je veux ${mot("but", ",")} en ${mot("jours", "")} par semaine, ${mot("lieu", ".")}</p>
    <section class="cl-rangee" aria-label="Pour toi"><div class="cl-pont" id="cl-pont" data-rang="toi">${clubPourToi().map(clubCarteToi).join("")}</div></section>
    ${clubCats().map(c => c.k === "familles" ? connusFamillesHtml() : `<section class="cl-rangee"><header><h2><button type="button" class="cl-tout" data-cl="cat" data-k="${c.k}" aria-label="Tout voir : ${c.nom}">${c.nom}${icon("chevron-right")}</button></h2>${clubFleches}</header>
      <ul class="cl-file${c.rang ? " chiffres" : ""}" data-rang="${c.k}">${c.l.slice(0, 8).map((p, i) => clubMini(p, c.rang ? i + 1 : 0)).join("")}</ul></section>`).join("")}
    <button type="button" class="btn btn-primary cl-large" data-cl="proposer">Proposer un programme</button>`;
}
/* « Tout voir » : la grille, triable. */
function clubGrille() {
  const fam = clubFam(clubVue.cat);
  if (fam) return `<div class="cl-grille-tete"><button type="button" class="cr-retour" data-cl="cat" data-k="" aria-label="Retour au club">${icon("chevron-left")}</button><h2>${esc(fam[0])}</h2></div><p class="cn-intro">${esc(fam[3])}</p>${connusListeHtml(connusDe(clubVue.cat.slice(4)))}`;
  const c = CLUB_CATS.find(x => x[0] === clubVue.cat), l = Club.programmes(clubVue.tri).filter(p => c ? c[2](p) : clubVue.cat === "favoris" ? p.aime : true), une = ["moment", "aimes", "notes"].includes(clubVue.tri) && l[0] && !l[0].moi;
  if (c && c[3]) l.sort(c[3]);
  /* Une place, juste après le premier, pour un programme récent : sans elle, les anciens resteraient devant pour toujours. */
  if (clubVue.tri === "moment" && !(c && c[3])) { const k = l.findIndex((p, i) => i > 1 && p.age <= 7); if (k > 1) l.splice(1, 0, l.splice(k, 1)[0]); }
  return `<div class="cl-grille-tete"><button type="button" class="cr-retour" data-cl="cat" data-k="" aria-label="Retour au club">${icon("chevron-left")}</button><h2>${c ? c[1] : clubVue.cat === "favoris" ? "Mes favoris" : "Tous les programmes"}</h2></div>
    ${c && c[3] ? `<p class="cn-intro">${c[0] === "connus" ? "Dans l'ordre des visites et des inscrits de Lift Vault et de Boostcamp, deux grands sites de programmes, en 2026." : "Aucune étude ne désigne un meilleur programme. Ceux-ci suivent le mieux ce qu'elles mesurent : assez de séries, au bon rythme."}</p>` : `<div class="cl-tris" role="group" aria-label="Trier">${[["moment", "En ce moment"], ["aimes", "Les plus aimés"], ["notes", "Les mieux notés"], ["nouveaux", "Nouveaux"]].map(([k, n]) =>
      `<button type="button" class="chip${clubVue.tri === k ? " active" : ""}" data-cl="tri" data-k="${k}" aria-pressed="${clubVue.tri === k}">${n}</button>`).join("")}</div>`}
    ${l.length ? `<div class="cl-grille">${l.map((p, k) => clubProgHtml(p, une && !k)).join("")}</div>` : `<p class="cl-vide">Touche le cœur d'un programme pour le retrouver ici.</p>`}
    <button type="button" class="btn btn-primary cl-large" data-cl="proposer">Proposer un programme</button>`;
}
const clubCalme = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/* Un mot de la phrase change : les cartes gardées glissent à leur nouvelle place, les autres entrent. */
function clubMelange() {
  const z = document.getElementById("cl-pont"), avant = new Map([...z.children].map(e => [e.dataset.p, e.getBoundingClientRect().left])); z.innerHTML = clubPourToi().map(clubCarteToi).join(""); z.scrollLeft = 0; clubCentre(z); if (clubCalme()) return;
  [...z.children].forEach((e, i) => { const x = avant.get(e.dataset.p), dx = x === undefined ? 0 : x - e.getBoundingClientRect().left, ease = "cubic-bezier(.22, 1, .36, 1)";
    if (x !== undefined && !dx) return; e.animate(x === undefined ? [{ opacity: 0, translate: "0 24px" }, { opacity: 1, translate: "0 0" }] : [{ translate: `${Math.max(-600, Math.min(600, dx))}px 0` }, { translate: "0 0" }], { duration: 520, delay: i * 40, easing: ease, fill: "backwards" }); });
}
/* La carte arrivée au milieu se sent sous le doigt. */
function clubCentre(z) { const m = z.scrollLeft + z.clientWidth / 2; let k = 0, d = 1e9; [...z.children].forEach((e, i) => { const x = Math.abs(e.offsetLeft - z.offsetLeft + e.offsetWidth / 2 - m); if (x < d) { d = x; k = i; } }); const change = z.dataset.ici !== undefined && Number(z.dataset.ici) !== k; z.dataset.ici = k; return change; }
document.addEventListener("scroll", e => { const z = e.target; if (!z.dataset || !z.dataset.rang) return; clubVue.rangs[z.dataset.rang] = z.scrollLeft; if (z.id === "cl-pont" && clubCentre(z)) haptique("selection"); }, { capture: true, passive: true });
/* Un favori : le cœur se remplit (js/petits.js), puis quelques éclats de pierre en partent. */
function clubEclats(b) {
  if (clubCalme() || !b.animate || !b.isConnected) return; const r = b.querySelector(".icon").getBoundingClientRect(), z = document.createElement("div"); z.className = "cl-eclats"; z.setAttribute("aria-hidden", "true"); z.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px`; document.body.append(z);
  for (let i = 0; i < 9; i++) { const f = document.createElement("i"), a = i / 9 * Math.PI * 2 + .3, d = 26 + i * 7 % 20; z.append(f); f.animate([{ transform: `rotate(${a}rad) translateX(6px) scale(.4)`, opacity: 1 }, { transform: `rotate(${a}rad) translateX(${d}px) scale(1) rotate(${90 + i * 30}deg)`, opacity: 1, offset: .55 }, { transform: `rotate(${a}rad) translate(${d + 6}px, 0) scale(.2) rotate(${160 + i * 30}deg)`, opacity: 0 }], { duration: 620, easing: "cubic-bezier(.16, 1, .3, 1)", fill: "forwards" }); }
  setTimeout(() => z.remove(), 700);
}
/* Le cœur change sur place : redessiner l'écran ferait perdre la position des rangées. */
function clubAimer(b) {
  const id = b.dataset.id, on = clubBascule("favoris", id); haptique(on ? "succes" : "selection"); verse(b.querySelector(".icon"), on); if (on) setTimeout(() => clubEclats(b), 300); const p = Club.programmes("aimes").find(x => x.id === id);
  if (clubVue.cat === "favoris") { renderClub(); return; }
  document.querySelectorAll("#club-contenu .cl-coeur").forEach(c => { if (c.dataset.id !== id || !p) return; c.setAttribute("aria-pressed", String(on)); c.setAttribute("aria-label", `${on ? "Retirer des favoris" : "Mettre en favori"}, ${p.favoris} favoris`); c.querySelector("span").textContent = p.connu && !p.favoris ? "" : p.favoris; });
}
function clubDefi() {
  const d = Club.defi(), pc = Math.min(100, Math.round(d.fait / d.but * 100));
  return `<section class="cl-defi"><h2>12 séances en ${esc(d.mois)}</h2><p>${d.fait >= d.but ? "C'est fait. Bravo." : d.fait ? `Tu en as fait ${d.fait}.` : "La première compte déjà."} Ensemble, ${d.groupe} ce mois-ci.</p>
    <div class="cl-jauge" role="img" aria-label="${d.fait} séances sur ${d.but}"><i style="width:${pc}%"></i></div>${d.avec.length ? `<span class="cl-fans">${clubPile(d.avec)}<span>${d.avec.slice(0, 2).map(a => esc(a.nom)).join(", ")}${d.avec.length > 2 ? " et d'autres" : ""} ${d.avec.length > 1 ? "le font" : "le fait"} aussi</span></span>` : ""}</section>`;
}
/* Qui a mis « Bravo » : des visages et un nom, comme sur Strava. */
function clubBravos(f, moi) { const l = moi ? [clubMoi(), ...f.bravos] : f.bravos; if (!l.length) return f.nbravos ? `<span class="cl-fans"><span>${f.nbravos} bravo${f.nbravos > 1 ? "s" : ""}</span></span>` : ""; const n = moi ? "Toi" : esc(l[0].nom), r = Math.max(f.nbravos || 0, l.length) - 1; return `<span class="cl-fans">${clubPile(l)}<span>${n}${r ? ` et ${r} autre${r > 1 ? "s" : ""}` : ""}</span></span>`; }
function clubPost(f, e) {
  const b = e.bravos.includes(f.id), img = f.src || f.img && clubImg(f.img);
  return `<article class="cl-post"><header><button type="button" class="cl-lien" ${f.moi ? `data-cl="profil"` : `data-cl="personne" data-nom="${esc(f.auteur.nom)}"`}>${clubVisage(f.auteur, "grand")}<span><strong>${esc(f.auteur.nom)}</strong><time>${f.il}</time></span></button>
      ${f.moi ? "" : clubSuivreBtn(f.auteur.nom)}${clubPlus(f.id, f.auteur.nom, f.moi)}</header>
    ${f.titre && f.type === "seance" ? `<h3>${esc(f.titre)}</h3>` : ""}${f.mot ? `<p>${esc(f.mot)}</p>` : ""}
    ${f.chiffres ? `<dl class="cl-chiffres">${f.chiffres.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}${f.carats ? `<div><dt>Carats</dt><dd class="ct">+${f.carats}</dd></div>` : ""}</dl>` : ""}
    ${f.exos ? `<button type="button" class="cl-exos-lien" data-cl="seance" data-id="${f.id}" data-nom="${esc(f.auteur.nom)}"><span>${f.exos.slice(0, 2).map(x => esc(clubExo(x.id).nom)).join(", ")}${f.exos.length > 2 ? ` et ${f.exos.length - 2} autre${f.exos.length > 3 ? "s" : ""}` : ""}</span>${icon("chevron-right")}</button>` : ""}
    ${img || f.attend ? `<img class="cl-image" ${img ? `src="${img}"` : `data-pub="${f.id}"`} alt="${f.src || f.attend ? "Photo publiée" : ""}" loading="lazy" decoding="async">` : ""}
    ${f.prog ? `<p>A proposé un programme</p><button type="button" class="cl-carte" data-cl="voir" data-id="${f.prog.id}"><img class="cl-fond" src="${clubImg(f.prog.img)}" alt="" loading="lazy" decoding="async"><strong>${esc(f.prog.nom)}</strong>${icon("chevron-right")}</button>` : ""}
    ${f.type === "palier" ? `<div class="cl-palier">${miniPierre(f.etape)}<p>Sa pierre est maintenant <strong>${f.titre}</strong></p></div>` : ""}
    <footer>${clubBravos(f, b) || "<span></span>"}${f.moi ? "" : `<button type="button" class="btn btn-ghost btn-sm cl-bravo" data-cl="bravo" data-id="${f.id}" aria-pressed="${b}">${icon("thumbs-up")} Bravo</button>`}</footer></article>`;
}
/* ---------- Les personnes : suivre, chercher, découvrir ----------
   Amis : vous vous suivez tous les deux. */
const clubAmi = m => m.teSuit && clubEtat().suivis.includes(m.nom);
const clubLien = nom => { const m = Club.membres().find(x => x.nom === nom), on = clubEtat().suivis.includes(nom); return clubEtat().attente.includes(nom) ? { on: true, mot: "Demandé" } : { on, mot: !on ? "Suivre" : m && m.teSuit ? "Ami" : "Suivi" }; };
const clubSuivreBtn = (nom, cl = "") => { const s = clubLien(nom); return `<button type="button" class="cl-suivre${cl}" data-cl="suivre" data-nom="${esc(nom)}" aria-pressed="${s.on}">${s.mot}</button>`; };
const clubBut = m => { if (m.ferme) return "Profil privé"; const t = CLUB_BUTS[m.but], s = [t, m.jours && `${m.jours} séance${m.jours > 1 ? "s" : ""} par semaine`].filter(Boolean).join(", "); return s && s[0].toUpperCase() + s.slice(1); };
const clubPersonne = (m, sous) => `<li><button type="button" class="cl-lien" data-cl="personne" data-nom="${esc(m.nom)}">${clubVisage(m, "grand")}<span><strong>${esc(m.nom)}</strong><small>${sous || clubBut(m).replace(" par semaine", "")}</small></span></button>${clubSuivreBtn(m.nom)}</li>`;
const clubGens = (l, f = () => "") => `<ul class="cl-gens">${l.map(m => clubPersonne(m, f(m))).join("")}</ul>`;
function clubListe() {
  const e = clubEtat(), qui = clubVue.qui;
  if (qui === "decouvrir") { const l = Club.decouvrir(); return l.length ? clubGens(l, m => m.raison) : Club.demo ? `<p class="cl-vide">Tu suis déjà tout le monde.</p>` : `<p class="cl-vide">Personne de nouveau pour l'instant.</p>${clubInviter}`; }
  const gens = qui === "tous" ? [] : Club.membres().filter(m => qui === "amis" ? clubAmi(m) : e.suivis.includes(m.nom)), noms = gens.map(m => m.nom);
  if (qui !== "tous" && !gens.length) return `<p class="cl-vide">${qui === "amis" ? "Un ami est une personne que tu suis et qui te suit aussi." : "Tu ne suis encore personne."}</p><button type="button" class="btn btn-ghost cl-large" data-cl="qui" data-k="decouvrir">Trouver des personnes</button>${Club.demo ? "" : clubInviter}`;
  const l = Club.fil().filter(f => qui === "tous" || noms.includes(f.auteur.nom));
  return `${Club.demo ? "" : clubDemandes()}${qui === "tous" ? clubDefi() : `<ul class="cl-tetes" aria-label="${qui === "amis" ? "Tes amis" : "Les personnes que tu suis"}">${gens.map(m => `<li><button type="button" data-cl="personne" data-nom="${esc(m.nom)}">${clubVisage(m)}<span>${esc(m.nom)}</span></button></li>`).join("")}</ul>`}
    ${l.map(f => clubPost(f, e)).join("") || `<p class="cl-vide">Rien de publié pour l'instant.</p>${Club.demo ? "" : clubInviter}`}`;
}
const clubInviter = `<button type="button" class="btn btn-ghost cl-large" data-cl="inviter">Inviter quelqu'un</button>`;
/* Profil privé : qui demande à suivre. */
const clubDemandes = () => { const l = Club.demandes(); return l.length ? `<section class="cl-vers cl-demandes"><h2>Veulent te suivre</h2><ul class="cl-gens">${l.map(p => `<li><button type="button" class="cl-lien" data-cl="personne" data-nom="${esc(p.nom)}">${clubVisage(p, "grand")}<span><strong>${esc(p.nom)}</strong></span></button><button type="button" class="cl-suivre" data-cl="repondre" data-nom="${esc(p.nom)}" aria-label="Refuser ${esc(p.nom)}">Refuser</button><button type="button" class="cl-suivre oui" data-cl="repondre" data-oui data-nom="${esc(p.nom)}" aria-label="Accepter ${esc(p.nom)}">Accepter</button></li>`).join("")}</ul></section>` : ""; };
/* Chercher : la loupe est dans l'en-tête, la même sur les trois onglets. Les personnes d'abord, puis les programmes. */
function clubTrouve() {
  const q = clubVue.cherche.trim(), l = Club.chercher(q), t = clubPlat(q), progs = t.length < 2 ? [] : Club.programmes("aimes").filter(p => clubPlat(`${p.nom} ${p.auteur.nom} ${p.alias || ""} ${p.sigle || ""}`).includes(t));
  return `${l ? l.length ? `${progs.length ? "<h2>Personnes</h2>" : ""}${clubGens(l, m => m.raison || "")}` : progs.length || t.length < 2 ? "" : `<p class="cl-vide">Aucune personne, salle ou programme à ce nom.</p>` : `<div class="squelette cl-attend" role="status" aria-label="Recherche en cours"></div>`}
    ${progs.length ? `<section class="cl-trouve"><h2>Programmes</h2><div class="cl-grille">${progs.slice(0, 12).map(p => clubProgHtml(p)).join("")}</div></section>` : ""}`;
}
function clubFil() {
  return `<button type="button" class="cl-publier" data-cl="publier">${clubVisage(clubMoi(), "grand")}<span>Publier une séance ou une photo</span>${icon("camera")}</button>
    <div class="cl-tris" id="cl-qui" role="group" aria-label="Afficher">${[["tous", "Tout"], ["amis", "Amis"], ["suivis", "Suivis"], ["decouvrir", "À découvrir"]].map(([k, n]) => `<button type="button" class="chip${clubVue.qui === k ? " active" : ""}" data-cl="qui" data-k="${k}" aria-pressed="${clubVue.qui === k}">${n}</button>`).join("")}</div>
    <div id="cl-liste" aria-live="polite">${clubListe()}</div>`;
}
/* Seule la liste se redessine pendant la frappe : le champ garde le clavier ouvert. */
document.addEventListener("input", e => { if (e.target.id !== "cl-cherche") return; const v = document.getElementById("club-contenu"), avant = !!clubVue.cherche.trim(); clubVue.cherche = e.target.value; const la = !!clubVue.cherche.trim();
  if (la && !avant) { clubVue.haut = scrollY; scrollTo({ top: 0, behavior: "instant" }); } clubMode(v); const z = v.querySelector(".cl-zone"); z.innerHTML = clubZone(); v._net = false; clubImages(z); if (!la && avant) { clubPlaces(v); scrollTo({ top: clubVue.haut, behavior: "instant" }); } });
document.addEventListener("keydown", e => { if (e.target.id === "cl-cherche" && e.key === "Enter") e.target.blur(); });
/* Suivre se change sur place, partout où la personne apparaît : rien ne saute sous le doigt, et un oubli se rattrape. */
function clubSuivre(nom) {
  clubBascule("suivis", nom); haptique("selection"); const s = clubLien(nom);
  document.querySelectorAll('[data-cl="suivre"]').forEach(b => { if (b.dataset.nom === nom) { motRoule(b, s.mot, () => b.setAttribute("aria-pressed", String(s.on))); } });
  const n = document.getElementById("cl-abonnes"), m = clubVu === nom && Club.membre(nom); if (n && m) n.textContent = m.abonnes;
}
/* ---------- Les onglets : trois objets en 3D ----------
   Chaque image est une bande de 26 poses (outils/club/objets.py) qui part de la pose de repos et y revient.
   La lumière glisse d'un objet à l'autre, suit le doigt si on le fait glisser, et la barre se réduit en descendant. */
const CLUB_ONGLETS = [["programmes", "Programmes"], ["fil", "Fil"], ["classement", "Classement"]];
const clubOngletsHtml = o => `<div class="cl-borne" aria-hidden="true"></div>
    <div class="cl-onglets" role="group" aria-label="Le club" style="--i:${CLUB_ONGLETS.findIndex(x => x[0] === o)}"><div class="cl-rail"><span class="cl-halo" aria-hidden="true"></span>${CLUB_ONGLETS.map(([k, n]) =>
      `<button type="button" class="cl-onglet${o === k ? " active" : ""}" data-cl="onglet" data-k="${k}" aria-pressed="${o === k}"><span class="cl-objet" style="background-image:url(images/club/onglet-${k}.webp)"></span><span>${n}</span></button>`).join("")}</div></div>`;
const clubZone = () => clubVue.cherche.trim() ? `<div id="cl-liste" aria-live="polite">${clubTrouve()}</div>` : clubVue.onglet === "classement" ? clubClassement() : clubVue.onglet === "fil" ? clubFil() : clubProgrammes();
function clubPlaces(v) { v.querySelectorAll("[data-rang]").forEach(z => { z.scrollLeft = clubVue.rangs[z.dataset.rang] || 0; }); const pont = document.getElementById("cl-pont"); if (pont) clubCentre(pont); clubReduit(); }
/* « Tout voir » et la recherche prennent tout l'écran : l'en-tête et les objets s'effacent. */
const clubSous = () => !clubVue.cherche.trim() && clubVue.onglet === "programmes" && !!clubVue.cat;
function clubMode(v) { v.classList.toggle("sous", clubSous()); v.classList.toggle("cherche", !!clubVue.cherche.trim()); }
const clubPorte = () => `<div class="cl-tete"><h1 class="display">Le club<span class="accent">.</span></h1></div>
    <p class="cl-porte-mot">S'entraîner avec les autres, sans se comparer à des inconnus.</p>
    <ul class="cl-porte">${[["programmes", "Des programmes à prendre", "Notés et commentés par ceux qui les suivent"], ["fil", "Le fil de tes amis", "Leurs séances, leurs photos, leurs records"], ["classement", "Un classement entre amis", "Les carats, la force, la semaine"]].map(([k, n, t]) =>
      `<li><span class="cl-objet" style="background-image:url(images/club/onglet-${k}.webp)"></span><span><strong>${n}</strong><small>${t}</small></span></li>`).join("")}</ul>
    ${compteSession() ? `<p class="cl-porte-note" role="status">${navigator.onLine ? "Le club s'ouvre…" : "Pas de réseau. Le club s'ouvrira dès qu'il revient."}</p>` : `<button type="button" class="btn btn-primary btn-lg cl-large" data-compte="ouvrir">Me connecter pour entrer</button>`}
    <p class="cl-porte-note">Un e-mail suffit, il n'est jamais montré. Dès 15 ans. <a href="assistance.html#club" target="_blank" rel="noopener">Les règles du club</a></p>`;
function renderClub() {
  const v = document.getElementById("club-contenu"); if (!v) return;
  if (clubFerme()) { v.classList.remove("sous", "cherche"); v.innerHTML = clubPorte(); return; }
  const e = clubEtat();
  const page = `<div class="cl-tete cl-barre rang-loupe${clubVue.cherche ? " ouverte" : ""}"><h1 class="display">Le club<span class="accent">.</span></h1>
      ${loupeHtml("cl-cherche", "Pseudo, salle ou programme", "Chercher dans le club", clubVue.cherche, `maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"`)}
      <button type="button" class="cl-moi" data-cl="profil" aria-label="Mon profil${e.pseudo ? `, ${esc(e.pseudo)}` : ""}">${clubVisage(clubMoi(), "grand")}</button></div>
    ${clubOngletsHtml(clubVue.onglet)}
    ${Club.demo ? `<p class="cl-demo">Aperçu : ces membres sont inventés, les photos sont des illustrations, et rien n'est envoyé.</p>${clubLeVrai ? `<button type="button" class="btn btn-primary cl-large" data-cl="entrer">Entrer dans le vrai club</button>` : ""}` : ""}
    ${e.suspendu ? `<p class="cl-demo">Ton profil est suspendu après des signalements. Tu peux nous écrire à crescit.apps@gmail.com.</p>` : ""}${!Club.demo && Club.equipe() ? `<button type="button" class="btn btn-ghost cl-large" data-cl="relire">${Club.equipe()} signalement${Club.equipe() > 1 ? "s" : ""} à relire</button>` : ""}
    <div class="cl-zone">${clubZone()}</div>`;
  /* La même page qu'à l'écran : on n'y touche pas, ni les photos ni les rangées ne clignotent. */
  if (v._page !== page || !v._net) { v.innerHTML = page; v._page = page; v._net = true; clubImages(v); }
  clubMode(v); clubPlaces(v); clubPoints();
}
/* De 0 (grands objets) à 1 (barre réduite, collée en haut) : au rythme du doigt, sans changer la hauteur de la page. */
function clubReduit() {
  const n = document.querySelector("#club-contenu .cl-onglets"); if (!n) return 0; const haut = parseFloat(getComputedStyle(n).top) || 0, y = n.previousElementSibling.getBoundingClientRect().top, p = Math.min(1, Math.max(0, 1 - (y - haut) / 70));
  n.style.setProperty("--p", p.toFixed(3)); return p;
}
addEventListener("scroll", () => { if (document.getElementById("view-club").classList.contains("active")) clubReduit(); }, { passive: true });
function clubJoue(b) { const o = b && b.querySelector(".cl-objet"); if (!o || clubCalme()) return; o.classList.remove("joue"); void o.offsetWidth; o.classList.add("joue"); o.addEventListener("animationend", () => o.classList.remove("joue"), { once: true }); }
/* Changer d'onglet ne redessine que le contenu : les objets restent en place et finissent leur mouvement. */
function clubOnglet(k) {
  const l = CLUB_ONGLETS.map(x => x[0]), i = l.indexOf(k), avant = l.indexOf(clubVue.onglet), v = document.getElementById("club-contenu"), n = v.querySelector(".cl-onglets"), z = v.querySelector(".cl-zone");
  n.style.setProperty("--i", i); n.querySelectorAll(".cl-onglet").forEach(b => { const on = b.dataset.k === k; b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on)); if (on) clubJoue(b); });
  const colle = clubReduit() > .98, racine = k === clubVue.onglet && !clubVue.cat;
  if (racine) { delete clubVue.ys[k]; scrollTo({ top: 0, behavior: clubCalme() ? "auto" : "smooth" }); return; }                                                    // retoucher l'onglet ouvert remonte en haut
  clubVue.ys[clubVue.onglet] = scrollY; clubVue.onglet = k; clubVue.cat = null; clubMode(v); z.innerHTML = clubZone(); v._net = false; clubPlaces(v); clubImages(z); clubPoints();
  /* Barre réduite : on retrouve l'endroit où l'on avait laissé cet onglet, ou le début de son contenu. */
  if (colle) scrollTo({ top: Math.max(clubVue.ys[k] || 0, scrollY + n.previousElementSibling.getBoundingClientRect().top - (parseFloat(getComputedStyle(n).top) || 0)), behavior: "instant" });
  if (!clubCalme() && i !== avant) z.animate([{ opacity: 0, transform: `translateX(${i > avant ? 40 : -40}px)` }, { opacity: 1, transform: "none" }], { duration: 420, easing: "cubic-bezier(.22, 1, .36, 1)" });
}
/* Glisser le doigt sur les objets : la lumière le suit, et l'objet sous le doigt se réveille. */
let clubTire = null;
document.addEventListener("pointerdown", e => { const r = e.target.closest && e.target.closest(".cl-rail"); clubTire = r && e.button === 0 ? { r, x: e.clientX, id: e.pointerId, k: null } : null; });
document.addEventListener("pointermove", e => {
  const t = clubTire; if (!t || e.pointerId !== t.id || t.k === null && Math.abs(e.clientX - t.x) < 10) return; const q = t.r.getBoundingClientRect(), i = Math.min(2, Math.max(0, (e.clientX - q.left) / q.width * 3 - .5)), k = Math.round(i);
  t.r.classList.add("tire"); t.r.parentElement.style.setProperty("--i", i.toFixed(3)); if (k !== t.k) { if (t.k !== null) haptique("selection"); t.k = k; t.r.querySelectorAll(".cl-onglet").forEach((b, j) => b.classList.toggle("active", j === k)); }
});
const clubLache = e => { const t = clubTire; if (!t || e.pointerId !== t.id) return; clubTire = null; t.r.classList.remove("tire"); if (t.k === null) return; const k = e.type === "pointerup" ? CLUB_ONGLETS[t.k][0] : clubVue.onglet; t.r.dataset.glisse = "1"; setTimeout(() => delete t.r.dataset.glisse, 60);
  if (k !== clubVue.onglet) { haptique("leger"); clubOnglet(k); } else { t.r.parentElement.style.setProperty("--i", CLUB_ONGLETS.findIndex(x => x[0] === k)); t.r.querySelectorAll(".cl-onglet").forEach(b => b.classList.toggle("active", b.dataset.k === k)); } };
document.addEventListener("pointerup", clubLache); document.addEventListener("pointercancel", clubLache);
/* Glisser la page de côté change d'onglet, revient de « Tout voir », ou revient d'une fiche à la précédente. La lumière suit le doigt.
   Ce qui défile déjà de côté garde son geste, et le bord gauche reste à l'iPhone. */
function clubGlisse(zone, { peut, suit, lache }) {
  let g = null; const fin = e => { if (!g) return; const { x, d, s, t } = g; g = null; if (!s) return; const n = e.changedTouches[0].clientX - x, vite = Math.abs(n) > 24 && Math.abs(n) / Math.max(1, e.timeStamp - t) > .45; lache(d, e.type === "touchend" && (Math.abs(n) > 84 || vite) && Math.sign(n) === d); };
  zone.addEventListener("touchstart", e => { const c = e.touches[0], p = e.touches.length === 1 && c.clientX > 24 && !e.target.closest('[data-rang], .cl-tris, .cl-tetes, .cl-file, .cl-onglets, input, textarea') && peut(); g = p ? { p, x: c.clientX, y: c.clientY, t: e.timeStamp, s: false, d: 0 } : null; }, { passive: true });
  zone.addEventListener("touchmove", e => {
    if (!g) return; if (e.touches.length > 1) { g = null; return; } const x = e.touches[0].clientX - g.x, y = e.touches[0].clientY - g.y;
    if (!g.s) { if (Math.abs(y) > 9 && Math.abs(y) * 1.4 > Math.abs(x) || !e.cancelable) { g = null; return; } if (Math.abs(x) < 12) return; g.s = true; }
    g.d = Math.sign(x) || 1; e.preventDefault(); suit(x * (g.p[g.d < 0 ? 0 : 1] ? 1 : .22));
  }, { passive: false });
  zone.addEventListener("touchend", fin); zone.addEventListener("touchcancel", fin);
}
const clubRang = () => CLUB_ONGLETS.findIndex(x => x[0] === clubVue.onglet);
clubGlisse(document.getElementById("view-club"), {
  peut() { if (clubVue.cherche.trim() || !document.querySelector("#club-contenu .cl-zone")) return null; const i = clubRang(); return clubSous() ? [false, true] : [i < 2, i > 0]; },   // [vers la suite, vers le précédent]
  suit(x) { const v = document.getElementById("club-contenu"), z = v.querySelector(".cl-zone"), w = v.clientWidth; z.style.transform = `translateX(${x.toFixed(1)}px)`; z.style.opacity = (1 - Math.min(.55, Math.abs(x) / w)).toFixed(3); v.querySelector(".cl-rail").classList.add("tire"); v.querySelector(".cl-onglets").style.setProperty("--i", (clubRang() - x / w).toFixed(3)); },
  lache(d, oui) {
    const v = document.getElementById("club-contenu"), z = v.querySelector(".cl-zone"), i = clubRang(), suite = clubSous() ? d > 0 : CLUB_ONGLETS[i - d]; v.querySelector(".cl-rail").classList.remove("tire"); const de = { transform: z.style.transform, opacity: z.style.opacity }; z.style.transform = z.style.opacity = "";
    if (oui && suite) { haptique("leger"); if (clubSous()) clubCat(null); else clubOnglet(suite[0]); return; }
    v.querySelector(".cl-onglets").style.setProperty("--i", i); if (!clubCalme() && de.transform) z.animate([de, { transform: "none", opacity: 1 }], { duration: 300, easing: "cubic-bezier(.22, 1, .36, 1)" });
  }
});
function clubCat(k) {
  if (k) clubVue.haut = scrollY; clubVue.cat = k; if (k) clubVue.tri = { top: "aimes", neuf: "nouveaux" }[k] || "moment"; renderClub(); scrollTo({ top: k ? 0 : clubVue.haut, behavior: "instant" });
  document.querySelector(k ? ".cl-grille-tete .cr-retour" : `.cl-tout[data-k="${clubVue.dernier}"]`)?.focus({ preventScroll: true }); if (k) clubVue.dernier = k;
  if (!clubCalme()) document.querySelector("#club-contenu .cl-zone").animate([{ opacity: 0, translate: `${k ? 40 : -40}px 0` }, { opacity: 1, translate: "0 0" }], { duration: 360, easing: "cubic-bezier(.22, 1, .36, 1)" });
}
/* Du neuf : une pastille sur Fil et sur l'onglet Club quand un ami a publié ou que quelqu'un demande à suivre. Jamais dans l'aperçu. */
const CLUB_VU = "carat.clubVu", clubFrais = () => Club.demo ? "" : Club.frais();
function clubPoints() {
  const la = document.getElementById("view-club").classList.contains("active") && clubVue.onglet === "fil" && !clubVue.cherche.trim(), f = clubFrais(); if (la && f) localStorage.setItem(CLUB_VU, f);
  const neuf = !Club.demo && (Club.demandes().length > 0 || f > (localStorage.getItem(CLUB_VU) || ""));
  document.querySelectorAll('.tab[data-view="club"]').forEach(t => t.toggleAttribute("data-neuf", neuf)); document.querySelector('.cl-onglet[data-k="fil"]')?.toggleAttribute("data-neuf", neuf && clubVue.onglet !== "fil");
}

/* On quitte le club : « Tout voir » se referme et les rangées reviennent au début. */
document.getElementById("view-club").addEventListener("remballe", () => { clubVue.cat = null; clubVue.rangs = {}; clubVue.ys = {}; clubVue.tri = "moment"; clubVue.qui = "tous"; clubVue.cherche = ""; });

/* ---------- Fenêtres : profil, proposer, photo, signaler ---------- */
document.addEventListener("change", e => {
  const k = e.target.dataset && e.target.dataset.envie; if (!k) return; const v = clubEnvie(), x = k === "jours" ? Number(e.target.value) : e.target.value; clubVue.envie = { ...v, [k]: x };
  e.target.previousElementSibling.textContent = CLUB_ENVIES[k].find(y => y[0] === x)[1]; haptique("leger"); clubMelange();
});
/* D'une fiche à l'autre (programme, membre, séance) : un retour ramène à la précédente, au même endroit. */
let clubPages = [];
const clubDefile = () => document.querySelector("#sheet-box .sheet-scroll");
function clubPage(cle, refaire) {
  if (!sheetEl()._ouverte) clubPages = []; else if (clubPages.length) clubPages.at(-1).y = clubDefile().scrollTop;
  const k = clubPages.findIndex(p => p.cle === cle); if (k >= 0) clubPages.length = k + 1; else clubPages.push({ cle, refaire, y: 0 });
}
const clubRetourHtml = () => clubPages.length > 1 ? `<button type="button" class="btn-ic fg-retour" data-cl="retour" aria-label="Retour">${icon("chevron-left")}</button>` : "";
async function clubRetour() {
  if (clubPages.length < 2) return; clubPages.pop(); const p = clubPages.at(-1), y = p.y; await p.refaire(); if (clubPages.at(-1) !== p) return; clubDefile().scrollTop = y;
  if (!clubCalme()) document.getElementById("modal-content").animate([{ opacity: 0, translate: "-28px 0" }, { opacity: 1, translate: "0 0" }], { duration: 300, easing: "cubic-bezier(.22, 1, .36, 1)" });
}
document.getElementById("modal").addEventListener("remballe", () => { clubPages = []; });
clubGlisse(document.getElementById("modal"), {
  peut: () => clubPages.length > 1 && !document.querySelector("#modal-content form") ? [false, true] : null,
  suit(x) { const z = document.getElementById("modal-content"); z.style.transform = `translateX(${Math.max(0, x).toFixed(1)}px)`; z.style.opacity = (1 - Math.min(.6, Math.max(0, x) / innerWidth)).toFixed(3); },
  lache(d, oui) { const z = document.getElementById("modal-content"); z.style.transform = z.style.opacity = ""; if (oui && d > 0) { haptique("leger"); clubRetour(); } }
});
const clubFeuille = (titre, sous, corps) => { document.getElementById("modal-content").innerHTML = `<div class="modal-header">${corps.includes("<form") ? "" : clubRetourHtml()}<div><h2>${titre}</h2>${sous ? `<p class="day-focus">${sous}</p>` : ""}</div></div>${corps}`; openSheet(); };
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
      <label class="sg-champ">Ton pseudo<input type="text" name="pseudo" maxlength="20" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(e.pseudo || e.brouillon || "")}" placeholder="2 à 20 caractères"></label>
      <fieldset class="cl-choix-visage"><legend>Ton image</legend>${[null, ...Array(CLUB_VISAGES).keys()].map(k => `<label><input type="radio" name="visage" value="${k ?? ""}" aria-label="${k === null ? "Ma pierre" : `Image ${k + 1}`}"${e.visage === k ? " checked" : ""}>${clubVisage({ visage: k, carats: maPierre().carats })}</label>`).join("")}
        <label class="cl-ma-photo" id="cl-ma-photo"${e.photo ? "" : " hidden"}><input type="radio" name="visage" value="photo" aria-label="Ma photo"${e.visage === "photo" ? " checked" : ""}><span class="cl-visage"><img src="${e.photo}" alt=""></span></label>
        <label class="cl-ajout"><input type="file" name="portrait" accept="image/*" aria-label="Choisir une photo"><span class="cl-visage">${icon("camera")}</span></label></fieldset>${Club.demo ? "" : `<p class="cl-vide cl-note-photo">Ta photo n'est montrée qu'à tes amis. Les autres voient ta pierre.</p>`}
      ${neuf ? `<p class="cl-prive">${icon("lock")} Tes records, ton programme et ta salle ne sont montrés qu'à tes amis. Ça se change dans ton profil.</p>` : `<button type="button" class="cl-voit cl-salle-b" data-cl="ma-salle"><span>Ma salle préférée</span><em>${e.salle ? esc(e.salle) : "Choisir"}</em>${icon("chevron-right")}</button>
      <h3 class="cl-bloques-titre">Qui peut voir</h3>${[["records", "Mes records"], ["programme", "Mon programme"], ["salle", "Ma salle"]].map(([k, n]) => `<label class="cl-voit"><span>${n}</span><select name="voit-${k}" class="set-select">${CLUB_VOIT.map(([v, t]) => `<option value="${v}"${e.voit[k] === v ? " selected" : ""}>${t}</option>`).join("")}</select></label>`).join("")}`}
      <label class="set-row set-check"><span class="set-lab">Apparaître au classement<span class="set-sub">Ton pseudo, tes carats et tes séances</span></span><input type="checkbox" name="rang"${e.rang ? " checked" : ""}></label>
      <label class="set-row set-check"><span class="set-lab">Profil privé<span class="set-sub">Seules les personnes que tu acceptes voient ton fil</span></span><input type="checkbox" name="prive"${e.prive ? " checked" : ""}></label>
      ${neuf ? `<label class="set-row set-check"><span class="set-lab">J'ai 15 ans ou plus, et je respecte les règles<span class="set-sub">Pas de nudité, pas d'insultes, pas de produits dopants, et seulement tes propres photos. Un abus, et c'est l'exclusion. <a href="assistance.html#club" target="_blank" rel="noopener">Tout lire</a></span></span><input type="checkbox" class="coche" name="regles"></label>` : ""}
      <p class="part-etat" id="cl-etat" role="status"></p>
      <button type="submit" class="btn btn-primary cl-large">${neuf ? "Rejoindre" : "Enregistrer"}</button></form>
      ${e.bloques.length ? `<h3 class="cl-bloques-titre">Personnes bloquées</h3><ul class="cl-gens">${e.bloques.map(n => `<li><strong>${esc(n)}</strong><button type="button" class="cl-suivre" data-cl="debloquer" data-nom="${esc(n)}">Débloquer</button></li>`).join("")}</ul>` : ""}
      ${neuf ? "" : `<button type="button" class="btn btn-ghost btn-sm cl-quitter" data-cl="quitter">Supprimer mon profil</button>`}`);
}
function clubProposer() {
  syncActive(); const l = getPrograms(); if (!l.length) { toast("Crée d'abord un programme.", 3000); return; }
  clubFeuille("Proposer un programme", "Les autres verront les séances, les exercices et tes notes. Pas tes charges.", `<form id="cl-proposer">
      <label class="sg-champ">Lequel ?<select name="prog">${l.map(p => `<option value="${esc(p.id)}"${p.id === getActiveId() ? " selected" : ""}>${esc(p.nom)}</option>`).join("")}</select></label>
      <label class="sg-champ">En une phrase, pour qui ?<textarea name="mot" rows="2" maxlength="140" placeholder="Ex. : pour reprendre après une pause."></textarea></label>
      <button type="submit" class="btn btn-primary cl-large">Proposer</button></form>`);
}
/* Une publication de séance : un nom, quatre chiffres et les exercices, pour qu'un autre puisse la refaire. Ni lieu, ni notes ;
   les charges ne se montrent que selon « Mes records ». */
function clubExos(r) {
  const milieu = l => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
  return (r.exercises || []).map(e => { const s = (e.sets || []).filter(x => x && (x.reps > 0 || x.secondes > 0)), t = s.filter(x => x.reps > 0); return s.length && EXERCISES.some(x => x.id === e.exId) ? { id: e.exId, n: s.length, r: Math.round(milieu(t.length ? t.map(x => x.reps) : s.map(x => x.secondes))), p: Math.max(0, ...s.map(x => x.poids || 0)), ...(t.length ? {} : { s: true }) } : null; }).filter(Boolean);
}
function clubSeance(r) {
  const v = Math.round(r.volume || 0), g = caratsParSeance().get(r.id);
  return { titre: nomSeance(r.nom), chiffres: [["Temps", `${Math.max(1, Math.round((r.dureeMs || 0) / 6e4))} min`], ...(v ? [["Volume", v >= 1000 ? `${(v / 1000).toFixed(1).replace(".", ",")} t` : `${v} kg`]] : []), ["Séries", String(r.nbSeries || 0)]], carats: g ? g.carats : 0, exos: clubExos(r).length ? clubExos(r) : undefined };
}
function clubPublier() {
  const r = getHistory().filter(x => x && x.date && x.nbSeries).sort((a, b) => a.date - b.date).at(-1), c = r && clubSeance(r);
  clubFeuille("Publier", "", `<form id="cl-photo">
      ${c ? `<label class="set-row set-check"><span class="set-lab">Ma dernière séance<span class="set-sub">${esc(c.titre)}, ${c.chiffres.map(x => x[0] === "Séries" ? `${x[1]} séries` : x[1]).join(", ")}${c.exos ? ", et la liste des exercices" : ""}</span></span><input type="checkbox" name="seance" checked></label>` : ""}
      <label class="cl-choix"><input type="file" name="photo" accept="image/*" class="visually-hidden"><span>${icon("image")} Ajouter une photo</span><img alt="" hidden></label>${Club.demo ? "" : `<p class="cl-vide cl-note-photo">Tes amis seulement verront la photo. Tes charges suivent le réglage « Mes records ».</p>`}
      <label class="sg-champ">Un mot<textarea name="mot" rows="2" maxlength="140"></textarea></label>
      <p class="part-etat" id="cl-etat" role="status"></p><button type="submit" class="btn btn-primary cl-large">Publier</button></form>`);
}
/* Contre les « ··· » : un petit menu, jamais une fenêtre. Les motifs prennent la place du premier menu. */
function clubActions(b) {
  let pres;
  const id = b.dataset.id, nom = b.dataset.nom, menu = (titre, items) => { if (b.isConnected) pres = b.getBoundingClientRect(); ouvreMenuIci({ pres, titre, items, retour: b }); };
  if (b.hasAttribute("data-moi")) { menu(clubEtat().miens.some(m => m.id === id) ? "Ton programme" : "Ta publication", [{ id: "retirer", ic: "trash", mot: "Supprimer", rouge: true, fait: () => clubRetirer(id, b) }]); return; }
  const membre = f => () => { if (!Club.demo && !clubEtat().pseudo) { clubEnsuite = null; clubProfil(); } else f(); };
  const motifs = [id[0] === "@" && "Faux profil", "Photo choquante ou nudité", "Insulte ou harcèlement", "Conseil dangereux ou dopage", "Ce contenu n'est pas à cette personne", "Autre chose"].filter(Boolean);
  menu(nom, [{ id: "signaler", ic: "alert", mot: "Signaler", fait: membre(() => menu("Pourquoi ?", motifs.map(m => ({ id: "motif", mot: m, fait: () => clubSignaler(id, m, b) })))) },
    { id: "bloquer", ic: "lock", mot: `Bloquer ${nom}`, rouge: true, fait: membre(() => { clubBascule("bloques", nom); clubEcrire({ suivis: clubEtat().suivis.filter(n => n !== nom) }); clubFini(`Tu ne verras plus ${nom}.`); }) }]);
}
function clubSignaler(id, motif, b) {
  const avis = b.closest(".cl-avis"), mot = "Merci. Ce contenu est masqué pour toi.";
  if (Club.demo) clubBascule("masques", id); else Club.signaler(id, motif);
  if (avis) { renderClub(); clubAvisHtml(clubProg); toast(mot, 3500); } else clubFini(mot);      // un avis signalé ne ferme pas le programme qu'on lisait
}
async function clubRetirer(id, b) {
  const l = b.closest(".cl-post, .cl-prog"); if (l) l.classList.add("cl-part");
  if (await clubTente(() => Club.retirer(id))) clubFini("Supprimé."); else if (l) l.classList.remove("cl-part");
}
/* L'aperçu d'un programme du club, suivi de ses avis. */
let clubProg = null;
async function clubVoir(id, bas) {
  if (!Club.demo) { clubProg = id; if (id[0] === "@" || !Club.ouvrir(id)) { try { await Club.charger(id); } catch (e) { toast(clubMotErreur(e.mot), 3000); return; } if (clubProg !== id) return; } else Club.charger(id).then(d => { if (d.avis.length && clubProg === id && document.getElementById("cl-avis")) clubAvisHtml(id); }, () => {}); }
  const r = Club.ouvrir(id); if (!r) { if (!Club.demo) toast("Ce programme n'a pas pu être lu.", 3000); return; } clubProg = id; clubPage("p" + id, () => clubVoir(id)); partageMontrer(r, "", connuDe(id) ? CONNUS_FAMILLES[connuDe(id).fam][0] : "Programme du club"); if (connuDe(id)) connuFiche(document.getElementById("modal-content"), id); document.querySelector("#modal-content .modal-header").insertAdjacentHTML("afterbegin", clubRetourHtml());
  const v = Club.avis(id), z = document.getElementById("modal-content"), f = Club.programmes("aimes").find(p => p.id === id);
  if (f) z.insertAdjacentHTML("afterbegin", `<div class="cl-tete-photo" aria-hidden="true"><img src="${clubImg(f.img)}" alt="" decoding="async"></div>`);
  if (f && f.auteur.maison) z.querySelector(".modal-header .day-focus").insertAdjacentHTML("afterend", `<p class="cl-lien cl-par">${clubVisage({ carats: 9999 })}<span>Par Ciselé</span></p>`);
  else if (f && !f.moi) z.querySelector(".modal-header .day-focus").insertAdjacentHTML("afterend", `<button type="button" class="cl-lien cl-par" data-cl="personne" data-nom="${esc(f.auteur.nom)}">${clubVisage(f.auteur)}<span>Par ${esc(f.auteur.nom)}</span></button>`);
  if (id[0] === "@" || clubFerme()) return;                                               // le programme que quelqu'un suit : pas d'avis dessus
  z.insertAdjacentHTML("beforeend", `<section class="cl-avis" id="cl-avis"></section>`); clubAvisHtml(id);
  if (v.n) z.querySelector(".modal-header .day-focus").insertAdjacentHTML("afterend", `<button type="button" class="cl-vers-avis" data-cl="vers-avis">${icon("star")} ${clubMoy(v.moy)}, ${v.n} avis</button>`);
  if (bas) requestAnimationFrame(() => document.getElementById("cl-avis")?.scrollIntoView({ block: "start" }));
}
function clubAvisHtml(id) {
  const v = Club.avis(id), moi = clubEtat().miens.some(m => m.id === id), un = (a, c) => `<li><div class="cl-avis-tete">${clubVisage(a.auteur)}<div><strong>${esc(a.auteur.nom)}</strong><span>${clubEtoiles(a.n)}<small>${a.il}</small></span></div>${c}</div>${a.t ? `<p>${esc(a.t)}</p>` : ""}</li>`;
  document.getElementById("cl-avis").innerHTML = `<div class="cl-avis-titre"><h3>Avis</h3>${v.n ? `<span>${clubEtoiles(v.moy)} <b>${clubMoy(v.moy)}</b> sur ${v.n} avis</span>` : ""}</div>
    ${moi ? "" : v.mien ? "" : `<button type="button" class="btn btn-ghost cl-large" data-cl="avis" data-id="${esc(id)}">${icon("star")} Donner mon avis</button>`}
    <ul>${v.mien ? un({ auteur: { ...clubMoi(), nom: clubEtat().pseudo || "Toi" }, n: v.mien.n, il: "ton avis", t: v.mien.t }, `<button type="button" class="cl-suivre" data-cl="avis" data-id="${esc(id)}">Modifier</button>`) : ""}${v.liste.map(a => un(a, clubPlus(a.id, a.auteur.nom))).join("")}</ul>
    ${v.n ? "" : `<p class="cl-vide">Pas encore d'avis.</p>`}`;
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

document.addEventListener("click", async e => {
  const x = e.target.closest && e.target.closest("[data-cl]"); if (!x) return;
  const act = x.dataset.cl, id = x.dataset.id;
  if (!Club.demo && !clubEtat().pseudo && ["aimer", "bravo", "suivre", "rang"].includes(act)) { clubEnsuite = null; clubProfil(); return; }
  if (act === "onglet") { if (!x.parentElement.dataset.glisse) { haptique("leger"); clubOnglet(x.dataset.k); } }
  else if (act === "tri") { clubVue.tri = x.dataset.k; renderClub(); document.querySelector(`[data-cl="tri"][data-k="${x.dataset.k}"]`).focus({ preventScroll: true }); }
  else if (act === "voir") clubVoir(id);
  else if (act === "vers-avis") document.getElementById("cl-avis").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  else if (act === "avis") clubAvecProfil(() => clubAvis(id));
  else if (act === "avis-retirer") { if (!await clubTente(() => Club.noter(clubProg, 0))) return; renderClub(); clubVoir(clubProg, true); toast("Avis supprimé.", 2500); }
  else if (act === "aimer") clubAimer(x);
  else if (act === "defile") { const z = x.closest(".cl-rangee").querySelector("[data-rang]"); z.scrollBy({ left: Number(x.dataset.k) * z.clientWidth * .8, behavior: clubCalme() ? "auto" : "smooth" }); }
  else if (act === "cat") clubCat(x.dataset.k || null);
  else if (act === "bravo") { clubBascule("bravos", id); haptique("leger"); renderClub(); document.querySelector(`.cl-bravo[data-id="${id}"]`)?.focus({ preventScroll: true }); }
  else if (act === "retour") clubRetour();
  else if (act === "profil") clubProfil();
  else if (act === "ma-salle") ouvrirSalles(clubProfil);
  else if (act === "proposer") clubAvecProfil(clubProposer);
  else if (act === "publier") clubAvecProfil(clubPublier);
  else if (act === "qui") { clubVue.qui = x.dataset.k; renderClub(); document.querySelector(`[data-cl="qui"][data-k="${x.dataset.k}"]`).focus({ preventScroll: true }); }
  else if (act === "suivre") clubSuivre(x.dataset.nom);
  else if (act === "personne") clubMembre(x.dataset.nom);
  else if (act === "debloquer") { clubBascule("bloques", x.dataset.nom); x.closest("li").remove(); renderClub(); toast(`${x.dataset.nom} est débloqué.`, 2500); }
  else if (act === "rang") { clubEcrire({ rang: !clubEtat().rang }); renderClub(); }
  else if (act === "plus") clubActions(x);
  else if (act === "entrer") compteOuvrir();
  else if (act === "inviter") clubInvite();
  else if (act === "relire") clubRelire();
  else if (act === "trancher") { if (await clubTente(() => Club.rpc("club_trancher", { genre: x.dataset.genre, id, garder: x.hasAttribute("data-garder") }))) { Club.actualise(true).catch(() => {}); clubRelire(); } }
  else if (act === "repondre") { Club.repondre(x.dataset.nom, x.hasAttribute("data-oui")); haptique("leger"); renderClub(); }
  else if (act === "quitter") { if (await demande("Supprimer ton profil du club ? Tes programmes proposés, avis, favoris et photos publiées partent avec lui. Tes séances ne bougent pas.", { oui: "Supprimer" })) { if (!Club.demo) { if (await clubTente(() => Club.quitter())) clubFini("Ton profil est supprimé."); return; } Club.fil().filter(f => f.moi).forEach(f => Club.retirer(f.id)); localStorage.removeItem(CLUB_CLE); clubFini("Ton profil est supprimé."); } }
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
/* Vers le serveur : le bouton attend la réponse, et un refus se dit à côté du formulaire (ou en bas de l'écran). */
async function clubTente(f, form) {
  if (Club.demo) { f(); return true; } const b = form && form.querySelector('[type="submit"]'); if (b) { if (b.disabled) return false; b.disabled = true; }
  try { await f(); return true; } catch (e) { const t = clubMotErreur(e.mot), z = form && document.getElementById("cl-etat"); if (z) z.textContent = t; else toast(t, 3500); return false; } finally { if (b) b.disabled = false; }
}
async function clubInvite() {
  const url = Natif.estNatif() ? PARTAGE_SITE : location.origin + location.pathname, text = `Rejoins-moi sur Ciselé${clubEtat().pseudo ? `. Mon pseudo : ${clubEtat().pseudo}` : ""}.`;
  if (await Natif.partagerLien({ title: "Inviter sur Ciselé", text, url }) !== null) return;
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast("Invitation copiée.", 2500); } catch { toast("Le partage n'a pas abouti.", 3000); }
}
document.getElementById("modal-content").addEventListener("submit", async e => {
  const f = e.target, dit = t => { document.getElementById("cl-etat").textContent = t; };
  if (f.id === "cl-profil") {
    e.preventDefault(); const p = f.pseudo.value.trim().replace(/\s+/g, " "), neuf = !!f.regles;
    if (!/^[\p{L}\p{N} ._-]{2,20}$/u.test(p)) { dit("2 à 20 lettres, chiffres, points ou tirets."); f.pseudo.focus(); return; }
    if (p !== clubEtat().pseudo && Club.pris(p)) { dit("Ce pseudo est déjà pris."); f.pseudo.focus(); return; }
    if (neuf && !f.regles.checked) { dit("Il faut avoir 15 ans et accepter les règles."); return; }
    const o = { pseudo: p, photo: clubPortrait ?? clubEtat().photo, visage: f.visage.value === "" ? null : f.visage.value === "photo" ? "photo" : Number(f.visage.value), rang: f.rang.checked, prive: f.prive.checked, ...(neuf ? {} : { voit: Object.fromEntries(["records", "programme", "salle"].map(k => [k, f.elements["voit-" + k].value])) }) };
    if (!await clubTente(() => Club.demo ? clubEcrire(o) : Club.inscrire(o), f)) return;
    const suite = clubEnsuite; clubEnsuite = null; renderClub(); if (neuf && suite) suite(); else clubFini(neuf ? `Bienvenue, ${p}.` : "Profil enregistré.");
  } else if (f.id === "cl-avis-form") {
    e.preventDefault(); const n = Number(f.elements.n.value); if (!n) { dit("Choisis une note, de 1 à 5 étoiles."); return; }
    if (!await clubTente(() => Club.noter(clubProg, n, partTexte(f.elements.t.value, 300)), f)) return; haptique("succes"); renderClub(); clubVoir(clubProg, true); toast("Merci pour ton avis.", 2500);
  } else if (f.id === "cl-proposer") {
    e.preventDefault(); const p = getPrograms().find(x => x.id === f.prog.value); if (!p) return;
    const mot = partTexte(f.mot.value, 140); if (!await clubTente(() => Club.demo ? clubEcrire({ miens: [...clubEtat().miens, { id: "m" + Date.now(), but: p.objectif, c: partageCompact(p), mot }] }) : Club.proposer({ mot, but: p.objectif, niveau: p.niveau, lieu: p.materiel, img: ({ force: "force", forme: "soir" })[p.objectif] || "rack", contenu: clubContenu(p, true) }), f)) return; clubVue.onglet = "programmes"; clubVue.tri = "nouveaux"; clubVue.cat = "tout"; clubFini("Programme proposé.");
  } else if (f.id === "cl-photo") {
    e.preventDefault(); const src = f.querySelector("img").src, photo = /^data:image\/jpeg/.test(src), avec = f.seance && f.seance.checked, mot = partTexte(f.mot.value, 140);
    if (!photo && !avec) { dit("Ajoute une photo" + (f.seance ? " ou ta séance." : ".")); return; }
    const r = avec && getHistory().filter(x => x && x.date && x.nbSeries).sort((a, b) => a.date - b.date).at(-1);
    if (!await clubTente(() => Club.publier({ ...(r ? clubSeance(r) : {}), type: r ? "seance" : "photo", src: photo ? src : undefined, mot }), f)) return; clubVue.onglet = "fil"; clubVue.qui = "tous"; clubVue.cherche = ""; clubFini("Publié.");
  }
});
let clubLa = false;
new MutationObserver(() => { const v = document.getElementById("view-club"); if (!v.classList.contains("active")) { clubLa = false; return; } renderClub(); if (!clubLa) { clubLa = true; clubJoue(v.querySelector(".cl-onglet.active")); clubBrancher(); } }).observe(document.getElementById("view-club"), { attributes: true, attributeFilter: ["class"] });
