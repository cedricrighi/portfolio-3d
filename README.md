# Portfolio 3D

Mon portfolio, à visiter en voiture : une île du Sud, son circuit et un paddock où chaque stand présente un projet.

**[Prendre le volant](https://cedricrighi.github.io/portfolio-3d/)**

- Trois voitures au comportement différent, à personnaliser au garage
- Une île avec un circuit, un col, un tunnel, un pont, un village et un port
- Une carte qui guide vers les projets et les lieux
- Cinq vues, dont un habitacle propre à chaque voiture, aux instruments fonctionnels
- Le jour, la nuit, la pluie, et une île qui vit toute seule
- Cinq secrets cachés sur l'île
- Jouable au clavier et au doigt
- Une version sans 3D, avec le même contenu

## Technique

React, TypeScript, Three.js (React Three Fiber) et Rapier pour les collisions. Les voitures, le décor et le son sont générés par le code, sans modèle 3D ni fichier audio.

Le relief est calculé une seule fois (`src/world/terrain.ts`) : l'affichage, la voiture, la caméra et la carte lisent la même hauteur. Quatre profils graphiques s'adaptent à la fluidité mesurée, et tous les réglages restent d'une visite à l'autre.

## Lancer le projet

```bash
npm install
npm run dev
```

L'adresse « Network » s'ouvre sur un téléphone connecté au même wifi.

| Pour changer | Fichier |
|---|---|
| Les textes et les projets | `src/content.ts` |
| Les valeurs de conduite de chaque voiture | `src/car/tuning.ts` |
| Le modèle de conduite | `src/car/handling.ts` |
| Les vues et la caméra | `src/car/ChaseCamera.tsx` |
| Les profils graphiques | `src/settings.ts` |
| L'heure, la météo et les lampes | `src/world/light.ts` |
| Les matières du sol | `src/world/surfaces.ts` |
| Les habitacles | `src/car/Cockpit.tsx` |
| Les suspensions et le contact au sol | `src/car/chassis.ts` |
| Le relevé du sol dessiné, que lisent les roues | `src/world/decks.ts` |
| Les chocs contre les murs | `src/car/bodywork.ts` |
| Le banc d'essai des performances (adresse terminée par `?mesure`) | `src/world/Measure.tsx` |
| Le son | `src/sound/engine.ts` |
| Les secrets | `src/secrets.ts` |
| Le plan de l'île et les routes | `src/world/layout.ts` |

## Commandes

| Touche | Action |
|---|---|
| Flèches ou ZQSD | Rouler, freiner, reculer |
| Espace | Déraper |
| C | Changer de vue |
| M | Carte |
| R | Revenir sur la route |
| H | Masquer l'interface |
| ? | Aide |
