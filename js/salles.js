/* =========================================================
   Cisele : tes salles de sport, et ce que chacune change vraiment.
   Une barre et un haltère pèsent pareil partout. Une poulie, non : selon son montage, 40 kg affichés en font 40 ou 20 à tirer.
   Une machine non plus. Pour ces deux familles, et elles seules, les charges, les records et les conseils sont gardés
   salle par salle, et poulie par poulie s'il y en a plusieurs au même endroit.
   Un exercice fait sur du matériel qui change porte `lieu` : « s1 », ou « s1.p2 » pour une deuxième machine. Sans `lieu`,
   c'est la salle de départ (la première notée) : tout ce qui a été fait avant y reste, sans rien convertir.
   gymcoach.salles : { L: [{ id, nom, lieu, osm, postes: [{ id, nom, genre, rapport }], rapport, choix, parti }], fav, base, ici, quand }
   ========================================================= */
const SALLES_CLE = "gymcoach.salles", SL_ENSEIGNES = ["Basic-Fit", "Fitness Park", "KeepCool", "L'Orange Bleue", "On Air", "Neoness", "Gigafit", "Chez moi", "Dehors"], SL_JOUR = 12 * 36e5;
function sallesEtat() {
  const o = loadJSON(SALLES_CLE, null) || {}, t = v => typeof v === "string" ? v : "", r = v => v === 1 || v === 2 ? v : null;
  const L = (Array.isArray(o.L) ? o.L : []).filter(s => s && t(s.id) && t(s.nom)).map(s => ({ id: s.id, nom: t(s.nom).slice(0, 60), lieu: t(s.lieu).slice(0, 80), osm: t(s.osm) || null, rapport: r(s.rapport), parti: !!s.parti,
    choix: s.choix && typeof s.choix === "object" ? s.choix : {}, postes: (Array.isArray(s.postes) ? s.postes : []).filter(p => p && t(p.id) && t(p.nom)).map(p => ({ id: p.id, nom: t(p.nom).slice(0, 40), genre: t(p.genre), rapport: r(p.rapport) })) }));
  const a = id => L.some(s => s.id === id && !s.parti) ? id : null, vives = L.filter(s => !s.parti);
  return { L, fav: a(o.fav) || (vives[0] ? vives[0].id : null), base: L.some(s => s.id === o.base) ? o.base : L[0] ? L[0].id : null, ici: a(o.ici), quand: Number(o.quand) || 0 };
}
function sallesEcrit(f) { const e = sallesEtat(); f(e); saveJSON(SALLES_CLE, e); const s = salleFavorite(); if (typeof clubEtat === "function" && clubEtat().pseudo) clubEcrire({ salle: s ? salleNom(s) : "" }); return e; }
const sallesVives = () => sallesEtat().L.filter(s => !s.parti), salleDe = id => sallesEtat().L.find(s => s.id === id) || null;
const salleNom = s => !s ? "" : s.lieu ? `${s.nom}, ${s.lieu}` : s.nom;
/* « Fitness Park » suffit tant qu'il n'y en a qu'un. */
const salleBref = s => !s ? "" : s.lieu && sallesEtat().L.filter(x => x.nom === s.nom).length > 1 ? `${s.nom}, ${s.lieu.split(",").pop().trim()}` : s.nom;
const salleFavorite = () => { const e = sallesEtat(); return e.L.find(s => s.id === e.fav) || null; };
/* Où tu es : la salle de la séance, celle choisie il y a moins de douze heures, sinon ta préférée. */
function salleIci() { if (typeof live !== "undefined" && live && live.salle && salleDe(live.salle)) return salleDe(live.salle); const e = sallesEtat(); return e.L.find(s => s.id === (e.ici && Date.now() - e.quand < SL_JOUR ? e.ici : e.fav)) || null; }

/* ---------- Le lieu d'un exercice ---------- */
/* « poulie », l'identifiant de la machine, ou null quand la salle ne change rien. */
function lieuGenre(exId) { const m = (allExercisesForUI().find(e => e.id === exId) || {}).materiel; return m === "poulie" ? "poulie" : m === "machine" ? exId : null; }
const exoCle = ex => (ex.exId || ex.nom) + (ex.lieu ? "@" + ex.lieu : "");
const lieuSalle = lieu => salleDe(lieu ? lieu.split(".")[0] : sallesEtat().base);
const lieuPoste = lieu => { const s = lieuSalle(lieu), id = lieu && lieu.split(".")[1]; return s && id ? s.postes.find(p => p.id === id) || null : null; };
const lieuDit = (s, posteId) => { const base = sallesEtat().base; return s.id === base && !posteId ? undefined : posteId ? s.id + "." + posteId : s.id; };
function lieuPour(exId) { const s = salleIci(), g = s && lieuGenre(exId); if (!g) return undefined; const p = s.postes.find(p => p.id === s.choix[exId] && p.genre === g); return lieuDit(s, p && p.id); }
const lieuNom = lieu => { const s = lieuSalle(lieu), p = lieuPoste(lieu); return !s ? "Avant" : salleBref(s) + (p ? `, ${p.nom}` : lieu && lieu.includes(".") ? ", autre machine" : ""); };
/* Combien de kilos affichés pour un kilo à tirer : 1, 2, ou null quand on ne sait pas. */
const lieuRapport = (lieu, genre) => { if (genre !== "poulie") return null; const p = lieu && lieu.includes(".") ? lieuPoste(lieu) : lieuSalle(lieu); return p ? p.rapport : null; };

/* ---------- D'un lieu à l'autre ---------- */
const slForce = s => s.poids > 0 && s.reps > 0 ? s.poids * (1 + s.reps / 30) : 0;
/* Le mieux de chaque lieu pour un exercice : { lieu, best, der: date, force: moyenne des trois dernières séances, n }, le plus récent d'abord. */
function lieuxDe(exId) {
  const m = new Map();
  for (const r of getHistory().slice().sort((a, b) => a.date - b.date)) if (!r.deload) for (const e of r.exercises || []) {
    if (e.exId !== exId) continue; const k = e.lieu || "", top = (e.sets || []).filter(s => s && s.reps > 0).sort((a, b) => (b.poids || 0) - (a.poids || 0) || b.reps - a.reps)[0]; if (!top) continue;
    const o = m.get(k) || { lieu: e.lieu, best: null, forces: [], n: 0 }; o.n++; o.der = r.date; o.forces.push(Math.max(...e.sets.map(slForce))); if (!o.best || (top.poids || 0) > (o.best.poids || 0) || top.poids === o.best.poids && top.reps > o.best.reps) o.best = { poids: top.poids, reps: top.reps, date: r.date }; m.set(k, o);
  }
  return [...m.values()].map(o => ({ ...o, force: o.forces.slice(-3).reduce((a, b) => a + b, 0) / Math.min(3, o.forces.length) })).sort((a, b) => b.der - a.der);
}
/* Ce qu'il faut afficher à `vers` pour tirer autant qu'à `de` : { f, par: "rapport" | "mesure" }, ou null.
   Les deux montages sont connus : c'est un calcul. Sinon, on compare ce qui a été fait aux deux endroits sur les mêmes exercices de poulie. */
function lieuFacteur(de, vers, genre) {
  const a = lieuRapport(de, genre), b = lieuRapport(vers, genre); if (a && b) return { f: b / a, par: "rapport" }; if (genre !== "poulie") return null;
  const ids = new Set(); for (const r of getHistory()) for (const e of r.exercises || []) if (e.lieu === vers) ids.add(e.exId);
  const v = [...ids].filter(id => lieuGenre(id) === "poulie").map(id => { const l = lieuxDe(id), x = l.find(o => o.lieu === de), y = l.find(o => o.lieu === vers); return x && y && x.force > 0 && y.force > 0 ? y.force / x.force : 0; }).filter(Boolean).sort((p, q) => p - q);
  return v.length ? { f: v[v.length >> 1], par: "mesure" } : null;
}
/* Première fois sur ce matériel : ce qu'on y propose, d'après l'endroit le plus récent. Sans rien savoir de la poulie, la moitié : elle peut tirer deux fois plus. */
function lieuEstime(exId, lieu) {
  const genre = lieuGenre(exId), mem = getLastWeights(); if (!genre || (mem[exId + (lieu ? "@" + lieu : "")] || []).length) return null;
  const x = lieuxDe(exId).find(o => o.lieu !== lieu && o.best.poids > 0 && (mem[exId + (o.lieu ? "@" + o.lieu : "")] || []).some(Boolean)); if (!x) return null;
  const s = mem[exId + (x.lieu ? "@" + x.lieu : "")].filter(Boolean)[0], k = lieuFacteur(x.lieu, lieu, genre), pas = pasPoids(exId); if (!(s.poids > 0)) return null;
  const v = Math.max(pas, Math.floor(versAff(s.poids) * (k ? k.f : .5) / pas + 1e-6) * pas);
  return { de: x.lieu, la: { poids: s.poids, reps: s.reps }, poids: versKg(v), reps: s.reps, par: k ? k.par : null };
}
/* Première fois à ce nombre de répétitions : la charge se déduit de ce qu'on faisait à un autre. */
function rangEstime(ex) {
  if (!ex.rang || ex.memoDepart.some(Boolean)) return null; const s = memoCharges(exoCle(ex)).filter(x => x && x.poids > 0 && x.reps > 0).sort((a, b) => maxEstime(b.poids, b.reps) - maxEstime(a.poids, a.reps))[0], r = (String(ex.target).split("×")[1] || "").match(/\d+/g); if (!s || !r) return null;
  const pas = pasPoids(ex.exId), v = Math.max(pas, Math.floor(versAff(maxEstime(s.poids, s.reps) / maxEstime(1, Number(r.at(-1)) + 2)) / pas + 1e-6) * pas); return { rang: true, la: { poids: s.poids, reps: s.reps }, poids: versKg(v), reps: Number(r[0]) };
}
function lieuEstimeMot(ex) {
  if (ex.estime.rang) return `Première fois en ${ex.target}. D'après tes ${fmtPoids(ex.estime.la.poids)} × ${ex.estime.la.reps}, commence vers ${fmtPoids(ex.estime.poids)}.`;
  const e = ex.estime, la = `À ${lieuNom(e.de)}, tu faisais ${fmtPoids(e.la.poids)} × ${e.la.reps}`, v = fmtPoids(e.poids);
  return `Première fois ici. ${la}. ` + (e.par === "rapport" ? `D'après les deux poulies, ça fait ${v} affichés ici.` : e.par === "mesure" ? `D'après tes autres exercices, compte environ ${v} ici.` : `Rien ne dit que ça tire pareil : essaie d'abord ${v}, puis ajuste.`);
}
/* Pose le lieu et la mémoire d'un exercice de séance, d'après la salle du moment. */
function lieuPose(ex) {
  const l = lieuPour(ex.exId); if (l) ex.lieu = l; else delete ex.lieu;
  if (ex.paliers) return ondeCalcule(ex);                                   // séries en pourcentages : la charge vient du max
  ex.memoDepart = memoCharges(memoCle(ex)).map(s => s && { poids: s.poids, reps: s.reps, rir: s.rir, secondes: s.secondes ?? null });
  const e = lieuEstime(ex.exId, ex.lieu) || rangEstime(ex); if (e) ex.estime = e; else delete ex.estime; return ex;
}

/* ---------- En séance ---------- */
function salleChange(id) {
  sallesEcrit(e => { e.ici = id; e.quand = Date.now(); });
  if (typeof live === "undefined" || !live) return; live.salle = id; let n = 0;
  for (const ex of live.exercises) if (!ex.sets.length && lieuGenre(ex.exId)) { const avant = exoCle(ex); lieuPose(ex); if (exoCle(ex) !== avant) { n++; delete ex.charge; delete ex.chargeNon; const s = saisieDe(ex); for (const k in s) if (/:(poids|reps)$/.test(k)) delete s[k]; } }
  saveLive(); renderLiveExercises(); salleBadge(); if (n) toast(`${n} exercice${n > 1 ? "s" : ""} réglé${n > 1 ? "s" : ""} pour cette salle.`, 2800);
}
/* Le nom de la salle, sous le titre de la séance. */
function salleBadge() { const z = document.getElementById("live-salle"); if (!z || !live) return; const s = salleDe(live.salle); z.innerHTML = `${icon("pin")}<span>${s ? esc(salleBref(s)) : "Où es-tu ?"}</span>`; z.setAttribute("aria-label", s ? `${salleNom(s)}. Changer de salle` : "Dire dans quelle salle tu es"); }
/* Sous une poulie ou une machine : laquelle, et ce qu'elle tire vraiment. */
function lieuLigneHtml(ex, i) {
  const g = live.salle && lieuGenre(ex.exId), s = g && salleDe(live.salle); if (!s) return "";
  const p = lieuPoste(ex.lieu), r = lieuRapport(ex.lieu, g);
  return `<button type="button" class="ex-lieu" data-sl="poste" data-i="${i}">${icon("pin")}<span>${esc(p ? p.nom : salleBref(s))}${r === 2 ? " : la moitié de l'affiché" : r === 1 ? " : le poids affiché" : g === "poulie" ? " : quelle poulie ?" : ""}</span>${icon("chevron-right")}</button>`;
}

/* ---------- Les fenêtres ---------- */
const slFeuille = (titre, sous, corps) => { const h = document.getElementById("modal-content"); h.innerHTML = `<div class="modal-header"><div><h2>${titre}</h2>${sous ? `<p class="day-focus">${sous}</p>` : ""}</div></div><div class="sl">${corps}</div>`; openSheet(); };
let slRetour = null;                                                       // ce qui se rouvre une fois la salle choisie (profil du club)
function ouvrirSalles(retour) {
  if (retour !== undefined) slRetour = retour; const l = sallesVives(), e = sallesEtat(), enSeance = typeof live !== "undefined" && !!live, ici = enSeance ? live.salle : null; if (!l.length) return salleAjoute();
  slFeuille(enSeance ? "Où es-tu ?" : "Tes salles", "Barres et haltères pèsent pareil partout. Tes charges de poulies et de machines sont gardées salle par salle.", `<ul class="sl-liste">${l.map(s => `<li>
      <button type="button" class="sl-une" data-sl="${enSeance ? "prendre" : slRetour ? "garder" : "voir"}" data-id="${s.id}"${enSeance ? ` aria-pressed="${s.id === ici}"` : ""}>${icon(s.id === ici ? "tick" : "pin")}<span><strong>${esc(s.nom)}</strong>${s.lieu ? `<small>${esc(s.lieu)}</small>` : ""}</span></button>
      ${enSeance ? `<button type="button" class="btn-ic" data-sl="voir" data-id="${s.id}" aria-label="Modifier ${esc(salleNom(s))}">${icon("pencil")}</button>` : `<button type="button" class="btn-ic sl-fav" data-sl="fav" data-id="${s.id}" aria-pressed="${s.id === e.fav}" aria-label="Salle préférée : ${esc(salleNom(s))}">${icon("star", s.id === e.fav ? "on" : "")}</button>`}</li>`).join("")}</ul>
    <button type="button" class="btn btn-ghost sl-large" data-sl="ajouter">${icon("plus")} Ajouter une salle</button>`);
}
function salleAjoute() {
  slFeuille("Ta salle de sport", sallesVives().length ? "" : "Tes charges de poulies et de machines y seront gardées à part.", `<form id="sl-form" autocomplete="off">
      <div class="sl-puces" role="group" aria-label="Enseignes">${SL_ENSEIGNES.map(n => `<button type="button" class="chip" data-sl="enseigne">${esc(n)}</button>`).join("")}</div>
      <label class="sg-champ">Nom de la salle<input type="text" name="nom" maxlength="60" placeholder="Basic-Fit" value="${esc(sallesVives().length ? "" : clubEtat().salle)}" enterkeyhint="next"></label>
      <label class="sg-champ">Ville, quartier ou rue<input type="text" name="lieu" maxlength="80" placeholder="Nantes, rue de Strasbourg" enterkeyhint="search"></label>
      <button type="button" class="btn btn-ghost sl-large" data-sl="chercher">${icon("search")} Trouver l'adresse exacte</button>
      <div id="sl-trouve" aria-live="polite"></div><p class="part-etat" id="sl-etat" role="status"></p>
      <button type="submit" class="btn btn-primary sl-large">Ajouter</button></form>`);
}
/* L'adresse exacte, dans OpenStreetMap (service Photon de Komoot). Rien ne part sans ce bouton, et seuls ces deux champs partent. */
const SL_PHOTON = "https://photon.komoot.io/api/"; let slTrouves = [];
async function salleCherche() {
  const f = document.getElementById("sl-form"), z = document.getElementById("sl-trouve"), et = document.getElementById("sl-etat"), q = `${f.nom.value} ${f.lieu.value}`.trim().replace(/\s+/g, " "); et.textContent = "";
  if (q.length < 3) { et.textContent = "Écris au moins l'enseigne et la ville."; f.nom.focus(); return; }
  z.innerHTML = `<p class="sl-attend">Recherche…</p>`; const stop = new AbortController(), t = setTimeout(() => stop.abort(), 8000);
  try {
    /* Les salles de sport d'abord ; si la carte a rangé celle-ci ailleurs (complexe, parc de rue), une seconde recherche sans filtre. */
    const lit = async tag => { const r = await fetch(`${SL_PHOTON}?${new URLSearchParams([["q", q], ["lang", "fr"], ["limit", "8"], ...(tag ? [["osm_tag", tag]] : [])])}`, { signal: stop.signal, referrerPolicy: "no-referrer" }); if (!r.ok) throw new Error(r.status); return ((await r.json()).features || []).map(x => x.properties || {}).filter(p => p.name); };
    let L = await lit("leisure:fitness_centre"); if (!L.length) L = (await lit()).filter(p => p.osm_key === "leisure" || p.osm_key === "sport" || p.osm_value === "gym");
    const vus = new Set(); slTrouves = L.map(p => ({ nom: String(p.name).slice(0, 60), lieu: [[p.housenumber, p.street].filter(Boolean).join(" "), p.city || p.town || p.village].filter(Boolean).join(", ").slice(0, 80), osm: `${p.osm_type || ""}${p.osm_id || ""}` })).filter(x => { const k = x.nom + x.lieu; return !vus.has(k) && vus.add(k); });
    if (!z.isConnected) return; z.innerHTML = slTrouves.length ? `<ul class="sl-liste">${slTrouves.map((x, i) => `<li><button type="button" class="sl-une" data-sl="trouve" data-k="${i}">${icon("pin")}<span><strong>${esc(x.nom)}</strong><small>${esc(x.lieu)}</small></span></button></li>`).join("")}</ul><p class="sl-source">Adresses : © OpenStreetMap</p>` : `<p class="sl-attend">Rien trouvé. Garde ce que tu as écrit, ça suffit.</p>`;
  } catch { if (z.isConnected) z.innerHTML = `<p class="sl-attend">La recherche ne répond pas. Garde ce que tu as écrit, ça suffit.</p>`; } finally { clearTimeout(t); }
}
function salleCree(x) {
  const id = "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), enSeance = typeof live !== "undefined" && !!live;
  const la = sallesVives().find(s => x.osm && s.osm === x.osm || clubMemeSalle(salleNom(s), salleNom(x))); if (la) toast("Cette salle est déjà dans ta liste.", 2500);
  const e = sallesEcrit(e => { if (la) return; const vieux = e.L.find(s => s.parti && (x.osm && s.osm === x.osm || clubMemeSalle(salleNom(s), salleNom(x)))); if (vieux) { vieux.parti = false; return; } if (!e.L.length) e.base = id; if (!e.L.length || slRetour) e.fav = id; e.L.push({ id, nom: x.nom, lieu: x.lieu || "", osm: x.osm || null, rapport: null, postes: [], choix: {} }); });
  const s = la || e.L.find(s => clubMemeSalle(salleNom(s), salleNom(x))); haptique("succes"); if (enSeance) { salleChange(s.id); closeSheet(); } else if (!slFin()) ouvrirSalles();
}
const slFin = () => { const r = slRetour; slRetour = null; if (r) r(); return !!r; };
const slRapports = (nom, r) => `<div class="sl-rapport" role="group" aria-label="Ce que tire ${esc(nom)}">${[[1, "Tout le poids", "40 affichés, 40 à tirer"], [2, "La moitié", "40 affichés, 20 à tirer"], [0, "Je ne sais pas", ""]].map(([v, t, d]) => `<button type="button" data-sl="rapport" data-v="${v}" aria-pressed="${(r || 0) === v}"><strong>${t}</strong>${d ? `<small>${d}</small>` : ""}</button>`).join("")}</div>`;
const SL_ASTUCE = "Pour savoir : tire la poignée d'un mètre. Si les plaques montent d'un mètre, tu tires tout le poids. Si elles montent de cinquante centimètres, la moitié.";
/* Une salle : son nom, ses poulies, et l'enlever. */
let slVue = null;                                                          // { salle, poste (id), ex : indice en séance ou identifiant }
function salleVoir(id) {
  const s = salleDe(id); if (!s) return; slVue = { salle: id }; const P = s.postes.filter(p => p.genre === "poulie");
  slFeuille(esc(s.nom), esc(s.lieu), `<h3>Ses poulies</h3><p class="sl-mot">${SL_ASTUCE}</p>
    ${[{ id: "", nom: P.length ? "Poulie habituelle" : "La poulie que tu utilises", rapport: s.rapport }, ...P].map(p => `<div class="sl-poste" data-poste="${p.id}"><div class="sl-poste-tete"><strong>${esc(p.nom)}</strong>${p.id ? `<button type="button" class="btn-ic" data-sl="oter-poste" aria-label="Enlever ${esc(p.nom)}">${icon("trash")}</button>` : ""}</div>${slRapports(p.nom, p.rapport)}</div>`).join("")}
    ${slNouveau("Une autre poulie ici", "Poulie du fond")}
    <form id="sl-renomme"><label class="sg-champ">Nom<input type="text" name="nom" maxlength="60" value="${esc(s.nom)}"></label><label class="sg-champ">Adresse<input type="text" name="lieu" maxlength="80" value="${esc(s.lieu)}"></label><button type="submit" class="btn btn-ghost sl-large">Enregistrer</button></form>
    <button type="button" class="btn btn-danger-ghost sl-large" data-sl="partir">Enlever cette salle</button>`);
}
const slNouveau = (mot, ph) => `<form id="sl-nouveau"><label class="sg-champ">${mot}<input type="text" name="nom" maxlength="40" placeholder="${ph}" autocomplete="off" enterkeyhint="done"></label><button type="submit" class="btn btn-ghost">Ajouter</button></form>`;
/* Depuis un exercice de la séance : quelle machine, ce qu'elle tire, et ce que ça donne dans tes autres salles. */
function posteVoir(i) {
  const ex = live.exercises[i], g = ex && lieuGenre(ex.exId), s = salleDe(live.salle); if (!g || !s) return; slVue = { salle: s.id, ex: i, genre: g }; const P = s.postes.filter(p => p.genre === g), ici = (lieuPoste(ex.lieu) || {}).id || "", po = g === "poulie", commence = ex.sets.length > 0;
  slFeuille(esc(ex.nom), esc(salleNom(s)), `${P.length ? `<h3>${po ? "Quelle poulie ?" : "Quelle machine ?"}</h3><div class="sl-choix" role="group">${[{ id: "", nom: po ? "Poulie habituelle" : "Machine habituelle" }, ...P].map(p => `<button type="button" class="chip" data-sl="choisir" data-id="${p.id}" aria-pressed="${p.id === ici}"${commence ? " disabled" : ""}>${esc(p.nom)}</button>`).join("")}</div>${commence ? `<p class="sl-mot">Tu as commencé : le choix se fait avant la première série.</p>` : ""}` : ""}
    ${po ? `<h3>Ce qu'elle tire vraiment</h3><div class="sl-poste" data-poste="${ici}">${slRapports("cette poulie", lieuRapport(ex.lieu, g))}</div><p class="sl-mot">${SL_ASTUCE}</p>` : ""}
    ${commence ? "" : slNouveau(po ? "Une autre poulie ici" : "Une autre machine ici", po ? "Poulie du fond" : "Celle près des miroirs")}
    ${lieuxHtml(ex.exId, ex.lieu, true)}`);
}
/* Un exercice, salle par salle. Rien à montrer avec un seul endroit. */
function lieuxHtml(exId, ici, enSeance) {
  const l = lieuxDe(exId), g = lieuGenre(exId); if (l.length < 2 || !g) return ""; const ref = l.find(o => o.lieu === ici) || l[0];
  const max = Math.max(...l.map(o => o.best.poids || 0)) || 1;
  return `<div class="sl-lieux"><h3>Selon la salle</h3><ul>${l.map(o => { const k = o === ref ? null : lieuFacteur(o.lieu, ref.lieu, g) || (o.force && ref.force ? { f: ref.force / o.force, par: "mesure" } : null);
    return `<li${o === ref ? ` class="ici"` : ""}><span class="sl-l-nom">${esc(lieuNom(o.lieu))}</span><span class="sl-l-val">${fmtPoids(o.best.poids)} × ${o.best.reps}</span><i style="--l:${Math.max(4, Math.round((o.best.poids || 0) / max * 100))}%"></i>${k && Math.abs(k.f - 1) > .06 ? `<small>${fmtPoids(versKg(20))} là-bas, environ ${fmtPoids(versKg(Math.max(1, Math.round(20 * k.f))))} ${enSeance && ici === ref.lieu ? "ici" : "à " + esc(lieuNom(ref.lieu))}</small>` : k ? `<small>Pareil ${enSeance && ici === ref.lieu ? "qu'ici" : "qu'à " + esc(lieuNom(ref.lieu))}</small>` : ""}</li>`; }).join("")}</ul></div>`;
}

/* ---------- Gestes ---------- */
document.addEventListener("click", ev => {
  const b = ev.target.closest && ev.target.closest("[data-sl]"); if (!b) return; const a = b.dataset.sl, id = b.dataset.id, V = slVue || {};
  const refait = () => { const y = document.querySelector("#modal .sheet-scroll")?.scrollTop || 0; V.ex != null ? posteVoir(V.ex) : salleVoir(V.salle); const d = document.querySelector("#modal .sheet-scroll"); if (d) d.scrollTop = y; if (V.ex != null) { saveLive(); renderLiveExercises(); } };
  if (a === "ouvrir") { if (document.getElementById("panel")?._ouverte) closeViewPanel(); ouvrirSalles(null); }
  else if (a === "ajouter") salleAjoute();
  else if (a === "voir") salleVoir(id);
  else if (a === "prendre") { haptique("selection"); salleChange(id); closeSheet(); }
  else if (a === "garder") { sallesEcrit(e => { e.fav = id; }); haptique("selection"); if (!slFin()) closeSheet(); }
  else if (a === "fav") { sallesEcrit(e => { e.fav = id; }); haptique("selection"); ouvrirSalles(); }
  else if (a === "enseigne") { const f = b.closest("form"); f.nom.value = b.textContent; b.parentElement.querySelectorAll(".chip").forEach(c => c.setAttribute("aria-pressed", c === b)); if (!/^(Chez moi|Dehors)$/.test(b.textContent)) f.lieu.focus(); }
  else if (a === "chercher") salleCherche();
  else if (a === "trouve") salleCree(slTrouves[+b.dataset.k]);
  else if (a === "poste") posteVoir(+b.dataset.i);
  else if (a === "rapport") {
    const p = b.closest(".sl-poste").dataset.poste, v = +b.dataset.v || null; sallesEcrit(e => { const s = e.L.find(s => s.id === V.salle); (p ? s.postes.find(x => x.id === p) : s).rapport = v; }); haptique("selection");
    if (typeof live !== "undefined" && live) live.exercises.forEach(x => { if (!x.sets.length && lieuGenre(x.exId) === "poulie") lieuPose(x); }); refait(); }
  else if (a === "choisir") { const ex = live.exercises[V.ex]; if (ex.sets.length) return; sallesEcrit(e => { const s = e.L.find(s => s.id === V.salle); if (id) s.choix[ex.exId] = id; else delete s.choix[ex.exId]; }); haptique("selection"); lieuPose(ex); refait(); }
  else if (a === "oter-poste") { const p = b.closest(".sl-poste").dataset.poste, avant = loadJSON(SALLES_CLE, {}); sallesEcrit(e => { const s = e.L.find(s => s.id === V.salle); s.postes = s.postes.filter(x => x.id !== p); }); refait(); annulable("Poulie enlevée. Ses records restent.", () => { saveJSON(SALLES_CLE, avant); refait(); }); }
  else if (a === "partir") { const avant = loadJSON(SALLES_CLE, {}); sallesEcrit(e => { const s = e.L.find(s => s.id === V.salle); s.parti = true; }); if (sallesVives().length) ouvrirSalles(); else closeSheet(); annulable("Salle enlevée. Ses records restent.", () => { saveJSON(SALLES_CLE, avant); if (sheetEl()._ouverte) ouvrirSalles(); }); }
});
document.addEventListener("submit", ev => {
  const f = ev.target, V = slVue || {}, net = v => v.trim().replace(/\s+/g, " "); if (!/^sl-/.test(f.id)) return; ev.preventDefault(); const nom = net(f.nom.value);
  if (!nom) { f.nom.focus(); const et = document.getElementById("sl-etat"); if (et) et.textContent = "Il manque le nom."; return; }
  if (f.id === "sl-form") salleCree({ nom, lieu: net(f.lieu.value) });
  else if (f.id === "sl-renomme") { sallesEcrit(e => { const s = e.L.find(s => s.id === V.salle); if (s.nom !== nom || s.lieu !== net(f.lieu.value)) s.osm = null; s.nom = nom; s.lieu = net(f.lieu.value); }); toast("C'est noté.", 1800); salleBadge(); ouvrirSalles(); }
  else if (f.id === "sl-nouveau") {
    const p = "p" + Date.now().toString(36), ex = V.ex != null && live.exercises[V.ex]; sallesEcrit(e => { const s = e.L.find(s => s.id === V.salle); s.postes.push({ id: p, nom, genre: V.genre || "poulie", rapport: null }); if (ex && !ex.sets.length) s.choix[ex.exId] = p; });
    haptique("succes"); if (ex) { if (!ex.sets.length) lieuPose(ex); saveLive(); renderLiveExercises(); posteVoir(V.ex); } else salleVoir(V.salle);
  }
});
