/* GymCoach — moteur de la vue 3D (three.js). Source ; le fichier servi est js/vue3d-moteur.js,
   produit par `bash outils/3d/construire.sh`. Expose window.Vue3D.monter(). */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Vector3, DirectionalLight, HemisphereLight, PMREMGenerator, AnimationMixer,
  MeshStandardMaterial, BufferAttribute, Mesh, CircleGeometry, ShadowMaterial, PCFSoftShadowMap, NeutralToneMapping, LoopOnce, DoubleSide
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/* Corps gris neutre, pour que seule la couleur du muscle attire l'œil. Il s'oppose à elle en luminosité :
   graphite sous une couleur claire (menthe, citron), plâtre sous une couleur soutenue (rouge, bleu). Linéaire. */
const CORPS = { graphite: [.125, .131, .142], platre: [.45, .45, .445] };
const COUL = { short: [.022, .024, .029], chaussure: [.030, .032, .037] };
let fichier = null;                                                 // le .glb n'est téléchargé qu'une fois
const charger = url => fichier || (fichier = fetch(url).then(r => {
  if (!r.ok || /html/.test(r.headers.get("content-type") || "")) throw new Error("modèle 3D indisponible");
  return r.arrayBuffer();
}).catch(e => { fichier = null; throw e; }));

/* Couleur du muscle : celle du thème, adoucie (ni fluo ni pastel) ; terre cuite si le thème est gris.
   `clair` dit si la couleur du thème est lumineuse : le corps prend alors le ton foncé. */
function couleurMuscle(css) {
  const c = new Color(css || "#d1583a"), h = {}; c.getHSL(h);
  if (h.s < .3) { c.set("#d1583a"); c.getHSL(h); }
  const clair = .2126 * c.r + .7152 * c.g + .0722 * c.b > .36;
  c.setHSL(h.h, clair ? .46 : .62, clair ? .36 : .24);
  return { teinte: c, clair };
}

/* Opacité de la couleur sur un muscle principal (le corps reste visible dessous) : corps foncé, corps clair, short sous un corps clair. */
const VOILE = { fonce: .46, clair: .70, short: .25 };

/* Fond une valeur par sommet dans ses voisines (diffusion le long de la peau, sur 2 à 3 cm) : le muscle s'estompe vers le corps. */
function fondre(val, pos, index, tours) {
  const n = val.length, A = [], B = [], P = [], somme = new Float32Array(n);
  for (let i = 0; i < index.count; i += 3) for (let k = 0; k < 3; k++) {
    const a = index.getX(i + k), b = index.getX(i + (k + 1) % 3), d = Math.hypot(pos.getX(a) - pos.getX(b), pos.getY(a) - pos.getY(b), pos.getZ(a) - pos.getZ(b));
    const p = 1 / (d + .002); A.push(a); B.push(b); P.push(p); somme[a] += p; somme[b] += p;
  }
  for (let t = 0; t < tours; t++) {
    const s = new Float32Array(n);
    for (let k = 0; k < A.length; k++) { s[A[k]] += val[B[k]] * P[k]; s[B[k]] += val[A[k]] * P[k]; }
    for (let i = 0; i < n; i++) if (somme[i]) val[i] = .4 * val[i] + .6 * s[i] / somme[i];
  }
  return val;
}

/** Monte la vue dans `canvas`. Rend { lecture(bool), vitesse(k), vue(nom), rejouer(), detruire() }. */
async function monter(canvas, { exercice, url, accent, enLecture = true, balance = true, auGeste }) {
  const buf = await charger(url);
  const gltf = await new GLTFLoader().parseAsync(buf.slice(0), "");
  if (!canvas.isConnected) return null;
  const { exercices, tenues } = gltf.scene.userData, E = exercices[exercice];
  if (!E) throw new Error("exercice sans mouvement 3D");

  const rendu = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  rendu.shadowMap.enabled = true; rendu.shadowMap.type = PCFSoftShadowMap;
  rendu.toneMapping = NeutralToneMapping; rendu.toneMappingExposure = 1.0;
  const scene = new Scene(), cam = new PerspectiveCamera(28.8, 1, .1, 30);
  const pm = new PMREMGenerator(rendu), env = pm.fromScene(new RoomEnvironment(), .04); scene.environment = env.texture; scene.environmentIntensity = .42; pm.dispose();

  /* --- Corps : couleurs par zone, muscles visés, creux assombris --- */
  const { teinte, clair } = couleurMuscle(accent), force = { value: 1 }, uTeinte = { value: teinte };
  const peau = clair ? CORPS.graphite : CORPS.platre, voile = clair ? VOILE.fonce : VOILE.clair, vue = new Color(...peau).lerp(teinte, voile + .12);   // teinte telle qu'on la voit : légende et anneaux
  let corps = null; const noeuds = {};
  gltf.scene.traverse(o => {
    noeuds[o.name] = o;
    if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; }
    if (o.isSkinnedMesh) corps = o;
  });
  const g = corps.geometry, info = g.getAttribute("_info"), n = info.count, coul = new Float32Array(n * 3), act = new Float32Array(n * 2), vise = new Float32Array(n), opac = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const z = info.getX(i), y = info.getY(i), hab = tenues[y >> 5], ao = info.getW(i) / 255;
    coul.set(COUL[hab === "semelle" ? "chaussure" : hab] || peau, i * 3);                // la semelle est tracée au pixel, par sa hauteur
    vise[i] = hab === "chaussure" || hab === "semelle" ? 0 : E.muscles[z] || 0; opac[i] = hab === "short" && !clair ? VOILE.short : voile; act[i * 2 + 1] = ao;
  }
  fondre(vise, g.getAttribute("position"), g.index, 11).forEach((x, i) => { act[i * 2] = Math.min(1, x) ** 2 * (3 - 2 * Math.min(1, x)) * opac[i]; });
  g.setAttribute("aCoul", new BufferAttribute(coul, 3)); g.setAttribute("aAct", new BufferAttribute(act, 2));
  const m = new MeshStandardMaterial({ roughness: .56, metalness: 0, side: DoubleSide });
  m.onBeforeCompile = s => {
    s.uniforms.uForce = force; s.uniforms.uTeinte = uTeinte;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aCoul;attribute vec2 aAct;varying float vHaut;varying vec3 vCoul;varying vec2 vAct;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvCoul=aCoul;vAct=aAct;vHaut=position.y*2.;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uForce;uniform vec3 uTeinte;varying float vHaut;varying vec3 vCoul;varying vec2 vAct;")
      .replace("#include <color_fragment>", "#include <color_fragment>\nfloat fin=max(fwidth(vHaut),1e-4),tissu=clamp((.0205-vHaut)/fin+.5,0.,1.);float actif=vAct.x*mix(.55,1.,uForce);diffuseColor.rgb=mix(mix(vCoul,vec3(.85,.85,.84),tissu),uTeinte,actif);")
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\nfloat creux=mix(.16,1.,vAct.y);reflectedLight.indirectDiffuse*=creux;reflectedLight.indirectSpecular*=creux;reflectedLight.directDiffuse*=mix(.50,1.,vAct.y);");
  };
  corps.material = m;
  gltf.scene.traverse(o => { if (o.isMesh && o.material.name === "accent") { o.material.color.copy(vue); o.material.emissive.setScalar(0); } });
  for (const nom of Object.keys(noeuds)) if (/^(barre|banc)/.test(nom) && noeuds[nom].parent === gltf.scene) noeuds[nom].visible = E.decor.includes(nom);
  scene.add(gltf.scene);

  /* --- Lumières et sol --- */
  const c0 = new Vector3(...E.camera.centre);
  const lampe = (az, h, d, i, coulr) => { const l = new DirectionalLight(coulr, i); l.position.set(c0.x + Math.sin(az) * d, h, c0.z + Math.cos(az) * d); l.target.position.copy(c0); scene.add(l, l.target); return l; };
  const az0 = E.camera.azimut * Math.PI / 180;
  const cle = lampe(az0 - .85, 3.9, 1.9, 2.5, 0xfff3e4); cle.castShadow = true; cle.shadow.mapSize.set(1024, 1024); cle.shadow.radius = 5; cle.shadow.bias = -.0004; cle.shadow.normalBias = .012;
  Object.assign(cle.shadow.camera, { left: -1.5, right: 1.5, top: 1.5, bottom: -1.5, near: .5, far: 7 });
  const contre = clair ? 1.9 : 1;                                     // corps foncé : contre-jour plus fort, pour le détacher du fond
  lampe(az0 + 2.5, 2.4, 2.2, 2.0 * contre, 0xdbe8ff); lampe(az0 - 2.4, 1.8, 2.2, 1.0 * contre, clair ? 0xe6ecff : 0xffe6d2); scene.add(new HemisphereLight(0xeaf0ff, 0x3a3634, .55));
  const sol = new Mesh(new CircleGeometry(3, 48), new ShadowMaterial({ opacity: .34 })); sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true; scene.add(sol);

  /* --- Mouvement --- */
  const mixer = new AnimationMixer(gltf.scene), clip = gltf.animations.find(a => a.name === exercice), action = mixer.clipAction(clip); action.setLoop(LoopOnce); action.clampWhenFinished = true; action.play();
  let t = 0, k = 1, joue = enLecture, sale = true;
  const poser = () => { action.time = Math.min(t, clip.duration - 1e-4); action.paused = false; action.enabled = true; mixer.update(0); const p = t / E.duree * (E.eclat.length - 1), i = Math.floor(p); force.value = E.eclat[i] + ((E.eclat[i + 1] ?? E.eclat[i]) - E.eclat[i]) * (p - i); };

  /* --- Caméra : le doigt tourne à l'horizontale, la page défile à la verticale, deux doigts zooment --- */
  const vues = { depart: [az0, E.camera.haut], profil: [Math.PI / 2, .12], face: [0, .16], dos: [Math.PI, .16] };
  let az = az0, ht = E.camera.haut, zoom = 1, vA = 0, cible = null, touche = !balance, tb = 0; const doigts = new Map(); let ecart = 0;
  const bas = e => { doigts.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture?.(e.pointerId); touche = true; cible = null; vA = 0; ecart = 0; auGeste?.(); };
  const bouge = e => {
    const p = doigts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; doigts.set(e.pointerId, [e.clientX, e.clientY]);
    if (doigts.size === 1) { vA = -dx * .011; az += vA; ht = Math.min(1.25, Math.max(-.05, ht + dy * .007)); }
    else { const [a, b] = [...doigts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ecart) zoom = Math.min(1.35, Math.max(.45, zoom * ecart / d)); ecart = d; }
    sale = true;
  };
  const haut = e => { doigts.delete(e.pointerId); ecart = 0; };
  const molette = e => { if (!e.ctrlKey) return; e.preventDefault(); zoom = Math.min(1.35, Math.max(.45, zoom * (1 + e.deltaY * .01))); sale = true; };
  const evts = [["pointerdown", bas], ["pointermove", bouge], ["pointerup", haut], ["pointercancel", haut], ["wheel", molette]];
  evts.forEach(([n, f]) => canvas.addEventListener(n, f, { passive: false }));

  let larg = 0, hauteur = 0;
  const cadrer = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return false;
    if (w !== larg || h !== hauteur) { larg = w; hauteur = h; rendu.setPixelRatio(Math.min(2, devicePixelRatio || 1)); rendu.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); sale = true; }
    return true;
  };
  let visible = true, fini = false, avant = performance.now(), raf = 0;
  const io = new IntersectionObserver(l => { visible = l[l.length - 1].isIntersecting; }); io.observe(canvas);
  function detruire() {
    if (fini) return; fini = true; cancelAnimationFrame(raf); io.disconnect(); evts.forEach(([n, f]) => canvas.removeEventListener(n, f));
    scene.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); env.dispose(); rendu.dispose(); rendu.forceContextLoss();
  }
  function image(now) {
    if (fini) return; if (!canvas.isConnected) { detruire(); return; }
    raf = requestAnimationFrame(image);
    const dt = Math.max(0, Math.min(.1, (now - avant) / 1000)); avant = now;
    if (!visible || document.hidden || !cadrer()) return;
    if (joue) { t = (t + dt * k) % E.duree; sale = true; }
    let a = az;
    if (cible) { const f = 1 - Math.exp(-dt * 9); let d = cible[0] - az; d = Math.atan2(Math.sin(d), Math.cos(d)); az += d * f; ht += (cible[1] - ht) * f; zoom += (1 - zoom) * f; a = az; sale = true; if (Math.abs(d) < .002) cible = null; }
    else if (!doigts.size && Math.abs(vA) > .0004) { az += vA; vA *= Math.exp(-dt * 5); a = az; sale = true; }
    if (!touche && joue) { tb += dt; a = az + Math.sin(tb * .55) * .22; sale = true; }
    if (!sale) return; sale = false;
    poser();
    const d = E.camera.dist * 2 * zoom / Math.min(1, cam.aspect);
    cam.position.set(c0.x + Math.sin(a) * Math.cos(ht) * d, c0.y + Math.sin(ht) * d, c0.z + Math.cos(a) * Math.cos(ht) * d); cam.lookAt(c0);
    rendu.render(scene, cam);
  }
  raf = requestAnimationFrame(image);
  return {
    lecture(v) { joue = v; sale = true; }, vitesse(v) { k = v; }, rejouer() { t = 0; joue = true; sale = true; },
    teinte: "#" + vue.getHexString(),
    vue(nom) { touche = true; vA = 0; cible = vues[nom] || vues.depart; }, detruire,
    etat: () => ({ t, joue, k, az, ht, zoom, force: force.value, triangles: rendu.info.render.triangles, appels: rendu.info.render.calls }),
    figer(x) { t = x; joue = false; touche = true; sale = true; }
  };
}
window.Vue3D = { monter };
