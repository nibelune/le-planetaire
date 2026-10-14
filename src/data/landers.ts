import type { LanderRole, Localized } from './types'

/**
 * Tracé d'un engin mobile :
 * - nasa : tracé officiel (public/data/rovers.json, voir scripts/build-data.mjs), chargé après le démarrage ;
 * - waypoints : étapes datées [date ISO, latitude, longitude] reliées en ligne droite (tracé simplifié, approché) ;
 * - follow : position d'un autre engin, figée à une date (Ingenuity, qui volait à proximité de Perseverance).
 */
export type LanderTrack = { nasa: true } | { waypoints: [string, number, number][] } | { follow: string; until: string }

export interface LanderMeta {
  id: string
  name: Localized
  role: LanderRole
  /** mission ou désignation (recherche, fiche) */
  mission?: string
  agency: string
  launch: string
  /** atterrissage de la mission (UTC) */
  landing: string
  /** arrivée sur le sol de l'engin lui-même, si elle diffère (rover descendu de son atterrisseur, hélicoptère) */
  deploy?: string
  /** dernier contact (absent : en activité) */
  end?: string
  site: Localized
  /** site d'atterrissage, coordonnées planétocentriques (degrés, longitude est) */
  lat: number
  lon: number
  /** position seulement approchée (site déduit, tracé reconstitué) */
  approx?: boolean
  massKg?: number
  /** distance parcourue en fin de mission (km), pour les tracés simplifiés */
  distanceKm?: number
  color: string
  track?: LanderTrack
}

const C: Record<LanderRole, string> = {
  rover: '#ffcf7e',
  lander: '#9fd2ff',
  helicopter: '#b9f0c8',
}

/** Engins posés sur Mars avec succès, par date d'arrivée. */
export const LANDERS: LanderMeta[] = [
  {
    id: 'mars3',
    name: { fr: 'Mars 3', en: 'Mars 3' },
    role: 'lander',
    agency: 'URSS',
    launch: '1971-05-28',
    landing: '1971-12-02T13:52:00Z',
    end: '1971-12-02',
    site: { fr: 'Cratère Ptolemaeus, Terra Sirenum', en: 'Ptolemaeus crater, Terra Sirenum' },
    lat: -45,
    lon: 202,
    approx: true,
    massKg: 358,
    color: C.lander,
  },
  {
    id: 'viking1',
    name: { fr: 'Viking 1', en: 'Viking 1' },
    role: 'lander',
    agency: 'NASA',
    launch: '1975-08-20',
    landing: '1976-07-20T11:53:06Z',
    end: '1982-11-13',
    site: { fr: 'Chryse Planitia', en: 'Chryse Planitia' },
    lat: 22.27,
    lon: 312.05,
    massKg: 572,
    color: C.lander,
  },
  {
    id: 'viking2',
    name: { fr: 'Viking 2', en: 'Viking 2' },
    role: 'lander',
    agency: 'NASA',
    launch: '1975-09-09',
    landing: '1976-09-03T22:58:20Z',
    end: '1980-04-11',
    site: { fr: 'Utopia Planitia', en: 'Utopia Planitia' },
    lat: 47.64,
    lon: 134.29,
    massKg: 572,
    color: C.lander,
  },
  {
    id: 'pathfinder',
    name: { fr: 'Mars Pathfinder', en: 'Mars Pathfinder' },
    role: 'lander',
    mission: 'Carl Sagan Memorial Station',
    agency: 'NASA',
    launch: '1996-12-04',
    landing: '1997-07-04T16:56:55Z',
    end: '1997-09-27',
    site: { fr: 'Ares Vallis', en: 'Ares Vallis' },
    lat: 19.13,
    lon: 326.78,
    color: C.lander,
  },
  {
    id: 'sojourner',
    name: { fr: 'Sojourner', en: 'Sojourner' },
    role: 'rover',
    mission: 'Mars Pathfinder',
    agency: 'NASA',
    launch: '1996-12-04',
    landing: '1997-07-04T16:56:55Z',
    deploy: '1997-07-06T05:40:00Z',
    end: '1997-09-27',
    site: { fr: 'Ares Vallis', en: 'Ares Vallis' },
    // une centaine de mètres parcourus autour de l'atterrisseur
    lat: 19.1302,
    lon: 326.7803,
    distanceKm: 0.1,
    color: C.rover,
  },
  {
    id: 'spirit',
    name: { fr: 'Spirit', en: 'Spirit' },
    role: 'rover',
    mission: 'MER-A',
    agency: 'NASA',
    launch: '2003-06-10',
    landing: '2004-01-04T04:35:00Z',
    end: '2010-03-22',
    site: { fr: 'Cratère Gusev', en: 'Gusev crater' },
    lat: -14.5684,
    lon: 175.4726,
    distanceKm: 7.73,
    color: C.rover,
    // tracé simplifié : cratère Bonneville, collines Columbia (Husband Hill), Home Plate, ensablement à Troy
    track: {
      waypoints: [
        ['2004-01-04', -14.5684, 175.4726],
        ['2004-03-11', -14.566, 175.475],
        ['2004-06-11', -14.581, 175.508],
        ['2005-08-21', -14.59, 175.517],
        ['2006-02-01', -14.6, 175.51],
        ['2009-05-01', -14.603, 175.506],
      ],
    },
  },
  {
    id: 'opportunity',
    name: { fr: 'Opportunity', en: 'Opportunity' },
    role: 'rover',
    mission: 'MER-B',
    agency: 'NASA',
    launch: '2003-07-07',
    landing: '2004-01-25T05:05:00Z',
    end: '2018-06-10',
    site: { fr: 'Meridiani Planum', en: 'Meridiani Planum' },
    lat: -1.9462,
    lon: 354.4734,
    distanceKm: 45.16,
    color: C.rover,
    // tracé simplifié : Eagle, Endurance, Victoria, puis le rebord ouest d'Endeavour (Cape York, Solander Point,
    // Marathon Valley) jusqu'à Perseverance Valley
    track: {
      waypoints: [
        ['2004-01-25', -1.9462, 354.4734],
        ['2004-06-08', -1.949, 354.487],
        ['2006-09-27', -2.05, 354.505],
        ['2008-08-28', -2.056, 354.515],
        ['2011-08-09', -2.19, 354.606],
        ['2013-08-06', -2.251, 354.584],
        ['2015-07-03', -2.306, 354.582],
        ['2017-05-04', -2.33, 354.588],
        ['2018-06-10', -2.333, 354.595],
      ],
    },
  },
  {
    id: 'phoenix',
    name: { fr: 'Phoenix', en: 'Phoenix' },
    role: 'lander',
    agency: 'NASA',
    launch: '2007-08-04',
    landing: '2008-05-25T23:38:24Z',
    end: '2008-11-02',
    site: { fr: 'Vastitas Borealis', en: 'Vastitas Borealis' },
    lat: 68.2188,
    lon: 234.2508,
    massKg: 350,
    color: C.lander,
  },
  {
    id: 'curiosity',
    name: { fr: 'Curiosity', en: 'Curiosity' },
    role: 'rover',
    mission: 'Mars Science Laboratory',
    agency: 'NASA',
    launch: '2011-11-26',
    landing: '2012-08-06T05:17:57Z',
    site: { fr: 'Cratère Gale, mont Sharp', en: 'Gale crater, Mount Sharp' },
    lat: -4.5895,
    lon: 137.4417,
    massKg: 899,
    color: C.rover,
    track: { nasa: true },
  },
  {
    id: 'insight',
    name: { fr: 'InSight', en: 'InSight' },
    role: 'lander',
    agency: 'NASA',
    launch: '2018-05-05',
    landing: '2018-11-26T19:52:59Z',
    end: '2022-12-15',
    site: { fr: 'Elysium Planitia', en: 'Elysium Planitia' },
    lat: 4.502,
    lon: 135.623,
    massKg: 358,
    color: C.lander,
  },
  {
    id: 'perseverance',
    name: { fr: 'Perseverance', en: 'Perseverance' },
    role: 'rover',
    mission: 'Mars 2020',
    agency: 'NASA',
    launch: '2020-07-30',
    landing: '2021-02-18T20:55:00Z',
    site: { fr: 'Cratère Jezero', en: 'Jezero crater' },
    lat: 18.4447,
    lon: 77.4508,
    massKg: 1025,
    color: C.rover,
    track: { nasa: true },
  },
  {
    id: 'ingenuity',
    name: { fr: 'Ingenuity', en: 'Ingenuity' },
    role: 'helicopter',
    mission: 'Mars 2020',
    agency: 'NASA',
    launch: '2020-07-30',
    landing: '2021-02-18T20:55:00Z',
    deploy: '2021-04-03T12:00:00Z',
    end: '2024-01-25',
    site: { fr: 'Cratère Jezero (Valinor Hills)', en: 'Jezero crater (Valinor Hills)' },
    lat: 18.4447,
    lon: 77.4508,
    approx: true,
    massKg: 1.8,
    color: C.helicopter,
    // aucune position publiée : l'hélicoptère précédait le rover de quelques centaines de mètres,
    // qui l'a photographié à Valinor Hills le 24 février 2024
    track: { follow: 'perseverance', until: '2024-02-24T12:00:00Z' },
  },
  {
    id: 'zhurong',
    name: { fr: 'Zhurong', en: 'Zhurong' },
    role: 'rover',
    mission: 'Tianwen-1',
    agency: 'CNSA (Chine)',
    launch: '2020-07-23',
    landing: '2021-05-14T23:18:00Z',
    deploy: '2021-05-22T02:40:00Z',
    end: '2022-05-20',
    site: { fr: 'Utopia Planitia', en: 'Utopia Planitia' },
    lat: 25.066,
    lon: 109.925,
    massKg: 240,
    distanceKm: 1.921,
    color: C.rover,
    // tracé simplifié : vers le sud, 1,9 km jusqu'à la mise en sommeil
    track: {
      waypoints: [
        ['2021-05-22', 25.066, 109.925],
        ['2022-05-20', 25.037, 109.926],
      ],
    },
  },
]

export const LANDER_BY_ID = new Map(LANDERS.map((l) => [l.id, l]))
