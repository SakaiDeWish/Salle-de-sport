/* Carat — rappel de sauvegarde.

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
      <p class="set-sub">Le fichier contient tes séances, programmes et réglages, pas tes photos.</p>`;
}
function sauvReglagesLier() {
  document.querySelectorAll("[data-sauv]").forEach(b => b.addEventListener("click", () => {
    sauvEcrire({ jours: +b.dataset.sauv, report: 0 });
    document.querySelectorAll("[data-sauv]").forEach(x => { x.classList.toggle("active", x === b); x.setAttribute("aria-pressed", x === b); });
    renderHome();
  }));
}

/* ---------- Export / import JSON ---------- */
const sauvExclue = k => ["gymcoach.premium", "gymcoach.essai", "gymcoach.dejaAbonne"].includes(k);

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
async function exportData() {
  const fait = { date: Date.now(), n: getHistory().length, report: 0 }, data = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith("gymcoach.") && !sauvExclue(k)) data[k] = localStorage.getItem(k);
  }
  data[SAUV_CLE] = JSON.stringify({ ...sauvLire(), ...fait });                          // restaurée, elle compte comme sauvegardée
  if (!await sauvEnvoyer("carat-sauvegarde-" + new Date().toISOString().slice(0, 10) + ".json", JSON.stringify(data, null, 2))) return;
  sauvEcrire(fait);
  toast("Sauvegarde prête. Garde bien le fichier.", 3500);
  const etat = document.getElementById("sauv-etat");
  if (etat) etat.textContent = sauvEtatTexte();
  renderHome();
}

document.getElementById("import-file").addEventListener("change", e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      const keys = Object.keys(data).filter(k => k.startsWith("gymcoach.") && !sauvExclue(k));
      if (!keys.length) { alert("Fichier invalide : aucune donnée Carat trouvée."); return; }
      if (!confirm(`Restaurer ${keys.length} clé(s) de données ? Les données actuelles seront remplacées.`)) return;
      keys.forEach(k => localStorage.setItem(k, data[k]));
      if (!data[SAUV_CLE]) sauvEcrire({ date: Date.now(), n: getHistory().length, report: 0 });   // fichier d'avant ce rappel
      try { localStorage.setItem("gymcoach.homeEpure", "1"); } catch (e) { /* stockage plein */ }   // ne pas effacer l'accueil restauré
      location.reload();
    } catch { alert("Fichier illisible : ce n'est pas un JSON valide."); }
  };
  reader.readAsText(file);
  e.target.value = "";
});

/* App installée : demande au navigateur de ne pas vider le stockage quand l'appareil manque de place. */
if (navigator.storage && navigator.storage.persist && (navigator.standalone === true || matchMedia("(display-mode: standalone)").matches))
  navigator.storage.persist().catch(() => { /* facultatif */ });
