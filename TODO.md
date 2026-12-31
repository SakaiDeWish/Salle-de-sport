# Audit « nouvel utilisateur » — traité en v115

Méthode : parcours complet à 390 × 844 depuis un état vierge (accueil → création du programme → séance → repos → fin de séance → suivi → bibliothèque → réglages), avec captures et mesures (débordement, cibles tactiles, noms accessibles), puis relecture de code des 14 derniers commits. Rien n'a été testé sur un vrai téléphone.

## P1 — bloque ou perd un nouvel utilisateur

- [x] **Accueil vierge : l'action principale est tout en bas.** « Crée ton programme » vient après la sphère, trois chiffres à 0, la constellation et les défis. Mettre ce bouton en premier ; masquer chiffres à 0, constellation et défis tant qu'aucune séance n'est faite.
- [x] **Programme n'est plus dans la barre du bas.** On n'y accède que par le « + » rond en haut à droite, sans libellé. Ajouter un accès visible (onglet, ou bouton libellé sur l'accueil).
- [x] **Suivi vide quand on y arrive autrement que par l'onglet.** Le tableau de bord ne se dessine qu'au toucher de l'onglet (`renderSuivi`), pas dans `activateView("suivi")`. Les raccourcis (jalons, liens, menu +) donnent une page blanche. Corriger dans `activateView`.
- [x] **Après la génération du programme, rien ne dit comment commencer.** Ajouter un bouton « Commencer » sur chaque séance de l'onglet Ton programme.
- [x] **Premier appui sur une case de série : le pavé s'ouvre sur « 0 kg » sans explication, puis il faut retoucher la case.** Valider la série automatiquement après « OK » quand le poids et les reps sont renseignés.
- [x] **Écran de fin : le premier bloc est la correction de l'échauffement** (texte long, « dont échauffement 00:03 » sur une séance de 5 s). L'échauffement démarre tout seul et compte tant qu'on ne l'arrête pas. Le replier dans un détail et ne l'afficher que s'il dépasse quelques minutes.
- [x] **Détail de la séance (écran de fin) : colonne « Repos pris » écrasée**, titre en lettres verticales, valeur coupée (« 00:0 »). Revoir le tableau pour 390 px.
- [x] **Jargon jamais expliqué** : « Série 0 semaine » (confondu avec les séries d'un exercice), streak, RIR 1-3, « 2 étoiles filantes » (défi dont la mécanique est cachée), Atelier, « séances / sem. 1,0 ». Mots simples ou explication au premier affichage.
- [x] **Boutons en icône seule sans aide sur téléphone** (suite à l'épure) : super set (éclair), ordre, abandonner (poubelle) ressemble à « supprimer l'exercice », ✓ = terminer. Pas de survol sur mobile : ajouter un libellé court la première fois, ou un appui long qui affiche le nom.

## P2 — gênant

- [x] Le bouton Réglages flottant recouvre le contenu de l'accueil (cartes de défis).
- [x] Réglages : bande olive/brune derrière la rangée des thèmes (rendu étrange).
- [x] Le formulaire du programme affiche « Please fill out this field » en anglais, et le prénom est obligatoire alors qu'il ne sert à rien d'indispensable. Le rendre facultatif.
- [x] Carte de séance sur l'accueil : « ~61 min · 6 [icône haltère] » — l'icône seule ne dit pas « exercices ».
- [x] Écran de repos plein écran : on ne voit plus la série suivante ; le seul moyen de réduire est un chevron nu.
- [x] Séance : après le premier lancement, l'écran Séance commence par « Repos calculé automatiquement » (explication) avant le bouton de démarrage ; « Outils rapides » (1RM, disques) en dessous, champs tronqués (« Poids total visé (k »).
- [x] Cibles tactiles : le bouton d'info `i` avait déjà une zone de toucher de 30 px (fausse alerte de la mesure). Poignée de la feuille (26 px) laissée telle quelle : c'est une poignée de glissement, pas un bouton principal.
- [x] Suivi à zéro : une page de chiffres vides ; prévoir un état vide qui renvoie vers la première séance.
- [x] Texte d'intégration en transparence : fausse alerte, c'était le fondu de fermeture au moment de la capture.

## Relecture de code (14 derniers commits)

- [x] `js/maj-programme.js` : si le programme d'origine a été supprimé, la mise à jour se rabat sur le programme actif et réécrit sa séance du même numéro. Retourner `null` quand `programId` est connu mais introuvable.
- [x] `js/maj-programme.js` : un exercice présent deux fois dans la même séance fausse le calcul des écarts (Map par identifiant).
- [x] `js/workout.js` : le repos restauré après rechargement ne réarme ni le bip d'arrière-plan ni la notification push.
- [x] `js/opale.js` : `opaleOn()` ne teste plus le thème, donc le repos est retardé de 0,55 s dans tous les thèmes alors que l'onde ne dure plus que 0,42 s. Retarder seulement en Opale, ou supprimer le retard.
- [x] `js/ui.js` : la migration `gymcoach.homeEpure` efface la personnalisation de l'accueil importée avec une sauvegarde ; la clé n'est pas dans l'export.
- [x] `js/workout.js` : double confirmation quand on termine une séance sans série (« Terminer ? » puis « Aucune série validée… »).
- [x] `js/shell.js` : les champs Objectif et Repos par défaut gardent la valeur saisie (vide ou 99) alors qu'une autre valeur est enregistrée.
- [x] `index.html` : l'onglet `#pp-autre` est un `role="tab"` toujours « sélectionné », sans action au toucher.
- [x] Code mort : variable `bandeau` vide et commentaire obsolète dans `renderLiveExercises`.

## Vérifié en v116 (sur ordinateur, sans téléphone)

- [x] Hors ligne : le service worker s'installe, les 34 fichiers sont en cache, l'app se recharge sans réseau (182 exercices affichés). Les polices Google sont maintenant mises en cache à la première visite.
- [x] Accessibilité (axe-core, règles WCAG A et AA) sur les 7 écrans et les 5 thèmes : 3 problèmes trouvés puis corrigés (cartes d'exercice = bouton dans un bouton, onglets de la barre Programme, champs de fichier cachés focalisables). Il n'en reste aucun.
- [x] Paysage, petit écran 320 px, tablette, bureau, police agrandie à 150 % : aucun débordement horizontal.
- [x] 400 séances : rendu en moins de 30 ms par écran ; sauvegarde (550 Ko) → vidage → restauration identique.
- [x] Premier lancement : le message « Nouvelle version disponible » apparaissait à tort (le worker prend la main pour la première fois) ; corrigé.
- [x] Installation : icônes PNG 192/512, icône « maskable », apple-touch-icon et balises iOS ajoutées au manifeste et à la page.
- [x] Worker Cloudflare : le paquet se construit (`wrangler deploy --dry-run`) ; en local, mauvaise origine refusée (403), hôte non autorisé et délai hors limites refusés (400), programmation acceptée, alarme déclenchée. Le sujet VAPID était une adresse e-mail personnelle dans un dépôt public : remplacé par l'adresse du site.

## Reste à faire par toi (impossible depuis ici)

- [ ] Déployer le Worker (`wrangler login`, secrets VAPID, `wrangler deploy`) puis renseigner `js/push.js`.
- [ ] Tester sur ton iPhone : ajout à l'écran d'accueil, notification de fin de repos, retour de l'app après plusieurs minutes en arrière-plan, bouton retour Android.
- [ ] Lecteur d'écran réel (VoiceOver / TalkBack) : seules les règles automatiques ont été passées.

## Ce qui a été fait (v115)

Accueil vierge (action en premier, le reste caché jusqu'à la première séance) ; onglet Programme dans la barre du bas ; suivi dessiné à chaque arrivée + état vide ; bouton ▶ sur chaque séance du programme ; « OK » du pavé poursuit la validation de la série ; fin de séance (échauffement replié, tableau lisible) ; vocabulaire clarifié (semaines d'affilée, « en réserve », défi des étoiles filantes) ; légendes sous les icônes d'action et info-bulle à l'appui long sur les boutons en icône ; réglages (bande parasite, pastille discrète, champs recalés) ; prénom facultatif ; écran de repos « Voir la séance » ; les neuf points de la relecture de code.

## Premium et App Store — préparé en v124

Fait, sans serveur ni compte développeur :
- [x] Interrupteur premium local (`js/premium.js`) avec essai de 7 jours ; adaptateur `Facturation` prêt à être remplacé par StoreKit / Google Play / RevenueCat.
- [x] Réservé au premium : thèmes Studio, Mono, Opale ; plus de 2 programmes (ceux déjà créés sont conservés) ; export CSV ; analyses avancées (1RM estimé par exercice, volume sur 12 semaines, comparaison mensuelle, plateaux).
- [x] Pont natif (`js/natif.js`) : retours tactiles et notifications de fin de repos locales sous Capacitor (testé avec un Capacitor simulé).
- [x] Projet Capacitor dans `native/` (iOS et Android générés, icônes et écrans de démarrage, script de copie `npm run sync`).
- [x] Polices embarquées (plus aucune requête externe), icônes PNG, page de politique de confidentialité, fiche App Store (`docs/app-store.md`), feuille de route (`docs/feuille-de-route.md`).

À faire par toi :
- [x] v213 : adresse de contact du studio dans `confidentialite.html`
- [ ] Compte Apple Developer, Mac + Xcode, signature, création de l'app dans App Store Connect, achats intégrés (`docs/app-store.md`).
- [ ] Brancher le vrai paiement (`docs/feuille-de-route.md`, point 1) puis retirer l'essai gratuit local.
- [ ] Décider de ce qui reste gratuit : les limites actuelles (2 programmes, 3 thèmes) sont des propositions.
- [x] Connexion par e-mail : le code arrive bien (confirmé le 28/12/2026). Avant d'ouvrir à beaucoup de monde : passer de Gmail à un vrai service d'envoi (serveur/README.md, étape 4).
- [ ] Apple Santé, Apple Watch, coach IA : voir la feuille de route ; ils demandent un serveur ou du code natif.

## Préparation App Store, suite — v179

- [x] Paquet natif : la 3D y est copiée, et la fabrication s'arrête s'il manque un fichier
- [x] Autorisation de l'appareil photo (iOS), app déclarée en français, manifeste de confidentialité
- [x] Politique de confidentialité : photos, mensurations, copie de secours
- [x] Page Premium : plus aucune option « à venir »
- [x] Fiche App Store à jour, captures iPhone et iPad (`docs/captures`, `outils/captures-store.js`)
- [x] Copie de secours native des données et des photos (`js/coffre.js`, test `tests/nat1.js`)
- [x] Tablette en portrait : la barre du haut ne dépasse plus
- [x] v180 : dans l'app native, les exports (sauvegarde, CSV, programme, carte de séance) ouvrent le menu de partage du téléphone ; « Imprimer » y est masqué, et le lien de confidentialité mène à la version en ligne
- [x] v180 : lancement sur iPhone seul, l'iPad viendra dans une mise à jour
- [ ] À essayer sur un vrai iPhone (TestFlight) : appareil photo, copie de secours, 3D

## Nouveau nom : Carat — v181

- [x] « GymCoach » est déjà pris sur l'App Store ; l'app s'appelle Carat partout où le nom se voit (app, icône, exports, politique de confidentialité, fiche, projets natifs)
- [x] Les clés de stockage gardent le préfixe `gymcoach.` et les anciens fichiers de sauvegarde ou de programme s'importent toujours : ne pas les renommer
- [ ] Vérifier « Carat » dans l'App Store sur iPhone, et sur data.inpi.fr et EUIPO en classes 9 (logiciels) et 41 (sport)
- [x] Identifiant définitif de l'app : `fr.crescit.carat` (extension : `fr.crescit.carat.widget`)

## Autre sport et 3D en plein écran — v187

- [x] Un autre sport remplace une séance du programme : il compte pour la semaine, la série, la pierre et la récupération (`js/sport.js`, `tests/sp1.js`)
- [x] v204 : ta pierre s'ouvre en douze tranches (Suivi, « Un an ») ; séance sans fenêtres (repos sous la série, barre qui se charge, menu né de la ligne, loupe qui comprend « 82,5 kg ») ; plus aucune fenêtre grise du téléphone, « Annuler » six secondes à la place ; bilan de fin d'année par étapes ; ta salle en 3D (tes records aux vraies couleurs des disques, autres exercices, décor en étoiles) ; molette du mouvement sous chaque mannequin (182 repères relus) ; petits gestes (cartes, cœur, interrupteurs, export en jauge, écrans vides qui s'allument)
- [x] v205 : plus de tirets longs ni de « A · B · C » à l'écran, plus de petites capitales espacées, plus de trait coloré à gauche des explications (tests/ty1.js le vérifie). Les anciens noms enregistrés (« Séance 1 — … ») sont nettoyés à l'affichage, jamais réécrits (`nomSeance`, `titreSeul`, `listeMuscles` dans js/app.js)
- [x] v203 : Suivi refait sans fenêtres (un seul graphique pour toutes les mesures, corps 3D dont on touche les muscles, force en rangée, mesures en lignes, séances par mois) ; page Défis (semaine variée, mois à trois paliers, grand défi) ; app neuve montrée éteinte, aux vrais emplacements
- [x] v206 : club, recherche par pseudo, profils (pierre, programmes, séances), fil filtré par Amis, Suivis, À découvrir ; débloquer une personne depuis son profil ; toujours en aperçu, sans serveur
- [x] v207 : compte facultatif (Google, e-mail par code), sauvegarde en ligne automatique, reprise et réunion sur plusieurs appareils, photos en option, suppression du compte
- [x] v208 : serveur branché, connexion avec Google, page de confidentialité à jour
- [x] v209 : le bouton « + » de l'accueil referme aussi la fenêtre ouverte
- [x] v210 : premier lancement, « J'ai déjà un compte » dès le premier écran, choix du thème, proposition de compte à la fin (« Rester anonyme » possible)
- [x] v211 : légende des couleurs sous le corps, dans Suivi (volume, récupération, répartition)
- [x] v212 : connexion par e-mail prête jusque dans le premier lancement ; paiement Apple Pay sur le site prêt (Stripe), les deux éteints en attendant leurs réglages
- [ ] Paiement sur le site : réglages Stripe et Supabase, puis `PAIEMENT_PRET` (serveur/README.md, étape 6)
- [x] v214 : « Signaler un bug » ouvre un mail déjà écrit vers l'adresse du studio
- [x] v215 : connexion par e-mail allumée (code envoyé par l'adresse du studio)
- [x] v216 : « Renvoyer le code », ouvert une minute après l'envoi
- [x] v216 : angles des exercices en 3D redessinés, chiffre dans une étiquette posée à côté du corps
- [x] v217 : les boutons répondent (onde sous le doigt, bouton qui devient la séance, série validée en éclats de pierre, poids qui roule, pause et lecture fondues, Suivre qui roule et se remplit, loupe qui s'ouvre en champ, goutte entre les onglets, refus qui dit ce qui manque, suppression qui se casse et se recolle, maintien pour terminer en corail)
- [x] v218 : plus de bouton qui remplace le programme ; « Retrouver un programme » (versions gardées, séances faites, fichier de sauvegarde)
- [x] v219 : l'onde ne noircit plus les boutons en partant ; la goutte coule aussi entre les onglets de Suivi
- [x] v220 : ouverture de séance plus lente et lisible (pierre, durée, exercices) ; échauffement activable ou non (séance et réglages) ; exercice retiré : la carte part en glissant ; lancement de l'app recentré et refait ; fluidité (plus aucune repeinture au repos, défilement allégé, cascade sans flou)
- [x] v221 : Réglages en rubriques (une liste courte, une page par rubrique, textes raccourcis) ; fenêtres en plein écran dès qu'elles ont du contenu, petites fenêtres à leur taille (tests rg1, fe1)
- [x] v222 : tirer une fenêtre vers le bas la ferme, depuis la barre, le titre ou la page (test tir1) ; bouton « Suivre » du club : largeur fixe, mot qui glisse en entier
- [x] v223 : club utile : classement entre amis d'abord (puis ma salle, mon niveau ; carats, séances ou un exercice, avec la charge à viser), records comparés aux siens, séance des autres à refaire, programme à copier, salle de sport, choix de qui voit quoi (js/club-gens.js, test cl2)
- [x] v224 : ta salle montre le vrai matériel de chaque exercice (61 modèles 3D : barre hexagonale, presse, poulies, haltères…), chargé au record ; « Ton matériel » en vignettes
- [x] v225 : tes salles de sport : poulies et machines gardent leurs charges et leurs records salle par salle (et poulie par poulie), montage 1 pour 1 ou 2 pour 1, première charge proposée ailleurs, adresse exacte
- [x] v226 : sans charge : 13 figures par étapes, 23 exercices de street workout avec leur schéma, circuits (chronométré, max de tours, chaque minute), records en répétitions et en secondes, programme « barres au parc »
- [x] v227 : le vrai club : serveur (profils, amis, demandes, fil, photos aux amis, programmes, avis, classements, signalements, relecture), aperçu gardé tant qu'il n'est pas installé
- [x] `serveur/club.sql` installé dans Supabase
- [x] v228 : club : supprimer, signaler et bloquer s'ouvrent dans un petit menu contre les « ··· »
- [x] v229, se déplacer dans le club : la loupe est dans l'en-tête des trois onglets et trouve personnes, salles et programmes ; on glisse la page pour changer d'onglet et chacun garde sa place ; « Tout voir » devient une page avec son retour fixe ; d'un programme à son auteur puis à sa séance, un retour ramène au même endroit ; une pastille sur Fil et sur Club quand il y a du neuf (tests/cl4.js)
- [x] v230, cinq thèmes, cinq pierres : les quatre thèmes qui ressemblaient à des modèles tout faits sont refaits à partir de matières réelles. Gamifié (presque noir et vert acide) devient Émeraude (le gazon de la piste, ses lignes, boutons à pans coupés) ; Épuré (crème, serif, rouge brique) devient Saphir (le papier bleu des lapidaires, encre bleue, titres en Clarendon) ; Studio (gris et dégradé bleu violet) devient Citrine (le jaune du disque de 15 kg et le noir du caoutchouc) ; Mono devient Onyx (noir franc, blanc de la veine). La grande pierre prend la couleur du thème, plus aucun dégradé hors d'Opale, couleurs de séance validées pour les daltoniens sur chaque fond, choix du thème en tuiles dans les réglages, « Séance en cours » sur une ligne, objets du club en plâtre hors d'Opale ; Fraunces et Geist Mono retirées (165 Ko de moins à télécharger)
- [x] v231, le street workout en 3D : les 23 mouvements (tractions négatives, explosives, archer et à un bras, front lever et back lever à chaque étape, planche sur les mains, équilibre, pompes claquées, archer et à un bras, V-sit, drapeau) ont leur mannequin, leur angle et leurs consignes ; 205 exercices sur 205 en 3D. Positions vérifiées par outils/3d/controle.py (prise dans les poings, rien ne traverse le corps, appuis au sol). La scène 3D prend la couleur de la pierre choisie, « Maintien » remplace « Isolation » sur les positions tenues, sans bouton pause inutile
- [x] v232, Opale épurée : surfaces opaques (plus aucun flou de verre, dans aucun thème), menthe en aplat pour les actions, blanc cassé pour l'onglet choisi, le dégradé de la pierre gardé pour ce qui est gagné (étoiles, paliers, ton année), titres en B612 à la place d'Inter ; `tests/th2.js` vérifie qu'il n'y a ni verre ni irisation ailleurs
- [x] v233, pierres refaites en 3D : la lumière entre vraiment dans la pierre et rebondit de facette en facette (js/pierre.js), seize tailles aux vrais angles (js/taille.js), une matière et une taille par thème (opale et son jeu de couleurs, émeraude et son jardin, saphir coussin, citrine en damier, onyx à bandes blanches), un bloc brut que la progression taille facette par facette, la même lumière dans la pierre ouverte du Suivi, finesse qui s'adapte au téléphone. Test : tests/pi1.js
- [x] v234, relecture complète avant publication : charges de la dernière fois retrouvées après un import Strong ou Hevy (l'app disait « Première fois ») ; accueil avec la prochaine séance juste sous les chiffres et les réglages en haut ; bibliothèque en liste, un schéma par exercice ; écran Séance recentré sur la séance du programme ; achat intégré de l'App Store (js/achats.js, tests/ach1.js), app iPhone toujours en version gratuite sans abonnement ; club sans membre inventé dans l'app iPhone ; page d'aide et règles du club (assistance.html) ; barre d'état à la couleur du thème ; fiche App Store refaite (docs/app-store.md)
- [x] v235, pierres : une inclinaison par taille (`VUES`, js/pierre.js), moins plongeante, et la pierre centrée dans son cadre ; facettes en cours de taille satinées (le grain scintillait comme du sable), plus de pastille blanche ni de voile gris, reflets tenus dans leur facette. Le thème par défaut s'appelle Labradorite (identifiant interne inchangé : `opale`).
- [x] v236, programmes connus : 31 programmes livrés avec l'app (js/programmes-connus.js), classés en huit familles, dans le club (« Les plus suivis au monde », « Soutenus par les études », « Les grandes méthodes ») et dans l'onglet Programme, sans compte ni réseau. Ordre tiré des visites de Lift Vault et des inscrits de Boostcamp ; aucun favori ni avis inventé. Fiche : pour qui, monter les charges, semaine par semaine, volume par muscle, études, origine, adaptations, variantes. Séries en pourcentages (js/paliers.js) : max d'entraînement donné au départ, charge de chaque série calculée, hausse ou baisse en fin de séance. Un exercice prévu à deux nombres de répétitions garde une charge pour chacun ; les séries à répétitions fixes ont leur conseil de charge. L'app iPhone se compile sur un Mac de GitHub (Xcode 26.6, 31 Mo).
- [x] v237, thèmes : fonds et cartes presque neutres partout, la couleur de la pierre seulement sur l'action et le choix. Saphir (papier blanc, encre bleue), Citrine (craie, noir, touche de jaune),
      Émeraude (vert presque noir, or doux). Club : photos de jour pour les thèmes clairs (images/club/clair), texte à l'encre sur papier, plus de menthe de Labradorite dans les autres thèmes. tests/th2.js le vérifie.
      Club : la réponse du serveur ne redessine plus la page sous le doigt, et chaque rangée garde sa place (tests/pg1.js).
- [x] v238, continuité : une fenêtre naît de l'objet touché et y retourne (js/ressort.js), se rattrape en plein vol, se tire vers le bas ou depuis le bord gauche. La barre du bas se balaie du doigt.
      Onglets plus rapides : l'historique n'est décodé que s'il a changé, Suivi et le club ne se redessinent que si quelque chose a bougé. Vibrations : relais pour iOS 26.5 et plus (js/haptique.js), à vérifier sur un vrai iPhone. Test : tests/fl1.js
- [x] v239, app iPhone : la séance sur l'écran verrouillé et dans la Dynamic Island (js/direct.js, native/ios/App/App/Direct, extension CaratWidget), « +15 s » et « Passer » sans ouvrir l'app (iOS 17), appui long sur l'icône, Siri. Sur le site aussi : une séance mise en pause pendant un repos ne sonne plus trop tôt. Test : tests/di1.js
- [x] v240 : la fiche d'un exercice en 3D arrive d'un seul mouvement (elle se figeait pendant la préparation du mannequin), et passer d'une fiche à l'autre ne fait plus descendre puis remonter la fenêtre. Test : tests/fl1.js
- [x] v241 : pendant qu'une fenêtre s'ouvre ou se ferme, la pierre et le ciel attendent (le téléphone ne s'occupe que du mouvement) ; le ciel ne se dessine plus sous une fenêtre qui le couvre. Test : tests/fl1.js
- [x] App iPhone, écran verrouillé relu dans l'iPhone simulé (identifiant fr.crescit.carat) : « Repos, puis série 1 sur 4 » pendant le repos, « On reprend, série 1 sur 4 » ensuite
- [ ] Sur un vrai iPhone : séance en direct (écran verrouillé, Dynamic Island, les deux boutons), appui long sur l'icône, « Dis Siri, commence ma séance avec Carat »
- [ ] Avant l'App Store : vérifier à l'INPI si « 5/3/1 » est une marque déposée (nom de deux programmes) ; sinon ou dans le doute, les renommer « Cinq, trois, un ».
- [x] Compte dans l'app iPhone : connexion par e-mail seulement, « Se connecter avec Apple » n'est donc pas exigé
- [x] v202 : club, onglets en objets 3D animés (la lumière suit le doigt, la barre se réduit en descendant) ; tout ce qu'on déplie se replie en quittant la page ; défis de la semaine déplaçables sur l'accueil ; bouton de séance droit
- [x] v201 : club, programmes en rangées qui défilent par catégorie, phrase « Je veux… » qui réorganise les propositions, carte en relief au défilement, éclats sur les favoris
- [x] v200 : club en vraies photos (façon Nike Training Club), notes et commentaires sur chaque programme et fil façon Strava ; espace créateur pour les bugs (#createur), serveur prêt dans bugs-worker, à mettre en place
- [x] v199 : onglet « Club » (programmes proposés, classement de la semaine, fil), avec des données d'exemple ; le serveur reste à choisir, voir docs/club.md
- [x] v198 : accueil rempli d'un exemple tant qu'aucune séance n'est faite, « Complète ton app » (ce qu'il reste à renseigner), dictée pour signaler un bug
- [x] v197 : progression par semaines suivie pour de vrai (proposée une fois, modifiable, réglage pour l'arrêter) ; en séance, deload et hausse de poids appliqués d'un bouton ; partage d'un programme par un lien, import en collant ce lien ; « Signaler un bug » dans les réglages (adresse de réception à mettre dans `SIGNAL_MAIL`, js/signaler.js)
- [x] v196 : entrée refaite autour du logo (la roche éclate, la pierre taillée apparaît puis rejoint la tienne) ; première page où l'on taille la pierre soi-même
- [x] v195 : conseils calculés pour tout programme (importé et construit à la main compris) ; infos et chiffres joints aux photos de progression
- [x] v194 : 3D réservée : chaque exercice montre son propre mannequin en mouvement, flouté, au lieu d'une image commune
- [x] v193 : bouton des réglages visible sur l'accueil pendant une séance, au-dessus de la vignette
- [x] v192 : plein écran gratuit sur les 10 exercices dont la 3D est gratuite, signalé sur le bouton ; aperçu verrouillé sur les autres
- [x] v191 : modèle 3D dans le plein écran de la séance, avec bascule 3D / Schéma mémorisée
- [x] v190 : 93 badges en 10 familles et 4 métaux (acquis pour toujours, secrets, dates, annonce en fin de séance) ; astuces pendant le repos
- [x] v189 : « Découvrir Carat » (réglages et menu +), page Premium en images avec lignes qui s'expliquent, présentation ramenée à 4 pages
- [x] v188 : durée du sport réglable librement, de 1 min à 8 h (curseur, et − / + à la minute)
- [x] Vue 3D : bouton plein écran (couche posée sur la page, l'iPhone n'accorde le vrai plein écran qu'aux vidéos)

- [x] Page « Ta pierre, c'est toi » dans la présentation de départ, et fiche détaillée par le « i » de l'accueil

## Rappel de sauvegarde — v185

- [x] L'accueil propose d'enregistrer un fichier après 3 séances, puis tous les 14 jours (7, 14, 30 ou jamais) s'il y a du nouveau ; gratuit (`js/sauvegarde.js`, `tests/sauv1.js`)
- [x] v186 : le fichier contient aussi les photos de progression ; à l'import, elles s'ajoutent sans doublon

## Nouvelle icône, Opale par défaut — v184

- [x] Opale devient le thème par défaut, donc gratuit ; Studio et Mono restent premium. Un thème déjà choisi n'est pas changé

## Une pierre qui se polit sur des années — v183

- [x] Bonus de série : chaque semaine tenue rapporte de 1 à 8 carats selon le nombre de semaines d'affilée ; une série cassée repart à +1 sans rien perdre, le mode vacances la garde
- [x] Six états étalés sur environ 3 ans, 45 paliers puis un tous les 50 carats ; 3 étoiles par palier, 15 par état, et un effet visuel par état
- [x] Objectif de chaque semaine gardé en mémoire (`gymcoach.objectifs`) : le relever n'annule plus les semaines déjà tenues

## Tu es ta propre pierre — v182

- [x] La pierre de l'accueil part brute et se polit facette par facette (`js/polissage.js`, shader de `js/pierre.js`) : 1 carat par séance, 1 de plus en cas de progrès ; six états, de brute à parfaite. Calculé depuis l'historique, ne baisse jamais pendant une pause
- [x] Fin de séance : la pierre se polit sous les yeux, avec les carats gagnés ; carte à partager, toucher de la pierre, parcours de bienvenue et fiche App Store reprennent le message
- [x] Rappels du niveau : mini-pierre à six facettes (Suivi, séance en cours, carte partagée), éclat sur les séances en progrès (historique, calendrier), pierre du lancement et reflet du bouton de séance à ton niveau, fête au passage d'un état
- [x] Un seul niveau : la pierre remplace « NIV. / XP » dans le Suivi
- [x] Icône : la roche se fissure et libère la pierre (forme C, opale clair) ; `node outils/icones.js` refait toutes les tailles

## Finitions avant publication — v126

- [x] Relecture de code : 10 points corrigés (semaines de volume décalées par le changement d'heure, essai gratuit renouvelable à l'infini, drapeau du pavé resté armé, export CSV et formules de tableur, thèmes premium conservés après l'essai, politique de confidentialité absente du paquet natif, état vide du Suivi sans poids de corps, rendu du Suivi en double, super sets sur un exercice répété, Régénérer qui créait un programme de plus).
- [x] Stockage abîmé ou venu d'une autre version : l'app démarre toujours (données de mauvaise forme écartées au chargement ; 65 combinaisons testées).
- [x] Fenêtres : le focus entre dans la fenêtre et revient à l'élément d'origine ; Échap ferme le sélecteur et l'éditeur.
- [x] Double toucher sur la validation d'une série : une seule série. Poids hors de 0–1 000 kg et plus de 500 répétitions refusés.
- [x] Textes « NaN » / « undefined » dans le détail d'anciennes séances corrigés.
- [x] 5 thèmes × 7 écrans × 3 largeurs et 4 fenêtres : aucun débordement. Chargement : accueil affiché en 0,6 s avec un processeur 4 fois plus lent.
- [x] Suite de tests rangée dans le dépôt (`tests/`, 26 scénarios, `bash tests/lancer.sh`).
- [ ] **Au moment de publier** : `PREMIUM_VERROUILLE` (js/premium.js) est à `false` pour que tout reste ouvert pendant les tests ; le passer à `true` après avoir branché le paiement, et retirer l'essai gratuit local ainsi que le « mode développeur » (7 touchers sur la version dans Réglages).

## Barre du bas qui se décolle — v135

- [x] Les corrections calculées (v127, v133) ne pouvaient pas voir le bug : pendant qu'il se produit, toutes les mesures de la page restent cohérentes entre elles. Cause : la fenêtre de la page elle-même est décalée par iOS (app installée).
- [x] Parade de fond : dans l'app installée, le document ne défile plus, c'est `<body>` qui défile (`js/coque.js`). La fenêtre n'a plus de raison de bouger. Toute la suite de tests passe dans les deux montages (`COQUE=1`).
- [x] Relevé « fenêtre plus courte que l'écran » dans Réglages › Anomalies d'affichage, pour confirmer ou écarter l'autre bug iOS 26 (fenêtre rétrécie après le clavier).
- [ ] À confirmer sur ton iPhone. En cas de souci, coupure possible : `localStorage.gymcoach.coque = "0"`.

## Types de série (échauffement, dégressive, échec) : fait en v137

État au 12/12/2026 : v136 sur la branche `feat/concurrence-manques` (poussée, non fusionnée dans `claude/gym-workout-app-mtovn9`). Import Strong/Hevy, mensurations et récupération faits et testés (`tests/ci1.js`, suite complète 37 sur 37 avant les derniers correctifs de l'import). Voir `docs/CONCURRENCE.md`.

À faire :
- [x] Dégressive et échec : `set.type` sur la série de travail (absent = normale). L'échauffement est rangé à part dans `ex.echauffements` (live et historique), pas dans `ex.sets` : tous les calculs qui lisent `sets` l'ignorent sans modification. Choix du type : pastilles de la liste (`typesChips`, `js/workout.js`), bouton « type » du pied du plein écran (`peTypeSuivant`). Un échauffement validé n'ouvre pas de repos.
- [x] Décision prise le 12/12/2026 : l'échauffement ne compte ni dans le volume, ni dans les records, ni dans les stats.
- [x] L'import reprend les échauffements (à part) et convertit `dropset` et `failure`.
- [x] Vérifié le 18/12/2026 sous Windows (Chromium de Playwright dans `CHROME`) : 42 scripts sur 42, aussi en `COQUE=1`. `tests/ts1.js` couvre les types de série, `tests/ts2.js` la modification d'un échauffement, `tests/ci1.js` l'import.
- [x] v139 : un échauffement validé se modifie comme une série (poids, reps ou temps ; toucher sa ligne). L'historique affichait déjà les échauffements dans le détail de la séance, et il n'existe pas de modification d'une séance passée.
- [x] Repos après un échauffement : 45 s par défaut, réglable dans Réglages (0 pour aucun). Testé par `ts1` et `ts2` (v140).
- [ ] Pas de test possible sur téléphone ici : l'import n'a pas été essayé avec ton propre export.

## Mode vacances — v145

- [x] Pendant le mode vacances, une semaine où l'objectif n'est pas atteint ne casse plus la série (et ne l'allonge pas). Historique, records et volumes ne changent pas ; la moyenne de séances par semaine ne compte pas les jours de vacances.
- [x] Proposé sur l'accueil dès que 2 séances prévues sont manquées (objectif 3/sem. → 5 jours sans séance ; 4/sem. → 4 ; 2/sem. → 7). Accepté, il couvre aussi les jours déjà manqués et annonce la série récupérée ; « Non » ne relance plus pour la même absence.
- [x] S'arrête tout seul à la séance suivante, ou par « Je reprends ». Marche/arrêt aussi dans Réglages › Entraînement.
- [x] Semaines en pause marquées (soleil) dans le calendrier et dans la carte Série.
- [x] Corrigé au passage : la série se cassait à chaque changement d'heure (semaines comptées en 7 × 24 h).

## Premium : essai, offre de bienvenue, nouvelles options — v146

- [x] Étape « Va plus loin » dans le parcours de bienvenue (avant « Ton programme est prêt ») : comparatif gratuit / premium, formules annuelle (−33 %) et mensuelle, essai de 7 jours, offre de bienvenue (−40 % sur la 1re période du 1er abonnement, puis prix normal). La page Premium reprend la même présentation.
- [x] Réservés au premium en plus : mode vacances, voix du décompte, mensurations, accueil personnalisé. Sans premium, les données sont gardées et reviennent avec le premium ; des vacances en cours s'arrêtent (les semaines déjà couvertes restent protégées).
- [x] Boutique branchée en v234 (js/achats.js), 7 jours gratuits dans l'app, remise de bienvenue sur le site seulement. Ancienne note : configurer l'essai et l'offre de bienvenue (voir `docs/app-store.md`, l'App Store n'enchaîne pas essai gratuit et prix réduit dans une même offre de lancement), et remplacer l'achat simulé de `Facturation` par le vrai paiement.

## Unité kg ou lb : fait en v147

- [x] Réglage « Unité de poids » dans Réglages (kg par défaut). Stockage toujours en kg : `versAff` à l'écriture dans la page, `versKg` à la lecture d'un champ (`js/unite.js`).
- [x] Converti : saisie et résumés de séance, plein écran (objectif, montée en charge, fantôme, disques), pavé (pas, barres, disques), historique et son édition, stats d'exercice et graphiques, volume, analyses, poids de corps, nutrition, outils 1RM et disques.
- [x] Matériel en lb : barre 45, disques 45, 35, 25, 10, 5 et 2,5, pas de 2,5 à 25. Pas et barre mémorisés à part pour chaque unité.
- [x] Restent en kg : l'export CSV (`poids_kg`), les textes d'aide et le parcours de bienvenue (fait avant le choix de l'unité).
- [x] Testé par `tests/un1.js`.

## Photos de progression : fait en v148

- [x] Onglet Photos dans Suivi, photos rangées dans IndexedDB (`js/photos.js`), réduites à 1600 px de grand côté en JPEG
- [x] Comparaison avant/après : deux dates, curseur au doigt et au clavier, changement de date en fondu
- [x] Écart en jours et en poids (pesée la plus proche, à 7 jours au plus)
- [x] Suppression avec confirmation, photos gardées au rechargement
- [x] Test `tests/ph1.js`
- [x] Réservé au premium depuis v152 : sans premium, l'onglet montre un exemple de comparaison (début net, miniatures floutées, bouton Débloquer). Les photos déjà rangées ne sont jamais effacées, elles reviennent avec le premium. Test dans `tests/prem2.js`

## Score de force : fait en v149

- [x] Barème : van den Hoek DJ et al., « Normative data for the squat, bench press and deadlift exercises in powerlifting: Data from 809,986 competition entries », J Sci Med Sport 2024;27:734-742, doi 10.1016/j.jsams.2024.07.005, licence CC BY. Tableaux 3 et 4 recopiés tels quels (déciles 90 à 10, par sexe et 5 tranches d'âge) dans `BAREME_FORCE` (js/ui.js). PDF lu à la main, les sites refusent les robots.
- [x] Force relative = 1RM estimé (Epley) / poids de corps (dernière pesée, sinon poids du profil nutrition). Pas de score au-delà de 10 répétitions, Epley n'y tient plus.
- [x] Case « Score de force » dans les stats du squat barre, du développé couché barre et du soulevé de terre : ratio, tranche de percentiles, source citée. Sans sexe ni poids, elle dit quoi remplir ; sans âge, elle prend 18-35 ans et le signale.
- [x] Dit à l'écran que la référence, ce sont des compétiteurs : le 50e percentile y est déjà un très bon niveau de salle.
- [x] Test `tests/sf1.js` (12 vérifications).
- [ ] Plus tard, si demandé : tableaux 5 et 6 (par catégorie de poids), variantes (haltères, barre hexagonale), qui n'ont pas de barème publié.

## Plein écran réservé au premium : fait en v154

- [x] Sans premium, le bouton plein écran d'un exercice porte un diamant. Le toucher ouvre la page Premium avec la raison et un aperçu (nom de l'exercice net, charge et repos floutés)
- [x] Ligne « Mode plein écran » dans le comparatif gratuit / premium et dans la liste des avantages
- [x] Test dans `tests/prem2.js` (diamant, page premium, plein écran resté fermé)

## Vues 3D des exercices : prototype en v155 (182 exercices depuis la v177)

- [x] Mannequin 3D fabriqué par `outils/3d` ; corps massif et naturel depuis la v156, à partir du modèle libre MakeHuman (CC0, usage commercial permis)
- [x] Développé couché, soulevé de terre et curl barre : choix « Schéma / 3D » dans la fiche. Le schéma reste la vue par défaut
- [x] 3D en direct : rotation au doigt, zoom à deux doigts, angles, pause, vitesse, muscles visés en orange, hors ligne après la première ouverture
- [x] Style « planche d'anatomie » (v160) : peau dessinée avec fibres, muscle visé en orange, fond blanc
- [x] Vidéo Blender : essayée en v161, écartée en v162 (la 3D se regarde sous tous les angles). `outils/3d/rendu.py` reste utile pour des visuels de la fiche App Store
- [x] Test `tests/v3d1.js`
- [x] v166 : tête de mannequin sans visage, corps plus naturel, deux styles « Lisse » et « Anatomie » dans la vue 3D
- [x] v170 : style « Anatomie » retenu, tête ovale et corps moyen (« enrobe-2 »)
- [x] Essai sur iPhone : fluide ; choix fait : la 3D
- [x] Les 205 exercices sont en 3D (v231)
- [x] v171 : tirage vertical avec sa poulie haute complète ; fond foncé dans les thèmes sombres, blanc dans les clairs
- [x] v172 : 8 exercices à la poulie de plus (tirages, face pull, triceps, curls) ; `outils/3d/controle.py` mesure les contacts
- [x] v173 : famille poulie complète (22 exercices)
- [x] v174 : exercices à la barre (25) ; un fichier 3D par exercice (`3d/ex`), le corps à part
- [x] v175 : exercices aux haltères et kettlebell (38)
- [x] v176 : exercices sur machine (42)
- [x] v177 : exercices au poids du corps (55)
- [x] v178 : 3D gratuite pour les 10 exercices les plus connus (`VUE3D_GRATUITS`, js/vue3d.js), réservée au premium pour les 172 autres (diamant, exemple dans la fiche, bouton Débloquer). Le verrou ne s'applique qu'avec `PREMIUM_VERROUILLE`

## Nouveau nom : Ciselé — v242

« Carat » est une marque déposée dans l'UE (Dentsu, logiciels et formation) : l'app s'appelle Ciselé. L'unité gagnée à l'entraînement reste le carat.

- [x] Nom changé partout où il se voit (app, logo d'entrée, exports, pages légales, fiche, projets natifs, pseudo réservé)
- [x] Identifiant de l'app : `fr.crescit.cisele` (extension : `fr.crescit.cisele.widget`), abonnements `cisele.premium.annuel` et `cisele.premium.mensuel`
- [x] Inchangés exprès : clés `gymcoach.*` et `carat.*` (données enregistrées), noms de code (`CaratWidget`, `CaratViewController`)
- [x] Supabase > SQL Editor : `serveur/club.sql` repassé le 30/12 (le pseudo est réservé)
- [x] Supabase > Authentication : modèles d’e-mail recollés (Magic link, Confirm sign up, Reset password), sujet « Ton code Cisele », expéditeur « Cisele »
- [x] Google Auth Platform : nom de l’écran de consentement « Cisele »
- [ ] Stripe : rien de créé ; nommer le produit « Cisele Premium » quand le paiement sur le site sera activé

## Bilans des années — v243

- [x] Carte du bilan sur l'accueil du 15 décembre au 15 janvier, et elle reste après l'avoir vu
- [x] Onglet « Bilans » dans le Suivi (trophée) : toutes les années ; les boutons sous le graphique « Année » sont retirés

## Nom sans accent : Cisele — v244

- [x] Le nom affiché s'écrit « Cisele » partout (app, logo, pages, e-mail, fiche, projets natifs) ; Google refusait l'accent

## Connexion par mot de passe — v245

- [x] E-mail et mot de passe, création de compte, « Mot de passe oublié » par code ; le code seul et Google restent
- [x] Supabase : modèle « Reset password » (`serveur/mail-mdp.html`), « Confirm email » activé, longueur minimale 8
- [x] Essayer avec une vraie adresse : « mot de passe oublié » essayé par Ethan le 31/12 (création de compte pas essayée à part)
