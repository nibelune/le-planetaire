import type { Localized } from './types'

/** Textes des fiches de l'atlas (FR / EN). */
export const DESCRIPTIONS: Record<string, Localized> = {
  sun: {
    fr: "Étoile naine jaune de type G2V, le Soleil concentre 99,86 % de la masse du système solaire. En son cœur, à 15 millions de degrés, il fusionne chaque seconde quelque 600 millions de tonnes d'hydrogène en hélium. Sa lumière met 8 minutes et 20 secondes pour nous parvenir.",
    en: 'A G2V yellow dwarf, the Sun holds 99.86% of the mass of the Solar System. In its core, at 15 million degrees, it fuses some 600 million tonnes of hydrogen into helium every second. Its light takes 8 minutes 20 seconds to reach us.',
  },
  mercury: {
    fr: "Plus petite planète et la plus proche du Soleil, Mercure est un monde de roche et de fer criblé de cratères. Sans atmosphère pour retenir la chaleur, sa surface passe de 430 °C le jour à −180 °C la nuit. Elle tourne trois fois sur elle-même pendant qu'elle fait deux fois le tour du Soleil.",
    en: 'The smallest planet and the closest to the Sun, Mercury is a cratered world of rock and iron. With no atmosphere to hold the heat, its surface swings from 430 °C by day to −180 °C at night. It spins three times for every two orbits of the Sun.',
  },
  venus: {
    fr: "Jumelle de la Terre par la taille, Vénus est un enfer : une atmosphère de gaz carbonique 92 fois plus dense que la nôtre y entretient un effet de serre qui porte le sol à 465 °C. Des nuages d'acide sulfurique la voilent entièrement. Elle tourne à rebours, et son jour est plus long que son année.",
    en: "Earth's twin in size, Venus is an inferno: a carbon-dioxide atmosphere 92 times denser than ours drives a greenhouse effect that heats the ground to 465 °C. Clouds of sulphuric acid veil it entirely. It spins backwards, and its day is longer than its year.",
  },
  earth: {
    fr: "Seul monde connu à abriter la vie, la Terre est couverte à 71 % d'océans d'eau liquide. Son champ magnétique et son atmosphère d'azote et d'oxygène la protègent du rayonnement solaire. Sa grande Lune stabilise l'inclinaison de son axe, et donc ses saisons.",
    en: 'The only world known to harbour life, Earth is 71% covered by oceans of liquid water. Its magnetic field and its nitrogen–oxygen atmosphere shield it from solar radiation. Its large Moon steadies the tilt of its axis — and with it, the seasons.',
  },
  mars: {
    fr: "La planète rouge doit sa couleur aux oxydes de fer de ses poussières. Elle porte le plus haut volcan du système solaire, Olympus Mons (22 km), et le canyon Valles Marineris, long de 4 000 km. D'anciens lits de rivières témoignent d'une époque où l'eau coulait à sa surface.",
    en: 'The Red Planet owes its colour to iron oxides in its dust. It bears the tallest volcano in the Solar System, Olympus Mons (22 km), and the 4,000 km-long Valles Marineris canyon. Ancient riverbeds recall an age when water flowed across its surface.',
  },
  jupiter: {
    fr: "Géante gazeuse deux fois et demie plus massive que toutes les autres planètes réunies, Jupiter est striée de bandes de nuages d'ammoniac. Sa Grande Tache rouge est un anticyclone plus large que la Terre, observé depuis plus de 350 ans. Son cortège compte plus d'une centaine de lunes.",
    en: 'A gas giant two and a half times more massive than all the other planets combined, Jupiter is striped with bands of ammonia clouds. Its Great Red Spot is an anticyclone wider than Earth, watched for more than 350 years. Its retinue numbers over a hundred moons.',
  },
  saturn: {
    fr: "Saturne est la moins dense des planètes : elle flotterait sur l'eau. Ses anneaux, faits de blocs de glace allant du grain de poussière à la taille d'une maison, s'étendent sur 280 000 km mais n'ont souvent que quelques dizaines de mètres d'épaisseur. Elle détient le record du nombre de lunes connues.",
    en: 'Saturn is the least dense planet — it would float on water. Its rings, made of ice ranging from dust grains to house-sized blocks, span 280,000 km yet are often only tens of metres thick. It holds the record for the number of known moons.',
  },
  uranus: {
    fr: "Couchée sur le côté avec un axe incliné de 98°, Uranus roule le long de son orbite : chaque pôle connaît 42 ans de jour puis 42 ans de nuit. Le méthane de son atmosphère lui donne sa teinte cyan. Découverte en 1781, ce fut la première planète trouvée au télescope.",
    en: 'Tipped on its side with an axial tilt of 98°, Uranus rolls along its orbit: each pole gets 42 years of daylight, then 42 years of night. Methane in its atmosphere gives it a cyan hue. Discovered in 1781, it was the first planet found with a telescope.',
  },
  neptune: {
    fr: "Neptune fut découverte par le calcul avant d'être observée : Le Verrier avait déduit sa position des perturbations de l'orbite d'Uranus. Ses vents, les plus rapides du système solaire, dépassent 2 000 km/h. Son grand satellite Triton tourne à rebours, sans doute un objet de Kuiper capturé.",
    en: "Neptune was found by calculation before it was ever seen: Le Verrier deduced its position from disturbances in Uranus's orbit. Its winds, the fastest in the Solar System, exceed 2,000 km/h. Its large moon Triton orbits backwards — most likely a captured Kuiper Belt object.",
  },
  pluto: {
    fr: "Planète naine de la ceinture de Kuiper, Pluton s'est révélée en 2015, lors du survol de New Horizons, un monde étonnamment actif : glaciers d'azote, montagnes de glace d'eau et une vaste plaine en forme de cœur, Spoutnik Planitia. Charon est si massif que le couple tourne autour d'un point situé entre eux.",
    en: 'A dwarf planet of the Kuiper Belt, Pluto proved in 2015, during the New Horizons flyby, to be a surprisingly active world: nitrogen glaciers, water-ice mountains and a vast heart-shaped plain, Sputnik Planitia. Charon is so massive that the pair circle a point lying between them.',
  },
  ceres: {
    fr: "Plus gros objet de la ceinture d'astéroïdes, Cérès en renferme à elle seule le tiers de la masse. La sonde Dawn y a découvert des taches brillantes de sels, notamment dans le cratère Occator, vestiges d'une saumure remontée des profondeurs.",
    en: 'The largest body in the asteroid belt, Ceres alone holds a third of its mass. The Dawn spacecraft found bright patches of salts there, notably in Occator crater — remnants of brine that welled up from below.',
  },
  eris: {
    fr: "Presque aussi grande que Pluton mais plus massive, Éris a précipité en 2006 la redéfinition du mot « planète ». Son orbite très inclinée l'emmène jusqu'à 97 UA du Soleil, et sa surface givrée est l'une des plus réfléchissantes du système solaire. (Carte de surface artistique.)",
    en: 'Almost as large as Pluto but more massive, Eris triggered the 2006 redefinition of the word “planet”. Its steeply inclined orbit carries it out to 97 AU, and its frosted surface is among the most reflective in the Solar System. (Artistic surface map.)',
  },
  haumea: {
    fr: "Haumea tourne sur elle-même en moins de quatre heures, si vite qu'elle s'est étirée en ellipsoïde. Elle possède un anneau et deux satellites, Hiʻiaka et Namaka, sans doute nés d'une ancienne collision. (Carte de surface artistique.)",
    en: 'Haumea spins in under four hours — so fast that it has stretched into an elongated ellipsoid. It has a ring and two moons, Hiʻiaka and Namaka, probably born of an ancient collision. (Artistic surface map.)',
  },
  makemake: {
    fr: "Découverte peu après Pâques 2005, Makémaké porte le nom du dieu créateur des Rapa Nui. Ce monde glacé et rougeâtre de la ceinture de Kuiper possède un petit satellite sombre, MK2. (Carte de surface artistique.)",
    en: 'Found shortly after Easter 2005, Makemake is named after the creator god of the Rapa Nui. This icy, reddish Kuiper Belt world has a small, dark moon, MK2. (Artistic surface map.)',
  },
  vesta: {
    fr: "Deuxième corps de la ceinture par la masse, Vesta est une protoplanète différenciée, avec noyau de fer, manteau et croûte basaltique. Son bassin d'impact Rheasilvia porte un pic central deux fois plus haut que l'Everest. Des fragments de Vesta tombent sur Terre sous forme de météorites.",
    en: 'The second most massive body in the belt, Vesta is a differentiated protoplanet with an iron core, a mantle and a basaltic crust. Its Rheasilvia impact basin holds a central peak twice the height of Everest. Fragments of Vesta fall to Earth as meteorites.',
  },
  pallas: {
    fr: "Découverte en 1802, Pallas est l'un des plus gros astéroïdes. Son orbite inclinée de 35° la rend difficile à atteindre : aucune sonde ne l'a encore visitée.",
    en: 'Discovered in 1802, Pallas is one of the largest asteroids. Its orbit, tilted by 35°, makes it hard to reach: no spacecraft has visited it yet.',
  },
  hygiea: {
    fr: "Quatrième plus gros astéroïde, Hygie est presque sphérique et pourrait mériter le statut de planète naine. Sa surface sombre et carbonée rappelle les météorites les plus primitives.",
    en: 'The fourth-largest asteroid, Hygiea is nearly spherical and may deserve dwarf-planet status. Its dark, carbon-rich surface recalls the most primitive meteorites.',
  },
  arrokoth: {
    fr: "Survolé par New Horizons le 1ᵉʳ janvier 2019, Arrokoth est l'objet le plus lointain jamais visité. Ce binaire de contact de 36 km, fait de deux lobes aplatis doucement accolés, est un vestige intact de la naissance des planètes.",
    en: 'Flown past by New Horizons on 1 January 2019, Arrokoth is the most distant object ever visited. This 36 km contact binary, two flattened lobes gently fused together, is a pristine relic of planet formation.',
  },
  sedna: {
    fr: "Sedna suit l'une des orbites les plus étirées connues : son aphélie dépasse 900 UA et une révolution dure environ 11 000 ans. Sa surface est l'une des plus rouges du système solaire ; son orbite détachée pourrait trahir le passage d'une étoile voisine dans la jeunesse du Soleil.",
    en: "Sedna follows one of the most elongated orbits known: its aphelion lies beyond 900 AU and one revolution takes about 11,000 years. Its surface is among the reddest in the Solar System; its detached orbit may betray a passing star in the Sun's youth.",
  },
  // ------------------------------------------------------------------ satellites
  moon: {
    fr: "Née d'une collision géante il y a 4,5 milliards d'années, la Lune montre toujours la même face à la Terre. Ses « mers » sombres sont d'immenses coulées de basalte figées. Douze astronautes ont marché sur son sol entre 1969 et 1972.",
    en: 'Born of a giant collision 4.5 billion years ago, the Moon always shows the same face to Earth. Its dark “seas” are vast frozen floods of basalt. Twelve astronauts walked on its surface between 1969 and 1972.',
  },
  phobos: {
    fr: "Le plus grand des deux satellites de Mars orbite si bas qu'il fait trois fois le tour de la planète par jour. Rapproché lentement par les marées, il se disloquera en anneau d'ici quelques dizaines de millions d'années. Son cratère Stickney mesure 9 km.",
    en: 'The larger of Mars’s two moons orbits so low that it circles the planet three times a day. Slowly drawn inwards by tides, it will break up into a ring within a few tens of millions of years. Its crater Stickney is 9 km wide.',
  },
  deimos: {
    fr: "Minuscule et lisse, Deimos est le plus petit satellite de Mars. Comme Phobos, il pourrait être un astéroïde capturé ou un débris d'impact. Vu de Mars, il ressemble à une étoile brillante.",
    en: 'Tiny and smooth, Deimos is the smaller moon of Mars. Like Phobos, it may be a captured asteroid or impact debris. Seen from Mars, it looks like a bright star.',
  },
  io: {
    fr: "Corps le plus volcanique du système solaire, Io est malaxé par les marées de Jupiter. Plus de 400 volcans actifs projettent des panaches de soufre jusqu'à 400 km d'altitude, repeignant sans cesse sa surface de jaunes, d'orangés et de rouges.",
    en: "The most volcanic body in the Solar System, Io is kneaded by Jupiter's tides. More than 400 active volcanoes hurl sulphur plumes up to 400 km high, endlessly repainting its surface in yellows, oranges and reds.",
  },
  europa: {
    fr: "Sous une croûte de glace striée de fractures, Europe cache un océan salé contenant peut-être deux fois plus d'eau que les océans terrestres. C'est l'un des lieux les plus prometteurs pour chercher la vie ; Europa Clipper doit l'explorer à partir de 2030.",
    en: "Beneath an ice crust scored with fractures, Europa hides a salty ocean that may hold twice as much water as Earth's oceans. It is one of the most promising places to look for life; Europa Clipper will explore it from 2030.",
  },
  ganymede: {
    fr: "Plus grand satellite du système solaire, Ganymède dépasse Mercure en taille. C'est la seule lune dotée de son propre champ magnétique, et un océan salé est enfoui sous sa glace. La sonde JUICE doit se placer en orbite autour d'elle.",
    en: 'The largest moon in the Solar System, Ganymede is bigger than Mercury. It is the only moon with its own magnetic field, and a salty ocean lies buried beneath its ice. The JUICE spacecraft is due to enter orbit around it.',
  },
  callisto: {
    fr: "Callisto est l'un des objets les plus cratérisés du système solaire : sa surface, vieille de quatre milliards d'années, n'a presque pas changé. Le bassin d'impact Valhalla, cerné d'anneaux concentriques, s'étend sur 3 800 km.",
    en: 'Callisto is one of the most heavily cratered objects in the Solar System: its four-billion-year-old surface has barely changed. The Valhalla impact basin, ringed by concentric scarps, spans 3,800 km.',
  },
  amalthea: {
    fr: "Amalthée, satellite irrégulier et rougeâtre, est le plus grand des satellites intérieurs de Jupiter. Ses poussières alimentent l'un des anneaux ténus de la planète.",
    en: "Irregular and reddish, Amalthea is the largest of Jupiter's inner moons. Its dust feeds one of the planet's faint rings.",
  },
  himalia: {
    fr: "Plus grand des satellites irréguliers de Jupiter, Himalia est sans doute le fragment d'un astéroïde capturé ; elle donne son nom à une famille de lunes aux orbites voisines.",
    en: "The largest of Jupiter's irregular moons, Himalia is probably a fragment of a captured asteroid; it gives its name to a family of moons on similar orbits.",
  },
  thebe: { fr: 'Thébé, petit satellite intérieur de Jupiter, alimente de ses poussières l’anneau « gossamer » le plus externe.', en: "Thebe, a small inner moon of Jupiter, supplies dust to the outermost ‘gossamer’ ring." },
  metis: { fr: 'Métis orbite au sein même de l’anneau principal de Jupiter, plus vite que la planète ne tourne.', en: "Metis orbits within Jupiter's main ring, faster than the planet itself rotates." },
  adrastea: { fr: 'Adrastée, l’une des plus petites lunes de Jupiter, borde l’anneau principal qu’elle contribue à alimenter.', en: "Adrastea, one of Jupiter's smallest moons, skirts the main ring that it helps to supply." },
  mimas: {
    fr: "Avec son immense cratère Herschel, Mimas évoque l'Étoile de la mort de Star Wars. Ce petit monde glacé pourrait pourtant abriter un jeune océan souterrain.",
    en: "With its huge crater Herschel, Mimas looks like the Death Star from Star Wars. Yet this small icy world may hide a young subsurface ocean.",
  },
  enceladus: {
    fr: "Encelade, la boule de glace la plus brillante du système solaire, projette par ses « rayures de tigre » polaires des geysers d'eau salée qui alimentent l'anneau E de Saturne. Son océan interne contient les ingrédients chimiques de la vie.",
    en: "Enceladus, the brightest ice ball in the Solar System, jets salty water from its polar ‘tiger stripes’, feeding Saturn's E ring. Its inner ocean contains the chemical ingredients of life.",
  },
  tethys: {
    fr: "Téthys est faite presque entièrement de glace d'eau. Elle porte le vaste cratère Odysseus et le canyon Ithaca Chasma, qui court sur les trois quarts de sa circonférence.",
    en: 'Tethys is made almost entirely of water ice. It bears the vast crater Odysseus and the canyon Ithaca Chasma, which runs three-quarters of the way around it.',
  },
  dione: {
    fr: "Dione montre un hémisphère avant cratérisé et un hémisphère arrière zébré de falaises de glace brillantes. Elle partage son orbite avec deux petites lunes troyennes, Hélène et Pollux.",
    en: 'Dione shows a cratered leading hemisphere and a trailing one streaked with bright ice cliffs. It shares its orbit with two small Trojan moons, Helene and Polydeuces.',
  },
  rhea: {
    fr: 'Deuxième plus grand satellite de Saturne, Rhéa est une boule de glace et de roche criblée de cratères anciens, aux longues traînées claires de glace fracturée.',
    en: "Saturn's second-largest moon, Rhea is a ball of ice and rock riddled with ancient craters and long bright streaks of fractured ice.",
  },
  titan: {
    fr: "Seul satellite doté d'une atmosphère épaisse, Titan est plus grand que Mercure. Sous sa brume orangée, où la sonde Huygens s'est posée en 2005, des lacs de méthane liquide, des dunes et des pluies d'hydrocarbures façonnent un paysage étrangement terrestre.",
    en: 'The only moon with a thick atmosphere, Titan is larger than Mercury. Beneath its orange haze, where the Huygens probe landed in 2005, lakes of liquid methane, dunes and hydrocarbon rain shape a strangely Earth-like landscape.',
  },
  hyperion: {
    fr: "Hypérion ressemble à une éponge : sa très faible densité et ses cratères profonds lui donnent un aspect unique. Il culbute de façon chaotique, sans période de rotation stable.",
    en: 'Hyperion looks like a sponge: its very low density and deep craters give it a unique appearance. It tumbles chaotically, with no stable rotation period.',
  },
  iapetus: {
    fr: "Japet a deux visages : un hémisphère sombre comme du charbon, l'autre blanc comme la neige. Une crête de 20 km de haut ceinture son équateur comme la couture d'une noix.",
    en: 'Iapetus has two faces: one hemisphere dark as coal, the other white as snow. A ridge 20 km high girdles its equator like the seam of a walnut.',
  },
  phoebe: {
    fr: "Phœbé, sombre et rétrograde, est sans doute un objet capturé venu des confins du système solaire. Ses poussières forment l'immense et ténu anneau de Phœbé.",
    en: 'Dark and retrograde, Phoebe is probably a captured object from the outer Solar System. Its dust forms the vast, faint Phoebe ring.',
  },
  janus: {
    fr: 'Janus et Épiméthée partagent presque la même orbite et échangent leurs places tous les quatre ans : un ballet unique dans le système solaire.',
    en: 'Janus and Epimetheus share almost the same orbit and swap places every four years — a dance unique in the Solar System.',
  },
  epimetheus: {
    fr: 'Épiméthée et Janus se rapprochent tous les quatre ans sans jamais se heurter : leur attraction mutuelle intervertit leurs orbites.',
    en: 'Every four years Epimetheus and Janus draw close without ever colliding: their mutual pull swaps their orbits.',
  },
  pan: { fr: 'Pan creuse la division d’Encke dans l’anneau A ; sa crête équatoriale lui donne une silhouette de ravioli.', en: 'Pan clears the Encke Gap in the A ring; its equatorial ridge gives it the shape of a ravioli.' },
  atlas: { fr: 'Atlas orbite au bord de l’anneau A ; une crête de matière annulaire lui donne une forme de soucoupe.', en: 'Atlas orbits at the edge of the A ring; a ridge of ring material gives it a flying-saucer shape.' },
  prometheus: { fr: 'Satellite berger, Prométhée confine l’anneau F et y découpe des sillons à chacun de ses passages.', en: 'A shepherd moon, Prometheus confines the F ring and carves streamers in it on every pass.' },
  pandora: { fr: 'Pandore, autre berger de l’anneau F, en garde le bord extérieur.', en: 'Pandora, another shepherd of the F ring, guards its outer edge.' },
  helene: { fr: 'Hélène, troyenne de Dione, précède celle-ci de 60° sur son orbite.', en: 'Helene, a Trojan of Dione, leads it by 60° along its orbit.' },
  telesto: { fr: 'Télesto, troyenne de Téthys, la précède de 60° sur son orbite.', en: 'Telesto, a Trojan of Tethys, leads it by 60° along its orbit.' },
  calypso: { fr: 'Calypso, troyenne de Téthys, la suit à 60° de distance.', en: 'Calypso, a Trojan of Tethys, trails it by 60°.' },
  daphnis: { fr: 'Minuscule berger, Daphnis ouvre la division de Keeler et soulève des vagues dans les bords de l’anneau.', en: "A tiny shepherd, Daphnis keeps the Keeler Gap open and raises waves along the ring's edges." },
  miranda: {
    fr: "Miranda présente l'une des surfaces les plus chaotiques du système solaire : un patchwork de terrains et la falaise Verona Rupes, haute d'une vingtaine de kilomètres.",
    en: 'Miranda has one of the most chaotic surfaces in the Solar System: a patchwork of terrains and Verona Rupes, a cliff some twenty kilometres high.',
  },
  ariel: { fr: 'Ariel, la plus brillante des lunes d’Uranus, est sillonnée de canyons et semble avoir connu une activité géologique récente.', en: "Ariel, the brightest of Uranus's moons, is cut by canyons and seems to have seen recent geological activity." },
  umbriel: { fr: 'Umbriel est la plus sombre des grandes lunes d’Uranus ; un mystérieux anneau brillant, Wunda, orne l’un de ses cratères.', en: "Umbriel is the darkest of Uranus's large moons; a mysterious bright ring, Wunda, adorns one of its craters." },
  titania: { fr: 'Plus grand satellite d’Uranus, Titania est marquée de failles gigantesques comme Messina Chasma.', en: "Uranus's largest moon, Titania is scarred by giant faults such as Messina Chasma." },
  oberon: { fr: 'Obéron, la plus lointaine des grandes lunes d’Uranus, porte des cratères aux fonds sombres et une montagne d’une dizaine de kilomètres.', en: "Oberon, the outermost of Uranus's large moons, bears dark-floored craters and a mountain about ten kilometres high." },
  puck: { fr: 'Découvert par Voyager 2 en 1985, Puck est le plus grand des petits satellites intérieurs d’Uranus.', en: "Discovered by Voyager 2 in 1985, Puck is the largest of Uranus's small inner moons." },
  portia: { fr: 'Portia mène un essaim de petites lunes intérieures d’Uranus serrées sur des orbites voisines.', en: "Portia leads a swarm of small inner moons of Uranus packed on neighbouring orbits." },
  triton: {
    fr: "Triton tourne autour de Neptune à rebours de sa rotation : c'est sans doute un objet de Kuiper capturé. Voyager 2 y a observé en 1989 des geysers d'azote et un terrain en « peau de cantaloup ». Il spirale lentement vers Neptune.",
    en: "Triton circles Neptune against the planet's spin — almost certainly a captured Kuiper Belt object. In 1989 Voyager 2 saw nitrogen geysers and ‘cantaloupe’ terrain there. It is slowly spiralling towards Neptune.",
  },
  nereid: { fr: 'Néréide suit l’une des orbites les plus excentriques de tous les satellites : sa distance à Neptune varie d’un facteur sept.', en: 'Nereid follows one of the most eccentric orbits of any moon: its distance from Neptune varies sevenfold.' },
  proteus: { fr: 'Protée est l’un des plus gros corps de forme irrégulière connus : à peine plus massif, il serait devenu sphérique.', en: 'Proteus is one of the largest irregularly shaped bodies known: any more massive and it would have pulled itself round.' },
  larissa: { fr: 'Larissa, petite lune sombre de Neptune, spirale lentement vers la planète sous l’effet des marées.', en: 'Larissa, a small dark moon of Neptune, is slowly spiralling inwards under tidal forces.' },
  charon: {
    fr: "Charon fait la moitié de la taille de Pluton : le couple forme un système double, chacun montrant toujours la même face à l'autre. Son pôle nord porte une calotte rougeâtre, Mordor Macula, nourrie par l'atmosphère de Pluton.",
    en: "Charon is half the size of Pluto: the pair form a double system, each always showing the same face to the other. Its north pole bears a reddish cap, Mordor Macula, fed by Pluto's atmosphere.",
  },
  nix: { fr: 'Nix, petite lune allongée de Pluton, culbute de façon chaotique sous l’influence du couple Pluton–Charon.', en: 'Nix, a small elongated moon of Pluto, tumbles chaotically under the pull of the Pluto–Charon pair.' },
  hydra: { fr: 'Hydre, la plus lointaine des lunes de Pluton, est couverte de glace d’eau presque pure.', en: "Hydra, the outermost of Pluto's moons, is coated in almost pure water ice." },
  kerberos: { fr: 'Cerbère, découvert en 2011 par Hubble, semble formé de deux lobes accolés.', en: 'Kerberos, discovered by Hubble in 2011, appears to be made of two fused lobes.' },
  styx: { fr: 'Styx, la plus petite lune connue de Pluton, a été découverte en 2012 en préparation du survol de New Horizons.', en: "Styx, Pluto's smallest known moon, was found in 2012 while preparing the New Horizons flyby." },
  dysnomia: { fr: 'Dysnomie, satellite d’Éris, a permis de peser sa planète : Éris est plus massive que Pluton.', en: 'Dysnomia, the moon of Eris, made it possible to weigh its parent: Eris is more massive than Pluto.' },
  hiiaka: { fr: 'Hiʻiaka, plus grand satellite d’Hauméa, est couvert de glace d’eau cristalline.', en: "Hiʻiaka, Haumea's larger moon, is coated in crystalline water ice." },
  namaka: { fr: 'Namaka, petit satellite intérieur d’Hauméa, suit une orbite fortement perturbée.', en: "Namaka, Haumea's small inner moon, follows a strongly perturbed orbit." },
  mk2: { fr: 'MK2, satellite sombre de Makémaké, a été repéré par Hubble en 2016.', en: 'MK2, the dark moon of Makemake, was spotted by Hubble in 2016.' },
  // ------------------------------------------------------------------ comètes
  halley: {
    fr: "La plus célèbre des comètes revient tous les 75 à 76 ans ; Edmond Halley avait prédit son retour de 1758. Survolée par la sonde Giotto lors de son passage de 1986, elle reviendra en 2061.",
    en: 'The most famous of comets returns every 75 to 76 years; Edmond Halley predicted its 1758 return. Visited by the Giotto spacecraft during its 1986 passage, it will be back in 2061.',
  },
  encke: { fr: 'Encke possède la plus courte période des comètes brillantes : 3,3 ans. Ses débris donnent naissance aux Taurides.', en: 'Encke has the shortest period of any bright comet: 3.3 years. Its debris gives rise to the Taurids.' },
  churyumov: {
    fr: "Explorée de 2014 à 2016 par la sonde Rosetta, qui y a déposé le module Philae — le premier atterrissage sur une comète. Son noyau en forme de canard mesure 4 km.",
    en: 'Explored from 2014 to 2016 by Rosetta, which set down the Philae lander — the first landing on a comet. Its duck-shaped nucleus is 4 km long.',
  },
  'swift-tuttle': { fr: 'Comète de 26 km, mère des Perséides d’août. Son prochain retour aura lieu en 2126.', en: 'A 26 km comet, parent of the August Perseids. Its next return is due in 2126.' },
  'tempel-tuttle': { fr: 'Source des Léonides de novembre, qui produisent parfois de véritables tempêtes d’étoiles filantes.', en: 'Source of the November Leonids, which sometimes produce true meteor storms.' },
  'hale-bopp': {
    fr: "Grande comète de 1997, visible à l'œil nu pendant dix-huit mois — un record. Son noyau d'environ 60 km est l'un des plus gros connus ; elle ne reviendra pas avant plus de deux millénaires.",
    en: 'The great comet of 1997, visible to the naked eye for a record eighteen months. Its nucleus, some 60 km across, is one of the largest known; it will not return for more than two millennia.',
  },
  hyakutake: { fr: 'Passée à 15 millions de km de la Terre en mars 1996, elle déploya une queue ionique de plus de 500 millions de km.', en: 'Passing 15 million km from Earth in March 1996, it unfurled an ion tail more than 500 million km long.' },
  neowise: { fr: 'Le spectacle de l’été 2020 : visible à l’œil nu dans l’hémisphère Nord, avec sa double queue de poussières et d’ions.', en: 'The spectacle of summer 2020: visible to the naked eye from the Northern Hemisphere, with its twin dust and ion tails.' },
  'tsuchinshan-atlas': { fr: 'Grande comète de l’automne 2024, brillante au crépuscule ; son orbite légèrement hyperbolique pourrait l’éjecter du système solaire.', en: 'The great comet of autumn 2024, brilliant at dusk; its slightly hyperbolic orbit may eject it from the Solar System.' },
  // ------------------------------------------------------------------ sondes
  voyager1: {
    fr: "Lancée en 1977, Voyager 1 a survolé Jupiter et Saturne avant de devenir, en 2012, le premier objet humain à franchir l'héliopause et à entrer dans l'espace interstellaire. C'est l'objet le plus lointain jamais construit.",
    en: 'Launched in 1977, Voyager 1 flew past Jupiter and Saturn before becoming, in 2012, the first human-made object to cross the heliopause into interstellar space. It is the most distant object ever built.',
  },
  voyager2: {
    fr: "Seule sonde à avoir visité Uranus (1986) et Neptune (1989), Voyager 2 a accompli le Grand Tour des planètes géantes. Elle est entrée dans l'espace interstellaire en 2018.",
    en: 'The only spacecraft to have visited Uranus (1986) and Neptune (1989), Voyager 2 completed the Grand Tour of the giant planets. It entered interstellar space in 2018.',
  },
  pioneer10: {
    fr: "Première sonde à traverser la ceinture d'astéroïdes et à survoler Jupiter (1973). Silencieuse depuis 2003, elle emporte une plaque gravée destinée à d'éventuels êtres extraterrestres.",
    en: 'The first spacecraft to cross the asteroid belt and fly past Jupiter (1973). Silent since 2003, it carries an engraved plaque meant for any extraterrestrial finders.',
  },
  pioneer11: { fr: 'Premier survol de Saturne (1979) après celui de Jupiter. Silencieuse depuis 1995, elle file vers la constellation de l’Aigle.', en: 'The first Saturn flyby (1979), after Jupiter. Silent since 1995, it is heading towards the constellation Aquila.' },
  galileo: {
    fr: "En orbite autour de Jupiter de 1995 à 2003, Galileo a mis en évidence l'océan d'Europe et largué une sonde dans l'atmosphère jovienne. Elle a été précipitée dans Jupiter pour ne pas contaminer Europe.",
    en: "In orbit around Jupiter from 1995 to 2003, Galileo revealed Europa's ocean and dropped a probe into the Jovian atmosphere. It was plunged into Jupiter to avoid contaminating Europa.",
  },
  cassini: {
    fr: "Treize ans en orbite autour de Saturne (2004–2017) : Cassini a découvert les geysers d'Encelade et largué l'atterrisseur Huygens sur Titan, avant de plonger dans Saturne lors de son « Grand Final ».",
    en: "Thirteen years orbiting Saturn (2004–2017): Cassini discovered the geysers of Enceladus and dropped the Huygens lander on Titan before diving into Saturn in its ‘Grand Finale’.",
  },
  newhorizons: {
    fr: "Sonde la plus rapide au lancement (2006), New Horizons a dévoilé Pluton en 2015 puis survolé Arrokoth en 2019. Elle poursuit sa route à travers la ceinture de Kuiper.",
    en: 'The fastest spacecraft at launch (2006), New Horizons unveiled Pluto in 2015 and flew past Arrokoth in 2019. It continues its journey through the Kuiper Belt.',
  },
  juno: {
    fr: "En orbite polaire autour de Jupiter depuis 2016, Juno a sondé l'intérieur de la planète, ses aurores et son champ magnétique, et survolé Ganymède, Europe et Io.",
    en: 'In polar orbit around Jupiter since 2016, Juno has probed the planet’s interior, its auroras and magnetic field, and flown past Ganymede, Europa and Io.',
  },
  parker: {
    fr: "Parker Solar Probe « touche » le Soleil : elle traverse la couronne à moins de 7 millions de km de la surface, à plus de 190 km/s — l'objet le plus rapide jamais construit.",
    en: 'Parker Solar Probe ‘touches’ the Sun, diving through the corona less than 7 million km from the surface at over 190 km/s — the fastest object ever built.',
  },
  juice: {
    fr: "La mission européenne JUICE rejoindra Jupiter en 2031 pour étudier Ganymède, Callisto et Europe, avant de se placer en orbite autour de Ganymède.",
    en: 'The European JUICE mission will reach Jupiter in 2031 to study Ganymede, Callisto and Europa, before entering orbit around Ganymede.',
  },
  clipper: {
    fr: "Europa Clipper, la plus grande sonde planétaire de la NASA, rejoindra Jupiter en 2030 pour survoler Europe une cinquantaine de fois et évaluer l'habitabilité de son océan.",
    en: "Europa Clipper, NASA's largest planetary spacecraft, will reach Jupiter in 2030 to fly past Europa some fifty times and assess the habitability of its ocean.",
  },
  jwst: {
    fr: "Successeur de Hubble, le télescope spatial James Webb a été lancé par une Ariane 5 le 25 décembre 2021. Il ne tourne pas autour de la Terre : il décrit une large orbite de halo autour du point de Lagrange L2, à 1,5 million de km, toujours à l'opposé du Soleil. Derrière un bouclier de cinq voiles grand comme un court de tennis, son miroir doré de 6,5 mètres, refroidi à −233 °C, scrute l'infrarouge : premières galaxies, naissance des étoiles, atmosphères d'exoplanètes.",
    en: "Hubble's successor, the James Webb Space Telescope was launched on an Ariane 5 on 25 December 2021. It does not orbit the Earth: it traces a wide halo orbit around the L2 Lagrange point, 1.5 million km away, always opposite the Sun. Behind a five-layer sunshield the size of a tennis court, its 6.5-metre golden mirror, chilled to −233 °C, surveys the infrared: the first galaxies, the birth of stars, the atmospheres of exoplanets.",
  },
  // ---------------------------------------------------------------- satellites artificiels
  iss: {
    fr: "Assemblée en orbite à partir de 1998 par cinq agences spatiales, la Station spatiale internationale est habitée sans interruption depuis le 2 novembre 2000. Longue de 109 mètres et lourde de 420 tonnes, elle boucle un tour de la Terre en 92 minutes à près de 28 000 km/h : ses occupants voient seize levers de Soleil par jour. Ses grandes ailes solaires dorées en font l'un des points les plus brillants du ciel nocturne.",
    en: 'Assembled in orbit from 1998 onwards by five space agencies, the International Space Station has been continuously inhabited since 2 November 2000. At 109 metres long and 420 tonnes, it circles the Earth every 92 minutes at nearly 28,000 km/h — its crew sees sixteen sunrises a day. Its great golden solar wings make it one of the brightest points in the night sky.',
  },
  tiangong: {
    fr: "« Palais céleste » en chinois, Tiangong est la station spatiale de la Chine. Son module cœur Tianhe a été lancé le 29 avril 2021 ; les laboratoires Wentian et Mengtian, arrimés de part et d'autre en 2022, lui donnent sa silhouette en T. Trois taïkonautes s'y relaient tous les six mois, à quelque 390 km d'altitude.",
    en: "Meaning ‘Heavenly Palace’, Tiangong is China's space station. Its Tianhe core module was launched on 29 April 2021; the Wentian and Mengtian laboratories, docked on either side in 2022, give it its T-shaped silhouette. Crews of three taikonauts rotate every six months, some 390 km above the Earth.",
  },
  hubble: {
    fr: "Placé en orbite par la navette Discovery en 1990, le télescope spatial Hubble a d'abord déçu : son miroir de 2,4 mètres était mal poli. Corrigé par des astronautes en 1993, puis entretenu lors de quatre autres missions jusqu'en 2009, il a livré les images les plus célèbres de l'astronomie, des Piliers de la Création aux champs profonds fourmillant de galaxies. Ses mesures ont permis de préciser l'âge et le rythme d'expansion de l'Univers.",
    en: "Released into orbit by the shuttle Discovery in 1990, the Hubble Space Telescope first disappointed: its 2.4-metre mirror had been ground to the wrong shape. Fixed by astronauts in 1993 and serviced on four more missions until 2009, it went on to deliver astronomy's most famous images, from the Pillars of Creation to deep fields teeming with galaxies. Its measurements pinned down the age and expansion rate of the Universe.",
  },
  chandra: {
    fr: "Le télescope à rayons X Chandra a été lancé par la navette Columbia en 1999. Son orbite très allongée l'emmène à plus du tiers de la distance de la Lune, loin des ceintures de radiation, pour de longues poses ininterrompues. Ses miroirs à incidence rasante sondent l'Univers violent : trous noirs, restes de supernovas, gaz brûlant des amas de galaxies. Il porte le nom de l'astrophysicien Subrahmanyan Chandrasekhar.",
    en: "The Chandra X-ray Observatory was launched by the shuttle Columbia in 1999. Its highly elongated orbit carries it more than a third of the way to the Moon, far from the radiation belts, for long uninterrupted exposures. Its grazing-incidence mirrors probe the violent Universe: black holes, supernova remnants, the scorching gas of galaxy clusters. It is named after the astrophysicist Subrahmanyan Chandrasekhar.",
  },
  tess: {
    fr: "TESS traque les exoplanètes en guettant la petite baisse d'éclat d'une étoile lorsqu'une planète passe devant elle. Ses quatre caméras couvrent ensemble une bande de ciel de 24° sur 96°. Son orbite inédite, en résonance avec la Lune, s'accomplit en 13,7 jours et le mène presque jusqu'à l'orbite lunaire. Il a révélé des milliers de planètes candidates, dont plusieurs centaines confirmées.",
    en: "TESS hunts for exoplanets by watching for the slight dip in a star's brightness as a planet crosses in front of it. Together its four cameras cover a 24° by 96° strip of sky. Its novel orbit, in resonance with the Moon, takes 13.7 days and reaches almost as far as the lunar orbit. It has revealed thousands of candidate planets, several hundred of them confirmed.",
  },
  terra: {
    fr: "Navire amiral du programme d'observation de la Terre de la NASA, Terra a été lancé en 1999. Ses cinq instruments, dont MODIS et ASTER, mesurent depuis plus d'un quart de siècle les nuages, les aérosols, la végétation, les incendies et le bilan radiatif de la planète. En orbite héliosynchrone, il survolait l'équateur chaque matin vers 10 h 30, un horaire qui dérive lentement depuis l'arrêt de ses manœuvres de correction en 2020.",
    en: "Flagship of NASA's Earth-observing programme, Terra was launched in 1999. For more than a quarter of a century its five instruments, MODIS and ASTER among them, have measured the planet's clouds, aerosols, vegetation, fires and energy budget. In a Sun-synchronous orbit it used to cross the equator every morning around 10:30, a time that has slowly drifted since its correction manoeuvres ended in 2020.",
  },
  landsat9: {
    fr: "Dernier-né d'une lignée commencée en 1972, Landsat 9 prolonge la plus longue archive continue d'images des terres émergées. Lancé en 2021 sur une orbite héliosynchrone à 705 km, il photographie chaque parcelle du globe à 30 mètres de résolution ; en tandem avec Landsat 8, il repasse au-dessus de chaque point tous les huit jours. Forêts, glaciers, villes et cultures y sont suivis depuis plus d'un demi-siècle.",
    en: "The latest in a line begun in 1972, Landsat 9 extends the longest continuous record of the Earth's land surface. Launched in 2021 into a 705 km Sun-synchronous orbit, it images every patch of the globe at 30-metre resolution; in tandem with Landsat 8 it revisits each spot every eight days. Forests, glaciers, cities and crops have been followed this way for more than half a century.",
  },
  sentinel2a: {
    fr: "Premier satellite optique du programme européen Copernicus, Sentinel-2A a été lancé de Kourou en 2015. Sa caméra multispectrale observe la Terre dans 13 bandes, du visible à l'infrarouge, avec une résolution de 10 mètres sur une fauchée de 290 km. Avec ses jumeaux, il suit l'agriculture, les forêts, les inondations et la fonte des glaciers, et ses images sont librement accessibles.",
    en: "The first optical satellite of Europe's Copernicus programme, Sentinel-2A was launched from Kourou in 2015. Its multispectral camera views the Earth in 13 bands, from visible to infrared, at 10-metre resolution across a 290 km swath. With its twins it tracks farming, forests, floods and melting glaciers, and its images are freely available.",
  },
  goes19: {
    fr: "Dernier satellite météorologique géostationnaire américain de la série GOES-R, GOES-19 a été lancé par une Falcon Heavy en 2024. Depuis avril 2025, il veille sur les Amériques et l'Atlantique depuis 75° de longitude ouest, à 35 786 km d'altitude. Son imageur photographie tout l'hémisphère toutes les dix minutes et suit les ouragans toutes les trente secondes ; il cartographie aussi la foudre et porte un coronographe qui surveille les éruptions solaires.",
    en: "The last of America's GOES-R series of geostationary weather satellites, GOES-19 was launched on a Falcon Heavy in 2024. Since April 2025 it has watched over the Americas and the Atlantic from 75° west, 35,786 km up. Its imager captures the whole hemisphere every ten minutes and tracks hurricanes every thirty seconds; it also maps lightning and carries a coronagraph that watches for solar eruptions.",
  },
  meteosat12: {
    fr: "Premier satellite de la troisième génération Meteosat (MTG), Meteosat-12 a été lancé par une Ariane 5 en décembre 2022 et est exploité par EUMETSAT. Stationné au-dessus du golfe de Guinée, à 0° de longitude, il photographie l'Europe et l'Afrique en 16 bandes spectrales toutes les dix minutes. Il emporte le premier détecteur d'éclairs européen, qui repère jour et nuit les orages naissants.",
    en: "The first of the third-generation Meteosat (MTG) satellites, Meteosat-12 was launched on an Ariane 5 in December 2022 and is operated by EUMETSAT. Parked above the Gulf of Guinea at 0° longitude, it images Europe and Africa in 16 spectral bands every ten minutes. It carries Europe's first lightning imager, which spots developing storms by day and by night.",
  },
  gps3: {
    fr: "Premier satellite GPS de troisième génération, baptisé Vespucci en hommage au navigateur florentin, il a été lancé en 2018. Il appartient à une constellation d'une trentaine de satellites répartis sur six plans orbitaux à 20 200 km d'altitude, qui font deux fois le tour de la Terre par jour sidéral. Chaque récepteur calcule sa position en comparant les signaux horodatés par leurs horloges atomiques ; GPS III émet en outre le signal civil L1C, compatible avec Galileo.",
    en: 'The first third-generation GPS satellite, named Vespucci after the Florentine navigator, was launched in 2018. It belongs to a constellation of some thirty satellites spread over six orbital planes 20,200 km up, each circling the Earth twice per sidereal day. Every receiver works out its position by comparing signals time-stamped by their atomic clocks; GPS III also broadcasts the L1C civil signal, compatible with Galileo.',
  },
  gsat0101: {
    fr: "Lancé le 21 octobre 2011 par le premier Soyouz jamais tiré de Kourou, GSAT0101 est l'un des deux tout premiers satellites opérationnels de Galileo, le système de navigation européen. Comme ses frères, il porte le prénom d'un enfant lauréat d'un concours de dessin : Thijs, un jeune Belge. La constellation tourne à 23 222 km d'altitude sur trois plans orbitaux, cadencée par des horloges à maser à hydrogène parmi les plus stables jamais envoyées dans l'espace.",
    en: "Launched on 21 October 2011 by the first Soyuz ever flown from Kourou, GSAT0101 is one of the first two operational satellites of Galileo, Europe's navigation system. Like its siblings it bears the first name of a child who won a drawing competition: Thijs, from Belgium. The constellation circles 23,222 km up in three orbital planes, paced by hydrogen-maser clocks among the most stable ever sent into space.",
  },

  // Engins posés sur Mars
  mars3: {
    fr: "Le 2 décembre 1971, l'atterrisseur soviétique de Mars 3 réussit le premier atterrissage en douceur sur Mars, en pleine tempête de poussière planétaire. Il commença à transmettre une image, interrompue au bout d'une vingtaine de secondes et sans aucun détail ; le contact ne fut jamais rétabli. Des images de la sonde américaine MRO montrent peut-être, dans le cratère Ptolemaeus, son parachute et son bouclier : son site n'est connu qu'approximativement.",
    en: "On 2 December 1971 the Soviet Mars 3 lander made the first soft landing on Mars, in the middle of a planet-wide dust storm. It began sending an image that stopped after about twenty seconds, showing no detail, and contact was never regained. Pictures from NASA's MRO orbiter may show its parachute and heat shield in Ptolemaeus crater: its site is known only approximately.",
  },
  viking1: {
    fr: "Premier engin à fonctionner durablement sur Mars, l'atterrisseur de Viking 1 s'est posé le 20 juillet 1976 dans Chryse Planitia. Il a transmis les premières images nettes de la surface, un désert de cailloux sous un ciel rosé, et mené avec son jumeau les premières expériences de recherche de vie microbienne, aux résultats toujours débattus. Il a fonctionné plus de six ans, jusqu'en novembre 1982.",
    en: "The first craft to work for long on Mars, the Viking 1 lander touched down in Chryse Planitia on 20 July 1976. It returned the first sharp images of the surface, a stony desert under a pinkish sky, and with its twin ran the first experiments looking for microbial life, whose results are still debated. It worked for more than six years, until November 1982.",
  },
  viking2: {
    fr: "Posé le 3 septembre 1976 dans Utopia Planitia, bien plus au nord que son jumeau, l'atterrisseur de Viking 2 a photographié du givre recouvrant le sol pendant l'hiver martien. Ses expériences biologiques et météorologiques ont complété celles de Viking 1. Ses batteries l'ont lâché en avril 1980.",
    en: "Landing in Utopia Planitia on 3 September 1976, much farther north than its twin, the Viking 2 lander photographed frost covering the ground during the Martian winter. Its biology and weather experiments complemented those of Viking 1. Its batteries gave out in April 1980.",
  },
  pathfinder: {
    fr: "Arrivé le 4 juillet 1997 dans Ares Vallis, Mars Pathfinder a inauguré l'atterrissage par airbags : la sonde a rebondi une quinzaine de fois avant de s'immobiliser. Rebaptisée station Carl Sagan, elle a déposé le premier rover martien, Sojourner, et transmis plus de 16 000 images. Le contact a été perdu le 27 septembre 1997.",
    en: "Arriving in Ares Vallis on 4 July 1997, Mars Pathfinder pioneered landing on airbags: the probe bounced some fifteen times before coming to rest. Renamed the Carl Sagan Memorial Station, it set down the first Mars rover, Sojourner, and returned more than 16,000 images. Contact was lost on 27 September 1997.",
  },
  sojourner: {
    fr: "Premier rover à rouler sur une autre planète, Sojourner pesait à peine plus de 10 kg. Pendant près de trois mois, il a parcouru une centaine de mètres autour de l'atterrisseur Pathfinder pour analyser roches et sols ; ses opérateurs avaient baptisé les blocs Barnacle Bill ou Yogi.",
    en: "The first rover to drive on another planet, Sojourner weighed little more than 10 kg. For nearly three months it covered about a hundred metres around the Pathfinder lander, analysing rocks and soils; its operators named the boulders Barnacle Bill and Yogi.",
  },
  spirit: {
    fr: "Premier des deux rovers jumeaux de la NASA, Spirit s'est posé dans le cratère Gusev le 4 janvier 2004 pour une mission prévue de 90 jours. Il a gravi les collines Columbia et découvert près de Home Plate des sols riches en silice, trace d'anciennes sources chaudes. Ensablé à Troy en 2009, il a transmis jusqu'en mars 2010, après 7,7 km parcourus. Son tracé est ici simplifié.",
    en: "The first of NASA's twin rovers, Spirit landed in Gusev crater on 4 January 2004 for a mission planned to last 90 days. It climbed the Columbia Hills and found silica-rich soils near Home Plate, the mark of ancient hot springs. Stuck in sand at Troy in 2009, it kept transmitting until March 2010, after driving 7.7 km. Its route is simplified here.",
  },
  opportunity: {
    fr: "Posé dans le petit cratère Eagle le 25 janvier 2004, Opportunity y a trouvé dès les premières semaines des roches formées dans l'eau et des billes d'hématite, les « myrtilles ». Prévu pour 90 jours, il a roulé plus de 14 ans et parcouru 45 km jusqu'au rebord du cratère Endeavour, avant qu'une tempête de poussière planétaire ne l'éteigne en juin 2018. Son tracé est ici simplifié.",
    en: "Landing in little Eagle crater on 25 January 2004, Opportunity found within weeks rocks formed in water and hematite spherules, the \"blueberries\". Planned for 90 days, it drove for more than 14 years and 45 km to the rim of Endeavour crater, until a planet-wide dust storm silenced it in June 2018. Its route is simplified here.",
  },
  phoenix: {
    fr: "Posé le 25 mai 2008 dans les plaines arctiques de Mars, Phoenix a creusé le sol avec son bras robotisé et mis au jour de la glace d'eau à quelques centimètres sous la surface. Il a aussi détecté des perchlorates et vu de la neige tomber des nuages, qui s'évaporait avant d'atteindre le sol. L'hiver polaire l'a fait taire en novembre 2008.",
    en: "Landing in the Martian arctic plains on 25 May 2008, Phoenix dug into the soil with its robotic arm and exposed water ice a few centimetres below the surface. It also detected perchlorates and watched snow falling from clouds, vanishing before it reached the ground. The polar winter silenced it in November 2008.",
  },
  curiosity: {
    fr: "Grand comme une voiture et alimenté par un générateur nucléaire, Curiosity s'est posé le 6 août 2012 dans le cratère Gale, suspendu sous une grue volante. Il a montré que le cratère avait abrité un lac capable d'accueillir la vie, puis entrepris l'ascension du mont Sharp, dont les couches racontent l'assèchement de Mars. Son tracé est celui publié par la NASA.",
    en: "Car-sized and nuclear-powered, Curiosity was lowered into Gale crater by a flying sky crane on 6 August 2012. It showed that the crater once held a lake that could have supported life, then began climbing Mount Sharp, whose layers record how Mars dried out. Its route is the one published by NASA.",
  },
  insight: {
    fr: "Posé le 26 novembre 2018 dans Elysium Planitia, InSight a écouté Mars de l'intérieur. Son sismomètre a enregistré plus de 1 300 séismes martiens, qui ont permis de mesurer l'épaisseur de la croûte et la taille du noyau. Couverts de poussière, ses panneaux solaires ont fini par s'éteindre en décembre 2022.",
    en: "Landing in Elysium Planitia on 26 November 2018, InSight listened to Mars from the inside. Its seismometer recorded more than 1,300 marsquakes, which revealed the thickness of the crust and the size of the core. Its dust-covered solar panels finally failed in December 2022.",
  },
  perseverance: {
    fr: "Héritier de Curiosity, Perseverance s'est posé le 18 février 2021 dans le cratère Jezero, un ancien lac avec son delta. Il cherche des traces de vie passée et prélève des échantillons de roche, scellés dans des tubes que de futures missions pourraient rapporter sur Terre. Il a emporté l'hélicoptère Ingenuity et l'expérience MOXIE, qui a produit de l'oxygène à partir de l'air martien. Son tracé est celui publié par la NASA.",
    en: "Curiosity's successor, Perseverance landed on 18 February 2021 in Jezero crater, an ancient lake with its delta. It looks for signs of past life and collects rock samples sealed in tubes that future missions could bring back to Earth. It carried the Ingenuity helicopter and the MOXIE experiment, which made oxygen from Martian air. Its route is the one published by NASA.",
  },
  ingenuity: {
    fr: "Premier engin motorisé à voler sur une autre planète, Ingenuity a décollé le 19 avril 2021 dans le cratère Jezero. Prévu pour cinq vols de démonstration, ce petit hélicoptère de 1,8 kg en a réalisé 72 en éclaireur de Perseverance, avant qu'une pale abîmée ne le cloue au sol en janvier 2024, dans les dunes de Valinor Hills. Aucune position n'étant publiée, elle est ici approchée par celle du rover.",
    en: "The first powered aircraft to fly on another planet, Ingenuity took off in Jezero crater on 19 April 2021. Planned for five demonstration flights, the 1.8 kg helicopter made 72 as Perseverance's scout, until a damaged blade grounded it in January 2024 among the dunes of Valinor Hills. As no position is published, it is approximated here by the rover's.",
  },
  zhurong: {
    fr: "Premier rover chinois sur Mars, Zhurong est descendu de l'atterrisseur de Tianwen-1 le 22 mai 2021 dans le sud d'Utopia Planitia. Il a parcouru 1,9 km en sondant le sous-sol avec son radar, qui a révélé des couches de sédiments. Mis en sommeil pour l'hiver en mai 2022, il ne s'est jamais réveillé, sans doute recouvert de poussière. Son tracé est ici simplifié.",
    en: "China's first Mars rover, Zhurong rolled off the Tianwen-1 lander on 22 May 2021 in southern Utopia Planitia. It drove 1.9 km probing the subsurface with its radar, which revealed layers of sediment. Put into hibernation for the winter in May 2022, it never woke up, probably covered in dust. Its route is simplified here.",
  },

  // Frontières de l'héliosphère
  termination: {
    fr: "Au choc terminal, le vent solaire, qui file à quelque 400 km/s, devient brutalement subsonique en butant sur la pression du gaz interstellaire : il ralentit, se comprime et s'échauffe. Voyager 1 l'a franchi en décembre 2004 à 94 UA, Voyager 2 en août 2007 à 84 UA, signe que la bulle n'est pas symétrique. Au-delà s'étend l'héliogaine, où le vent solaire ralenti et turbulent s'écoule vers la queue. La forme montrée ici est un modèle simplifié, ajusté sur ces deux traversées.",
    en: "At the termination shock the solar wind, rushing out at some 400 km/s, abruptly turns subsonic as it runs into the pressure of interstellar gas: it slows, compresses and heats up. Voyager 1 crossed it in December 2004 at 94 AU, Voyager 2 in August 2007 at 84 AU, a sign that the bubble is not symmetric. Beyond lies the heliosheath, where the slowed, turbulent solar wind flows back towards the tail. The shape shown here is a simplified model fitted to these two crossings.",
  },
  heliopause: {
    fr: "L'héliopause sépare le vent solaire du gaz interstellaire : c'est là que s'arrête, au sens physique, le domaine du Soleil. Voyager 1 l'a traversée le 25 août 2012 à 121,6 UA, devenant le premier objet humain à entrer dans l'espace interstellaire ; Voyager 2 l'a suivie le 5 novembre 2018 à 119 UA. Son nez fait face au vent interstellaire, venu de la direction du Scorpion et d'Ophiuchus ; sa queue, encore mal connue, s'étire à l'opposé. La forme montrée ici est un modèle simplifié, ajusté sur les traversées des deux sondes.",
    en: "The heliopause separates the solar wind from interstellar gas: in physical terms it is where the Sun's domain ends. Voyager 1 crossed it on 25 August 2012 at 121.6 AU, becoming the first human-made object to enter interstellar space; Voyager 2 followed on 5 November 2018 at 119 AU. Its nose faces the interstellar wind, which blows from the direction of Scorpius and Ophiuchus; its tail, still poorly known, stretches the opposite way. The shape shown here is a simplified model fitted to the two probes' crossings.",
  },
}
