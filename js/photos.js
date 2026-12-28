/* ==================== PHOTOS DE PROGRESSION ====================
   Stockées dans IndexedDB : localStorage plafonne vers 5 Mo, une seule
   photo de téléphone y tiendrait à peine. Chaque photo est réduite à
   1600 px de grand côté (JPEG 0,85, environ 300 Ko) avant d'être rangée.
   Elles ne quittent l'appareil que dans le fichier de sauvegarde (js/sauvegarde.js), ou en ligne si on l'a choisi (js/compte.js).
   Enregistrement : { id, date (ms), blob }. Ce qu'on note avec : js/photos-infos.js. */

const PHOTOS_DB = "gymcoach-photos";

function photosDb() {
  return photosDb.p ||= new Promise((ok, ko) => {
    const r = indexedDB.open(PHOTOS_DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("photos", { keyPath: "id", autoIncrement: true });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { photosDb.p = null; ko(r.error); };
  });
}

async function photosTx(mode, fn) {
  const db = await photosDb();
  return new Promise((ok, ko) => {
    const t = db.transaction("photos", mode);
    const r = fn(t.objectStore("photos"));
    t.oncomplete = () => ok(r.result);
    t.onerror = t.onabort = () => ko(t.error);
  });
}
const photosTout = () => photosTx("readonly", s => s.getAll());
const photoAjout = p => photosTx("readwrite", s => s.add(p)).then(id => { window.Coffre?.photos(); return id; });   // copie de secours dans l'app native
const photoSuppr = id => { window.Coffre?.oublierPhoto(id); return photosTx("readwrite", s => s.delete(id)).then(() => { window.Coffre?.photos(); }); };

async function photoReduite(file) {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close?.();
    return await new Promise(ok => c.toBlob(b => ok(b || file), "image/jpeg", 0.85));
  } catch { return file; } // format que le navigateur ne sait pas redessiner : on garde l'original
}

const phDate = ms => new Date(ms).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });

/* Pesée la plus proche de la photo, à 7 jours au plus. */
function phPoids(ms) {
  let best = null;
  for (const w of loadJSON(STORAGE_KEYS.weights, [])) {
    const d = Math.abs(w.date - ms);
    if (d <= 7 * 864e5 && (!best || d < best.d)) best = { d, kg: w.kg };
  }
  return best?.kg ?? null;
}

let phUrls = [];
const phState = { avant: null, apres: null };

/* Exemple de l'onglet pour qui n'a pas le premium : mêmes classes que la vraie comparaison, rien d'actif, aucune photo. */
const phFigure = (s, w) => `<svg class="ph-ex-fig" viewBox="0 0 60 80" preserveAspectRatio="xMidYMid meet"><circle cx="30" cy="14" r="8"/><rect x="26" y="21" width="8" height="7"/><path d="M${30 - s} 38Q${30 - s} 27 ${40 - s} 27H${20 + s}Q${30 + s} 27 ${30 + s} 38L${30 + w} 80H${30 - w}Z"/></svg>`;
function photosExemple() {
  const apres = Date.now(), avant = apres - 104 * 864e5;
  return {
    vu: `<section class="ph-compare ph-ex">
        <div class="ph-choix">
          <label>Avant <select><option>${phDate(avant)}</option></select></label>
          <label>Après <select><option>${phDate(apres)}</option></select></label>
        </div>
        <div class="ph-scene" style="--cut:50%">
          <div class="ph-img ph-ex-avant">${phFigure(22, 20)}</div>
          <div class="ph-img ph-img-apres ph-ex-apres">${phFigure(24, 14)}</div>
          <span class="ph-trait"></span>
        </div>
        <p class="ph-ecart">104 jours d'écart.</p>
        <table class="ph-table"><thead><tr><td></td><th scope="col">Avant</th><th scope="col">Après</th><th scope="col">Écart</th></tr></thead><tbody>${phLigne("Poids", "82 kg", "78,5 kg", "−3,5 kg")}</tbody></table>
      </section>`,
    cache: `<table class="ph-table"><tbody>${phLigne("Taille", "88 cm", "82 cm", "−6 cm")}${phLigne("Squat", "80 kg", "105 kg", "+25 kg")}</tbody></table><ul class="ph-grille">${[0, 1, 2].map(i => `<li><div class="ph-ex-vignette">${phFigure(22 + i, 20 - i * 3)}</div><span class="ph-date">${phDate(avant + i * 52 * 864e5)}</span></li>`).join("")}</ul>`
  };
}
async function renderPhotos() {
  const panel = document.getElementById("panel-photos");
  if (!estPremium()) {
    /* Les photos déjà rangées ne sont jamais effacées : elles reviennent avec le premium. */
    const n = await photosTout().then(l => l.length, () => 0);
    panel.innerHTML = `
      <div class="card an-carte">
        <p class="chrono-label">Photos de progression <span class="prem-pastille">${icon("gem")} Premium</span></p>
        ${premiumApercu("photos", { ...photosExemple(), texte: "Compare ton avant et ton après avec un curseur, et en chiffres : poids, mensurations, charges et séances entre les deux." })}
        ${n ? `<p class="ph-note">Tes ${n} photo${n > 1 ? "s restent" : " reste"} sur cet appareil et reviennent avec le premium.</p>` : ""}
      </div>`;
    return;
  }
  let photos;
  try { photos = (await photosTout()).sort((a, b) => phQuand(a) - phQuand(b)); }
  catch { panel.innerHTML = `<p class="empty-suivi">Ce navigateur bloque le stockage des photos (navigation privée ?).</p>`; return; }

  phUrls.forEach(URL.revokeObjectURL);
  const url = new Map(photos.map(p => [p.id, URL.createObjectURL(p.blob)]));
  phUrls = [...url.values()];
  const ids = photos.map(p => p.id);
  if (!ids.includes(phState.avant) || !ids.includes(phState.apres) || phState.avant === phState.apres) {
    const der = photos.at(-1), angle = der && phInfo(der).angle, pareille = angle && photos.find(p => p !== der && phInfo(p).angle === angle);
    phState.avant = (pareille || photos[0])?.id ?? null; phState.apres = der?.id ?? null;   // la plus récente contre la plus ancienne, du même angle si possible
  }
  const parId = id => photos.find(p => p.id === id);
  const options = sel => photos.map(p => `<option value="${p.id}" ${p.id === sel ? "selected" : ""}>${phDate(phQuand(p))}${phInfo(p).angle ? ", " + phNom("angle", phInfo(p).angle).toLowerCase() : ""}</option>`).join("");

  let compare = "";
  if (!photos.length) compare = `<div id="ph-vide">${photosExemple().vu}</div>`;                       // js/exemple.js : le cadre, éteint
  else if (photos.length === 1) compare = `
      <section class="ph-compare">
        <div class="ph-scene ph-une" style="--cut:50%">
          <img class="ph-img" src="${url.get(photos[0].id)}" alt="Photo du ${phDate(phQuand(photos[0]))}">
          <div class="ph-img ph-img-apres ph-ex-apres" aria-hidden="true">${phFigure(24, 14)}</div>
          <span class="ph-trait" aria-hidden="true"></span>
        </div>
        <p class="ph-ecart">Une deuxième photo prendra la place de la silhouette.</p>
      </section>`;
  if (photos.length >= 2) {
    const a = parId(phState.avant), b = parId(phState.apres);
    compare = `
      <section class="ph-compare">
        <div class="ph-choix">
          <label>Avant <select id="ph-avant">${options(a.id)}</select></label>
          <label>Après <select id="ph-apres">${options(b.id)}</select></label>
        </div>
        <div class="ph-scene" id="ph-scene" style="--cut:50%">
          <img class="ph-img" id="ph-img-avant" src="${url.get(a.id)}" alt="Photo du ${phDate(phQuand(a))}">
          <img class="ph-img ph-img-apres" id="ph-img-apres" src="${url.get(b.id)}" alt="Photo du ${phDate(phQuand(b))}">
          <span class="ph-trait" aria-hidden="true"></span>
        </div>
        <input type="range" id="ph-cut" min="0" max="100" value="50" aria-label="Part de la photo d'après">
        <p class="ph-ecart" id="ph-ecart">${phEcart(a, b)}</p>
        <div id="ph-chiffres">${phTableau(a, b)}</div>
      </section>`;
  }

  panel.innerHTML = `
    <div class="ph-tete">
      <button class="btn btn-primary" id="ph-ajout">${icon("camera")} Ajouter une photo</button>
      <input type="file" id="ph-file" accept="image/*" multiple class="visually-hidden" tabindex="-1" aria-hidden="true">
    </div>
    <p class="ph-note">${typeof comptePhotosOn === "function" && compteSession() && comptePhotosOn() ? "Tes photos sont aussi gardées en ligne, visibles par toi seul : tu l'as choisi dans les réglages." : "Tes photos restent sur cet appareil. Elles ne sont envoyées nulle part."} Ton fichier de sauvegarde les contient aussi.</p>
    ${compare}
    ${photos.length ? `<ul class="ph-grille">${photos.slice().reverse().map(p => `
      <li><button type="button" class="ph-voir" data-id="${p.id}" aria-label="Photo du ${phDate(phQuand(p))} : voir et noter des infos"><img src="${url.get(p.id)}" alt="" loading="lazy">
        <span class="ph-date">${phDate(phQuand(p))}</span><span class="ph-date ph-plus">${[phKg(p) != null && fmtPoids(phKg(p)), phInfo(p).angle && phNom("angle", phInfo(p).angle)].filter(Boolean).join(", ") || "Ajouter des infos"}</span></button>
        <button class="ph-suppr" data-id="${p.id}" aria-label="Supprimer la photo du ${phDate(phQuand(p))}">${icon("trash")}</button></li>`).join("")}</ul>` : ""}`;

  if (photos.length) rallume("photos", panel.querySelectorAll(".ph-compare")); else fantomePhotos(document.getElementById("ph-vide"));
  const file = document.getElementById("ph-file");
  document.getElementById("ph-ajout").addEventListener("click", () => file.click());
  file.addEventListener("change", async () => {
    let n = 0, id; const prises = new Set(photos.map(p => p.date));
    for (const f of file.files) {
      let date = f.lastModified || Date.now(); while (prises.has(date)) date++; prises.add(date);       // la date sert de clé aux infos : jamais deux fois la même
      try { id = await photoAjout({ date, blob: await photoReduite(f) }); n++; }
      catch { toast("Photo non enregistrée : l'appareil manque peut-être de place."); }
    }
    if (n) { phState.avant = phState.apres = null; if (n > 1) toast(`${n} photos ajoutées. Touche-en une pour noter tes infos.`, 4500); }
    await renderPhotos();
    if (n === 1) phFormulaire(id, true);                              // déjà rangée : le formulaire ne fait que compléter
  });
  panel.querySelectorAll(".ph-suppr").forEach(b => b.addEventListener("click", async () => {
    const p = parId(Number(b.dataset.id)), info = phInfos()[phCle(p)];
    /* Le contenu est recopié en mémoire : sur iPhone, l'image d'une fiche effacée ne se relit plus. */
    const garde = { ...p, blob: new Blob([await p.blob.arrayBuffer()], { type: p.blob.type }) };
    const vignette = () => panel.querySelector(`.ph-suppr[data-id="${p.id}"]`)?.closest("li"), k = casse(vignette());
    phOublier(p); comptePhotoOtee(p, true);
    await photoSuppr(p.id);
    await renderPhotos();
    annulable("Photo supprimée.", async () => {
      comptePhotoOtee(garde, false); await photoAjout(garde);
      if (info) saveJSON(PHOTOS_INFOS_CLE, { ...phInfos(), [phCle(p)]: info });
      await renderPhotos(); k.recolle(vignette());
    });
  }));
  panel.querySelectorAll(".ph-voir").forEach(b => b.addEventListener("click", () => phOuvrir(Number(b.dataset.id))));

  if (photos.length < 2) return;
  const scene = document.getElementById("ph-scene"), cut = document.getElementById("ph-cut");
  const poser = v => { cut.value = v; scene.style.setProperty("--cut", v + "%"); };
  cut.addEventListener("input", () => poser(cut.value));
  const glisser = e => {
    const r = scene.getBoundingClientRect();
    poser(Math.round(Math.min(100, Math.max(0, (e.clientX - r.left) / r.width * 100))));
  };
  scene.addEventListener("pointerdown", e => { scene.setPointerCapture(e.pointerId); scene.classList.add("tire"); glisser(e); });
  scene.addEventListener("pointermove", e => { if (scene.hasPointerCapture(e.pointerId)) glisser(e); });
  scene.addEventListener("pointerup", () => scene.classList.remove("tire"));
  scene.addEventListener("pointercancel", () => scene.classList.remove("tire"));

  /* Changer de date : l'image se fond, elle ne saute pas. */
  const changer = (cote, id) => {
    phState[cote] = id;
    const img = document.getElementById("ph-img-" + cote), p = parId(id);
    img.classList.add("ph-fond");
    setTimeout(() => {
      img.src = url.get(id); img.alt = "Photo du " + phDate(phQuand(p));
      img.decode().catch(() => {}).finally(() => img.classList.remove("ph-fond"));
    }, 160);
    document.getElementById("ph-ecart").textContent = phEcart(parId(phState.avant), parId(phState.apres));
    document.getElementById("ph-chiffres").innerHTML = phTableau(parId(phState.avant), parId(phState.apres));
  };
  document.getElementById("ph-avant").addEventListener("change", e => changer("avant", Number(e.target.value)));
  document.getElementById("ph-apres").addEventListener("change", e => changer("apres", Number(e.target.value)));
}

function phEcart(a, b) {
  const j = Math.round(Math.abs(phQuand(b) - phQuand(a)) / 864e5);
  return j === 0 ? "Même jour." : `${j} jour${j > 1 ? "s" : ""} d'écart.`;
}
