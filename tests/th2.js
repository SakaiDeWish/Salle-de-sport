/* Les cinq thèmes : jetons lisibles sur chaque fond, texte lisible sur les écrans réels, couleur de barre système juste, tuiles du choix, aplats hors de Labradorite. */
const { chromium, EXE, servir } = require('./lib.js');
const T = ['opale', 'gamifie', 'epure', 'figma', 'mono'], ECRANS = ['accueil', 'seance', 'suivi', 'programme', 'club', 'defis', 'reglages', 'fiche'];
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] }), pb = [], err = [], verif = (c, m) => { if (!c) pb.push(m); }, u = await servir(); let lus = 0;
  await Promise.all(T.map(async t => {
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', locale: 'fr-FR', reducedMotion: 'reduce', isMobile: true, hasTouch: true })).newPage(); p.on('pageerror', e => err.push(t + ' ' + e));
    await p.addInitScript(t => { sessionStorage.setItem('gymcoach.intro', '1'); localStorage.setItem('gymcoach.onboarded', '1'); localStorage.setItem('gymcoach.theme', t); }, t); await p.goto(u); await p.waitForTimeout(900);
    await p.evaluate(() => {
      const j = 864e5, ex = allExercisesForUI().slice(0, 4), h = []; for (let s = 0; s < 24; s++) h.push({ id: 't' + s, nom: 'Séance ' + s % 3, date: Date.now() - (s * 2.3 + .6) * j, dureeMs: 36e5, nbSeries: 12, volume: 4200, exercises: ex.map(x => ({ exId: x.id, nom: x.nom, groupe: x.groupe, sets: [1, 2, 3].map(() => ({ poids: 60, reps: 8, rir: 2 })) })) });
      saveJSON(STORAGE_KEYS.history, h); registerGeneratedProgram(generateProgram({ prenom: 'Alex', objectif: 'masse', niveau: 'intermediaire', jours: 3, materiel: 'salle', priorite: null, split: null }));
      window.C = (() => { const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); cv.canvas.width = cv.canvas.height = 1;
        const rgba = s => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = s; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
        const sur = (a, f) => [0, 1, 2].map(i => a[i] * a[3] + f[i] * (1 - a[3])).concat(1), L = c => { const x = c.slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * x[0] + .7152 * x[1] + .0722 * x[2]; };
        return { rgba, sur, K: (a, b) => { const [h, l] = [L(a), L(b)].sort((x, y) => y - x); return (h + .05) / (l + .05); } }; })();
    });
    const jetons = await p.evaluate(() => { const cs = getComputedStyle(document.documentElement), v = k => C.rgba(cs.getPropertyValue(k).trim()), o = [];
      for (const f of ['--text', '--text-soft', '--accent', '--accent-2', '--green', '--yellow', '--red']) for (const g of ['--bg', '--card', '--bg-soft']) { const k = C.K(v(f), v(g)); if (k < 4.5) o.push(`${f}/${g} ${k.toFixed(2)}`); }
      for (const s of ['push', 'pull', 'jambes', 'haut', 'bas', 'full', 'libre']) { const k = C.K(v(`--t-${s}-ink`), v(`--t-${s}`)); if (k < 4.4) o.push(`t-${s} ${k.toFixed(2)}`); }
      if (C.K(v('--accent-contrast'), v('--accent')) < 4.5) o.push('bouton'); const hexa = c => '#' + c.slice(0, 3).map(x => x.toString(16).padStart(2, '0')).join('');
      if (hexa(v('--bg')) !== THEME_COULEURS[currentTheme()]) o.push('barre système ' + hexa(v('--bg'))); const g = cs.getPropertyValue('--accent-grad').match(/#[0-9a-f]{6}/gi); if (new Set(g).size > 1) o.push('dégradé ' + g); return o; });
    verif(!jetons.length, `${t} jetons : ${jetons.join(', ')}`);
    /* Le fond, les cartes et les creux restent presque neutres : la couleur d'un thème ne remplit plus l'écran. */
    const teinte = await p.evaluate(() => { const cs = getComputedStyle(document.documentElement); return ['--bg', '--card', '--bg-soft'].map(k => { const c = C.rgba(cs.getPropertyValue(k).trim()).slice(0, 3); return Math.max(...c) - Math.min(...c); }); }); verif(Math.max(...teinte) <= 14, `${t} fond trop teinté ${teinte}`);
    for (const e of ECRANS) {
      await p.evaluate(e => { closeSheet(); if (e === 'reglages') openSettings('apparence'); else if (e === 'fiche') openExercise('squat-barre'); else if (e === 'seance') { const d = loadJSON(STORAGE_KEYS.program).days[0]; startSession(d.titre, exercicesDuJour(d)); activateView('seance'); } else activateView(e); }, e); await p.waitForTimeout(700);
      if (e === 'reglages') verif(await p.evaluate(() => { const l = [...document.querySelectorAll('.set-card .oth')]; return l.length === 5 && l.every(x => x.offsetHeight >= 44 && x.scrollWidth <= x.clientWidth + 1) && l.filter(x => x.getAttribute('aria-pressed') === 'true').map(x => x.dataset.theme).join() === currentTheme(); }), t + ' tuiles');
      const bas = await p.evaluate(e => { let nb = 0; const o = new Set(), racine = document.querySelector('.sheet:not(.hidden) .sheet-box') || document.querySelector('.view.active');
        for (const n of racine.querySelectorAll('*')) { if (![...n.childNodes].some(x => x.nodeType === 3 && x.textContent.trim()) || !n.offsetWidth || n.closest('svg, .oth, [disabled], .cl-prog, .cl-carte, .cl-banniere, .cl-mini, .sv-legende, .ch-disques, [aria-hidden="true"]')) continue;
          let f = null, op = 1, photo = false; const pile = []; for (let x = n; x; x = x.parentElement) { const s = getComputedStyle(x); op *= +s.opacity; if (/url\(/.test(s.backgroundImage)) photo = true; const g = s.backgroundImage.match(/(rgba?|color)\([^)]*\)/); if (g && !/url/.test(s.backgroundImage)) pile.push(C.rgba(g[0])); const c = C.rgba(s.backgroundColor); if (c[3]) pile.push(c); if (c[3] === 1) break; }
          if (photo || op < .95) continue; f = C.rgba(getComputedStyle(document.body).backgroundColor); if (f[3] < 1) f = C.rgba(getComputedStyle(document.documentElement).getPropertyValue('--bg')); while (pile.length) f = C.sur(pile.pop(), f);
          const s = getComputedStyle(n), k = C.K(C.sur(C.rgba(s.color), f), f), gros = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.6 && +s.fontWeight >= 700); if (s.webkitTextStrokeWidth !== '0px' || s.backgroundClip === 'text') continue;
          nb++; if (k < (gros ? 3 : 4.5) - .05) o.add(`${n.className || n.tagName}:${n.textContent.trim().slice(0, 18)} ${k.toFixed(2)}`); } return { nb, l: [...o].slice(0, 6) }; }, e);
      /* Aucun flou de verre, et l'irisation de Labradorite (menthe vers lavande) seulement sur ce qui est gagné. */
      const matiere = await p.evaluate(() => { const o = new Set(); for (const n of document.querySelectorAll('body *')) { if (!n.offsetWidth) continue; const s = getComputedStyle(n); if (!/^(none|)$/.test(s.backdropFilter || '')) o.add('verre ' + n.className);
        if (/185, 168, 255/.test(s.backgroundImage) && !n.closest('.defi-btn, .home-bilan .home-cta-go, .df-piste b, .nait, .oth, .cl-objet, .balayage, .squelette')) o.add('irisé ' + n.className); } return [...o]; }); verif(!matiere.length, `${t} ${e} : ${matiere.slice(0, 5).join(' ; ')}`);
      verif(bas.nb > 5, `${t} ${e} : ${bas.nb} textes lus`); verif(!bas.l.length, `${t} ${e} : ${bas.l.join(' ; ')}`); lus += bas.nb;
    }
    /* Le club : photos de jour dans les thèmes clairs, de nuit ailleurs, toutes présentes, et elles suivent un changement de thème. */
    const photos = () => p.evaluate(async () => { const l = [...new Set([...document.querySelectorAll('img[src^="images/club/"]')].map(i => i.getAttribute('src')).filter(s => !/v\d\.webp/.test(s)))]; return { n: l.length, clair: l.filter(s => s.includes('/clair/')).length, manque: (await Promise.all(l.map(s => fetch(s).then(r => r.ok ? '' : s)))).filter(Boolean) }; });
    await p.evaluate(() => { closeSheet(); clearLive(); activateView('club'); }); await p.waitForTimeout(500); const clair = ['epure', 'figma'].includes(t), ph = await photos(); verif(ph.n > 6 && ph.clair === (clair ? ph.n : 0) && !ph.manque.length, `${t} photos ${JSON.stringify(ph)}`);
    await p.evaluate(x => applyTheme(x), clair ? 'gamifie' : 'epure'); const ph2 = await photos(); verif(ph2.clair === (clair ? 0 : ph2.n) && !ph2.manque.length, `${t} photos après changement ${JSON.stringify(ph2)}`); await p.evaluate(x => applyTheme(x), t);
    /* Le texte d'une carte se lit sur la couleur dans laquelle la photo se fond. */
    const carte = await p.evaluate(() => { const c = document.querySelector('.cl-prog.cl-toi'), f = C.rgba(getComputedStyle(c).backgroundColor); return [...c.querySelectorAll('.cl-tag, strong, .cl-mot, .cl-semaine i.on')].map(n => { const s = getComputedStyle(n), b = C.rgba(s.backgroundColor); return +C.K(C.rgba(s.color), b[3] ? b : f).toFixed(1); }); }); verif(carte.length > 3 && Math.min(...carte) >= 4.5, `${t} carte du club ${carte}`);
  }));
  console.log(lus, 'textes mesurés'); console.log('PROBLÈMES', pb.length, '\n' + pb.join('\n')); console.log('ERR', JSON.stringify(err)); await b.close(); process.exit();
})();
