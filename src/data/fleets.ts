import type { Localized } from './types'

export interface FleetDef {
  id: string
  name: Localized
  /** opérateur et usage (infobulle) */
  note: Localized
  color: string
  group: 'internet' | 'navigation' | 'other'
  /** petite flotte : ses orbites peuvent être tracées */
  small?: boolean
}

/**
 * Flottes du nuage de satellites, dans l'ordre de scripts/build-data.mjs (identifiants de satellites.json).
 * Couleurs distinctes au sein de chaque famille d'orbites (basse : internet ; moyenne : navigation).
 */
export const FLEETS: FleetDef[] = [
  { id: 'starlink', name: { fr: 'Starlink', en: 'Starlink' }, note: { fr: 'SpaceX · internet en orbite basse', en: 'SpaceX · low-orbit internet' }, color: '#a8c8f0', group: 'internet' },
  { id: 'oneweb', name: { fr: 'OneWeb', en: 'OneWeb' }, note: { fr: 'Eutelsat · internet, orbite de 1 200 km', en: 'Eutelsat · internet, 1,200 km orbit' }, color: '#5fd3b5', group: 'internet' },
  { id: 'kuiper', name: { fr: 'Kuiper', en: 'Kuiper' }, note: { fr: 'Amazon · internet en orbite basse', en: 'Amazon · low-orbit internet' }, color: '#ffa94d', group: 'internet' },
  { id: 'qianfan', name: { fr: 'Qianfan', en: 'Qianfan' }, note: { fr: 'Shanghai Spacecom (Chine) · internet', en: 'Shanghai Spacecom (China) · internet' }, color: '#ff5f7e', group: 'internet' },
  { id: 'guowang', name: { fr: 'Guowang', en: 'Guowang' }, note: { fr: 'China SatNet · internet', en: 'China SatNet · internet' }, color: '#f08ad6', group: 'internet' },
  { id: 'gps', name: { fr: 'GPS', en: 'GPS' }, note: { fr: 'U.S. Space Force · navigation, 20 200 km', en: 'U.S. Space Force · navigation, 20,200 km' }, color: '#ffe066', group: 'navigation', small: true },
  { id: 'galileo', name: { fr: 'Galileo', en: 'Galileo' }, note: { fr: 'Union européenne · navigation, 23 222 km', en: 'European Union · navigation, 23,222 km' }, color: '#4d8dff', group: 'navigation', small: true },
  { id: 'glonass', name: { fr: 'GLONASS', en: 'GLONASS' }, note: { fr: 'Roscosmos · navigation, 19 100 km', en: 'Roscosmos · navigation, 19,100 km' }, color: '#c77dff', group: 'navigation', small: true },
  { id: 'beidou', name: { fr: 'BeiDou', en: 'BeiDou' }, note: { fr: 'Chine · navigation (orbites moyennes et géosynchrones)', en: 'China · navigation (medium and geosynchronous orbits)' }, color: '#ff6b6b', group: 'navigation', small: true },
  { id: 'iridium', name: { fr: 'Iridium', en: 'Iridium' }, note: { fr: 'Téléphonie satellitaire, 6 plans polaires à 780 km', en: 'Satellite phones, 6 polar planes at 780 km' }, color: '#9be36b', group: 'other', small: true },
  { id: 'globalstar', name: { fr: 'Globalstar', en: 'Globalstar' }, note: { fr: 'Téléphonie et messagerie satellitaires', en: 'Satellite phones and messaging' }, color: '#d9f06b', group: 'other', small: true },
  { id: 'planet', name: { fr: 'Planet', en: 'Planet' }, note: { fr: 'Planet Labs · imagerie quotidienne de la Terre', en: 'Planet Labs · daily Earth imaging' }, color: '#f2efe6', group: 'other', small: true },
  { id: 'geo', name: { fr: 'Géostationnaires', en: 'Geostationary' }, note: { fr: 'Télécommunications et météo, à 35 786 km', en: 'Telecoms and weather, 35,786 km up' }, color: '#ff9f6b', group: 'other' },
  { id: 'others', name: { fr: 'Autres', en: 'Others' }, note: { fr: 'Observation, science, défense, démonstrateurs…', en: 'Observation, science, defence, demonstrators…' }, color: '#8792a8', group: 'other' },
]

export const FLEET_BY_ID: Map<string, FleetDef> = new Map(FLEETS.map((f) => [f.id, f]))
