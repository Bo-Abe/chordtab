# 🎸 Accords & Paroles

Éditeur web de paroles + accords (format ChordPro) avec vidéo YouTube synchronisée.
100 % statique : aucune dépendance, aucun build, aucun serveur applicatif.

## Lancer

```bash
python -m http.server 8777
```

Puis ouvrir <http://127.0.0.1:8777/>. (Un simple `file://` marche aussi, mais l'API
YouTube préfère un serveur HTTP.)

## Fonctionnalités

**Partition**
- Format ChordPro : `[Am]paroles` — accords positionnés au-dessus de la syllabe.
- Colle aussi le format « accords au-dessus des paroles » : bouton **⇄ Convertir**.
- Transposition ±11 demi-tons, capo (affiche les accords à jouer derrière le capo).
- Bémols/dièses, notation anglaise ou française (Do Ré Mi).
- Diagrammes d'accords SVG générés : positions ouvertes courantes + formes mobiles
  (barré en E et en A) pour tout le reste. Clic sur un accord → diagramme en pop-up.
- Bandeau des accords utilisés en haut de la chanson.
- Blocs de tablature en chasse fixe (`{sot}` … `{eot}`).
- Taille du texte, 1 ou 2 colonnes, thème clair/sombre, impression / PDF propre.
- Défilement automatique à vitesse réglable (barre flottante en bas).

**Vidéo YouTube**
- Panneau intégré, lien collé ou directive `{video: …}` dans le texte.
- Lecture/pause, ±5 s, vitesse 0.5×→1.5×, boucle A/B pour travailler un passage.
- Repères temporels : `{time: 1:24}` avant une section → puce cliquable qui saute
  au bon moment de la vidéo, et la section courante est surlignée pendant la lecture.
- Bouton **＋ Repère** : insère `{time:}` à la position actuelle de la vidéo.

**Bibliothèque**
- Chansons stockées dans le `localStorage`, recherche, duplication, suppression.
- Export / import JSON.

## Directives supportées

| Directive | Effet |
|---|---|
| `{title: …}` / `{t: …}` | titre |
| `{artist: …}` / `{st: …}` | artiste |
| `{key: G}` | tonalité affichée |
| `{capo: 2}` | capo initial |
| `{tempo: 90}` | bpm affiché |
| `{video: url}` / `{youtube: url}` | vidéo associée |
| `{c: Refrain}` / `#Refrain` / `[Refrain]` | titre de section |
| `{soc: …}` … `{eoc}` | section refrain (mise en avant) |
| `{time: 1:24}` | repère vidéo pour la section suivante |
| `{sot}` … `{eot}` | bloc tablature |

## Raccourcis

| Touche | Action |
|---|---|
| `Espace` | défilement auto |
| `k` | lecture/pause vidéo |
| `←` / `→` | −5 s / +5 s |
| `+` / `−` | transposer |
| `Ctrl+E` | éditer / lire |
| `Ctrl+B` | mes chansons |
| `Ctrl+S` | enregistrer |
| `Échap` | fermer les panneaux |

## Fichiers

```
index.html      structure + barre d'outils
css/style.css   thème, mise en page, styles d'impression
js/chords.js    théorie musicale, transposition, diagrammes SVG
js/parser.js    ChordPro : analyse, conversion texte brut, rendu HTML
js/player.js    wrapper de l'API IFrame YouTube (boucle A/B, vitesse)
js/app.js       état, stockage, éditeur, défilement, raccourcis
```

## Note

N'y déposez que des paroles dont vous avez le droit d'usage : le stockage est local
à votre navigateur, mais la republication de paroles sous droits reste soumise à
autorisation.
