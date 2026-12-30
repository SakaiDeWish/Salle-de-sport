/* =========================================================
   Cisele : règle graduée. La bande défile au doigt (l'élan est celui du téléphone), le repère reste au milieu.
   Au clavier et à la souris, elle se comporte comme un curseur ordinaire (rôle slider).
   Sert à la charge d'une série (js/seance-ici.js) et au mouvement des exercices en 3D (js/geste.js).

   Regle(hote, { n, pas, trait, mot, nom, lire, auChange, aimant, haut, fort, tours }) -> { place(v, doux, muet), valeur(), vue }
     n crans espacés de `pas` px ; trait(i) = hauteur du trait ; mot(i) = chiffre dessous ; lire(i) = dit par VoiceOver ;
     fort(i) = trait mis en couleur ; tours = la même bande répétée, qui tourne sans fin (le cran n est aussi le cran 0).
   Elle reste muette tant qu'on ne l'a pas placée : l'aimantation du navigateur bouge la bande dès l'ouverture.
   ========================================================= */
function Regle(hote, { n, pas = 12, trait = i => i % 4 ? 11 : 20, mot = () => "", nom, lire = i => i, auChange, aimant = false, haut = 58, fort, tours = 1 }) {
  const L = n * pas * tours, milieu = (tours - 1) / 2, dans = v => tours > 1 ? (v % n + n) % n : Math.min(n, Math.max(0, v)); let d = "", vif = "", mots = "";
  for (let i = 0; i <= (tours > 1 ? n - 1 : n); i++) {
    const t = trait(i), T = t ? `M${i * pas + .5} ${haut - 22}v-${t.toFixed(1)}` : ""; if (fort?.(i)) vif += T; else d += T;
    const m = mot(i); if (m !== "") mots += `<text x="${i * pas}" y="${haut - 5}">${m}</text>`;
  }
  const dessin = `<path d="${d}"/>${vif ? `<path class="vif" d="${vif}"/>` : ""}${mots}`;
  hote.classList.add("regle"); hote.style.setProperty("--h", haut + "px");
  hote.innerHTML = `<div class="regle-vue${aimant ? " aimant" : ""}" tabindex="0" role="slider" aria-label="${nom}" aria-valuemin="0" aria-valuemax="${n}">
    <div class="regle-bande" style="width:${L}px"><svg width="${L}" height="${haut}" viewBox="0 0 ${L} ${haut}" aria-hidden="true">${tours > 1 ? Array.from({ length: tours }, (_, k) => `<g transform="translate(${k * n * pas})">${dessin}</g>`).join("") : dessin}</svg>${aimant ? Array.from({ length: n + 1 }, (_, i) => `<s style="left:${i * pas}px"></s>`).join("") : ""}</div></div><i class="regle-repere"></i>`;
  const vue = hote.firstElementChild; let sourd = Infinity, x = 0, doigt = false, repos = 0;      // x : la place sur la bande, tours compris
  const dire = () => { const i = Math.round(dans(x)) % (tours > 1 ? n : n + 1); vue.setAttribute("aria-valuenow", i); vue.setAttribute("aria-valuetext", lire(i)); };
  vue.addEventListener("scroll", () => {
    const v = tours > 1 ? vue.scrollLeft / pas : dans(vue.scrollLeft / pas);
    if (performance.now() < sourd || Math.abs(v - x) < .7 / pas) return;           // l'arrondi au pixel n'est pas un geste
    x = v; dire(); auChange(dans(x)); if (tours > 1) { clearTimeout(repos); repos = setTimeout(recentre, 180); }
  }, { passive: true });
  /* Bande sans fin : une fois l'élan mort et le doigt levé, on revient au tour du milieu, dessiné pareil. */
  const recentre = () => { if (doigt || g) { repos = setTimeout(recentre, 180); return; } const k = Math.floor(x / n); if (k === milieu) return; x += (milieu - k) * n; sourd = performance.now() + 90; vue.scrollLeft = x * pas; };
  if (tours > 1) for (const [t, v] of [["touchstart", true], ["touchend", false], ["touchcancel", false]]) vue.addEventListener(t, () => { doigt = v; }, { passive: true });
  const place = (v, doux, muet) => {
    x = dans(v) + milieu * n; sourd = performance.now() + (doux ? 420 : 90);
    if (doux) vue.scrollTo({ left: x * pas, behavior: "smooth" }); else vue.scrollLeft = x * pas;
    if (!muet) dire();
  };
  vue.addEventListener("keydown", e => {
    const ici = Math.round(dans(x)), v = { ArrowRight: ici + 1, ArrowUp: ici + 1, ArrowLeft: ici - 1, ArrowDown: ici - 1, PageUp: ici + 5, PageDown: ici - 5, Home: 0, End: tours > 1 ? n - 1 : n }[e.key];
    if (v === undefined) return; e.preventDefault(); e.stopPropagation(); place(v); auChange(dans(x));
  });
  new ResizeObserver(() => { if (sourd === Infinity) return; sourd = performance.now() + 90; vue.scrollLeft = x * pas; }).observe(vue);
  /* Souris : on tire la bande comme avec le doigt. */
  let g = null;
  vue.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") return; g = { x: e.clientX, s: vue.scrollLeft }; vue.setPointerCapture(e.pointerId); vue.classList.add("tiree"); });
  vue.addEventListener("pointermove", e => { if (g) vue.scrollLeft = g.s - (e.clientX - g.x); });
  for (const t of ["pointerup", "pointercancel"]) vue.addEventListener(t, () => { if (!g) return; g = null; vue.classList.remove("tiree"); if (aimant) place(Math.round(x), true); });
  return { place, valeur: () => dans(x), vue };
}
