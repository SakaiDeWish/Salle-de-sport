const { ouvrir } = require('./lib.js');
(async () => { const { b, p, err } = await ouvrir();
  await p.evaluate(() => { registerGeneratedProgram(generateProgram({ prenom: 'T', objectif: 'masse', niveau: 'debutant', jours: 3, materiel: 'salle', priorite: null, split: 'fullbody' })); const d = loadJSON(STORAGE_KEYS.program).days[0]; startSession('Séance 1 — ' + d.titre, exercicesDuJour(d)); activateView('seance'); });
  await p.waitForTimeout(800);
  for (const th of ['gamifie', 'opale']) {
    await p.evaluate(t => applyTheme(t), th); await p.waitForTimeout(500);
    console.log(th, JSON.stringify(await p.evaluate(() => {
      const bloque = [];
      for (let e = document.querySelector('.bottom-nav').parentElement; e; e = e.parentElement) {
        const cs = getComputedStyle(e);
        const props = { transform: cs.transform, filter: cs.filter, perspective: cs.perspective, contain: cs.contain, willChange: cs.willChange, backdropFilter: cs.backdropFilter, containerType: cs.containerType, overflowX: cs.overflowX, overflowY: cs.overflowY, position: cs.position };
        const actifs = Object.entries(props).filter(([k, v]) => v && v !== 'none' && v !== 'normal' && v !== 'auto' && v !== 'visible' && v !== 'static' && v !== 'initial');
        if (actifs.length) bloque.push(e.tagName + (e.id ? '#' + e.id : '') + ' ' + actifs.map(([k, v]) => k + '=' + v).join(' '));
      }
      return { parent: document.querySelector('.bottom-nav').parentElement.tagName, ancetres_avec_effets: bloque };
    })));
  }
  await b.close(); })();
