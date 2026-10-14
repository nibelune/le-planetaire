import type { Localized, SatelliteRole } from './types'

export interface SatelliteMeta {
  id: string
  norad: number
  name: Localized
  role: SatelliteRole
  agency: string
  launch: string
  color: string
  massKg: number
  /** rayon englobant réel du modèle 3D (m), panneaux compris */
  radiusM: number
  /** rayon de cadrage (m) : corps principal */
  frameM: number
  /** attitude : pointé vers la Terre (repère orbital local) ou fixe dans l'espace (télescopes) */
  attitude: 'lvlh' | 'inertial'
}

const C = {
  station: '#f3e3bd',
  telescope: '#b9c6ff',
  observation: '#9fdcb4',
  weather: '#86d3ee',
  navigation: '#f0c47a',
}

/** Satellites remarquables (éléments orbitaux CelesTrak, voir scripts/build-data.mjs). */
export const SATELLITES: SatelliteMeta[] = [
  { id: 'iss', norad: 25544, name: { fr: 'ISS', en: 'ISS' }, role: 'station', agency: 'NASA · Roscosmos · ESA · JAXA · ASC', launch: '1998-11-20', color: C.station, massKg: 420000, radiusM: 66, frameM: 46, attitude: 'lvlh' },
  { id: 'tiangong', norad: 48274, name: { fr: 'Tiangong', en: 'Tiangong' }, role: 'station', agency: 'CMSA (Chine)', launch: '2021-04-29', color: C.station, massKg: 66000, radiusM: 35, frameM: 22, attitude: 'lvlh' },
  { id: 'hubble', norad: 20580, name: { fr: 'Hubble', en: 'Hubble' }, role: 'telescope', agency: 'NASA · ESA', launch: '1990-04-24', color: C.telescope, massKg: 11110, radiusM: 10, frameM: 7.2, attitude: 'inertial' },
  { id: 'chandra', norad: 25867, name: { fr: 'Chandra', en: 'Chandra' }, role: 'telescope', agency: 'NASA', launch: '1999-07-23', color: C.telescope, massKg: 4790, radiusM: 11.5, frameM: 8, attitude: 'inertial' },
  { id: 'tess', norad: 43435, name: { fr: 'TESS', en: 'TESS' }, role: 'telescope', agency: 'NASA · MIT', launch: '2018-04-18', color: C.telescope, massKg: 362, radiusM: 2.6, frameM: 1.8, attitude: 'inertial' },
  { id: 'terra', norad: 25994, name: { fr: 'Terra', en: 'Terra' }, role: 'observation', agency: 'NASA', launch: '1999-12-18', color: C.observation, massKg: 4864, radiusM: 9.7, frameM: 6.5, attitude: 'lvlh' },
  { id: 'landsat9', norad: 49260, name: { fr: 'Landsat 9', en: 'Landsat 9' }, role: 'observation', agency: 'NASA · USGS', launch: '2021-09-27', color: C.observation, massKg: 2711, radiusM: 7.5, frameM: 5, attitude: 'lvlh' },
  { id: 'sentinel2a', norad: 40697, name: { fr: 'Sentinel-2A', en: 'Sentinel-2A' }, role: 'observation', agency: 'ESA · Copernicus', launch: '2015-06-23', color: C.observation, massKg: 1140, radiusM: 6.2, frameM: 4.2, attitude: 'lvlh' },
  { id: 'goes19', norad: 60133, name: { fr: 'GOES-19', en: 'GOES-19' }, role: 'weather', agency: 'NOAA · NASA', launch: '2024-06-25', color: C.weather, massKg: 5192, radiusM: 11.3, frameM: 7.5, attitude: 'lvlh' },
  { id: 'meteosat12', norad: 54743, name: { fr: 'Meteosat-12', en: 'Meteosat-12' }, role: 'weather', agency: 'EUMETSAT · ESA', launch: '2022-12-13', color: C.weather, massKg: 3800, radiusM: 8.8, frameM: 6, attitude: 'lvlh' },
  { id: 'gps3', norad: 43873, name: { fr: 'GPS III « Vespucci »', en: 'GPS III “Vespucci”' }, role: 'navigation', agency: 'U.S. Space Force', launch: '2018-12-23', color: C.navigation, massKg: 3880, radiusM: 7.3, frameM: 5, attitude: 'lvlh' },
  { id: 'gsat0101', norad: 37846, name: { fr: 'Galileo « Thijs »', en: 'Galileo “Thijs”' }, role: 'navigation', agency: 'ESA · Union européenne', launch: '2011-10-21', color: C.navigation, massKg: 700, radiusM: 6.7, frameM: 4.6, attitude: 'lvlh' },
]
