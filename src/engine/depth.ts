import { ShaderChunk } from 'three'

/**
 * Tampon de profondeur logarithmique réétalonné.
 *
 * three.js écrit depth = log2(1 + w) / log2(1 + far). Avec 1 unité de scène = 10⁶ km, un objet de
 * quelques mètres (une sonde) se trouve à w ≈ 10⁻⁸ : log2(1 + w) y est quasi linéaire et la précision
 * s'effondre. En multipliant w par DEPTH_SCALE (w exprimé en mètres) et en reportant le même facteur
 * sur le plan lointain, la précision devient submillimétrique de près sans rien perdre au loin
 * (précision relative ≈ 2·10⁻⁶ jusqu'à 10⁸ u).
 */
export const DEPTH_SCALE = 1e9
/** Plan lointain « physique » (u) : au-delà de la sphère céleste (5·10⁶ u). */
export const FAR_PLANE = 1e8

const ORIGINAL = 'vFragDepth = 1.0 + gl_Position.w;'
if (ShaderChunk.logdepthbuf_vertex.includes(ORIGINAL)) {
  ShaderChunk.logdepthbuf_vertex = ShaderChunk.logdepthbuf_vertex.replace(ORIGINAL, `vFragDepth = 1.0 + gl_Position.w * ${DEPTH_SCALE.toExponential()};`)
}
