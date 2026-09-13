# 🎸 ChordGuiTab — application communautaire

Next.js 15 (App Router) + Supabase (auth, Postgres, RLS), déployable sur Vercel.

- Deux **thèmes** : éditorial sombre (accent ambré) et papier clair (accent bleu),
  ou suivi du réglage système
- Affichage des listes en **rangées ou en cartes**, au choix, partout
- Travaillé pour le **RGAA 4.1** : focus visible, noms accessibles, étiquettes,
  régions de statut, mouvement réductible
- Interface **français / anglais**, sélecteur dans la barre de navigation
- Comptes membres (lien magique e-mail ou Google), pseudo et avatar généré
- Dépôt de chansons **soumis à validation** d'un administrateur
- Playlists personnelles ou publiques : glisser-déposer, lecture aléatoire,
  répétition, « lire ensuite », duplication, recueil imprimable
- Lecture : transposition, capo, diagrammes d'accords, défilement automatique,
  vidéo YouTube avec boucle A/B et repères de section synchronisés

## 1. Créer le projet Supabase

1. <https://supabase.com> → **New project**.
2. **SQL Editor** → exécuter les migrations **dans l'ordre**, toutes :

   ```
   0001_init.sql                        tables, triggers, RLS, buckets Storage
   0002_fix_guards_server_context.sql   garde-fous en contexte serveur
   0003_profiles_media_and_visibility.sql  avatars, pochettes, chansons privées
   0004_country_featured_likes_revision.sql provenance, mise en avant, j'aime
   0005_genre_and_defaults.sql          genre musical et valeurs par défaut
   0006_playlist_order_and_listing.sql  ordre atomique et vue des playlists
   0007_has_tab.sql                     colonne générée « contient une tablature »
   0008_has_tab_chordpro.sql            has_tab = « vraiment transcrite »
   0009_more_genres.sql                 neuf genres de plus
   ```

   Il n'y a pas de runner : les fichiers se collent à la main dans le SQL Editor.
   Un fichier commité n'est donc **pas** un schéma appliqué — en cas de doute,
   interroger la base plutôt que le dépôt.
3. **Authentication → Sign In / Providers** : activer *Email* (lien magique).

   Pour Google : activer *Google* et renseigner Client ID / Client Secret obtenus
   dans Google Cloud Console. Attention au sens de circulation, c'est l'erreur
   classique — Google ne connaît **jamais** l'URL du site :

   ```
   navigateur → Supabase /auth/v1/authorize?provider=google
              → Google (écran de consentement)
              → Supabase /auth/v1/callback     ← à déclarer dans Google
              → le site   /auth/callback       ← à déclarer dans Supabase
   ```

   Donc *Authorized redirect URIs* côté Google vaut
   `https://<ref-projet>.supabase.co/auth/v1/callback`, et les *Redirect URLs*
   côté Supabase valent `https://<votre-domaine>/**`.
4. **Authentication → URL Configuration** : `Site URL` = l'URL du site,
   `Redirect URLs` = `https://<votre-domaine>/auth/callback` (+ `http://localhost:3000/auth/callback`).
5. **Project Settings → API** : récupérer `Project URL` et la clé `anon`.

## 2. Lancer en local

```bash
cp .env.example .env.local   # puis renseigner les 3 variables
npm install
npm run dev
```

<http://localhost:3000>

## 3. Se nommer administrateur

Après votre première connexion (le profil est créé automatiquement), dans le SQL Editor :

```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'vous@example.com');
```

Cela marche parce que `auth.uid()` est `NULL` depuis le SQL Editor : le trigger
`profiles_guard_role_trg` ne bloque que les **sessions** non administratrices. C'est
le seul chemin pour le **premier** administrateur — il n'y a personne pour le nommer.

La page `/admin` devient accessible : file d'attente, publication, refus avec motif,
dépublication.

### Nommer les suivants

Une fois un administrateur en place, plus besoin de SQL : **/admin/membres** liste les
membres et porte un bouton « Promouvoir administrateur » par ligne. La promotion
demande confirmation — le rôle donne le droit de publier, refuser et supprimer les
chansons de tout le monde, et d'en promouvoir d'autres.

Trois choses à savoir :

- **On ne se retire pas son propre rôle.** Le bouton est grisé sur sa propre ligne, et
  `setUserRole()` refuse côté serveur — le bouton n'est que la politesse, une Server
  Action s'appelle sans lui. Sinon un clic de trop fermerait la porte de l'intérieur,
  et il faudrait repasser par le SQL Editor. Un autre administrateur, lui, peut vous
  rétrograder : il reste alors quelqu'un pour revenir dessus.
- **Aucune adresse e-mail n'est affichée.** Elles vivent dans `auth.users`, hors de
  portée d'une session normale. On identifie un membre par son pseudo, d'où le champ
  de recherche (pseudo ou nom affiché, 200 lignes au plus, administrateurs en tête).
- **La garde n'est pas dans la page.** Sous l'action il y a le trigger
  `profiles_guard_role_trg` et la policy `profiles_update_own` : un membre qui forge
  la requête se fait refuser par la base, pas par l'interface.

## 4. Déployer sur Vercel

```bash
npm i -g vercel
vercel
```

Ou : pousser le dépôt sur GitHub → <https://vercel.com/new> → importer le repo.

Variables d'environnement à définir dans Vercel (*Settings → Environment Variables*).
Trois obligatoires, deux facultatives — l'application démarre sans ces dernières et
désactive proprement la fonction correspondante.

| Variable | Obligatoire | Portée | Valeur |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | oui | navigateur | URL du projet Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | oui | navigateur | clé `anon` (publique par nature, protégée par RLS) |
| `NEXT_PUBLIC_SITE_URL` | oui | navigateur | `https://<votre-domaine>`, sans barre finale — URL canoniques et sitemap |
| `YOUTUBE_API_KEY` | non | **serveur seul** | clé YouTube Data v3, pour `/admin/import` |
| `NEXT_PUBLIC_GA_ID` | non | navigateur | `G-XXXXXXXXXX`, mesure d'audience |
| `GOOGLE_SITE_VERIFICATION` | non | **serveur seul** | preuve de propriété Search Console |

Cochez *Production*, *Preview* et *Development* pour les trois premières.
`NEXT_PUBLIC_SITE_URL` est le cas particulier : sur les déploiements de prévisualisation
l'URL change à chaque branche. Laissée à la valeur de production, elle fausse les URL
canoniques et le sitemap des previews — sans conséquence si les previews sont `noindex`.

**Elle ne décide pas du lien de connexion.** `LoginForm` construit le lien de retour à
partir de `window.location.origin`, et ne retombe sur la variable que côté serveur, où
elle n'est de toute façon jamais lue. Le lien suit donc toujours le domaine depuis
lequel on se connecte, sans dépendre d'une variable à tenir à jour — une variable
restée sur `localhost` envoyait sinon des liens de connexion vers localhost depuis le
site en ligne.

Après le premier déploiement, reportez le domaine dans *Authentication → URL
Configuration* de Supabase (*Site URL* et *Redirect URLs*), sinon les liens de
connexion renverront vers `localhost`. Pour couvrir les previews, ajoutez un motif
avec joker : `https://*-<votre-équipe>.vercel.app/**`.

> Une origine absente des *Redirect URLs* est **ignorée en silence** : Supabase retombe
> sur son *Site URL*. C'est le piège classique — on corrige la variable, le lien pointe
> toujours ailleurs.

### Envoi des e-mails

Les e-mails de connexion partent de Supabase, pas de l'application. Le service intégré
est fortement limité et réservé aux tests : passez par un SMTP à vous dans
*Project Settings → Authentication → SMTP Settings*. Avec Resend :
hôte `smtp.resend.com`, port `465`, utilisateur `resend`, mot de passe = une clé d'API
`re_…` en *Sending access*, expéditeur sur un domaine vérifié chez Resend. Pensez à
relever ensuite *Authentication → Rate Limits → Rate limit for sending emails*.

Les **gabarits** restent chez Supabase (*Authentication → Emails → Templates*) : le SMTP
n'est qu'un transporteur. Ils ne sont pas traduisibles par langue — l'application est
bilingue, ses e-mails ne le seront pas.

> La clé `service_role` n'est **pas** utilisée : toutes les requêtes passent par RLS
> avec l'identité de l'utilisateur. Ne la mettez jamais dans une variable `NEXT_PUBLIC_*`.
>
> Même règle pour `YOUTUBE_API_KEY` : sans préfixe, elle reste sur le serveur. La
> préfixer `NEXT_PUBLIC_` l'inlinerait dans le bundle du navigateur.

## Modèle de données

| Table | Rôle |
|---|---|
| `profiles` | profil public lié à `auth.users`, champ `role` (`user` / `admin`) |
| `songs` | chanson ChordPro, `status` = `draft` → `pending` → `published` / `rejected` |
| `favorites` | favoris, strictement privés (clé `user_id, song_id`) |
| `playlists` | playlists, `is_public` pour le partage en lecture |
| `playlist_items` | contenu ordonné d'une playlist |
| `playlists_listing` | vue : playlist + propriétaire + nombre de morceaux + vignette |
| `countries` | provenances proposées à la saisie, éditables par un admin |
| `genres` | genres musicaux, même principe, un seul libellé non traduit |
| `song_likes` | un « j'aime » par membre et par chanson (clé `song_id, user_id`) |
| `songs_listing` | **vue** de listage : chanson + nom d'auteur + libellés + « j'aime » |

Colonnes ajoutées par `0003` : `profiles.avatar_url`, `songs.cover_url`,
`songs.visibility` (`public` / `private`). Par `0004` : `songs.country`,
`songs.featured_at`. Par `0005` : `songs.genre`, plus les valeurs par défaut
`genre = 'other'` et `country = 'thailande'`. `0006` n'ajoute aucune colonne :
la fonction `reorder_playlist` et la vue `playlists_listing`. Par `0007` :
`songs.has_tab`, **générée** depuis `content` — en lecture seule ; `0008` en
redéfinit l'expression (une expression générée ne se modifie pas : la colonne est
supprimée et recréée, et la vue tombe avant elle puisqu'elle en dépend).

Garde-fous appliqués **dans la base** (pas seulement dans l'UI) :

- un membre ne peut créer/modifier que ses propres chansons, en statut `draft` ou `pending` ;
- seul un admin peut passer une chanson en `published` ou `rejected` (trigger `songs_guard_status`) ;
- une chanson publiée reste modifiable par son auteur, mais elle repasse
  obligatoirement par la file d'attente : un membre ne peut pas laisser le statut à
  `published` ;
- cinq chansons en avant au plus, et seulement par un admin (trigger
  `songs_guard_featured`) — sans lui, un auteur pourrait se mettre en avant lui-même ;
- personne ne peut s'auto-attribuer le rôle `admin` (trigger `profiles_guard_role`) ;
- les brouillons **et les chansons privées** ne sont visibles que de leur auteur et des
  admins (policy `songs_select`) ;
- une chanson passée en `private` retombe automatiquement en `draft` : elle ne peut pas
  se retrouver publiée (trigger `songs_guard_visibility`) ;
- le pseudo doit respecter `^[a-z0-9][a-z0-9_-]{2,23}$` (contrainte SQL) et reste unique ;
- dans Storage, chacun n'écrit que sous `<son id>/…` — la lecture, elle, est publique.

## Accessibilité (RGAA 4.1)

Ce qui est en place :

- **Focus visible** (crit. 10.7) : anneau de 2 px à la couleur d'accent sur tout
  élément focalisable. Les champs avaient `outline: none`, ce qui supprimait
  purement et simplement l'indicateur — corrigé. Le sélecteur porte une
  spécificité réelle, pas un `:where()` à spécificité nulle qu'une règle
  ultérieure écraserait sans bruit.
- **Lien d'évitement** (12.7) : premier élément tabulable du document, vers
  `#contenu` rendu focalisable par `tabindex="-1"`.
- **Noms accessibles** (10.1, 11.1) : plus aucun champ sans étiquette associée ni
  aucun bouton sans nom. Les trois champs qui ne portaient qu'un `placeholder`
  (note de modération, nom de playlist) ont une étiquette masquée visuellement.
  Les boutons à pictogramme de la barre d'outils reçoivent `aria-label` et
  `aria-pressed`, les groupes `− / valeur / +` un `role="group"` nommé.
- **Régions de statut** (7.x) : erreurs en `role="alert"`, confirmations en
  `role="status"`.
- **Structure** : un seul `h1` par page, les surtitres de la colonne latérale sont
  de vrais `h2`, régions `nav` / `main` / `footer` nommées.
- **Mouvement** (13.8) : `prefers-reduced-motion` neutralise transitions et
  défilement doux. Le défilement automatique était déjà déclenché et
  interruptible par l'utilisateur.
- **Contrastes** (3.2) : chaque couleur de texte vient d'un ratio calculé, pas
  d'une appréciation à l'œil. Voir la section Thèmes.
- **Couleur seule** (3.1) : les statuts associent couleur et libellé, la ligne en
  cours de lecture associe fond et filet latéral.
- **Aucun `tabindex` positif**, qui casserait l'ordre naturel.

Ce qui reste à faire pour une déclaration de conformité :

- Un **audit sur les 106 critères** avec technologies d'assistance réelles (NVDA,
  VoiceOver). Ce qui précède a été vérifié par inspection du DOM servi et au
  clavier, pas au lecteur d'écran.
- La **langue des passages** (crit. 8.7) : un titre de chanson en thaiï ou en
  anglais dans une page française devrait porter son propre `lang`. La langue
  d'une chanson n'est pas stockée — il faudrait une colonne.
- La **déclaration d'accessibilité** elle-même, obligatoire pour un service
  public, avec taux de conformité et dérogations.

## SEO

- **Canoniques par page** : accueil, catalogue, chanson, membre, mentions
  légales. Une recherche (`?q=`) est canonicalisée vers `/chansons` et passe en
  `noindex, follow` — sans quoi chaque requête créerait une URL indexable.
- **Données structurées JSON-LD** : `WebSite` + `SearchAction` sur l'accueil,
  `MusicComposition` + `BreadcrumbList` sur une chanson publiée et publique. Les
  chevrons et les séparateurs de ligne sont échappés avant injection.
- **`robots.txt`** généré : espaces privés et routes d'authentification exclus,
  sitemap déclaré. Les chansons non publiées ne sont **pas** listées en `Disallow` —
  leur `noindex` suffit, et les bloquer nommément révélerait leur existence.
- **`sitemap.xml`** : accueil, catalogue, annuaire des playlists, mentions légales,
  chansons publiées et publiques, playlists publiques non vides. Tout passe par le
  client Supabase du visiteur, donc par RLS : un brouillon ou une playlist privée ne
  peut pas s'y glisser. Les filtres `status` / `is_public` écrits en clair sont une
  seconde barrière, et une déclaration d'intention lisible. Une playlist publique
  mais **vide** est exclue — elle n'a rien à montrer.
- **Les pages membres n'y sont pas.** Elles restent lisibles, et indexables par un
  moteur qui les trouve en suivant un lien ; on ne lui livre simplement pas la liste
  des comptes. Un plan du site est un fichier public : l'y mettre revient à publier
  l'annuaire des membres, et ces pages n'ont pas de valeur de recherche propre.
- **Open Graph et Twitter Card** partout, avec l'image de la chanson en 1200×630.
- `lang` suit la langue choisie, un seul `h1` par page, lien d'évitement clavier.

### Google Search Console

Deux choses à faire, dans cet ordre.

**1. Prouver la propriété du domaine.** Dans Search Console, choisir la méthode
« Balise HTML » et reporter la valeur `content` proposée :

```bash
GOOGLE_SITE_VERIFICATION=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

Redéployer, puis cliquer *Vérifier*. Sans la variable, **aucune balise n'est émise** —
et c'est voulu : une balise vide vaut un échec de vérification, pas une absence. La
clé n'est pas préfixée `NEXT_PUBLIC_` : la balise est publique dans le HTML, mais elle
est lue au rendu côté serveur et n'a rien à faire dans le bundle du navigateur.

La propriété *Domaine* (vérification par DNS chez OVH) couvre en une fois le site, ses
sous-domaines et les deux protocoles ; la balise HTML ne couvre que le préfixe d'URL
exact. Les deux méthodes coexistent, garder celle qui est déjà en place.

**2. Déclarer le plan du site.** *Sitemaps* → `sitemap.xml`. `robots.txt` le déclare
déjà, mais l'y ajouter à la main donne le rapport d'indexation détaillé : pages lues,
pages exclues, et le motif de chaque exclusion.

Utile ensuite : *Indexation → Pages* pour voir ce qui est refusé, et *Expérience →
Signaux web essentiels* une fois qu'il y a du trafic.

### Deux langues, deux arbres d'URL

Chaque page existe sous deux adresses, **traduites** : `/fr/chansons` et `/en/songs`.
C'est le vrai levier SEO du site. Tant que la langue vivait dans un cookie, il n'y
avait qu'une URL par page : un moteur ne voyait qu'une version, et **l'anglais
n'était indexé nulle part**. Et un `/en/chansons` aurait annoncé du français à un
lecteur anglophone, en plus de gâcher les mots de l'URL, que les moteurs lisent.

| canonique (le code, l'arborescence) | public FR | public EN |
| --- | --- | --- |
| `/chansons` | `/fr/chansons` | `/en/songs` |
| `/chansons/:slug/modifier` | `/fr/chansons/…/modifier` | `/en/songs/…/edit` |
| `/playlists/:id/recueil` | `/fr/playlists/…/recueil` | `/en/playlists/…/songbook` |
| `/membres/:username` | `/fr/membres/…` | `/en/members/…` |
| `/mentions-legales` | `/fr/mentions-legales` | `/en/legal` |
| `/nouveau` | `/fr/nouveau` | `/en/new` |
| `/connexion` | `/fr/connexion` | `/en/sign-in` |
| `/me/profil` | `/fr/me/profil` | `/en/me/profile` |
| `/admin/membres` | `/fr/admin/membres` | `/en/admin/members` |
| `/admin/pays` | `/fr/admin/pays` | `/en/admin/countries` |

`/me`, `/admin`, `/playlists`, `/admin/genres` et `/admin/import` s'écrivent pareil
dans les deux langues : ils sont absents du tableau, et ce qui ne correspond à aucun
motif traverse inchangé.

**Deux formes de chemin, à ne pas confondre.** Le *canonique* est le français, tel
qu'il est écrit dans le code et tel que `src/app/[locale]/` le nomme. Le *public* est
ce que voit le visiteur. Les liens, canoniques, `hreflang` et le plan du site
emploient la forme publique ; `revalidatePath` et la réécriture du middleware
emploient l'arborescence, donc le français. `revalidateBoth('/chansons')` purge bien
`/fr/chansons` **et `/en/chansons`**, pas `/en/songs` : Next ne connaît que ses
fichiers, et purger un chemin inconnu ne provoque aucune erreur — juste rien.

**Des motifs entiers, pas un dictionnaire de mots.** Traduire chaque segment
isolément casserait sur les valeurs dynamiques : un membre nommé `edit` verrait
`/en/members/edit` retraduit en `/fr/membres/modifier`, une page qui n'existe pas.
`ROUTES` ne décrit donc que des routes complètes, `:x` marquant les emplacements
dynamiques, dont le contenu n'est jamais touché. Les cas pièges — une chanson
slugguée `edit` ou `songbook`, un membre nommé `new` — font l'aller-retour sans
perte.

**Une seule adresse par page et par langue.** `/en/chansons` existerait sinon en
double avec `/en/songs` : le middleware le renvoie en **308** vers la forme traduite.
Permanente, celle-là : cette forme est définitivement la mauvaise, contrairement au
choix de langue qui dépend du visiteur.

La traduction se fait par **réécriture** et non par une arborescence en double :
`/en/songs/x` est servi par `src/app/[locale]/chansons/[slug]`. Une page à écrire,
pas deux à garder synchronisées.

Ce que ça produit, sur chaque page :

- une **canonique** dans la langue affichée ;
- des **`hreflang`** `fr`, `en` et `x-default` (qui pointe le français, langue de la
  source) ;
- un `og:url` préfixé et un `og:locale:alternate` ;
- un **plan du site doublé** : chaque entrée est déclarée deux fois, et chacune porte
  les alternatives de l'autre.

Les données structurées suivent : `@id`, `url`, contributeur et fil d'Ariane sont tous
préfixés. Un JSON-LD qui désignerait `/chansons/x` enverrait le moteur sur une
redirection, et le `@id` ne correspondrait à aucune page réelle.

**Comment ça tient.** Le middleware fait trois choses : il renvoie toute adresse sans
préfixe vers la langue du visiteur (cookie, puis `Accept-Language`) ; il recopie le
préfixe de l'URL dans le cookie, pour que l'URL fasse foi et pas l'inverse ; il
transmet le chemin demandé dans un en-tête, faute de quoi le `layout` ne pourrait pas
calculer la canonique — un composant serveur ne connaît que ses propres paramètres.

Cette redirection est en **307** et non en 308 : la langue cible dépend du visiteur,
et une redirection permanente serait mise en cache par le navigateur, figeant pour
toujours le premier choix.

**Les liens.** Tout passe par `@/components/LocaleLink`, un `<Link>` qui préfixe la
langue courante. Préfixer à la main les cent cinquante `href` du code se serait
dégradé au premier lien ajouté sans y penser : l'oubli ne produit aucune erreur
visible, juste un visiteur renvoyé dans l'autre langue par la redirection. Pour les
navigations impératives (`router.push`), le hook `useLocalePath()` joue le même rôle.
`localePath()` est **idempotent** : un chemin déjà préfixé ne l'est pas deux fois.

**Ce qui reste neutre**, volontairement : `/auth/callback` et `/auth/deconnexion`
(Supabase les appelle sur une URL fixe), `/robots.txt`, `/sitemap.xml`, et la pochette
générée `/chansons/<slug>/cover` — une image n'a pas de langue, et la préfixer
imposerait une redirection par vignette.

**Attention en ajoutant une page.** Elle va sous `src/app/[locale]/`, avec un nom de
dossier **français** — c'est la forme canonique. Si son adresse anglaise doit
différer, ajoutez la paire à `ROUTES` dans `src/lib/locale-path.ts`, le plus
spécifique d'abord. Si elle est privée, son chemin canonique va dans les
`privatePrefixes` du middleware **et** dans le `PRIVATE` de `robots.ts`, qui traduit
et décline. Et dans une Server Action, `revalidateBoth()` remplace `revalidatePath()`
: purger une seule langue laisse l'autre périmée, un bug qui ne serait visible que
pour la moitié du public.

## Mesure d'audience

Google Analytics 4 est **facultatif**. Sans `NEXT_PUBLIC_GA_ID`, aucun script n'est
chargé et aucune requête ne part vers Google. L'identifiant est validé
(`^G-[A-Z0-9]{4,20}$`) avant d'être interpolé dans la page, et `anonymize_ip` est
activé.

> **Conformité** : en France, un cookie de mesure d'audience non exempté exige le
> consentement préalable du visiteur (CNIL). Renseigner cette variable sans bandeau
> de consentement n'est pas conforme — le bandeau n'est pas fourni ici.

## Playlists et YouTube

### Écouter toute une playlist sur YouTube

La page d'une playlist propose « ▶ Tout écouter sur YouTube ». Le lien est construit
côté serveur à partir des `video_url` des morceaux :

```
https://www.youtube.com/watch_videos?video_ids=<id>,<id>,…
```

C'est une playlist YouTube **anonyme et temporaire** : aucune clé d'API, aucun compte,
aucun quota. Les identifiants dédoublonnés sont plafonnés à 50 (`YT_QUEUE_MAX` dans
`src/lib/youtube.ts`) — au-delà YouTube tronque la liste, et la page l'annonce.

> Cet endpoint n'est pas documenté par Google. S'il disparaît, le repli documenté est
> un embed `https://www.youtube.com/embed/<id>?playlist=<id>,<id>`.

Cela reste complémentaire de la file de lecture interne (`?file=playlist:<uuid>`), qui
enchaîne les morceaux **avec la grille d'accords** ; le lien YouTube ne donne que le son.

### Importer depuis YouTube (administrateurs)

`/admin/import` crée des chansons depuis YouTube : une playlist entière, ou une seule
vidéo. Réservé au rôle `admin` — la garde est dans la Server Action elle-même
(`src/lib/guard.ts`), pas seulement dans la page.

**Playlist ou vidéo : le lien décide.** Rien à cocher. `fetchImportSource()` regarde
d'abord s'il y a un identifiant de playlist exploitable, sinon un identifiant de
vidéo :

| Collé                                    | Résultat                        |
| ---------------------------------------- | ------------------------------- |
| `youtube.com/playlist?list=PL…`          | la playlist                     |
| `PL…` (identifiant seul)                 | la playlist                     |
| `youtube.com/watch?v=…`                  | la vidéo                        |
| `youtu.be/…`, `/shorts/…`, `/live/…`     | la vidéo                        |
| `dQw4w9WgXcQ` (identifiant seul)          | la vidéo                        |
| `watch?v=…&list=PL…`                     | **la playlist**                 |
| `watch?v=…&list=RD…` (radio auto)        | la vidéo — la radio est illisible |
| `playlist?list=LL` / `WL` / `RD…`        | refus                           |

Une page « watch » ouverte depuis une playlist porte les deux paramètres : la playlist
gagne, c'est ce que vous aviez sous les yeux en copiant l'adresse. Pour n'en prendre
que la vidéo, collez `youtu.be/<id>` ou l'identifiant seul.

Pour une vidéo seule, l'écran se simplifie : pas de « tout cocher » pour une ligne, et
pas de proposition de playlist — une playlist d'un morceau n'a pas d'intérêt.

Fonctionnement :

1. **Analyse** — pour une playlist, `playlists.list` pour le nom puis
   `playlistItems.list` paginé (50 par page, 4 pages, soit 200 vidéos au plus) ; pour
   une vidéo, un seul `videos.list`. Coût : 1 unité de quota par appel — l'admin qui
   n'a qu'une chanson à ajouter n'a plus à fabriquer une playlist pour y arriver. Les
   vidéos supprimées ou devenues privées sont écartées.
2. **Découpage** — `splitTitle()` devine artiste et titre : les mentions de bruit
   (`(Official Video)`, `[HD]`, `- Remastered`, `4K`…) sont retirées, `Artiste - Titre`
   est supposé, et la chaîne propriétaire sert d'artiste de secours (`Artiste - Topic`
   → `Artiste`). `Live`, `Acoustic` et `Demo` sont **conservés** : ce sont des versions
   différentes. L'heuristique se trompe, donc rien n'est écrit sans relecture.
3. **Relecture** — chaque ligne est cochable et éditable. Les vidéos déjà présentes en
   base sont détectées par identifiant (peu importe la forme de l'URL stockée),
   affichées « déjà en base » et non importables.
4. **Création** — les chansons sont créées en **brouillon privé** (`status = 'draft'`,
   `visibility = 'private'`), donc hors catalogue et hors file de modération : trente
   lignes devinées par une heuristique n'entrent pas dans la recherche sans qu'on les
   ait regardées. Une playlist privée du même nom peut être créée pour regrouper
   l'import.

   Le contenu n'est pas laissé vide : `IMPORTED_SONG_CONTENT`
   (`src/lib/song-content.ts`) pose un appel à contribution, à la manière du gabarit
   d'une nouvelle chanson. Une page muette ne disait ni que la grille restait à
   écrire, ni que n'importe qui pouvait s'en charger.

   Il est **en anglais et non traduit** : `songs.content` est une colonne unique, lue
   par les visiteurs des deux langues. Le traduire selon la langue de l'administrateur
   au moment de l'import donnerait un catalogue moitié français moitié anglais, au
   hasard de qui a cliqué. Il ne contient **aucun accord entre crochets**, sans quoi
   `has_tab` annoncerait « transcrite » une chanson que personne n'a écrite.

**Champs communs.** Genre, provenance, année et album se saisissent une fois et se
posent sur toutes les chansons créées. Un import vient presque toujours d'un ensemble
homogène — un album, une scène, une année — et rouvrir trente brouillons pour retaper
la même chose n'a pas de sens. Chaque champ est facultatif : laissé vide, il est
**absent de la ligne insérée**, et ce sont les valeurs par défaut de la table qui
s'appliquent (genre « Other », provenance « Thaïlande »). Envoyer une chaîne vide
aurait écrasé ces défauts par du `null`, ce qui n'est pas la même chose.

La validation est côté serveur : codes conformes à la contrainte SQL, année sur quatre
chiffres, album borné à 200 caractères. Un genre refusé renvoie un message — il ne
retombe pas en silence sur « Other », ce qui ferait croire l'import réussi. Si la
liste change entre l'ouverture de l'écran et l'import, la clé étrangère refuse
(`23503`) et le message le dit.

Le client ne choisit ni l'auteur, ni le statut, ni la visibilité : la Server Action
revalide chaque identifiant vidéo, borne les longueurs et le nombre de lignes.

Configuration — sans `YOUTUBE_API_KEY`, la page s'affiche désactivée :

```bash
YOUTUBE_API_KEY=AIza...   # Google Cloud → API YouTube Data v3
```

> **Serveur uniquement.** Ne jamais préfixer cette clé `NEXT_PUBLIC_` : elle serait
> inlinée dans le bundle du navigateur et n'importe qui consommerait le quota. Elle
> n'est lue que dans `src/lib/youtube-api.ts`, importé exclusivement côté serveur.

Seules des métadonnées sont importées — titre, artiste, lien vidéo. Ni accords, ni
paroles : voir « Droits d'auteur » plus bas.

Une nuance sur la chaîne, utile quand l'artiste de secours paraît faux : l'endpoint
`playlistItems` donne `videoOwnerChannelTitle`, l'endpoint `videos` donne
`channelTitle`. Même information, deux noms — d'où deux lectures dans
`src/lib/youtube-api.ts`.

### Ce qu'il faut pour publier

Trois conditions, vérifiées au même endroit à l'enregistrement (`validate()`) et à
l'envoi en modération (`submitSong()`), dans `src/app/actions/songs.ts` :

1. la chanson n'est pas **privée** — une chanson cachée n'a rien à faire dans la file ;
2. la **déclaration de droits** est posée ;
3. il y a **quelque chose à montrer** : des paroles et des accords, **ou** une vidéo.

La troisième a longtemps exigé du texte, et uniquement du texte. C'était une impasse
pour l'import YouTube, qui crée les morceaux avec `content` vide : l'envoi à la
publication répondait « la chanson est vide » sur des chansons que l'écran venait de
créer, sans jamais dire qu'il fallait taper la grille à la main. Un karaoké, un tuto,
une reprise filmée n'ont pas toujours d'accords à saisir — d'où les genres
`karaoke`, `guitar` et `tutorial`. **Les deux vides restent refusés** : sans texte ni
vidéo, la page n'a rien à montrer.

Conséquence dans le lecteur : une chanson peut n'être qu'une vidéo. `SongViewer`
affiche alors « pas encore de paroles ni d'accords » plutôt qu'un blanc entre la
barre d'outils et le défilement. Le test porte sur `song.content`, **pas** sur
`parsed.items` : un contenu vide donne quand même un item — une ligne blanche — et
la partition paraîtrait remplie.

### Lire une playlist

Le bouton « ▶ Lire la playlist » ouvre la première chanson avec la file dans l'URL.
Tout l'état de lecture y tient :

| Paramètre | Rôle |
|---|---|
| `?file=playlist:<uuid>` | la file : cette playlist (ou `favoris`) |
| `&mix=<graine>` | ordre aléatoire, reproductible à partir de la graine |
| `&loop=all` \| `one` | répéter la playlist, ou la chanson |
| `&auto=1` | démarrer la lecture à l'arrivée (posé par « suivant ») |

Rien n'est gardé en mémoire côté client, et c'est le point important : un lien envoyé
à quelqu'un rejoue **la même file dans le même ordre**, le retour arrière du navigateur
ne casse pas la lecture, et la page reste rendue par le serveur.

C'est aussi pourquoi l'aléatoire est une **permutation déterministe** tirée d'une graine
(`shuffled()`, mulberry32) et non un tirage à chaque affichage : sans graine, « suivant »
ne saurait pas ce qui a déjà été joué.

`loop=one` ne change pas la navigation — répéter est le travail du lecteur, pas celui
des liens, sinon « suivant » deviendrait un bouton qui ne fait rien.

### Enchaîner sans vidéo

L'enchaînement s'appuyait sur la fin de la vidéo YouTube. Une chanson sans vidéo
s'ouvrait donc et restait là, ce qui coupait la lecture au premier morceau dépourvu de
vidéo — la moitié du catalogue. Désormais, arrivée par « suivant » (`auto=1`), une
chanson sans vidéo **lance le défilement automatique**, et le bas de la partition
déclenche le morceau suivant.

La boucle de défilement garde volontairement des dépendances figées : passer `queue` ou
« enchaîner » en dépendances de l'effet relancerait la boucle à chaque rendu et
saccaderait le défilement. La décision d'enchaîner est donc lue au dernier moment, dans
une ref.

### Manipuler la file en cours de lecture

La barre de lecture porte l'aléatoire, la répétition, « enchaîner » et **« retirer de la
playlist »** — qui retire la chanson écoutée et passe aussitôt à la suivante.

Le lien de retour vers la playlist emporte `?en=<slug>`. La page marque alors la ligne
jouée d'un ▶ et offre **« lire ensuite »** sur les autres : la chanson choisie vient se
placer juste après celle en cours.

Seul « enchaîner » est une préférence locale (`localStorage`) : elle décrit
l'utilisateur, pas la file. Tout le reste vit dans l'URL.

### Ordre des morceaux

Glisser-déposer, doublé de boutons ↑ ↓. Les deux à dessein : une liste qui ne se
réordonne qu'à la souris est inutilisable au clavier et avec un lecteur d'écran.

Les deux chemins appellent le même `reorder_playlist(playlist, song_ids[])`, qui reçoit
**l'ordre complet** et écrit toutes les positions en une seule instruction. La version
précédente échangeait deux lignes par deux `update` successifs : un échec entre les deux
laissait deux morceaux à la même position, donc un ordre de lecture indéterminé.

Le tri (titre, artiste, date d'ajout) s'applique **une fois** et produit un ordre ensuite
modifiable à la main — ce n'est pas un tri d'affichage.

> Pas de dédoublonnage : la clé primaire `(playlist_id, song_id)` interdit déjà qu'une
> chanson figure deux fois dans la même playlist.

### Partager, copier, découvrir

- **Copier le lien** : construit depuis `window.location`, jamais depuis
  `NEXT_PUBLIC_SITE_URL` — une préversion doit partager son propre domaine.
- **Dupliquer** : fonctionne aussi sur la playlist publique de quelqu'un d'autre. La
  lecture est autorisée par RLS, l'écriture crée une playlist dont on est propriétaire.
  La copie part **privée** : republier ce qu'on vient de copier doit être un geste
  explicite.
- **/playlists** liste les playlists publiques non vides, une requête sur
  `playlists_listing` qui porte déjà le compte et la vignette.

`/playlists` n'est plus dans les préfixes protégés du middleware : une playlist publique
se lit sans compte, et une playlist privée est déjà invisible par RLS — un visiteur
tombe sur un 404, pas sur une redirection qui confirmerait son existence.

### Vignette

La pochette d'une playlist est celle de sa **première chanson qui en porte une** — pas
forcément la première tout court. Une playlist ne mérite pas une image générique parce
que son morceau d'ouverture n'a pas de vidéo.

### Recueil imprimable

`/playlists/<id>/recueil` enchaîne toutes les partitions, une par page à l'impression,
avec un sommaire à l'écran.

Aucune barre d'outils, aucune transposition : ce qui est imprimé est ce qui est écrit.
Tonalité, capo et taille de texte sont des conforts d'écran ; les figer dans un PDF
produirait des partitions fausses pour tous ceux à qui on le passe.

### « Cette chanson est-elle vraiment transcrite ? »

`songs.has_tab` n'est **pas** une case à cocher, c'est une **colonne générée**
(`0008_has_tab_chordpro.sql`). Une case se coche, puis le contenu est réécrit, et le
catalogue continue d'annoncer une transcription disparue. Ici la base recalcule la
valeur à chaque écriture du contenu, quel que soit le chemin d'entrée : éditeur, import
YouTube en lot, requête directe.

Deux formes comptent :

- du **ChordPro** — au moins **dix** accords entre crochets ;
- un bloc de tablature explicite, `{sot}` / `{start_of_tab}`.

**Compter plutôt que détecter**, parce que le gabarit posé sur une chanson vide
contenait lui aussi des accords d'exemple. Chercher la simple présence de crochets
aurait annoncé comme transcrites toutes les chansons que personne n'avait encore
écrites.

Le seuil de dix vient d'une mesure du catalogue, pas d'une intuition :

| Accords `[X]` | Longueur | Contenu |
|---|---|---|
| 0 | 2–22 car. | coquilles vides |
| 4 | 28–39 car. | reste d'un vieux gabarit |
| **8** | 157–195 car. | ancien gabarit « requested », mot pour mot |
| 10 → 120 | 664–4404 car. | vraies transcriptions |

L'ancien gabarit apportait exactement huit accords ; la plus courte transcription
réelle en comptait dix. Le seuil tombe dans l'intervalle, et il reste bas : une chanson
réellement écrite dépasse dix accords sans effort, même avec trois accords répétés.
Sur les 29 chansons du catalogue, la règle en retient 17 — les douze autres sont
exactement les coquilles et les gabarits.

> Une première version (`0007`) cherchait une tablature à six cordes, `e|---3--`.
> Mauvaise question : ce catalogue est écrit en ChordPro et n'en contenait aucune. Le
> champ répondait « non » partout, y compris sur des partitions complètes.

Le catalogue porte le filtre `?tab=1` (« avec tablature »), servi par un index partiel :
on cherche les chansons **transcrites**, jamais l'inverse.

Le gabarit d'une chanson neuve ne contient donc plus d'accords du tout, seulement la
phrase qui demande la contribution. C'est ce qui rend l'état lisible : zéro accord, donc
zéro ambiguïté sur le fait que personne n'a encore écrit la chanson.

### Badges : une pastille ne se coupe pas

`.badge` est `white-space: nowrap`. Sans cela, `★ en avant` se cassait sur son espace
dans la colonne titre du mode liste — l'étoile sur une ligne, le mot sur la suivante,
et la rangée passait de 70 à 90 px. `Ton G`, `Capo 2` et `▶ vidéo` avaient le même
défaut latent. Un badge se déplace en entier ou pas du tout.

En **rangée**, la mise en avant se réduit à l'étoile seule : le libellé complet coûtait
60 px dans une colonne qui en manque. Le texte reste lu par les lecteurs d'écran, dans
un `.visually-hidden` qui porte `badge.featuredName` — un libellé **sans** étoile, sinon
l'énoncé devenait « ★ ★ en avant ». Les cartes gardent le libellé complet : la place y
est.

Il reste des rangées à deux lignes, mais par le contenu et non par une pastille coupée :
un nom d'interprète long suivi de quatre badges ne tient pas dans 285 px, et les badges
passent alors à la ligne **entiers**. Sur 29 chansons, 4 rangées dépassent 70 px, dont
une parce que son titre est long.

### Filtrer par déposant

`?auteur=<username>` — un menu déroulant à côté des autres filtres. La valeur est
validée contre `^[a-z0-9][a-z0-9-]{0,38}$` avant d'atteindre la requête ; hors format,
le filtre est ignoré plutôt que refusé.

La liste des déposants est dressée en parcourant au plus **mille** chansons publiques
et en dédoublonnant côté serveur. PostgREST ne sait pas faire de `select distinct`, et
créer une vue pour ça imposerait une migration de plus. Une seule colonne sur mille
lignes reste bon marché — et un menu déroulant n'a de sens que tant qu'il est court :
au-delà, il faudra une recherche, pas une liste.

### Ajouter à une playlist depuis une liste

Le bouton « ＋ » est sur chaque carte et chaque rangée du catalogue et des favoris —
plus seulement sur la page d'une chanson.

Trois conséquences techniques :

- Les playlists du membre sont chargées **une fois par page**, pas une fois par chanson,
  et passées à chaque carte.
- La rangée n'est plus un seul `<a>` : un bouton ne s'imbrique pas dans un lien. Le lien
  du titre étire un `::after` sur toute la rangée (`.row-hit`) et la cellule d'actions
  repasse au-dessus — le même montage que les cartes avait imposé pour « j'aime ».
- Chaque menu porte un identifiant de champ dérivé de la chanson
  (`pl-quick-<songId>`) et un nom accessible qui la nomme. Vingt-quatre boutons
  « ＋ Playlist » identiques sur une page sont indiscernables au lecteur d'écran, et
  vingt-quatre fois le même `id` est une erreur HTML.

Un clic ailleurs, ou la touche Échap, referme le menu : sinon vingt-quatre menus
s'empileraient les uns sur les autres.

## Sélection multiple

En **mode liste**, « Mon espace » et la file de modération laissent cocher plusieurs
chansons et agir sur toute la sélection. Le mode cartes ne l'offre pas : une grille
de vignettes ne se parcourt pas ligne à ligne, et y coller des cases produirait un
damier illisible.

### Mon espace : éditer en lot

Visibilité, déclaration de droits, provenance, genre, album, année. Un champ laissé vide vaut
« ne pas changer » et **n'entre pas dans la requête** — sans cette règle, appliquer
« genre = Blues » à trente chansons effacerait au passage trente albums et trente
années.

Conséquence assumée : cet écran ne sait pas *vider* un album ou une année. Un champ
vide veut dire « laisse tranquille », et les deux sens ne tiennent pas dans une même
case. L'éditeur d'une chanson, lui, sait le faire.

Deux points qui ne se devinent pas :

- **La déclaration de droits se pose et se retire en lot.** C'est une affirmation
  juridique, alors rien ne la coche à la place du membre : le champ vaut
  « ne pas changer » par défaut, et choisir de déclarer affiche le **texte intégral**
  de ce qu'on affirme, avec le nombre de chansons concernées. Un libellé abrégé dans
  une liste déroulante ne suffit pas pour trente morceaux d'un seul clic. La retirer
  est possible — on peut s'être trompé — mais cela ne dépublie pas : la file de
  modération affiche « droits non déclarés », et un administrateur tranche.
- **Aucun filtre sur l'auteur côté code.** La policy `songs_update` impose déjà
  `author_id = auth.uid() or is_admin()` : une ligne qui n'est pas à vous n'est pas
  touchée. Réécrire la condition en TypeScript donnerait deux règles à tenir
  d'accord, dont une seule fait foi. En revanche l'action renvoie le **nombre de
  lignes réellement modifiées** : sans ça, une sélection partiellement refusée
  passerait pour un succès complet.
- **Passer une chanson en privée la sort de la file de modération** : si elle était
  `pending`, elle redevient un brouillon. C'est la règle que `submitSong()` applique
  déjà en refusant d'envoyer un morceau privé à la validation ; sans ce retour en
  arrière, passer trente chansons en privé laisserait trente lignes invisibles à
  traiter dans `/admin`.

### Mon espace : envoyer en lot à la publication

Un second bloc sous l'édition groupée, séparé par un trait. **Pas un champ de plus
dans le même formulaire** : les deux barres n'ont ni le même verbe ni le même risque.
« Appliquer » touche des métadonnées et se corrige d'un second passage ; « envoyer »
fait sortir la chanson de chez son auteur pour la mettre sous les yeux d'un
modérateur. Mélangées, on enverrait trente chansons en voulant changer un genre.

Il fallait bien le placer ici et non dans la modération : les brouillons n'apparaissent
pas dans `/admin`, qui ne montre que le `pending`. La publication groupée côté
modération ne pouvait donc pas les rattraper, et un import de trente vidéos demandait
trente clics.

`bulkSubmitSongs()` applique les **trois mêmes conditions que `submitSong()`**, chanson
par chanson. Une sélection où une seule pèche n'est pas refusée en bloc : on envoie
celles qui passent, et on dit **par motif** ce qui bloque les autres — tant de privées,
tant sans déclaration de droits, tant sans rien à montrer. Un simple « 12 sur 30 »
obligerait à rouvrir dix-huit chansons pour deviner laquelle manque de quoi.

Deux détails de comportement :

- **Les chansons déjà en attente sont ignorées** — ni succès à compter, ni blocage à
  signaler. Une chanson déjà publiée, elle, repart en révision, comme à l'unité.
- **La sélection n'est vidée que si tout est parti.** S'il reste des refusées, les
  lignes restent cochées : c'est sur elles qu'il faut agir.

### Modération : publier ou dépublier en lot

Publier, dépublier, et poser la déclaration de droits. Le motif est **obligatoire
pour dépublier** — il part chez l'auteur, qui doit savoir ce qu'on lui reproche —
et facultatif pour publier. Le même motif
va sur toute la sélection : pour un motif par chanson, les boutons de chaque ligne
restent là. Dépublier demande confirmation ; publier, non — c'est l'issue attendue
de la file, et une dépublication groupée se rattrape péniblement, une ligne à la
fois.

**La déclaration de droits n'apparaît que si la sélection contient des chansons qui
n'en ont pas.** L'import YouTube crée les morceaux avec `rights_ack = false` : sans
cette case il fallait ouvrir chaque chanson pour cocher la sienne. Proposer de
déclarer ce qui est déjà déclaré n'aurait ajouté qu'une case à ignorer, alors elle
se montre exactement quand elle sert — et dit combien de chansons sont concernées.

Trois limites volontaires :

- **Elle pose, elle ne retire jamais.** Retirer une déclaration est une correction,
  pas une étape de publication : ça se fait dans « mon espace », où le champ a bien
  les deux sens.
- **Elle ne bloque pas la publication.** Un administrateur peut avoir la preuve
  ailleurs. L'absence est écrite en toutes lettres au lieu d'être devinée dans une
  pastille rouge en bas de ligne, et c'est lui qui tranche.
- **C'est l'administrateur qui déclare, pas l'auteur.** Sur un site où il importe
  lui-même la majorité des morceaux, c'est le cas courant ; sur les chansons d'un
  tiers, il engage sa propre appréciation. Le texte intégral est affiché pour que
  ce ne soit pas un clic distrait.

La file affiche désormais la pastille « privée ». En lot on publie sans ouvrir les
chansons : sans cette pastille on publierait un morceau qui resterait caché, sa
visibilité appartenant à son auteur.

### Frontière serveur / client

`BulkRows` porte la sélection et reçoit la barre d'actions sous forme de fonction.
Une fonction **ne traverse pas** la frontière serveur / client : une page serveur ne
peut donc pas la lui passer directement. D'où `BulkSongList` et `BulkModerationList`,
deux relais entièrement clients où la fonction reste locale.

Le piège mérite d'être connu : ce défaut **compile sans broncher** et ne lève qu'au
rendu, sur un écran qui exige une session. Il peut donc traverser un `tsc`, un
`next build` et une visite anonyme sans se montrer.

Les cellules d'une ligne, elles, traversent sans problème : ce sont des `ReactNode`
déjà rendus côté serveur. Le composant client ne fabrique que la ligne et sa case —
sinon il aurait fallu rouvrir la ligne pour y glisser la case, ou empiler un
conteneur de plus qui aurait cassé la grille.

## Provenance, mise en avant, voix et tri

### Provenance (« pays »)

`songs.country` pointe une ligne de la table `countries`, éditable par un
administrateur depuis **/admin/pays** — donc sans redéploiement, ce qui est tout
l'intérêt de la mettre en base plutôt que dans le code. Ce n'est volontairement pas
une liste de pays au sens strict : on y mélange pays et régions (Asie, Europe,
Amériques).

La migration `0004` rattache **toutes les chansons existantes à « Asie »**
(`where country is null`, donc rejouable sans écraser un choix ultérieur).

Le code d'une provenance est définitif ; seuls les libellés et l'ordre se modifient.
La clé étrangère est en `on delete set null` : supprimer une provenance ne supprime
aucune chanson, celles qui la portaient la perdent simplement.

### Mise en avant (5 au plus)

`songs.featured_at` porte l'horodatage de mise en avant, posé depuis la file de
modération. **Le plafond de cinq vit dans un trigger**, pas dans l'interface : deux
administrateurs qui cliquent en même temps ne doivent pas pouvoir en créer six. Le
même trigger refuse la mise en avant à un non-administrateur — sans lui, l'auteur
d'une chanson pourrait se mettre en avant tout seul, puisque `songs_update` l'autorise
à modifier sa propre ligne.

Les chansons en avant sont épinglées en tête de `/chansons` **quel que soit le tri
demandé**, et remontent aussi en tête de l'accueil.

### J'aime

Un « j'aime » par membre et par chanson, garanti par la clé primaire
`song_likes (song_id, user_id)` — pas par du code applicatif : deux clics simultanés
ne peuvent pas en produire deux. Le bouton est un interrupteur, re-cliquer le retire.
Le cœur est **décoratif** (`aria-hidden`) : le sens est porté par le nom accessible du
bouton et par le décompte à côté, jamais par le seul picto.

Le compteur s'affiche sur chaque carte du catalogue et se clique directement, sans
ouvrir la chanson. Cela a demandé de **casser la carte-lien** : un bouton ne peut pas
être imbriqué dans un `<a>`. La carte est désormais un `<article>` dont le lien couvre
toute la surface par un `::after` étiré (`.card-hit`), le bouton repassant au-dessus en
`z-index: 1`. Vérifié par `elementFromPoint` : pochette, titre et badges renvoient le
lien, le cœur renvoie le bouton. La règle globale `a:focus-visible` dessinait alors
**deux** anneaux imbriqués — un autour de l'ancre, un autour du `::after` ; l'ancre est
passée en `outline: none` pour n'en garder qu'un, celui qui entoure la cible réelle.

Un visiteur non connecté voit le compteur en texte, pas de bouton. En mode rangées, le
compteur reste un badge en lecture seule.

Le décompte est **public** : la policy de lecture est `using (true)`, sinon la vue de
listage ne pourrait pas compter les « j'aime » des autres. Conséquence assumée — qui a
aimé quoi est lisible par l'API ; l'interface, elle, n'affiche que des totaux.

### Tri

`?tri=recent|titre|artiste|pays|aime` sur `/chansons`, rendu en liens et non en menu
déroulant : le tri reste partageable et fonctionne sans JavaScript. Seule la liste par
défaut est canonique, les autres combinaisons sont en `noindex` pour ne pas multiplier
les URL indexables.

« Artiste » trie sur `songs.artist`, l'interprète de la chanson — **pas** sur le membre
qui l'a déposée, que la colonne « Déposée par » continue d'afficher.

Le tri se fait **en base** via la vue `songs_listing`, qui aplatit le nom de l'auteur,
les libellés de provenance et le nombre de « j'aime ». Trier après pagination n'aurait
trié que la page affichée. La vue est déclarée `with (security_invoker = true)` — **c'est
essentiel** : sans cette option elle lirait les tables avec les droits de son
propriétaire et court-circuiterait RLS. Elle exige PostgreSQL 15 ou plus.

### Révision d'une chanson publiée

L'auteur peut de nouveau modifier une chanson publiée. Le garde-fou de 0002 le
bloquait ; 0004 lève ce blocage sans lever le reste — un membre ne peut toujours pas
laisser le statut à `published`, donc une chanson modifiée repasse forcément par la
file d'attente.

Aucune colonne n'a été ajoutée pour distinguer une révision : `published_at` est
conservé lors du retour en brouillon, et sa présence suffit. L'interface s'en sert
pour dire « Demander la republication » plutôt que « Envoyer à validation », et la
file de modération marque la chanson d'un badge « révision ».

**Contrepartie à connaître** : une chanson en cours de révision quitte le catalogue
jusqu'à la nouvelle validation. C'est le prix d'une modération *avant* publication
avec une seule version stockée par chanson ; garder l'ancienne version en ligne
demanderait un vrai versionnage.

### Genre musical

Même mécanique que la provenance : `songs.genre` pointe une ligne de `genres`,
éditable depuis **/admin/genres**. Un seul libellé, sans traduction — « Pop/Rock »,
« Lamvong » ou « Chachacha » s'écrivent pareil dans les deux langues. La migration
`0005` amorce la liste avec Pop/Rock, Lamvong, Chachacha, Dance, Slow, Lam, Other, et
rattache tout le catalogue existant à « Other ». La migration `0009` en ajoute douze :
Blues, Soul, R&B, Country, Reggae, Metal, Electronic music, Classical music, World
music, puis Karaoke, Guitar et Tutorial. Les trois derniers ne sont pas des genres au
sens strict — ce sont des formes — mais ils occupent la même case dans l'esprit de
qui cherche, et le catalogue n'a qu'un seul axe de classement.

Deux détails de codes, qui ne se rattrapent pas après coup :

- **Le code est technique, le libellé est lu.** Le code se retrouve dans les URL de
  filtre (`/chansons?genre=classical`), donc il est court et sans le mot « music ».
  Une fois posé il ne bouge plus — le renommer casserait les liens partagés — alors
  qu'un libellé se corrige librement depuis /admin/genres.

  L'exception qui confirme la règle : `0010` renomme `guitare` en `guitar`, seul code
  français de la table. Possible parce que rien n'avait encore circulé, quelques
  heures après l'application de `0009`. Les chansons suivent par la cascade de `0005`
  (`on update cascade`), sans rien à écrire de plus. Passé ce délai, la réponse
  aurait été non.
- **`country` est ici un genre musical.** Aucune collision avec `songs.country`, qui
  pointe la table `countries` : deux colonnes, deux tables de référence.

Les positions vont de 10 en 10 entre Lam (60) et Other (999), pour insérer plus tard
sans renuméroter. `on conflict (code) do nothing` rend `0009` rejouable et respecte un
genre que vous auriez déjà créé à la main sous le même code.

### Valeurs par défaut

Une chanson créée part sur **genre « Other »** et **provenance « Thaïlande »**. Les
défauts sont posés à deux endroits, et ce n'est pas une redondance :

- dans le formulaire, pour que la liste s'affiche déjà pré-sélectionnée ;
- **en base** (`alter column … set default`), parce que l'import YouTube en lot insère
  sans passer par l'éditeur — sans ça ses chansons arriveraient sans genre ni
  provenance.

En **édition** le formulaire ne pré-sélectionne rien : il reprend ce qui est stocké, y
compris « non renseigné », qu'il ne faut pas écraser en silence.

### Filtrer

`?genre=<code>`, `?pays=<code>`, `?auteur=<username>`, `?statut=<état>` et `?tab=1` se
combinent à la recherche et au tri. Les listes sont dans le même formulaire GET que la
recherche : tout part ensemble, sans JavaScript.

**Les mêmes filtres sur les trois écrans** — catalogue, mon espace, modération. Un seul
module les lit (`src/lib/song-filters.ts`), une seule barre les affiche
(`SongFilterBar`). Écrits trois fois, ils auraient divergé au premier ajustement, et un
filtre qui ne se comporte pas pareil d'un écran à l'autre est pire qu'un filtre absent :
on croit avoir cherché.

Les trois n'affichent pas les mêmes contrôles pour autant, et c'est chaque page qui le
dit plutôt qu'une barre qui devine :

| Écran                  | Recherche | Genre | Provenance | Déposant | État | Tablature |
| ---------------------- | :-------: | :---: | :--------: | :------: | :--: | :-------: |
| Catalogue              | ✓ | ✓ | ✓ | ✓ | — | ✓ |
| Mon espace — chansons  | ✓ | ✓ | ✓ | — | ✓ | ✓ |
| Mon espace — favoris   | ✓ | ✓ | ✓ | ✓ | — | ✓ |
| Modération              | ✓ | ✓ | ✓ | ✓ | onglets | ✓ |

Le déposant n'a aucun sens sur « mes chansons », elles sont toutes à vous ; l'état n'en
a aucun dans le catalogue, qui ne montre que du publié. Dans la modération l'état est
déjà la rangée d'onglets : le remettre en liste l'aurait posé deux fois sur la requête.
Sur « mes chansons » le déposant est **écrasé**, pas seulement masqué — sinon une URL
forgée à la main porterait un filtre invisible à l'écran et la liste paraîtrait vide
sans raison.

**Les trois lisent `songs_listing`**, la vue en `security_invoker` : mon espace et la
modération interrogeaient `songs` avec une jointure, ce qui leur interdisait de filtrer
sur `author_username`. Passer à la vue leur donne les mêmes colonnes qu'au catalogue —
et rien de plus à lire, la policy `songs_select` tranchant toujours ce que chacun voit.
En contrepartie les lignes sont plates, d'où `listingToSong()` pour les composants qui
attendent un auteur imbriqué.

**Les champs cachés ne sont pas de la plomberie.** Un formulaire GET remplace toute la
chaîne de requête au lieu de la compléter : sans eux, filtrer depuis l'onglet
« favoris » ou l'onglet « publiées » renverrait à l'onglet par défaut. « Effacer » les
conserve pour la même raison.

« Aucun résultat » et « aucune chanson » sont deux messages distincts : le premier se
corrige en effaçant les filtres, le second en déposant un morceau.

Sur les **cartes**, provenance et genre sont des étiquettes cliquables qui filtrent le
catalogue. En mode **rangées** elles restent de simples badges : la rangée entière est
un `<a>` et un lien ne s'imbrique pas dans un lien — c'est la même contrainte qui avait
imposé de casser la carte-lien pour le bouton « j'aime ».

Les codes venus de l'URL sont validés contre `^[a-z][a-z0-9_-]{1,31}$` avant d'atteindre
la requête, le déposant contre le format d'un `username`, l'état contre la liste des
quatre. Une valeur refusée vaut « pas de filtre ». Dans la recherche, `%` et `,` sont
remplacés par des espaces : ce sont la syntaxe même du filtre PostgREST, et une
recherche sur « 50%, live » deviendrait sinon plusieurs conditions.

### Gabarit d'une nouvelle chanson

Une seule phrase, la même dans les deux langues :

```
Tablature (chordpro format) & lyrics requested, please edit this song and update with your tab.
```

Même dans les deux langues parce que c'est du contenu à réécrire, pas de l'interface :
le gabarit s'adresse au prochain contributeur, qui va tout remplacer.

La version précédente montrait aussi les quatre notations utiles — `{c:}`, `{time:}`,
`{soc}/{eoc}` et des accords d'exemple. Ces accords d'exemple comptaient dans
`songs.has_tab`, et une chanson que personne n'avait encore écrite s'annonçait donc
comme transcrite. Le gabarit ne contient plus un seul accord ; les notations sont
expliquées dans le panneau d'aide de l'éditeur, où elles ne polluent rien.

Les accolades traversent la traduction intactes : `translator()` ne remplace que les
variables qu'on lui passe, il ne balaie pas la chaîne. C'est ce qui permet d'écrire
`{sot}` et `{eot}` dans un message d'aide sans qu'ils soient pris pour des variables.

## Bandeau de l'accueil

Sous le titre, une photo par langue : `src/assets/hero-fr.jpg` et `hero-en.jpg`, le
titre étant incrusté dans l'image. Rendu par `HeroBanner.tsx`.

**Dans `src/assets`, pas dans `public`.** Importés, les fichiers passent par
`next/image`, qui ré-encode et sert la bonne taille : l'original de 981 ko part en
**164 ko** à définition égale (1408 × 768), et en 828 px sur un téléphone. Dans
`public`, le fichier d'origine serait servi tel quel à tout le monde.

Trois attributs qui ne sont pas décoratifs :

- `priority` — le bandeau est la première chose visible ; sans lui l'image est
  chargée paresseusement et arrive après le reste.
- `placeholder="blur"` — une version floue de quelques octets, incrustée dans le
  HTML, tient la place pendant le chargement : la page ne saute pas.
- `sizes` — dit au navigateur la largeur réellement occupée. Sans cette indication
  il suppose la pleine largeur de la fenêtre et télécharge trop grand.

**L'alternative textuelle reprend le titre incrusté.** Un texte dessiné dans une image
n'existe ni pour un moteur de recherche, ni pour une synthèse vocale : c'est le prix
d'un titre dans la photo, et `home.bannerAlt` le paie.

**Le bandeau vit dans la grille du bandeau-titre**, en troisième enfant occupant les
deux colonnes. Il aurait été plus simple de le poser après la section, mais en colonne
unique l'ordre du DOM le renvoyait alors derrière les quatre paragraphes de l'accroche
et les boutons — hors de l'écran, sur un téléphone. Un `order` le remonte sous le
titre.

Deux limites connues :

- **La source fait 1408 px de large.** Le bandeau en occupe jusqu'à 1100 : sur un
  écran à deux pixels par point, il en faudrait ~2200 pour rester parfaitement net.
- **Deux titres cohabitent** : le `h1` de la page et celui peint dans l'image. Seul
  le premier compte pour un moteur de recherche, mais l'œil en voit deux.

## Thèmes

Deux thèmes, sombre et clair — c'est tout ce que l'interface propose. Le choix vit
dans le cookie `ap.theme` (`dark` | `light`), lu côté serveur : `data-theme` est posé
pendant le rendu, donc pas de clignotement au chargement. La bascule applique le
changement immédiatement sur `<html data-theme>` — c'est purement CSS, sans
aller-retour serveur.

Tant que rien n'a été choisi, **aucun `data-theme` n'est écrit** et le réglage du
navigateur décide, via `prefers-color-scheme`. Le visiteur garde donc le confort de son
système sans avoir à choisir, mais l'interface ne lui propose que deux boutons.

Les deux palettes sont déclarées **une seule fois** dans `globals.css`, sous les
préfixes `--d-*` (sombre) et `--l-*` (clair), puis mappées sur les tokens actifs
(`--bg`, `--fg`, `--accent`…). Ajouter une couleur = deux lignes de palette et une
ligne de mapping par bloc de thème.

| | Sombre | Clair |
|---|---|---|
| Fond | `#0b0d12` | `#eaeef4` |
| Panneau | `#111419` | `#f7f9fc` |
| Encre | `#edf0f5` | `#131720` |
| Accent | `#f0b567` ambre | `#1c5f8c` bleu pétrole |
| Texte sur accent | `#1a1204` | `#ffffff` |

La bascule est un groupe de deux boutons (`.seg`, soleil / lune) avec `aria-pressed`,
pas une liste déroulante. Sans choix enregistré le composant interroge
`matchMedia('(prefers-color-scheme: dark)')` après hydratation pour marquer le bon
bouton, et suit un changement de réglage du navigateur sans rechargement.

Trois règles de cascade, dans cet ordre : `:root` porte le thème clair,
`@media (prefers-color-scheme: dark) { :root:not([data-theme='light']) }` bascule en
sombre quand rien n'est choisi, et `:root[data-theme='dark']` force le sombre. Un
ancien cookie `ap.theme=system` n'est plus une valeur valide : il est ignoré, ce qui
retombe exactement sur l'ancien comportement.

**Un seul accent par thème** : il ne signale que les accords et le titre du refrain.
Les autres titres de section sont gris, prolongés d'un filet en `::after`. Les doigtés
des diagrammes reprennent l'accent — avant, ils étaient turquoise pendant que les
noms d'accords étaient ambre.

En clair, le fond porte une vraie teinte et les **panneaux sont plus clairs que la
page** : l'élévation se lit sans ombre portée.

Contrastes mesurés au calcul WCAG, pas à l'œil, et revérifiés dans la page servie :
accent `5,9 : 1` sur clair et `10,7 : 1` sur sombre, gris secondaire `7,0 : 1` et
`7,8 : 1`, gris tertiaire `4,9 : 1` et `4,7 : 1` — c'est ce dernier qui a fixé
`--l-ink-3` et `--d-ink-3`, les valeurs plus claires tombant sous le seuil AA pour du
petit texte.

À l'impression, les tokens repassent en noir sur blanc quel que soit le thème actif :
inutile de couvrir un fond sombre.

## Recherche rapide (barre du haut)

Une loupe et un champ, dans la barre de navigation, qui mènent au catalogue.
`NavSearch.tsx` — un formulaire GET ordinaire, sans JavaScript.

**Le champ s'appelle `q`, comme celui de `/chansons`.** Les deux écrans partagent
donc la route et l'analyseur de paramètres : `/fr/chansons?q=…` ou `/en/songs?q=…`
selon la langue, l'adresse étant construite par `localePath()`. Ouvrir une seconde
syntaxe de recherche aurait donné deux chemins à tenir d'accord, dont un seul est
réellement exercé.

**La loupe est le bouton d'envoi, pas une icône posée dans le champ.** C'est ce qui
permet de la garder seule sous 980 px, où la barre devient trop serrée pour un champ
texte : elle envoie alors un `q` vide, c'est-à-dire le catalogue complet, où la
recherche s'affiche en pleine largeur avec ses filtres. Un lien vers `/chansons`
aurait donné le même résultat, mais aurait cessé de marcher le jour où le champ
redeviendrait visible — ici les deux états sont le même formulaire.

**Le champ ne se repréremplit pas** avec le terme cherché. Ce n'est pas un oubli :
un layout ne reçoit pas les paramètres d'URL dans l'App Router, et aller les chercher
côté client pour ce seul confort transformerait un formulaire statique en composant
interactif chargé sur toutes les pages. C'est le champ de `/chansons`, lui rempli, qui
porte le terme une fois sur la page de résultats.

Au passage : le compteur affichait « 1 résultats » sur toute recherche précise. Il
passe par `plural()`, comme le reste.

## Affichage des listes

Deux modes, **rangées** ou **cartes**, sur le catalogue, l'accueil, mon espace
(mes chansons et favoris) et la file de modération. Une seule préférence pour tout
le site, dans le cookie `ap.view` (`list` | `cards`), lue côté serveur : le bon mode
est rendu dès la première réponse, pas après coup.

Contrairement au thème, la bascule n'est pas purement CSS — les deux modes ne
partagent pas le même balisage — donc elle écrit le cookie puis appelle
`router.refresh()`.

- **Rangées** : grille tabulaire titre / album / ton / capo / vidéo / déposant,
  avec en-tête de colonnes. Sous 820 px elle se replie en pile lisible plutôt que de
  déborder.
- **Cartes** : grille de pochettes 16/10, `minmax(240px, 1fr)`.

Dans mon espace et en modération, les actions (modifier, supprimer, publier, refuser)
suivent le mode : en ligne dans la rangée, sous la carte en mode cartes.

## Typographie

Quatre familles, chargées par `next/font/google` (auto-hébergées, aucune requête
externe, aucun décalage de mise en page) : **Fraunces** pour le seul mot-symbole,
**Instrument Serif** pour les titres, **Manrope** pour l'interface, **JetBrains Mono**
pour les tablatures, les minutages et les chiffres. Elles arrivent dans le CSS via
`--display`, `--serif`, `--sans`, `--mono`, avec un repli déclaré pour chacune.

Le logo est le seul endroit où Fraunces sert. C'est une police variable dont les axes
`SOFT` (arrondi des terminaisons) et `WONK` (italiques penchées) sont demandés
explicitement à `next/font` : `SOFT 80` adoucit le mot, là où Instrument Serif reste
sèche et contrastée pour les titres. L'esperluette est mise en italique, en graisse
plus légère et en gris — le geste habituel d'un mot-symbole en deux parties. Le nom
vient toujours de la traduction `nav.brand` : `BrandMark` le coupe sur « ` & ` » et
rend le nom tel quel s'il n'en contient pas.

## Métronome

Bouton facultatif de la barre d'outils de lecture : il ouvre une barre avec départ /
arrêt, tempo de 30 à 260 bpm (boutons, curseur, ou tempo tapé), et 2, 3, 4 ou 6 temps
par mesure. Fermer la barre coupe le son.

Le clic est **synthétisé** par l'API Web Audio — un oscillateur court, plus aigu et
plus fort sur le premier temps — donc aucun fichier audio à charger. `setInterval` ne
sert qu'à remplir une file d'attente 120 ms à l'avance ; le tempo, lui, est donné par
l'horloge audio. C'est ce qui évite la dérive : mesuré à 100 bpm, l'écart entre deux
clics est de 600,000 ms, sans dérive sur la durée.

Le voyant de mesure suit `ctx.currentTime`, pas le planificateur : sinon il s'allumerait
jusqu'à 120 ms avant le son. Tempo et nombre de temps sont mémorisés dans
`localStorage` (`ap.metronome`) et se changent **sans interrompre** le clic. Le contexte
audio n'est créé qu'au clic sur « Lancer », qui fait office de geste utilisateur exigé
par les navigateurs.

## Langues

Deux langues : français (par défaut) et anglais. Le français est la source de vérité dans
`src/lib/i18n.ts` ; le dictionnaire anglais est typé `Record<MessageKey, string>`, donc
**oublier une clé casse `tsc`**. Ajouter une langue = ajouter son code à `LOCALES`, son
libellé à `LOCALE_LABEL` et un dictionnaire complet.

- la bascule est une paire de drapeaux dessinés en SVG (`.seg.flags`), l'inactif
  désaturé et éteint. Les drapeaux emoji sont écartés : Windows ne les rend pas, il
  affiche les deux lettres du code pays ;
- un drapeau désigne un pays, pas une langue : le nom accessible du bouton porte la
  langue (`Français`, `English`) et `lang` sur le bouton la fait prononcer
  correctement ;
- le choix vit dans le cookie `ap.lang` (un an), lisible côté serveur : le rendu serveur
  repart dans la bonne langue, y compris les `<title>` et les descriptions ;
- à la première visite, le middleware devine la langue via `Accept-Language` ;
- composants serveur : `const { t } = await getT()` (`src/lib/i18n-server.ts`) ;
- composants clients : `const t = useT()`, fourni par `I18nProvider` dans le layout ;
- `<html lang>` suit la langue choisie.

Conséquence : toutes les pages sont rendues à la demande (le cookie interdit le cache
statique). Le contenu des chansons n'est pas traduit — seule l'interface l'est.

## Avatars

L'avatar est **généré** à partir du pseudo (`src/lib/avatar.ts`) : hachage FNV-1a du
pseudo → teinte, décor géométrique et initiales tirées du nom affiché (« Jean Dupont »
→ « JD », « thibaud » → « TH »). Le résultat est un SVG en `data:` URI : rien n'est
stocké, aucune requête réseau, même image à chaque rendu.

L'**envoi d'une photo est volontairement masqué** pour l'instant : le composant
`ImageUploader`, la colonne `profiles.avatar_url` et le bucket `avatars` restent en place,
et `profileAvatar()` préfère la photo si la colonne est renseignée. Pour réactiver
l'envoi, remettre `<ImageUploader bucket="avatars" … />` dans `ProfileForm` et repasser
`avatar` dans l'appel à `updateProfile`.

## Images

L'illustration d'une chanson est résolue dans cet ordre :

1. `cover_url` — image envoyée par l'auteur (bucket `covers`) ou URL collée ;
2. miniature de la vidéo YouTube (`i.ytimg.com/vi/<id>/hqdefault.jpg`) ;
3. image générée à partir du titre — SVG déterministe servi par
   `/chansons/<slug>/cover` (dégradé dont la teinte dérive du titre, manche stylisé,
   titre et artiste). Elle sert aussi d'image Open Graph.

Aucune génération n'est stockée : les deux derniers cas sont calculés à la volée, donc
un changement de titre ou de vidéo met l'image à jour tout seul.

## Chansons privées

Cocher « Chanson privée » dans l'éditeur : la chanson n'est lisible que par son auteur
et les administrateurs, ne passe pas par la modération, n'apparaît ni dans les listes ni
dans le sitemap, et son image générée est protégée par la même policy. Elle reste
utilisable dans vos playlists et vos favoris. La repasser en publique redonne accès au
bouton « Envoyer à validation ».

## Format de saisie

ChordPro : `[Am]paroles`, plus les directives ci-dessous. L'éditeur accepte aussi le
collage « accords au-dessus des paroles » et le convertit (bouton **⇄ Convertir**).

| Directive | Effet |
|---|---|
| `{title: …}` `{artist: …}` `{album: …}` `{year: …}` | métadonnées |
| `{key: G}` `{capo: 2}` `{tempo: 90}` | infos de jeu |
| `{video: url}` | vidéo YouTube associée |
| `{c: Refrain}` / `#Refrain` / `[Refrain]` | titre de section |
| `{soc: …}` … `{eoc}` | refrain mis en avant |
| `{time: 1:24}` | repère cliquable vers la vidéo + surlignage pendant la lecture |
| `{sot}` … `{eot}` | bloc de tablature |

## Raccourcis (page de lecture)

`Espace` défilement · `k` lecture/pause vidéo · `←`/`→` ±5 s · `+`/`−` transposer

## Arborescence

```
src/lib/chords.ts        théorie musicale, transposition, formes d'accords
src/lib/chordpro.ts      analyse ChordPro, conversion, repères temporels
src/lib/theme.ts         thème : cookie ap.theme, attribut data-theme
src/lib/view.ts          mode d'affichage : cookie ap.view (rangées / cartes)
src/lib/i18n.ts          dictionnaires fr/en (le français est la source de vérité)
src/lib/i18n-server.ts   langue courante côté serveur (cookie ap.lang)
src/lib/avatar.ts        avatar SVG déterministe dérivé du pseudo
src/lib/countries.ts     provenance : libellés, code technique
src/lib/genres.ts        genre : défauts à la création
src/lib/genres-server.ts liste des genres depuis la base
src/lib/slug.ts          code technique partagé par les deux listes
src/lib/countries-server.ts  liste des provenances depuis la base
src/lib/sort.ts          options de tri du catalogue (?tri=)
src/lib/youtube.ts       identifiants vidéo / playlist, lien « tout écouter »
src/lib/youtube-api.ts   API YouTube Data v3 + nettoyage des titres (serveur seul)
src/lib/guard.ts         requireAdmin() partagé par les Server Actions
src/lib/supabase/        clients serveur / navigateur (@supabase/ssr)
src/lib/locale-path.ts   préfixes /fr /en : découpe, hreflang, chemin de connexion
src/lib/revalidate.ts    purge une page dans les deux langues
src/middleware.ts        langue dans l'URL + session + pages protégées
src/app/actions/         Server Actions : chansons, favoris, playlists, modération
src/app/[locale]/        tout le site, sous /fr et /en
src/app/[locale]/chansons/   liste, page de lecture, édition
src/app/[locale]/me/         mes chansons, favoris, playlists
src/app/[locale]/playlists/  playlists publiques, détail, recueil imprimable
src/app/[locale]/admin/      file de modération
src/app/[locale]/admin/import/   import YouTube, playlist ou vidéo (admin)
src/app/[locale]/admin/membres/  rôles des membres (admin)
src/app/[locale]/admin/pays/     liste des provenances (admin)
src/app/[locale]/admin/genres/   liste des genres (admin)
src/app/auth/            retours OAuth et déconnexion — hors arbre linguistique
src/app/chansons/[slug]/cover/  pochette générée — hors arbre linguistique
src/components/          Sheet, SongViewer, YouTubePlayer, éditeur, diagrammes
src/components/I18nProvider.tsx  contexte de langue pour les composants clients
src/components/LangSwitcher.tsx  sélecteur FR / EN (navigue vers l'autre préfixe)
src/components/LocaleLink.tsx    <Link> qui préfixe la langue courante
src/components/ThemeSwitcher.tsx sélecteur sombre / clair / système
src/components/ViewToggle.tsx    bascule rangées / cartes
src/components/SongRow.tsx       une chanson en rangée tabulaire
src/components/NavLinks.tsx      liens de navigation avec état actif
src/components/NavSearch.tsx     recherche rapide de la barre du haut
src/components/SongFilterBar.tsx barre de recherche et filtres, partagée par 3 écrans
src/components/BrandMark.tsx     marque : manche dessiné + nom
src/components/HeroBanner.tsx    bandeau de l'accueil, une photo par langue
src/assets/              images importées, servies par next/image
src/components/SiteFooter.tsx    pied de page
src/components/Analytics.tsx     GA4 facultatif (NEXT_PUBLIC_GA_ID)
src/components/Metronome.tsx     métronome Web Audio, tempo tapé, temps par mesure
src/components/LikeButton.tsx    un « j'aime » par membre et par chanson
src/components/Heart.tsx         cœur décoratif du « j'aime »
src/components/CountryManager.tsx  édition des provenances
src/components/GenreManager.tsx    édition des genres
src/components/MemberManager.tsx   promotion / rétrogradation des membres
src/components/BulkRows.tsx        sélection multiple : cases et barre d'actions
src/components/BulkSongEdit.tsx    édition groupée : visibilité, genre, album…
src/components/BulkModeration.tsx  publication / dépublication groupée
src/components/BulkSongSubmit.tsx  envoi groupé à la publication
src/lib/song-content.ts            contenu posé sur une chanson importée
src/components/YouTubeImport.tsx analyse, relecture et import (playlist ou vidéo)
src/components/PlaylistItems.tsx  ordre, retrait, « lire ensuite »
src/components/PlaylistActions.tsx partage, duplication, description
src/components/QueueBar.tsx       file de lecture : aléatoire, répétition
src/lib/seo.ts           URL absolues et données structurées JSON-LD
src/app/robots.ts        robots.txt généré (les deux langues)
src/app/sitemap.ts       plan du site doublé, chaque entrée portant ses hreflang
supabase/migrations/     schéma SQL + RLS
```

## Droits d'auteur

Les paroles sont des œuvres protégées. La validation par un administrateur et la
déclaration de droits à la soumission sont des garde-fous, pas une licence : ne publiez
que vos créations, des œuvres du domaine public, ou des contenus autorisés par leurs
ayants droit. Voir `/mentions-legales` pour la procédure de retrait.
