import { AdditiveBlending, Color, Mesh, PlaneGeometry, ShaderMaterial, type Vector2 } from 'three'
import { COMA_FRAG } from '../shaders/comet'
import { SPRITE_VERT } from '../shaders/common'

/**
 * Point lumineux tourné vers la caméra, d'une taille minimale à l'écran : représente de loin
 * les objets trop petits pour être vus (sondes, satellites artificiels), relayé de près par leur modèle 3D.
 */
export function createMarker(color: string, resolution: Vector2, opts: { gain: number; minPx: number; intensity?: number }): Mesh<PlaneGeometry, ShaderMaterial> {
  const marker = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      vertexShader: SPRITE_VERT,
      fragmentShader: COMA_FRAG,
      uniforms: {
        uScale: { value: 1e-6 },
        uMinPx: { value: opts.minPx },
        uResolution: { value: resolution },
        uColor: { value: new Color(color).multiplyScalar(opts.gain) },
        uIntensity: { value: opts.intensity ?? 1 },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  )
  marker.frustumCulled = false
  marker.renderOrder = 8
  return marker
}
