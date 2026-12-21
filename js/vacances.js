/* GymCoach — mode vacances.

   Une pause voulue (vacances, déplacement, blessure légère) ne doit pas effacer des semaines de
   régularité. Pendant le mode vacances, les semaines où l'objectif n'est pas atteint sont NEUTRES :
   elles ne prolongent pas la série, mais ne la cassent pas non plus (goalStatus, tracking.js).
   L'historique, les records et le reste des stats ne sont jamais touchés.

   Proposition automatique : dès que 2 séances prévues sont manquées (objectif de 3 par semaine →
   5 jours sans séance), l'accueil propose le mode vacances. Accepté, il démarre au lendemain de la
   dernière séance : les semaines déjà manquées sont couvertes elles aussi.
   Le mode s'arrête tout seul à la séance suivante, ou par « Je reprends ». */
const VAC_CLE = "gymcoach.vacances";              // [{ debut, fin }] ; fin = null tant que c'est en cours
const VAC_REFUS_CLE = "gymcoach.vacancesRefus";   // repère de la proposition refusée (pas de relance)
const VAC_JOUR = 86400000;

function vacancesPeriodes() {
  try {
    const l = JSON.parse(localStorage.getItem(VAC_CLE));
    if (!Array.isArray(l)) return [];
    return l.filter(p => p && Number.isFinite(p.debut) && (p.fin == null || (Number.isFinite(p.fin) && p.fin > p.debut)))
      .sort((a, b) => a.debut - b.debut);
  } catch { return []; }
}
function vacancesEnregistrer(l) {
  try { localStorage.setItem(VAC_CLE, JSON.stringify(l.slice(-60))); } catch { /* stockage indisponible */ }
}
function vacancesEnCours() {
  const l = vacancesPeriodes();
  const p = l[l.length - 1];
  return p && p.fin == null ? p : null;
}
/* Une semaine (clé = lundi local) touchée, même en partie, par une période de vacances. */
function semaineEnPause(cle, periodes = vacancesPeriodes()) {
  if (!periodes.length) return false;
  const fin = semaineSuivante(cle), maintenant = Date.now();
  return periodes.some(p => p.debut < fin && (p.fin == null ? maintenant : p.fin) > cle);
}

function debutDuJour(ts) { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); }

function vacancesActiver(debut = Date.now()) {
  const l = vacancesPeriodes().filter(p => p.fin != null);
  const d = Math.min(Date.now(), Math.max(debut, l.length ? l[l.length - 1].fin : 0));
  l.push({ debut: d, fin: null });
  vacancesEnregistrer(l);
  try { localStorage.removeItem(VAC_REFUS_CLE); } catch { /* stockage indisponible */ }
}
/* Fin du mode vacances. Une période ouverte par erreur (moins d'une heure) est simplement oubliée. */
function vacancesTerminer() {
  const l = vacancesPeriodes();
  const p = l[l.length - 1];
  if (!p || p.fin != null) return false;
  const maintenant = Date.now();
  if (maintenant - p.debut < 3600000) l.pop(); else p.fin = maintenant;
  vacancesEnregistrer(l);
  return true;
}

/* Combien de jours sans séance avant de proposer : le temps de manquer 2 séances prévues.
   Objectif 3/sem. (une séance tous les 2,3 jours) → 5 jours ; 4/sem. → 4 ; 2/sem. → 7 ; 1/sem. → 14.
   Jamais moins de 3 jours. */
function vacancesSeuilJours(objectif) {
  return Math.max(3, Math.ceil(2 * 7 / Math.max(1, objectif || 3)));
}
/* Proposition à afficher, ou null. */
function vacancesProposition() {
  if (vacancesEnCours()) return null;
  if (typeof live !== "undefined" && live && !live.endedAt) return null;     // séance en cours
  const h = getHistory();
  if (h.length < 2) return null;                                             // rien à protéger encore
  const dates = h.map(r => r.date).filter(Number.isFinite);
  if (!dates.length) return null;
  const derniere = Math.max(...dates);
  /* Des vacances terminées après la dernière séance : on compte depuis leur fin. */
  const periodes = vacancesPeriodes();
  const finVac = periodes.length ? periodes[periodes.length - 1].fin || 0 : 0;
  const repere = Math.max(derniere, finVac);
  const jours = Math.floor((Date.now() - repere) / VAC_JOUR);
  const objectif = getWeeklyGoal();
  if (jours < vacancesSeuilJours(objectif)) return null;
  let refus = null;
  try { refus = Number(localStorage.getItem(VAC_REFUS_CLE)); } catch { /* stockage indisponible */ }
  if (refus === repere) return null;                                         // déjà refusée pour cette absence
  return {
    jours, repere,
    manquees: Math.max(2, Math.floor(jours * objectif / 7)),
    debut: debutDuJour(repere) + VAC_JOUR                                   // lendemain de la dernière séance
  };
}
/* Départ possible « depuis ma dernière séance » (activation manuelle) : le lendemain de celle-ci,
   ou null si elle date d'hier ou d'aujourd'hui (autant partir d'aujourd'hui). */
function vacancesDebutDepuisDerniere() {
  let dates = [];
  try { dates = getHistory().map(r => r.date).filter(Number.isFinite); } catch { /* pas d'historique */ }
  if (!dates.length) return null;
  const debut = debutDuJour(Math.max(...dates)) + VAC_JOUR;
  return debut < debutDuJour(Date.now()) ? debut : null;
}
function vacancesRefuser(repere) {
  try { localStorage.setItem(VAC_REFUS_CLE, String(repere)); } catch { /* stockage indisponible */ }
}

const vacDate = ts => new Date(ts).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });

/* Carte de l'accueil : proposition, ou rappel que le mode est actif. Vide sinon. */
function vacancesCarteHtml(gs) {
  const enCours = vacancesEnCours();
  const serie = gs && gs.streak ? `Ta série de ${gs.streak} semaine${gs.streak > 1 ? "s" : ""}` : "Ta série";
  if (enCours) return `
    <div class="card vac-carte vac-actif" role="status">
      <span class="vac-ic">${icon("sun")}</span>
      <div class="vac-txt">
        <p class="vac-titre">Mode vacances</p>
        <p class="vac-sous">Depuis le ${vacDate(enCours.debut)}. ${serie} est gardée au chaud.</p>
      </div>
      <button class="btn btn-primary btn-sm" id="vac-fin" type="button">Je reprends</button>
    </div>`;
  const p = vacancesProposition();
  if (!p) return "";
  /* La série que le mode vacances garderait (il couvre aussi les semaines déjà manquées). */
  let garde = 0;
  try { garde = goalStatus([...vacancesPeriodes(), { debut: p.debut, fin: null }]).streak; } catch { /* données absentes */ }
  const promesse = garde ? `Ta série de ${garde} semaine${garde > 1 ? "s" : ""} est conservée.` : "Tes stats restent intactes.";
  return `
    <div class="card vac-carte vac-propose" role="region" aria-label="Proposition du mode vacances">
      <span class="vac-ic">${icon("sun")}</span>
      <div class="vac-txt">
        <p class="vac-titre">${p.jours} jours sans séance</p>
        <p class="vac-sous">Environ ${p.manquees} séances manquées. En pause ? ${promesse}</p>
      </div>
      <div class="vac-actions">
        <button class="btn btn-primary btn-sm" id="vac-oui" type="button" data-debut="${p.debut}">${vacPremium() ? "" : icon("gem") + " "}Mode vacances</button>
        <button class="btn btn-ghost btn-sm" id="vac-non" type="button" data-repere="${p.repere}" aria-label="Non merci, ne plus proposer pour cette absence">Non</button>
      </div>
    </div>`;
}
function vacancesRafraichir() {
  if (typeof renderHome === "function") renderHome();
  if (typeof renderDashboard === "function" && document.getElementById("view-suivi")?.classList.contains("active")) renderDashboard();
}
/* Marche / arrêt avec message et mise à jour des écrans (accueil, réglages, menu « + »). */
const vacPremium = () => typeof estPremium !== "function" || estPremium();
function vacancesDemarrer(debut) {
  if (typeof premiumPour === "function" && !premiumPour("vacances")) return;     // réservé au premium
  vacancesActiver(debut);
  toast("Mode vacances activé : ta série est conservée. Il s'arrête à ta prochaine séance.");
  vacancesRafraichir();
}
function vacancesArreter() {
  if (!vacancesTerminer()) return;
  toast("Bon retour ! La série repart d'où tu l'avais laissée.");
  vacancesRafraichir();
}
function vacancesLier(racine = document) {
  racine.querySelector("#vac-oui")?.addEventListener("click", e => vacancesDemarrer(+e.currentTarget.dataset.debut));
  racine.querySelector("#vac-non")?.addEventListener("click", e => {
    vacancesRefuser(+e.currentTarget.dataset.repere);
    vacancesRafraichir();
  });
  racine.querySelector("#vac-fin")?.addEventListener("click", vacancesArreter);
}
/* Une séance qui démarre met fin aux vacances. */
function vacancesRetour() {
  if (!vacancesEnCours()) return;
  vacancesTerminer();
  toast("Bon retour ! Mode vacances terminé, ta série repart.");
  if (typeof renderHome === "function") setTimeout(renderHome, 0);   // la carte « Mode vacances » disparaît
}
