# Portfolio 3D

Mon portfolio, à visiter en voiture : une île du Sud, son circuit et un paddock où chaque stand présente un projet.

**[Prendre le volant](https://cedricrighi.github.io/portfolio-3d/)**

- Trois voitures à conduire et à personnaliser au garage
- Cinq secrets cachés sur l'île
- Jouable au clavier et au doigt
- Une version sans 3D, avec le même contenu

## Technique

React, TypeScript, Three.js (React Three Fiber) et Rapier pour les collisions. Les voitures, le décor et le son sont générés par le code, sans modèle 3D ni fichier audio.

## Lancer le projet

```bash
npm install
npm run dev
```

L'adresse « Network » s'ouvre sur un téléphone connecté au même wifi.

| Pour changer | Fichier |
|---|---|
| Les textes et les projets | `src/content.ts` |
| La conduite | `src/car/handling.ts` |
| Le son | `src/sound/engine.ts` |
| Les secrets | `src/secrets.ts` |
| Le plan de l'île | `src/world/layout.ts` |
