/* Joué dans l'iPhone simulé (.github/workflows/iphone.yml) : une vraie séance, un repos de 90 secondes. */
(() => {
  localStorage.setItem("gymcoach.onboarded", "1");
  registerGeneratedProgram(generateProgram({ prenom: "Essai", objectif: "masse", niveau: "debutant", jours: 3, materiel: "salle", priorite: null, split: "fullbody" }));
  const jour = loadJSON(STORAGE_KEYS.program).days[0];
  startSession(titreSeance(jour.numero, jour.titre), exercicesDuJour(jour));
  if (warmupOn()) endWarmup();
  lancerRepos(0, live.exercises[0], -1, 90, Date.now(), "Essai");
  return JSON.stringify(Direct.etat());
})();
