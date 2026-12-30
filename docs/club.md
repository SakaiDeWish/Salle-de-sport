# Le club : ce qui est fait, ce qui reste à décider

Le serveur est écrit (`serveur/club.sql`) et l'app sait s'en servir (`js/club-serveur.js`). Il reste à le coller dans Supabase (`serveur/README.md`, étape 7). Avant ça, ou sans compte, l'onglet montre un aperçu avec des personnes inventées, et le dit.

## Le vrai club : ce qui a été décidé

- **Personne d'inventé.** À l'ouverture, seuls les 45 programmes de l'app sont là (14 de Cisele, 31 connus), signés Cisele, avec les vrais favoris et les vrais avis.
- **Le serveur décide qui voit quoi**, jamais le téléphone. Les tables ne sont pas accessibles : tout passe par des fonctions `club_…`.
- **Les photos ne vont qu'aux amis.** Aucun filtre automatique ne relit les images : une photo que des inconnus ne voient pas n'a pas besoin de l'être avant publication. Les autres voient la séance avec une illustration.
- **Les textes passent par un filtre** : liens, adresses, numéros et mots refusés.
- **Trois signalements de personnes différentes masquent**, puis quelqu'un tranche depuis l'app (« À relire »).
- **Une salle, c'est une adresse** : deux personnes sont dans la même salle si le lieu OpenStreetMap ou le nom complet est le même. Deux Basic-Fit de la même ville restent distincts.
- **Des limites par jour** : 10 publications, 5 programmes, 30 avis, 200 abonnements.

## Ce que disent les recherches, et ce qu'on en a tiré

| Constat | Choix dans Cisele |
|---|---|
| Boostcamp vit de ses programmes : chacun peut en créer, les publier, les noter ([Fortune](https://fortune.com/article/how-boostcamp-hit-one-million-users/)). Hevy laisse copier la séance d'un autre ([Hevy](https://www.hevyapp.com/features/athlete-workouts/)). | Les programmes sont le premier écran, et s'ajoutent d'un toucher. |
| Un tri au seul nombre de favoris laisse les premiers arrivés devant pour toujours (raisonnement, pas une étude). | « En ce moment » compte les favoris du mois, « Les plus aimés » le total, et une place est gardée à un programme récent. |
| Sur 329 coureurs, recevoir des encouragements fait courir plus et plus souvent ([Franken et al., 2023](https://www.sciencedirect.com/science/article/pii/S0378873322000909)). | Un « Bravo » d'un toucher, avec les images de ceux qui l'ont mis, comme sur Strava. Un défi du mois en commun. |
| Les classements motivent surtout ceux qui sont devant ; les mal classés décrochent souvent. Les études ne sont pas unanimes. Montrer seulement ses voisins semble mieux accepté ([Chou, avis de praticien](https://yukaichou.com/gamification-study/why-most-leaderboards-fail-and-how-to-fix-yours-in-5-steps/)). | Groupes de 30 du même niveau, remis à zéro le lundi. Le bas du groupe n'est pas montré, et on peut se retirer. |
| Les images de corps « parfaits » et l'importance donnée aux « j'aime » semblent aller avec une moins bonne image de soi ; les données sur les adolescents sont minces ([étude exploratoire, 2025](https://formative.jmir.org/2025/1/e70964)). | Pas de classement des photos ni des bravos. Le fil montre d'abord la séance et ses chiffres. Chacun peut prendre du matériel, sa pierre ou sa propre photo comme image. |
| Strava a été critiqué pour ses réglages publics par défaut ([Yahoo](https://malaysia.news.yahoo.com/strava-users-call-apps-creepy-111100166.html)). | Pseudo seulement, profil privé possible, séances jamais publiées sans le demander. |
| Un fil vide fait fuir ; il faut du contenu avant d'ouvrir et un usage utile seul ([Unusual Ventures](https://www.unusual.vc/build-an-engaged-online-community/), [Andrew Chen](https://andrewchen.com/?p=3359)). | Ouvrir d'abord les programmes, avec une dizaine signés Cisele. Le fil et les photos ensuite. |

Les études ont été lues par leurs résumés dans les résultats de recherche, pas en entier : à relire avant de s'appuyer dessus publiquement.

## Les programmes connus (v236)

31 programmes écrits dans `js/programmes-connus.js`, avec les mots de Cisele, jamais le texte de leur auteur. Les noms cités disent d'où vient la méthode.

| Choix | D'où il vient |
|---|---|
| « Les plus suivis au monde » | Visites de septembre 2025 à août 2026 ([Lift Vault](https://liftvault.com/programs/popular/)) et inscrits ([Boostcamp](https://www.boostcamp.app/programs/all)). Les plans de préparation de compétition (Candito, Calgary, Sheiko, Bullmastiff) sont laissés de côté. |
| « Soutenus par les études » | Aucune étude ne compare ces programmes entre eux, sauf le 10×10 contre 5×10 (Amirthalingam 2017, Hackett 2018) et l'ordre volume, vitesse, force (Zourdos 2016). Les autres suivent ce que montrent les synthèses : Ramos-Campo 2024, Currier 2023, Pelland 2025, Baz-Valle 2022, Moesgaard 2022, Iversen 2021. |
| Formats français | Full body, half body, split et PPL sont les plus pratiqués ([Fitness Boutique](https://www.fitnessboutique.fr/blogs/conseils-nutrition/full-body-half-body-ou-split-comment-choisir-son-type-dentrainement-html)). |

Le max d'entraînement vaut 90 % du max estimé (Epley). Les pourcentages du programme en neuf séries viennent de tables publiques et sont proches de l'original, pas garantis identiques.

## Trouver un programme

| Constat | Choix |
|---|---|
| Sur mobile, un défilement horizontal passe inaperçu sans indice fort, et il ne faut pas trop d'éléments ([NN/g](https://www.nngroup.com/articles/mobile-carousels/)). | La carte suivante dépasse toujours, huit programmes au plus par rangée, puis « Tout voir ». |
| Le défilement automatique gêne la lecture ([Baymard](https://baymard.com/research-articles/homepage-carousel)). | Rien ne bouge sans le doigt. |
| Des rangées nommées font explorer plus longtemps et paraissent plus variées qu'une liste ([synthèse](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10450519/)). L'ordre des rangées compte ([étude](https://arxiv.org/pdf/2307.01866)). | Une rangée par catégorie, celle de l'objectif de la personne en tête. |
| Une explication courte aide à faire confiance ; une proposition qui tombe à côté fait l'inverse ([étude](https://arxiv.org/pdf/2508.07980)). | « Exactement ta demande », ou ce qui diffère : « Presque : 4 séances au lieu de 3 ». Pas de pourcentage. |

La phrase « Je veux prendre du muscle, en 3 séances par semaine, en salle » remplace les filtres. Elle part du profil déjà rempli. Chaque mot souligné ouvre la roulette de l'iPhone, et les cartes glissent à leur nouvelle place.

## Les personnes

Un pseudo unique par personne, sans distinguer majuscules ni accents. « Amis » : les deux se suivent. « À découvrir » dit toujours pourquoi (te suit déjà, même objectif, même rythme, pierre proche) et ne dit rien quand l'app ne sait rien. Un profil privé reçoit des demandes, à accepter ou refuser en haut du fil.

## S'entraîner avec les autres

| Constat | Choix |
|---|---|
| Hevy compare deux personnes (séances, volume, exercices communs) et classe ses amis sur 38 exercices ([aide Hevy](https://help.hevyapp.com/hc/en-us/articles/38223346135191-How-to-Compare-Your-Progress-With-Friends-on-Hevy), [classement](https://www.hevyapp.com/features/gym-leaderboard/)). | Sur chaque profil, ses meilleures séries à côté des siennes. Le classement s'ouvre sur ses amis et se règle d'une phrase : « Je me compare à mes amis sur le squat ». |
| OneRack et OutLift laissent choisir sa salle et s'y classer ([OneRack](https://apps.apple.com/us/app/id6741083045), [OutLift](https://apps.apple.com/app/id6760326192) ; dit par leurs éditeurs). | « Ma salle », facultative, écrite librement. |
| Les fonctions de comparaison ont des effets inégaux, et une comparaison imposée fait fuir ([étude JMIR, 2023](https://humanfactors.jmir.org/2023/1/e41239/PDF), et une expérience de 2026 où le rang ne change pas l'envie de progresser : [JMIR](https://www.jmir.org/2026/1/e85823)). Lu dans les résumés. | La personne choisit avec qui et sur quoi. On montre une charge à viser à la prochaine séance, seulement si elle est à moins de 10 %. On peut ne pas y être. |

Tout ce qu'on voit sert à s'entraîner : la séance de quelqu'un se refait avec ses propres charges, son programme se copie, sa salle se cherche.

Records, programme et salle ne sont montrés qu'aux amis au départ (la salle dit où quelqu'un se trouve plusieurs fois par semaine). Côté serveur, c'est lui qui doit filtrer selon `voit`, jamais le téléphone : `membres`, `membre` et `classement(qui, quoi)` ne renvoient que ce que la personne a le droit de voir. `salles` propose les noms déjà écrits.

## Les avis

Note de 1 à 5 et commentaire, un seul avis par personne et par programme, modifiable. Le tri « Les mieux notés » corrige les petites moyennes : deux avis à 5 ne passent pas devant cent avis à 4,8. Côté serveur : refuser qu'un auteur note son propre programme, filtrer les textes, et faire lire les signalements.

## Obligations

- **Apple**, [règle 1.2](https://developer.apple.com/app-store/review/guidelines/) : filtrer ce qui est publié, permettre de signaler et répondre vite, bloquer les personnes abusives, afficher un contact. Un compte créé dans l'app doit pouvoir se [supprimer dans l'app](https://developer.apple.com/support/offering-account-deletion-in-your-app).
- **Europe (DSA)** : tout hébergeur de contenus doit offrir un [moyen de signaler](https://shift-avocats.com/dsa-obligations-hebergeurs/) et agir vite.
- **Mineurs** : en France, sous 15 ans, l'accord d'un parent est aussi nécessaire pour certains traitements ([CNIL](https://cnil.fr/fr/recommandation-4-rechercher-le-consentement-dun-parent-pour-les-mineurs-de-moins-de-15-ans)). D'où « 15 ans ou plus ». La loi sur les réseaux sociaux et les moins de 15 ans [bouge encore](https://www.informatique-mania.com/reseaux-sociaux/loi-reseaux-sociaux-moins-15-ans/) : à revérifier avant l'ouverture.
- La politique de confidentialité décrit le club. Dans la fiche App Store, déclarer les contenus publiés par les membres (classification d'âge et confidentialité).

## Le serveur proposé : Supabase

Base de données, comptes et photos au même endroit. Offre gratuite : environ 500 Mo de données, 1 Go de photos et 50 000 utilisateurs par mois, mais le projet s'endort après une semaine sans visite et n'est pas sauvegardé. L'offre payante est à 25 $ par mois ([comparatif](https://makerkit.dev/blog/saas/supabase-pricing) ; chiffres à vérifier sur supabase.com). Les comptes [sans adresse](https://supabase.com/docs/guides/auth/auth-anonymous) existent, et peuvent devenir de vrais comptes plus tard.

Les carats sont calculés sur le téléphone, donc falsifiables : le serveur borne les valeurs, sans pouvoir les vérifier. Quelqu'un doit lire les signalements : c'est la vraie charge du projet.

## Ordre conseillé

1. Programmes : proposer, favoris, mise en avant, signalement.
2. Classement de la semaine.
3. Fil et photos, quand il y a assez de monde pour que quelqu'un réponde et quelqu'un pour modérer.

## Les photos

Elles viennent d'Unsplash (liste et licence : `images/club/SOURCES.md`). Aucun visage reconnaissable : une vraie personne ne doit pas passer pour un membre inventé.
