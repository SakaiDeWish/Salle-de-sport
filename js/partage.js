/* =========================================================
   Ciselé — partager un programme par un lien, le recevoir d'un toucher
   Le programme entier tient dans le lien, après le « # » : cette partie n'est jamais envoyée au site, il n'y a
   ni compte ni serveur. Ne partent que le nom, les séances et les exercices ; ni le prénom, ni les charges.
   Ce qui arrive (lien, texte collé, fichier) vient de quelqu'un d'autre : tout est relu, borné et nettoyé avant
   d'être montré, et rien n'entre dans l'app sans un choix.
   Version courte : { n: nom, o: objectif, v: niveau, m: matériel, d: [[titre, sous-titre, [[id, séries, reps, repos, rir, tempo, options, alternatives, note, vague]]]], x: [exercices perso], r: séances par semaine si ce n'est pas le nombre de séances, p: 1 quand la progression fait partie du programme }
   ========================================================= */
const PARTAGE_SITE = "https://sakaidewish.github.io/Salle-de-sport/", PARTAGE_MOTIF = /programme=([zj])([\w-]{8,60000})/;
const PARTAGE_MAX = 300000;                                               // taille maximale une fois décompressé

const partTexte = (v, n = 80) => (v == null || typeof v === "object" ? "" : String(v)).replace(/[<>"`\u0000-\u001f]/g, " ").trim().slice(0, n);
const partEntier = (v, a, b, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(b, Math.max(a, n)) : d; };
const partChoix = (v, table, d) => typeof v === "string" && Object.hasOwn(table, v) ? v : d;
const partFini = l => { while (l.length && (l.at(-1) == null || l.at(-1) === "" || l.at(-1) === 0 || (Array.isArray(l.at(-1)) && !l.at(-1).length))) l.pop(); return l; };

/* ---------- Programme → version courte ---------- */
function partageCompact(p) {
  const connus = new Set(EXERCISES.map(e => e.id)), perso = new Map();
  const id = e => { if (!connus.has(e.id) && !perso.has(e.id)) perso.set(e.id, partFini([e.id, e.nom, e.groupe, e.materiel, e.niveau, e.type, e.description, (e.execution || []).slice(0, 12), (e.erreurs || []).slice(0, 12), e.videoUrl])); return e.id; };
  const d = p.days.map(j => [j.titre, j.focus, (j.exercices || []).filter(l => l && l.exercice && l.exercice.id).map(l =>
    partFini([id(l.exercice), l.series, l.reps, l.repos, l.rir, l.tempo, (l.superset ? 1 : 0) + (l.prioritaire ? 2 : 0) + (l.reposDit ? 4 : 0), (l.alternatives || []).filter(a => a && a.id).map(id), l.note || "", ondeDe(l.onde) ? l.onde : ""]))]);
  return { n: p.nom || "Programme", o: p.objectif, v: p.niveau, m: p.materiel, d, x: [...perso.values()], ...(p.rythme ? { r: p.rythme } : {}), ...(p.propre ? { p: 1 } : {}) };
}

/* ---------- Version courte → programme de l'app, ou null ; `inconnus` : exercices que cette version ne connaît pas ---------- */
function partageProgramme(c) {
  if (!c || typeof c !== "object" || !Array.isArray(c.d)) return null;
  const tous = new Map(allExercisesForUI().map(e => [e.id, e])), nouveaux = new Map();
  let inconnus = 0;
  for (const x of (Array.isArray(c.x) ? c.x : []).slice(0, 60)) {
    if (!Array.isArray(x)) continue;
    const id = String(x[0]), nom = partTexte(x[1]), groupe = partChoix(x[2], LABELS.groupes, null);
    if (!nom || !groupe || !/^[\w-]{1,60}$/.test(id)) continue;
    const deja = tous.get(id) || [...tous.values()].find(e => normalize(e.nom) === normalize(nom));
    if (deja) { tous.set(id, deja); continue; }
    const lignes = l => (Array.isArray(l) ? l : []).slice(0, 12).map(t => partTexte(t, 300)).filter(Boolean), url = String(x[9] || "");
    const ex = { id, nom, groupe, materiel: partChoix(x[3], LABELS.materiel, Object.keys(LABELS.materiel)[0]), niveau: partChoix(x[4], LABELS.niveaux, "intermediaire"), type: x[5] === "poly" ? "poly" : "iso",
      muscles: LABELS.groupes[groupe], description: partTexte(x[6], 600), execution: lignes(x[7]), erreurs: lignes(x[8]), alias: [], videoUrl: parseYouTubeId(url) && /^https:\/\//.test(url) ? partTexte(url, 200) : null, videoQuery: nom + " technique musculation", custom: true };
    tous.set(id, ex); nouveaux.set(id, ex);
  }
  const days = c.d.slice(0, 14).map((j, i) => {
    if (!Array.isArray(j)) return null;
    const exercices = (Array.isArray(j[2]) ? j[2] : []).slice(0, 40).map(l => {
      const ex = Array.isArray(l) && tous.get(l[0]); if (!ex) { inconnus++; return null; }
      const o = { exercice: ex, series: partEntier(l[1], 1, 20, 3), reps: partTexte(l[2], 14) || "10", repos: partTexte(l[3], 14) || "90 s", prioritaire: !!(l[6] & 2), superset: !!(l[6] & 1), note: partTexte(l[8], 200) };
      if (l[6] & 4) o.reposDit = true;                                     // le repos fait partie du programme
      if (ondeDe(l[9])) o.onde = l[9];                                     // séries en pourcentages (js/paliers.js)
      if (partTexte(l[4], 8)) o.rir = partTexte(l[4], 8);
      if (partTexte(l[5], 12)) o.tempo = partTexte(l[5], 12);
      const alt = (Array.isArray(l[7]) ? l[7] : []).slice(0, 8).map(a => tous.get(a)).filter(a => a && a.id !== ex.id); if (alt.length) o.alternatives = alt;
      return o;
    }).filter(Boolean);
    if (exercices.length) exercices.at(-1).superset = false;
    return exercices.length ? { titre: partTexte(j[0], 60) || "Séance " + (i + 1), focus: partTexte(j[1], 120), exercices } : null;
  }).filter(Boolean).map((j, i) => ({ numero: i + 1, ...j }));
  if (!days.length) return null;
  const objectif = partChoix(c.o, GOAL_SCHEMES, "masse"), utiles = new Set(days.flatMap(j => j.exercices.flatMap(l => [l.exercice.id, ...(l.alternatives || []).map(a => a.id)])));
  return { inconnus, nouveaux: [...nouveaux.values()].filter(e => utiles.has(e.id)),
    programme: { nom: partTexte(c.n, 60) || "Programme reçu", source: "recu", objectif, objectifLabel: GOAL_SCHEMES[objectif].label, objectifIcone: GOAL_SCHEMES[objectif].icone, niveau: partChoix(c.v, LABELS.niveaux, "intermediaire"),
      materiel: partChoix(c.m, { salle: 1, halteres: 1, corps: 1, rue: 1 }, "salle"), jours: days.length, priorite: null, split: "custom", conseils: [], days, ...(partEntier(c.r, 1, 7, 0) && c.r !== days.length ? { rythme: partEntier(c.r, 1, 7, 0) } : {}), ...(c.p === 1 ? { propre: true } : {}) } };
}

/* ---------- Version courte ↔ lien ---------- */
const partB64 = o => { let s = ""; for (let i = 0; i < o.length; i += 8192) s += String.fromCharCode(...o.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const partOctets = t => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
async function partFlux(octets, transforme) {                              // s'arrête si le contenu gonfle au-delà du raisonnable
  const lit = new Blob([octets]).stream().pipeThrough(transforme).getReader(), morceaux = []; let n = 0;
  for (;;) { const { done, value } = await lit.read(); if (done) break; n += value.length; if (n > PARTAGE_MAX) { lit.cancel().catch(() => {}); throw new Error("trop gros"); } morceaux.push(value); }
  const r = new Uint8Array(n); let i = 0; for (const m of morceaux) { r.set(m, i); i += m.length; } return r;
}
async function partageLien(p) {
  const octets = new TextEncoder().encode(JSON.stringify(partageCompact(p)));
  let code = "j" + partB64(octets);
  if (typeof CompressionStream === "function") try { code = "z" + partB64(await partFlux(octets, new CompressionStream("deflate-raw"))); } catch { /* iPhone ancien : lien plus long */ }
  return (Natif.estNatif() ? PARTAGE_SITE : location.origin + location.pathname.replace(/index\.html$/, "")) + "#programme=" + code;
}
const partageEstLien = t => PARTAGE_MOTIF.test(String(t || ""));
/* Lien, message qui le contient, ou contenu d'un fichier de programme → { programme, nouveaux, inconnus } ; lève une erreur dont le message se montre. */
async function partageLire(texte) {
  const t = String(texte || "").trim(), m = PARTAGE_MOTIF.exec(t);
  let c = null;
  if (m) {
    if (m[1] === "z" && typeof DecompressionStream !== "function") throw new Error("Ton iPhone est trop ancien pour lire ce lien. Demande le fichier du programme à la place.");
    try { const o = partOctets(m[2]); c = JSON.parse(new TextDecoder().decode(m[1] === "z" ? await partFlux(o, new DecompressionStream("deflate-raw")) : o)); } catch { throw new Error("Ce lien est incomplet. Demande qu'on te le renvoie en entier."); }
  } else if (t[0] === "{" && t.length < 4e6) {
    try { const d = JSON.parse(t), p = d.gymcoachProgram ? d.program : d; c = p && Array.isArray(p.days) ? partageCompact(p) : null; } catch { c = null; }
  }
  const r = c && partageProgramme(c);
  if (!r) throw new Error(m ? "Ce lien ne contient pas de programme." : "Ce n'est pas un programme Ciselé.");
  return r;
}

/* ---------- Envoyer ---------- */
const partageTrouve = id => { syncActive(); return getPrograms().find(x => x.id === id) || loadJSON(STORAGE_KEYS.program, null); };
let partagePret = null;                                                    // préparé à l'ouverture : le menu de partage doit s'ouvrir dans le geste
function partageOuvrir(id) {
  const p = partageTrouve(id); if (!p || !(p.days || []).length) return;
  partagePret = { p, lien: null }; const moi = partagePret;
  document.getElementById("modal-content").innerHTML = `<div class="modal-header"><div><h2>Partager ce programme</h2>
      <p class="day-focus">La personne ouvre le lien, voit le programme et l'ajoute d'un toucher.</p></div></div>
    <div class="part-carte"><strong>${esc(p.nom || "Programme")}</strong><span>${partageResume(p)}</span></div>
    <div class="cy-fin"><button type="button" class="btn btn-primary part-large" data-part="envoyer" disabled>${icon("share")} Envoyer le lien</button>
      <button type="button" class="btn btn-ghost" data-part="copier" disabled>Copier le lien</button>
      <button type="button" class="btn btn-ghost" data-part="fichier">Fichier</button></div>
    <p class="cy-note">Le lien contient les séances, les exercices et leurs notes. Pas tes charges, ni ton prénom.</p>`;
  openSheet();
  partageLien(p).then(l => { moi.lien = l; if (partagePret === moi) document.querySelectorAll('#modal-content [data-part="envoyer"], #modal-content [data-part="copier"]').forEach(b => { b.disabled = false; }); });
}
const partageResume = p => { const n = p.days.reduce((s, d) => s + d.exercices.length, 0); return `${p.days.length} séance${p.days.length > 1 ? "s" : ""}, ${n} exercice${n > 1 ? "s" : ""}`; };
async function partageCopier(t, dit) {
  try { await navigator.clipboard.writeText(t); toast(dit, 3000); return true; } catch {
    const z = document.createElement("textarea"); z.value = t; z.className = "visually-hidden"; document.getElementById("modal-content").append(z); z.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch { /* refusé */ } z.remove(); toast(ok ? dit : "La copie est refusée par ton navigateur.", 3000); return ok;
  }
}
function partageFichier(p) {
  const { prenom, ...sans } = p;
  return sauvEnvoyer("programme-" + (normalize(p.nom || "cisele").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "cisele") + ".json", JSON.stringify({ gymcoachProgram: 1, program: sans }, null, 2));
}

/* ---------- Recevoir ---------- */
let partageRecu = null, partageTexte = "";
function partageMontrer(r, texte, sur = "Programme reçu") {
  partageRecu = r; partageTexte = texte;
  const p = r.programme, actif = !!loadJSON(STORAGE_KEYS.program, null), safari = /iphone|ipad|ipod/i.test(navigator.userAgent) && !Natif.estNatif() && !(navigator.standalone || matchMedia("(display-mode: standalone)").matches) && partageEstLien(texte);
  document.getElementById("modal-content").innerHTML = `<div class="modal-header"><div><p class="part-sur">${esc(sur)}</p><h2>${esc(p.nom)}</h2>
      <p class="day-focus">${partageResume(p)}, ${esc(String(p.objectifLabel || "").toLowerCase())}</p></div></div>
    <div class="part-jours">${p.days.map(d => `<details class="part-jour"><summary><strong>${esc(d.titre)}</strong><span>${d.exercices.length} ex.</span>${icon("chevron-down")}</summary>
      <ul>${d.exercices.map(l => `<li><span>${esc(l.exercice.nom)}</span><span>${l.onde ? "" : l.series + " × "}${esc(l.reps)}</span></li>`).join("")}</ul></details>`).join("")}</div>
    ${r.inconnus ? `<p class="cy-note">${r.inconnus > 1 ? r.inconnus + " exercices ne sont pas reconnus et seront laissés" : "Un exercice n'est pas reconnu et sera laissé"} de côté.</p>` : ""}
    ${r.nouveaux.length ? `<p class="cy-note">${r.nouveaux.length > 1 ? r.nouveaux.length + " exercices personnels rejoindront" : "Un exercice personnel rejoindra"} ta bibliothèque.</p>` : ""}
    <div class="cy-fin"><button type="button" class="btn btn-primary part-large" data-part="suivre">${actif ? "Suivre ce programme" : "Ajouter ce programme"}</button>
      ${actif ? `<button type="button" class="btn btn-ghost" data-part="garder">Ajouter sans le suivre</button>` : ""}
      <button type="button" class="btn btn-ghost" data-part="fermer">Non merci</button></div>
    ${safari ? `<div class="part-safari"><p>Tu as déjà Ciselé sur ton écran d'accueil ? Copie le programme, ouvre l'app, puis Programme, + et Importer.</p><button type="button" class="btn btn-ghost btn-sm" data-part="pour-app">Copier pour l'app</button></div>` : ""}`;
  openSheet(); applySheetSnap("full");
}
async function partageRecevoir(texte) {
  try { partageMontrer(await partageLire(texte), texte); return true; } catch (e) { toast(e.message, 4000); return false; }
}
function partageAjouter(suivre) {
  if (!partageRecu || !programmeAutorise()) return;
  const { programme, nouveaux } = partageRecu, p = { ...programme, id: "prog-" + Date.now(), genereLe: new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) };
  if (nouveaux.length) { const l = getCustomExercises(); saveJSON(STORAGE_KEYS.custom, [...l, ...nouveaux.filter(e => !l.some(x => x.id === e.id))]); renderLibrary(); renderCustomList(); }
  partageRecu = null; localStorage.setItem("gymcoach.onboarded", "1");
  if (suivre) setActiveProgram(p); else upsertProgram(p);
  renderProgram(loadJSON(STORAGE_KEYS.program, p)); renderProgramsPanel();
  closeSheet(); activateView("programme"); document.querySelector('.pp-bar [data-ppanel="actuel"]')?.click();
  const l = suivre ? ondeBases(p) : [];
  if (l.length) return maxOuvrir(l, false, p.nom);
  toast(suivre ? `« ${p.nom} » est ton programme.` : `« ${p.nom} » est rangé dans tes programmes.`, 3500);
  if (suivre && !p.propre) cycleProposer();
}

document.getElementById("modal-content").addEventListener("click", async e => {
  const x = e.target.closest("[data-part]"); if (!x) return;
  const act = x.dataset.part, pr = partagePret;
  if (act === "envoyer") {
    const nom = pr.p.nom || "Programme", o = { title: nom, text: `Mon programme « ${nom} » sur Ciselé`, url: pr.lien }, r = await Natif.partagerLien(o);
    if (r === null) partageCopier(pr.lien, "Lien copié. Colle-le dans un message.");
  } else if (act === "copier") partageCopier(pr.lien, "Lien copié. Colle-le dans un message.");
  else if (act === "fichier") partageFichier(pr.p);
  else if (act === "suivre" || act === "garder") partageAjouter(act === "suivre");
  else if (act === "fermer") { closeSheet(); setTimeout(maybeOnboard, 400); }              // arrivé par un lien : la présentation avait attendu
  else if (act === "pour-app") partageCopier(partageTexte, "Copié. Ouvre Ciselé, puis Programme, + et Importer.");
});
document.addEventListener("click", e => { const x = e.target.closest && e.target.closest("[data-partager]"); if (x) partageOuvrir(x.dataset.partager); });
/* Page « Importer » : un lien Ciselé collé dans le champ est reconnu tout seul. */
document.getElementById("imp-txt").addEventListener("input", e => { if (partageEstLien(e.target.value)) { partageRecevoir(e.target.value); e.target.value = ""; } });

/* ---------- Un lien ouvert dans l'app : l'aperçu passe avant tout le reste ---------- */
function partageDepuisAdresse() {
  if (!partageEstLien(location.hash)) return false;
  const t = location.origin + location.pathname + location.hash;
  history.replaceState(null, "", location.pathname + location.search);     // ne revient pas à chaque ouverture
  const montre = n => { if (document.getElementById("intro") && n > 0) setTimeout(() => montre(n - 1), 200); else partageRecevoir(t); };
  montre(60); return true;
}
window.addEventListener("hashchange", partageDepuisAdresse);
/* L'aperçu a besoin des fichiers qui suivent celui-ci : sur un réseau lent, à la première visite, ils arrivent après la lecture du lien. */
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", partageDepuisAdresse); else partageDepuisAdresse();
