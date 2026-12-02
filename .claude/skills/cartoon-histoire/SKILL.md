---
name: cartoon-histoire
description: Fabriquer une vidéo verticale (Reels/TikTok/Shorts) d'histoire africaine en cartoon animé, avec voix off française, musique et sous-titres, 100 % en local et gratuitement (SVG + Chromium + Piper + ffmpeg, aucune API payante). À utiliser quand on demande une vidéo d'histoire, un cartoon historique, un épisode sur un personnage (Soundiata, Kankou Moussa, Askia, Samory…), ou une nouvelle scène pour cette série.
---

# Cartoon d'histoire — pipeline local et gratuit

Tout est du code : les dessins sont des fonctions SVG animées par le temps, Chromium les
photographie image par image, Piper lit la voix off, la musique est synthétisée en numpy,
ffmpeg assemble. **Zéro crédit dépensé.** Rendu ≈ 3 min pour 70 s de vidéo sur 4 cœurs.

## Fichiers

| Fichier | Rôle |
|---|---|
| `lib/cartoon.js` | Bibliothèque de dessin réutilisable : `person`, `sittingKid`, `head`/`face` (humeurs), `horse`, `arrow`, `flame`, `mudHouse` (banco soudano-sahélien), `baobab`, `hills`, `sky`, `sun`, `rays`, `dust`, `crowd`, motifs `bogolan`/`indigo`/`ochre`. |
| `scripts/tts.py` | Voix Piper par scène → `voice.wav` + `timeline.json` (début/durée de chaque scène, minutage estimé de chaque mot). |
| `scripts/music.py` | Bourdon + djembé + kora (Karplus-Strong), intensité selon la scène (`MOOD`). |
| `scripts/stage.html` | Caméra (zoom/pan/tremblement), sous-titres mot par mot, titre d'accroche, carte de fin, grain papier, vignette, fondus. |
| `scripts/render.mjs` | `--preview t1,t2` → PNG de contrôle ; sinon rendu parallèle (`--workers 3`) + mixage audio → `video.mp4`. |
| `scripts/build.sh` | Tout enchaîner. |
| `projects/<sujet>/story.json` + `scenes.js` | Un épisode. Copier `projects/soundiata` comme modèle. |

## Méthode (dans cet ordre)

1. **Script** : 6 à 9 scènes, 60–75 s au total. Scène 1 = accroche choc (≤ 7 s). Dernière
   scène = conclusion + appel à s'abonner + teasing de l'épisode suivant. Phrases courtes,
   orales. Écrire les nombres en toutes lettres (« douze cent trente-cinq ») pour que Piper
   les lise bien.
2. **story.json** : `narration`, `draw` (nom de la fonction de scène), `camera`
   (`from`/`to` = `[zoom, dx, dy]`), `shake` optionnel. Voix conseillée : `fr_FR-tom-medium`.
3. **scenes.js** : une fonction `(t, d) => svg` par scène, en réutilisant `lib/cartoon.js`.
   Toute animation dépend **uniquement de t** (pas de `Math.random()`, utiliser `rand(seed)`).
   Ordre de dessin : ciel → loin → sol → personnages → premier plan → particules.
4. `build.sh <projet> <build> --preview <instants>` avec un instant au milieu de chaque scène
   + la carte de fin. Faire une planche contact :
   `ffmpeg -pattern_type glob -i 'preview/t*.png' -vf "scale=360:640,tile=5x2" sheet.png`
   puis **la regarder** (Read) et corriger. Recommencer jusqu'à ce que la grille de contrôle passe.
5. Rendu complet : `build.sh <projet> <build>`. Puis contrôler **la vraie vidéo** : extraire
   des images (`select='eq(n,…)'`) et mesurer le son (`-af ebur128`, viser ≈ −14 LUFS).

## Grille de contrôle (chaque aperçu)

- [ ] Chaque personnage est reconnaissable et **tient vraiment** ce qu'il porte (mains sur l'objet).
- [ ] Animaux aux bonnes proportions (cheval : pattes ≈ hauteur du corps, long cou).
- [ ] Les visages ne sont pas sous les sous-titres (zone y ≈ 1430–1600).
- [ ] Rien d'important dans les 250 px du bas (interface Instagram/TikTok).
- [ ] Le titre est lisible dans la 1re seconde ; la carte de fin n'est pas noire.
- [ ] Pas d'erreur JS (render.mjs s'arrête avec le temps exact de l'erreur).

## Erreurs déjà rencontrées (ne pas les refaire)

- **Voix 2× trop lente** : les voix Piper n'ont pas toutes la même fréquence (tom = 44,1 kHz).
  Toujours lire la fréquence dans le WAV avant `asetrate`. Symptôme : vidéo deux fois trop longue.
- **`import "playwright"` échoue en ESM** quand Playwright est global → `createRequire(import.meta.url)("playwright")`.
- **Carte de fin noire** : le fondu entre scènes continuait après la dernière scène.
- **Chevaux en forme de chèvres** : pattes trop courtes et corps trop fin.
- **Bras qui « se rendent »** : un personnage qui tient un objet doit avoir les angles de bras
  calculés pour que la main arrive sur l'objet ; dessiner l'objet après le corps.
- **Objet qui flotte** (kora) : le placer avec le callback `hold(mainDroite, mainGauche)` de
  `person`, jamais à des coordonnées absolues.

## Angles des bras (`armL`/`armR` = `[épaule, coude]`, en radians)

0 = vers la droite, `PI/2` = vers le bas, `-PI/2` = vers le haut. Bras le long du corps :
gauche `[PI*.62, -.3]`, droit `[PI*.38, .3]`. Tenir une barre horizontale à hauteur d'épaule :
`armR [.25, -.15]`, `armL [.15, .1]`.

## Honnêteté historique

Ces récits viennent souvent de la tradition orale (épopée des griots). Dans la légende du post,
dire « selon l'épopée » pour les éléments merveilleux, et ne présenter comme faits que ce qui est
établi (dates, lieux, noms). Ne pas inventer de citations.

## Limites (à dire à l'utilisateur)

Le style est un cartoon vectoriel simple, pas le rendu « peint » des générateurs d'images IA.
Pour aller plus loin gratuitement : enrichir `lib/cartoon.js` (nouvelles poses, décors,
personnages), qui se réutilise d'un épisode à l'autre. Pour un rendu IA, il faut un service
payant ou une carte graphique NVIDIA.
