# Comptes et sauvegarde en ligne

L'app est prête. Il manque un serveur à toi : un projet Supabase gratuit. Compte environ 30 minutes, depuis un ordinateur.
Tant que les étapes 1 à 3 ne sont pas faites, l'app n'affiche rien et n'envoie rien.

## 1. Le projet (5 min)

1. Va sur supabase.com, crée un compte, puis **New project**.
2. Nom : `carat`. Région : **Europe** (Paris ou Francfort). Mot de passe de la base : laisse Supabase le générer et garde-le dans ton gestionnaire de mots de passe.
3. Une fois le projet prêt, ouvre **SQL Editor**, colle tout le contenu de `serveur/schema.sql`, puis **Run**. Il doit répondre « Success ».

## 2. Google (15 min)

1. Sur console.cloud.google.com, crée un projet `Carat`.
2. Ouvre **Google Auth Platform** (écran de consentement) : nom `Carat`, type **External**, puis publie-le. Garde seulement les accès de base : adresse e-mail et profil.
3. **Clients**, **Create client**, type **Web application**.
4. Dans **Authorized redirect URIs**, colle l'adresse que Supabase affiche dans **Authentication > Sign In / Providers > Google**. Elle finit par `/auth/v1/callback`.
5. Google donne un identifiant et un secret : colle-les tous les deux dans cette même page de Supabase, active Google, enregistre. Le secret ne va nulle part ailleurs.

## 3. Relier l'app (5 min)

1. Dans Supabase, **Authentication > URL Configuration** :
   - Site URL : `https://sakaidewish.github.io/Salle-de-sport/`
   - Redirect URLs : la même adresse.
2. Dans **Project Settings > API Keys**, copie la clé **publishable** (elle commence par `sb_publishable_`). L'adresse du projet ressemble à `https://abcdefgh.supabase.co`.
3. Donne ces deux valeurs à Claude, ou écris-les en haut de `js/compte.js` (`COMPTE_URL` et `COMPTE_CLE`).

Ces deux valeurs sont publiques par nature : elles sont visibles dans l'app de tout le monde, et ce sont les règles de `schema.sql` qui protègent les données.
**Ne donne jamais** la clé `secret` ou `service_role`, le mot de passe de la base, ni le secret de Google : ni à Claude, ni dans le code.

Ensuite, remplace le texte de `confidentialite.html` par celui de `serveur/confidentialite-compte.md`, le jour même.

## 4. L'e-mail (quand tu veux)

L'e-mail marche avec un code à taper, pas avec un lien : sur iPhone, un lien ouvrirait Safari et pas l'app de l'écran d'accueil.
L'envoi inclus dans Supabase n'écrit qu'aux membres de ton équipe et se limite à 2 e-mails par heure. Il faut donc un service d'envoi, avec un nom de domaine à toi en général.

1. Crée un compte chez un service d'envoi (Resend, Brevo…) et vérifie ton domaine.
2. Dans Supabase, **Authentication > Emails > SMTP Settings** : colle les réglages donnés par ce service.
3. Dans **Email Templates**, modifie **Magic link** et **Confirm sign up** : enlève le lien et mets
   `<p>Ton code Carat : <strong>{{ .Token }}</strong></p>`
4. Passe `COMPTE_MAIL` à `true` dans `js/compte.js`.

## 5. Apple (à la publication)

Sur l'App Store, une app qui propose Google doit aussi proposer une connexion équivalente qui protège la vie privée : en pratique, Apple.
Il faut le compte développeur Apple payant. On active Apple dans Supabase, puis `COMPTE_APPLE` à `true`.
Dans l'app native, la connexion Google et Apple demande en plus une petite extension : Google y est masqué en attendant.

## Ce que ça coûte

Gratuit au départ : 500 Mo de données, 1 Go de photos, 50 000 personnes actives par mois.
Un projet gratuit se met en pause après une semaine sans visite : l'app continue de marcher et garde tout sur le téléphone, il suffit de le relancer depuis Supabase.
La formule payante commence à 25 $ par mois. Prix relevés en décembre 2026, à revérifier sur supabase.com/pricing.
Avec environ 300 Ko par photo, 1 Go contient à peu près 3 000 photos : c'est la première limite que tu rencontreras.

La formule gratuite n'inclut pas de copies de secours du serveur. Les données restent aussi sur chaque téléphone, et l'export par fichier est toujours là.

## Vérifier sur ton iPhone

1. Ouvre Carat depuis l'écran d'accueil, Réglages, Compte, Me connecter, Google.
2. Après Google, tu dois revenir dans Carat, connecté. C'est le seul point qui ne se teste pas ici : certains iPhone gardent la page de Google ouverte dans une fenêtre à part.
3. Ajoute une séance, puis connecte-toi sur un autre appareil : elle doit y être.
