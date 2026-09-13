/**
 * Traductions de l'interface. Le français est la source de vérité : `en` est
 * typé `Record<Key, string>`, donc oublier une clé casse la compilation.
 *
 * Les valeurs peuvent contenir des variables `{nom}`, remplacées par `t()`.
 */

export const LOCALES = ['fr', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'fr';
export const LOCALE_COOKIE = 'ap.lang';

export const LOCALE_LABEL: Record<Locale, string> = {
  fr: 'Français',
  en: 'English'
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

/** Choisit la meilleure langue d'après l'en-tête `Accept-Language`. */
export function localeFromAcceptLanguage(header: string | null | undefined): Locale {
  if (!header) return DEFAULT_LOCALE;
  const ranked = header
    .split(',')
    .map((part) => {
      const [tag, ...params] = part.trim().split(';');
      const q = params.find((p) => p.trim().startsWith('q='));
      return { tag: tag.trim().toLowerCase(), q: q ? Number(q.split('=')[1]) || 0 : 1 };
    })
    .sort((a, b) => b.q - a.q);
  for (const { tag } of ranked) {
    const base = tag.split('-')[0];
    if (isLocale(base)) return base;
  }
  return DEFAULT_LOCALE;
}

const fr = {
  /* ---- navigation ---- */
  'nav.brand': 'ChordGuiTab',
  'nav.songs': 'Catalogue',
  'nav.playlists': 'Playlist',
  'nav.add': 'Nouveau',
  'nav.mySpace': 'Mon espace',
  'nav.moderation': 'Modération',
  'nav.signIn': 'Se connecter',
  'nav.signOut': 'Se déconnecter',
  'nav.language': 'Langue',
  'nav.skip': 'Aller au contenu',
  'nav.main': 'Navigation principale',
  'a11y.transposeDown': 'Transposer un demi-ton plus bas',
  'a11y.transposeUp': 'Transposer un demi-ton plus haut',
  'a11y.transposeReset': 'Revenir au ton d’origine',
  'a11y.capoDown': 'Descendre le capo d’une case',
  'a11y.capoUp': 'Monter le capo d’une case',
  'a11y.capoReset': 'Revenir au capo d’origine',
  'a11y.fontSmaller': 'Réduire la taille du texte',
  'a11y.fontLarger': 'Augmenter la taille du texte',
  'a11y.speed': 'Vitesse de défilement',
  'footer.tagline':
    'Paroles, accords et tablatures de guitare, déposés par leurs membres et validés avant publication.',
  'footer.explore': 'Explorer',
  'footer.community': 'Communauté',
  'footer.about': 'À propos',
  'footer.sitemap': 'Plan du site',
  'footer.report': 'Signaler un contenu',
  'footer.rights': 'Tous droits des œuvres réservés à leurs auteurs.',
  'theme.label': 'Thème',
  'theme.dark': 'Sombre',
  'theme.light': 'Clair',
  'view.label': 'Affichage',
  'view.list': 'Affichage en liste',
  'view.cards': 'Affichage en cartes',
  'rows.title': 'Titre',
  'rows.album': 'Album',
  'rows.key': 'Ton',
  'rows.capo': 'Capo',
  'rows.video': 'Vidéo',
  'rows.by': 'Déposée par',

  // ------------------------------------------- provenance, voix, tri
  'editor.field.country': 'Provenance',
  'editor.field.genre': 'Genre',
  'editor.tabFound': 'Contenu au format ChordPro reconnu : la chanson compte comme transcrite.',
  'editor.tabNone':
    'Pas encore de transcription : il faut au moins dix accords entre crochets, comme dans « pa[G]role », ou une tablature entre {sot} et {eot}.',

  'filter.apply': 'Filtrer',
  'filter.reset': 'Tout afficher',
  'filter.withTab': 'Avec tablature',
  'filter.allGenres': 'Tous les genres',
  'filter.allCountries': 'Toutes les provenances',
  'filter.allAuthors': 'Tous les déposants',
  'filter.status': 'État',
  'filter.allStatuses': 'Tous les états',
  'filter.byGenre': 'Filtrer sur le genre {value}',
  'filter.byCountry': 'Filtrer sur la provenance {value}',

  'genres.title': 'Genres musicaux',
  'genres.cta': 'Gérer les genres',
  'genres.intro':
    'Liste proposée à la saisie d’une chanson, modifiable ici sans redéploiement. Un seul libellé : ces noms ne se traduisent pas.',
  'genres.addTitle': 'Ajouter un genre',
  'genres.label': 'Libellé',
  'genres.confirmDelete': 'Supprimer le genre « {name} » ?',
  'genres.deleteHint':
    'Supprimer un genre ne supprime aucune chanson : celles qui le portaient repassent simplement sans genre.',
  'editor.countryNone': '— non renseignée —',
  'editor.resubmit': 'Demander la republication',
  'editor.revisionPending':
    'Révision d’une chanson déjà publiée : elle quitte le catalogue jusqu’à la nouvelle validation.',

  'like.add': 'Aimer cette chanson',
  'like.remove': 'Ne plus aimer cette chanson',
  'like.count': '{count} j’aime',
  'like.addTo': 'Aimer « {title} »',
  'like.removeFrom': 'Ne plus aimer « {title} »',

  'sort.label': 'Trier par',
  'sort.recent': 'Ajout récent',
  'sort.title': 'Titre',
  'sort.artist': 'Artiste',
  'sort.country': 'Provenance',
  'sort.likes': 'J’aime',

  'admin.feature': '★ Mettre en avant',
  'admin.unfeature': '★ Retirer de la une',
  'admin.revision': 'révision',

  'countries.title': 'Provenances',
  'countries.cta': 'Gérer les provenances',
  'countries.intro':
    'Liste proposée à la saisie d’une chanson. Ce ne sont pas forcément des pays : on y mélange volontairement pays et régions. Elle est modifiable ici, sans redéploiement.',
  'countries.addTitle': 'Ajouter une provenance',
  'countries.labelFr': 'Libellé français',
  'countries.labelEn': 'Libellé anglais',
  'countries.position': 'Ordre',
  'countries.codeHint': 'Code technique généré : {code} — définitif une fois créé.',
  'countries.confirmDelete': 'Supprimer la provenance « {name} » ?',
  'countries.deleteHint':
    'Supprimer une provenance ne supprime aucune chanson : celles qui la portaient repassent simplement sans provenance.',
  'home.featured': 'À la une',
  'home.viewAll': 'Tout voir',
  'home.songCount': '{count} chansons',
  'home.howItWorks': 'Comment ça marche',
  'home.step1': 'Vous déposez paroles et accords, au format ChordPro ou collés tels quels.',
  'home.step2': 'Un modérateur valide avant publication, ou vous dit quoi corriger.',
  'home.step3': 'Playlists, favoris, et lecture enchaînée avec la vidéo.',
  'home.topKeys': 'Tonalités les plus jouées',
  'home.rights': 'Droits d’auteur',
  'home.rightsText':
    'Créations personnelles, domaine public, ou autorisation écrite de l’ayant droit. Chaque dépôt passe par une déclaration de droits.',
  'home.legalLink': 'Mentions légales',
  'songs.count': '{count} résultat',
  'songs.countMany': '{count} résultats',

  /* ---- vocabulaire commun ---- */
  'common.save': 'Enregistrer',
  'common.create': 'Créer',
  'common.delete': 'Supprimer',
  'common.remove': 'Retirer',
  'common.edit': 'Modifier',
  'common.open': 'Ouvrir',
  'common.close': 'Fermer',
  'common.cancel': 'Annuler',
  'common.back': 'Retour',
  'common.search': 'Rechercher',
  'common.clear': 'Effacer',
  'common.prev': 'Précédent',
  'common.next': 'Suivant',
  'common.page': 'Page',
  'common.error': 'Erreur',
  'common.sending': 'Envoi…',
  'common.moveUp': 'Monter',
  'common.moveDown': 'Descendre',
  'common.by': 'par',
  'common.note': 'Note',
  'common.help': 'Aide',
  'common.noResult': 'Aucun résultat.',
  'common.newWindow': '(nouvelle fenêtre)',

  /* ---- statuts et badges ---- */
  'status.draft': 'Brouillon',
  'status.pending': 'En attente',
  'status.published': 'Publiée',
  'status.rejected': 'À corriger',
  'badge.private': 'Privée',
  'badge.public': 'publique',
  'badge.tab': 'tablature',
  'badge.admin': 'admin',
  'badge.key': 'Ton {value}',
  'badge.capo': 'Capo {value}',
  'badge.video': '▶ vidéo',
  'badge.featured': '★ en avant',
  'badge.featuredName': 'Chanson en avant',

  /* ---- métadonnées ---- */
  'meta.description':
    "Paroles, accords et tablatures de guitare : transposition, capo, diagrammes d'accords, défilement automatique et vidéo YouTube synchronisée.",
  'meta.songDescription':
    'Accords et paroles de « {title} »{artist} : diagrammes, transposition, capo et défilement automatique.',
  'meta.songArtistSuffix': ' de {artist}',
  'meta.tagline': 'Paroles, accords et tablatures',

  /* ---- accueil ---- */
  'home.title': 'Je joue de la guitare',
  /**
   * L'accroche est découpée en cinq clés plutôt qu'en un bloc de Markdown :
   * pas d'analyseur à embarquer, pas de `dangerouslySetInnerHTML`, et chaque
   * phrase reste traduisible indépendamment. Le `<strong>` est porté par le
   * gabarit, là où il se voit.
   */
  'home.hook': 'Jouez. Chantez. Amusez-vous.',
  'home.bannerAlt':
    'Deux musiciens sur la scène d’un club, devant un public : une chanteuse joue de la guitare électrique et chante au micro, un guitariste l’accompagne. Sur l’image : « Une soirée inoubliable ».',
  'home.intro':
    "Tout ce qu’il vous faut pour jouer vos chansons préférées à la guitare, au même endroit : transposez les accords, utilisez un capo, affichez les diagrammes d’accords et laissez défiler la chanson automatiquement.",
  'home.intro2':
    'Et pour jouer encore plus facilement, profitez de vidéos YouTube synchronisées avec les différentes sections de chaque chanson.',
  'home.outro': 'Créez vos playlists, sauvegardez vos favoris et lancez-vous :',
  'home.outroStrong': 'votre prochaine session guitare commence ici !',
  'home.browse': 'Parcourir les chansons',
  'home.add': 'Ajouter une chanson',
  'home.latest': 'Dernières publications',
  'home.empty': "Aucune chanson publiée pour l'instant.",

  /* ---- liste des chansons ---- */
  'songs.title': 'Chansons',
  'songs.catalogue': 'Catalogue',
  'songs.searchPlaceholder': 'Titre, artiste, album…',

  /* ---- page chanson ---- */
  'song.notFound': 'Chanson introuvable',
  'song.coverAlt': 'Illustration de « {title} »',
  'song.signInToSave': '☆ Se connecter pour enregistrer',
  'song.edit': '✎ Modifier',
  'song.moderatorNote': 'Note du modérateur',
  'song.state.draft': 'Brouillon — visible seulement par vous.',
  'song.state.pending': 'En attente de validation par un modérateur.',
  'song.state.rejected': 'Refusée par la modération : corrigez puis renvoyez-la.',

  /* ---- lecteur ---- */
  'viewer.transpose': 'Transposition',
  'viewer.key': 'Ton',
  'viewer.capo': 'Capo',
  'viewer.reset': 'Réinitialiser',
  'viewer.textSize': 'Taille du texte',
  'viewer.flatSharp': 'Bémols / dièses',
  'viewer.frenchNotation': 'Notation Do Ré Mi',
  'viewer.twoColumns': 'Deux colonnes',
  'viewer.hideChords': 'Masquer les accords',
  'viewer.video': '▶ Vidéo',
  'viewer.print': 'Imprimer / PDF',
  'viewer.noSheet':
    'Cette chanson n’a pas encore de paroles ni d’accords.',
  'viewer.scroll': '▶ Défilement',
  'viewer.pause': '⏸ Pause',
  'viewer.top': 'Haut de page',
  'viewer.favorite': '☆ Favori',
  'viewer.favorited': '★ Favori',
  'viewer.addFavorite': 'Ajouter aux favoris',
  'viewer.removeFavorite': 'Retirer des favoris',
  'viewer.pin': 'Épingler la vidéo',
  'viewer.unpin': 'Détacher la vidéo',
  'viewer.smaller': 'Réduire',
  'viewer.bigger': 'Agrandir',
  'viewer.minimize': 'Minimiser',
  'viewer.restore': 'Rétablir',
  'viewer.speed': 'Vitesse',
  'viewer.seekHere': 'À ce moment de la vidéo',
  'viewer.back5': 'Reculer de 5 secondes',
  'viewer.forward5': 'Avancer de 5 secondes',
  'viewer.play': 'Lecture',
  'viewer.loopStart': 'Début de boucle',
  'viewer.loopEnd': 'Fin de boucle',
  'viewer.loopToggle': 'Activer la boucle',
  'viewer.loopClear': 'Effacer la boucle',

  /* ---- file de lecture ---- */
  // ---------------------------------------------------------- métronome
  'metro.label': 'Métronome',
  'metro.start': '▶ Lancer',
  'metro.stop': '■ Arrêter',
  'metro.tempo': 'Tempo en battements par minute',
  'metro.slower': 'Ralentir d’un battement',
  'metro.faster': 'Accélérer d’un battement',
  'metro.reset': 'Revenir à 100 battements par minute',
  'metro.tap': 'Taper',
  'metro.tapHint': 'Taper le tempo : frappez la pulsation deux fois ou plus',
  'metro.beats': '{count} temps par mesure',
  'metro.unsupported': 'Ce navigateur ne sait pas synthétiser de son.',
  'queue.removeCurrent': 'Retirer de la playlist',
  'queue.shuffleOn': 'Lecture aléatoire',
  'queue.shuffleOff': 'Revenir à l’ordre de la playlist',
  'queue.loop.off': 'Répétition désactivée',
  'queue.loop.all': 'Répéter la playlist',
  'queue.loop.one': 'Répéter cette chanson',
  'queue.autoNext': 'Enchaîner',
  'queue.favorites': 'Favoris',
  'queue.playlistLabel': 'Playlist « {name} »',
  'queue.myFavorites': 'Mes favoris',

  /* ---- playlists ---- */
  'playlist.add': '＋ Playlist',
  'playlist.addTo': 'Ajouter « {title} » à une playlist',
  'playlist.none': "Aucune playlist pour l'instant.",
  'playlist.newPlaceholder': 'Nouvelle playlist',
  'playlist.namePlaceholder': 'Nom de la playlist',
  'playlist.emptyManager': 'Aucune playlist. Créez-en une pour regrouper vos morceaux.',
  'playlist.track': '{count} morceau',
  'playlist.tracks': '{count} morceaux',
  'playlist.play': '▶ Lire la playlist',
  'playlist.shuffle': '⤮ Aléatoire',
  'playlist.songbook': 'Recueil imprimable',
  'playlist.privateLabel': 'playlist privée',
  'playlist.byOwner': 'par {name}',
  'playlist.nowPlaying': 'chanson en cours',
  'playlist.playNext': 'Lire ensuite',
  'playlist.sortLabel': 'Trier',
  'playlist.sortTitle': 'Titre',
  'playlist.sortArtist': 'Artiste',
  'playlist.sortAdded': 'Ajout',
  'playlist.copyLink': 'Copier le lien',
  'playlist.linkCopied': 'Lien copié',
  'playlist.copyFailed': 'Copie impossible : copiez l’adresse depuis la barre du navigateur.',
  'playlist.duplicate': 'Dupliquer',
  'playlist.copyName': '{name} (copie)',
  'playlist.edit': 'Modifier',
  'playlist.description': 'Description',
  'playlist.makePublic': 'Rendre cette playlist publique',
  'playlist.publish': 'Publier',
  'playlist.makePrivate': 'Rendre privée',
  'playlist.publicHint':
    'Une playlist publique est lisible par tout le monde, sans compte, et apparaît dans « Playlists publiques » dès qu’elle contient au moins une chanson. Vous restez seul à pouvoir la modifier.',
  'playlist.browse': 'Playlists publiques',
  'playlist.browseTitle': 'Playlists publiques',
  'playlist.browseEyebrow': 'À découvrir',
  'playlist.browseEmpty': 'Aucune playlist publique pour le moment.',
  'playlist.mine': '← Mes playlists',
  'playlist.emptyHint': 'Playlist vide. Ouvrez une chanson et utilisez « ＋ Playlist » pour l’ajouter.',
  'playlist.confirmDelete': 'Supprimer la playlist « {name} » ?',
  'playlist.publicSuffix': ' · playlist publique',
  'playlist.privateSuffix': ' · privée',

  // ------------------------------------------------ import YouTube (admin)
  'import.title': 'Importer depuis YouTube',
  'import.cta': 'Importer depuis YouTube',
  'import.backToQueue': '← File de modération',
  'import.intro':
    'Collez l’adresse d’une playlist YouTube publique pour créer les chansons en lot, ou celle d’une seule vidéo pour n’en créer qu’une. Seules les métadonnées sont reprises : titre, artiste et lien vidéo. Les accords restent à saisir.',
  'import.notConfiguredTitle': 'Import désactivé',
  'import.notConfigured':
    'Renseignez YOUTUBE_API_KEY côté serveur (API YouTube Data v3) puis redémarrez pour activer l’import.',
  'import.urlLabel': 'Adresse d’une playlist ou d’une vidéo YouTube',
  'import.urlPlaceholder': 'https://www.youtube.com/playlist?list=… ou https://youtu.be/…',
  'import.analyse': 'Analyser',
  'import.analysing': 'Analyse…',
  'import.found': '{count} vidéos trouvées dans « {name} ».',
  'import.foundVideo': 'Une vidéo trouvée : « {name} ».',
  'import.truncated':
    'Playlist tronquée : seules les 200 premières vidéos sont proposées.',
  'import.empty': 'Aucune vidéo exploitable dans cette playlist.',
  'import.selectAll': 'Tout cocher',
  'import.selectNone': 'Tout décocher',
  'import.selectedOne': '{count} sélectionnée',
  'import.selectedMany': '{count} sélectionnées',
  'import.colTitle': 'Titre',
  'import.colArtist': 'Artiste',
  'import.keepRow': 'Importer « {title} »',
  'import.rowTitle': 'Titre de « {title} »',
  'import.rowArtist': 'Artiste de « {title} »',
  'import.existing': 'déjà en base',
  'import.commonTitle': 'Communs à toutes les chansons importées',
  'import.keepDefault': '— laisser la valeur par défaut —',
  'import.commonHint':
    'Posés sur chaque chanson créée, et modifiables ensuite une par une. Laissés vides, le genre passe à « Other » et la provenance à « Thaïlande », valeurs par défaut de la base.',
  'import.createPlaylist': 'Créer aussi la playlist « {name} » (privée)',
  'import.draftNotice':
    'Les chansons sont créées en brouillon privé : hors catalogue et hors file de modération jusqu’à ce que vous saisissiez les accords et les rendiez publiques.',
  'import.runOne': 'Importer {count} chanson',
  'import.runMany': 'Importer {count} chansons',
  'import.running': 'Import…',
  'import.done': '{created} chansons créées, {skipped} ignorées.',
  'import.openResult': 'Voir le résultat',
  'playlist.youtube': '▶ Tout écouter sur YouTube',
  'playlist.youtubeTruncated':
    'Le lien YouTube est limité à {count} vidéos sur {total} : YouTube n’accepte pas plus dans une liste temporaire.',

  /* ---- espace membre ---- */
  'me.title': 'Mon espace',
  'me.profileLink': '✎ Mon profil',
  'me.submitted': 'Chanson envoyée à la validation. Vous serez notifié par le modérateur.',
  'me.tab.songs': 'Mes chansons',
  'me.tab.favorites': 'Favoris',
  'me.tab.playlists': 'Playlists',
  'me.addSong': '+ Ajouter une chanson',
  'me.noSongs': "Vous n'avez encore ajouté aucune chanson.",
  'me.noFavorites': "Aucun favori pour l'instant.",
  'me.playFavorites': '▶ Lire les favoris',
  'me.submitForReview': 'Envoyer à validation',
  'me.confirmDeleteSong': 'Supprimer définitivement cette chanson ?',

  /* ---- profil ---- */
  'profile.title': 'Mon profil',
  'profile.intro': 'Votre pseudo et votre photo apparaissent sur les chansons que vous publiez.',
  'profile.username': 'Pseudo',
  'profile.usernameHint': '3 à 24 caractères : minuscules, chiffres, tiret, underscore.',
  'profile.usernamePlaceholder': 'mon-pseudo',
  'profile.displayName': 'Nom affiché',
  'profile.displayNamePlaceholder': 'Comment on vous appelle',
  'profile.bio': 'Bio',
  'profile.bioPlaceholder': 'Deux mots sur vous, votre guitare, vos morceaux…',
  'profile.avatar': 'Avatar',
  'profile.avatarGenerated':
    'Généré automatiquement à partir de votre pseudo. L’envoi d’une photo arrive bientôt.',
  'profile.saved': 'Profil enregistré.',
  'profile.usernameTaken': 'Ce pseudo est déjà pris.',
  'profile.usernameInvalid':
    'Pseudo invalide : 3 à 24 caractères, minuscules, chiffres, tiret ou underscore, en commençant par une lettre ou un chiffre.',
  'profile.displayNameTooLong': 'Nom affiché trop long (80 maximum).',
  'profile.bioTooLong': 'Bio trop longue (500 caractères maximum).',
  'profile.signInRequired': 'Connexion requise.',

  /* ---- page membre ---- */
  'member.publishedSongs': 'Chansons publiées',
  'member.noSongs': "Aucune chanson publiée pour l'instant.",

  /* ---- connexion ---- */
  'login.title': 'Connexion',
  'login.intro':
    "Un compte permet d'ajouter des chansons, de créer des playlists et de mettre des morceaux en favori.",
  'login.email': 'Adresse e-mail',
  'login.sendLink': 'Recevoir un lien de connexion',
  'login.noPassword': 'Pas de mot de passe : on vous envoie un lien à usage unique.',
  'login.google': 'Continuer avec Google',
  'login.sent': 'Lien envoyé ✓',
  'login.sentHelp':
    'Ouvrez le message envoyé à {email} et cliquez sur le lien pour vous connecter.',
  'login.resend': 'Renvoyer',

  /* ---- modération ---- */
  /* ---- sélection multiple ---- */
  'bulk.selectAll': 'Tout sélectionner',
  'bulk.selectedOne': '{count} sélectionnée',
  'bulk.selectedMany': '{count} sélectionnées',
  'bulk.pick': 'Sélectionner « {title} »',
  'bulk.apply': 'Appliquer à {count}',
  'bulk.applying': 'Application…',
  'bulk.doneOne': '{count} chanson modifiée.',
  'bulk.doneMany': '{count} chansons modifiées.',
  'bulk.keep': '— ne pas changer —',
  'bulk.visibility': 'Visibilité',
  'bulk.rights': 'Déclaration de droits',
  'bulk.rightsYes': 'Je déclare avoir le droit de publier',
  'bulk.rightsNo': 'Retirer la déclaration',
  'bulk.rightsOne': 'Pour {count} chanson sélectionnée.',
  'bulk.rightsMany': 'Pour les {count} chansons sélectionnées.',
  'bulk.rightsMissingOne': '{count} chanson sélectionnée n’a pas cette déclaration.',
  'bulk.rightsMissingMany': '{count} chansons sélectionnées n’ont pas cette déclaration.',
  'bulk.public': 'Publique',
  'bulk.private': 'Privée',
  'bulk.submit': 'Envoyer {count} à la publication',
  'bulk.submitting': 'Envoi…',
  'bulk.submitDoneOne': '{count} chanson envoyée à la publication.',
  'bulk.submitDoneMany': '{count} chansons envoyées à la publication.',
  'bulk.submitNone': 'Aucune chanson envoyée.',
  'bulk.submitHint':
    'Les chansons déjà en attente sont ignorées. Une chanson déjà publiée repart en révision.',
  'bulk.blockedTitle': 'Non envoyées',
  'bulk.blockedPrivateOne': '{count} est privée — passez-la en publique.',
  'bulk.blockedPrivateMany': '{count} sont privées — passez-les en publiques.',
  'bulk.blockedRightsOne': '{count} n’a pas la déclaration de droits.',
  'bulk.blockedRightsMany': '{count} n’ont pas la déclaration de droits.',
  'bulk.blockedEmptyOne': '{count} n’a ni paroles, ni accords, ni vidéo.',
  'bulk.blockedEmptyMany': '{count} n’ont ni paroles, ni accords, ni vidéo.',
  'bulk.hint':
    'Un champ laissé vide n’est pas touché. Pour vider un album ou une année, passez par l’éditeur de la chanson. Une chanson passée en privée sort de la file de modération et redevient un brouillon. Retirer la déclaration de droits ne dépublie pas : la file de modération le signale, et un administrateur tranche.',
  'bulk.publish': 'Publier {count}',
  'bulk.unpublish': 'Dépublier {count}',
  'bulk.confirmUnpublish':
    'Dépublier {count} chansons ? Elles repassent en refusées et leurs auteurs reçoivent le motif.',
  'bulk.moderationHint':
    'Le motif est obligatoire pour dépublier — il est renvoyé tel quel aux auteurs — et facultatif pour publier. Le même motif part sur toute la sélection. La déclaration de droits n’apparaît que si la sélection contient des chansons qui n’en ont pas : la cocher la pose au moment de publier, elle ne la retire jamais.',

  'members.title': 'Membres',
  'members.cta': 'Gérer les membres',
  'members.intro':
    'Un administrateur modère les chansons, tient les listes de référence et peut promouvoir d’autres administrateurs. Les adresses e-mail ne sont pas visibles ici : identifiez un membre par son pseudo.',
  'members.search': 'Chercher un pseudo ou un nom',
  'members.count': '{count} membres affichés, dont {admins} administrateurs.',
  'members.empty': 'Aucun membre ne correspond.',
  'members.admin': 'administrateur',
  'members.you': 'vous',
  'members.promote': 'Promouvoir administrateur',
  'members.demote': 'Retirer le rôle',
  'members.selfHint': 'On ne retire pas son propre rôle.',
  'members.confirmPromote':
    'Donner le rôle d’administrateur à {name} ? Cette personne pourra publier, refuser et supprimer les chansons de tous, et promouvoir d’autres administrateurs.',
  'admin.title': 'Modération',
  'admin.queue': 'File d’attente',
  'admin.reasonHint': 'Un refus exige un motif : il est renvoyé à l’auteur tel quel.',
  'admin.forbidden': 'Accès réservé aux administrateurs.',
  'admin.tab.pending': 'En attente',
  'admin.tab.published': 'Publiées',
  'admin.tab.rejected': 'Refusées',
  'admin.empty': 'Rien à traiter ici.',
  'admin.submittedBy': 'proposée par {author}',
  'admin.rightsOk': 'droits déclarés ✓',
  'admin.rightsMissing': 'droits non déclarés ✗',
  'admin.currentNote': 'Note actuelle',
  'admin.approve': 'Publier',
  'admin.reject': 'Refuser',
  'admin.unpublish': 'Dépublier',
  'admin.notePlaceholder': "Motif / note pour l'auteur",
  'admin.noteRequired': 'Indiquez un motif',

  /* ---- éditeur ---- */
  'editor.newTitle': 'Ajouter une chanson',
  'editor.newIntro':
    "Enregistrez d'abord un brouillon, puis envoyez-le à validation : un modérateur le publiera ou vous indiquera ce qu'il faut corriger.",
  'editor.editTitle': 'Modifier « {title} »',
  'editor.editMetaTitle': 'Modifier une chanson',
  'editor.field.title': 'Titre',
  'editor.field.artist': 'Artiste',
  'editor.field.album': 'Album',
  'editor.field.year': 'Année',
  'editor.field.key': 'Tonalité',
  'editor.field.capo': 'Capo',
  'editor.field.video': 'Vidéo YouTube',
  'editor.field.coverUrl': '…ou coller l’URL d’une image',
  'editor.coverHint':
    'Si ce champ reste vide : la miniature de la vidéo YouTube est utilisée, et à défaut une image est générée à partir du titre.',
  'editor.coverLabel': 'Image de la chanson — JPEG, PNG ou WebP, 4 Mo maximum',
  'editor.privateLabel': 'Chanson privée',
  'editor.privateHelp':
    '— visible seulement par vous et les administrateurs, sans passer par la validation. Elle reste utilisable dans vos playlists et vos favoris.',
  // Le gabarit ne contient plus d'accords d'exemple : ils comptaient dans
  // `songs.has_tab` et une chanson que personne n'avait encore écrite
  // s'annonçait comme transcrite. Le même texte dans les deux langues, c'est
  // du contenu à remplacer, pas de l'interface.
  'editor.template':
    'Tablature (chordpro format) & lyrics requested, please edit this song and update with your tab.\n',
  'editor.insertChord': '🎵 Insérer un accord',
  'editor.convert': '⇄ Convertir',
  'editor.convertHint': 'Convertir « accords au-dessus des paroles »',
  'editor.addMarker': '＋ Repère vidéo',
  'editor.addTab': '＋ Tablature',
  'editor.help': '? Aide',
  'editor.help.chord': '<code>[Am]</code> devant la syllabe → accord au-dessus.',
  'editor.help.section': '→ titre de section.',
  'editor.help.chorus': '→ refrain mis en avant.',
  'editor.help.marker': 'avant une section → repère cliquable vers la vidéo.',
  'editor.help.tab': '→ bloc de tablature.',
  'editor.help.convert':
    'Vous pouvez coller des accords <em>au-dessus</em> des paroles puis cliquer « ⇄ Convertir ».',
  'editor.contentPlaceholder': '[Am]Vos paroles ici…',
  'editor.rights':
    "Je déclare avoir le droit de publier ce contenu (création personnelle, œuvre du domaine public, ou autorisation de l'ayant droit) et j'accepte son retrait sur demande d'un titulaire de droits.",
  'editor.saveDraft': 'Enregistrer le brouillon',
  'editor.submit': 'Envoyer à validation',
  'editor.publishedWarning':
    'Chanson publiée : enregistrer la sort du catalogue jusqu’à une nouvelle validation.',
  'editor.draftSaved': 'Brouillon enregistré.',
  'editor.pickerMajor': 'majeur',
  'editor.insert': 'Insérer',

  /* ---- envoi d'image ---- */
  'upload.choose': 'Choisir une image',
  'upload.noImage': 'Aucune image',
  'upload.notAnImage': 'Ce fichier n’est pas une image.',
  'upload.replace': 'Remplacer',
  'upload.removeImage': "Retirer l'image",
  'upload.uploading': 'Envoi…',
  'upload.tooBig': 'Fichier trop lourd : {max} Mo maximum.',
  'upload.badType': 'Format non accepté : utilisez JPEG, PNG ou WebP.',
  'upload.signInRequired': 'Connexion requise.',

  /* ---- page introuvable ---- */
  'notfound.title': 'Page introuvable',
  'notfound.text': "Cette page n'existe pas, ou la chanson demandée n'est pas (encore) publiée.",
  'notfound.cta': 'Voir les chansons',

  /* ---- mentions légales ---- */
  'legal.metaTitle': 'Mentions légales & droits',
  'legal.title': "Mentions légales & droits d'auteur",
  'legal.h.members': 'Contenus déposés par les membres',
  'legal.p.members':
    "Les chansons de ce site sont déposées par ses membres. Chaque dépôt passe par une validation manuelle avant publication, et l'auteur du dépôt doit déclarer qu'il a le droit de publier le contenu (création personnelle, œuvre du domaine public, ou autorisation de l'ayant droit).",
  'legal.h.lyrics': 'Paroles et tablatures',
  'legal.p.lyrics':
    "Les paroles d'une chanson restent la propriété de leurs auteurs et éditeurs. Publier des paroles protégées sans licence des ayants droit (SACEM, éditeur, société de gestion) est illicite : n'utilisez ce site que pour des créations personnelles, des œuvres tombées dans le domaine public, ou des contenus pour lesquels vous détenez une autorisation écrite.",
  'legal.h.takedown': 'Signalement et retrait',
  'legal.p.takedown':
    "Tout titulaire de droits peut demander le retrait d'un contenu en écrivant à l'adresse de contact du site, en précisant l'URL concernée et le titre de l'œuvre. Les contenus signalés sont dépubliés sans délai, le temps de l'examen.",
  'legal.h.privacy': 'Données personnelles',
  'legal.p.privacy':
    "Le site conserve l'adresse e-mail du compte, le pseudonyme, les chansons déposées, les favoris et les playlists. Ces données sont supprimées à la suppression du compte.",

  /* ---- messages d'erreur des actions serveur ---- */
  'err.signInRequired': 'Connexion requise.',
  'err.adminOnly': 'Accès réservé aux administrateurs.',
  'err.titleRequired': 'Le titre est obligatoire.',
  'err.titleTooLong': 'Titre trop long (200 caractères maximum).',
  'err.contentTooLong': 'Contenu trop long (60 000 caractères maximum).',
  'err.badYouTube': 'Lien YouTube non reconnu.',
  'err.coverUrlTooLong': 'URL d’image trop longue.',
  'err.coverNotUrl': 'L’image doit être une URL http(s).',
  'err.capoRange': 'Capo hors limites.',
  'err.badYear': 'Année invalide.',
  'err.rightsRequired': 'Cochez la déclaration de droits avant de soumettre à validation.',
  'err.emptySong':
    'La chanson est vide : ajoutez des paroles ou des accords, ou au moins une vidéo.',
  'err.rightsMissing': 'Déclaration de droits manquante.',
  'err.privateBeforeSubmit': 'Chanson privée : rendez-la publique avant de la soumettre.',
  'err.nameRequired': 'Nom obligatoire.',
  'err.notFound': 'Introuvable.',
  'err.rejectReason': 'Indiquez un motif de refus.',
  'err.unpublishedNote': 'Dépubliée par la modération.',
  'err.genreLabel': 'Le libellé du genre est obligatoire.',
  'err.genreExists': 'Ce code de genre existe déjà.',
  'err.countryLabels': 'Les deux libellés sont obligatoires.',
  'err.countryCode': 'Code invalide : minuscules, chiffres, tiret ou souligné.',
  'err.countryExists': 'Ce code de provenance existe déjà.',
  'err.unknownCountry': 'Provenance inconnue : elle a peut-être été supprimée.',
  'err.unknownRef': 'Genre ou provenance inconnu : la liste a peut-être changé depuis l’ouverture de cet écran.',
  'err.nothingToChange': 'Aucun champ à modifier : choisissez au moins une valeur.',
  'err.featuredFull': 'Cinq chansons sont déjà en avant : retirez-en une d’abord.',
  'err.badPlaylist':
    'Lien de playlist YouTube non reconnu. Les favoris, « à regarder plus tard » et les radios automatiques ne sont pas lisibles.',
  'err.badLink':
    'Ce lien n’est ni une playlist ni une vidéo YouTube. Les favoris, « à regarder plus tard » et les radios automatiques ne sont pas lisibles.',
  'err.noSelfDemote':
    'Vous ne pouvez pas retirer votre propre rôle d’administrateur : demandez-le à un autre administrateur.',
  'err.ytNotConfigured': 'Import indisponible : la clé d’API YouTube n’est pas configurée.',
  'err.ytNotFound': 'Playlist introuvable. Elle est peut-être privée.',
  'err.ytQuota': 'Quota YouTube épuisé pour aujourd’hui. Réessayez demain.',
  'err.ytForbidden': 'YouTube refuse l’accès : vérifiez que l’API Data v3 est activée et la clé autorisée.',
  'err.ytApi': 'YouTube n’a pas répondu correctement.',
  'err.nothingSelected': 'Aucune chanson sélectionnée.',
  'err.nothingToImport': 'Rien à importer : tout est déjà en base ou invalide.',
  'err.tooManyItems': 'Trop de chansons d’un coup ({max} maximum).'
} as const;

export type MessageKey = keyof typeof fr;

const en: Record<MessageKey, string> = {
  /* ---- navigation ---- */
  'nav.brand': 'ChordGuiTab',
  'nav.songs': 'Catalog',
  'nav.playlists': 'Playlist',
  'nav.add': 'New',
  'nav.mySpace': 'My space',
  'nav.moderation': 'Moderation',
  'nav.signIn': 'Sign in',
  'nav.signOut': 'Sign out',
  'nav.language': 'Language',
  'nav.skip': 'Skip to content',
  'nav.main': 'Main navigation',
  'a11y.transposeDown': 'Transpose a semitone down',
  'a11y.transposeUp': 'Transpose a semitone up',
  'a11y.transposeReset': 'Back to the original key',
  'a11y.capoDown': 'Move the capo down a fret',
  'a11y.capoUp': 'Move the capo up a fret',
  'a11y.capoReset': 'Back to the original capo',
  'a11y.fontSmaller': 'Smaller text',
  'a11y.fontLarger': 'Larger text',
  'a11y.speed': 'Scrolling speed',
  'footer.tagline':
    'Guitar lyrics, chords and tabs, submitted by members and reviewed before publication.',
  'footer.explore': 'Explore',
  'footer.community': 'Community',
  'footer.about': 'About',
  'footer.sitemap': 'Sitemap',
  'footer.report': 'Report content',
  'footer.rights': 'All rights in the works remain with their authors.',
  'theme.label': 'Theme',
  'theme.dark': 'Dark',
  'theme.light': 'Light',
  'view.label': 'Display',
  'view.list': 'List view',
  'view.cards': 'Card view',
  'rows.title': 'Title',
  'rows.album': 'Album',
  'rows.key': 'Key',
  'rows.capo': 'Capo',
  'rows.video': 'Video',
  'rows.by': 'Submitted by',

  // ------------------------------------------- country, votes, sorting
  'editor.field.country': 'Origin',
  'editor.field.genre': 'Genre',
  'editor.tabFound': 'ChordPro content recognised: this song counts as transcribed.',
  'editor.tabNone':
    'Not transcribed yet: it takes at least ten bracketed chords, as in “ly[G]rics”, or a tablature between {sot} and {eot}.',

  'filter.apply': 'Filter',
  'filter.reset': 'Show all',
  'filter.withTab': 'With tablature',
  'filter.allGenres': 'All genres',
  'filter.allCountries': 'All origins',
  'filter.allAuthors': 'All contributors',
  'filter.status': 'State',
  'filter.allStatuses': 'All states',
  'filter.byGenre': 'Filter on the {value} genre',
  'filter.byCountry': 'Filter on the {value} origin',

  'genres.title': 'Music genres',
  'genres.cta': 'Manage genres',
  'genres.intro':
    'The list offered when a song is written, editable here with no redeployment. A single label: these names are not translated.',
  'genres.addTitle': 'Add a genre',
  'genres.label': 'Label',
  'genres.confirmDelete': 'Delete the genre “{name}”?',
  'genres.deleteHint':
    'Deleting a genre deletes no song: the songs that carried it simply lose their genre.',
  'editor.countryNone': '— not set —',
  'editor.resubmit': 'Request re-publication',
  'editor.revisionPending':
    'Revision of an already published song: it leaves the catalogue until it is approved again.',

  'like.add': 'Like this song',
  'like.remove': 'Unlike this song',
  'like.count': '{count} likes',
  'like.addTo': 'Like “{title}”',
  'like.removeFrom': 'Unlike “{title}”',

  'sort.label': 'Sort by',
  'sort.recent': 'Recently added',
  'sort.title': 'Title',
  'sort.artist': 'Artist',
  'sort.country': 'Origin',
  'sort.likes': 'Likes',

  'admin.feature': '★ Feature',
  'admin.unfeature': '★ Unfeature',
  'admin.revision': 'revision',

  'countries.title': 'Origins',
  'countries.cta': 'Manage origins',
  'countries.intro':
    'The list offered when a song is written. These are not strictly countries: countries and regions are deliberately mixed. It is editable here, with no redeployment.',
  'countries.addTitle': 'Add an origin',
  'countries.labelFr': 'French label',
  'countries.labelEn': 'English label',
  'countries.position': 'Order',
  'countries.codeHint': 'Generated technical code: {code} — final once created.',
  'countries.confirmDelete': 'Delete the origin “{name}”?',
  'countries.deleteHint':
    'Deleting an origin deletes no song: the songs that carried it simply lose their origin.',
  'home.featured': 'Featured',
  'home.viewAll': 'See all',
  'home.songCount': '{count} songs',
  'home.howItWorks': 'How it works',
  'home.step1': 'You submit lyrics and chords, in ChordPro or pasted as they are.',
  'home.step2': 'A moderator approves before publication, or tells you what to fix.',
  'home.step3': 'Playlists, favourites, and back-to-back playback with the video.',
  'home.topKeys': 'Most played keys',
  'home.rights': 'Copyright',
  'home.rightsText':
    'Your own creations, public-domain works, or written authorisation from the rights holder. Every submission carries a rights declaration.',
  'home.legalLink': 'Legal notice',
  'songs.count': '{count} result',
  'songs.countMany': '{count} results',

  /* ---- common ---- */
  'common.save': 'Save',
  'common.create': 'Create',
  'common.delete': 'Delete',
  'common.remove': 'Remove',
  'common.edit': 'Edit',
  'common.open': 'Open',
  'common.close': 'Close',
  'common.cancel': 'Cancel',
  'common.back': 'Back',
  'common.search': 'Search',
  'common.clear': 'Clear',
  'common.prev': 'Previous',
  'common.next': 'Next',
  'common.page': 'Page',
  'common.error': 'Error',
  'common.sending': 'Sending…',
  'common.moveUp': 'Move up',
  'common.moveDown': 'Move down',
  'common.by': 'by',
  'common.note': 'Note',
  'common.help': 'Help',
  'common.noResult': 'No results.',
  'common.newWindow': '(new window)',

  /* ---- statuses and badges ---- */
  'status.draft': 'Draft',
  'status.pending': 'Pending',
  'status.published': 'Published',
  'status.rejected': 'Needs changes',
  'badge.private': 'Private',
  'badge.public': 'public',
  'badge.tab': 'tab',
  'badge.admin': 'admin',
  'badge.key': 'Key {value}',
  'badge.capo': 'Capo {value}',
  'badge.video': '▶ video',
  'badge.featured': '★ featured',
  'badge.featuredName': 'Featured song',

  /* ---- metadata ---- */
  'meta.description':
    'Guitar lyrics, chords and tabs: transposition, capo, chord diagrams, auto-scroll and a YouTube video synced to the song sections.',
  'meta.songDescription':
    'Chords and lyrics for “{title}”{artist}: diagrams, transposition, capo and auto-scroll.',
  'meta.songArtistSuffix': ' by {artist}',
  'meta.tagline': 'Lyrics, chords and tabs',

  /* ---- home ---- */
  'home.title': 'BORN TO RIFF',
  'home.hook': 'Play. Sing. Have fun.',
  'home.bannerAlt':
    'A singer plays an electric guitar and sings into a microphone on a club stage, facing the crowd. The image reads: “An unforgettable evening”.',
  'home.intro':
    'Everything you need to play your favourite songs on the guitar, all in one place: transpose the chords, use a capo, show the chord diagrams and let the song scroll on its own.',
  'home.intro2':
    'And to make it easier still, enjoy YouTube videos synced to each section of every song.',
  'home.outro': 'Build your playlists, save your favourites and dive in:',
  'home.outroStrong': 'your next guitar session starts here!',
  'home.browse': 'Browse songs',
  'home.add': 'Add a song',
  'home.latest': 'Latest additions',
  'home.empty': 'No published songs yet.',

  /* ---- song list ---- */
  'songs.title': 'Songs',
  'songs.catalogue': 'Catalog',
  'songs.searchPlaceholder': 'Title, artist, album…',

  /* ---- song page ---- */
  'song.notFound': 'Song not found',
  'song.coverAlt': 'Artwork for “{title}”',
  'song.signInToSave': '☆ Sign in to save',
  'song.edit': '✎ Edit',
  'song.moderatorNote': 'Moderator note',
  'song.state.draft': 'Draft — visible only to you.',
  'song.state.pending': 'Waiting for a moderator to review it.',
  'song.state.rejected': 'Rejected by moderation: fix it, then submit again.',

  /* ---- viewer ---- */
  'viewer.transpose': 'Transpose',
  'viewer.key': 'Key',
  'viewer.capo': 'Capo',
  'viewer.reset': 'Reset',
  'viewer.textSize': 'Text size',
  'viewer.flatSharp': 'Flats / sharps',
  'viewer.frenchNotation': 'Do Ré Mi notation',
  'viewer.twoColumns': 'Two columns',
  'viewer.hideChords': 'Hide chords',
  'viewer.video': '▶ Video',
  'viewer.print': 'Print / PDF',
  'viewer.noSheet': 'This song has no lyrics or chords yet.',
  'viewer.scroll': '▶ Auto-scroll',
  'viewer.pause': '⏸ Pause',
  'viewer.top': 'Back to top',
  'viewer.favorite': '☆ Favourite',
  'viewer.favorited': '★ Favourite',
  'viewer.addFavorite': 'Add to favourites',
  'viewer.removeFavorite': 'Remove from favourites',
  'viewer.pin': 'Pin the video',
  'viewer.unpin': 'Unpin the video',
  'viewer.smaller': 'Smaller',
  'viewer.bigger': 'Bigger',
  'viewer.minimize': 'Minimise',
  'viewer.restore': 'Restore',
  'viewer.speed': 'Speed',
  'viewer.seekHere': 'Jump to this point in the video',
  'viewer.back5': 'Back 5 seconds',
  'viewer.forward5': 'Forward 5 seconds',
  'viewer.play': 'Play',
  'viewer.loopStart': 'Loop start',
  'viewer.loopEnd': 'Loop end',
  'viewer.loopToggle': 'Turn the loop on',
  'viewer.loopClear': 'Clear the loop',

  /* ---- play queue ---- */
  // ---------------------------------------------------------- metronome
  'metro.label': 'Metronome',
  'metro.start': '▶ Start',
  'metro.stop': '■ Stop',
  'metro.tempo': 'Tempo in beats per minute',
  'metro.slower': 'One beat slower',
  'metro.faster': 'One beat faster',
  'metro.reset': 'Back to 100 beats per minute',
  'metro.tap': 'Tap',
  'metro.tapHint': 'Tap the tempo: hit the beat twice or more',
  'metro.beats': '{count} beats per bar',
  'metro.unsupported': 'This browser cannot synthesise sound.',
  'queue.removeCurrent': 'Remove from playlist',
  'queue.shuffleOn': 'Shuffle',
  'queue.shuffleOff': 'Back to playlist order',
  'queue.loop.off': 'Repeat off',
  'queue.loop.all': 'Repeat the playlist',
  'queue.loop.one': 'Repeat this song',
  'queue.autoNext': 'Auto-play next',
  'queue.favorites': 'Favourites',
  'queue.playlistLabel': 'Playlist “{name}”',
  'queue.myFavorites': 'My favourites',

  /* ---- playlists ---- */
  'playlist.add': '＋ Playlist',
  'playlist.addTo': 'Add “{title}” to a playlist',
  'playlist.none': 'No playlists yet.',
  'playlist.newPlaceholder': 'New playlist',
  'playlist.namePlaceholder': 'Playlist name',
  'playlist.emptyManager': 'No playlists yet. Create one to group your songs.',
  'playlist.track': '{count} song',
  'playlist.tracks': '{count} songs',
  'playlist.play': '▶ Play the playlist',
  'playlist.shuffle': '⤮ Shuffle',
  'playlist.songbook': 'Printable songbook',
  'playlist.privateLabel': 'private playlist',
  'playlist.byOwner': 'by {name}',
  'playlist.nowPlaying': 'now playing',
  'playlist.playNext': 'Play next',
  'playlist.sortLabel': 'Sort',
  'playlist.sortTitle': 'Title',
  'playlist.sortArtist': 'Artist',
  'playlist.sortAdded': 'Added',
  'playlist.copyLink': 'Copy link',
  'playlist.linkCopied': 'Link copied',
  'playlist.copyFailed': 'Copy failed: copy the address from the browser bar.',
  'playlist.duplicate': 'Duplicate',
  'playlist.copyName': '{name} (copy)',
  'playlist.edit': 'Edit',
  'playlist.description': 'Description',
  'playlist.makePublic': 'Make this playlist public',
  'playlist.publish': 'Publish',
  'playlist.makePrivate': 'Make private',
  'playlist.publicHint':
    'A public playlist is readable by anyone, with no account, and shows up under “Public playlists” as soon as it holds at least one song. You remain the only one who can change it.',
  'playlist.browse': 'Public playlists',
  'playlist.browseTitle': 'Public playlists',
  'playlist.browseEyebrow': 'Worth a listen',
  'playlist.browseEmpty': 'No public playlist yet.',
  'playlist.mine': '← My playlists',
  'playlist.emptyHint': 'Empty playlist. Open a song and use “＋ Playlist” to add it.',
  'playlist.confirmDelete': 'Delete the playlist “{name}”?',
  'playlist.publicSuffix': ' · public playlist',
  'playlist.privateSuffix': ' · private',

  // ------------------------------------------------ YouTube import (admin)
  'import.title': 'Import from YouTube',
  'import.cta': 'Import from YouTube',
  'import.backToQueue': '← Moderation queue',
  'import.intro':
    'Paste the address of a public YouTube playlist to create songs in bulk, or the address of a single video to create just one. Only metadata is taken: title, artist and video link. Chords still have to be typed.',
  'import.notConfiguredTitle': 'Import disabled',
  'import.notConfigured':
    'Set YOUTUBE_API_KEY on the server (YouTube Data API v3), then restart to enable the import.',
  'import.urlLabel': 'YouTube playlist or video address',
  'import.urlPlaceholder': 'https://www.youtube.com/playlist?list=… or https://youtu.be/…',
  'import.analyse': 'Analyse',
  'import.analysing': 'Analysing…',
  'import.found': '{count} videos found in “{name}”.',
  'import.foundVideo': 'One video found: “{name}”.',
  'import.truncated': 'Playlist truncated: only the first 200 videos are offered.',
  'import.empty': 'No usable video in this playlist.',
  'import.selectAll': 'Select all',
  'import.selectNone': 'Select none',
  'import.selectedOne': '{count} selected',
  'import.selectedMany': '{count} selected',
  'import.colTitle': 'Title',
  'import.colArtist': 'Artist',
  'import.keepRow': 'Import “{title}”',
  'import.rowTitle': 'Title of “{title}”',
  'import.rowArtist': 'Artist of “{title}”',
  'import.existing': 'already stored',
  'import.commonTitle': 'Shared by every imported song',
  'import.keepDefault': '— keep the default —',
  'import.commonHint':
    'Applied to each created song, and editable afterwards one by one. Left empty, the genre falls back to “Other” and the origin to “Thailand”, the database defaults.',
  'import.createPlaylist': 'Also create the playlist “{name}” (private)',
  'import.draftNotice':
    'Songs are created as private drafts: out of the catalogue and out of the moderation queue until you type the chords and make them public.',
  'import.runOne': 'Import {count} song',
  'import.runMany': 'Import {count} songs',
  'import.running': 'Importing…',
  'import.done': '{created} songs created, {skipped} skipped.',
  'import.openResult': 'See the result',
  'playlist.youtube': '▶ Play all on YouTube',
  'playlist.youtubeTruncated':
    'The YouTube link covers {count} of {total} videos: YouTube accepts no more in a temporary list.',

  /* ---- member space ---- */
  'me.title': 'My space',
  'me.profileLink': '✎ My profile',
  'me.submitted': 'Song submitted for review. The moderator will get back to you.',
  'me.tab.songs': 'My songs',
  'me.tab.favorites': 'Favourites',
  'me.tab.playlists': 'Playlists',
  'me.addSong': '+ Add a song',
  'me.noSongs': 'You have not added any song yet.',
  'me.noFavorites': 'No favourites yet.',
  'me.playFavorites': '▶ Play favourites',
  'me.submitForReview': 'Submit for review',
  'me.confirmDeleteSong': 'Permanently delete this song?',

  /* ---- profile ---- */
  'profile.title': 'My profile',
  'profile.intro': 'Your username and picture appear on the songs you publish.',
  'profile.username': 'Username',
  'profile.usernameHint': '3 to 24 characters: lowercase letters, digits, hyphen, underscore.',
  'profile.usernamePlaceholder': 'my-username',
  'profile.displayName': 'Display name',
  'profile.displayNamePlaceholder': 'What people call you',
  'profile.bio': 'Bio',
  'profile.bioPlaceholder': 'A word or two about you, your guitar, your songs…',
  'profile.avatar': 'Avatar',
  'profile.avatarGenerated':
    'Generated automatically from your username. Uploading a photo is coming soon.',
  'profile.saved': 'Profile saved.',
  'profile.usernameTaken': 'That username is already taken.',
  'profile.usernameInvalid':
    'Invalid username: 3 to 24 characters, lowercase letters, digits, hyphen or underscore, starting with a letter or a digit.',
  'profile.displayNameTooLong': 'Display name too long (80 max).',
  'profile.bioTooLong': 'Bio too long (500 characters max).',
  'profile.signInRequired': 'Sign-in required.',

  /* ---- member page ---- */
  'member.publishedSongs': 'Published songs',
  'member.noSongs': 'No published songs yet.',

  /* ---- sign in ---- */
  'login.title': 'Sign in',
  'login.intro':
    'An account lets you add songs, build playlists and mark songs as favourites.',
  'login.email': 'E-mail address',
  'login.sendLink': 'Send me a sign-in link',
  'login.noPassword': 'No password: we send you a single-use link.',
  'login.google': 'Continue with Google',
  'login.sent': 'Link sent ✓',
  'login.sentHelp': 'Open the message sent to {email} and click the link to sign in.',
  'login.resend': 'Send again',

  /* ---- moderation ---- */
  /* ---- multiple selection ---- */
  'bulk.selectAll': 'Select all',
  'bulk.selectedOne': '{count} selected',
  'bulk.selectedMany': '{count} selected',
  'bulk.pick': 'Select “{title}”',
  'bulk.apply': 'Apply to {count}',
  'bulk.applying': 'Applying…',
  'bulk.doneOne': '{count} song changed.',
  'bulk.doneMany': '{count} songs changed.',
  'bulk.keep': '— leave unchanged —',
  'bulk.visibility': 'Visibility',
  'bulk.rights': 'Rights declaration',
  'bulk.rightsYes': 'I declare I have the right to publish',
  'bulk.rightsNo': 'Withdraw the declaration',
  'bulk.rightsOne': 'For {count} selected song.',
  'bulk.rightsMany': 'For the {count} selected songs.',
  'bulk.rightsMissingOne': '{count} selected song does not carry this declaration.',
  'bulk.rightsMissingMany': '{count} selected songs do not carry this declaration.',
  'bulk.public': 'Public',
  'bulk.private': 'Private',
  'bulk.submit': 'Submit {count} for publication',
  'bulk.submitting': 'Submitting…',
  'bulk.submitDoneOne': '{count} song sent for publication.',
  'bulk.submitDoneMany': '{count} songs sent for publication.',
  'bulk.submitNone': 'No song sent.',
  'bulk.submitHint':
    'Songs already awaiting review are skipped. A published song goes back as a revision.',
  'bulk.blockedTitle': 'Not sent',
  'bulk.blockedPrivateOne': '{count} is private — make it public first.',
  'bulk.blockedPrivateMany': '{count} are private — make them public first.',
  'bulk.blockedRightsOne': '{count} has no rights declaration.',
  'bulk.blockedRightsMany': '{count} have no rights declaration.',
  'bulk.blockedEmptyOne': '{count} has no lyrics, chords or video.',
  'bulk.blockedEmptyMany': '{count} have no lyrics, chords or video.',
  'bulk.hint':
    'A field left empty is not touched. To clear an album or a year, use the song editor. A song turned private leaves the moderation queue and goes back to draft. Withdrawing the rights declaration does not unpublish: the moderation queue flags it, and an administrator decides.',
  'bulk.publish': 'Publish {count}',
  'bulk.unpublish': 'Unpublish {count}',
  'bulk.confirmUnpublish':
    'Unpublish {count} songs? They go back to rejected and their authors receive the reason.',
  'bulk.moderationHint':
    'A reason is required to unpublish — it is sent to the authors as written — and optional to publish. The same reason goes to the whole selection. The rights declaration only appears when the selection holds songs without one: ticking it sets the declaration when publishing, and never removes one.',

  'members.title': 'Members',
  'members.cta': 'Manage members',
  'members.intro':
    'An administrator moderates songs, maintains the reference lists and can promote other administrators. E-mail addresses are not visible here: identify a member by their username.',
  'members.search': 'Search a username or a name',
  'members.count': '{count} members shown, {admins} of them administrators.',
  'members.empty': 'No member matches.',
  'members.admin': 'administrator',
  'members.you': 'you',
  'members.promote': 'Make administrator',
  'members.demote': 'Remove the role',
  'members.selfHint': 'You cannot remove your own role.',
  'members.confirmPromote':
    'Give the administrator role to {name}? They will be able to publish, reject and delete anyone’s songs, and to promote other administrators.',
  'admin.title': 'Moderation',
  'admin.queue': 'Queue',
  'admin.reasonHint': 'A rejection needs a reason: it is sent to the author as written.',
  'admin.forbidden': 'Administrators only.',
  'admin.tab.pending': 'Pending',
  'admin.tab.published': 'Published',
  'admin.tab.rejected': 'Rejected',
  'admin.empty': 'Nothing to review here.',
  'admin.submittedBy': 'submitted by {author}',
  'admin.rightsOk': 'rights declared ✓',
  'admin.rightsMissing': 'rights not declared ✗',
  'admin.currentNote': 'Current note',
  'admin.approve': 'Publish',
  'admin.reject': 'Reject',
  'admin.unpublish': 'Unpublish',
  'admin.notePlaceholder': 'Reason / note for the author',
  'admin.noteRequired': 'Give a reason first',

  /* ---- editor ---- */
  'editor.newTitle': 'Add a song',
  'editor.newIntro':
    'Save a draft first, then submit it for review: a moderator will publish it or tell you what to fix.',
  'editor.editTitle': 'Edit “{title}”',
  'editor.editMetaTitle': 'Edit a song',
  'editor.field.title': 'Title',
  'editor.field.artist': 'Artist',
  'editor.field.album': 'Album',
  'editor.field.year': 'Year',
  'editor.field.key': 'Key',
  'editor.field.capo': 'Capo',
  'editor.field.video': 'YouTube video',
  'editor.field.coverUrl': '…or paste an image URL',
  'editor.coverHint':
    'Leave this empty and the YouTube video thumbnail is used; with no video, an image is generated from the title.',
  'editor.coverLabel': 'Song image — JPEG, PNG or WebP, 4 MB max',
  'editor.privateLabel': 'Private song',
  'editor.privateHelp':
    '— visible only to you and the administrators, with no review step. It still works in your playlists and favourites.',
  // Le gabarit ne contient plus d'accords d'exemple : ils comptaient dans
  // `songs.has_tab` et une chanson que personne n'avait encore écrite
  // s'annonçait comme transcrite. Le même texte dans les deux langues, c'est
  // du contenu à remplacer, pas de l'interface.
  'editor.template':
    'Tablature (chordpro format) & lyrics requested, please edit this song and update with your tab.\n',
  'editor.insertChord': '🎵 Insert a chord',
  'editor.convert': '⇄ Convert',
  'editor.convertHint': 'Convert “chords above the lyrics”',
  'editor.addMarker': '＋ Video marker',
  'editor.addTab': '＋ Tab block',
  'editor.help': '? Help',
  'editor.help.chord': '<code>[Am]</code> before a syllable → chord above it.',
  'editor.help.section': '→ section heading.',
  'editor.help.chorus': '→ highlighted chorus.',
  'editor.help.marker': 'before a section → clickable marker into the video.',
  'editor.help.tab': '→ tablature block.',
  'editor.help.convert':
    'You can paste chords <em>above</em> the lyrics, then click “⇄ Convert”.',
  'editor.contentPlaceholder': '[Am]Your lyrics here…',
  'editor.rights':
    'I declare that I have the right to publish this content (my own creation, a public-domain work, or authorised by the rights holder) and I accept its removal at a rights holder’s request.',
  'editor.saveDraft': 'Save draft',
  'editor.submit': 'Submit for review',
  'editor.publishedWarning':
    'Published song: saving takes it out of the catalogue until it is approved again.',
  'editor.draftSaved': 'Draft saved.',
  'editor.pickerMajor': 'major',
  'editor.insert': 'Insert',

  /* ---- image upload ---- */
  'upload.choose': 'Choose an image',
  'upload.noImage': 'No image',
  'upload.notAnImage': 'That file is not an image.',
  'upload.replace': 'Replace',
  'upload.removeImage': 'Remove the image',
  'upload.uploading': 'Uploading…',
  'upload.tooBig': 'File too large: {max} MB max.',
  'upload.badType': 'Unsupported format: use JPEG, PNG or WebP.',
  'upload.signInRequired': 'Sign-in required.',

  /* ---- not found ---- */
  'notfound.title': 'Page not found',
  'notfound.text': 'This page does not exist, or the song is not published (yet).',
  'notfound.cta': 'Browse songs',

  /* ---- legal ---- */
  'legal.metaTitle': 'Legal notice & rights',
  'legal.title': 'Legal notice & copyright',
  'legal.h.members': 'Content submitted by members',
  'legal.p.members':
    'The songs on this site are submitted by its members. Every submission goes through manual review before publication, and the submitter must declare that they have the right to publish the content (their own creation, a public-domain work, or authorisation from the rights holder).',
  'legal.h.lyrics': 'Lyrics and tabs',
  'legal.p.lyrics':
    'The lyrics of a song remain the property of their authors and publishers. Publishing protected lyrics without a licence from the rights holders (a collecting society, the publisher) is unlawful: only use this site for your own creations, works in the public domain, or content you hold written authorisation for.',
  'legal.h.takedown': 'Reporting and takedown',
  'legal.p.takedown':
    'Any rights holder may request the removal of a piece of content by writing to the site contact address, stating the URL concerned and the title of the work. Reported content is unpublished immediately, pending review.',
  'legal.h.privacy': 'Personal data',
  'legal.p.privacy':
    'The site stores the account e-mail address, the username, the submitted songs, the favourites and the playlists. This data is deleted when the account is deleted.',

  /* ---- server action errors ---- */
  'err.signInRequired': 'Sign-in required.',
  'err.adminOnly': 'Administrators only.',
  'err.titleRequired': 'A title is required.',
  'err.titleTooLong': 'Title too long (200 characters max).',
  'err.contentTooLong': 'Content too long (60,000 characters max).',
  'err.badYouTube': 'Unrecognised YouTube link.',
  'err.coverUrlTooLong': 'Image URL too long.',
  'err.coverNotUrl': 'The image must be an http(s) URL.',
  'err.capoRange': 'Capo out of range.',
  'err.badYear': 'Invalid year.',
  'err.rightsRequired': 'Tick the rights declaration before submitting for review.',
  'err.emptySong': 'The song is empty: add lyrics or chords, or at least a video.',
  'err.rightsMissing': 'Rights declaration missing.',
  'err.privateBeforeSubmit': 'Private song: make it public before submitting it.',
  'err.nameRequired': 'A name is required.',
  'err.notFound': 'Not found.',
  'err.rejectReason': 'Give a reason for the rejection.',
  'err.unpublishedNote': 'Unpublished by moderation.',
  'err.genreLabel': 'The genre label is required.',
  'err.genreExists': 'That genre code already exists.',
  'err.countryLabels': 'Both labels are required.',
  'err.countryCode': 'Invalid code: lower case, digits, hyphen or underscore.',
  'err.countryExists': 'That origin code already exists.',
  'err.unknownCountry': 'Unknown origin: it may have been deleted.',
  'err.unknownRef': 'Unknown genre or origin: the list may have changed since this screen was opened.',
  'err.nothingToChange': 'Nothing to change: pick at least one value.',
  'err.featuredFull': 'Five songs are already featured: remove one first.',
  'err.badPlaylist':
    'YouTube playlist link not recognised. Liked videos, watch later and auto-generated radios cannot be read.',
  'err.badLink':
    'This link is neither a YouTube playlist nor a video. Liked videos, watch later and auto-generated radios cannot be read.',
  'err.noSelfDemote':
    'You cannot remove your own admin role: ask another administrator to do it.',
  'err.ytNotConfigured': 'Import unavailable: the YouTube API key is not configured.',
  'err.ytNotFound': 'Playlist not found. It may be private.',
  'err.ytQuota': 'YouTube quota exhausted for today. Try again tomorrow.',
  'err.ytForbidden': 'YouTube denied access: check that Data API v3 is enabled and the key allowed.',
  'err.ytApi': 'YouTube did not answer properly.',
  'err.nothingSelected': 'No song selected.',
  'err.nothingToImport': 'Nothing to import: everything is already stored or invalid.',
  'err.tooManyItems': 'Too many songs at once ({max} maximum).'
};

const DICTS: Record<Locale, Record<MessageKey, string>> = { fr, en };

export type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;

/** Fabrique la fonction de traduction d'une langue. */
export function translator(locale: Locale): Translate {
  const dict = DICTS[locale] ?? DICTS[DEFAULT_LOCALE];
  return (key, vars) => {
    let out = dict[key] ?? fr[key] ?? key;
    if (vars) {
      for (const [name, value] of Object.entries(vars)) {
        out = out.split(`{${name}}`).join(String(value));
      }
    }
    return out;
  };
}

/** Pluriel simple : suffit pour le français et l'anglais. */
export function plural(t: Translate, count: number, one: MessageKey, other: MessageKey) {
  return t(count > 1 ? other : one, { count });
}

/** Étiquette BCP 47 pour `toLocaleString`. */
export function intlLocale(locale: Locale): string {
  return locale === 'fr' ? 'fr-FR' : 'en-GB';
}
