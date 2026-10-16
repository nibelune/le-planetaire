/**
 * Fichiers attendus au démarrage, partagés par le moteur et par la configuration de Vite (qui en additionne les
 * tailles pour répartir la barre de chargement entre le code et les données).
 */

/** Cartes chargées en 2k dès le démarrage : visibles d'emblée (ciel, Soleil) ou minuscules (anneaux). */
export const EAGER_TEXTURES = new Set(['sun', 'milkyway', 'saturn_ring'])

export interface BootManifestEntry {
  thumb?: string
  lo?: string
  hi?: string
}

/** Fichier chargé au démarrage pour une carte : sa vignette, ou sa carte 2k pour les cartes chargées d'emblée. */
export function bootTextureUrl(id: string, e: BootManifestEntry): string | undefined {
  const thumb = !EAGER_TEXTURES.has(id) && e.thumb
  return thumb ? e.thumb : (e.lo ?? e.hi)
}

/** Données attendues au démarrage, relatives à la base : le catalogue d'étoiles (nécessaire au ciel). */
export const BOOT_DATA = { stars: 'data/stars.json' }
