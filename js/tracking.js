/* =========================================================
   Cisele — Suivi et gamification
   - Tableau de bord : stats, ta pierre (js/polissage.js), badges, PR + graphes
   - Mes séances : liste/tableau, recherche, éditer/dupliquer
   - Calendrier mensuel + objectif hebdo vérifié + streak
   - Export / import JSON, suivi du poids de corps
   Tout est CALCULÉ à partir de l'historique : une seule
   source de vérité, aucune stat stockée en double.
   ========================================================= */

STORAGE_KEYS.weeklyGoal = "gymcoach.weeklyGoal";
STORAGE_KEYS.weights = "gymcoach.weights";
STORAGE_KEYS.schema = "gymcoach.schema";

/* Versionnage du schéma : v2 = ajout rpe/notes/statut sur les séances.
   Les anciennes séances restent valides (champs simplement absents). */
if (!localStorage.getItem(STORAGE_KEYS.schema)) {
  localStorage.setItem(STORAGE_KEYS.schema, "2");
}

/* ---------- Accès aux données ---------- */
function getHistory() { return loadJSON(STORAGE_KEYS.history, []); }
/* Retire une séance ou un sport. « Annuler » les remet à leur rang, sans toucher à ce qui s'est enregistré entre-temps. */
function retirerSeance(id, apres) {
  const rang = getHistory().findIndex(s => s.id === id), r = getHistory()[rang]; if (!r) return;
  const ligne = () => [...document.querySelectorAll(".session-open, .history-item")].find(l => l.dataset.id === String(id) && l.offsetParent), k = casse(ligne());
  setHistory(getHistory().filter(s => s.id !== id)); apres();
  annulable(r.sport ? `${r.nom} supprimé.${r.remplace ? " La séance remplacée redevient à faire." : ""}` : "Séance supprimée.", () => {
    const h = getHistory(); if (h.some(s => s.id === id)) return;
    h.splice(rang, 0, r); setHistory(h); apres(); k.recolle(ligne());
  });
}
function setHistory(h) { saveJSON(STORAGE_KEYS.history, h); setTimeout(() => encaisseBadges(), 0); }   // un badge obtenu rapporte ses étoiles

function getWeeklyGoal() {
  const saved = loadJSON(STORAGE_KEYS.weeklyGoal, null);
  if (saved) return saved;
  const program = loadJSON(STORAGE_KEYS.program, null);
  return program ? program.rythme || program.jours : 3;
}

/* Objectif de CHAQUE semaine : `gymcoach.objectifs` = [{ de: semaine, goal }], du plus ancien au plus récent.
   Sans ce journal, passer de 3 à 4 séances ferait échouer après coup toutes les semaines déjà tenues.
   Un objectif relevé vaut dès la semaine suivante, un objectif baissé tout de suite. */
const OBJECTIFS_CLE = "gymcoach.objectifs";
function objectifsJournal() {
  const goal = getWeeklyGoal(), sem = weekKey(Date.now());
  let l = loadJSON(OBJECTIFS_CLE, []);
  l = Array.isArray(l) ? l.filter(x => x && Number.isFinite(x.de) && x.goal > 0) : [];
  if (l.length && l[l.length - 1].goal === goal) return l;
  if (!l.length || !getHistory().length) l = [{ de: 0, goal }];
  else {
    const de = goal > l[l.length - 1].goal ? semaineSuivante(sem) : sem;
    l = l.filter(x => x.de < de);
    if (!l.length || l[l.length - 1].goal !== goal) l.push({ de: l.length ? de : 0, goal });
  }
  saveJSON(OBJECTIFS_CLE, l);
  return l;
}
function objectifSemaine(cle, journal = objectifsJournal()) {
  let g = journal[0].goal;
  for (const x of journal) if (x.de <= cle) g = x.goal;
  return g;
}

/* ---------- Semaines ISO (objectif hebdo) ---------- */
function mondayOf(ts) {
  const d = new Date(ts); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}
function weekKey(ts) { return mondayOf(ts).getTime(); }
/* Semaine voisine. Jamais « ± 7 × 24 h » : au changement d'heure, une semaine dure 167 ou 169 h,
   on tomberait à 23 h le dimanche (ou 1 h le lundi) et la clé ne correspondrait plus à rien —
   la série se cassait ainsi deux fois par an. On vise le milieu de la semaine voisine. */
function semainePrecedente(cle) { return weekKey(cle - 3 * 86400000); }
function semaineSuivante(cle) { return weekKey(cle + 10 * 86400000); }

function sessionsPerWeek() {
  const map = new Map();
  for (const r of getHistory()) {
    const k = weekKey(r.date);
    map.set(k, (map.get(k) || 0) + 1);
  }
  return map;
}

/* État de l'objectif : semaine courante, streak de semaines validées */
function goalStatus(periodesForcees) {   // periodesForcees : simulation (« et si j'activais le mode vacances ? »)
  const goal = getWeeklyGoal();
  const perWeek = sessionsPerWeek();
  const thisWeek = weekKey(Date.now());
  const doneThisWeek = perWeek.get(thisWeek) || 0;
  const journal = objectifsJournal(), objectif = cle => objectifSemaine(cle, journal);
  const tenue = cle => (perWeek.get(cle) || 0) >= objectif(cle);      // semaine jugée sur l'objectif de l'époque

  // streak : semaines consécutives validées en remontant depuis la semaine
  // précédente ; la semaine en cours compte si elle est déjà validée
  /* MODE VACANCES (vacances.js) : une semaine en pause où l'objectif n'est pas atteint est
     neutre — elle ne prolonge pas la série et ne la casse pas. */
  const periodes = periodesForcees || (typeof vacancesPeriodes === "function" ? vacancesPeriodes() : []);
  const enPause = cle => periodes.length > 0 && semaineEnPause(cle, periodes);
  let streak = 0;
  if (tenue(thisWeek)) { streak = 1; }
  for (let cursor = semainePrecedente(thisWeek), n = 0; n < 2000; cursor = semainePrecedente(cursor), n++) {
    if (tenue(cursor)) streak++;
    else if (!enPause(cursor)) break;
  }

  /* PLUS LONGUE SÉRIE et TOTAL : on ne les recalcule qu'une fois ici,
     pas à chaque affichage de carte — les deux lisent la même carte
     perWeek que le streak courant, donc la même notion de « semaine
     validée » partout.
     ATTENTION : perWeek ne contient QUE les semaines où une séance a
     eu lieu — une semaine blanche en est absente, elle n'y vaut pas 0.
     Parcourir seulement les clés existantes ferait passer deux
     semaines validées séparées par une semaine blanche pour
     consécutives. On balaie donc semaine par semaine, à intervalle
     fixe de 7 jours, du plus ancien au plus récent. */
  let longest = 0, courante = 0, totalAtteintes = 0;
  const clefs = [...perWeek.keys()];
  if (clefs.length) {
    const debut = Math.min(...clefs);
    for (let wk = debut; wk <= thisWeek; wk = semaineSuivante(wk)) {
      if (tenue(wk)) {
        courante++; totalAtteintes++;
        longest = Math.max(longest, courante);
      } else if (!enPause(wk)) courante = 0;
    }
  }
  longest = Math.max(longest, streak);   // la série en cours peut être la plus longue

  const vacances = typeof vacancesEnCours === "function" ? !!vacancesEnCours() : false;
  return { goal, doneThisWeek, achievedThisWeek: doneThisWeek >= goal, streak, longest, totalAtteintes, perWeek, objectif, tenue,
           enPause, vacances, semainePause: doneThisWeek < goal && enPause(thisWeek) };
}

/* ---------- Statistiques globales ---------- */
function globalStats() {
  const h = getHistory();
  const stats = {
    total: h.length,
    tempsMs: h.reduce((s, r) => s + (r.dureeMs || 0), 0),
    volume: h.reduce((s, r) => s + (r.volume || 0), 0),
    series: h.reduce((s, r) => s + (r.nbSeries || 0), 0),
    reps: 0,
    parGroupe: {}
  };
  for (const r of h)
    for (const ex of (r.exercises || [])) {
      stats.parGroupe[ex.groupe] = (stats.parGroupe[ex.groupe] || 0) + ex.sets.length;
      /* Répétitions totales : elles n'étaient pas comptées. Le volume seul
         ne les donne pas — 10 000 kg peuvent venir de 100 reps à 100 kg
         comme de 400 reps à 25 kg. */
      for (const st of ex.sets) {
        stats.reps += (st.reps || 0);
        stats.gainage = (stats.gainage || 0) + (st.secondes || 0);
      }
    }
  // régularité : moyenne de séances/semaine depuis la première séance
  if (h.length) {
    const first = Math.min(...h.map(r => r.date));
    /* Les jours en mode vacances sont retirés de la durée : une pause voulue ne fait pas baisser la moyenne. */
    let absent = 0;
    if (typeof vacancesPeriodes === "function") for (const p of vacancesPeriodes()) {
      const a = Math.max(p.debut, first), b = Math.min(p.fin == null ? Date.now() : p.fin, Date.now());
      if (b > a) absent += b - a;
    }
    const weeks = Math.max(1, (Date.now() - first - absent) / (7 * 86400000));
    stats.regularite = (h.length / weeks).toFixed(1);
  } else stats.regularite = "0";
  return stats;
}

/* ---------- Records personnels (PR) ---------- */
function computePRs() {
  const byEx = new Map(); // exId -> { nom, points:[{date, poids}], best }
  const h = getHistory().slice().sort((a, b) => a.date - b.date);
  for (const r of h) {
    for (const ex of (r.exercises || [])) {
      let max = null;
      for (const s of ex.sets)
        /* Un maintien lesté a bien un poids, mais pas de répétitions :
           le classer ici afficherait « 20 kg × null ». Les records de
           charge ne concernent que ce qui se compte en reps. */
        if (s.reps && s.poids != null && (!max || s.poids > max.poids)) max = { poids: s.poids, reps: s.reps };
      if (!max) continue;
      const cle = exoCle(ex); if (!byEx.has(cle)) byEx.set(cle, { id: ex.exId, cle, lieu: ex.lieu, nom: ex.nom, points: [], best: null });
      const e = byEx.get(cle);
      e.points.push({ date: r.date, poids: max.poids });
      if (!e.best || max.poids > e.best.poids) e.best = { ...max, date: r.date };
    }
  }
  /* Une poulie ou une machine faite dans plusieurs salles : un record par salle, qui dit laquelle. */
  const l = [...byEx.values()]; for (const e of l) if (l.some(x => x !== e && x.id === e.id)) e.ou = true;
  for (const e of l) if (e.ou) e.nom += `, ${lieuNom(e.lieu)}`;
  return l.sort((a, b) => b.best.poids - a.best.poids);
}

/* Mini-graphique SVG (pas de librairie : une polyline suffit) */
function sparkline(points, w = 220, h = 48) {
  if (points.length < 2) return "";
  const xs = points.map(p => p.date), ys = points.map(p => p.poids);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const px = x => maxX === minX ? w / 2 : 4 + (x - minX) / (maxX - minX) * (w - 8);
  const py = y => maxY === minY ? h / 2 : h - 4 - (y - minY) / (maxY - minY) * (h - 8);
  const pts = points.map(p => `${px(p.date).toFixed(1)},${py(p.poids).toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
    <polyline points="${pts}"></polyline>
    <circle cx="${px(last.date).toFixed(1)}" cy="${py(last.poids).toFixed(1)}" r="3"></circle>
  </svg>`;
}

/* ---------- Panneaux du suivi ---------- */
document.querySelectorAll('.seg[data-panel]').forEach(seg =>
  seg.addEventListener("click", () => {
    document.querySelectorAll('.seg[data-panel]').forEach(s => s.classList.remove("active"));
    seg.classList.add("active");
    document.querySelectorAll(".suivi-panel").forEach(p => p.classList.add("hidden"));
    document.getElementById("panel-" + seg.dataset.panel).classList.remove("hidden");
    if (seg.dataset.panel !== "salle") salleFerme();
    renderSuivi();
  }));

/* L'onglet Suivi se dessine via activateView (un seul chemin pour tous les accès). */

function renderSuivi() {
  if (!document.getElementById("panel-dashboard").classList.contains("hidden")) renderDashboard();
  if (!document.getElementById("panel-seances").classList.contains("hidden")) renderSessionsPanel();
  if (!document.getElementById("panel-calendrier").classList.contains("hidden")) renderCalendar();
  if (!document.getElementById("panel-salle").classList.contains("hidden")) renderSalle();
  if (!document.getElementById("panel-photos").classList.contains("hidden")) renderPhotos();
  if (!document.getElementById("panel-bilans").classList.contains("hidden")) renderBilans();
}

/* Le tableau de bord lui-même : js/suivi.js */

/* ==================== MES SÉANCES ==================== */
const sessionsState = { q: "", tri: "date", n: 2 };       // n : nombre de mois dessinés, la suite arrive au défilement

function filteredSessions() {
  const q = normalize(sessionsState.q.trim()), k = { date: r => r.date, volume: r => r.volume || 0, duree: r => r.dureeMs || 0 }[sessionsState.tri];
  return getHistory().filter(r => !q || normalize(r.nom + " " + (r.exercises || []).map(e => e.nom).join(" ")).includes(q)).sort((a, b) => k(b) - k(a));
}
/* Une ligne par séance, rangées par mois : le jour, le nom, l'essentiel. */
function renderSessionsPanel() {
  const panel = document.getElementById("panel-seances");
  if (!getHistory().length) return fantomeSeances(panel);                       // js/exemple.js : la même liste, éteinte
  panel.innerHTML = `${seBarreHtml()}<div id="se-liste"></div>`;
  document.getElementById("sessions-q").addEventListener("input", e => { sessionsState.q = e.target.value; sessionsState.n = 2; dessineSeances(); });
  document.getElementById("sessions-tri").addEventListener("change", e => { sessionsState.tri = e.target.value; sessionsState.n = 2; dessineSeances(); });
  dessineSeances(); rallume("seances", panel.querySelectorAll(".se-mois"));
}
const seBarreHtml = () => `<div class="se-barre rang-loupe${sessionsState.q ? " ouverte" : ""}">${loupeHtml("sessions-q", "Séance ou exercice", "Rechercher une séance", sessionsState.q)}
      <select id="sessions-tri" aria-label="Trier">${[["date", "Récentes"], ["volume", "Volume"], ["duree", "Durée"]].map(([v, n]) => `<option value="${v}"${v === sessionsState.tri ? " selected" : ""}>${n}</option>`).join("")}</select></div>`;
function seLigneHtml(r, gains, parMois) {
  const d = new Date(r.date);
  return `<li class="se-ligne session-open" data-id="${esc(r.id)}" tabindex="0" role="button"><span class="se-jour"><b>${d.getDate()}</b>${parMois ? d.toLocaleDateString("fr-FR", { weekday: "short" }) : d.toLocaleDateString("fr-FR", { month: "short" })}</span>
      <span class="se-txt"><strong>${esc(nomSeance(r.nom))} ${marqueProgres(gains.get(r.id ?? r.date))}</strong><small>${fmtClock(r.dureeMs)}, ${r.sport ? sportGroupes(r.groupes || []) : `${r.nbSeries} série${r.nbSeries > 1 ? "s" : ""}, ${fmtPoids(r.volume, true)}`}</small></span>${typeChip(sessionType(r))}</li>`;
}
function dessineSeances() {
  const zone = document.getElementById("se-liste"), list = filteredSessions(), gains = caratsParSeance(), groupes = [];
  const parMois = sessionsState.tri === "date";
  list.forEach((r, i) => {
    const d = new Date(r.date), nom = parMois ? d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) : i < 20 ? "Les plus hautes" : "Les suivantes";
    if (!groupes.length || groupes[groupes.length - 1].nom !== nom) groupes.push({ nom, l: [] });
    groupes[groupes.length - 1].l.push(r);
  });
  zone.innerHTML = !list.length ? `<p class="video-hint">Aucune séance ne correspond.</p>` : groupes.slice(0, sessionsState.n).map(g => `<section class="se-mois"><h3>${esc(g.nom.charAt(0).toUpperCase() + g.nom.slice(1))}<span>${g.l.length} séance${g.l.length > 1 ? "s" : ""}, ${fmtPoids(g.l.reduce((s, r) => s + (r.volume || 0), 0), true)}</span></h3><ul>${g.l.map(r => seLigneHtml(r, gains, parMois)).join("")}</ul></section>`).join("")
    + (groupes.length > sessionsState.n ? `<button type="button" class="btn btn-ghost btn-sm se-suite">Voir plus</button>` : "");
  const suite = zone.querySelector(".se-suite"); if (!suite) return;
  const plus = () => { sessionsState.n += 2; dessineSeances(); };
  suite.addEventListener("click", plus);
  if ("IntersectionObserver" in window) { const io = new IntersectionObserver(v => { if (v.some(x => x.isIntersecting)) { io.disconnect(); if (suite.isConnected) plus(); } }, { rootMargin: "300px" }); io.observe(suite); }
}
document.getElementById("panel-seances").addEventListener("click", e => { const l = e.target.closest(".session-open"); if (l) openSessionModal(l.dataset.id); else if (e.target.closest("[data-go-seance]")) activateView("seance"); });
document.getElementById("panel-seances").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches(".session-open")) openSessionModal(e.target.dataset.id); });

/* ---------- Modale détail / édition / duplication ---------- */
const sessionModal = document.getElementById("session-modal");
const sessionModalContent = document.getElementById("session-modal-content");

function closeSessionModal() {
  sessionModal.classList.add("hidden");
  document.body.style.overflow = "";
}
sessionModal.querySelector(".modal-close").addEventListener("click", closeSessionModal);
sessionModal.querySelector(".modal-backdrop").addEventListener("click", closeSessionModal);

function openSessionModal(id, edit = false) {
  const r = getHistory().find(s => s.id === id);
  if (!r) return;

  if (r.sport) {
    sessionModalContent.innerHTML = sportDetailHtml(r);
    document.getElementById("sm-del").addEventListener("click", () => {
      closeSessionModal(); retirerSeance(id, sportRafraichir);
    });
  } else if (!edit) {
    sessionModalContent.innerHTML = `
      <h2 class="display-sm">${esc(nomSeance(r.nom))}</h2>
      <p class="program-meta">${new Date(r.date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
        à ${new Date(r.date).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })},
        ${fmtClock(r.dureeMs)}${r.echauffementMs ? ` (dont ${fmtClock(r.echauffementMs)} d'échauffement)` : ""},
        repos ${fmtClock(r.reposMs)}, ${fmtPoids(r.volume, true)}${r.objectifLabel ? ". Programme : " + esc(r.objectifLabel.toLowerCase()) : ""}</p>
      ${(g => g ? `<p class="program-meta">+${enCarats(g.carats)} (${detailGain(g)}) ${marqueProgres(g)}</p>` : "")(caratsParSeance().get(r.id ?? r.date))}
      ${r.rpe ? `<p class="program-meta">Ressenti : <strong>RPE ${r.rpe}/10</strong></p>` : ""}
      ${r.notes ? `<p class="session-notes">« ${esc(r.notes)} »</p>` : ""}
      ${/* Le récap d'abord, les chiffres ensuite : on relit une séance
            pour se rappeler comment elle s'est passée, pas pour
            recompter les kilos. Non modifiable ici. */
        typeof recapHtml === "function" ? recapHtml(r, false) : ""}
      ${renderSessionDetail(r)}
      <div class="program-actions">
        <button class="btn btn-ghost" id="sm-edit">Modifier</button>
        <button class="btn btn-primary" id="sm-dup">Dupliquer (rejouer)</button>
        <button class="btn btn-ghost" id="sm-share">Partager en image</button>
        <button class="btn btn-ghost" id="sm-to-program">Créer un programme</button>
        <button class="btn btn-ghost" id="sm-add-prog">Ajouter à un programme</button>
        <button class="btn btn-danger-ghost" id="sm-del">Supprimer</button>
      </div>`;
    document.getElementById("sm-edit").addEventListener("click", () => openSessionModal(id, true));
    document.getElementById("sm-dup").addEventListener("click", () => duplicateSession(id));
    document.getElementById("sm-share").addEventListener("click", e => partagerSeance(r, e.currentTarget));
    document.getElementById("sm-to-program").addEventListener("click", () => {
      closeSessionModal();
      activateView("programme");
      document.querySelector('[data-ppanel="programmes"]').click();
      createProgramFromRecord(r);
    });
    document.getElementById("sm-add-prog").addEventListener("click", () => {
      closeSessionModal();
      if (typeof ouvrirSeancesVersProgramme === "function") ouvrirSeancesVersProgramme([id]);
    });
    document.getElementById("sm-del").addEventListener("click", () => {
      closeSessionModal(); retirerSeance(id, renderSuivi);
    });
  } else {
    /* Mode édition : nom, RPE, notes, et chaque série (poids/reps) */
    sessionModalContent.innerHTML = `
      <h2 class="display-sm">Modifier la séance</h2>
      <div class="edit-grid">
        <label class="edit-label">Nom
          <input type="text" id="sm-nom" value="${esc(nomSeance(r.nom))}">
        </label>
        <label class="edit-label">Ressenti (RPE 1-10)
          <div class="rpe-row" id="sm-rpe">
            ${Array.from({ length: 10 }, (_, i) => i + 1).map(n =>
              `<button type="button" class="rpe-chip ${r.rpe === n ? "active" : ""}" data-rpe="${n}">${n}</button>`).join("")}
          </div>
        </label>
        <label class="edit-label">Notes
          <textarea id="sm-notes" rows="2" placeholder="Sensations, douleurs, contexte…">${esc(r.notes || "")}</textarea>
        </label>
      </div>
      ${r.exercises.map((ex, i) => `
        <div class="edit-ex">
          <h4>${esc(ex.nom)}</h4>
          ${ex.sets.map((s, j) => `
            <div class="edit-set">
              <span class="edit-set-n">Série ${j + 1}</span>
              <input type="number" step="0.5" min="0" value="${versAff(s.poids) ?? ""}" placeholder="${uPoids()}" data-e="${i}" data-s="${j}" data-f="poids">
              ${s.secondes != null
                ? `<input type="number" step="5" min="1" value="${s.secondes}" placeholder="secondes" data-e="${i}" data-s="${j}" data-f="secondes">`
                : `<input type="number" step="1" min="1" value="${s.reps ?? ""}" placeholder="reps" data-e="${i}" data-s="${j}" data-f="reps">`}
            </div>`).join("")}
        </div>`).join("")}
      <div class="program-actions">
        <button class="btn btn-primary" id="sm-save">Enregistrer</button>
        <button class="btn btn-ghost" id="sm-cancel">Annuler</button>
      </div>`;

    let rpe = r.rpe || null;
    sessionModalContent.querySelectorAll(".rpe-chip").forEach(c =>
      c.addEventListener("click", () => {
        const v = parseInt(c.dataset.rpe, 10);
        rpe = (rpe === v) ? null : v;
        sessionModalContent.querySelectorAll(".rpe-chip").forEach(x =>
          x.classList.toggle("active", parseInt(x.dataset.rpe, 10) === rpe));
      }));

    document.getElementById("sm-cancel").addEventListener("click", () => openSessionModal(id));
    document.getElementById("sm-save").addEventListener("click", () => {
      const h = getHistory();
      const rec = h.find(s => s.id === id);
      rec.nom = document.getElementById("sm-nom").value.trim() || rec.nom;
      rec.rpe = rpe;
      rec.notes = document.getElementById("sm-notes").value.trim();
      sessionModalContent.querySelectorAll("input[data-f]").forEach(inp => {
        const set = rec.exercises[+inp.dataset.e].sets[+inp.dataset.s];
        if (inp.dataset.f === "poids") set.poids = inp.value === "" ? null : versKg(parseFloat(inp.value));
        else if (inp.dataset.f === "secondes") set.secondes = Math.max(1, parseInt(inp.value, 10) || set.secondes);
        else set.reps = Math.max(1, parseInt(inp.value, 10) || set.reps);
      });
      // recalcul des agrégats après édition
      rec.nbSeries = rec.exercises.reduce((n, e) => n + e.sets.length, 0);
      rec.volume = rec.exercises.reduce((v, e) => v + e.sets.reduce((s, x) => s + (x.poids || 0) * (x.reps || 0), 0), 0);
      setHistory(h);
      openSessionModal(id);
      renderSuivi();
    });
  }

  sessionModal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

/* Dupliquer : relance une séance en direct avec les mêmes exercices */
async function duplicateSession(id) {
  const r = getHistory().find(s => s.id === id);
  if (!r) return;
  if (live && !await demande(`« ${nomSeance(live.nom)} » est en cours. La remplacer sans l'enregistrer ?`, { oui: "Remplacer" })) return;
  const exercises = r.exercises.map(ex => {
    const ref = allExercisesForUI().find(e => e.id === ex.exId) || { id: ex.exId, nom: ex.nom, groupe: ex.groupe };
    if (ex.sets.every(s => s.secondes != null)) {
      const t = ex.sets.map(s => s.secondes);
      return newLiveExercise(ref, `${ex.sets.length} × ${Math.min(...t)}-${Math.max(...t)} s`, null);
    }
    const reps = ex.sets.map(s => s.reps);
    return newLiveExercise(ref, `${ex.sets.length} × ${Math.min(...reps)}-${Math.max(...reps)}`, null); // repos auto
  });
  closeSessionModal();
  startSession(nomSeance(r.nom).replace(/ \(bis\)$/, "") + " (bis)", exercises);
  activateView("seance");
}

/* ==================== CALENDRIER ==================== */
const calState = (() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; })();
let calSelectedDay = null;

function renderCalendar() {
  const panel = document.getElementById("panel-calendrier");
  const gs = goalStatus();
  const first = new Date(calState.y, calState.m, 1);
  const monthName = first.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });

  // séances par jour du mois affiché
  const byDay = new Map();
  for (const r of getHistory()) {
    const d = new Date(r.date);
    if (d.getFullYear() === calState.y && d.getMonth() === calState.m) {
      const k = d.getDate();
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k).push(r);
    }
  }

  // grille : semaines du mois (lundi → dimanche) + statut d'objectif par semaine
  const start = mondayOf(first.getTime());
  const weeks = [];
  let cursor = new Date(start);
  while (cursor <= new Date(calState.y, calState.m + 1, 0)) {
    const week = { days: [], key: weekKey(cursor.getTime()) };
    for (let i = 0; i < 7; i++) {
      week.days.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(week);
  }

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const gains = caratsParSeance(), bonus = new Map([...gains.values()].filter(g => g.bonus).map(g => [g.semaine, g.bonus]));
  const monthOK = weeks.filter(w => gs.tenue(w.key)).length;

  panel.innerHTML = `
    <div class="card cal-card">
      <div class="cal-nav">
        <button class="btn btn-ghost btn-sm" id="cal-prev" aria-label="Mois précédent">${icon("chevron-left")}</button>
        <h3 class="panel-title cal-title">${monthName.charAt(0).toUpperCase() + monthName.slice(1)}</h3>
        <button class="btn btn-ghost btn-sm" id="cal-next" aria-label="Mois suivant">${icon("chevron-right")}</button>
      </div>
      <div class="cal-grid cal-head">
        ${["L", "M", "M", "J", "V", "S", "D"].map(d => `<span class="cal-dow">${d}</span>`).join("")}
        <span class="cal-dow">Obj.</span>
      </div>
      ${weeks.map(w => `
        <div class="cal-grid">
          ${w.days.map(d => {
            const inMonth = d.getMonth() === calState.m;
            const list = inMonth ? (byDay.get(d.getDate()) || []) : [];
            const n = list.length;
            const isToday = d.getTime() === today.getTime();
            // type de la séance du jour : couleur + initiale, lisible sans ouvrir
            const t = n ? sessionType(list[0]) : null;
            const tn = t ? SESSION_TYPES[t] : null;
            return `<button class="cal-day ${inMonth ? "" : "cal-out"} ${isToday ? "cal-today" : ""} ${n ? "cal-has" : ""}"
              ${inMonth && n ? `data-day="${d.getDate()}"` : "disabled"}
              aria-label="${d.toLocaleDateString("fr-FR")}${n ? `, ${n} séance(s), type ${tn.nom}` : ""}">
              <span class="cal-num">${inMonth ? d.getDate() : ""}</span>
              ${marqueProgres(list.map(r => gains.get(r.id ?? r.date)).find(g => g && g.progres))}
              ${n ? `<span class="cal-type t-${t}">${tn.court}${n > 1 ? `<span class="cal-plus">+${n - 1}</span>` : ""}</span>` : ""}
            </button>`;
          }).join("")}
          ${(() => { const ok = gs.tenue(w.key), pause = !ok && w.key <= weekKey(Date.now()) && gs.enPause(w.key);
            return `<span class="cal-week-status ${ok ? "goal-ok" : pause ? "goal-pause" : ""}"${pause ? ' title="Semaine en pause (mode vacances)" aria-label="Semaine en pause"' : ""}>
            ${ok ? icon("tick") + (bonus.has(w.key) ? `<small title="Bonus de série, en carats">+${bonus.get(w.key)}</small>` : "") : pause ? icon("sun") : `${gs.perWeek.get(w.key) || 0}/${gs.objectif(w.key)}`}
          </span>`; })()}
        </div>`).join("")}

      ${typeLegend()}
      ${disclosure("cal.legend", {
        summary: `<span class="disc-title">Ce mois</span>
          <span class="disc-meta">objectif atteint ${monthOK}/${weeks.length} semaines, ${gs.streak} d'affilée</span>`,
        what: `Chaque jour travaillé porte la <strong>couleur et l'initiale de son type de séance</strong> :
          la couleur donne la vue d'ensemble, l'initiale reste lisible même si tu distingues mal
          les couleurs. La colonne « Obj. » à droite indique si l'objectif de la semaine est atteint.`,
        detail: `<ul class="conseils">
          ${Object.entries(SESSION_TYPES).map(([k, v]) =>
            `<li>${typeChip(k)} <strong>${v.nom}</strong> : ${esc(v.desc)}</li>`).join("")}
        </ul>
        <p class="video-hint">Le type est déduit de l'intitulé de la séance, ou à défaut des muscles réellement
          travaillés. Les jours vides sont tes jours de récupération : ils comptent aussi.</p>`
      })}
    </div>
    <div id="cal-day-detail"></div>
  `;

  document.getElementById("cal-prev").addEventListener("click", () => {
    calState.m--; if (calState.m < 0) { calState.m = 11; calState.y--; }
    calSelectedDay = null; renderCalendar();
  });
  document.getElementById("cal-next").addEventListener("click", () => {
    calState.m++; if (calState.m > 11) { calState.m = 0; calState.y++; }
    calSelectedDay = null; renderCalendar();
  });
  panel.querySelectorAll(".cal-day[data-day]").forEach(btn =>
    btn.addEventListener("click", () => {
      calSelectedDay = parseInt(btn.dataset.day, 10);
      renderCalDayDetail(byDay.get(calSelectedDay) || []);
    }));

  if (calSelectedDay && byDay.has(calSelectedDay)) renderCalDayDetail(byDay.get(calSelectedDay));
}

function renderCalDayDetail(sessions) {
  document.getElementById("cal-day-detail").innerHTML = `
    <div class="card">
      <h3 class="panel-title">${new Date(sessions[0].date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</h3>
      ${sessions.map(r => `
        <div class="history-head cal-session">
          <div>
            <strong>${typeChip(sessionType(r))} ${esc(nomSeance(r.nom))}</strong>
            <p class="day-focus">${fmtClock(r.dureeMs)}, ${r.nbSeries} série${r.nbSeries > 1 ? "s" : ""}, ${fmtPoids(r.volume, true)}${r.rpe ? ", RPE " + r.rpe : ""}</p>
          </div>
          <button class="btn btn-ghost btn-sm session-open" data-id="${esc(r.id)}">Voir</button>
        </div>`).join("")}
    </div>`;
  document.querySelectorAll("#cal-day-detail .session-open").forEach(b =>
    b.addEventListener("click", () => openSessionModal(b.dataset.id)));
}

/* ---------- Service worker (PWA hors-ligne) ----------

   L'enregistrement seul ne suffisait pas. Une app ajoutée à l'écran
   d'accueil n'est pas rechargée quand on la rouvre depuis le sélecteur
   d'applications : le service worker se met à jour en silence, mais la
   page continue d'exécuter le JavaScript chargé des jours plus tôt. Une
   fonctionnalité livrée restait donc invisible, sans rien à l'écran qui
   permette de s'en apercevoir.

   Trois ajouts, tous passifs : on CHERCHE une mise à jour à l'ouverture
   et à chaque retour au premier plan ; on PRÉVIENT quand il y en a une ;
   on ne recharge JAMAIS tout seul — recharger sous le pouce de quelqu'un
   au milieu d'une série serait pire que le défaut qu'on corrige. */
function versionDuServiceWorker() {
  return new Promise(resolve => {
    const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
    if (!sw || typeof MessageChannel === "undefined") return resolve(null);
    const canal = new MessageChannel();
    const stop = setTimeout(() => resolve(null), 1500);
    canal.port1.onmessage = e => { clearTimeout(stop); resolve(e.data); };
    try { sw.postMessage({ type: "version" }, [canal.port2]); }
    catch { clearTimeout(stop); resolve(null); }
  });
}

let majAnnoncee = false;
function annonceMaj() {
  if (majAnnoncee) return;
  majAnnoncee = true;
  toast("Nouvelle version disponible. Touche ici pour recharger", 60000);
  const t = document.getElementById("toast");
  if (!t) return;
  t.classList.add("toast-action");
  t.addEventListener("click", () => location.reload(), { once: true });
}

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").then(reg => {
    const cherche = () => { try { reg.update(); } catch { /* hors ligne */ } };
    cherche();
    document.addEventListener("visibilitychange", () => { if (!document.hidden) cherche(); });
    /* Une version est téléchargée et attend : on le dit, sans l'imposer. */
    if (reg.waiting && navigator.serviceWorker.controller) annonceMaj();
    reg.addEventListener("updatefound", () => {
      const neuf = reg.installing;
      if (!neuf) return;
      neuf.addEventListener("statechange", () => {
        if (neuf.state === "installed" && navigator.serviceWorker.controller) annonceMaj();
      });
    });
  }).catch(() => { /* hors ligne / non supporté */ });

  /* Le cas le plus traître : le service worker a DÉJÀ pris la main et
     sert du neuf, pendant que cette page-ci exécute encore l'ancien
     code. Rien ne le signalait. La comparaison des deux numéros le
     révèle — c'est à ça que sert leur duplication. */
  /* Premier lancement : le worker prend la main pour la première fois (controllerchange) — ce n'est
     pas une mise à jour. On n'annonce que si la page était déjà pilotée par un worker. */
  const dejaPilotee = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (dejaPilotee) annonceMaj(); });
  window.addEventListener("load", () => setTimeout(() =>
    versionDuServiceWorker().then(v => {
      if (v && typeof APP_VERSION !== "undefined" && v !== APP_VERSION) annonceMaj();
    }), 1200));
}
