/* Ciselé — rappel de sauvegarde.

   Les données ne vivent que sur l'appareil : supprimer l'app, ou changer de téléphone, efface tout. L'accueil propose
   donc d'enregistrer un fichier hors de l'app, à intervalle réglable (Réglages > Sauvegarde), et seulement s'il y a de
   nouvelles séances à protéger. Gratuit pour tout le monde : c'est une sécurité, pas une option.
   Sur iPhone, le fichier passe par le menu de partage, d'où « Enregistrer dans Fichiers » le met à l'abri. */
const SAUV_CLE = "gymcoach.sauvegarde";           // { date, n : séances à ce moment-là, jours : rythme (0 = jamais), report }
const SAUV_JOUR = 86400000, SAUV_PREMIERE = 3;    // première proposition après 3 séances
const SAUV_RYTHMES = [[7, "7 j"], [14, "14 j"], [30, "30 j"], [0, "Jamais"]];

function sauvLire() {
  const s = loadJSON(SAUV_CLE, null) || {}, nb = (v, d) => Number.isFinite(v) && v >= 0 ? v : d;
  return { date: nb(s.date, 0), n: nb(s.n, 0), jours: SAUV_RYTHMES.some(r => r[0] === s.jours) ? s.jours : 14, report: nb(s.report, 0) };
}
const sauvEcrire = o => saveJSON(SAUV_CLE, { ...sauvLire(), ...o });

/* Où en est-on : séances pas encore dans un fichier, et jours depuis le dernier. */
function sauvEtat() {
  const s = sauvLire(), h = getHistory();
  const neuves = s.date ? Math.max(h.filter(r => r.date > s.date).length, h.length - s.n, 0) : h.length;   // un import Strong ajoute des séances anciennes
  return { ...s, neuves, depuis: s.date ? Math.max(0, Math.floor((debutDuJour(Date.now()) - debutDuJour(s.date)) / SAUV_JOUR)) : null };
}
function sauvAProposer() {
  if (typeof live !== "undefined" && live && !live.endedAt) return null;     // séance en cours
  if (compteSession() && Date.now() - ((compteLire("base") || {}).date || 0) < 7 * SAUV_JOUR) return null;   // déjà gardées en ligne
  const e = sauvEtat();
  if (!e.jours || !e.neuves || Date.now() < e.report) return null;
  return (e.date ? e.depuis >= e.jours : e.neuves >= SAUV_PREMIERE) ? e : null;
}

const sauvIlYA = j => j === 0 ? "aujourd'hui" : j === 1 ? "hier" : `il y a ${j} jours`;
const sauvSeances = n => `${n} séance${n > 1 ? "s" : ""}`;

function sauvCarteHtml() {
  const e = sauvAProposer();
  if (!e) return "";
  return `
    <div class="card vac-carte sauv-carte" role="region" aria-label="Proposition de sauvegarde">
      <span class="vac-ic">${icon("download")}</span>
      <div class="vac-txt">
        <p class="vac-titre">${sauvSeances(e.neuves)} à mettre à l'abri</p>
        <p class="vac-sous">${e.date ? `Dernière sauvegarde ${sauvIlYA(e.depuis)}.` : "Si l'app est supprimée, tout est perdu. Garde une copie."}</p>
      </div>
      <div class="vac-actions">
        <button class="btn btn-primary btn-sm" id="sauv-oui" type="button">Sauvegarder</button>
        <button class="btn btn-ghost btn-sm" id="sauv-non" type="button">Plus tard</button>
      </div>
    </div>`;
}
function sauvLier(racine) {
  racine.querySelector("#sauv-oui")?.addEventListener("click", exportData);
  racine.querySelector("#sauv-non")?.addEventListener("click", () => {
    sauvEcrire({ report: Date.now() + Math.min(7, sauvLire().jours || 7) * SAUV_JOUR });
    renderHome();
  });
}

/* Réglages : état et rythme du rappel. */
function sauvEtatTexte() {
  const e = sauvEtat();
  return e.date ? `Dernière sauvegarde ${sauvIlYA(e.depuis)}${e.neuves ? `, ${sauvSeances(e.neuves)} depuis` : ""}.` : "Aucune sauvegarde pour l'instant.";
}
function sauvReglagesHtml() {
  const j = sauvLire().jours;
  return `
      <p class="set-sub" id="sauv-etat">${sauvEtatTexte()}</p>
      <div class="set-row">
        <span class="set-lab">Rappel, tous les</span>
        <div class="seg-mini" role="group" aria-label="Rythme du rappel de sauvegarde">
          ${SAUV_RYTHMES.map(([v, t]) => `<button type="button" class="segm ${v === j ? "active" : ""}" data-sauv="${v}" aria-pressed="${v === j}"${v ? ` aria-label="${v} jours"` : ""}>${t}</button>`).join("")}
        </div>
      </div>
      <p class="set-sub">Le fichier contient tout, photos de progression comprises. Garde-le pour toi.</p>`;
}
function sauvReglagesLier() {
  document.querySelectorAll("[data-sauv]").forEach(b => b.addEventListener("click", () => {
    sauvEcrire({ jours: +b.dataset.sauv, report: 0 });
    document.querySelectorAll("[data-sauv]").forEach(x => { x.classList.toggle("active", x === b); x.setAttribute("aria-pressed", x === b); });
    renderHome();
  }));
}

/* ---------- Export / import JSON ---------- */
const sauvExclue = k => ["gymcoach.premium", "gymcoach.essai", "gymcoach.dejaAbonne", "gymcoach.erreurs", "gymcoach.createur"].includes(k);

/* Rend vrai si le fichier est parti, faux si la personne a annulé. */
async function sauvEnvoyer(nom, texte) {
  if (!Natif.estNatif() && IMP_IOS && navigator.canShare) {
    const f = new File([texte], nom, { type: "application/json" });
    if (navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f] }); return true; }
      catch (e) { if (e && e.name === "AbortError") return false; }                     // refus du système : téléchargement ordinaire
    }
  }
  return Natif.exporterFichier(nom, new Blob([texte], { type: "application/json" }));
}
/* Les photos (IndexedDB) voyagent dans le même fichier, en base64, sous une clé à part : une version plus ancienne
   de l'app l'ignore et restaure le reste. */
const SAUV_PHOTOS = "photos";
const sauvBase64 = blob => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = () => ko(r.error); r.readAsDataURL(blob); });
async function sauvPhotosLire(lue = () => {}) {
  const l = await photosTout().catch(() => null); let n = 0;
  if (!l) return { photos: [], ratees: 1 };
  const r = await Promise.all(l.map(p => sauvBase64(p.blob).then(d => { lue(++n / l.length); return d && { date: p.date, type: p.blob.type || "image/jpeg", data: d }; }, () => null)));
  const photos = r.filter(Boolean);
  return { photos, ratees: r.length - photos.length };
}
/* Ajoute les photos du fichier à celles de l'appareil : rien n'est effacé, une photo déjà là n'est pas doublée. */
async function sauvPhotosRemettre(liste) {
  if (!Array.isArray(liste) || !liste.length) return;
  const cle = (date, taille) => date + "/" + taille, la = new Set((await photosTout()).map(p => cle(p.date, p.blob.size))), neuves = [];
  for (const p of liste) {
    if (!p || !Number.isFinite(p.date) || typeof p.data !== "string") continue;
    let s; try { s = atob(p.data); } catch { continue; }                               // photo abîmée : les autres passent
    const o = Uint8Array.from(s, c => c.charCodeAt(0)), k = cle(p.date, o.length);
    if (!o.length || la.has(k)) continue;
    la.add(k); neuves.push({ date: p.date, blob: new Blob([o], { type: /^image\/(jpeg|png|webp|gif|heic|heif)$/.test(p.type) ? p.type : "image/jpeg" }) });
  }
  if (neuves.length) await photosTx("readwrite", st => { let q; for (const p of neuves) q = st.add(p); return q; });
  neuves.forEach(p => comptePhotoOtee(p, false));
}

let sauvEnCours = false;
async function exportData(e) {
  if (sauvEnCours) return;                                                              // double appui
  sauvEnCours = true;
  const j = jauge(e && e.currentTarget);                                                // le bouton touché montre où on en est (js/petits.js)
  let parti = false;
  try {
    const fait = { date: Date.now(), n: getHistory().length, report: 0 }, data = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("gymcoach.") && !sauvExclue(k)) data[k] = localStorage.getItem(k);
    }
    data[SAUV_CLE] = JSON.stringify({ ...sauvLire(), ...fait });                        // restaurée, elle compte comme sauvegardée
    const { photos, ratees } = await sauvPhotosLire(k => j.va(.05 + k * .9, Math.round(5 + k * 90) + " %"));
    if (photos.length) data[SAUV_PHOTOS] = photos;
    const texte = JSON.stringify(data, null, 2); j.va(1, photos.length ? "100 %" : "");
    if (!await sauvEnvoyer("cisele-sauvegarde-" + new Date().toISOString().slice(0, 10) + ".json", texte)) return;
    parti = true; sauvEcrire(fait);
    toast(ratees ? "Sauvegarde faite, mais des photos n'ont pas pu être lues. Enregistre-les à part."
      : `Sauvegarde prête${photos.length ? `, avec ${photos.length > 1 ? `tes ${photos.length} photos` : "ta photo"}` : ""}. Garde bien le fichier.`, ratees ? 7000 : 3500);
    const etat = document.getElementById("sauv-etat");
    if (etat) etat.textContent = sauvEtatTexte();
  } finally { sauvEnCours = false; if (!parti) j.rate(); }
  await j.fini(); renderHome();                                                         // la demande de l'accueil s'en va une fois la validation vue
}

document.getElementById("import-file").addEventListener("change", async e => {
  const file = e.target.files[0];
  if (!file) return;
  let data;
  try { data = JSON.parse(await file.text()); } catch { /* data reste vide */ }
  e.target.value = "";
  if (!data || typeof data !== "object") { toast("Fichier illisible : ce n'est pas une sauvegarde de Ciselé."); return; }
  const keys = Object.keys(data).filter(k => k.startsWith("gymcoach.") && !sauvExclue(k));
  if (!keys.length) { toast("Aucune donnée Ciselé dans ce fichier."); return; }
  const n = Array.isArray(data[SAUV_PHOTOS]) ? data[SAUV_PHOTOS].length : 0;
  if (!await demande(`Restaurer cette sauvegarde ? Tes séances, programmes et réglages actuels seront remplacés.${n ? ` ${n > 1 ? `Les ${n} photos du fichier s'ajouteront` : "La photo du fichier s'ajoutera"} aux tiennes.` : ""}`, { oui: "Restaurer" })) return;
  try { await sauvPhotosRemettre(data[SAUV_PHOTOS]); }
  catch { if (!await demande("Les photos n'ont pas pu être restaurées : l'appareil manque peut-être de place. Restaurer le reste ?", { oui: "Restaurer", non: "Arrêter" })) return; }
  try {
    const infos = phInfos();                                                                    // les photos de l'appareil restent : leurs infos aussi
    keys.forEach(k => localStorage.setItem(k, data[k]));
    saveJSON(PHOTOS_INFOS_CLE, { ...infos, ...phInfos() });
    if (!data[SAUV_CLE]) sauvEcrire({ date: Date.now(), n: getHistory().length, report: 0 });   // fichier d'avant ce rappel
    localStorage.setItem("gymcoach.homeEpure", "1");                                            // ne pas effacer l'accueil restauré
  } catch { try { sessionStorage.setItem("gymcoach.message", "L'appareil manque de place : la restauration est incomplète. Garde ton fichier et réessaie."); } catch { /* dit au prochain essai */ } }
  location.reload();
});

/* App installée : demande au navigateur de ne pas vider le stockage quand l'appareil manque de place. */
if (navigator.storage && navigator.storage.persist && (navigator.standalone === true || matchMedia("(display-mode: standalone)").matches))
  navigator.storage.persist().catch(() => { /* facultatif */ });
