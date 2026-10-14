import { SAFE } from './common'

// Enveloppes de l'héliosphère : voiles translucides, plus lumineux là où on les voit par la tranche
// (bords de la bulle), estompés vers l'extrémité de la queue. Mélange additif, sans écriture de profondeur.

export const HELIO_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute float aFade;
varying vec3 vNormal;
varying vec3 vView;
varying float vFade;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vView = -mv.xyz;
  vFade = aFade;
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}
`

export const HELIO_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
${SAFE}
uniform vec3 uColor;
uniform float uOpacity;
// finesse du liseré (exposant) : plus il est grand, plus le bord est mince
uniform float uRimPow;
varying vec3 vNormal;
varying vec3 vView;
varying float vFade;
void main() {
  #include <logdepthbuf_fragment>
  // normales dégénérées aux pôles de la sphère : protégées (un NaN noircirait l'image via le bloom)
  float nl = length(vNormal);
  float facing = nl > 1e-6 ? abs(dot(vNormal / nl, normalize(vView))) : 1.0;
  // voile très ténu de face, liseré par la tranche
  float rim = pow(1.0 - facing, uRimPow);
  float a = uOpacity * vFade * (0.004 + 0.45 * rim);
  gl_FragColor = vec4(safeColor(uColor * a), 1.0);
}
`
