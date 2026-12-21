# Concurrence : ce qui manque ailleurs, ce qui manquait ici

Relevé du 12/12/2026. Complète `docs/INSPIRATIONS.md` (écran de séance, 15/11) avec une vue d'ensemble des fonctions et des manques. La plupart des sources sont des comparatifs publiés par les éditeurs eux-mêmes (Jefit, Alpha Progression, Boostcamp) ou des fiches de stores : à lire comme des indices, pas comme des mesures. Les plaintes d'utilisateurs viennent d'avis isolés.

## Ce que font les autres

| App | Points forts | Ce qui manque ou fait défaut |
|---|---|---|
| Hevy | Interface très appréciée, communauté et fil social, apps montre, saisie dans le navigateur, types de série (échauffement, dégressive, échec), carte musculaire pendant la séance, synchro Strava, Hevy Trainer (février 2026) qui génère un programme et progresse tout seul. 2,99 $/mois ou 74,99 $ à vie | Mensurations réservées à Pro. Utilisateurs : pas de Garmin, pas de nutrition ni de suivi d'habitudes, bibliothèque à compléter à la main, minuteur de repos pas toujours automatique, notes par série absentes selon les avis |
| Strong | Journal minimaliste et rapide, RPE | Gratuit limité à 3 routines, calculateur de disques en PRO, pas de RIR, peu de nouveautés selon un ancien utilisateur, séances perdues au-delà de 1 000 séances (avis isolé), passage iPhone vers montre peu fiable |
| Fitbod | Programmation automatique, tient compte de la récupération | Tout est payant après 3 séances d'essai |
| JEFIT | Très grosse bibliothèque, analyses | Gratuit avec pubs, plans « experts » payants (Elite 12,99 $/mois) |
| Alpha Progression | Programmation et progression poussées | 79,99 $/an, essai de 14 jours |
| Boostcamp | Programmes d'entraîneurs, carte musculaire | Pas d'app Apple Watch native. Selon Boostcamp, aucune des quatre autres ne donne un score de force global comparable entre exercices |

Sources : [Jefit, Fitbod vs Strong vs Jefit vs Hevy](https://www.jefit.com/blog/fitbod-vs-strong-vs-jefit-vs-hevy), [Alpha Progression vs Hevy](https://alphaprogression.com/en/blog/alpha-progression-vs-hevy), [Boostcamp, meilleures apps](https://www.boostcamp.app/best/workout-apps), [Hevy, mises à jour](https://www.hevyapp.com/community-updates/july-26/), [Hevy Trainer](https://www.hevyapp.com/announcing-hevy-trainer/), [Hevy 3.0.15](https://www.apkmirror.com/apk/hevy-gym-workout-tracker/hevy-gym-log-workout-tracker/hevy-gym-log-workout-tracker-3-0-15-release/), avis App Store et [Capterra](https://www.capterra.com/p/10015732/Hevy-Coach/reviews/?page=3).

## Où se situe GymCoach

Déjà là, et souvent gratuit alors que les autres le font payer : calculateur de disques et montée en charge, RIR, super sets, double progression (« Viser »), volume par muscle contre repères MEV/MAV/MRV avec mannequin, fantôme de la séance d'avant, carte de séance à partager, schémas animés calculés pour 180 exercices, repos réellement pris à la seconde, hors ligne, sans compte, 5 thèmes, export JSON, notification de fin de repos.

## Manques constatés et décisions

| Manque | Vu chez | Statut |
|---|---|---|
| Quitter une autre app sans perdre son historique | Hevy et Strong exportent leur historique en CSV (format décrit par les deux apps) | **Fait (v136)** : Réglages, Sauvegarde, « Strong / Hevy ». Aperçu avant import, unités kg ou lb, réimport sans doublon |
| Mensurations (tour de bras, taille…) | Hevy Pro, Fitbod | **Fait (v136)** : carte du Suivi, écart avec le relevé précédent, courbe |
| Savoir quels muscles sont reposés | Fitbod seule | **Fait (v136)** : carte « Récupération », règle écrite à l'écran (36 h + 6 h par série, 48 à 96 h). Estimation, pas une mesure |
| Types de série : échauffement, dégressive, échec | Hevy, Strong, Jefit | **Fait (v137).** Pastilles Normale, Échauffement, Dégressive, À l'échec dans la liste, bouton de type dans le plein écran, type modifiable sur une série validée. Décision d'Ethan le 12/12/2026 : l'échauffement ne compte ni dans le volume ni dans les records (ni séries prévues, ni progression). Il est rangé à part (`echauffements` de l'exercice), donc ignoré par tous les calculs. Dégressive et échec comptent comme des séries normales, avec une étiquette. L'import les reprend |
| Unité livres | Toutes | **Fait (v147).** Réglage kg ou lb dans Réglages. Tout reste stocké en kg et se convertit à la saisie et à l'affichage : séance, plein écran, pavé, historique, stats, poids de corps. En lb, barre de 45 et disques de 45, 35, 25, 10, 5 et 2,5 |
| Photos de progression | Hevy Pro, apps de transformation | **Fait (v148).** Rangées dans IndexedDB, réduites à 1600 px, comparaison avant/après au curseur avec l'écart de poids. Elles restent sur l'appareil. Réservées au premium depuis v152 (aperçu verrouillé sans premium) |
| Score de force global (1RM contre poids de corps) | Absent partout selon Boostcamp | **Fait (v149).** Par exercice (squat, développé couché, soulevé de terre) : 1RM estimé / poids de corps, placé dans les déciles de van den Hoek et al. 2024 (809 986 participations de powerlifting, CC BY), source citée à l'écran |
| Cardio (distance, durée) | Hevy, Jefit | Piste, hors du cœur « musculation » du produit |
| Apple Santé, Strava, Garmin, montre | Hevy (Strava, montre) | Demande du code natif ou un compte développeur, voir `docs/feuille-de-route.md` |
| Synchro entre appareils, fil social | Hevy | Demande un serveur, contraire au positionnement « sans compte » tant que ce n'est pas voulu |
| Coach IA, programme qui se règle seul | Hevy Trainer, Fitbod | Demande un serveur et une clé d'API, voir feuille de route point 6 |

## Ce que l'import ne fait pas

- Les séries d'échauffement sont importées à part, hors volume et records. Les types `dropset` et `failure` deviennent dégressive et à l'échec.
- Un exercice que la bibliothèque ne reconnaît pas reste dans l'historique sous son nom d'origine (groupe deviné par le nom, sinon « autre »). Il compte dans le volume et le nombre de séries, mais pas dans le volume par muscle s'il n'a pas de groupe.
- Strong n'indique pas l'unité du fichier : elle est demandée à l'écran.
- Les supersets, les notes d'exercice et les distances ne sont pas reprises.
- Un nom d'exercice « à vérifier » pour le résolveur est refusé plutôt que deviné : le test sur de vrais exports a montré que « Leg Extension (Machine) » donnait une extension de mollets. Sans la parenthèse, on ne retire que barre, machine, poulie et poids du corps, jamais haltères.

## Vérification de l'import (12/12/2026)

Quatre exports réels publiés sur GitHub (un Hevy, trois Strong, dont un de 1 903 séries sur 86 séances) relus par l'import, puis comparés à un décompte indépendant (séances, séries, volume, échauffements) : identiques. Le gros fichier importé dans l'app donne un Suivi sans erreur en 74 ms. Formats confirmés sur ces fichiers : champs vides sans guillemets, durée « 1h 43m » ou « 38min », date Strong « 2020-09-15 11:22:57 », date Hevy « 30 Jun 2025, 19:56 », colonnes Hevy et Strong comme décrites ci-dessus. Pas confirmé : l'export Hevy en .tsv (lu, mais testé seulement sur un fichier converti à la main), l'export Strong d'une app réglée dans une autre langue que l'anglais.
