/* Refait toutes les icônes et les écrans de démarrage depuis docs/icones/pierre.svg (la pierre seule, fond transparent).
   Usage : node outils/icones.js && (cd native && npx capacitor-assets generate --ios --android)   */
const { chromium, EXE } = require('../tests/lib.js'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), FOND = ['#f2fffb', '#bfeadd'], SOMBRE = '#070909';
const pierre = fs.readFileSync(path.join(R, 'docs/icones/pierre.svg'), 'utf8').replace(/^<svg[^>]*>|<\/svg>\s*$/g, '');
const fond = '<radialGradient id="f" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="' + FOND[0] + '"/><stop offset="1" stop-color="' + FOND[1] + '"/></radialGradient>';
/* e : taille de la pierre ; rx : arrondi du fond (0 = plein bord, le téléphone arrondit lui-même) */
const icone = ({ e = 1, rx = 0, clair = true, dessin = true } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs>${fond}</defs>${clair ? `<rect width="1024" height="1024" rx="${rx}" fill="url(#f)"/>` : ''}${dessin ? `<g transform="translate(512 512) scale(${e}) translate(-512 -512)">${pierre}</g>` : ''}</svg>\n`;
(async () => {
  fs.writeFileSync(path.join(R, 'icon.svg'), icone({ rx: 196 })); fs.writeFileSync(path.join(R, 'icon-maskable.svg'), icone({ e: .84 }));
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] }), p = await b.newPage();
  const png = async (f, t, svg, bg = 'transparent', part = 1) => { await p.setViewportSize({ width: t, height: t });
    await p.setContent(`<style>html,body{margin:0;background:${bg}}body{display:grid;place-items:center;height:100vh}svg{display:block;width:${part * 100}vw;height:${part * 100}vw}</style>${svg}`); await p.screenshot({ path: path.join(R, f), omitBackground: bg === 'transparent' }); };
  await png('icon-192.png', 192, icone({ rx: 196 })); await png('icon-512.png', 512, icone({ rx: 196 }));
  await png('icon-maskable-512.png', 512, icone({ e: .84 }), FOND[1]); await png('apple-touch-icon.png', 180, icone(), FOND[1]);
  await png('native/resources/icon-only.png', 1024, icone(), FOND[1]);                       // l'App Store refuse la transparence
  await png('native/resources/icon-background.png', 1024, icone({ dessin: false }), FOND[1]);
  await png('native/resources/icon-foreground.png', 1024, icone({ e: .94, clair: false }));
  /* Écran de démarrage : la roche entière, encore brute. L'animation d'entrée (outils/entree.js) part exactement de là. */
  const roche = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><g transform="translate(512 518) scale(.8) translate(-512 -518)">${pierre.split('<g clip-path="url(#g)">')[1].split('</g>')[0]}</g></svg>`;
  for (const f of ['splash', 'splash-dark']) await png(`native/resources/${f}.png`, 2732, roche, SOMBRE, .30);
  await b.close();
})();
