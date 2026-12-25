/* Carat — saisie personnalisée du poids, des reps, du RIR et du temps.
   1. PAS réglable par exercice (puce « ±2,5 » sur le champ poids) : la
      curl aux haltères avance de 1 kg, le squat de 5 kg, et l'app s'en
      souvient exercice par exercice.
   2. PAVÉ NUMÉRIQUE propre à l'app, à la place du clavier du téléphone :
      gros chiffres, ± au pas de l'exercice, touche « Clavier » en secours.
   3. DISQUES pour les exercices à barre : on compose la charge avec les
      disques de chaque côté, la barre à vide étant réglable. */
/* Pas, barres et disques dépendent de l'unité (js/unite.js) : chaque unité garde
   ses propres choix par exercice, un pas de 2,5 kg ne devient pas 2,5 lb. */
const PAS_CLE = () => "gymcoach.pas" + (enLb() ? ".lb" : "");       // { exId: pas du poids }
const BARRE_CLE = () => "gymcoach.barre" + (enLb() ? ".lb" : "");   // { exId: poids de la barre à vide }
const PAS_POIDS = () => materiel().pas;
const BARRES = () => materiel().barres;
const DISQUES = () => materiel().disques;
/* Couleurs des disques de compétition ; les petits reprennent celle du grand frère. */
const COULEURS_DISQUES = { kg: { 25: "#c8372f", 20: "#2a62c4", 15: "#dba92a", 10: "#2f9a5a", 5: "#e3e8e5", 2.5: "#b2352d", 1.25: "#9aa7a4" },
  lb: { 45: "#2a62c4", 35: "#dba92a", 25: "#2f9a5a", 10: "#e3e8e5", 5: "#b2352d", 2.5: "#9aa7a4" } };
const couleurDisque = d => COULEURS_DISQUES[uPoids()][d] || "#9aa7a4";

function lireMap(cle) { try { return JSON.parse(localStorage.getItem(cle)) || {}; } catch { return {}; } }
function ecrireMap(cle, exId, v) {
  try { const m = lireMap(cle); m[exId] = v; localStorage.setItem(cle, JSON.stringify(m)); } catch { /* stockage indisponible */ }
}
/* Pas par défaut : les haltères montent de 2 kg en 2 kg (la paire grimpe
   donc de 2 en 2 sur chaque main), le reste par 2,5 kg. Le choix fait sur
   la puce, lui, prime toujours. */
function pasParDefaut(exId) {
  const def = typeof allExercisesForUI === "function" ? allExercisesForUI().find(e => e.id === exId) : null;
  return def && def.materiel === "halteres" ? materiel().pasHalteres : materiel().pasDef;
}
function pasPoids(exId) { const v = lireMap(PAS_CLE())[exId]; return PAS_POIDS().includes(v) ? v : pasParDefaut(exId); }
function poidsBarre(exId) { const v = lireMap(BARRE_CLE())[exId]; return BARRES().includes(v) ? v : materiel().barre; }
const fmtNb = n => String(Math.round(n * 100) / 100).replace(".", ",");

/* Décompose une charge en disques PAR CÔTÉ (glouton, du plus lourd au plus léger).
   Renvoie null si la charge est sous la barre ou si elle n'est pas atteignable
   avec les disques disponibles : mieux vaut le dire que d'arrondir en silence. */
function disquesPourCharge(total, barre) {
  if (!(total >= barre)) return null;
  let reste = Math.round(((total - barre) / 2) * 100) / 100;
  const out = [];
  for (const d of DISQUES()) while (reste >= d - 1e-9) { out.push(d); reste = Math.round((reste - d) * 100) / 100; }
  return reste === 0 ? out : null;
}

/* ---------- Puce de pas ---------- */
document.addEventListener("click", e => {
  const chip = e.target.closest(".step-pas");
  if (!chip) return;
  const exId = chip.dataset.exid;
  const liste = PAS_POIDS(), suiv = liste[(liste.indexOf(pasPoids(exId)) + 1) % liste.length];
  ecrireMap(PAS_CLE(), exId, suiv);
  document.querySelectorAll(`.step-pas[data-exid="${exId}"]`).forEach(c => {
    c.textContent = "±" + fmtNb(suiv);
    const grp = c.closest(".stepper");
    if (grp) grp.dataset.step = String(suiv);
  });
});

/* ---------- Pavé ---------- */
let pave = null;      // { id, kind, exId, texte, frais, pas, materiel }
let paveEl = null;
let clavierNatif = null;

function exerciceDuChamp(champ) {
  const m = /^(?:poids|reps|rir|temps)-(\d+)$/.exec(champ.id);
  const i = m ? +m[1] : (typeof editingSet !== "undefined" && editingSet ? editingSet.i : null);
  const ex = (typeof live !== "undefined" && live && i != null) ? live.exercises[i] : null;
  return ex || null;
}
function genreDuChamp(id) {
  if (/^(ed-)?poids/.test(id)) return "poids";
  if (/^(ed-)?reps/.test(id)) return "reps";
  if (/^(ed-)?rir/.test(id)) return "rir";
  return "temps";
}

function construirePave() {
  paveEl = document.createElement("div");
  paveEl.id = "pave";
  paveEl.className = "pave hidden";
  paveEl.setAttribute("role", "dialog");
  paveEl.setAttribute("aria-modal", "true");
  paveEl.innerHTML = `
    <div class="pave-fond" data-pave="fermer"></div>
    <div class="pave-feuille">
      <div class="pave-tete"><span class="pave-lab" id="pave-lab"></span>
        <button type="button" class="pave-lien" data-pave="clavier">Clavier</button></div>
      <div class="pave-aff"><span id="pave-val">0</span><span class="pave-unite" id="pave-unite"></span></div>
      <div class="pave-disques hidden" id="pave-disques">
        <div class="pave-ligne"><span id="pave-cote"></span>
          <button type="button" class="pave-chip" data-pave="barre"></button></div>
        <div class="pave-rang" id="pave-rang"></div>
      </div>
      <div class="pave-pas">
        <button type="button" class="pave-k pave-k-pm" data-pave="moins"></button>
        <button type="button" class="pave-k pave-k-pm" data-pave="plus"></button>
      </div>
      <div class="pave-touches">
        ${[1,2,3,4,5,6,7,8,9].map(n => `<button type="button" class="pave-k" data-k="${n}">${n}</button>`).join("")}
        <button type="button" class="pave-k" data-k="," id="pave-virg">,</button>
        <button type="button" class="pave-k" data-k="0">0</button>
        <button type="button" class="pave-k" data-pave="eff" aria-label="Effacer le dernier chiffre">${typeof icon === "function" ? icon("x") : "⌫"}</button>
      </div>
      <button type="button" class="btn btn-primary pave-ok" data-pave="ok">OK</button>
    </div>`;
  document.body.appendChild(paveEl);
  feuilleGlisser(paveEl.querySelector(".pave-feuille"), fermerPave);
  paveEl.addEventListener("click", e => {
    const t = e.target.closest("[data-k],[data-pave],[data-disque]");
    if (!t || !pave) return;
    if (t.dataset.k != null) return frappe(t.dataset.k);
    if (t.dataset.disque != null) return ajouteDisque(+t.dataset.disque);
    const a = t.dataset.pave;
    if (a === "ok") {
      /* Pavé ouvert par le tap sur la case d'une série : « OK » poursuit la validation. */
      const id = pave.id, suite = window.__validerApresPave;
      fermerPave();
      window.__validerApresPave = null;
      const m = /^(?:poids|reps|temps)-(\d+)$/.exec(id || "");
      if (m && suite != null && +m[1] === suite) {
        /* Ouvert depuis le plein écran : « OK » poursuit la validation de ce plein écran. */
        if (typeof pe !== "undefined" && pe.open && typeof peValider === "function") setTimeout(peValider, 80);
        else if (typeof cocherSerie === "function") setTimeout(() => cocherSerie(suite), 80);
      }
      return;
    }
    if (a === "fermer") { window.__validerApresPave = null; return fermerPave(); }
    if (a === "eff") { pave.frais = false; pave.texte = pave.texte.slice(0, -1); return majPave(); }
    if (a === "moins" || a === "plus") {
      const base = parseFloat((pave.texte || "0").replace(",", ".")) || 0;
      const v = Math.max(pave.min, Math.round((base + (a === "plus" ? 1 : -1) * pave.pas) * 100) / 100);
      pave.texte = String(v).replace(".", ","); pave.frais = false; return majPave();
    }
    if (a === "barre") {
      const liste = BARRES(), suiv = liste[(liste.indexOf(poidsBarre(pave.exId)) + 1) % liste.length];
      ecrireMap(BARRE_CLE(), pave.exId, suiv); return majPave();
    }
    if (a === "clavier") {
      const id = pave.id, mode = pave.kind === "poids" ? "decimal" : "numeric";
      fermerPave(); clavierNatif = id;          // fermerPave() remet `pave` à null : on a pris ce qu'il fallait avant
      const c = document.getElementById(id);
      if (c) { c.readOnly = false; c.setAttribute("inputmode", mode); c.focus(); }
    }
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && pave) fermerPave(); });
}

/* Glisser vers le bas pour fermer une feuille (pavé, note...). La feuille suit
   le doigt, puis glisse hors de l'écran ou revient : elle ne saute jamais.
   `ignore(e)` écarte les départs qui ne doivent pas lancer le geste (un champ
   de texte, par exemple). Un simple tap n'est jamais pris pour un glissement. */
function feuilleGlisser(feuille, fermer, ignore) {
  let d = null;
  const reduit = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  feuille.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (ignore && ignore(e)) return;
    d = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dy: 0, actif: false, t0: performance.now() };
  });
  feuille.addEventListener("pointermove", e => {
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
    if (!d.actif) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (dy <= 0 || Math.abs(dx) > dy) { d = null; return; }       // vers le haut ou de côté : pas un geste de fermeture
      d.actif = true;
      feuille.setPointerCapture(e.pointerId);
    }
    d.dy = Math.max(0, dy);
    feuille.style.transform = `translateY(${d.dy}px)`;
  });
  const fin = (e, annule) => {
    if (!d || e.pointerId !== d.id) return;
    const x = d; d = null;
    if (!x.actif) return;
    const h = feuille.offsetHeight;
    const v = x.dy / Math.max(1, performance.now() - x.t0);
    const ferme = !annule && (x.dy > h * 0.3 || (v > 0.5 && x.dy > 40));
    const a = feuille.animate(
      [{ transform: `translateY(${x.dy}px)` }, { transform: `translateY(${ferme ? h : 0}px)` }],
      { duration: reduit() ? 140 : 220, easing: "cubic-bezier(0.4, 0, 0.2, 1)" });
    feuille.style.transform = ferme ? `translateY(${h}px)` : "";
    a.finished.catch(() => {}).then(() => { if (ferme) fermer(); feuille.style.transform = ""; });
  };
  feuille.addEventListener("pointerup", e => fin(e, false));
  feuille.addEventListener("pointercancel", e => fin(e, true));
}

function frappe(k) {
  if (pave.frais) { pave.texte = ""; pave.frais = false; }   // la 1re touche remplace, comme une calculette
  if (k === ",") { if (pave.kind !== "poids" || pave.texte.includes(",")) return; if (!pave.texte) pave.texte = "0"; }
  if (pave.texte.replace(",", "").length >= 6) return;
  pave.texte += k;
  majPave();
}
function ajouteDisque(d) {
  const base = parseFloat((pave.texte || "0").replace(",", ".")) || 0;
  const depart = pave.frais && base < poidsBarre(pave.exId) ? poidsBarre(pave.exId) : base;
  pave.texte = fmtNb(depart + 2 * d); pave.frais = false; majPave();
}

function majPave() {
  const champ = document.getElementById(pave.id);
  document.getElementById("pave-val").textContent = pave.texte === "" ? "0" : pave.texte;
  document.getElementById("pave-virg").disabled = pave.kind !== "poids";
  const sens = pave.kind === "poids" ? uPoids() : pave.kind === "temps" ? "s" : pave.kind === "rir" ? "en réserve" : "reps";
  document.getElementById("pave-unite").textContent = sens;
  const pm = paveEl.querySelectorAll(".pave-k-pm");
  pm[0].textContent = "− " + fmtNb(pave.pas); pm[1].textContent = "+ " + fmtNb(pave.pas);
  const bloc = document.getElementById("pave-disques");
  bloc.classList.toggle("hidden", !(pave.kind === "poids" && pave.materiel === "barre"));
  if (pave.kind === "poids" && pave.materiel === "barre") {
    const barre = poidsBarre(pave.exId);
    const total = parseFloat((pave.texte || "0").replace(",", "."));
    const dq = disquesPourCharge(total, barre);
    document.getElementById("pave-cote").textContent = !(total >= barre)
      ? "Sous la barre à vide"
      : dq === null ? "Pas faisable avec ces disques"
      : dq.length ? "Par côté : " + dq.map(fmtNb).join(" + ") : "Barre à vide";
    bloc.querySelector("[data-pave=barre]").textContent = "Barre " + fmtNb(barre) + " " + uPoids();
    document.getElementById("pave-rang").innerHTML =
      DISQUES().map(d => `<button type="button" class="pave-disque" data-disque="${d}">${fmtNb(d)}</button>`).join("");
  }
  const val = document.getElementById("pave-val");
  if (val && typeof rebond === "function") rebond(val, 0.9, 1.07, 220);
  if (champ) {            // écriture immédiate : fermer le pavé n'est jamais une perte
    champ.value = pave.texte === "" ? "" : pave.texte.replace(",", ".");
    champ.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

function ouvrirPave(champ) {
  if (!paveEl) construirePave();
  const ex = exerciceDuChamp(champ);
  const kind = genreDuChamp(champ.id);
  const def = ex && typeof allExercisesForUI === "function" ? allExercisesForUI().find(e => e.id === ex.exId) : null;
  pave = { id: champ.id, kind, exId: ex ? ex.exId : "?", materiel: def ? def.materiel : null,
    pas: kind === "poids" ? pasPoids(ex ? ex.exId : "?") : kind === "temps" ? 5 : 1,
    min: kind === "reps" || kind === "temps" ? 1 : 0,
    texte: champ.value === "" ? "" : String(champ.value).replace(".", ","), frais: true };
  document.getElementById("pave-lab").textContent =
    (champ.getAttribute("aria-label") || champ.placeholder || "") + (ex ? " · " + ex.nom : "");
  paveEl.classList.remove("hidden");
  majPave();
  paveEl.querySelector(".pave-ok").focus({ preventScroll: true });
}
function fermerPave() {
  if (!paveEl) return;
  window.__validerApresPave = null;          // quelle que soit la façon de fermer (OK lit le drapeau avant d'appeler)
  paveEl.classList.add("hidden");
  const id = pave && pave.id;
  pave = null;
  const c = id && document.getElementById(id);
  if (c) c.dispatchEvent(new Event("change", { bubbles: true }));
}

/* Les champs de la séance sont en LECTURE SEULE : le toucher ouvre le pavé,
   mais le champ ne prend jamais le focus. C'est voulu : donner le focus à
   un <input> puis le lui retirer (blur) laissait iOS décaler la fenêtre de
   la page — la barre du bas flottait au milieu de l'écran, du vide dessous.
   Tant qu'il n'y a pas de focus, iOS ne bouge rien. */
document.addEventListener("click", e => {
  const c = e.target;
  if (!(c instanceof HTMLInputElement) || c.type !== "number" || !c.readOnly) return;
  if (!c.closest("#live-exercises")) return;
  ouvrirPave(c);
});
/* Focus demandé par le code (champ manquant à la validation) : même chose. */
function focusChamp(c) {
  if (!c) return;
  if (c.readOnly) ouvrirPave(c); else c.focus();
}
/* Retour au clavier du téléphone : à la sortie du champ, il redevient
   un champ à pavé. */
document.addEventListener("focusout", e => {
  const c = e.target;
  if (c && c.id === clavierNatif) {
    clavierNatif = null; c.readOnly = true; c.setAttribute("inputmode", "none");
  }
});
