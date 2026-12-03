# Le planétaire — Un atlas du système solaire

*En anglais : The Orrery — An atlas of the Solar System.*

Atlas 3D interactif du système solaire (Vue 3 + three.js) : le Soleil, les huit planètes, **463 satellites** (les 459 recensés par le JPL, plus les 4 des planètes naines Éris, Hauméa et Makémaké), les planètes naines, des astéroïdes et objets transneptuniens notables, neuf comètes célèbres, onze sondes spatiales, le télescope James Webb autour du point L2 et **les satellites artificiels** (douze satellites remarquables, plus les quelque 16 700 satellites actifs) — aux **positions réelles**, pour toute date entre 1800 et 2200.

## Démarrage

```bash
npm install
npm run dev        # http://localhost:5173
```

Les données et les textures sont déjà présentes dans le dépôt (`public/`, `src/data/generated/`). Pour les régénérer :

```bash
npm run data       # éléments orbitaux JPL (satellites), SBDB (comètes, naines), Horizons (sondes), CelesTrak (satellites artificiels), trajets des rovers martiens (NASA)
npm run assets     # cartes de surface (≈ 100 Mo), panorama de la Voie lactée, catalogues d'étoiles (Yale, Hipparcos)
```

Autres commandes : `npm run build` (vérification de types + build de production dans `dist/`), `npm run preview`, `npm test`.

## Ce que l'on voit

- **Éphémérides réelles**, calculées en double précision à chaque image :
  - planètes, Lune et satellites galiléens par Astronomy Engine (VSOP87, ELP, L1.2) ;
  - les autres satellites par les éléments moyens du JPL, avec précession et plan de Laplace ;
  - comètes et naines par les éléments osculateurs SBDB ;
  - sondes par les vecteurs JPL Horizons, interpolés en Hermite ;
  - satellites artificiels par les éléments GP de CelesTrak, propagés en Kepler avec les dérives séculaires dues à l'aplatissement terrestre (J2). Chaque satellite apparaît à son lancement, et les éléments sont considérés valables cinq ans après leur date.
- **Rotation** selon les modèles IAU 2015. Les satellites réguliers sont en rotation synchrone.
- **Deux échelles**, avec une transition animée, au choix par le bouton en bas à gauche (deux flèches qui s'écartent : grisées en échelle adaptée, dorées en échelle réelle) ou par la touche `E` :
  - *Adaptée* (par défaut) : distances héliocentriques compressées en √r ; chaque système planétaire est agrandi ×8 **en proportions vraies**, les satellites irréguliers lointains étant compressés dans l'espace alloué à leur planète, sans chevauchement ;
  - *Réelle* : tout à l'échelle exacte.
- **Rendu** :
  - cartes des missions et surfaces procédurales (cratères, glace, régolithe) ;
  - relief dérivé de l'albédo et éclairage Lommel-Seeliger ;
  - diffusion atmosphérique Rayleigh/Mie ;
  - Terre avec lumières des villes, reflet des océans et ombres des nuages ;
  - anneaux avec ombres croisées et diffusion avant ;
  - **éclipses analytiques** avec pénombre (ombre d'Io sur Jupiter, éclipses de Lune) ;
  - photosphère animée ; de loin, un halo de chaleur animé (respiration, rayons, ondes) ; de près, une couronne animée : grands jets qui dérivent, filaments, vent solaire qui s'écoule vers l'extérieur et, de temps à autre, une éjection de masse coronale ;
  - ceintures calculées sur GPU : lacunes de Kirkwood, triangle des Hildas en résonance 3:2, troyens, plutinos ;
  - queues cométaires ionique et de poussières ;
  - **sondes en 3D à leur taille réelle** (×8 en échelle adaptée comme les systèmes planétaires), modèles procéduraux en matériaux physiques. Leur attitude suit la réalité : antenne vers la Terre, bouclier de Parker face au Soleil, rotation propre de Pioneer, Galileo et Juno, ailes solaires orientées. Huygens et la sonde de Galileo sont larguées à leur date. Le James Webb, bouclier face au Soleil, est tracé dans l'échelle de la Terre avec son orbite de halo autour de L2 ;
  - **satellites artificiels** : l'ISS, Tiangong, Hubble, Chandra, TESS, Terra, Landsat 9, Sentinel-2A, GOES-19, Meteosat-12, GPS III et Galileo, en modèles 3D à taille réelle, pointés vers la Terre ou fixes dans l'espace (télescopes), ailes tournées vers le Soleil. Autour d'eux, la caméra suit leur repère orbital : la Terre reste en dessous. Tous les satellites actifs forment un nuage, assombri dans l'ombre de la Terre et réparti en flottes reconnues par leur nom ou leur orbite : Starlink, OneWeb, Kuiper, Qianfan, Guowang, GPS, Galileo, GLONASS, BeiDou, Iridium, Globalstar, Planet, géostationnaires. Satellites remarquables, nuage et flottes se règlent dans la fiche de la Terre ; chaque flotte a sa couleur et s'affiche ou se masque d'un clic (double-clic : une flotte seule) ; les orbites des petites flottes, comme les six plans du GPS, se dessinent quand peu de satellites sont affichés.
  - **engins posés sur Mars** : les atterrisseurs Mars 3, Viking 1 et 2, Mars Pathfinder, Phoenix et InSight, les rovers Sojourner, Spirit, Opportunity, Curiosity, Perseverance et Zhurong, et l'hélicoptère Ingenuity. Chacun apparaît à sa date d'arrivée, tourne avec la planète et reste grisé une fois sa mission terminée. Curiosity et Perseverance suivent leur trajet officiel (NASA, sol par sol), tracé à la surface jusqu'à la date affichée ; Spirit, Opportunity et Zhurong ont un tracé simplifié, et Ingenuity une position approchée. La fiche donne la position du jour, la distance parcourue et l'heure solaire locale du site ; vue de près, Mars est en carte 8k. Le calque s'allume ou s'éteint dans la fiche de Mars (« Sur Mars »).
  - **héliosphère** : le choc terminal et l'héliopause, voiles translucides dont le nez fait face au vent interstellaire (longitude écliptique 255,7°, IBEX) et dont la queue s'étire à l'opposé. L'héliopause a le profil d'un demi-corps de Rankine, le choc terminal une forme plus ronde ; chacune porte une asymétrie nord-sud, et leurs paramètres sont ajustés sur les traversées de Voyager 1 et 2 (choc terminal à 94 et 84 UA, héliopause à 121,6 et 119 UA) : les sondes les franchissent aux dates réelles. Le calque est éteint au démarrage ; allumé, la bulle, discrète, n'apparaît que vue du dehors, en s'éloignant au-delà de la vue d'ensemble. Chaque frontière est un objet de l'atlas : cliquable par son liseré ou son nom, avec sa fiche (distances, traversées) et un bouton qui règle la date pour voir chaque Voyager la franchir.
  - **ciel étoilé** : les 9 096 étoiles du Yale Bright Star Catalog, toutes celles visibles à l'œil nu, et 75 783 étoiles plus faibles du catalogue Hipparcos, jusqu'à la magnitude 9 (`scripts/faint-stars.mjs`, sans les doublons du premier), sur le panorama de la Voie lactée. Chaque étoile a la teinte de sa température ; leurs écarts d'éclat sont comprimés comme sur une photographie du ciel, si bien que les plus faibles forment une fine poussière et que les plus brillantes gagnent un léger halo ;
  - **constellations** : les figures de 34 constellations principales (le zodiaque sauf les Poissons, les grandes figures boréales et australes, la Croix du Sud), tracées en traits fins entre les étoiles du catalogue, interrompus autour d'elles comme sur une carte du ciel, avec leur nom en petites capitales. Les figures, traditionnelles et simplifiées, sont définies par les désignations de Bayer dans `scripts/constellations.mjs` et générées dans `public/data/constellations.json` par `npm run assets`.
- **Interface** bilingue FR/EN :
  - textes des fiches dans `src/data/descriptions.ts`, en Markdown restreint : paragraphes (ligne vide), listes à puces, **gras**, *italique*, liens ;
  - à chaque visite, un bref message d'accueil explique l'atlas et ses gestes, à la fin du travelling d'ouverture (case « Ne plus afficher ») ;
  - liens directs : l'adresse suit le corps sélectionné et, dès qu'elle s'écarte du présent de plus d'un jour, la date affichée, en temps universel (`#mars`, `#voyager1@1979-03-05`, `#moon@1969-07-21T02:56`, `#@2100-01-01` pour la vue d'ensemble). Elle porte aussi l'écoulement du temps quand il diffère du réglage de démarrage (1 h/s) : la vitesse, en temps simulé par seconde, précédée d'un moins si le temps recule (`~1s`, `~1min`, `~10min`, `~1h`, `~6h`, `~1d`, `~1w`, `~1mo`, `~1y`, `~10y` ; à la lecture, `~1j` ou `~10ans` aussi), et l'arrêt (`~pause`), avec alors toujours la date de l'instant arrêté (`#halley@1986-02-09~-1y`, `#moon@1969-07-21T02:56~pause`). Après le corps, date et réglages s'écrivent dans n'importe quel ordre (`#mars~1d@2000-01-01`). Une adresse ainsi copiée y mène droit : le travelling d'ouverture s'achève sur le corps, fiche ouverte, sans message d'accueil ; le temps reste suspendu pendant le vol, si bien que l'on arrive à la date du lien (sans date : au présent), puis il reprend à sa vitesse ; un autre vol lancé entre-temps, ou une commande du temps, y met fin. Les noms français ou anglais sont acceptés aussi, sans accents ni majuscules (`#lune`, `#comete-de-halley`). Un fragment modifié dans la barre d'adresse, ou retrouvé par Précédent et Suivant, s'applique comme dans un nouvel onglet : vol vers le corps, date, vitesse et arrêt ; sans date, retour au présent ; sans vitesse, 1 h/s ; sans `~pause`, le temps défile. Un corps retiré ou inconnu ne change rien. Et une retouche qui laisse la date telle que l'application l'avait écrite, ou absente comme elle l'avait laissée, part de l'instant affiché, même si le temps a défilé pendant la saisie : on peut ne changer que la vitesse, l'arrêt ou le corps. Le titre de la page porte le nom du corps sélectionné ;
  - recherche en haut de l'écran, avec suggestions dès la première lettre (accents et majuscules indifférents) ;
  - fiches détaillées avec données en direct (distances, temps-lumière, vitesses) ;
  - barre temporelle (−10 ans/s à +10 ans/s), précédée des boutons des calques et des réglages ;
  - une fenêtre « Réglages, aide et crédits » : langue, luminosité de la Voie lactée, qualité d'affichage, liste des commandes (touche `?`), sources et crédits ;
  - mise en page mobile.

## Raccourcis

| Touche | Action |
| --- | --- |
| Glisser / molette | Tourner / zoomer |
| Clic (astre, nom ou orbite) | Cadrer l'astre de près et ouvrir sa fiche |
| Clic dans le vide | Revenir à la vue d'ensemble |
| `Espace` | Lecture / pause |
| `←` `→` | Ralentir / accélérer le temps |
| `R` · `N` | Inverser le temps · revenir au présent |
| `0`–`9` | Soleil, planètes, Pluton |
| `F` | Cadrer de près l'astre centré |
| `I` | Afficher ou masquer la fiche (l'astre reste sélectionné) |
| `Échap` | Fermer la fiche, puis vue d'ensemble |
| `/` | Rechercher |
| `O` `T` | Orbites, traînées des corps en mouvement |
| `L` `M` | Étiquettes, satellites |
| `C` | Constellations |
| `B` `K` | Ceinture d'astéroïdes, ceinture de Kuiper |
| `S` | Satellites artificiels |
| `E` | Échelle adaptée / réelle |
| `P` | Moniteur de performances de three.js : images/s, temps par image (ms), mémoire (Chrome), appels de dessin, milliers de triangles. Masqué par défaut, en bas à droite |
| `?` · `H` | Aide : liste des commandes (une seconde frappe la referme) |

## Architecture

```
scripts/            build-data.mjs (JPL / SBDB / Horizons) · fetch-assets.mjs (textures, étoiles) ·
                    coverage-masks.py (zones jamais observées de Pluton et Charon)
src/astro/          temps, Kepler, repères, éphémérides, rotations, trajectoires de sondes
src/data/           catalogue des corps, configurations de rendu, textes des fiches, données générées
src/engine/         Engine (rendu, boucle, post-traitement, avis de chargement), Universe (graphe des corps,
                    éphémérides, positions affichées, mise à jour des vues), BodyNode, ScaleModel (échelle
                    adaptée ↔ réelle), CameraRig (vols cinématiques), LabelLayer, textures (progressives)
src/engine/passes/  étapes de chaque image, testables sans WebGL : projection écran, visibilité,
                    occultation et sélection, éclipses, orbites
src/objects/        vues three.js : BodyView, SunView, Starfield, Belts, OrbitTrack, FatLine,
                    MinorMoons, CometView, SpacecraftView, SatelliteView, SatelliteSwarm
src/shaders/        GLSL (corps, atmosphère, anneaux, Soleil, lignes, ciel, comètes)
src/components/     interface Vue (recherche, fiche, barre temporelle, calques, modales)
tests/              noyau astronomique, données, modèle d'échelle (Vitest)
```

Au démarrage, l'écran de chargement est rendu par `index.html` sans attendre le JavaScript. Un petit script télécharge alors le code (manifeste des fichiers et de leurs tailles, injecté au build par `vite.config.ts`) en affichant la progression, puis l'application prend le relais : la barre continue d'avancer au fil des octets reçus des cartes de démarrage et du catalogue d'étoiles (`src/engine/bootProgress.ts`), chaque phase pesant selon son poids réel, calculé au build. Sous la barre s'affiche l'étape en cours : chargement du moteur 3D, création de la scène, puis le fichier qui fait attendre (cartes des planètes, Voie lactée, surface du Soleil, catalogue d'étoiles). Les cartes de surface sont progressives : au démarrage, seules des vignettes de 128 px (≈ 150 Ko au total, `scripts/make-thumbs.mjs`) sont chargées, avec le Soleil et la Voie lactée ; la carte 2k d'un corps est demandée quand il dépasse une dizaine de pixels à l'écran, la haute résolution quand on se centre sur lui. Les trajectoires des sondes, le nuage des satellites et les étoiles faibles (444 Ko, qui apparaissent en fondu) ne sont téléchargés qu'une fois le démarrage terminé. Les bibliothèques (three, postprocessing, Vue, astronomy-engine) et les données générées sont dans des fichiers séparés, mis en cache indépendamment.

Toutes les positions sont calculées en double précision côté CPU puis exprimées relativement au corps suivi (origine flottante). Le tampon de profondeur logarithmique est réétalonné en mètres (`src/engine/depth.ts`). On passe ainsi d'une vue à 50 UA au gros plan d'une sonde de quelques mètres, sans tremblement ni chevauchement de faces.

## Sources et crédits

- **NASA / JPL Solar System Dynamics** : éléments orbitaux moyens et paramètres physiques des satellites, circonstances de découverte, SBDB, Horizons.
- **Astronomy Engine** (Don Cross, MIT).
- **Yale Bright Star Catalog** (Hoffleit & Warren).
- **Catalogue Hipparcos** (ESA 1997), via VizieR (CDS, Strasbourg) : étoiles faibles jusqu'à la magnitude 9 (`public/data/faint-stars.bin`, écrit par `scripts/faint-stars.mjs`).
- **NASA/JPL-Caltech, MMGIS** : trajets officiels de Curiosity et Perseverance (`public/data/rovers.json`, 91 Ko, écrit par `scripts/build-data.mjs`). Sites d'atterrissage des autres engins d'après les publications des missions ; ceux de Mars 3 et d'Ingenuity sont approchés.
- **CelesTrak** (T. S. Kelso) : éléments orbitaux GP des satellites artificiels actifs.
- **Voie lactée** : [NASA/Goddard Space Flight Center Scientific Visualization Studio](https://svs.gsfc.nasa.gov/4851), *Deep Star Maps 2020*, d'après Gaia DR2 (ESA/Gaia/DPAC). Il s'agit du fond de ciel 8192 × 4096 en coordonnées galactiques, sans les étoiles brillantes, que l'application dessine d'après le Yale Bright Star Catalog. L'EXR linéaire est converti en sRGB par `scripts/nasa-milkyway.py` (Python + OpenCV + NumPy). Si cette source est indisponible, le script se rabat sur le panorama ESO / S. Brunier (eso0932a, CC BY 4.0, 6000 px), dont Vénus et Jupiter, photographiées lors de la prise de vue en 2008-2009, sont effacées (`scripts/clean-milkyway.py`, Python + Pillow + NumPy).
- **Cartes de surface** :
  - [Solar System Scope](https://www.solarsystemscope.com/textures/) — CC BY 4.0. Les cartes d'Éris, d'Hauméa et de Makémaké sont des interprétations artistiques ;
  - Steve Albers / NOAA SOS et Björn Jónsson, d'après les missions NASA/JPL (Voyager, Galileo, Cassini, New Horizons, Dawn, MESSENGER). Sur Pluton et Charon, l'hémisphère sud, plongé dans la nuit polaire lors du survol de New Horizons, n'a jamais été observé : l'atlas le montre hachuré plutôt que d'afficher le remplissage de la carte ;
  - exemples three.js (MIT).
- Polices Nunito et Inter (SIL OFL).
