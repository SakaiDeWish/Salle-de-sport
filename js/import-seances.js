/* =========================================================
   GymCoach — Importer son historique depuis Strong ou Hevy

   Le frein n°1 pour quitter une autre appli de musculation : perdre
   des mois de séances. Les deux plus utilisées exportent un CSV
   (Strong : Réglages > Exporter les données ; Hevy : Profil >
   Réglages > Exporter les données). On le lit ici, sur l'appareil,
   rien n'est envoyé nulle part.

   CE QUI EST FAIT, ET CE QUI EST ÉCARTÉ, EST DIT À L'ÉCRAN AVANT DE
   VALIDER :
   - les séries d'échauffement sont écartées (GymCoach ne distingue
     pas encore les types de série : les compter fausserait volume et
     records) ; séries dégressives et à l'échec sont gardées ;
   - un exercice que la bibliothèque ne connaît pas est gardé dans
     l'historique sous son nom d'origine (groupe deviné si possible),
     sans polluer la bibliothèque ;
   - le RPE devient une réserve en répétitions (RIR = 10 − RPE) ;
   - réimporter le même fichier n'ajoute rien (identifiant = heure de début).
   ========================================================= */

const IMPS_MOIS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
let impsEtat = null;   // { source, seances, ecartes } entre l'aperçu et la validation

/* Lecteur CSV : guillemets, guillemets doublés, retours à la ligne dans une
   cellule, séparateur « ; » ou « , » (Strong change selon la langue). */
function csvLignes(txt) {
  txt = String(txt || "").replace(/^\uFEFF/, "");
  const tete = txt.split(/\r?\n/, 1)[0];
  const nb = c => (tete.match(new RegExp(c === "\t" ? "\t" : "\\" + c, "g")) || []).length;
  const sep = [",", ";", "\t"].reduce((m, c) => (nb(c) > nb(m) ? c : m), ",");        // Hevy envoie parfois un .tsv
  const rows = []; let row = [], cell = "", q = false;
  const fin = () => { row.push(cell); cell = ""; if (row.length > 1 || row[0] !== "") rows.push(row); row = []; };
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (q) { if (c === '"') { if (txt[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && txt[i + 1] === "\n") i++; fin(); }
    else cell += c;
  }
  if (cell !== "" || row.length) fin();
  return rows;
}

function impsDate(s) {
  s = String(s || "").trim();
  let m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4}),?\s+(\d{1,2}):(\d{2})/);          // Hevy : « 6 Mar 2024, 18:30 »
  if (m && m[2].toLowerCase() in IMPS_MOIS) return new Date(+m[3], IMPS_MOIS[m[2].toLowerCase()], +m[1], +m[4], +m[5]).getTime();
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);                       // Strong : « 2024-03-06 18:30:00 »
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)).getTime();
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : null;
}

function impsDuree(s) {                                      // « 1h 12m », « 45m », « 38min », « 01:02:00 »
  const h = String(s || "").match(/^\s*(\d+):(\d{2})(?::(\d{2}))?\s*$/);
  if (h) return ((+h[1]) * 3600 + (+h[2]) * 60 + (+(h[3] || 0))) * 1000;
  const m = String(s || "").match(/^\s*(?:(\d+)\s*h)?\s*(?:(\d+)\s*m(?:in)?)?\s*(?:(\d+)\s*s)?\s*$/i);
  return m && (m[1] || m[2] || m[3]) ? ((+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0)) * 1000 : 0;
}

const impsNb = v => { const n = parseFloat(String(v ?? "").replace(",", ".")); return Number.isFinite(n) ? n : null; };

/* CSV → { source, unite, seances:[{ debut, fin, nom, notes, exos:[{ nom, sets:[{ w, reps, sec, rpe, type }] }] }], ecartes }
   `unite` vaut « kg » ou « lb » quand le fichier le dit, null quand il faut le demander (Strong). */
function lireExportCsv(txt) {
  const lignes = csvLignes(txt);
  if (lignes.length < 2) return null;
  const tete = lignes[0].map(h => h.trim().toLowerCase());
  const col = (...noms) => { for (const n of noms) { const i = tete.indexOf(n); if (i > -1) return i; } return -1; };
  const hevy = col("exercise_title") > -1, strong = col("exercise name") > -1;
  if (!hevy && !strong) return null;
  const C = hevy
    ? { titre: col("title"), debut: col("start_time"), fin: col("end_time"), notes: col("description"), exo: col("exercise_title"),
        ordre: col("set_index"), type: col("set_type"), poids: col("weight_kg", "weight_lbs"), reps: col("reps"), sec: col("duration_seconds"), rpe: col("rpe") }
    : { titre: col("workout name"), debut: col("date"), fin: -1, duree: col("duration"), notes: col("workout notes"), exo: col("exercise name"),
        ordre: col("set order"), poids: col("weight"), reps: col("reps"), sec: col("seconds"), rpe: col("rpe") };
  const unite = hevy ? (col("weight_lbs") > -1 && col("weight_kg") < 0 ? "lb" : "kg") : null;
  const seances = new Map(); let ecartes = { echauffement: 0, vides: 0 };
  for (const r of lignes.slice(1)) {
    const g = i => (i > -1 ? (r[i] ?? "").trim() : "");
    const ordre = g(C.ordre).toLowerCase();
    if (!g(C.exo) || /rest/.test(ordre)) continue;                                       // ligne de minuteur de repos (Strong)
    const debut = impsDate(g(C.debut));
    if (debut == null) continue;
    const cle = debut + "|" + g(C.titre);
    if (!seances.has(cle)) {
      const dur = hevy ? Math.max(0, (impsDate(g(C.fin)) || debut) - debut) : impsDuree(g(C.duree));
      seances.set(cle, { debut, fin: debut + dur, nom: g(C.titre) || "Séance importée", notes: g(C.notes), exos: [] });
    }
    const s = seances.get(cle);
    let exo = s.exos.find(e => e.nom === g(C.exo));
    if (!exo) { exo = { nom: g(C.exo), sets: [] }; s.exos.push(exo); }
    const type = hevy ? g(C.type).toLowerCase() : ordre === "w" ? "warmup" : ordre === "d" ? "dropset" : ordre === "f" ? "failure" : "normal";
    const reps = impsNb(g(C.reps)), sec = impsNb(g(C.sec));
    if (!(reps > 0) && !(sec > 0)) { ecartes.vides++; continue; }                          // cardio sans durée, série vide
    const ligne = { w: impsNb(g(C.poids)), reps: reps > 0 ? Math.round(reps) : null, sec: reps > 0 ? null : Math.round(sec), rpe: impsNb(g(C.rpe)), type };
    if (type === "warmup") { (exo.warm = exo.warm || []).push(ligne); ecartes.echauffement++; }   // gardé à part, voir TYPES_SERIE
    else exo.sets.push(ligne);
  }
  const liste = [...seances.values()].map(s => ({ ...s, exos: s.exos.filter(e => e.sets.length) })).filter(s => s.exos.length);
  return { source: hevy ? "Hevy" : "Strong", unite, seances: liste, ecartes };
}

/* Rapproche un nom d'export (« Leg Extension (Machine) ») d'un exercice de la bibliothèque, ou rien.
   Testé sur des exports réels : le résolveur de l'import de programme se laissait tromper par la
   parenthèse de matériel (« Leg Extension (Machine) » donnait une extension de mollets, « Deadlift
   (Barbell) » un soulevé à la barre hexagonale). Deux garde-fous :
   - un résultat « à vérifier » est refusé : mieux vaut garder le nom d'origine qu'un faux exercice ;
   - sans la parenthèse, on n'accepte que pour barre, machine, poulie ou poids du corps, jamais pour
     haltères (« Incline Bench Press (Dumbbell) » ne doit pas devenir la version à la barre). */
function impsTrouve(nom) {
  if (typeof trouveExercice !== "function") return null;
  const brut = trouveExercice(nom);
  if (brut.ex && !brut.ambigu) return brut.ex;
  const m = String(nom).match(/^(.*?)\s*\(([^)]*)\)\s*$/);
  if (m && /^(barbell|machine|cable|body ?weight|none|smith machine|assisted)/i.test(m[2].trim())) {
    const sans = trouveExercice(m[1]);
    if (sans.ex && !sans.ambigu) return sans.ex;
  }
  return null;
}

/* Séances analysées → enregistrements d'historique, même forme que ceux de la fin de séance. */
function importEnHistorique(p, unite) {
  const facteur = unite === "lb" ? 0.45359237 : 1;
  const cache = new Map();
  const resous = nom => {
    if (!cache.has(nom)) {
      const r = impsTrouve(nom);
      const slug = normCle(nom).replace(/ /g, "-");
      cache.set(nom, r
        ? { exId: r.id, nom: r.nom, groupe: r.groupe, connu: true }
        : { exId: "import-" + slug, nom, groupe: (typeof devineFiche === "function" && devineFiche(nom).groupe) || "autre", connu: false });
    }
    return cache.get(nom);
  };
  return p.seances.map(s => {
    const total = s.exos.reduce((n, e) => n + e.sets.length, 0), dur = s.fin - s.debut;
    let k = 0;
    const exercises = s.exos.map(e => {
      const x = resous(e.nom);
      const poids = t => (t.w > 0 ? Math.round(t.w * facteur * 10) / 10 : null);
      const echauffements = (e.warm || []).map(t => ({ poids: poids(t), reps: t.reps, secondes: t.sec, doneAt: s.debut }));
      return { exId: x.exId, nom: x.nom, groupe: x.groupe, dureeMs: 0, ...(echauffements.length ? { echauffements } : {}), sets: e.sets.map(t => {
        k++;
        return {
          poids: poids(t), reps: t.reps, rir: t.rpe >= 5 ? Math.max(0, Math.round(10 - t.rpe)) : null,
          secondes: t.sec, doneAt: s.debut + Math.round(k / (total + 1) * dur), restAfter: null, note: "",
          ...(t.type === "dropset" ? { type: "degressive" } : t.type === "failure" ? { type: "echec" } : {})
        };
      }) };
    });
    return {
      id: "import-" + s.debut, nom: s.nom, date: s.fin, dureeMs: dur, echauffementMs: 0, reposMs: 0, statut: "Terminée",
      programId: null, programNom: null, libre: true, structure: exercises.map(e => e.exId), remplacements: [], liens: [],
      objectifLabel: null, rpe: null, notes: s.notes, autoClos: false, recapAuto: null, recap: "", importe: p.source,
      exercises, nbSeries: total,
      volume: exercises.reduce((v, e) => v + e.sets.reduce((a, t) => a + (t.poids || 0) * (t.reps || 0), 0), 0)
    };
  });
}

function impsApercuHtml(p) {
  const noms = [...new Set(p.seances.flatMap(s => s.exos.map(e => e.nom)))];
  const inconnus = noms.filter(n => !impsTrouve(n));
  const deja = new Set(getHistory().map(r => r.id));
  const neuves = p.seances.filter(s => !deja.has("import-" + s.debut));
  const nbSeries = p.seances.reduce((n, s) => n + s.exos.reduce((m, e) => m + e.sets.length, 0), 0);
  const d = p.seances.map(s => s.debut), fr = t => new Date(t).toLocaleDateString("fr-FR", { month: "short", year: "numeric" });
  impsEtat.neuves = neuves.length;
  return `<div class="imps">
    <p><strong>${p.seances.length} séance${p.seances.length > 1 ? "s" : ""}</strong> trouvée${p.seances.length > 1 ? "s" : ""} dans l'export ${esc(p.source)}, de ${fr(Math.min(...d))} à ${fr(Math.max(...d))}, ${nbSeries} séries.</p>
    <ul class="imps-liste">
      <li>${noms.length - inconnus.length} exercice${noms.length - inconnus.length > 1 ? "s" : ""} reconnu${noms.length - inconnus.length > 1 ? "s" : ""} dans ta bibliothèque.</li>
      ${inconnus.length ? `<li>${inconnus.length} gardé${inconnus.length > 1 ? "s" : ""} sous leur nom d'origine : ${esc(inconnus.slice(0, 6).join(", "))}${inconnus.length > 6 ? ` et ${inconnus.length - 6} autres` : ""}.</li>` : ""}
      ${p.ecartes.echauffement ? `<li>${p.ecartes.echauffement} série${p.ecartes.echauffement > 1 ? "s" : ""} d'échauffement gardée${p.ecartes.echauffement > 1 ? "s" : ""} à part (hors volume et records).</li>` : ""}
      ${p.ecartes.vides ? `<li>${p.ecartes.vides} ligne${p.ecartes.vides > 1 ? "s" : ""} sans répétitions ni durée écartée${p.ecartes.vides > 1 ? "s" : ""}.</li>` : ""}
      ${p.seances.length - neuves.length ? `<li>${p.seances.length - neuves.length} déjà présente${p.seances.length - neuves.length > 1 ? "s" : ""}, ignorée${p.seances.length - neuves.length > 1 ? "s" : ""}.</li>` : ""}
    </ul>
    ${p.unite ? "" : `<label class="set-row"><span class="set-lab">Unité de poids du fichier<span class="set-sub">Strong ne l'indique pas</span></span>
      <select id="imps-unite" class="set-num"><option value="kg">kg</option><option value="lb">lb</option></select></label>`}
    <div class="program-actions">
      <button class="btn btn-primary" id="imps-go" ${neuves.length ? "" : "disabled"}>${icon("upload")} Importer ${neuves.length} séance${neuves.length > 1 ? "s" : ""}</button>
    </div>
  </div>`;
}

function impsOuvre(txt, nomFichier) {
  let p = null;
  try { p = lireExportCsv(txt); } catch (e) { p = null; }
  if (!p) { toast("Ce fichier n'est ni un export Strong ni un export Hevy (CSV).", 4500); return; }
  if (!p.seances.length) { toast("Aucune séance exploitable dans " + (nomFichier || "ce fichier") + ".", 4500); return; }
  impsEtat = { p };
  openHtmlPanel("Importer depuis " + p.source, impsApercuHtml(p));
}

function impsValide() {
  if (!impsEtat) return;
  const p = impsEtat.p, unite = p.unite || (document.getElementById("imps-unite") || {}).value || "kg";
  const h = getHistory(), deja = new Set(h.map(r => r.id));
  const ajout = importEnHistorique(p, unite).filter(r => !deja.has(r.id));
  try { setHistory(h.concat(ajout).sort((a, b) => b.date - a.date)); }
  catch (e) { toast("Stockage plein : import annulé, rien n'a été modifié.", 5000); return; }
  impsEtat = null;
  if (typeof closeViewPanel === "function") closeViewPanel();
  toast(`${ajout.length} séance${ajout.length > 1 ? "s" : ""} importée${ajout.length > 1 ? "s" : ""}.`, 4500);
  if (typeof renderHome === "function") renderHome();
  if (typeof renderSuivi === "function") renderSuivi();
}

document.addEventListener("click", e => {
  if (e.target.closest("#set-csv-in")) document.getElementById("imps-file").click();
  else if (e.target.closest("#imps-go")) impsValide();
});
document.getElementById("imps-file").addEventListener("change", e => {
  const f = e.target.files[0];
  if (!f) return;
  const lecteur = new FileReader();
  lecteur.onload = () => impsOuvre(lecteur.result, f.name);
  lecteur.readAsText(f);
  e.target.value = "";
});
