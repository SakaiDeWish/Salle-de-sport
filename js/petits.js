/* =========================================================
   Cisele — les petits gestes
   Quatre détails, courts, qui ne bloquent jamais rien : les cartes penchent avec la vitesse du doigt, un favori se remplit
   comme un verre, un interrupteur s'étire en traversant, un bouton d'export devient sa propre jauge.
   Mouvements réduits : tout arrive sur place. (Les cases grises qui s'allument vivent dans js/exemple.js.)
   ========================================================= */
const petitsCalme = matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- Les cartes ----------
   La pente vient de la vitesse, jamais de la position : à l'arrêt, tout est droit. */
const petitsPentes = new WeakMap();
document.addEventListener("scroll", e => {
  const z = e.target; if (!z.matches || petitsCalme.matches || !z.matches(".cl-pont, .cl-file")) return;
  const t = performance.now(); let o = petitsPentes.get(z);
  if (!o) petitsPentes.set(z, o = { x: z.scrollLeft, t: 0, v: 0, a: 0, vu: 0, raf: 0 });
  const d = t - o.t; if (d <= 4) return;
  if (d < 140) o.v += ((z.scrollLeft - o.x) / d * 1000 - o.v) * .5;
  o.x = z.scrollLeft; o.t = t;
  if (o.raf) return;
  o.vu = t;
  const trame = n => {
    const dt = Math.min(.05, Math.max(0, n - o.vu) / 1000); o.vu = n;
    o.v *= Math.exp(-dt * 7); o.a += (Math.max(-16, Math.min(16, o.v * .021)) - o.a) * Math.min(1, dt * 14);
    const droit = !z.isConnected || (Math.abs(o.a) < .05 && Math.abs(o.v) < 6); if (droit) o.a = 0;
    for (const c of z.children) c.style.transform = droit ? "" : `perspective(900px) rotateY(${o.a.toFixed(2)}deg)`;
    o.raf = droit ? 0 : requestAnimationFrame(trame);
  };
  o.raf = requestAnimationFrame(trame);
}, { capture: true, passive: true });

/* ---------- Les favoris ----------
   L'icône se remplit par le bas, ou se vide. L'eau n'existe que le temps du geste : au repos, l'icône est simplement pleine
   ou vide, sans calque de plus. */
let petitsN = 0;
function verse(svg, plein) {
  const u = svg && svg.querySelector("use"), forme = u && document.querySelector(u.getAttribute("href") + " path")?.getAttribute("d");
  if (!forme || petitsCalme.matches || !svg.animate) return;
  const id = "eau-" + ++petitsN, haut = "translate(0px, -3px)", bas = "translate(12px, 24px)";
  svg.querySelector(".eau")?.remove(); svg.classList.add("verse");
  svg.insertAdjacentHTML("afterbegin", `<svg class="eau" viewBox="0 0 24 24"><clipPath id="${id}"><path d="${forme}"/></clipPath><g clip-path="url(#${id})"><path d="M-36 2.5c4-3 8 1.6 12 0s8-3 12 0 8 1.6 12 0 8-3 12 0 8 1.6 12 0 8-3 12 0V30h-72z"/></g></svg>`);
  const eau = svg.querySelector(".eau"), fin = () => { if (!eau.isConnected) return; eau.remove(); svg.classList.remove("verse"); };
  eau.querySelector("g path").animate([{ transform: plein ? bas : haut }, { transform: plein ? haut : bas }], { duration: plein ? 560 : 300, easing: plein ? "cubic-bezier(.3, .8, .3, 1)" : "ease-in", fill: "both" }).finished.then(fin, fin);
  if (plein) svg.animate([{ scale: "1" }, { scale: ".84 1.1", offset: .3 }, { scale: "1.14 .94", offset: .6 }, { scale: "1" }], { duration: 500, easing: "ease-out" });
}

/* ---------- Les interrupteurs ----------
   Le bouton ne s'étire que si on vient de le toucher, jamais à l'ouverture de la page (css : .touche). */
document.addEventListener("change", e => {
  const i = e.target; if (!i.matches || !i.matches('.set-check input[type="checkbox"]:not(.coche), .hc-on')) return;
  i.classList.remove("touche"); void i.offsetWidth; i.classList.add("touche"); haptique("selection");
}, true);
document.addEventListener("animationend", e => { if (/^inter-/.test(e.animationName)) e.target.classList.remove("touche"); });

/* ---------- L'export ----------
   Le bouton devient sa jauge, puis une pastille validée, et reprend sa place. La jauge suit le travail réel et ne le retarde
   jamais : le fichier part dès qu'il est prêt.
   va(part, mot) : où en est le travail, de 0 à 1, et le mot à montrer. fini() : promesse, tenue une fois la validation vue.
   rate() : annulé ou raté, le bouton revient tel quel. */
function jauge(b) {
  if (!b || !b.isConnected || b.querySelector(".jg")) return { va() {}, fini: () => Promise.resolve(), rate() {} };
  const r = b.getBoundingClientRect(), t0 = performance.now(), attend = ms => new Promise(ok => setTimeout(ok, ms)), mot = (b.querySelectorAll(".onde-doigt").forEach(o => o.remove()), b.innerHTML), j = document.createElement("span");
  j.className = "jg"; j.setAttribute("aria-hidden", "true"); j.innerHTML = `<span class="jg-m">${mot}</span><span class="jg-m jg-p">${mot}</span><svg class="jg-ok" viewBox="0 0 24 24"><path d="M5 12.8 10 17.6 19.2 7.2"/></svg>`;
  b.style.setProperty("--h", r.height + "px"); b.style.setProperty("--m", r.width > 170 ? "11%" : "0%"); b.style.setProperty("--k", 0);
  b.append(j); b.classList.add("en-jauge"); b.setAttribute("aria-busy", "true"); void b.offsetWidth; b.classList.add("va");
  const range = async () => {
    b.classList.remove("ok", "va"); b.classList.add("rendu"); await attend(petitsCalme.matches ? 0 : 340);
    j.remove(); b.classList.remove("en-jauge", "rendu"); b.removeAttribute("aria-busy"); for (const p of ["--h", "--m", "--k"]) b.style.removeProperty(p);
  };
  return {
    va(k, texte) { b.style.setProperty("--k", k); if (texte) for (const m of j.querySelectorAll(".jg-m")) m.textContent = texte; },
    async fini() { this.va(1); await attend(Math.max(0, 420 - (performance.now() - t0))); b.classList.add("ok"); haptique("succes"); await attend(1000); range(); },
    rate() { range(); }
  };
}
