/* =========================================================
   Ciselé, le Club, côté serveur : la vraie source, avec les mêmes fonctions que ClubDemo (js/club.js).
   L'écran lit une photo du club gardée ici (`v`), rafraîchie quand on ouvre l'onglet : il se dessine tout de suite, même sans réseau.
   Chaque geste change d'abord cette photo, puis part ; refusé, on redemande l'état au serveur.
   Ce qu'on a le droit de voir est décidé là-bas (serveur/club.sql), jamais ici. Aucune personne inventée : seuls les programmes
   de l'app, signés Ciselé, sont là d'avance.
   Hors du préfixe « gymcoach. », donc propres à l'appareil : carat.club (la photo du club), carat.clubEnvoi (ce qui a déjà été envoyé), carat.clubVu (la dernière publication vue).
   ========================================================= */
const CLUB_GARDE = "carat.club", CLUB_ENVOI = "carat.clubEnvoi";
const clubJ = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const clubMotErreur = m => ({ pris: "Ce pseudo est déjà pris.", pseudo: "Ce pseudo n'est pas possible.", mot: "Un mot de ce texte n'est pas accepté.", lien: "Pas de lien, d'adresse ni de numéro.", trop: "C'est beaucoup pour aujourd'hui. Réessaie demain.", suspendu: "Ton profil est suspendu.", regles: "Il faut avoir 15 ans et accepter les règles.", absent: "Ce n'est plus visible.", reseau: "Pas de réseau pour l'instant. Réessaie." }[m] || "Ça n'a pas marché. Réessaie.");
function clubIl(d) {
  const m = Math.max(0, Math.floor((Date.now() - new Date(d)) / 6e4)), j = Math.floor(m / 1440), s = (n, u) => `il y a ${n} ${u}${n > 1 && !u.endsWith("s") ? "s" : ""}`;
  return m < 2 ? "à l'instant" : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.floor(m / 60)} h` : j === 1 ? "hier" : j < 7 ? s(j, "jour") : j < 31 ? s(Math.floor(j / 7), "semaine") : s(Math.floor(j / 30.5), "mois");
}

const ClubVrai = (function () {
  const MAISON = { nom: "Ciselé", visage: null, carats: 0, maison: true }, IMGS = ["force", "epaules", "barre", "dos", "halteres", "rack", "tapis", "disques", "cordes", "soir", "course", "garage", "epaule", "aube"];
  const GROUPES = { quadriceps: "squat", "ischios-fessiers": "sol", mollets: "squat", dos: "dos", lombaires: "sol", pectoraux: "barre", epaules: "epaules", biceps: "halteres", triceps: "mains", "avant-bras": "mains", abdominaux: "tapis" };
  let v = null, uid = null, quand = 0, cours = null, file = Promise.resolve(), attente = 0, dernier = "", q = { t: "", l: null, n: 0 };
  const photos = new Map(), details = new Map(), fiches = new Map(), images = new Map(), nb = x => Number(x) || 0;
  const rpc = async (nom, corps = {}) => { try { return await compteDonnees("/rest/v1/rpc/" + nom, { methode: "POST", corps }); } catch (e) { if (e.code === "reseau") e.mot = "reseau"; throw e; } };
  const redessine = () => clubRedessine();

  /* ---------- Ce qui arrive : complété et vérifié, jamais cru sur parole ---------- */
  const pers = p => p && { ...p, nom: String(p.nom || ""), carats: nb(p.carats), visage: p.visage === "photo" ? photos.has(p.nom) ? "photo" : null : Number.isInteger(p.visage) && p.visage < CLUB_VISAGES ? p.visage : null, photo: photos.get(p.nom) || "", teSuit: !!p.teSuit, abonnes: nb(p.abonnes), suit: nb(p.suit), mois: nb(p.mois), semaine: nb(p.semaine), semaines: nb(p.semaines), jours: nb(p.jours), but: CLUB_BUTS[p.but] ? p.but : "", salle: p.salle || "", records: p.records || null };
  const age = d => Math.floor((Date.now() - new Date(d)) / 864e5);
  const prog = g => ({ ...g, favoris: nb(g.favoris), mois: nb(g.mois), jours: nb(g.jours), img: IMGS.includes(g.img) ? g.img : "barre", auteur: g.moi ? { ...clubMoi(), nom: v.moi.nom } : pers(g.auteur), aime: v.favoris.includes(g.id), fans: [], age: age(g.cree), but: CLUB_BUTS[g.but] ? g.but : "", lieu: g.lieu || "", niveau: g.niveau || "", duree: nb(g.duree), mot: g.mot || "", sous: [`${nb(g.jours)} séance${nb(g.jours) > 1 ? "s" : ""}`, CLUB_BUTS[g.but]].filter(Boolean).join(", ") });
  const post = f => {
    const exos = (f.exos || []).filter(x => clubExo(x.id)).map(x => ({ id: x.id, n: nb(x.n), r: nb(x.r), p: nb(x.p), s: !!x.s })), p = f.prog && api.programmes("aimes").find(x => x.id === f.prog), g = exos.length && clubExo(exos[0].id).groupe;
    return { ...f, auteur: f.moi ? { ...clubMoi(), nom: v.moi.nom } : pers(f.auteur), il: clubIl(f.cree), bravos: (f.bravos || []).map(pers), nbravos: nb(f.nbravos), carats: nb(f.carats), chiffres: f.chiffres && f.chiffres.length ? f.chiffres.map(c => [String(c[0]), String(c[1])]) : null, exos: exos.length ? exos : null, prog: p || null, img: f.type === "seance" && !f.photo ? GROUPES[g] || "barre" : null, src: f.photo ? images.get(f.id) || "" : null, attend: !!f.photo };
  };
  const garde = () => { try { localStorage.setItem(CLUB_GARDE, JSON.stringify({ uid, v })); } catch { localStorage.removeItem(CLUB_GARDE); } };

  /* ---------- Ce qui part : un geste après l'autre, dans l'ordre ---------- */
  const envoie = (nom, corps, vite = true) => { attente++; const p = file.then(() => rpc(nom, corps)); file = p.catch(() => {}).then(() => { attente--; }); if (vite) p.catch(e => { toast(clubMotErreur(e.mot), 3500); relit(); }); garde(); return p; };
  const relit = () => actualise(true).catch(() => {});                     // le geste est fait : si la relecture échoue, la prochaine ouverture s'en charge
  async function actualise(force) {
    if (cours) return cours; if (!force && Date.now() - quand < 20000 || !compteSession()) return;
    return cours = (async () => {
      await file; const id = compteSession()?.id, n = await rpc("club_tout"), t = JSON.stringify(n); quand = Date.now(); if (compteSession()?.id !== id || attente) return;
      const change = t !== dernier || uid !== id; v = n; uid = id; dernier = t; garde(); details.clear(); fiches.clear(); if (change) redessine(); chercheVisages();
    })().finally(() => { cours = null; });
  }
  /* Les photos de profil des amis, par paquets, une fois par ouverture de l'app (ou quand elles changent). */
  const vues = new Map();
  async function chercheVisages() {
    const l = [...v.gens, ...v.demandes].filter(p => p.photo && vues.get(p.nom) !== p.photo); if (!l.length) return; l.forEach(p => vues.set(p.nom, p.photo));
    for (let i = 0; i < l.length; i += 40) try { for (const [n, s] of Object.entries(await rpc("club_visages", { noms: l.slice(i, i + 40).map(p => p.nom) }))) if (clubPhotoOk(s)) photos.set(n, s); } catch { l.slice(i, i + 40).forEach(p => vues.delete(p.nom)); }
    redessine();
  }
  async function image(id) { if (images.has(id)) return images.get(id); images.set(id, ""); try { const u = URL.createObjectURL(await compteDonnees(`/storage/v1/object/authenticated/club/${id}.jpg`, { brut: true })); images.set(id, u); return u; } catch { images.delete(id); return ""; } }
  const lieu = () => { const s = typeof salleFavorite === "function" && salleFavorite(); return s ? { salle: salleNom(s), osm: s.osm || "" } : { salle: "", osm: "" }; };
  const range = p => { v.gens = [...v.gens.filter(g => g.nom !== p.nom), p]; };

  const api = {
    demo: false,
    /* Reprend la dernière photo du club, si elle est bien à ce compte. */
    reprend() { const s = compteSession(), g = clubJ(CLUB_GARDE); if (!s) { v = null; return false; } if (v && uid === s.id) return true; if (g && g.uid === s.id && g.v && Array.isArray(g.v.gens)) { v = g.v; uid = g.uid; return true; } v = null; return false; },
    actualise, image, rpc, la: () => !!v, frais: () => v.fil.filter(f => !f.moi && !(v.moi && f.auteur.nom === v.moi.nom)).reduce((a, f) => f.cree > a ? f.cree : a, ""), moi: () => v && v.moi, demandes: () => v.demandes.map(pers), equipe: () => v.equipe,
    oublie() { v = null; uid = null; quand = 0; dernier = ""; photos.clear(); vues.clear(); images.clear(); details.clear(); fiches.clear(); localStorage.removeItem(CLUB_GARDE); localStorage.removeItem(CLUB_ENVOI); },
    etat(ici) {
      const m = v.moi, base = { ...ici, suivis: v.gens.filter(g => g.suivi === "oui").map(g => g.nom), attente: v.gens.filter(g => g.suivi === "demande").map(g => g.nom), favoris: v.favoris, bravos: v.bravos, masques: [], bloques: v.bloques, miens: v.programmes.filter(p => p.moi), avis: v.avis };
      return m ? { ...base, pseudo: m.nom, photo: clubPhotoOk(m.image) ? m.image : "", visage: m.visage === "photo" && !clubPhotoOk(m.image) ? null : m.visage, rang: m.rang, prive: m.prive, salle: m.salle || "", voit: m.voit, suspendu: m.suspendu } : { ...base, pseudo: "", salle: lieu().salle, brouillon: ici.pseudo };
    },
    /* Un réglage changé hors de la fenêtre du profil (classement, salle préférée). */
    ecrire(o) { if (!v.moi) return; const l = lieu(), e = {}; for (const k of ["rang", "prive"]) if (k in o) v.moi[k] = e[k] = o[k]; if ("salle" in o) { v.moi.salle = l.salle; Object.assign(e, l); } if (Object.keys(e).length) envoie("club_profil", { o: e }); },
    async inscrire(o) {
      const neuf = !v.moi; await envoie("club_profil", { o: { pseudo: o.pseudo, visage: o.visage === null ? null : String(o.visage), image: o.photo || null, rang: o.rang, prive: o.prive, ...(o.voit ? { voit: o.voit } : {}), ...(neuf ? { regles: true } : {}), ...lieu() } }, false);
      localStorage.removeItem(CLUB_ENVOI); await actualise(true); if (!v.moi) throw new CompteErreur("refus", 0); clubProgres();
    },
    bascule(cle, id) {
      if (cle === "favoris") { const y = v.favoris.includes(id); v.favoris = y ? v.favoris.filter(x => x !== id) : [...v.favoris, id]; const p = v.programmes.find(x => x.id === id) || (v.comptes[id] ||= { favoris: 0, mois: 0, n: 0, moy: 0 }), d = y ? -1 : 1; p.favoris = Math.max(0, nb(p.favoris) + d); p.mois = Math.max(0, nb(p.mois) + d); envoie("club_favori", { id, oui: !y }); return !y; }
      if (cle === "bravos") { const y = v.bravos.includes(id), f = v.fil.find(x => x.id === id); v.bravos = y ? v.bravos.filter(x => x !== id) : [...v.bravos, id]; if (f) f.nbravos = Math.max(0, nb(f.nbravos) + (y ? -1 : 1)); envoie("club_bravo", { id, oui: !y }); return !y; }
      if (cle === "suivis") { const p = v.gens.find(g => g.nom === id) || q.l && q.l.find(g => g.nom === id) || fiches.get(id) || { nom: id }, y = !!p.suivi; range({ ...p, suivi: y ? null : p.prive ? "demande" : "oui", abonnes: Math.max(0, nb(p.abonnes) + (y ? p.suivi === "oui" ? -1 : 0 : p.prive ? 0 : 1)) }); envoie("club_suivre", { nom: id, oui: !y }).then(() => { if (!y && !p.prive && p.teSuit) relit(); }, () => {}); return !y; }
      if (cle === "bloques") { const y = v.bloques.includes(id); if (y) v.bloques = v.bloques.filter(x => x !== id); else { v.bloques = [...v.bloques, id]; v.gens = v.gens.filter(g => g.nom !== id); v.fil = v.fil.filter(f => f.auteur.nom !== id); v.programmes = v.programmes.filter(p => p.auteur.nom !== id); v.demandes = v.demandes.filter(p => p.nom !== id); } envoie("club_bloquer", { nom: id, oui: !y }).then(relit, () => {}); return !y; }
    },
    signaler(id, motif) { const m = id[0] === "@" ? id.slice(1) : null; if (m) { v.gens = v.gens.filter(g => g.nom !== m); } v.fil = v.fil.filter(f => f.id !== id && f.auteur.nom !== m); v.programmes = v.programmes.filter(p => p.id !== id && p.auteur.nom !== m); details.forEach(d => { d.avis = d.avis.filter(a => a.id !== id); }); envoie("club_signaler", { cible: id, motif }); },
    repondre(nom, oui) { v.demandes = v.demandes.filter(p => p.nom !== nom); envoie("club_repondre", { nom, oui }).then(relit, () => {}); },

    /* ---------- Les programmes : ceux de l'app, puis ceux des membres ---------- */
    programmes(tri) {
      const l = ClubDemo.maison().map(p => { const c = v.comptes[p.id] || {}; return { ...p, auteur: MAISON, moi: false, aime: v.favoris.includes(p.id), favoris: nb(c.favoris), mois: nb(c.mois), n: nb(c.n), moy: nb(c.moy), fans: [], age: 999 }; }).concat(v.programmes.map(prog));
      const note = p => (nb(p.moy) * nb(p.n) + 40) / (nb(p.n) + 10); l.sort({ moment: (a, b) => b.mois - a.mois || b.favoris - a.favoris, aimes: (a, b) => b.favoris - a.favoris, nouveaux: (a, b) => a.age - b.age, notes: (a, b) => note(b) - note(a) }[tri] || (() => 0));
      return tri === "favoris" ? l.filter(p => p.aime) : l;
    },
    avis(id) { const p = this.programmes("aimes").find(x => x.id === id) || {}, d = details.get(id); return { n: nb(p.n), moy: nb(p.moy), mien: v.avis.find(a => a.id === id), liste: (d ? d.avis : []).map(a => ({ id: a.id, auteur: pers(a.auteur), n: nb(a.n), il: clubIl(a.cree), t: a.t || "" })) }; },
    async noter(id, n, t = "") { await envoie("club_avis", { id, note: n, mot: t }, false); details.delete(id); await relit(); await this.charger(id).catch(() => {}); },
    async charger(id) { if (!details.has(id)) details.set(id, await rpc("club_programme", { id })); return details.get(id); },
    ouvrir(id) { const m = ClubDemo.maison().find(p => p.id === id); if (m) return ClubDemo.ouvrir(id); const d = details.get(id); return d && d.contenu ? partageProgramme(d.contenu) : null; },

    /* ---------- Les personnes ---------- */
    membres() { return v.gens.map(pers); },
    membre(nom) {
      const g = fiches.get(nom) || v.gens.find(x => x.nom === nom) || q.l && q.l.find(x => x.nom === nom); if (!g) return null; const f = fiches.get(nom), m = pers(g), ici = v.gens.find(x => x.nom === nom); if (ici) { m.suivi = ici.suivi; m.abonnes = nb(ici.abonnes ?? m.abonnes); }
      const seances = f && !f.ferme ? (f.seances || []).map(post).filter(s => s.exos).map(s => ({ ...s, chiffres: s.chiffres || [] })) : [];
      return { ...m, charge: !!f, seances, programmes: f ? (f.programmes || []).map(prog) : [], suitProg: m.prog ? { id: "@" + nom, nom: m.prog.nom || "Son programme", img: IMGS[nom.length % IMGS.length], jours: nb(m.prog.jours), sous: "" } : null };
    },
    async fiche(nom) { const f = await rpc("club_membre", { nom }); fiches.set(nom, f); if (f.photo && vues.get(nom) !== f.photo) { vues.set(nom, f.photo); try { const s = (await rpc("club_visages", { noms: [nom] }))[nom]; if (clubPhotoOk(s)) photos.set(nom, s); } catch { vues.delete(nom); } } return f; },
    /* null : la réponse arrive, et la liste se redessinera. */
    chercher(t) {
      if (clubPlat(t).length < 2) return []; if (q.t === t) return q.l && q.l.map(p => ({ ...pers(p), raison: p.raison ? esc(p.raison) : "" })); const n = ++q.n; q = { t, l: null, n };
      setTimeout(async () => { if (q.n !== n) return; let l = []; try { l = await rpc("club_chercher", { texte: t }); } catch (e) { toast(clubMotErreur(e.mot), 3000); } if (q.n !== n) return; q.l = l; const z = document.getElementById("cl-liste"); if (z && clubVue.cherche.trim() === t) { z.innerHTML = clubTrouve(); document.getElementById("club-contenu")._net = false; } }, 300); return null;
    },
    decouvrir() { return ClubDemo.decouvrir.call({ membres: () => api.membres().filter(m => !m.suivi && (!m.prive || m.teSuit)) }); },
    pris: () => false,                                                     // seul le serveur le sait : il répond à l'enregistrement
    classement(qui = "niveau", quoi = "semaine") { return clubClasser(this.membres().filter(m => m.rang), qui, quoi, m => m.groupe, m => m.semaine); },
    fil() { return v.fil.map(post).filter(f => f.type !== "programme" || f.prog); },
    defi() { const d = ClubDemo.defi(); return { ...d, groupe: Math.max(nb(v.defi.groupe), d.fait), avec: (v.defi.avec || []).map(pers) }; },
    async proposer(o) { await envoie("club_proposer", { o }, false); await relit(); },
    async publier(o) {
      const { src, ...reste } = o, id = await envoie("club_publier", { o: { ...reste, photo: !!src } }, false);
      if (src) try { await compteDonnees(`/storage/v1/object/club/${id}.jpg`, { methode: "POST", corps: await (await fetch(src)).blob(), entetes: { "Content-Type": "image/jpeg" } }); images.set(id, src); } catch (e) { await rpc("club_retirer", { id }).catch(() => {}); if (e.code === "reseau") e.mot = "reseau"; throw e; }
      await relit();
    },
    async retirer(id) { const f = v.fil.find(x => x.id === id); if (f && f.photo) await compteDonnees("/storage/v1/object/club", { methode: "DELETE", corps: { prefixes: [id + ".jpg"] } }); await envoie("club_retirer", { id }, false); await relit(); },
    /* Les images d'abord : sans la publication, plus personne n'aurait le droit de les effacer. */
    async photosOter() { const l = await rpc("club_mes_photos"); if (l.length) await compteDonnees("/storage/v1/object/club", { methode: "DELETE", corps: { prefixes: l } }); },
    async quitter() { await this.photosOter(); await envoie("club_quitter", {}, false); localStorage.removeItem(CLUB_ENVOI); await relit(); }
  };
  return api;
})();

/* ---------- Où l'on en est, envoyé à l'ouverture du club et après une séance, seulement si quelque chose a changé ---------- */
function clubProgres() {
  if (Club.demo || !ClubVrai.moi() || ClubVrai.moi().suspendu) return; const e = clubEtat(), p = loadJSON(STORAGE_KEYS.profil, null) || {}, actif = getPrograms().find(x => x.id === getActiveId()), d = Club.defi(), r = clubMesRecords();
  /* Le programme suivi part sans ses notes ni ses liens. */
  const court = actif && e.voit.programme !== "personne" ? clubContenu(actif, false) : null;
  const semaines = goalStatus().streak, o = { carats: maPierre().carats, semaine: clubMaSemaine(), mois: d.fait, semaines, but: p.objectif, jours: Number(p.jours) || null, records: e.voit.records === "personne" ? {} : Object.fromEntries(CLUB_LEVES.filter(([id]) => r[id]).map(([id]) => [id, r[id]])), prog: court };
  const t = compteEmpreinte(JSON.stringify([weekKey(Date.now()), o])); if (localStorage.getItem(CLUB_ENVOI) === t) return;
  return ClubVrai.rpc("club_progres", { o }).then(() => { localStorage.setItem(CLUB_ENVOI, t); }, () => {});
}
function clubContenu(p, notes) { const c = partageCompact(p); c.x = c.x.map(x => { const y = [...x]; if (y.length > 9) y[9] = ""; return y; }); if (!notes) c.d = c.d.map(j => [j[0], j[1], j[2].map(l => l.slice(0, 8))]); return c; }

/* ---------- Quel club montrer ----------
   Connecté et le serveur répond : le vrai. Sinon l'aperçu, qui propose de se connecter dès qu'on sait que le vrai existe. */
let clubLeVrai = false, clubEssai = 0;
function clubChoisir() { const vrai = comptePret() && ClubVrai.reprend(); Club = vrai ? ClubVrai : ClubDemo; document.documentElement.toggleAttribute("data-sans-club", !clubOuvert()); return vrai; }
async function clubBrancher() {
  if (!comptePret() || !navigator.onLine) return; const s = compteSession();
  try {
    if (!s) { if (clubLeVrai || Date.now() - clubEssai < 6e5) return; clubEssai = Date.now(); clubLeVrai = await compteAppel("/rest/v1/rpc/club_ouvert", { methode: "POST", corps: {} }) === true; if (clubLeVrai && Club.demo) clubRedessine(); return; }
    if (!Club.demo) await clubProgres(); else if (Date.now() - clubEssai < 6e4) return; clubEssai = Date.now();
    const avant = Club.demo; await ClubVrai.actualise(); if (avant && ClubVrai.la()) { clubChoisir(); clubVue.cat = null; clubRedessine(); clubProgres(); }
  } catch (e) { if (e.statut === 404 && !Club.demo) { ClubVrai.oublie(); clubChoisir(); clubRedessine(); } }                  // le serveur du club n'est pas (ou plus) installé
}
/* À l'ouverture de l'app puis de temps en temps : de quoi allumer la pastille sans ouvrir le club. */
let clubGuet = 0;
function clubGuette() { if (Club.demo || !navigator.onLine || Date.now() - clubGuet < 9e5) return; clubGuet = Date.now(); ClubVrai.actualise().then(clubPoints, () => {}); }
setTimeout(clubGuette, 5000); addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") clubGuette(); });
/* Le serveur a répondu : on redessine, mais jamais sous le doigt. Tant que la personne écrit dans la recherche, touche la page ou la fait glisser, ça attend.
   Et chaque rangée revient là où elle était, même si une ligne s'est ajoutée au-dessus. */
let clubDoigt = false, clubBouge = 0, clubPlusTard = 0;
{ const v = document.getElementById("view-club"), o = { passive: true, capture: true }, note = d => () => { clubDoigt = d; clubBouge = Date.now(); };
  v.addEventListener("touchstart", note(true), o); for (const t of ["touchend", "touchcancel"]) addEventListener(t, note(false), o); addEventListener("scroll", () => { clubBouge = Date.now(); }, o); }
function clubRedessine() {
  clearTimeout(clubPlusTard); if (typeof renderClub !== "function" || !document.getElementById("view-club").classList.contains("active")) return;
  if (document.activeElement?.id === "cl-cherche" || clubDoigt || Date.now() - clubBouge < 500) { clubPlusTard = setTimeout(clubRedessine, 600); return; }
  const rangs = () => [...document.querySelectorAll("#club-contenu :is(.cl-pont, .cl-file, .cl-tris)")].map(x => [x.className + (x.closest(".cl-rangee")?.querySelector("h2")?.textContent || ""), x]), haut = () => document.querySelector("#club-contenu .cl-zone")?.getBoundingClientRect().top;
  const avant = new Map(rangs().map(([k, x]) => [k, x.scrollLeft])), h = haut(); renderClub();
  for (const [k, x] of rangs()) if (avant.get(k)) x.scrollTo({ left: avant.get(k), behavior: "instant" });
  const d = haut() - h; if (h < 0 && d) scrollTo({ top: scrollY + d, behavior: "instant" });
}

/* ---------- Relire les signalements (réservé à l'équipe) ---------- */
async function clubRelire() {
  clubFeuille("À relire", "", `<div class="squelette" style="height:120px"></div>`); let l;
  try { l = await ClubVrai.rpc("club_a_lire"); } catch (e) { document.getElementById("modal-content").insertAdjacentHTML("beforeend", `<p class="cl-vide">${clubMotErreur(e.mot)}</p>`); return; }
  const genre = { profil: "Profil", programme: "Programme", publication: "Publication", avis: "Avis" };
  clubFeuille("À relire", l.length ? "Garder rend le contenu visible et ferme les signalements." : "", l.length ? `<ul class="cl-relire">${l.map(x => `<li><strong>${genre[x.genre]} de ${esc(x.nom || "")}</strong><small>${x.n} signalement${x.n > 1 ? "s" : ""}, ${clubIl(x.depuis)}${x.masque ? ", masqué" : ""}. ${esc((x.motifs || []).join(", "))}</small>
      ${x.texte ? `<p>${esc(x.texte)}</p>` : ""}${x.photo ? `<img alt="Photo signalée" data-pub="${esc(x.id)}">` : x.image && clubPhotoOk(x.image) ? `<img alt="Photo de profil signalée" src="${x.image}">` : ""}
      <div class="cl-deux"><button type="button" class="btn btn-ghost" data-cl="trancher" data-genre="${x.genre}" data-id="${esc(x.id)}" data-garder>Garder</button><button type="button" class="btn btn-danger-ghost" data-cl="trancher" data-genre="${x.genre}" data-id="${esc(x.id)}">${x.genre === "profil" ? "Suspendre" : "Supprimer"}</button></div></li>`).join("")}</ul>` : `<p class="cl-vide">Rien à relire.</p>`);
  clubImages(document.getElementById("modal-content"));
}
/* Les photos publiées ne sont pas publiques : chacune se demande avec sa propre connexion, puis se pose dans l'image déjà là. */
function clubImages(z) { if (!Club.demo) z.querySelectorAll("img[data-pub]").forEach(async i => { const u = await ClubVrai.image(i.dataset.pub); if (u) i.src = u; else if (!i.src) i.remove(); }); }
/* Une séance de plus : ses amis la voient au classement sans qu'on ait à rouvrir le club. */
addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") clubProgres(); });
clubChoisir(); clubPoints();
