/* =========================================================
   Cisele, le Club, côté personnes : ce qu'elles soulèvent, le programme qu'elles suivent, leur salle, et où l'on se place.
   Choix de fond (docs/club.md) :
     - on se compare d'abord à ses amis, puis à sa salle, puis aux personnes de son niveau ;
     - tout ce qu'on voit chez quelqu'un sert à s'entraîner : ses charges à côté des siennes, sa séance à refaire, son programme à copier ;
     - records, programme et salle ne sont montrés qu'aux amis au départ ; chacun choisit (gymcoach.club, `voit`).
   ========================================================= */
/* Les exercices qu'on peut comparer : [exercice, dans la phrase]. */
const CLUB_LEVES = [["developpe-couche-barre", "le développé couché"], ["squat-barre", "le squat"], ["souleve-de-terre", "le soulevé de terre"], ["developpe-militaire", "le développé militaire"], ["rowing-barre", "le rowing"], ["tractions", "les tractions"],
  ["tirage-vertical", "le tirage vertical"], ["hip-thrust", "le hip thrust"], ["presse-a-cuisses", "la presse"], ["souleve-terre-roumain", "le roumain"], ["leg-extension", "le leg extension"], ["leg-curl", "le leg curl"], ["curl-barre", "le curl"], ["dips-pectoraux", "les dips"]];
const clubCharge = s => s.p ? `${fmtPoids(s.p)} × ${s.r}`.replace(/ /g, "\u00a0") : `${s.r}\u00a0rép.`;
const clubExo = id => allExercisesForUI().find(e => e.id === id);
/* Ses propres meilleures séries. Un exercice au poids du corps se compte en répétitions, sans lest. */
function clubMesRecords() {
  const m = {}, corps = ["tractions", "dips-pectoraux"];
  for (const r of getHistory()) for (const ex of r && r.exercises || []) for (const s of ex.sets || []) {
    if (!s || !(s.reps > 0) || corps.includes(ex.exId) === s.poids > 0) continue;
    const v = { p: s.poids || 0, r: s.reps }; if (!m[ex.exId] || clubForce(v) > clubForce(m[ex.exId])) m[ex.exId] = v;
  }
  return m;
}

/* ---------- Le classement : ses amis d'abord ---------- */
const CLUB_QUI = [["amis", "mes amis"], ["salle", "ma salle"], ["niveau", "mon niveau"]];
const clubCompare = () => clubVue.compare || (clubVue.compare = { qui: "amis", quoi: "semaine" });
const clubQuoi = () => { const m = clubMesRecords(); return [["semaine", "les carats de la semaine"], ["mois", "les séances du mois"], ...[...CLUB_LEVES].sort((a, b) => !!m[b[0]] - !!m[a[0]])]; };
function clubPhraseCompare() {
  const v = clubCompare(), choix = (k, l, nom) => `<span class="cl-mot-fin"><span class="cl-choisir"><span>${l.find(x => x[0] === v[k])[1]}</span><select data-compare="${k}" aria-label="${nom}">${l.map(([x, n]) => `<option value="${x}"${x === v[k] ? " selected" : ""}>${n}</option>`).join("")}</select></span>`;
  return `<p class="cl-phrase">Je me compare à ${choix("qui", CLUB_QUI, "Avec qui")}</span> sur ${choix("quoi", clubQuoi(), "Sur quoi")}.</span></p>`;
}
const clubValeur = (x, quoi) => quoi === "semaine" ? `${x.n} ct` : quoi === "mois" ? `${x.n} séance${x.n > 1 ? "s" : ""}` : clubCharge(x.s);
/* Ce qu'il manque pour passer devant : un nombre qu'on peut viser à la prochaine séance, ou rien s'il est trop loin. */
function clubObjectif(moi, devant, quoi) {
  if (!devant) return "Tu es en tête."; const nom = esc(devant.nom), n = devant.n - moi.n + 1;
  if (quoi === "semaine") return `Encore ${n} carat${n > 1 ? "s" : ""} pour passer devant ${nom}.`;
  if (quoi === "mois") return `Encore ${n} séance${n > 1 ? "s" : ""} pour passer devant ${nom}.`;
  if (!moi.s.p) return `Vise ${devant.s.r + 1} répétitions pour passer devant ${nom}.`;
  const pas = materiel().arrondi, vise = versKg((Math.floor(versAff(devant.n / (1 + moi.s.r / 30)) / pas) + 1) * pas);
  return vise <= moi.s.p * 1.1 ? `Vise ${fmtPoids(vise)} × ${moi.s.r} pour passer devant ${nom}.` : `${nom} est juste devant toi.`;
}
const clubClassement = () => `${clubPhraseCompare()}<div id="cl-place" aria-live="polite">${clubPlace()}</div>`;
function clubPlace() {
  const { qui, quoi } = clubCompare(), e = clubEtat();
  if (qui === "salle" && !e.salle) return `<p class="cl-vide">Dis où tu t'entraînes pour voir qui y va aussi.</p><button type="button" class="btn btn-primary cl-large" data-cl="profil">Ajouter ma salle</button>`;
  const l = Club.classement(qui, quoi), moi = l.find(x => x.moi), autres = l.some(x => !x.moi), peu = qui !== "niveau", haut = peu ? 15 : 5, fin = 7 - (new Date().getDay() + 6) % 7;
  const ligne = x => `<li class="cl-rang${x.moi ? " moi" : ""}"><b>${x.r <= 15 ? x.r : ""}</b><button type="button" class="cl-lien" ${x.moi ? `data-cl="profil"` : `data-cl="personne" data-nom="${esc(x.nom)}"`}>${clubVisage(x)}<span>${esc(x.nom)}</span></button><em>${clubValeur(x, quoi)}</em></li>`;
  /* Les premiers, puis soi et la personne juste devant. Passé la 15e place, le rang ne s'écrit plus : il décourage sans aider. */
  const pres = moi && moi.r > haut ? l.filter(x => x.r > haut && x.r >= moi.r - 1 && x.r <= moi.r) : [];
  const liste = `<ol class="cl-rangs">${l.slice(0, haut).map(ligne).join("")}${pres.length ? `${pres[0].r > haut + 1 ? `<li class="cl-saut" aria-hidden="true">…</li>` : ""}${pres.map(ligne).join("")}` : ""}</ol>`;
  const exo = quoi !== "semaine" && quoi !== "mois", sans = !e.rang ? "Tu n'apparais pas dans le classement." : exo ? "Fais une série de cet exercice pour y entrer." : "";
  const vers = qui === "amis" ? Club.decouvrir().filter(m => m.teSuit) : [], nAmis = Club.membres().filter(clubAmi).length;
  const vide = { amis: nAmis ? "Aucun de tes amis n'a montré de record ici." : "Pas encore d'ami ici. Un ami est une personne que tu suis et qui te suit aussi.", salle: "Personne d'autre de ta salle pour l'instant.", niveau: "" }[qui];
  const regle = quoi === "semaine" ? "1 carat par séance, 1 par progrès, et le bonus de ta série. Tout repart de zéro le lundi." : exo && l.some(x => x.s.p) ? "Le poids et les répétitions comptent ensemble : 80 kg × 8 passe devant 85 kg × 4." : "";
  return `${qui === "niveau" && quoi === "semaine" ? `<div class="cl-banniere"><img class="cl-fond" src="${clubImg("salle")}" alt="" decoding="async"><div><h2>Groupe ${etatPierre(maPierre().carats).nom}</h2><p>30 personnes de ton niveau. ${fin === 1 ? "Dernier jour" : `Encore ${fin} jours`}, puis les 5 premières montent d'un groupe.</p></div></div>` : ""}
    ${autres ? liste : `<p class="cl-vide">${vide}</p>`}
    ${autres && (moi || sans) ? `<p class="cl-note">${moi ? clubObjectif(moi, l[moi.r - 2], quoi) : sans}</p>` : ""}
    ${vers.length && nAmis < 5 ? `<section class="cl-vers"><h2>Te suivent déjà</h2>${clubGens(vers.slice(0, 4))}</section>` : ""}
    <div class="cl-regle">${regle ? `<p>${regle}</p>` : ""}<button type="button" class="btn btn-ghost btn-sm" data-cl="rang">${e.rang ? "Ne plus y apparaître" : "Rejoindre le classement"}</button></div>`;
}
document.addEventListener("change", e => {
  const k = e.target.dataset && e.target.dataset.compare; if (!k) return;
  clubVue.compare = { ...clubCompare(), [k]: e.target.value }; haptique("leger");
  /* La phrase reste en place, seule la liste change. */
  e.target.previousElementSibling.textContent = (k === "qui" ? CLUB_QUI : clubQuoi()).find(y => y[0] === e.target.value)[1]; const z = document.getElementById("cl-place"); z.innerHTML = clubPlace();
  if (!clubCalme()) [...z.querySelectorAll(".cl-rang")].forEach((l, i) => l.animate([{ opacity: 0, translate: "0 10px" }, { opacity: 1, translate: "0 0" }], { duration: 320, delay: i * 28, easing: "cubic-bezier(.22, 1, .36, 1)", fill: "backwards" }));
});

/* ---------- Le profil de quelqu'un ---------- */
let clubVu = null;
/* Ses meilleures séries à côté des siennes. Les exercices qu'on a en commun d'abord. */
function clubCote(m) {
  if (!m.records) return `<p class="cl-prive">${icon("lock")} Ses records sont réservés à ses amis.</p>`;
  const moi = clubMesRecords(), l = CLUB_LEVES.filter(([id]) => m.records[id]).sort((a, b) => !!moi[b[0]] - !!moi[a[0]]), commun = l.some(([id]) => moi[id]); if (!l.length) return `<p class="cl-vide">Pas encore de record sur ces exercices.</p>`;
  const barre = (s, max, cl, qui) => `<div class="cl-duo ${cl}"><span class="visually-hidden">${qui} : </span><i style="width:${Math.max(4, clubForce(s) / max * 100).toFixed(1)}%"></i><b>${clubCharge(s)}</b></div>`;
  const un = ([id]) => { const a = m.records[id], b = moi[id], max = Math.max(clubForce(a), b ? clubForce(b) : 0); return `<li><span>${esc(clubExo(id).nom)}</span>${barre(a, max, "eux", esc(m.nom))}${b ? barre(b, max, "toi", "Toi") : ""}</li>`; };
  return `${commun ? `<p class="cl-legende"><span class="eux">${esc(m.nom)}</span><span class="toi">Toi</span></p>` : ""}<ul class="cl-cote">${l.slice(0, 5).map(un).join("")}</ul>
    ${l.length > 5 ? `<details class="cl-suite"><summary>${l.length - 5} autres exercices${icon("chevron-down")}</summary><ul class="cl-cote">${l.slice(5).map(un).join("")}</ul></details>` : ""}`;
}
async function clubMembre(nom) {
  if (nom === clubEtat().pseudo) { clubProfil(); return; }
  let m = Club.membre(nom);
  if (!Club.demo && !(m && m.charge)) {
    const suite = Club.fiche(nom); if (m) suite.then(() => { if (clubVu === nom && document.querySelector("#modal-content .cl-membre")) { const y = clubDefile().scrollTop; clubMembre(nom); clubDefile().scrollTop = y; } }, () => {});
    else { try { await suite; } catch (e) { toast(clubMotErreur(e.mot), 3000); return; } m = Club.membre(nom); }
  }
  if (!m) { toast("Ce profil n'est plus visible.", 2500); return; } clubVu = nom; const e = etatPierre(m.carats), chez = clubChezMoi(m);
  clubPage("@" + nom, () => clubMembre(nom)); const progs = m.suitProg ? [m.suitProg, ...m.programmes.filter(p => p.id !== m.suitProg.id)] : m.programmes;
  clubFeuille(esc(m.nom), clubBut(m), `<div class="cl-membre"><div class="cl-membre-tete">${clubVisage(m, "tres-grand")}<div>${clubSuivreBtn(m.nom, " btn btn-ghost")}${m.teSuit ? `<small>Te suit</small>` : ""}</div>${clubPlus("@" + m.nom, m.nom)}</div>
      ${m.ferme ? `<p class="cl-prive">${icon("lock")} Profil privé. ${m.suivi === "demande" ? "Ta demande est envoyée." : "Demande à le suivre pour voir ses séances."}</p></div>` : `<p class="cl-sa-salle">${m.salle ? `${icon("dumbbell")}<span>${esc(m.salle)}</span>${chez ? `<em>Ta salle aussi</em>` : ""}` : `${icon("lock")}<span>Salle non affichée</span>`}</p>
      <dl class="cl-chiffres"><div><dt>Ce mois-ci</dt><dd>${m.mois} séance${m.mois > 1 ? "s" : ""}</dd></div><div><dt>D'affilée</dt><dd>${m.semaines} semaine${m.semaines > 1 ? "s" : ""}</dd></div><div><dt>Pierre ${e.nom.toLowerCase()}</dt><dd class="ct">${m.carats.toLocaleString("fr-FR")} ct</dd></div></dl>
      <h3>Ses meilleures séries</h3>${clubCote(m)}
      <h3>${progs.length > 1 ? "Ses programmes" : "Son programme"}</h3>${progs.length ? `<ul class="cl-file">${progs.map(p => clubMini(p === m.suitProg ? { ...p, sous: "Le suit en ce moment" } : p)).join("")}</ul>
        ${m.suitProg ? `<button type="button" class="btn btn-ghost cl-large" data-cl="voir" data-id="${esc(m.suitProg.id)}">${icon("copy")} Copier son programme</button>` : ""}` : m.charge === false ? "" : `<p class="cl-prive">${icon("lock")} Son programme est réservé à ses amis.</p>`}
      <h3>Ses dernières séances</h3>${m.charge === false ? `<div class="squelette cl-attend"></div>` : m.seances.length ? "" : `<p class="cl-vide">Rien de publié pour l'instant.</p>`}<ul class="cl-seances">${m.seances.map((s, i) => `<li><button type="button" data-cl="seance" data-nom="${esc(m.nom)}" data-k="${i}"><span><strong>${esc(s.titre)}</strong><small>${s.il}</small></span><span>${s.chiffres.map(([k, v]) => k === "Séries" ? `${v} séries` : v).join(", ")}</span>${icon("chevron-right")}</button></li>`).join("")}</ul>
      <p class="cl-abo"><span id="cl-abonnes">${m.abonnes}</span> abonné${m.abonnes > 1 ? "s" : ""}, ${m.suit} suivi${m.suit > 1 ? "s" : ""}</p></div>`}`);
}

/* ---------- La séance de quelqu'un, à refaire avec ses propres charges ---------- */
let clubFaire = null;
function clubSeanceVoir(s, nom) {
  clubFaire = s; clubPage(`s${nom}${s.titre}${s.il}`, () => clubSeanceVoir(s, nom)); const moi = clubMesRecords(), charges = s.exos.some(x => x.p);
  clubFeuille(esc(s.titre), "", `<button type="button" class="cl-lien cl-par" data-cl="personne" data-nom="${esc(nom)}">${clubVisage(Club.membre(nom) || {})}<span>${esc(nom)}, ${s.il}</span></button>
    <ul class="cl-exos">${s.exos.map(x => { const ex = clubExo(x.id), b = moi[x.id]; return `<li><span><strong>${esc(ex.nom)}</strong>${b ? `<small>Ton record : ${clubCharge(b)}</small>` : ""}</span><span>${x.n} × ${x.r}${x.s ? " s" : ""}${x.p ? `<small>${fmtPoids(x.p)}</small>` : ""}</span></li>`; }).join("")}</ul>
    ${charges ? "" : `<p class="cl-prive">${icon("lock")} Ses charges sont réservées à ses amis.</p>`}
    <button type="button" class="btn btn-primary cl-large" data-cl="faire">Faire cette séance</button><p class="cl-vide">Elle s'ouvre avec tes charges, pas les siennes.</p>`);
}
async function clubSeanceFaire() {
  const s = clubFaire; if (!s) return;
  if (live && !await demande(`« ${nomSeance(live.nom)} » est en cours. La remplacer sans l'enregistrer ?`, { oui: "Remplacer" })) return;
  closeSheet(); startSession(s.titre, s.exos.map(x => newLiveExercise(clubExo(x.id), `${x.n} × ${x.r}${x.s ? " s" : ""}`, null))); activateView("seance");
}
document.addEventListener("click", e => {
  const x = e.target.closest && e.target.closest("[data-cl]"); if (!x) return; const act = x.dataset.cl;
  if (act === "seance") { const f = x.dataset.id && Club.fil().find(y => y.id === x.dataset.id), m = !f && Club.membre(x.dataset.nom), s = f || m && m.seances[Number(x.dataset.k)]; if (s) clubSeanceVoir(s, x.dataset.nom); }
  else if (act === "faire") clubSeanceFaire();
  /* Un nouvel ami entre au classement une fois que le mot du bouton a fini de tourner. */
  else if (act === "suivre" && x.closest(".cl-vers")) setTimeout(() => { if (clubVue.onglet === "classement" && document.querySelector(".cl-vers")) renderClub(); }, 700);
});
