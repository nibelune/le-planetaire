import type { Localized, SatelliteRole } from './types'

export interface SpacecraftMeta {
  id: string
  name: Localized
  agency: string
  launch: string
  color: string
  /** rayon englobant réel du modèle 3D (m), perches et panneaux compris */
  radiusM: number
  /** rayon de cadrage (m) : corps principal, sans les longues perches */
  frameM: number
  /** rôle (observatoires) */
  role?: SatelliteRole
  /**
   * astre de référence de l'affichage : la position est tracée dans l'échelle locale de son système
   * (le James Webb, qui accompagne la Terre autour du point de Lagrange L2, sans être son satellite)
   */
  anchor?: string
}

export const SPACECRAFT: SpacecraftMeta[] = [
  { id: 'voyager1', name: { fr: 'Voyager 1', en: 'Voyager 1' }, agency: 'NASA / JPL', launch: '1977-09-05', color: '#f2c879', radiusM: 13.5, frameM: 3.2 },
  { id: 'voyager2', name: { fr: 'Voyager 2', en: 'Voyager 2' }, agency: 'NASA / JPL', launch: '1977-08-20', color: '#f0b56a', radiusM: 13.5, frameM: 3.2 },
  { id: 'pioneer10', name: { fr: 'Pioneer 10', en: 'Pioneer 10' }, agency: 'NASA / Ames', launch: '1972-03-03', color: '#d9a7e0', radiusM: 6.8, frameM: 2.6 },
  { id: 'pioneer11', name: { fr: 'Pioneer 11', en: 'Pioneer 11' }, agency: 'NASA / Ames', launch: '1973-04-06', color: '#c49be0', radiusM: 6.8, frameM: 2.6 },
  { id: 'galileo', name: { fr: 'Galileo', en: 'Galileo' }, agency: 'NASA / JPL', launch: '1989-10-18', color: '#8fd3b0', radiusM: 11.2, frameM: 4.2 },
  { id: 'cassini', name: { fr: 'Cassini-Huygens', en: 'Cassini–Huygens' }, agency: 'NASA / ESA / ASI', launch: '1997-10-15', color: '#e6c27a', radiusM: 11.2, frameM: 4.5 },
  { id: 'newhorizons', name: { fr: 'New Horizons', en: 'New Horizons' }, agency: 'NASA / APL', launch: '2006-01-19', color: '#9cc6f0', radiusM: 2.7, frameM: 1.9 },
  { id: 'juno', name: { fr: 'Juno', en: 'Juno' }, agency: 'NASA / JPL', launch: '2011-08-05', color: '#f09a7a', radiusM: 10.8, frameM: 8.5 },
  { id: 'parker', name: { fr: 'Parker Solar Probe', en: 'Parker Solar Probe' }, agency: 'NASA / APL', launch: '2018-08-12', color: '#ff9d5c', radiusM: 3.0, frameM: 2.4 },
  { id: 'juice', name: { fr: 'JUICE', en: 'JUICE' }, agency: 'ESA', launch: '2023-04-14', color: '#7fd0e6', radiusM: 13.6, frameM: 9.5 },
  { id: 'clipper', name: { fr: 'Europa Clipper', en: 'Europa Clipper' }, agency: 'NASA / JPL', launch: '2024-10-14', color: '#a0b8ff', radiusM: 15.3, frameM: 11.5 },
  { id: 'jwst', name: { fr: 'James Webb', en: 'James Webb' }, agency: 'NASA · ESA · ASC', launch: '2021-12-25', color: '#f5c46a', radiusM: 11, frameM: 9, role: 'telescope', anchor: 'earth' },
]
