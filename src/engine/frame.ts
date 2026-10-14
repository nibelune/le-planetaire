import type { PerspectiveCamera, Vector3 } from 'three'
import type { BodyNode } from './BodyNode'
import type { LayerWeights } from './layers'
import type { ScaleModel } from './ScaleModel'

/** Contexte d'une image, partagé par les étapes de mise à jour des vues. */
export interface FrameContext {
  camera: PerspectiveCamera
  /** origine flottante (u) : les objets three.js sont placés relativement à elle */
  origin: Vector3
  viewport: { w: number; h: number }
  layers: LayerWeights
  scale: ScaleModel
  /** horloge réelle (s) */
  time: number
  /** durée de l'image (s, horloge réelle) : animations de l'interface dans la scène (fondus de mise en évidence) */
  dt: number
  /** date simulée (JD, TT) */
  jd: number
  /** densité de pixels effective du rendu : épaisseurs des lignes en pixels physiques */
  pixelRatio: number
  sunNode: BodyNode
  focus: BodyNode | undefined
  focusId: string
  selectedId: string | null
  hoveredId: string | null
}
