/* Ciselé — moteur de la vue 3D (three.js). Source ; le fichier servi est js/vue3d-moteur.js,
   produit par `bash outils/3d/construire.sh moteur`. Expose window.Vue3D.monter(), et window.TROIS pour la salle et le bilan. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Vector3, DirectionalLight, HemisphereLight, PMREMGenerator, AnimationMixer,
  MeshStandardMaterial, BufferAttribute, Mesh, CircleGeometry, ShadowMaterial, PCFSoftShadowMap, NeutralToneMapping, LoopOnce, Texture, DataTexture, LinearFilter, LinearMipmapLinearFilter
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import * as TROIS from "./trois.src.js";

/* Style « planche d'anatomie » : corps blanc dessiné au crayon, muscle visé en orange. Fond blanc, ou foncé (`sombre`) dans les thèmes sombres. */
/* Teinte translucide : elle multiplie la couleur de la peau, donc le muscle garde la clarté et le modelé du corps. */
const ORANGE = new Color().setRGB(1.12, .50, .34), LEGENDE = "#f2a184";
const fichiers = new Map();                                         // chaque .glb n'est téléchargé qu'une fois
const charger = url => { if (!fichiers.has(url)) fichiers.set(url, fetch(url).then(r => {
  if (!r.ok || /html/.test(r.headers.get("content-type") || "")) throw new Error("modèle 3D indisponible");
  return r.arrayBuffer();
}).catch(e => { fichiers.delete(url); throw e; })); return fichiers.get(url); };

const chargerImage = u => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error("texture indisponible")); i.src = u; });

/* Masque de l'exercice : zones.png donne le muscle de chaque point (R), son ventre (V, 0 au tendon) et le ton (B). On y allume les muscles visés, puis on fond les bords. */
function masque(img, muscles) {
  const N = img.width, c = document.createElement("canvas"); c.width = c.height = N; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, N, N).data, n = N * N, vis = new Float32Array(256); for (const k in muscles) vis[k] = .55 + .45 * Math.min(1, Math.max(0, (muscles[k] - .4) / .6));
  let a = new Float32Array(n), b = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = vis[d[i * 4]] * (.3 + .7 * d[i * 4 + 1] / 255) * 255;
  for (let t = 0; t < 14; t++) { const p = t % 2 ? N : 1; for (let i = 0; i < n; i++) b[i] = (a[Math.max(0, i - p)] + 2 * a[i] + a[Math.min(n - 1, i + p)]) / 4; [a, b] = [b, a]; }
  const r = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { r[i * 4] = a[i]; r[i * 4 + 1] = d[i * 4 + 2]; r[i * 4 + 3] = 255; }
  const t = new DataTexture(r, N, N); t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/** Monte la vue dans `canvas`. Rend { lecture(bool), vitesse(k), vue(nom), aller(s), figer(s), parcourir(n, f), os(nom), point(p), apres(f), detruire() }. */
async function monter(canvas, { exercice, url, enLecture = true, balance = true, sombre = false, auGeste }) {
  const dos = url.replace(/[^/]*$/, ""), [buf, bufEx, iEncre, iZones] = await Promise.all([charger(url), charger(`${dos}ex/${exercice}.glb`), chargerImage(dos + "peau.webp"), chargerImage(dos + "zones.png")]);
  const lecteur = new GLTFLoader(), [gltf, geste] = await Promise.all([lecteur.parseAsync(buf.slice(0), ""), lecteur.parseAsync(bufEx.slice(0), "")]);
  if (!canvas.isConnected) return null;
  const E = geste.scene.userData; if (!E.decor) throw new Error("exercice sans mouvement 3D");
  for (const nom of E.decor) gltf.scene.add(geste.scene.getObjectByName(nom));              // le matériel rejoint le corps ; l'animation retrouve les os par leur nom

  const rendu = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  rendu.shadowMap.enabled = true; rendu.shadowMap.type = PCFSoftShadowMap;
  rendu.toneMapping = NeutralToneMapping; rendu.toneMappingExposure = 1.0;
  const scene = new Scene(), cam = new PerspectiveCamera(28.8, 1, .1, 30);
  const pm = new PMREMGenerator(rendu), env = pm.fromScene(new RoomEnvironment(), .04); scene.environment = env.texture; scene.environmentIntensity = .40; pm.dispose();

  /* --- Corps : dessin de la peau, muscles visés, creux assombris --- */
  const force = { value: 1 }; let corps = null; const noeuds = {};
  gltf.scene.traverse(o => {
    noeuds[o.name] = o;
    if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; }
    if (o.isSkinnedMesh) corps = o;
  });
  const encre = new Texture(iEncre); encre.flipY = false; encre.minFilter = LinearMipmapLinearFilter; encre.anisotropy = Math.min(8, rendu.capabilities.getMaxAnisotropy()); encre.needsUpdate = true;
  const vise = masque(iZones, E.muscles), m = new MeshStandardMaterial({ roughness: .55, metalness: 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uForce: force, uEncre: { value: encre }, uVise: { value: vise }, uOrange: { value: ORANGE }, uMain: { value: E.mains || 0 } });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 _info;uniform float uMain;varying float vCreux;varying vec2 vPeau;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvCreux=mix(_info.x,_info.y,uMain)/255.;vPeau=uv;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uForce;uniform sampler2D uEncre;uniform sampler2D uVise;uniform vec3 uOrange;varying float vCreux;varying vec2 vPeau;")
      /* l'encre et les reflets des fibres restent visibles sous l'orange ; les bords fuyants foncent comme au crayon */
      .replace("#include <color_fragment>", `#include <color_fragment>
        float e=texture2D(uEncre,vPeau).g;vec2 q=texture2D(uVise,vPeau).rg;float enc=pow(e,1.45),v=clamp(q.r,0.,1.);
        vec3 fond=vec3(mix(.016,.80,pow(q.g,1.6))*enc),peau=vec3(.80*enc),orange=mix(fond,peau,mix(1.,.88,step(q.g,.5)))*mix(uOrange,vec3(1.08,.64,.52),step(q.g,.5));
        float fuite=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));
        diffuseColor.rgb=mix(fond,orange,v*mix(mix(.86,.66,q.g),.92,uForce))*(1.-.62*smoothstep(.45,1.,fuite));`)
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\nfloat creux=mix(.30,1.,vCreux);reflectedLight.indirectDiffuse*=creux;reflectedLight.indirectSpecular*=creux;reflectedLight.directDiffuse*=mix(.55,1.,vCreux);");
  };
  corps.material = m; if (corps.morphTargetInfluences) corps.morphTargetInfluences[0] = E.mains || 0;       // poings fermés, ou mains à plat (pompes, planches)
  if (sombre) { const vus = new Set(); gltf.scene.traverse(o => { if (o.isMesh && o !== corps && !vus.has(o.material)) { vus.add(o.material); o.material.color.lerp(new Color(.30, .32, .35), .55); } }); }   // le matériel noir se perdrait sur le fond foncé
  /* Une machine s'efface quand elle passe entre la caméra et le mannequin. */
  const machine = []; for (const nom of E.decor) if (/^(machine|charge|cable-arriere)/.test(nom)) noeuds[nom].traverse(o => { if (o.isMesh) { o.material = o.material.clone(); machine.push({ o, n: noeuds[nom], ref: noeuds["machine-colonne" + (/-2$/.test(nom) ? "-2" : "")] }); } });
  const effacer = a => { for (const { o, n, ref } of machine) {
    const p = (E.decor.includes(ref?.name) ? ref : n).position, l = Math.hypot(p.x, p.z), c = l < .25 ? 0 : (p.x * Math.sin(a) + p.z * Math.cos(a)) / l;
    const x = Math.min(1, Math.max(0, (c - .35) / .35)), op = 1 - .86 * x * x * (3 - 2 * x), tr = op < .99;
    if (o.material.transparent !== tr) { o.material.transparent = tr; o.material.depthWrite = !tr; o.material.needsUpdate = true; } o.material.opacity = op; o.receiveShadow = !tr; } };
  scene.add(gltf.scene);

  /* --- Lumières et sol --- */
  const c0 = new Vector3(...E.camera.centre);
  const lampe = (az, h, d, i, coulr) => { const l = new DirectionalLight(coulr, i); l.position.set(c0.x + Math.sin(az) * d, h, c0.z + Math.cos(az) * d); l.target.position.copy(c0); scene.add(l, l.target); return l; };
  const az0 = E.camera.azimut * Math.PI / 180;
  const omb = E.camera.dist > 2.7 ? 2 : 1.5, cle = lampe(az0 - .8, 3.9, 1.9, 1.9, 0xfffaf4); cle.castShadow = true; cle.shadow.mapSize.set(1024, 1024); cle.shadow.radius = 6; cle.shadow.bias = -.0004; cle.shadow.normalBias = .014;
  Object.assign(cle.shadow.camera, { left: -omb, right: omb, top: omb, bottom: -omb, near: .5, far: 7 });
  lampe(az0 + 1.0, 1.8, 2.4, .5, 0xf4f8ff); lampe(az0 + 2.5, 2.4, 2.2, sombre ? 1.6 : .7, sombre ? 0xdfe8ff : 0xffffff); scene.add(new HemisphereLight(0xffffff, sombre ? 0x6a7482 : 0xd8d8d8, sombre ? .85 : 1.25)); if (sombre) scene.environmentIntensity = .34;
  const sol = new Mesh(new CircleGeometry(3, 48), new ShadowMaterial({ opacity: sombre ? .42 : .20 })); sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true; scene.add(sol);

  /* --- Mouvement --- */
  const mixer = new AnimationMixer(gltf.scene), clip = geste.animations[0], action = mixer.clipAction(clip); action.setLoop(LoopOnce); action.clampWhenFinished = true; action.play();
  let t = 0, k = 1, joue = enLecture, sale = true, but = null;             // but : le moment visé par la molette, rejoint en douceur
  const poser = () => { action.time = Math.min(t, clip.duration - 1e-4); action.paused = false; action.enabled = true; mixer.update(0); const p = t / E.duree * (E.eclat.length - 1), i = Math.floor(p), x = E.eclat[i] + ((E.eclat[i + 1] ?? E.eclat[i]) - E.eclat[i]) * (p - i); force.value = Math.min(1, Math.max(0, (x - .6) / .4)); };

  /* --- Caméra : le doigt tourne à l'horizontale, la page défile à la verticale, deux doigts zooment --- */
  const vues = { depart: [az0, E.camera.haut], profil: [Math.PI / 2, .12], face: [0, .16], dos: [Math.PI, .16] };
  let az = az0, ht = E.camera.haut, zoom = 1, vA = 0, cible = null, touche = !balance, tb = 0; const doigts = new Map(); let ecart = 0;
  const poserCam = () => { if (!touche) { az += Math.sin(tb * .55) * .22; touche = true; } };                // la caméra cesse de se balancer, là où elle est
  const bas = e => { doigts.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture?.(e.pointerId); poserCam(); cible = null; vA = 0; ecart = 0; auGeste?.(); };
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

  let larg = 0, hauteur = 0, suite = null;
  const cadrer = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return false;
    if (w !== larg || h !== hauteur) { larg = w; hauteur = h; rendu.setPixelRatio(Math.min(2, devicePixelRatio || 1)); rendu.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); sale = true; }
    return true;
  };
  let visible = true, fini = false, avant = performance.now(), raf = 0;
  const io = new IntersectionObserver(l => { visible = l[l.length - 1].isIntersecting; }); io.observe(canvas);
  function detruire() {
    if (fini) return; fini = true; cancelAnimationFrame(raf); io.disconnect(); evts.forEach(([n, f]) => canvas.removeEventListener(n, f));
    scene.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); encre.dispose(); vise.dispose(); env.dispose(); rendu.dispose(); rendu.forceContextLoss();
  }
  function image(now) {
    if (fini) return; if (!canvas.isConnected) { detruire(); return; }
    raf = requestAnimationFrame(image);
    const dt = Math.max(0, Math.min(.1, (now - avant) / 1000)); avant = now;
    if (!visible || document.hidden || !cadrer()) return;
    if (joue) { t = (t + dt * k) % E.duree; sale = true; }
    else if (but !== null) { const D = E.duree; let d = ((but - t) % D + D) % D; if (d > D / 2) d -= D; if (Math.abs(d) < .002) { t = but; but = null; } else t = (t + d * (1 - Math.exp(-dt * 24)) + D) % D; sale = true; }
    let a = az;
    if (cible) { const f = 1 - Math.exp(-dt * 9); let d = cible[0] - az; d = Math.atan2(Math.sin(d), Math.cos(d)); az += d * f; ht += (cible[1] - ht) * f; zoom += (1 - zoom) * f; a = az; sale = true; if (Math.abs(d) < .002) cible = null; }
    else if (!doigts.size && Math.abs(vA) > .0004) { az += vA; vA *= Math.exp(-dt * 5); a = az; sale = true; }
    if (!touche && joue) { tb += dt; a = az + Math.sin(tb * .55) * .22; sale = true; }
    if (!sale) return; sale = false;
    poser();
    const d = E.camera.dist * 2 * zoom / Math.min(1, cam.aspect);
    cam.position.set(c0.x + Math.sin(a) * Math.cos(ht) * d, c0.y + Math.sin(ht) * d, c0.z + Math.cos(a) * Math.cos(ht) * d); cam.lookAt(c0);
    if (machine.length) effacer(a); rendu.render(scene, cam); suite?.(t);
  }
  raf = requestAnimationFrame(image);
  return {
    lecture(v) { joue = v; but = null; sale = true; }, vitesse(v) { k = v; },
    teinte: LEGENDE,
    vue(nom) { poserCam(); vA = 0; cible = vues[nom] || vues.depart; }, detruire,
    etat: () => ({ t, joue, k, az, ht, zoom, force: force.value, triangles: rendu.info.render.triangles, appels: rendu.info.render.calls }),
    figer(x) { t = x; but = null; joue = false; poserCam(); sale = true; },
    aller(x) { but = (x % E.duree + E.duree) % E.duree; joue = false; poserCam(); sale = true; },
    duree: E.duree, eclat: E.eclat, taille: () => [larg, hauteur],
    /* Pose le corps à n + 1 moments répartis sur le geste, sans rien dessiner : pour mesurer un angle du début à la fin. */
    parcourir(n, f) { const garde = t; for (let i = 0; i <= n; i++) { t = E.duree * i / n; poser(); gltf.scene.updateMatrixWorld(true); f(i); } t = garde; poser(); sale = true; },
    /* Une articulation, dans la scène ; `ecart` : un point fixé à cet os (l'orteil, l'avant du buste). */
    os(nom, ecart) { const n = noeuds[nom], p = ecart ? n.localToWorld(new Vector3(...ecart)) : n.getWorldPosition(new Vector3()); return [p.x, p.y, p.z]; },
    /* Un point de la scène, à l'écran : x, y, pixels par mètre à cet endroit, distance à l'œil. */
    point(p) { const v = new Vector3(...p), d = v.distanceTo(cam.position); v.project(cam); return [(v.x + 1) / 2 * larg, (1 - v.y) / 2 * hauteur, hauteur / 2 / Math.tan(cam.fov * Math.PI / 360) / d, d]; },
    apres(f) { suite = f; sale = true; }
  };
}
window.Vue3D = { monter }; window.TROIS = TROIS;
