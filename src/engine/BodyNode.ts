import { Quaternion, Vector3 } from 'three'
import type { BodyDef } from '../data/types'
import type { BodyView } from '../objects/BodyView'
import type { CometView } from '../objects/CometView'
import type { LanderView } from '../objects/LanderView'
import type { MinorMoons } from '../objects/MinorMoons'
import type { OrbitTrack } from '../objects/OrbitTrack'
import type { SatelliteView } from '../objects/SatelliteView'
import type { SpacecraftView } from '../objects/SpacecraftView'
import type { SunView } from '../objects/SunView'

/** Nœud de simulation d'un corps (état double précision + liens vers ses vues). */
export class BodyNode {
  readonly children: BodyNode[] = []
  /** position relative au parent (km, axes scène) */
  readonly rel = new Vector3()
  /** position héliocentrique (km) */
  readonly helio = new Vector3()
  /** position affichée absolue (u, Soleil à l'origine) */
  readonly display = new Vector3()
  /** vitesse (km/j) : héliocentrique pour les comètes, géocentrique pour les satellites artificiels */
  readonly vel = new Vector3()
  readonly quat = new Quaternion()
  valid = true
  baseRadius = 0
  displayRadius = 0
  /** visibilité (0..1) */
  fade = 1
  /** système local utilisé pour la compression (parent planétaire des satellites) */
  system: string | null = null
  /** position écran (pixels CSS) */
  sx = 0
  sy = 0
  sr = 0
  depth = 0
  camDist = 1
  onScreen = false
  /** devant la caméra (même si le centre est hors cadre) */
  inFront = false
  /** globe opaque pouvant masquer ce qui est derrière lui */
  occluder = false
  /** part masquée par le disque d'un corps plus proche (0 = visible, 1 = caché) */
  occlusion = 0
  /** caché (occlusion > 0,5) */
  occluded = false
  /** engins posés : au-dessus de l'horizon vu de la caméra (0 → 1, en fondu près du limbe) */
  horizon = 1
  pxPerUnit = 1
  view?: BodyView
  sun?: SunView
  orbit?: OrbitTrack
  comet?: CometView
  craft?: SpacecraftView
  sat?: SatelliteView
  lander?: LanderView
  minor?: { group: MinorMoons; index: number }
  /** petite lune : globe détaillé voulu (assez grande à l'écran) */
  detailWanted = false
  /** petite lune : part du globe détaillé dans le fondu avec le rendu en série (0 → 1) */
  detail = 0

  constructor(
    readonly def: BodyDef,
    readonly parent: BodyNode | null,
  ) {}

  get id(): string {
    return this.def.id
  }
  get kind() {
    return this.def.kind
  }
}
