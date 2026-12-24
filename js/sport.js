/* Carat — une séance remplacée par un autre sport.

   Un match de foot a déjà fait travailler les jambes : la séance prévue peut sauter sans casser la semaine. Le sport
   entre dans l'historique comme une séance sans exercices :
     { sport, nom, groupes : muscles travaillés, dureeMs, remplace : numéro de la séance sautée, remplaceTitre }
   Il compte donc pour l'objectif de la semaine, la série et la pierre, et la récupération des muscles en tient compte.
   Les records et le volume, eux, ne bougent pas. Le supprimer de l'historique remet la séance à faire. */
const JAMBES = ["quadriceps", "ischios-fessiers", "mollets"];
const SPORTS = [
  ["football", "Football", JAMBES], ["course", "Course", JAMBES], ["velo", "Vélo", JAMBES],
  ["natation", "Natation", ["dos", "epaules", "pectoraux", "abdos"]], ["escalade", "Escalade", ["dos", "biceps", "abdos"]],
  ["raquette", "Tennis / Padel", ["epaules", "quadriceps", "mollets", "abdos"]], ["basket", "Basket / Hand", [...JAMBES, "epaules"]],
  ["combat", "Sport de combat", ["epaules", "dos", "abdos", "quadriceps"]], ["rugby", "Rugby", ["quadriceps", "ischios-fessiers", "dos", "epaules", "pectoraux"]],
  ["aviron", "Aviron", ["dos", "biceps", "abdos", "quadriceps", "ischios-fessiers"]], ["randonnee", "Randonnée", JAMBES],
  ["ski", "Ski", ["quadriceps", "ischios-fessiers", "abdos"]], ["danse", "Danse", [...JAMBES, "abdos"]], ["yoga", "Yoga / Pilates", ["abdos", "lombaires"]],
  ["autre", "Autre", []]];
const SPORT_DUREES = [30, 45, 60, 90, 120];

/* Où en est le programme : la séance qui suit la dernière faite, en sautant celles qu'un sport a déjà remplacées.
   Un sport peut remplacer une séance plus loin dans la semaine : elle est sautée quand son tour arrive. */
function programmePosition(days, h = getHistory()) {
  const n = days.length, sautees = new Set(), num = r => { const m = r.sport ? null : /^Séance (\d+)/.exec(r.nom || ""); return m ? parseInt(m[1], 10) : null; };
  let i = 0;
  for (let k = h.length - 1; k >= 0; k--) {                                   // l'historique va du plus récent au plus ancien
    const r = h[k], x = num(r);
    if (x) { sautees.delete((x - 1) % n); i = x % n; }
    else if (r.sport && r.remplace && days[r.remplace - 1]?.titre === r.remplaceTitre) sautees.add(r.remplace - 1);   // titre : le programme a pu changer
    while (sautees.delete(i)) i = (i + 1) % n;
  }
  return i;
}

/* Part des séries d'une séance qui visent les muscles déjà travaillés par le sport. */
function sportCouvre(day, groupes) {
  let total = 0, vus = 0;
  for (const l of day.exercices) { const s = Number(l.series) || 1; total += s; if (groupes.includes(l.exercice.groupe)) vus += s; }
  return total ? vus / total : 0;
}
/* La séance à proposer : parmi celles qui restent cette semaine, la plus proche du sport ; à égalité, la prochaine. */
function sportSeanceProposee(prog, groupes) {
  const n = prog.program.days.length, gs = goalStatus(), reste = Math.min(n, Math.max(1, gs.objectif(weekKey(Date.now())) - gs.doneThisWeek));
  let mieux = prog.index, score = sportCouvre(prog.day, groupes);
  for (let k = 1; k < reste; k++) { const i = (prog.index + k) % n, s = sportCouvre(prog.program.days[i], groupes); if (s > score + .01) { mieux = i; score = s; } }
  return mieux;
}
const sportGroupes = gs => gs.map(g => LABELS.groupes[g]).join(", ");

function ouvrirSport() {
  const box = document.getElementById("modal-content"), prog = nextProgramDay(), dernier = getHistory().find(r => r.sport);
  const e = { sport: null, nom: "", groupes: [], jour: 0, duree: 60, seance: prog ? prog.index : null, choisie: false };
  const choisir = (id, groupes) => { e.sport = id; e.groupes = [...groupes]; if (prog && !e.choisie) e.seance = sportSeanceProposee(prog, e.groupes); };
  if (dernier && SPORTS.some(s => s[0] === dernier.sport)) { choisir(dernier.sport, dernier.groupes || []); if (dernier.sport === "autre") e.nom = dernier.nom; }   // on refait souvent le même
  const puce = (attr, on, txt) => `<button type="button" class="chip ${on ? "active" : ""}" ${attr} aria-pressed="${on}">${txt}</button>`;
  const jourTxt = j => j === 0 ? "Aujourd'hui" : j === 1 ? "Hier" : new Date(Date.now() - j * 86400000).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric" });
  const dessiner = () => {
    const j = prog && prog.program.days[e.seance], oublies = j ? [...new Set(j.exercices.map(l => l.exercice.groupe))].filter(g => !e.groupes.includes(g)) : [];
    box.innerHTML = `
      <div class="modal-header"><div><h2>J'ai fait un autre sport</h2>
        <p class="day-focus">${prog ? "Il remplace une séance" : "Il compte comme une séance"} : ta semaine reste tenue.</p></div></div>
      <div class="sport-form">
        <div role="group" aria-label="Sport" class="sport-puces">${SPORTS.map(([id, nom]) => puce(`data-sp="${id}"`, e.sport === id, nom)).join("")}</div>
        ${e.sport === "autre" ? `<input type="text" id="sport-nom" maxlength="30" placeholder="Quel sport ?" aria-label="Nom du sport" value="${esc(e.nom)}">` : ""}
        ${e.sport ? `
        <p class="chrono-label">Muscles travaillés</p>
        <div role="group" aria-label="Muscles travaillés" class="sport-puces">${Object.entries(LABELS.groupes).map(([g, nom]) => puce(`data-spg="${g}"`, e.groupes.includes(g), nom)).join("")}</div>
        <div class="sport-ligne">
          <label class="chrono-label">Quand<select id="sport-jour">${[0, 1, 2, 3, 4, 5, 6].map(d => `<option value="${d}" ${d === e.jour ? "selected" : ""}>${jourTxt(d)}</option>`).join("")}</select></label>
          <label class="chrono-label">Durée<select id="sport-duree">${SPORT_DUREES.map(d => `<option value="${d}" ${d === e.duree ? "selected" : ""}>${d < 60 ? d + " min" : fmtHeures(d)}</option>`).join("")}</select></label>
        </div>
        ${prog ? `<label class="chrono-label">À la place de<select id="sport-seance">${prog.program.days.map((d, i) => `<option value="${i}" ${i === e.seance ? "selected" : ""}>Séance ${d.numero} — ${esc(d.titre)}${i === prog.index ? " (prochaine)" : ""}</option>`).join("")}</select></label>
          ${e.groupes.length && oublies.length ? `<p class="set-sub">Pas travaillé par ce sport : ${sportGroupes(oublies)}.</p>` : ""}` : ""}
        <button type="button" class="btn btn-primary btn-lg" id="sport-ok" ${e.groupes.length ? "" : "disabled"}>${j ? `Remplacer la séance ${j.numero}` : "Ajouter"}</button>` : ""}
      </div>`;
    const $ = s => box.querySelector(s);
    box.querySelectorAll("[data-sp]").forEach(b => b.addEventListener("click", () => { choisir(b.dataset.sp, SPORTS.find(s => s[0] === b.dataset.sp)[2]); redessiner(`[data-sp="${b.dataset.sp}"]`); }));
    box.querySelectorAll("[data-spg]").forEach(b => b.addEventListener("click", () => {
      const g = b.dataset.spg; e.groupes = e.groupes.includes(g) ? e.groupes.filter(x => x !== g) : [...e.groupes, g];
      if (prog && !e.choisie) e.seance = sportSeanceProposee(prog, e.groupes);
      redessiner(`[data-spg="${g}"]`);
    }));
    $("#sport-nom")?.addEventListener("input", x => { e.nom = x.target.value; });
    $("#sport-jour")?.addEventListener("change", x => { e.jour = +x.target.value; });
    $("#sport-duree")?.addEventListener("change", x => { e.duree = +x.target.value; });
    $("#sport-seance")?.addEventListener("change", x => { e.seance = +x.target.value; e.choisie = true; redessiner("#sport-seance"); });
    $("#sport-ok")?.addEventListener("click", () => { sportEnregistrer(e, prog); });
  };
  const redessiner = cible => { const s = box.closest(".sheet-scroll"), y = s ? s.scrollTop : 0; dessiner(); if (s) s.scrollTop = y; box.querySelector(cible)?.focus({ preventScroll: true }); };
  dessiner(); openSheet();
}
const fmtHeures = min => `${Math.floor(min / 60)} h${min % 60 ? " " + min % 60 : ""}`;

function sportEnregistrer(e, prog) {
  const d = new Date(); d.setDate(d.getDate() - e.jour);                      // même heure, le jour choisi (le changement d'heure ne décale rien)
  const j = prog && prog.program.days[e.seance];
  const r = { id: "sport-" + Date.now(), sport: e.sport, nom: e.sport === "autre" ? e.nom.trim() || "Autre sport" : SPORTS.find(s => s[0] === e.sport)[1], date: d.getTime(),
    dureeMs: e.duree * 60000, reposMs: 0, nbSeries: 0, volume: 0, exercises: [], groupes: e.groupes, remplace: j ? j.numero : null, remplaceTitre: j ? j.titre : null };
  setHistory([r, ...getHistory()].sort((a, b) => b.date - a.date));
  const p = pierreSeance(r), suite = nextProgramDay();
  closeSheet();
  toast(`${r.nom} compté${p ? `, +${enCarats(p.carats)}` : ""}.${suite ? ` Prochaine : séance ${suite.day.numero}, ${suite.day.titre}.` : ""}`);
  sportRafraichir();
}
function sportRafraichir() {
  renderHome(); renderProgramDayButtons();
  if (document.getElementById("view-suivi")?.classList.contains("active")) renderSuivi();
}

/* Détail d'un sport dans l'historique : rien à modifier ni à rejouer, on peut seulement le retirer. */
function sportDetailHtml(r) {
  const g = caratsParSeance().get(r.id);
  return `<h2 class="display-sm">${esc(r.nom)}</h2>
    <p class="program-meta">${new Date(r.date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · ${fmtClock(r.dureeMs)}</p>
    <p class="program-meta">Muscles travaillés : ${sportGroupes(r.groupes || [])}</p>
    ${r.remplace ? `<p class="program-meta">À la place de : séance ${r.remplace} — ${esc(r.remplaceTitre || "")}</p>` : ""}
    ${g ? `<p class="program-meta">+${enCarats(g.carats)} (${detailGain(g)})</p>` : ""}
    <div class="program-actions"><button class="btn btn-danger-ghost" id="sm-del">Supprimer</button></div>`;
}
