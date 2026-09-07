# legacy/guitar-chords — première version, autonome

Version d'origine de l'application : une page HTML, du CSS et du JavaScript
sans build, sans serveur, sans compte utilisateur. Les chansons vivent dans le
`localStorage` du navigateur.

Elle est conservée ici pour référence : elle s'ouvre en double-cliquant
`index.html`, ce qui reste pratique pour tester la lecture d'une partition sans
lancer Next.js ni Supabase.

Elle contient déjà l'essentiel du moteur, repris ensuite en TypeScript dans
`src/lib/` de l'application Next.js :

| Fichier | Devenu |
|---|---|
| `js/chords.js` | `src/lib/chords.ts` — transposition, formes d'accords, diagrammes |
| `js/parser.js` | `src/lib/chordpro.ts` — analyse ChordPro, conversion texte brut |
| `js/player.js` | `src/components/YouTubePlayer.tsx` — lecteur, boucle A/B |
| `js/app.js` | `src/components/SongViewer.tsx` — barre d'outils, défilement |

**Ce dossier n'est pas maintenu.** Les corrections vont dans l'application
Next.js ; cette copie sert d'archive.
