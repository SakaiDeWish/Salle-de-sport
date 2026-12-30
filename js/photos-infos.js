/* =========================================================
   Cisele — ce qu'on note avec une photo de progression
   Date, angle, pose, poids, masse grasse, forme, mensurations, note ;
   l'app y joint toute seule les séances, le volume et les charges.
   Rangé dans localStorage, une entrée par photo (clé : sa date d'origine, qui ne
   change jamais) : la sauvegarde et la copie de secours native le prennent sans rien de plus.
   Le poids et les mensurations rejoignent aussi leurs courbes du suivi.
   ========================================================= */
const PHOTOS_INFOS_CLE = "gymcoach.photosInfos";
const PH_CHOIX = {
  angle: ["Angle", [["face", "Face"], ["profil", "Profil"], ["dos", "Dos"]]],
  pose: ["Pose", [["relache", "Relâché"], ["contracte", "Contracté"]]],
  forme: ["Comment tu te sens", [["1", "Fatigué"], ["2", "Moyen"], ["3", "En forme"], ["4", "Au top"]]]
};
const phNom = (c, v) => (PH_CHOIX[c][1].find(x => x[0] === v) || [])[1] || "";
const phInfos = () => { const o = loadJSON(PHOTOS_INFOS_CLE, {}); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; };
const phCle = p => String(Math.round(p.date));
const phInfo = p => { const i = phInfos()[phCle(p)]; return i && typeof i === "object" ? i : {}; };
const phQuand = p => phInfo(p).quand > 0 ? phInfo(p).quand : p.date;                    // la date choisie passe avant celle du fichier
const phMemeJour = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const phFr = (v, d = 1) => v.toLocaleString("fr-FR", { maximumFractionDigits: d });
const phKg = p => phInfo(p).kg > 0 ? phInfo(p).kg : phPoids(phQuand(p));

/* Chaque mensuration la plus proche de la photo, à 7 jours au plus. */
function phMens(ms) {
  const out = {};
  for (const [k] of MENSURATIONS) for (const r of getMensurations()) {
    const d = Math.abs(r.date - ms);
    if (r.v[k] > 0 && d <= 7 * 864e5 && (!out[k] || d < out[k].d)) out[k] = { d, v: r.v[k] };
  }
  return Object.fromEntries(Object.entries(out).map(([k, x]) => [k, x.v]));
}

/* Ce que les séances disent entre deux dates, et la meilleure charge de chaque exercice à une date. */
function phBilan(de, a) {
  const l = getHistory().filter(r => r.date > de && r.date <= a);
  return { seances: l.length, volume: l.reduce((s, r) => s + (r.volume || 0), 0), temps: l.reduce((s, r) => s + (r.dureeMs || 0), 0) };
}
function phCharges(jusqua) {
  const m = new Map();
  for (const r of getHistory()) if (r.date <= jusqua) for (const ex of (r.exercises || [])) for (const s of (ex.sets || []))
    if (s.reps && s.poids > 0 && s.poids > (m.get(ex.exId)?.kg || 0)) m.set(ex.exId, { nom: ex.nom, kg: s.poids });
  return m;
}
const phFinJour = ms => new Date(ms).setHours(23, 59, 59, 999);
const phDuree = ms => ms >= 36e5 ? `${phFr(ms / 36e5, 0)} h` : `${Math.round(ms / 6e4)} min`;
const phVolume = kg => enLb() || kg < 1000 ? fmtPoids(Math.round(kg), true) : `${phFr(kg / 1000)} t`;

/* ---------- Comparaison : deux photos, en chiffres ---------- */
function phLigne(nom, a, b, ecart) { return `<tr><th scope="row">${nom}</th><td>${a}</td><td>${b}</td><td>${ecart}</td></tr>`; }
const phEcartTxt = (d, u) => Math.abs(d) < .05 ? "stable" : `${d > 0 ? "+" : "−"}${phFr(Math.abs(d))} ${u}`;
function phTableau(a, b) {
  const ia = phInfo(a), ib = phInfo(b), da = phQuand(a), db = phQuand(b), L = [], ka = phKg(a), kb = phKg(b);
  if (ka != null && kb != null) L.push(phLigne("Poids", fmtPoids(ka), fmtPoids(kb), phEcartTxt(versAff(kb) - versAff(ka), uPoids())));
  if (ia.gras > 0 && ib.gras > 0) L.push(phLigne("Masse grasse", `${phFr(ia.gras)} %`, `${phFr(ib.gras)} %`, phEcartTxt(ib.gras - ia.gras, "pts")));
  const ma = phMens(da), mb = phMens(db);
  for (const [k, nom] of MENSURATIONS) if (ma[k] && mb[k]) L.push(phLigne(nom, `${phFr(ma[k])} cm`, `${phFr(mb[k])} cm`, phEcartTxt(mb[k] - ma[k], "cm")));
  if (ia.forme && ib.forme) L.push(phLigne("Forme", phNom("forme", ia.forme), phNom("forme", ib.forme), ""));
  const ca = phCharges(phFinJour(da)), cb = phCharges(phFinJour(db));                              // les charges qui ont le plus bougé
  [...cb].filter(([id, x]) => ca.has(id) && Math.abs(x.kg - ca.get(id).kg) > .01).map(([id, x]) => [x.nom, ca.get(id).kg, x.kg])
    .sort((x, y) => Math.abs(y[2] / y[1] - 1) - Math.abs(x[2] / x[1] - 1)).slice(0, 3)
    .forEach(([nom, x, y]) => L.push(phLigne(esc(nom), fmtPoids(x), fmtPoids(y), phEcartTxt(versAff(y) - versAff(x), uPoids()))));
  const t = phBilan(phFinJour(Math.min(da, db)), phFinJour(Math.max(da, db)));
  const angles = ia.angle && ib.angle && ia.angle !== ib.angle;
  return `${angles ? `<p class="ph-note">Deux angles différents (${phNom("angle", ia.angle)} et ${phNom("angle", ib.angle)}) : la comparaison est plus juste du même côté.</p>` : ""}
    ${L.length ? `<table class="ph-table"><thead><tr><td></td><th scope="col">Avant</th><th scope="col">Après</th><th scope="col">Écart</th></tr></thead><tbody>${L.join("")}</tbody></table>` : `<p class="ph-note">Touche une photo pour noter ton poids, tes mensurations ou ta forme : l'écart s'affichera ici.</p>`}
    ${t.seances ? `<p class="ph-entre">Entre les deux : <strong>${t.seances} séance${t.seances > 1 ? "s" : ""}</strong>, ${phDuree(t.temps)} d'entraînement${t.volume ? ` et ${phVolume(t.volume)} soulevés` : ""}.</p>` : ""}`;
}

/* ---------- Ce que l'app joint toute seule ---------- */
function phAuto(p, photos) {
  const q = phQuand(p), fin = phFinJour(q), avant = photos.filter(x => x.id !== p.id && phQuand(x) < q && !phMemeJour(phQuand(x), q)).sort((x, y) => phQuand(y) - phQuand(x))[0];
  const tout = phBilan(0, fin), depuis = avant && phBilan(phFinJour(phQuand(avant)), fin), forts = [...phCharges(fin).values()].sort((x, y) => y.kg - x.kg).slice(0, 2);
  if (!tout.seances) return "";
  const T = [["Séances en tout", tout.seances], ["Volume en tout", phVolume(tout.volume)],
    ...(depuis ? [["Depuis la photo d'avant", `${depuis.seances} séance${depuis.seances > 1 ? "s" : ""}`]] : []), ...forts.map(x => [esc(x.nom), fmtPoids(x.kg)])];
  return `<div class="ph-auto"><p class="chrono-label">Ajouté tout seul</p><dl>${T.map(([n, v]) => `<div><dt>${n}</dt><dd>${v}</dd></div>`).join("")}</dl></div>`;
}

/* ---------- Fiche d'une photo ---------- */
let phFicheUrl = "";
function phImage(p) { if (phFicheUrl) URL.revokeObjectURL(phFicheUrl); return phFicheUrl = URL.createObjectURL(p.blob); }
async function phOuvrir(id) {
  const photos = await photosTout(), p = photos.find(x => x.id === id); if (!p) return;
  const box = document.getElementById("modal-content"), i = phInfo(p), q = phQuand(p), kg = phKg(p), m = phMens(q);
  const L = [["Poids", kg != null && fmtPoids(kg)], ["Masse grasse", i.gras > 0 && `${phFr(i.gras)} %`], ["Angle", i.angle && phNom("angle", i.angle)], ["Pose", i.pose && phNom("pose", i.pose)],
    ["Forme", i.forme && phNom("forme", i.forme)], ...MENSURATIONS.map(([k, nom]) => [nom, m[k] && `${phFr(m[k])} cm`])].filter(x => x[1]);
  box.innerHTML = `<div class="modal-header"><div><h2>${phDate(q)}</h2></div></div>
    <img class="ph-grand" src="${phImage(p)}" alt="Photo du ${phDate(q)}">
    ${L.length ? `<dl class="ph-infos">${L.map(([n, v]) => `<div><dt>${n}</dt><dd>${v}</dd></div>`).join("")}</dl>` : ""}
    ${i.note ? `<p class="ph-mot">${esc(i.note)}</p>` : ""}
    ${phAuto(p, photos)}
    <button type="button" class="btn btn-primary" id="ph-modifier">${icon("pencil")} ${L.length || i.note ? "Modifier les infos" : "Ajouter des infos"}</button>`;
  box.querySelector("#ph-modifier").addEventListener("click", () => phFormulaire(id));
  openSheet();
}

/* Le formulaire. La photo est déjà rangée : fermer sans enregistrer ne perd qu'elle garde ses infos d'avant. */
async function phFormulaire(id, nouvelle = false) {
  const photos = await photosTout(), p = photos.find(x => x.id === id); if (!p) return;
  const box = document.getElementById("modal-content"), i = phInfo(p), q = phQuand(p), pad = n => String(n).padStart(2, "0");
  const jour = d => { const x = new Date(d); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
  const pesee = loadJSON(STORAGE_KEYS.weights, []).filter(w => phMemeJour(w.date, q)).at(-1), kg = i.kg > 0 ? i.kg : pesee?.kg, proche = phPoids(q);
  const du = getMensurations().find(r => phMemeJour(r.date, q))?.v || {}, res = mensurationsResume(), v1 = x => x > 0 ? Math.round(x * 10) / 10 : "";
  const mensOk = estPremium(), choix = { angle: i.angle || "", pose: i.pose || "", forme: i.forme || "" };
  const puces = c => `<div class="ph-champ"><span class="ph-lab" id="ph-l-${c}">${PH_CHOIX[c][0]}</span><div class="ph-puces" role="group" aria-labelledby="ph-l-${c}">${PH_CHOIX[c][1].map(([v, n]) =>
    `<button type="button" class="chip${choix[c] === v ? " active" : ""}" data-ph-c="${c}" data-v="${v}" aria-pressed="${choix[c] === v}">${n}</button>`).join("")}</div></div>`;
  box.innerHTML = `<div class="modal-header"><div><h2>${nouvelle ? "Photo ajoutée" : "Infos de la photo"}</h2><p class="day-focus">Tout est facultatif. Remplis ce que tu veux comparer plus tard.</p></div></div>
    <form id="ph-form" class="ph-form" autocomplete="off" novalidate>
      <div class="ph-form-tete"><img src="${phImage(p)}" alt="Ta photo"><div>
        <label class="ph-champ"><span class="ph-lab">Date</span><input type="date" name="quand" value="${jour(q)}" max="${jour(Date.now())}"></label>
        <label class="ph-champ"><span class="ph-lab">Poids (${uPoids()})</span><input type="number" inputmode="decimal" step="0.1" name="kg" value="${kg > 0 ? v1(versAff(kg)) : ""}" placeholder="${proche != null ? v1(versAff(proche)) : ""}"></label>
        <label class="ph-champ"><span class="ph-lab">Masse grasse (%)</span><input type="number" inputmode="decimal" step="0.1" name="gras" value="${v1(i.gras)}"></label></div></div>
      ${puces("angle")}${puces("pose")}${puces("forme")}
      ${mensOk ? `<details class="ph-mens"${Object.keys(du).length ? " open" : ""}><summary>Mensurations<span class="day-chev" aria-hidden="true">${icon("chevron-down")}</span></summary><div class="mens-form">${MENSURATIONS.map(([k, nom]) =>
        `<label class="mens-champ">${nom}<input type="number" inputmode="decimal" step="0.1" name="m-${k}" value="${v1(du[k])}" placeholder="${res[k] ? `avant : ${phFr(res[k].dernier.poids)}` : "cm"}"></label>`).join("")}</div></details>` : ""}
      <label class="ph-champ"><span class="ph-lab">Note</span><textarea name="note" rows="2" maxlength="300" placeholder="Ex : fin de prise de masse, lumière du matin">${esc(i.note || "")}</textarea></label>
      ${phAuto(p, photos)}
      <button class="btn btn-primary" type="submit">Enregistrer</button>
    </form>`;
  const f = box.querySelector("#ph-form");
  f.querySelectorAll("[data-ph-c]").forEach(b => b.addEventListener("click", () => {
    const c = b.dataset.phC; choix[c] = choix[c] === b.dataset.v ? "" : b.dataset.v;                 // retoucher la puce l'enlève
    f.querySelectorAll(`[data-ph-c="${c}"]`).forEach(x => { const a = x.dataset.v === choix[c]; x.classList.toggle("active", a); x.setAttribute("aria-pressed", a); });
  }));
  f.addEventListener("submit", e => {
    e.preventDefault();
    const lu = n => { const t = String(f.elements[n]?.value ?? "").trim().replace(",", "."); return t ? parseFloat(t) : null; }, hors = (x, a, b) => x != null && !(x >= a && x <= b);
    const poids = lu("kg") != null ? versKg(lu("kg")) : null, gras = lu("gras"), mens = {};
    if (hors(poids, 20, 300)) { toast(`Poids : entre ${fmtPoids(20)} et ${fmtPoids(300)}.`, 3500); f.elements.kg.focus(); return; }
    if (hors(gras, 2, 70)) { toast("Masse grasse : entre 2 et 70 %.", 3500); f.elements.gras.focus(); return; }
    if (mensOk) for (const [k, nom] of MENSURATIONS) { const x = lu("m-" + k); if (hors(x, 5, 250)) { toast(`${nom} : entre 5 et 250 cm.`, 3500); f.querySelector(".ph-mens").open = true; f.elements["m-" + k].focus(); return; } if (x != null) mens[k] = Math.round(x * 10) / 10; }
    const [y, mo, d] = (f.elements.quand.value || jour(q)).split("-").map(Number), choisi = new Date(y, mo - 1, d, 12).getTime();
    const quand = phMemeJour(choisi, q) ? q : Math.min(choisi, Date.now());
    const o = { ...choix, note: f.elements.note.value.trim(), kg: poids, gras, quand: quand === p.date ? 0 : quand };
    for (const k of Object.keys(o)) if (!o[k]) delete o[k];
    const tout = phInfos(); if (Object.keys(o).length) tout[phCle(p)] = o; else delete tout[phCle(p)];
    saveJSON(PHOTOS_INFOS_CLE, tout);
    if (poids) {                                                       // une pesée par jour : corrigée si elle existe, ajoutée sinon
      const w = loadJSON(STORAGE_KEYS.weights, []), x = w.filter(z => phMemeJour(z.date, quand)).at(-1);
      if (x) x.kg = poids; else w.push({ date: quand, kg: poids });
      saveJSON(STORAGE_KEYS.weights, w.sort((a, b) => a.date - b.date));
    }
    if (Object.keys(mens).length) {
      const l = getMensurations(), x = l.find(r => phMemeJour(r.date, quand));
      if (x) Object.assign(x.v, mens); else l.push({ date: quand, v: mens });
      saveJSON(STORAGE_KEYS.mensurations, l.sort((a, b) => a.date - b.date));
    }
    phState.avant = phState.apres = null;
    closeSheet(); toast("Infos enregistrées avec ta photo.", 3000);
    renderDashboard(); renderPhotos();
  });
  openSheet();
}
function phOublier(p) { const o = phInfos(); delete o[phCle(p)]; saveJSON(PHOTOS_INFOS_CLE, o); }
