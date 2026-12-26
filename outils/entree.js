/* Dessine l'animation d'entrée (bloc #intro de index.html) à partir du logo, docs/icones/pierre.svg :
   la roche entière, les éclats qui sautent, la cassure, et la moitié taillée dessous.
   Chaque couche est un <svg> à part : le téléphone les anime sans repasser par la page, même pendant que l'app se charge.
   Usage : node outils/entree.js   (à refaire si le logo change) */
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), svg = fs.readFileSync(path.join(R, 'docs/icones/pierre.svg'), 'utf8');
const clip = id => new RegExp(`<clipPath id="${id}"><polygon points="([^"]+)"`).exec(svg)[1];
const groupe = id => svg.split(`<g clip-path="url(#${id})">`)[1].split('</g>')[0];
const formes = t => [...t.matchAll(/points="([^"]+)" fill="([^"]+)"/g)].map(m => ({ pts: m[1].trim().split(/\s+/).map(p => p.split(',').map(Number)), c: m[2] }));
const entier = pts => pts.map(p => p.map(Math.round).join(',')).join(' ');
const dessin = l => l.map(f => `<path d="M${entier(f.pts).replace(/ /g, 'L')}Z" fill="${f.c}" stroke="${f.c}"/>`).join('');
const taille = formes(groupe('d')), roche = formes(groupe('g')), cassure = /<polyline points="([^"]+)"/.exec(svg)[1].trim().split(/\s+/).map(p => p.split(',').map(Number));
const [X, Y, L, H] = [122, 210, 780, 616];                                             // cadre serré autour de la pierre
const xCassure = y => { for (let i = 1; i < cassure.length; i++) { const [a, b] = [cassure[i - 1], cassure[i]]; if (y <= b[1]) return a[0] + (b[0] - a[0]) * Math.max(0, (y - a[1]) / (b[1] - a[1])); } return cassure.at(-1)[0]; };
const centre = l => { const p = l.flatMap(f => f.pts); return [0, 1].map(k => p.reduce((s, q) => s + q[k], 0) / p.length); };
/* Les morceaux qui dépassent à droite de la cassure sautent, regroupés en éclats par voisinage. */
const libres = roche.filter(f => f.pts.some(([x, y]) => x > xCassure(y) + 0.5)), N = 8;
let foyers = Array.from({ length: N }, (_, i) => centre([libres[Math.floor(i * libres.length / N)]])), tas;
for (let t = 0; t < 12; t++) {
  tas = foyers.map(() => []);
  for (const f of libres) { const c = centre([f]); tas[foyers.map((q, i) => [Math.hypot(q[0] - c[0], q[1] - c[1]), i]).sort((a, b) => a[0] - b[0])[0][1]].push(f); }
  foyers = foyers.map((q, i) => tas[i].length ? centre(tas[i]) : q);
}
const S = (cl, corps, style = '') => `<svg class="${cl}" viewBox="${X} ${Y} ${L} ${H}"${style ? ` style="${style}"` : ''}>${corps}</svg>`;
const bord = (id, cle) => `<clipPath id="${id}"><polygon points="${entier(clip(cle).trim().split(/\s+/).map(p => p.split(',').map(Number)))}"/></clipPath>`;
const contour = '131,390 282,228 742,228 893,390 512,816';
const eclats = tas.filter(l => l.length).map(l => {
  const [cx, cy] = centre(l), dx = cx - 470, dy = cy - 520, n = Math.hypot(dx, dy) || 1, k = 45 + 30 * ((cx * 7 + cy * 3) % 10) / 10;
  /* Le côté cassé est à droite : ses éclats partent moins loin, les plus bas reviennent vers la gauche, l'ensemble reste centré. */
  const x = dy > 40 ? -(k * .7) + (cx - 512) / 8 : dx / n * k * .72;
  return S('in-eclat', dessin(l), `--x:${Math.round(x)}%;--y:${Math.round(dy / n * k - 12)}%;--r:${Math.round((dx > 0 ? 1 : -1) * (50 + (cx + cy) % 90))}deg;--d:${Math.round(n / 6)}ms;transform-origin:${Math.round((cx - X) / L * 100)}% ${Math.round((cy - Y) / H * 100)}%`);
});
const bloc = `<div class="in-pierre">
      ${S('in-gemme', `${bord('in-d', 'd')}<g clip-path="url(#in-d)">${dessin(taille)}</g>`)}
      ${S('in-blanc', `<polygon points="${contour}" fill="#fff" clip-path="url(#in-d)"/>`)}
      ${S('in-roche', `${bord('in-g', 'g')}<g clip-path="url(#in-g)">${dessin(roche)}</g>`)}
      ${eclats.join('\n      ')}
      <div class="in-reflet"><i></i></div>
      <div class="in-fente">${S('', `<polyline points="${entier(cassure)}" fill="none" stroke="#c5fff0" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/>`)}</div>
    </div>`;
const f = path.join(R, 'index.html'), h = fs.readFileSync(f, 'utf8'), A = '<!-- pierre du logo : outils/entree.js -->', Z = '<!-- fin de la pierre -->';
if (!h.includes(A) || !h.includes(Z)) throw new Error('repères absents de index.html');
fs.writeFileSync(f, h.slice(0, h.indexOf(A) + A.length) + '\n    ' + bloc + '\n    ' + h.slice(h.indexOf(Z)));
console.log(eclats.length, 'éclats,', bloc.length, 'octets');
