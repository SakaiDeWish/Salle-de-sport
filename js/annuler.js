/* =========================================================
   Cisele : défaire plutôt que demander.
   annulable() : l'action est déjà faite, un bouton « Annuler » reste six secondes.
   demande()   : pour les rares actions sans retour (restaurer, abandonner une séance).
                 La question se pose en bas, sous le pouce, et rien d'autre ne se bloque.
   Un seul bandeau à la fois : en poser un autre rend le précédent définitif.
   Chargé après ui.js, avant tout ce qui supprime.
   ========================================================= */
const BAS_MS = 6000;
const basEl = document.createElement("div");
basEl.id = "bas"; basEl.className = "bas"; basEl.setAttribute("role", "status");
document.body.appendChild(basEl);
let basRep = null, basMin = 0, basReste = 0, basT0 = 0;

/* La réponse est donnée AVANT la fermeture visuelle : un second appui sur le bouton ne la redonne pas. */
function basFerme(v = false) {
  clearTimeout(basMin); basEl.classList.remove("on"); basEl.inert = true;
  const r = basRep; basRep = null; if (r) r(v);
}
function basPose(texte, boutons, question, repondre) {
  basFerme(false);
  document.querySelectorAll("#toast, #op-toast").forEach(t => t.classList.remove("on"));
  basEl.className = "bas" + (question ? " question" : "");
  basEl.setAttribute("role", question ? "alertdialog" : "status");
  if (question) basEl.setAttribute("aria-labelledby", "bas-texte"); else basEl.removeAttribute("aria-labelledby");
  basEl.innerHTML = `<p id="bas-texte"></p><div class="bas-act">${boutons}</div>`;
  basEl.firstChild.textContent = texte.replace(/« /g, "«\u00a0").replace(/ ([?!:;»])/g, "\u00a0$1");      // jamais un « ? » seul à la ligne
  basEl.inert = false; basRep = repondre;
  basEl.offsetWidth; basEl.classList.add("on");                                     // deux temps : l'entrée se joue
}
const basRetenu = () => basEl.matches(":hover") && matchMedia("(hover: hover)").matches || !!basEl.querySelector(":focus-visible");
function basAttend(ms) { clearTimeout(basMin); basT0 = Date.now(); basReste = ms; basMin = setTimeout(() => basRetenu() ? basAttend(1500) : basFerme(false), ms); }

/* `defaire` remet tout en place. Le texte dit ce qui vient d'être fait. */
function annulable(texte, defaire, mot = "Annuler") {
  const perdu = !document.activeElement || document.activeElement === document.body;
  basPose(texte, `<button type="button" class="bas-b" data-bas="1">${mot}</button>`, false, v => { if (v) { if (typeof haptique === "function") haptique("selection"); defaire(); } });
  basAttend(BAS_MS);
  if (perdu) basEl.querySelector("button").focus({ preventScroll: true });           // ce qu'on touchait a disparu : le clavier et VoiceOver repartent d'ici
}
/* Promesse : vrai si on a confirmé. `perte` : la réponse efface quelque chose pour de bon. Toucher ailleurs, Échap ou glisser vers le bas veulent dire non. */
function demande(texte, { oui = "Continuer", non = "Garder", perte = false } = {}) {
  const retour = document.activeElement;
  return new Promise(ok => {
    basPose(texte, `<button type="button" class="bas-b" data-bas="0">${non}</button><button type="button" class="bas-b oui${perte ? " perte" : ""}" data-bas="1">${oui}</button>`, true,
      v => { if (retour && retour.isConnected && basEl.contains(document.activeElement)) retour.focus({ preventScroll: true }); ok(v); });
    basEl.querySelector("button").focus({ preventScroll: true });
  });
}
basEl.addEventListener("click", e => { const b = e.target.closest("[data-bas]"); if (b) basFerme(b.dataset.bas === "1"); });
document.addEventListener("pointerdown", e => { if (basRep && basEl.classList.contains("question") && !basEl.contains(e.target)) basFerme(false); }, true);
document.addEventListener("keydown", e => { if (e.key !== "Escape" || !basRep) return; e.stopPropagation(); e.preventDefault(); basFerme(false); }, true);
window.addEventListener("load", () => {
  if (typeof feuilleGlisser === "function") feuilleGlisser(basEl, () => basFerme(false));
  /* Un message laissé juste avant un rechargement (restauration de sauvegarde). */
  try { const m = sessionStorage.getItem("gymcoach.message"); if (m) { sessionStorage.removeItem("gymcoach.message"); toast(m, 9000); } } catch { /* stockage indisponible */ }
});
