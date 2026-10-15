/** Calques d'affichage (état demandé par l'interface). */
export interface Layers {
  orbits: boolean
  /** traînées lumineuses derrière les corps en mouvement */
  trails: boolean
  labels: boolean
  moons: boolean
  minorMoons: boolean
  /** ceinture principale, Hildas et troyens de Jupiter */
  belts: boolean
  kuiper: boolean
  comets: boolean
  spacecraft: boolean
  dwarfs: boolean
  /** satellites artificiels remarquables */
  satellites: boolean
  /** nuage de tous les satellites actifs */
  satcloud: boolean
  /** engins posés sur Mars : rovers, atterrisseurs, hélicoptère */
  landers: boolean
  /** frontières de l'héliosphère (choc terminal, héliopause) */
  heliosphere: boolean
  /** figures et noms des principales constellations */
  constellations: boolean
  /** noms des étoiles les plus brillantes */
  starNames: boolean
}

/** Poids animés des calques (0 → 1) : les bascules se font en fondu. */
export type LayerWeights = { [K in keyof Layers]: number }
