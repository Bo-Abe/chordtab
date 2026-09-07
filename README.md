# 🎸 Accords & Paroles — application communautaire

Next.js 15 (App Router) + Supabase (auth, Postgres, RLS), déployable sur Vercel.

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

Variables d'environnement à définir dans Vercel (Production **et** Preview) :

| Variable | Valeur |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL du projet Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | clé `anon` |
| `NEXT_PUBLIC_SITE_URL` | `https://<votre-domaine>` |

Après le premier déploiement, reportez le domaine Vercel dans les *Redirect URLs*
de Supabase, sinon les liens de connexion renverront vers `localhost`.

> La clé `service_role` n'est **pas** utilisée : toutes les requêtes passent par RLS
> avec l'identité de l'utilisateur. Ne la mettez jamais dans une variable `NEXT_PUBLIC_*`.

## Modèle de données

| Table | Rôle |
|---|---|
| `profiles` | profil public lié à `auth.users`, champ `role` (`user` / `admin`) |
| `songs` | chanson ChordPro, `status` = `draft` → `pending` → `published` / `rejected` |
| `favorites` | favoris, strictement privés (clé `user_id, song_id`) |
| `playlists` | playlists, `is_public` pour le partage en lecture |
| `playlist_items` | contenu ordonné d'une playlist |

Colonnes ajoutées par `0003` : `profiles.avatar_url`, `songs.cover_url`,
`songs.visibility` (`public` / `private`).

Garde-fous appliqués **dans la base** (pas seulement dans l'UI) :

- un membre ne peut créer/modifier que ses propres chansons, en statut `draft` ou `pending` ;
- seul un admin peut passer une chanson en `published` ou `rejected` (trigger `songs_guard_status`) ;
- une chanson publiée n'est plus modifiable par son auteur sans repasser par la modération ;
- personne ne peut s'auto-attribuer le rôle `admin` (trigger `profiles_guard_role`) ;
- les brouillons **et les chansons privées** ne sont visibles que de leur auteur et des
  admins (policy `songs_select`) ;
- une chanson passée en `private` retombe automatiquement en `draft` : elle ne peut pas
  se retrouver publiée (trigger `songs_guard_visibility`) ;
- le pseudo doit respecter `^[a-z0-9][a-z0-9_-]{2,23}$` (contrainte SQL) et reste unique ;
- dans Storage, chacun n'écrit que sous `<son id>/…` — la lecture, elle, est publique.

## Langues

Deux langues : français (par défaut) et anglais. Le français est la source de vérité dans
`src/lib/i18n.ts` ; le dictionnaire anglais est typé `Record<MessageKey, string>`, donc
**oublier une clé casse `tsc`**. Ajouter une langue = ajouter son code à `LOCALES`, son
libellé à `LOCALE_LABEL` et un dictionnaire complet.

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
src/lib/i18n.ts          dictionnaires fr/en (le français est la source de vérité)
src/lib/i18n-server.ts   langue courante côté serveur (cookie ap.lang)
src/lib/avatar.ts        avatar SVG déterministe dérivé du pseudo
src/lib/supabase/        clients serveur / navigateur (@supabase/ssr)
src/middleware.ts        rafraîchissement de session + pages protégées
src/app/actions/         Server Actions : chansons, favoris, playlists, modération
src/app/chansons/        liste, page de lecture, édition
src/app/me/              mes chansons, favoris, playlists
src/app/admin/           file de modération
src/components/          Sheet, SongViewer, YouTubePlayer, éditeur, diagrammes
src/components/I18nProvider.tsx  contexte de langue pour les composants clients
src/components/LangSwitcher.tsx  sélecteur FR / EN
supabase/migrations/     schéma SQL + RLS
```

## Droits d'auteur

Les paroles sont des œuvres protégées. La validation par un administrateur et la
déclaration de droits à la soumission sont des garde-fous, pas une licence : ne publiez
que vos créations, des œuvres du domaine public, ou des contenus autorisés par leurs
ayants droit. Voir `/mentions-legales` pour la procédure de retrait.
