# PHANTOM HEIST

Le joueur est **chef de la sécurité** : il place gardes, caméras et lasers. Une voleuse autonome
planifie son itinéraire, vole le diamant et fuit les gardes. Les gardes voient grâce à des
**cônes de vision faits de rayons**. La voleuse **apprend seule** par
algorithme génétique (voir `PLAN.md` pour la suite).

## Jouer
Ouvrir `index.html` (ou la page GitHub Pages).
- Les casses s'enchaînent tout seuls (réussites ✔, captures ✖, temps écoulés ⌛)
- **Espace** : pause · **+ / −** : vitesse ×1 à ×16 · **R** : nouveau casse
- **D** : mode debug (itinéraire de la voleuse, carte de danger, rayons, rondes, états)
- **T** : pause de l'entraînement · **X** : oublier tout l'apprentissage

## Mode Architecte (A)
- Budget 15 : garde 3 (ronde dessinée au clic, Entrée pour finir, Échap pour annuler), caméra 2, laser 1.
- Pas de ronde à moins de 130 px de l'entrée ou du diamant ; ronde d'au moins 200 px, sans traverser de mur.
- Une nuit = 10 casses, puis retour au mode Architecte avec le bilan.
- Alarme (caméra ou laser allumé) : les deux gardes les plus proches accourent par un chemin A*.
- Changer les défenses garde la population mais efface les anciens scores (trait rouge sur la courbe de réussite).

## Comportements du cours utilisés
| Dossier | Où |
|---|---|
| 1 Seek | `Vehicle.seek` — base de tous les comportements, garde en alerte |
| 2 Pursue | `Guard` en POURSUITE vise la position future de la voleuse |
| 2 Evade | la voleuse fuit le garde le plus proche qu'elle voit |
| 3 Arrival | la voleuse arrive sur le butin / la sortie ; le garde va au dernier point vu |
| 4 Wander | le garde fouille la zone en FOUILLE ; la voleuse se dégage si elle est bloquée |
| 5 Projection / Path following | `Vehicle.normalPoint`, `Vehicle.follow` — rondes des gardes et itinéraire de la voleuse |
| 6 Obstacle avoidance | `Vehicle.avoid` sur les murs et vitrines (rectangles) |
| 7 Boids | `separation` entre les gardes |
| 8 Évolution (partiel) | `ThiefDNA` : gènes = réglages du comportement ; pas encore de santé ni de reproduction continue |
| 9b (partiel) | `ThiefPopulation` : tournoi et élitisme ; pas encore de réseau de neurones |
| 10 (partiel) | crossover à un point, fitness avec bonus/malus ; pas encore d'ADN = suite de forces |
| 9 Rayons | `Ray.js` — cône de vision et ligne de vue |

## Architecture
```
js/core/      Vehicle (comportements), Path (chemins), Ray (capteurs), NavGrid (itinéraire A* + carte de danger)
js/entities/  Wall, Loot, Thief, Guard  (tous héritent de Vehicle)
js/world/     Level (données), Museum (murs et navigation)
js/game/      Heist (un casse, sans rendu), Game (casses affichés)
js/evolution/ ThiefDNA, ThiefPopulation, Trainer
js/ui/        Hud, FitnessChart
js/sketch.js  câblage uniquement
```
Les trois niveaux de Reynolds sont séparés dans chaque entité : `decide()` (choix de l'action),
`steer()` (forces, limitées à maxForce), `update()` (locomotion).

## La voleuse autonome
- **Choix de l'action** : INFILTRATION → (butin) → RETOUR ; PRUDENCE si un garde est proche ; FUITE si poursuivie.
- **Itinéraire** : `NavGrid` calcule un chemin A* qui évite les murs **et les cônes de vision visibles**
  (carte de danger), recalculé régulièrement. Le chemin est ensuite suivi avec `follow` (dossier 5).
- **Gènes** (`Thief.defaultGenes`) : peur des cônes, force de fuite, distance de panique, vitesse discrète.
  Ils sont appris par algorithme génétique.

## Apprentissage
- 30 voleuses aléatoires, 10 casses chacune (mêmes départs de gardes pour toutes), simulés sans rendu.
- Fitness : approche du butin (0-40), butin +50, approche de la sortie (0-40), sortie +100, rapidité (0-30), capture −20.
- 5 élites intactes qui cumulent leur historique, tournoi k = 3, crossover à un point, mutation gaussienne (20 %).
- La meilleure de chaque génération passe un **examen** de 30 casses fixes ; la mieux notée joue à l'écran.
- Un examen de 30 casses est bruité, et « Championne » est le meilleur de ces scores : il surestime un peu.

Mesure à l'étape 1, avant les nouveaux états des gardes (4 entraînements de 12 générations, puis 200 casses neufs chacun) :

| | Réussite |
|---|---|
| gènes au hasard | 26 à 33 % |
| `Thief.defaultGenes` (réglés à la main) | 37 à 48 % |
| championne apprise | 57 à 71 % |

Les réglages des gardes sont dans `Guard.CONFIG`.

## Voleuse à la souris
La voleuse suit la souris. Un garde doit rester 2 s près d'elle pour l'arrêter. Budget actuel : 24.

Chaque garde défend un territoire (sa ronde + 60 px) et abandonne la poursuite au-delà.
**S** maintenue : sprint (jauge de 4 s, recharge 10 s, bloqué 10 s si elle est vide).

Décor dessiné en code : un kilim par salle, riad en zellige, portes bleu majorelle, textiles suspendus.
Couche fixe dessinée une seule fois ; lanternes, poussière et alarme animées.

La voleuse porte une djellaba indigo à capuche, liseré violet.

La vue suit la voleuse : **C** vue d'ensemble, **molette** zoom (1 à 3), mini-carte en bas à droite.

4 niveaux (budgets 40, 45, 50, 55) : tous ouverts pour l'instant (`Progress.ALL_OPEN`) ; sinon le suivant s'ouvre si la voleuse réussit moins de 30 % des casses d'une nuit. **N** : choisir un niveau.
La voleuse garde ses meilleurs gènes d'un niveau à l'autre.

Un garde qui voit la voleuse dans son carré la poursuit sans relâche jusqu’à ce qu’elle en sorte.

Fin de nuit, sans touche : niveau suivant si réussie, même niveau sinon ; victoire après le niveau 4.
Musique de style Gnaoua générée en code (calme / poursuite), démarre au premier clic ; **M** coupe le son, **L** force le niveau suivant (debug).

Menu : **1** Mode Voleuse (3 casses réussis par nuit, les gardes apprennent de tes trajets), **2** Mode Architecte ; **Échap** revient au menu.
Gardes : `GuardTrainer`, 20 équipes contre les 5 derniers fantômes (décalage des rondes, vitesse, durée de fouille).

La voleuse autonome rejoue ses vols ratés à l’entraînement et garde ses gènes entre les sessions (X pour tout oublier).

Attrapée ? Maintiens **S** avant la fin des 2 s pour t'échapper (s'il reste de l'énergie).

Mode Architecte : la voleuse décide seule de sprinter pour échapper à un garde.
