import type { Localized } from './types'

export interface CometMeta {
  id: string
  name: Localized
  /** rayon du noyau (km) */
  radiusKm: number
  radii?: [number, number, number]
  /** activité relative (longueur/brillance des queues) */
  activity: number
  color: string
  discovery: { year: number | string; by: string }
}

export const COMETS: CometMeta[] = [
  { id: 'halley', name: { fr: 'Comète de Halley', en: "Halley's Comet" }, radiusKm: 5.5, radii: [7.5, 4, 4], activity: 1.0, color: '#9fc4e8', discovery: { year: '240 av. J.-C.', by: 'Edmond Halley (périodicité, 1705)' } },
  { id: 'encke', name: { fr: 'Comète d’Encke', en: 'Comet Encke' }, radiusKm: 2.4, activity: 0.35, color: '#a8c8d8', discovery: { year: 1786, by: 'Pierre Méchain' } },
  { id: 'churyumov', name: { fr: '67P/Tchourioumov-Guérassimenko', en: '67P/Churyumov–Gerasimenko' }, radiusKm: 2, radii: [2.05, 0.9, 1.65], activity: 0.3, color: '#b0c0cc', discovery: { year: 1969, by: 'K. Tchourioumov, S. Guérassimenko' } },
  { id: 'swift-tuttle', name: { fr: 'Comète Swift-Tuttle', en: 'Comet Swift–Tuttle' }, radiusKm: 13, activity: 0.9, color: '#a4c2e0', discovery: { year: 1862, by: 'L. Swift, H. Tuttle' } },
  { id: 'tempel-tuttle', name: { fr: 'Comète Tempel-Tuttle', en: 'Comet Tempel–Tuttle' }, radiusKm: 1.8, activity: 0.4, color: '#a8c4dc', discovery: { year: 1865, by: 'W. Tempel, H. Tuttle' } },
  { id: 'hale-bopp', name: { fr: 'Comète Hale-Bopp', en: 'Comet Hale–Bopp' }, radiusKm: 30, activity: 2.2, color: '#b8d4f0', discovery: { year: 1995, by: 'A. Hale, T. Bopp' } },
  { id: 'hyakutake', name: { fr: 'Comète Hyakutake', en: 'Comet Hyakutake' }, radiusKm: 2.1, activity: 1.3, color: '#98d0e8', discovery: { year: 1996, by: 'Yuji Hyakutake' } },
  { id: 'neowise', name: { fr: 'Comète NEOWISE', en: 'Comet NEOWISE' }, radiusKm: 2.5, activity: 1.2, color: '#c8d4e8', discovery: { year: 2020, by: 'Télescope spatial NEOWISE' } },
  { id: 'tsuchinshan-atlas', name: { fr: 'Comète Tsuchinshan-ATLAS', en: 'Comet Tsuchinshan–ATLAS' }, radiusKm: 2.5, activity: 1.3, color: '#c0d8f0', discovery: { year: 2023, by: 'Obs. Pourpre (Zijinshan), ATLAS' } },
]
