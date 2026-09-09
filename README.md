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
- Playlists personnelles (ordre modifiable, publiques ou privées) et favoris
- Lecture : transposition, capo, diagrammes d'accords, défilement automatique,
  vidéo YouTube avec boucle A/B et repères de section synchronisés

## 1. Créer le projet Supabase

1. <https://supabase.com> → **New project**.
2. **SQL Editor** → exécuter les migrations **dans l'ordre** :
   `supabase/migrations/0001_init.sql`, puis `0002_fix_guards_server_context.sql`,
   puis `0003_profiles_media_and_visibility.sql`.
   Elles créent les tables, les triggers de modération, les policies RLS et les
   deux buckets Storage (`avatars`, `covers`) avec leurs règles d'accès.
3. **Authentication → Providers** : activer *Email* (lien magique).
   Pour Google : activer *Google*, renseigner Client ID/Secret, et ajouter
   `https://<votre-domaine>/auth/callback` dans les URL de redirection.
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

La page `/admin` devient accessible : file d'attente, publication, refus avec motif,
dépublication.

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
| `countries` | provenances proposées à la saisie, éditables par un admin |
| `genres` | genres musicaux, même principe, un seul libellé non traduit |
| `song_likes` | un « j'aime » par membre et par chanson (clé `song_id, user_id`) |
| `songs_listing` | **vue** de listage : chanson + nom d'auteur + libellés + « j'aime » |

Colonnes ajoutées par `0003` : `profiles.avatar_url`, `songs.cover_url`,
`songs.visibility` (`public` / `private`). Par `0004` : `songs.country`,
`songs.featured_at`. Par `0005` : `songs.genre`, plus les valeurs par défaut
`genre = 'other'` et `country = 'thailande'`.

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
- **`sitemap.xml`** : accueil, catalogue, mentions légales, chansons publiées et
  publiques, pages membres.
- **Open Graph et Twitter Card** partout, avec l'image de la chanson en 1200×630.
- `lang` suit la langue choisie, un seul `h1` par page, lien d'évitement clavier.

**Limite assumée** : la langue vit dans un cookie, pas dans l'URL. Un moteur ne voit
donc qu'une seule version de chaque page et il n'y a pas de `hreflang` à déclarer.
Pour indexer les deux langues il faudrait des préfixes d'URL (`/fr/`, `/en/`), ce qui
redonnerait aussi des pages statiques par langue. C'est un chantier à part.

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

### Importer une playlist YouTube (administrateurs)

`/admin/import` crée des chansons en lot depuis une playlist YouTube publique.
Réservé au rôle `admin` — la garde est dans la Server Action elle-même
(`src/lib/guard.ts`), pas seulement dans la page.

Fonctionnement :

1. **Analyse** — `playlists.list` pour le nom, puis `playlistItems.list` paginé
   (50 par page, 4 pages, soit 200 vidéos au plus). Coût : 1 unité de quota par appel.
   Les vidéos supprimées ou devenues privées sont écartées.
2. **Découpage** — `splitTitle()` devine artiste et titre : les mentions de bruit
   (`(Official Video)`, `[HD]`, `- Remastered`, `4K`…) sont retirées, `Artiste - Titre`
   est supposé, et la chaîne propriétaire sert d'artiste de secours (`Artiste - Topic`
   → `Artiste`). `Live`, `Acoustic` et `Demo` sont **conservés** : ce sont des versions
   différentes. L'heuristique se trompe, donc rien n'est écrit sans relecture.
3. **Relecture** — chaque ligne est cochable et éditable. Les vidéos déjà présentes en
   base sont détectées par identifiant (peu importe la forme de l'URL stockée),
   affichées « déjà en base » et non importables.
4. **Création** — les chansons sont créées en **brouillon privé** (`status = 'draft'`,
   `visibility = 'private'`), donc hors catalogue et hors file de modération. Une
   chanson sans accords ne vaut rien : elle ne doit pas polluer la recherche. Une
   playlist privée du même nom peut être créée pour regrouper l'import.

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
rattache tout le catalogue existant à « Other ».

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

`?genre=<code>` et `?pays=<code>` se combinent à la recherche et au tri. Les deux
listes sont dans le même formulaire GET que la recherche, à côté de la barre : tout
part ensemble, sans JavaScript.

Sur les **cartes**, provenance et genre sont des étiquettes cliquables qui filtrent le
catalogue. En mode **rangées** elles restent de simples badges : la rangée entière est
un `<a>` et un lien ne s'imbrique pas dans un lien — c'est la même contrainte qui avait
imposé de casser la carte-lien pour le bouton « j'aime ».

Les codes venus de l'URL sont validés contre `^[a-z][a-z0-9_-]{1,31}$` avant d'atteindre
la requête.

### Gabarit d'une nouvelle chanson

Le contenu de départ d'une chanson vide est le même dans les deux langues : c'est du
contenu à réécrire, pas de l'interface. Il demande explicitement une contribution
(« Tablature & lyrics requested, please edit this song. ») et montre au passage les
quatre notations utiles — `{c:}`, `{time:}`, `{soc}/{eoc}` et les accords entre
crochets. Les accolades traversent la traduction intactes : `translator()` ne remplace
que les variables qu'on lui passe, il ne balaie pas la chaîne.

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
src/middleware.ts        rafraîchissement de session + pages protégées
src/app/actions/         Server Actions : chansons, favoris, playlists, modération
src/app/chansons/        liste, page de lecture, édition
src/app/me/              mes chansons, favoris, playlists
src/app/admin/           file de modération
src/app/admin/import/    import en lot d'une playlist YouTube (admin)
src/app/admin/pays/      liste des provenances (admin)
src/app/admin/genres/    liste des genres (admin)
src/components/          Sheet, SongViewer, YouTubePlayer, éditeur, diagrammes
src/components/I18nProvider.tsx  contexte de langue pour les composants clients
src/components/LangSwitcher.tsx  sélecteur FR / EN
src/components/ThemeSwitcher.tsx sélecteur sombre / clair / système
src/components/ViewToggle.tsx    bascule rangées / cartes
src/components/SongRow.tsx       une chanson en rangée tabulaire
src/components/NavLinks.tsx      liens de navigation avec état actif
src/components/BrandMark.tsx     marque : manche dessiné + nom
src/components/SiteFooter.tsx    pied de page
src/components/Analytics.tsx     GA4 facultatif (NEXT_PUBLIC_GA_ID)
src/components/Metronome.tsx     métronome Web Audio, tempo tapé, temps par mesure
src/components/LikeButton.tsx    un « j'aime » par membre et par chanson
src/components/Heart.tsx         cœur décoratif du « j'aime »
src/components/CountryManager.tsx  édition des provenances
src/components/GenreManager.tsx    édition des genres
src/components/YouTubeImport.tsx analyse, relecture et import d'une playlist
src/lib/seo.ts           URL absolues et données structurées JSON-LD
src/app/robots.ts        robots.txt généré
supabase/migrations/     schéma SQL + RLS
```

## Droits d'auteur

Les paroles sont des œuvres protégées. La validation par un administrateur et la
déclaration de droits à la soumission sont des garde-fous, pas une licence : ne publiez
que vos créations, des œuvres du domaine public, ou des contenus autorisés par leurs
ayants droit. Voir `/mentions-legales` pour la procédure de retrait.
