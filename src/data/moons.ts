import type { AtmosphereDef, SurfaceDef } from './types'

/** Configuration de rendu des satellites majeurs (code JPL → réglages). */
export interface MajorMoonConfig {
  fr?: string
  surface: SurfaceDef
  radii?: [number, number, number]
  atmosphere?: AtmosphereDef
  /** rotation propre si non synchrone (heures) */
  spinH?: number
  priority?: number
}

export const MAJOR_MOONS: Record<number, MajorMoonConfig> = {
  301: { fr: 'Lune', surface: { model: 'rock', map: 'moon', bump: 1.6 }, priority: 2 },
  401: { surface: { model: 'rock', procedural: 'rock-dark', shape: 'potato', seed: 401, bump: 1.2 }, radii: [13.0, 9.1, 11.4] },
  402: { surface: { model: 'rock', procedural: 'rock-dark', shape: 'potato', seed: 402, bump: 1.0 }, radii: [7.8, 5.1, 6.0] },
  501: { surface: { model: 'rock', map: 'io', bump: 0.6 }, priority: 2 },
  502: { fr: 'Europe', surface: { model: 'ice', map: 'europa', bump: 0.5 }, priority: 2 },
  503: { fr: 'Ganymède', surface: { model: 'ice', map: 'ganymede', bump: 0.8 }, priority: 2 },
  504: { surface: { model: 'ice', map: 'callisto', bump: 1.0 }, priority: 2 },
  505: { fr: 'Amalthée', surface: { model: 'rock', procedural: 'rock-red', shape: 'potato', seed: 505, tint: [0.75, 0.45, 0.32] }, radii: [125, 64, 73] },
  506: { surface: { model: 'rock', procedural: 'rock-dark', seed: 506 }, spinH: 7.78 },
  514: { fr: 'Thébé', surface: { model: 'rock', procedural: 'rock-red', shape: 'potato', seed: 514, tint: [0.6, 0.42, 0.34] }, radii: [58, 42, 49] },
  515: { fr: 'Adrastée', surface: { model: 'rock', procedural: 'rock-red', shape: 'potato', seed: 515 }, radii: [10, 7, 8] },
  516: { fr: 'Métis', surface: { model: 'rock', procedural: 'rock-red', shape: 'potato', seed: 516 }, radii: [30, 17, 20] },
  601: { surface: { model: 'ice', map: 'mimas', bump: 1.2 }, radii: [207.8, 190.6, 196.7] },
  602: { fr: 'Encelade', surface: { model: 'ice', map: 'enceladus', bump: 0.8 }, radii: [256.6, 248.3, 251.4], priority: 2 },
  603: { fr: 'Téthys', surface: { model: 'ice', map: 'tethys', bump: 1.0 } },
  604: { surface: { model: 'ice', map: 'dione', bump: 1.0 } },
  605: { fr: 'Rhéa', surface: { model: 'ice', map: 'rhea', bump: 1.0 } },
  606: {
    surface: { model: 'cloud', map: 'titan', tint: [1.0, 0.72, 0.38] },
    atmosphere: { rayleigh: [1.0, 0.62, 0.25], mie: 0.8, mieG: 0.55, thickness: 0.12, intensity: 1.2, haze: [0.92, 0.62, 0.28], hazeStrength: 0.8 },
    priority: 2,
  },
  607: { fr: 'Hypérion', surface: { model: 'ice', procedural: 'sponge', shape: 'potato', seed: 607, tint: [0.78, 0.72, 0.62] }, radii: [180.1, 102.7, 133], spinH: 13 * 24 },
  608: { fr: 'Japet', surface: { model: 'ice', map: 'iapetus', bump: 1.0 } },
  609: { fr: 'Phœbé', surface: { model: 'rock', map: 'phoebe', procedural: 'rock-dark', shape: 'potato', seed: 609 }, radii: [109.4, 101.8, 108.5], spinH: 9.274 },
  610: { surface: { model: 'ice', procedural: 'ice-dirty', shape: 'potato', seed: 610 }, radii: [101.7, 76.3, 93.0] },
  611: { fr: 'Épiméthée', surface: { model: 'ice', procedural: 'ice-dirty', shape: 'potato', seed: 611 }, radii: [64.9, 53.0, 57.3] },
  612: { fr: 'Hélène', surface: { model: 'ice', procedural: 'ice', shape: 'potato', seed: 612 }, radii: [22.6, 13.3, 19.6] },
  613: { fr: 'Télesto', surface: { model: 'ice', procedural: 'ice', shape: 'potato', seed: 613 }, radii: [16.6, 9.6, 11.7] },
  614: { surface: { model: 'ice', procedural: 'ice', shape: 'potato', seed: 614 }, radii: [15.3, 6.3, 9.3] },
  615: { surface: { model: 'ice', procedural: 'ice', shape: 'potato', seed: 615 }, radii: [20.4, 9.4, 17.7] },
  616: { fr: 'Prométhée', surface: { model: 'ice', procedural: 'ice-dirty', shape: 'potato', seed: 616 }, radii: [68.2, 28.2, 41.6] },
  617: { fr: 'Pandore', surface: { model: 'ice', procedural: 'ice-dirty', shape: 'potato', seed: 617 }, radii: [52.2, 31.5, 40.8] },
  618: { surface: { model: 'ice', procedural: 'ice', shape: 'potato', seed: 618 }, radii: [17.2, 10.4, 15.4] },
  635: { surface: { model: 'ice', procedural: 'ice', shape: 'potato', seed: 635 }, radii: [4.9, 2.8, 4.2] },
  701: { surface: { model: 'ice', map: 'ariel', bump: 0.9 } },
  702: { surface: { model: 'ice', map: 'umbriel', bump: 0.9 } },
  703: { surface: { model: 'ice', map: 'titania', bump: 0.9 } },
  704: { fr: 'Obéron', surface: { model: 'ice', map: 'oberon', bump: 0.9 } },
  705: { surface: { model: 'ice', map: 'miranda', bump: 1.2 } },
  712: { surface: { model: 'ice', procedural: 'ice-dirty', shape: 'potato', seed: 712, tint: [0.55, 0.55, 0.56] } },
  715: { surface: { model: 'ice', procedural: 'ice-dirty', seed: 715, tint: [0.5, 0.5, 0.52] } },
  801: {
    surface: { model: 'ice', map: 'triton', bump: 0.6 },
    atmosphere: { rayleigh: [0.3, 0.55, 1.0], mie: 0.04, mieG: 0.5, thickness: 0.03, intensity: 0.25 },
    priority: 2,
  },
  802: { fr: 'Néréide', surface: { model: 'ice', procedural: 'ice-dirty', seed: 802 }, spinH: 11.59 },
  807: { surface: { model: 'rock', procedural: 'rock-dark', shape: 'potato', seed: 807 }, radii: [108, 89, 102] },
  808: { fr: 'Protée', surface: { model: 'rock', procedural: 'rock-dark', shape: 'potato', seed: 808, bump: 1 }, radii: [218, 201, 208] },
  901: {
    surface: {
      model: 'ice',
      map: 'charon',
      bump: 0.7,
      coverage: {
        mask: 'textures/coverage/charon.png',
        tone: [0.253, 0.238, 0.231],
        note: {
          fr: "Les zones hachurées n'ont jamais été observées : lors du survol de New Horizons, en juillet 2015, l'hémisphère sud de Charon était plongé dans la nuit polaire. Sa face opposée n'a été vue que de loin, quelques jours plus tôt, d'où son aspect flou.",
          en: "Hatched areas have never been observed: when New Horizons flew past in July 2015, Charon's southern hemisphere lay in polar night. Its far side was only seen from afar, a few days earlier, hence its blurry look.",
        },
      },
    },
    priority: 2,
  },
  902: { surface: { model: 'ice', procedural: 'ice', shape: 'potato', seed: 902 }, radii: [25, 16.5, 17.5] },
  903: { fr: 'Hydre', surface: { model: 'ice', procedural: 'ice', shape: 'potato', seed: 903 }, radii: [25.5, 15.5, 18] },
  904: { fr: 'Cerbère', surface: { model: 'ice', procedural: 'ice-dirty', shape: 'potato', seed: 904 }, radii: [9.5, 4.5, 5] },
  905: { surface: { model: 'ice', procedural: 'ice', shape: 'potato', seed: 905 }, radii: [8, 4, 4.5] },
}

/** Noms français des satellites mineurs dont l'orthographe diffère. */
export const FRENCH_NAMES: Record<string, string> = {
  Elara: 'Élara',
  Pasiphae: 'Pasiphaé',
  Sinope: 'Sinopé',
  Lysithea: 'Lysithéa',
  Carme: 'Carmé',
  Ananke: 'Ananké',
  Leda: 'Léda',
  Callirrhoe: 'Callirrhoé',
  Themisto: 'Thémisto',
  Megaclite: 'Mégaclité',
  Taygete: 'Taygète',
  Chaldene: 'Chaldéné',
  Harpalyke: 'Harpalycé',
  Kalyke: 'Kalyké',
  Iocaste: 'Iocaste',
  Erinome: 'Érinomé',
  Isonoe: 'Isonoé',
  Praxidike: 'Praxidicé',
  Autonoe: 'Autonoé',
  Thyone: 'Thyoné',
  Hermippe: 'Hermippé',
  Aitne: 'Aitné',
  Eurydome: 'Eurydomé',
  Euanthe: 'Euanthé',
  Euporie: 'Euporie',
  Orthosie: 'Orthosie',
  Sponde: 'Spondé',
  Kale: 'Kalé',
  Pasithee: 'Pasithée',
  Hegemone: 'Hégémone',
  Mneme: 'Mnémé',
  Aoede: 'Aédé',
  Thelxinoe: 'Thelxinoé',
  Arche: 'Arché',
  Kallichore: 'Kallichore',
  Helike: 'Hélicé',
  Carpo: 'Carpo',
  Eukelade: 'Eukéladé',
  Cyllene: 'Cyllène',
  Kore: 'Coré',
  Herse: 'Hersé',
  Polydeuces: 'Pollux',
  Methone: 'Méthone',
  Pallene: 'Pallène',
  Anthe: 'Anthé',
  Aegaeon: 'Égéon',
  Ymir: 'Ymir',
  Cordelia: 'Cordélia',
  Ophelia: 'Ophélie',
  Desdemona: 'Desdémone',
  Juliet: 'Juliette',
  Rosalind: 'Rosalinde',
  Cupid: 'Cupidon',
  Perdita: 'Perdita',
  Naiad: 'Naïade',
  Galatea: 'Galatée',
  Despina: 'Despina',
  Thalassa: 'Thalassa',
  Halimede: 'Halimède',
  Sao: 'Sao',
  Laomedeia: 'Laomédie',
  Psamathe: 'Psamathée',
  Neso: 'Néso',
  Hippocamp: 'Hippocampe',
}

/** Satellites des planètes naines absents des tables JPL (éléments approchés, écliptique J2000). */
export interface ExtraMoon {
  id: string
  name: { fr: string; en: string }
  parent: string
  a: number
  e: number
  i: number
  node: number
  w: number
  M: number
  P: number
  radius: number
  discovery: { year: number; by: string }
  surface: SurfaceDef
}

export const EXTRA_MOONS: ExtraMoon[] = [
  {
    id: 'dysnomia', name: { fr: 'Dysnomie', en: 'Dysnomia' }, parent: 'eris',
    a: 37273, e: 0.0062, i: 78.3, node: 126.2, w: 180.8, M: 0, P: 15.786, radius: 307,
    discovery: { year: 2005, by: 'M. Brown et al. (Keck)' }, surface: { model: 'rock', procedural: 'rock-dark', seed: 1001 },
  },
  {
    id: 'hiiaka', name: { fr: 'Hiʻiaka', en: 'Hiʻiaka' }, parent: 'haumea',
    a: 49880, e: 0.0513, i: 126.356, node: 206.766, w: 154.1, M: 152.8, P: 49.462, radius: 160,
    discovery: { year: 2005, by: 'M. Brown et al. (Keck)' }, surface: { model: 'ice', procedural: 'ice', seed: 1002 },
  },
  {
    id: 'namaka', name: { fr: 'Namaka', en: 'Namaka' }, parent: 'haumea',
    a: 25657, e: 0.249, i: 113.013, node: 205.016, w: 178.5, M: 178.5, P: 18.2783, radius: 85,
    discovery: { year: 2005, by: 'M. Brown et al. (Keck)' }, surface: { model: 'ice', procedural: 'ice', seed: 1003 },
  },
  {
    id: 'mk2', name: { fr: 'MK2', en: 'MK2' }, parent: 'makemake',
    a: 22250, e: 0.01, i: 83, node: 60, w: 0, M: 90, P: 18.023, radius: 80,
    discovery: { year: 2016, by: 'A. Parker et al. (Hubble)' }, surface: { model: 'rock', procedural: 'rock-dark', seed: 1004 },
  },
]
