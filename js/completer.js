/* =========================================================
   Ciselé — compléter l'app
   La liste de ce qu'il reste à renseigner pour que tout serve : une carte sur l'accueil et une fenêtre. Le prénom et le
   poids se tapent directement dedans ; le reste mène au bon écran. Une ligne remplie se coche toute seule.
   La carte s'en va quand tout est fait, ou avec « Ne plus afficher ».
   `gymcoach.completer` : { vu: fenêtre déjà ouverte seule, non: carte masquée }
   ========================================================= */
const COMPLETER_CLE = "gymcoach.completer";
const completerEtat = () => { const o = loadJSON(COMPLETER_CLE, null); return o && typeof o === "object" ? o : {}; };
const COMPLETER = [
  { id: "programme", ic: "target", nom: "Ton programme", quoi: "Tes séances, prêtes à lancer", fait: () => !!loadJSON(STORAGE_KEYS.program, null), va: () => { closeSheet(); ouvrirParcours(PARCOURS_PREMIERE_QUESTION); } },
  { id: "semaines", ic: "trend", nom: "Ta progression", quoi: "Quand monter un poids, quand lever le pied", fait: () => cycleEtat().suivi !== null, va: () => ouvrirCycle() },
  { id: "prenom", ic: "message", nom: "Ton prénom", quoi: "Pour l'accueil", champ: { type: "text", ph: "Ton prénom", max: 30 }, fait: () => { const p = (loadJSON(STORAGE_KEYS.profil, null) || {}).prenom; return !!p && p !== "Champion"; },
    ecrit: v => { const t = v.trim().slice(0, 30); if (!t) return "Écris ton prénom."; saveJSON(STORAGE_KEYS.profil, { ...(loadJSON(STORAGE_KEYS.profil, null) || {}), prenom: t }); } },
  { id: "poids", ic: "scale", nom: "Ton poids", quoi: "Pour suivre son évolution et tes calories", champ: { type: "number", ph: "Poids", unite: () => uPoids() }, fait: () => loadJSON(STORAGE_KEYS.weights, []).length > 0,
    ecrit: v => { const kg = versKg(parseFloat(v.replace(",", "."))); if (!(kg >= 20 && kg <= 300)) return "Vérifie ce poids."; saveJSON(STORAGE_KEYS.weights, [...loadJSON(STORAGE_KEYS.weights, []), { date: Date.now(), kg }].sort((a, b) => a.date - b.date)); renderDashboard(); renderNutrition(); } },
  { id: "nutrition", ic: "apple", nom: "Tes calories", quoi: "Âge et taille, et le calcul se fait", fait: () => !!(loadJSON(STORAGE_KEYS.nutrition, null) || {}).age, va: () => { closeSheet(); activateView("nutrition"); } },
  { id: "seance", ic: "timer", nom: "Ta première séance", quoi: "Elle remplit ton suivi et taille ta pierre", fait: () => getHistory().length > 0, va: () => { closeSheet(); activateView("seance"); } }
];
const completerFaits = () => COMPLETER.filter(x => x.fait()).length;

/* Pendant le dessin de l'exemple, les données lues sont fausses : on regarde les vraies. */
function completerCarteHtml(exemple) {
  if (exemple) { const d = exempleDonnees; exempleDonnees = null; try { return completerCarteHtml(false); } finally { exempleDonnees = d; } }
  const n = completerFaits(); if (n === COMPLETER.length || completerEtat().non) return "";
  const suite = COMPLETER.find(x => !x.fait());
  return `<button type="button" class="card cp-carte" data-cp="ouvrir"><span class="cp-rond" style="--p:${(n / COMPLETER.length).toFixed(3)}"><b>${n}/${COMPLETER.length}</b></span>
    <span class="cp-txt"><strong>Complète ton app</strong><span>Ensuite : ${suite.nom.toLowerCase()}</span></span>${icon("chevron-right")}</button>`;
}
function completerFenetre() {
  const n = completerFaits(), fini = n === COMPLETER.length;
  document.getElementById("modal-content").innerHTML = `<div class="modal-header"><div><h2>${fini ? "Tout est rempli" : "Complète ton app"}</h2>
      <p class="day-focus">${fini ? "Ciselé a tout ce qu'il lui faut. Bonne séance." : `${n} sur ${COMPLETER.length}. Chaque ligne débloque une partie de l'app, dans l'ordre que tu veux.`}</p></div></div>
    <div class="cp-barre" role="progressbar" aria-valuemin="0" aria-valuemax="${COMPLETER.length}" aria-valuenow="${n}" aria-label="App complétée"><i style="transform:scaleX(${n / COMPLETER.length})"></i></div>
    <ul class="cp-liste">${COMPLETER.map(x => { const ok = x.fait(), tete = `<span class="pg-ic">${icon(ok ? "tick" : x.ic)}</span><span class="cp-txt"><strong>${x.nom}</strong><span>${ok ? "C'est fait" : x.quoi}</span></span>`;
      return `<li class="${ok ? "fait" : ""}">${ok ? `<div class="cp-ligne">${tete}</div>`
        : x.champ ? `<form class="cp-ligne cp-form" data-cpf="${x.id}">${tete}<span class="cp-saisie"><input ${x.champ.type === "number" ? 'type="text" inputmode="decimal"' : `type="text" autocomplete="given-name" maxlength="${x.champ.max}"`} placeholder="${x.champ.ph}" aria-label="${x.nom}">${x.champ.unite ? `<i>${x.champ.unite()}</i>` : ""}<button type="submit" class="btn btn-primary btn-sm">OK</button></span><span class="cp-err" role="status"></span></form>`
        : `<button type="button" class="cp-ligne" data-cpv="${x.id}">${tete}${icon("chevron-right")}</button>`}</li>`; }).join("")}</ul>
    ${fini || completerEtat().non ? "" : `<button type="button" class="btn btn-ghost btn-sm cp-non" data-cp="non">Ne plus afficher sur l'accueil</button>`}`;
}
function ouvrirCompleter() { completerFenetre(); openSheet(); applySheetSnap("full"); saveJSON(COMPLETER_CLE, { ...completerEtat(), vu: true }); }

document.addEventListener("click", e => { if (e.target.closest && e.target.closest('[data-cp="ouvrir"]')) ouvrirCompleter(); });
document.getElementById("modal-content").addEventListener("click", e => {
  const v = e.target.closest("[data-cpv]"); if (v) { COMPLETER.find(x => x.id === v.dataset.cpv).va(); return; }
  if (e.target.closest('[data-cp="non"]')) { saveJSON(COMPLETER_CLE, { vu: true, non: true }); closeSheet(); renderHome(); toast("Tu la retrouves dans les réglages.", 3000); }
});
document.getElementById("modal-content").addEventListener("submit", e => {
  const f = e.target.closest("[data-cpf]"); if (!f) return;
  e.preventDefault();
  const pb = COMPLETER.find(x => x.id === f.dataset.cpf).ecrit(f.querySelector("input").value);
  if (pb) { f.querySelector(".cp-err").textContent = pb; refuse(f.querySelector("button")); return; }
  haptique("succes"); completerFenetre(); renderHome();
  document.querySelector("#modal-content .cp-ligne:is(button), #modal-content .cp-form input")?.focus({ preventScroll: true });
});

/* Elle s'ouvre seule une fois, pour quelqu'un qui n'a encore rien fait : tout de suite s'il a passé les questions,
   sinon au lancement d'après, pour ne pas suivre la fenêtre des semaines (js/cycle.js). */
const completerApres = cycleEtat().vu || cycleEtat().suivi !== null;
function completerProposer(essais = 25) {
  if (completerEtat().vu || completerEtat().non || essais <= 0 || getHistory().length || (typeof live !== "undefined" && live)) return;
  if (loadJSON(STORAGE_KEYS.program, null) && !completerApres) return;
  const cache = id => { const x = document.getElementById(id); return !x || x.classList.contains("hidden"); };
  if (document.getElementById("intro") || !cache("parcours") || !cache("modal") || !cache("builder") || document.hidden || partageRecu) { setTimeout(() => completerProposer(essais - 1), 1000); return; }
  if (!document.getElementById("view-accueil").classList.contains("active")) return;
  if (completerFaits() < COMPLETER.length) ouvrirCompleter();
}
window.addEventListener("load", () => setTimeout(completerProposer, 1500));
