/* =========================================================
   Ciselé — signaler un bug
   Les erreurs de l'app sont notées sur l'appareil (les 10 dernières). Le message, lui, ne part que si la personne
   l'envoie, et elle voit avant tout ce qu'il contient : ni nom, ni séances, ni charges.
   SIGNAL_MAIL : l'adresse qui reçoit. Vide, le menu de partage du téléphone laisse choisir où l'envoyer.
   Chargé tout de suite après coffre.js, pour noter aussi les erreurs du démarrage.
   ========================================================= */
/* BUGS_URL : l'adresse du serveur (bugs-worker/README.md), ex. "https://carat-bugs.TON-COMPTE.workers.dev". Vide, rien n'est envoyé à un serveur. */
const BUGS_URL = "", SIGNAL_MAIL = "crescit.apps@gmail.com", SIGNAL_CLE = "gymcoach.erreurs";
const signalLire = () => { try { const l = JSON.parse(localStorage.getItem(SIGNAL_CLE)); return Array.isArray(l) ? l.filter(e => e && typeof e.m === "string") : []; } catch { return []; } };
function signalNote(m, ou) {
  try {
    m = String(m || "").slice(0, 200); if (!m || /ResizeObserver loop|^Script error/.test(m)) return;
    const l = signalLire(), d = l.at(-1), v = typeof APP_VERSION === "string" ? APP_VERSION : "";
    if (d && d.m === m && d.o === ou) { d.n = (d.n || 1) + 1; d.t = Date.now(); if (d.n > 99) return; } else l.push({ t: Date.now(), m, o: ou, v });
    localStorage.setItem(SIGNAL_CLE, JSON.stringify(l.slice(-10)));
  } catch { /* stockage plein ou refusé : tant pis pour la note */ }
}
const signalLieu = (f, l) => String(f || "").split("?")[0].split("#")[0].split("/").pop().slice(0, 40) + (l ? ":" + l : "");
window.addEventListener("error", e => { if (e.message) signalNote(e.message, signalLieu(e.filename, e.lineno)); });
window.addEventListener("unhandledrejection", e => { const r = e.reason; if (r && r.name === "AbortError") return; signalNote(r && r.message || r, signalLieu((/([\w-]+\.js)[^:]*:(\d+)/.exec(r && r.stack || "") || []).slice(1).join(":"))); });

const SIGNAL_ECRANS = ["Accueil", "Séance", "Plein écran", "Programme", "Suivi", "Bibliothèque", "Réglages", "Ailleurs"];
let signalBrouillon = { texte: "", ecran: "" };

function signalInfos() {
  const u = navigator.userAgent, ios = /(?:iPhone )?OS (\d+)[_.](\d+)/.exec(u), lignes = [
    `Version : ${APP_VERSION}${Natif.estNatif() ? " (app)" : navigator.standalone || matchMedia("(display-mode: standalone)").matches ? " (écran d'accueil)" : " (navigateur)"}`,
    `Appareil : ${/iPhone|iPad/.test(u) ? RegExp.lastMatch + (ios ? ` iOS ${ios[1]}.${ios[2]}` : "") : /Android [\d.]+/.test(u) ? RegExp.lastMatch : "ordinateur"}, écran ${innerWidth} × ${innerHeight}`,
    `Thème : ${THEME_NOMS[currentTheme()]}${matchMedia("(prefers-reduced-motion: reduce)").matches ? ", animations réduites" : ""}${typeof live !== "undefined" && live ? ", séance en cours" : ""}`];
  const err = signalLire().slice(-5).reverse();
  if (err.length) lignes.push("Erreurs notées :", ...err.map(e => `- ${new Date(e.t).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} ${e.v || ""} ${e.o || ""} ${e.m}${e.n > 1 ? ` (${e.n} fois)` : ""}`));
  return lignes.join("\n");
}
const signalMessage = () => `Où : ${signalBrouillon.ecran}\n\n${signalBrouillon.texte.trim()}\n\n---\n${signalInfos()}`;

/* ---------- Dictée ----------
   Dans un navigateur qui sait écouter : le bouton démarre et arrête. Dans l'app posée sur l'écran d'accueil d'un iPhone et
   dans l'app native, seule la dictée du clavier est fiable : le bouton ouvre le clavier et montre où est le micro. */
let signalVoix = null;
const signalEcoute = () => { const R = window.SpeechRecognition || window.webkitSpeechRecognition; return R && !navigator.standalone && !Natif.estNatif() ? R : null; };
function signalDit(t) { const el = document.getElementById("sg-etat"); if (el) el.textContent = t; }
function signalStop() { const v = signalVoix; signalVoix = null; if (v) try { v.stop(); } catch { /* déjà arrêtée */ } signalBoutonVoix(); }
function signalBoutonVoix() { const b = document.getElementById("sg-dicter"); if (!b) return; b.setAttribute("aria-pressed", String(!!signalVoix)); b.innerHTML = signalVoix ? `${icon("pause")} Arrêter` : `${icon("mic")} Dicter`; }
function signalClavier() { document.getElementById("sg-texte").focus(); signalDit("Touche le micro de ton clavier, puis parle."); }
function signalDicter() {
  if (signalVoix) { signalStop(); signalDit(""); return; }
  const R = signalEcoute(), z = document.getElementById("sg-texte"); if (!R) { signalClavier(); return; }
  const v = new R(), debut = z.value.trim() ? z.value.trim() + " " : "";
  v.lang = "fr-FR"; v.continuous = true; v.interimResults = true;
  v.onresult = e => {
    if (signalVoix !== v || !z.isConnected) { try { v.abort(); } catch { /* rien */ } return; }
    z.value = (debut + Array.from(e.results, r => r[0].transcript.trim()).join(" ")).slice(0, 1500); signalBrouillon.texte = z.value;
  };
  v.onerror = e => { if (signalVoix !== v) return; signalVoix = null; signalBoutonVoix(); signalDit(e.error === "no-speech" ? "Je n'ai rien entendu. Réessaie." : e.error === "network" ? "La dictée demande une connexion." : "Micro refusé. Touche le champ, puis le micro de ton clavier."); };
  v.onend = () => { if (signalVoix !== v) return; signalVoix = null; signalBoutonVoix(); signalDit(""); };
  try { v.start(); signalVoix = v; signalBoutonVoix(); signalDit("Je t'écoute…"); } catch { signalClavier(); }
}
new MutationObserver(() => { if (signalVoix && !document.getElementById("modal").classList.contains("sheet-in")) signalStop(); }).observe(document.getElementById("modal"), { attributes: true, attributeFilter: ["class"] });

function ouvrirSignaler() {
  /* L'écran où on se trouvait, deviné ; il se corrige. */
  const v = document.querySelector(".view.active"), devine = { "view-accueil": "Accueil", "view-seance": "Séance", "view-programme": "Programme", "view-suivi": "Suivi", "view-bibliotheque": "Bibliothèque" }[v && v.id] || "Ailleurs";
  if (signalBrouillon.parti) signalBrouillon = { texte: "", ecran: "" };                   // le précédent est parti : on repart à neuf
  if (!signalBrouillon.texte) signalBrouillon.ecran = devine;
  document.getElementById("modal-content").innerHTML = `<div class="modal-header"><div><h2 data-sgt>Signaler un bug</h2>
      <p class="day-focus">Dis ce que tu faisais, et ce qui s'est passé à la place.</p></div></div>
    <label class="sg-champ">Où ?<select id="sg-ecran">${SIGNAL_ECRANS.map(e => `<option${e === signalBrouillon.ecran ? " selected" : ""}>${e}</option>`).join("")}</select></label>
    <div class="sg-tete"><label for="sg-texte">Que s'est-il passé ?</label><button type="button" class="btn btn-ghost btn-sm" id="sg-dicter" data-sgd aria-pressed="false">${icon("mic")} Dicter</button></div>
    <div class="sg-champ"><textarea id="sg-texte" rows="5" maxlength="1500" placeholder="Ex. : je valide ma 3e série, le chrono ne démarre pas.">${esc(signalBrouillon.texte)}</textarea></div>
    <p class="part-etat" id="sg-etat" role="status"></p>
    <details class="part-jour sg-joint"><summary><strong>Ce qui sera joint</strong>${icon("chevron-down")}</summary><pre>${esc(signalInfos())}</pre></details>
    <div class="cy-fin"><button type="button" class="btn btn-primary part-large" data-sg="envoyer">${icon("message")} Envoyer</button>
      <button type="button" class="btn btn-ghost" data-sg="copier">Copier le message</button></div>
    <p class="cy-note">${SIGNAL_MAIL && !BUGS_URL ? "Ton app de mail s'ouvre avec le message déjà écrit. Tes séances n'y sont pas, mais ton adresse e-mail sera visible, comme dans tout mail." : "Rien d'autre ne part : ni ton nom, ni tes séances."} Tu peux ajouter une capture d'écran.</p>`;
  openSheet(); applySheetSnap("full");
}
document.getElementById("modal-content").addEventListener("input", e => { if (e.target.id !== "sg-texte") return; signalBrouillon.texte = e.target.value; signalBrouillon.parti = false; document.getElementById("sg-etat").textContent = ""; });
document.getElementById("modal-content").addEventListener("change", e => { if (e.target.id === "sg-ecran") signalBrouillon.ecran = e.target.value; });
document.getElementById("modal-content").addEventListener("click", async e => {
  if (e.target.closest("[data-sgd]")) { signalDicter(); return; }
  const x = e.target.closest("[data-sg]"); if (!x) return;
  signalStop();
  if (!signalBrouillon.texte.trim()) { document.getElementById("sg-etat").textContent = "Écris d'abord quelques mots sur ce qui s'est passé."; document.getElementById("sg-texte").focus(); return; }
  if (x.dataset.sg === "envoyer" && BUGS_URL) {
    const dit = m => { const z = document.getElementById("sg-etat"); if (z) z.textContent = m; }; x.disabled = true; dit("Envoi…");
    try {
      const r = await fetch(BUGS_URL + "/bug", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ecran: signalBrouillon.ecran, texte: signalBrouillon.texte.trim(), infos: signalInfos(), version: APP_VERSION }) });
      if (r.ok) { signalFini(); toast("Merci, c'est envoyé.", 3000); return; }
      dit(r.status === 429 ? "Trop de messages d'un coup. Réessaie dans une heure." : "L'envoi n'a pas marché. Réessaie, ou copie le message.");
    } catch { dit("Pas de connexion. Ton message est gardé, réessaie plus tard."); }
    x.disabled = false; return;
  }
  const t = signalMessage(), titre = `Bug Ciselé ${APP_VERSION}`;
  if (x.dataset.sg === "copier") { if (await partageCopier(titre + "\n" + t, "Message copié.")) signalFini(); return; }
  if (SIGNAL_MAIL) { signalMail(titre, t); return; }
  const r = await Natif.partagerLien({ title: titre, text: titre + "\n" + t });
  if (r === null ? await partageCopier(titre + "\n" + t, "Message copié. Colle-le où tu veux l'envoyer.") : r) signalFini();
});
/* Le mail s'ouvre dans une autre app, et rien ne dit s'il est vraiment parti : le texte reste là tant que la fenêtre est ouverte. */
function signalOuvre(u) { location.href = u; }
function signalMail(titre, t) {
  const quitte = () => { if (!document.hidden) return; clearTimeout(rien); document.removeEventListener("visibilitychange", quitte); signalBrouillon.parti = true; signalDit("Si ton mail est parti, tu peux fermer. Merci !"); };
  const rien = setTimeout(() => { document.removeEventListener("visibilitychange", quitte); signalDit(`Rien ne s'est ouvert ? Copie le message et envoie-le à ${SIGNAL_MAIL}.`); }, 2500);
  document.addEventListener("visibilitychange", quitte);
  signalOuvre(`mailto:${SIGNAL_MAIL}?subject=${encodeURIComponent(titre)}&body=${encodeURIComponent(t)}`);
}
function signalFini() { signalBrouillon = { texte: "", ecran: "" }; closeSheet(); }
