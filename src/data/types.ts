import type { Orbit } from '../astro/kepler'
import type { Matrix3 } from 'three'

export type Lang = 'fr' | 'en'
export type Localized = { fr: string; en: string }

export type BodyKind = 'star' | 'planet' | 'dwarf' | 'moon' | 'asteroid' | 'kbo' | 'comet' | 'spacecraft' | 'satellite' | 'lander' | 'region'

/** rôle d'un satellite artificiel */
export type SatelliteRole = 'station' | 'telescope' | 'observation' | 'weather' | 'navigation'

/** engin posé sur un astre (Mars) */
export type LanderRole = 'rover' | 'lander' | 'helicopter'

export type AePlanet = 'Mercury' | 'Venus' | 'Earth' | 'Mars' | 'Jupiter' | 'Saturn' | 'Uranus' | 'Neptune' | 'Pluto'

export type EphemSource =
  | { type: 'sun' }
  | { type: 'ae-planet'; body: AePlanet }
  | { type: 'ae-moon' }
  | { type: 'ae-jupiter-moon'; index: 0 | 1 | 2 | 3 }
  /** Orbite képlérienne relative au parent ; `frame` : plan de référence → axes de la scène */
  | { type: 'kepler'; orbit: Orbit; frame: Matrix3 }
  | { type: 'spacecraft'; id: string }
  /** Engin posé à la surface du parent `body` (position selon la date : voir astro/surface.ts) */
  | { type: 'surface'; id: string; body: BodyDef }
  /** Région de l'espace centrée sur le Soleil (frontières de l'héliosphère : astro/heliosphere.ts) */
  | { type: 'region' }

export type RotationSource =
  | { type: 'ae'; body: AePlanet | 'Sun' | 'Moon' }
  /** IAU : pôle (deg) et méridien W = W0 + Wd·d (deg, d = jours depuis J2000) */
  | { type: 'iau'; ra: number; dec: number; W0: number; Wd: number }
  /** Verrouillage gravitationnel sur le parent (méridien 0 face au parent) */
  | { type: 'synchronous' }
  | { type: 'none' }

export type ProceduralPreset =
  | 'rock' // gris cratérisé
  | 'rock-dark' // carboné sombre
  | 'rock-red' // rougeâtre (Amalthée, objets de Kuiper)
  | 'ice' // glace brillante cratérisée
  | 'ice-dirty' // glace grisâtre
  | 'sponge' // Hypérion
  | 'nucleus' // noyau cométaire

export interface SurfaceDef {
  /** identifiant de texture du manifeste */
  map?: string
  procedural?: ProceduralPreset
  /** teinte multiplicative / couleur de base procédurale */
  tint?: [number, number, number]
  /** intensité du relief dérivé de l'albédo */
  bump?: number
  /** modèle d'éclairage */
  model: 'rock' | 'gas' | 'ice' | 'cloud'
  /** décalage de longitude de la carte (fraction de tour) */
  lonOffset?: number
  /** forme irrégulière (patatoïde) */
  shape?: 'sphere' | 'potato' | 'contact-binary'
  seed?: number
  /** régions de la carte jamais observées (comblées par son auteur) : montrées pour ce qu'elles sont */
  coverage?: CoverageDef
}

/**
 * Couverture d'une carte (Pluton, Charon : hémisphère sud dans la nuit polaire lors du survol de New Horizons) : les
 * zones jamais observées sont dessinées d'un ton neutre, hachurées, et la fiche dit pourquoi.
 */
export interface CoverageDef {
  /** masque aligné sur la carte (chemin sous public/, 1 = observé), produit par scripts/coverage-masks.py */
  mask: string
  /** ton neutre des zones inconnues : albédo moyen (linéaire) de la partie observée */
  tone: [number, number, number]
  /** note de la fiche, légende des hachures */
  note: Localized
}

export interface AtmosphereDef {
  /** coefficients de diffusion Rayleigh relatifs (RGB) */
  rayleigh: [number, number, number]
  mie: number
  mieG: number
  /** épaisseur de la coquille, en fraction du rayon */
  thickness: number
  /** intensité globale */
  intensity: number
  /**
   * atténuation (0 à 1) du liseré une fois résolu à l'écran (vue rapprochée) : son éclat, exagéré pour rester
   * visible de loin, saturerait en une bande blanche au-dessus de l'horizon
   */
  closeDim?: number
  /** teinte de brume ajoutée au disque (Titan, Vénus) */
  haze?: [number, number, number]
  hazeStrength?: number
}

export interface RingBand {
  /** rayon intérieur / extérieur (km) */
  r0: number
  r1: number
  opacity: number
  color: [number, number, number]
}

export interface RingDef {
  inner: number
  outer: number
  /** texture radiale (manifeste) — sinon bandes procédurales */
  map?: string
  bands?: RingBand[]
  /** arcs (Neptune / Adams) : modulation angulaire */
  arcs?: boolean
  brightness: number
}

export interface BodyInfo {
  massKg?: number
  gravity?: number
  escapeKmS?: number
  /** période de rotation sidérale (heures, négative = rétrograde) */
  rotationH?: number
  /** période orbitale (jours) */
  orbitalPeriodD?: number
  /** demi-grand axe (km) */
  semiMajorKm?: number
  eccentricity?: number
  inclinationDeg?: number
  axialTiltDeg?: number
  /** température moyenne (K) */
  tempK?: number
  tempRangeK?: [number, number]
  density?: number
  atmosphere?: [string, number][]
  pressureBar?: number
  discovery?: { year?: number | string; by?: string }
  /** pour les sondes */
  launch?: string
  agency?: string
}

export interface BodyDef {
  id: string
  kind: BodyKind
  name: Localized
  parent: string | null
  /** rayon moyen (km) */
  radiusKm: number
  /** demi-axes (km) : équatorial x, polaire y, équatorial z (repère du corps) */
  radii?: [number, number, number]
  /** rendu complet (mesh dédié) vs instance légère */
  major: boolean
  /** priorité d'étiquette (0 = la plus haute) */
  priority: number
  color: string
  ephem: EphemSource
  rotation: RotationSource
  surface: SurfaceDef
  atmosphere?: AtmosphereDef
  rings?: RingDef
  info: BodyInfo
  /** groupe dynamique (satellites) */
  group?: string
  retrograde?: boolean
  /** nombre de satellites connus (calculé) */
  moonCount?: number
  /** liste d'identifiants enfants (calculée) */
  children?: string[]
  /** comètes : activité relative */
  activity?: number
  /** désignation officielle */
  designation?: string
  /** rayon estimé (petits satellites non mesurés) */
  radiusEstimated?: boolean
  /** satellites artificiels : rôle et période de validité des éléments (JD) */
  role?: SatelliteRole
  /** engins posés : rôle ; validFrom = arrivée sur le sol, validUntil inutilisé (l'engin y reste) */
  landerRole?: LanderRole
  validFrom?: number
  validUntil?: number
  /** satellites artificiels en orbite (identifiants, pour la Terre) */
  artificial?: string[]
  /** engins posés à la surface (identifiants, pour Mars) */
  landed?: string[]
  /** sondes tracées dans l'échelle locale d'un astre (James Webb : la Terre) */
  anchor?: string
}
