# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Le planétaire (*The Orrery*) : atlas 3D interactif du système solaire, Vue 3 + three.js, aux positions réelles entre 1800 et 2200. Le README décrit en détail ce qui est rendu et d'où viennent les données.

## Commandes

```bash
npm run dev          # serveur Vite, http://localhost:5173
npm run typecheck    # vue-tsc -b : tsconfig.app.json (src/) et tsconfig.node.json (vite.config.ts, tests/, modules purs)
npm run build        # typecheck + build de production dans dist/
npm test             # vitest run (tous les tests)
npx vitest run tests/astro.test.ts -t "Kepler"   # un fichier, filtré par nom de describe/it
```

Vitest ne vérifie pas les types : lancer `npm run typecheck` en plus.

Régénération des données (réseau requis, déjà présentes dans le dépôt) :

- `npm run data` → `scripts/build-data.mjs` (JPL, SBDB, Horizons, CelesTrak, trajets NASA des rovers). Options `--only=moons|smallbodies|spacecraft|satellites` et `--refresh` (ignore le cache `.cache/`). Écrit `src/data/generated/*.json` (intégrés au bundle) et `public/data/*` (téléchargés à l'exécution).
- `npm run assets` → `scripts/fetch-assets.mjs` : cartes de surface (`public/textures/`, `hi/`, `thumb/`, `manifest.json`), Voie lactée, catalogue d'étoiles, constellations (définies par désignations de Bayer dans `scripts/constellations.mjs`), étoiles faibles (`scripts/faint-stars.mjs`, exécutable seul). Idempotent. Les scripts Python annexes (Voie lactée, masques de couverture de Pluton et Charon) demandent OpenCV, NumPy ou Pillow.

## Conventions

- Tout est en français : commentaires, JSDoc, messages d'erreur internes, README. Commits : titre court en français, sans préfixe de type, suivi d'un paragraphe qui explique le changement du point de vue de l'utilisateur.
- L'interface est bilingue FR/EN. Toute chaîne visible se met dans les deux dictionnaires de `src/i18n/dicts.ts`, sans dépendance à l'état (les modules purs comme `src/ui/format.ts` les lisent par `DICTS[lang]`) ; les composants lisent `tr`, un `computed` de `src/i18n/index.ts`. Les noms des corps sont des `Localized` ; les textes des fiches vivent dans `src/data/descriptions.ts`, en Markdown restreint rendu par `src/ui/markdown.ts`.
- Unités : km, jours, radians (`src/astro/constants.ts`) ; dates en jour julien (TT). Une unité de scène (u) vaut 10⁶ km en échelle réelle.
- Un raccourci clavier se déclare à trois endroits : `onKey` dans `src/App.vue`, `helpRows` (FR et EN) dans `src/i18n/dicts.ts` et le tableau du README.
- Le README sert de documentation fonctionnelle : il se met à jour avec les fonctionnalités.

## Architecture

### Interface et moteur

Deux mondes séparés :

- **Interface Vue** (`src/components/`, `src/ui/`) autour de l'état réactif partagé `app` (`src/state/app.ts`). Les valeurs par défaut des calques y sont définies, et c'est elles qui font foi.
- **Moteur** (`src/engine/Engine.ts`), hors réactivité : `markRaw` et `engineRef` (`shallowRef`). `App.vue` fait le lien : des `watch` sur `app` appellent les setters du moteur (`setLayers`, `setScaleMode`, `setFleets`, `setInsets`…), et les callbacks `EngineEvents` (`onTick`, `onSelect`, `onArriving`, `onNotice`…) remettent `app` à jour.

Le moteur ne supporte pas le remplacement à chaud : un changement dans le moteur provoque un rechargement complet. En développement, `window.engine` est exposé, et `engine.step(n)` fait avancer la simulation image par image.

### Pipeline d'une image (`Engine.frame`)

1. `SimClock.advance`, puis `ScaleModel.update` : transition animée entre l'échelle adaptée et l'échelle réelle.
2. `Universe.computeEphemerides(jd)` : position de chaque `BodyNode` en double précision, relative au parent (`rel`) et héliocentrique (`helio`), en km. La source est choisie par l'union discriminée `EphemSource` du corps (`src/data/types.ts`) et dispatchée par `src/astro/ephemeris.ts` : Astronomy Engine, Kepler, trajectoires Horizons en Hermite, surface, région.
3. `Universe.computeDisplay(scale)` : position affichée (`display`, en u). Le `ScaleModel` applique la compression héliocentrique en √r, l'agrandissement ×8 des systèmes planétaires et la compression jusqu'à la sphère d'influence. Les comètes et les sondes qui traversent une sphère d'influence y sont fondues (`blendSoi`), et les corps `anchor` (James Webb) sont placés dans l'échelle locale de leur astre.
4. `CameraRig.update` : vols cinématiques et **origine flottante**. Tous les objets three.js sont placés relativement à `rig.origin`.
5. Poids des calques en fondu (0 → 1), puis `Universe.updateViews`, qui passe un `FrameContext` aux étapes de `src/engine/passes/` (projection écran, visibilité, occultation, éclipses, orbites), puis met à jour chaque vue (`BodyView`, `SpacecraftView`, `SatelliteView`, `LanderView`, `MinorMoons`, `CometView`, nuage de satellites).
6. Ceintures, héliosphère, ciel, constellations, puis `LabelLayer` (étiquettes en DOM, au-dessus du canvas) et post-traitement (`postprocessing` : bloom, SMAA, tone mapping).

Les modules de `passes/`, `src/astro/`, `ScaleModel.ts` et `src/data/` ne dépendent pas de WebGL : les tests (`tests/`) les exercent directement sous Node. Toute nouvelle logique de calcul a sa place là plutôt que dans les vues.

### Précision

Les positions sont calculées en double précision côté CPU, puis exprimées relativement au corps suivi. `src/engine/depth.ts` modifie `ShaderChunk.logdepthbuf_vertex` pour réétalonner le tampon de profondeur logarithmique en mètres. Ce module doit être importé avant la création du renderer (première ligne d'`Engine.ts`). C'est ce qui permet de passer d'une vue à 50 UA au gros plan d'une sonde de quelques mètres.

### Données

- `src/data/catalog.ts` construit `CATALOG` et `BODY_BY_ID` au chargement du module, à partir des définitions écrites à la main (`planets.ts`, `moons.ts`, `comets.ts`, `spacecraft.ts`, `satellites.ts`, `landers.ts`) et des JSON générés. `Universe` en tire le graphe des `BodyNode`, parents d'abord.
- `BodyKind` détermine la vue créée dans `Universe.buildViews` et les calques concernés. `src/ui/layersFor.ts` dit quels calques un corps sélectionné doit rallumer.
- Ajouter un calque demande de toucher `Layers` (`src/engine/layers.ts`), les valeurs par défaut de `app.layers` et d'`Engine.layers`, la visibilité (`passes/visibility.ts`) et l'interface (menu ou fiche, i18n).

### Démarrage et chargement progressif

- L'écran de chargement est en HTML et JS inline dans `index.html` (`window.__solarBoot`), et s'affiche avant le bundle. Le plugin `bootLoader` de `vite.config.ts` remplace au build les balises de script par un manifeste `window.__BOOT__` (fichiers, tailles, octets des données de démarrage), pour que la barre avance au fil des octets. `src/engine/bootAssets.ts` est partagé entre `vite.config.ts` et l'application.
- Textures (`src/engine/textures.ts`, d'après `public/textures/manifest.json`) : vignettes de 128 px au démarrage, carte 2k quand le corps dépasse une dizaine de pixels à l'écran, haute résolution au focus. Sans carte, le corps est rendu en procédural.
- Chargements secondaires après le démarrage : trajectoires des sondes, nuage de satellites, trajets des rovers, constellations, étoiles faibles (Hipparcos). Un échec ne bloque rien : il produit un avis `NoticeKind` affiché par `Notices.vue`, avec un bouton pour réessayer.
- Le build sépare three, postprocessing, Vue, astronomy-engine et `src/data/generated/` en chunks distincts, mis en cache indépendamment.

### Shaders

Les shaders GLSL sont des modules TS qui exportent des chaînes balisées `/* glsl */` (`src/shaders/`). Les fragments partagés (bruit, éclairage, éclipses) sont dans `common.ts`. Les astres utilisent des `ShaderMaterial` propres. Seuls les modèles 3D des sondes et des satellites utilisent les matériaux physiques de three.js, éclairés par la lumière ponctuelle du Soleil et l'environnement PMREM.
