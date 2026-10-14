import { NOISE, SAFE } from './common'

export const TAIL_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec2 aTail; // s le long de la queue (0 → 1), angle autour de l'axe
varying vec2 vTail;
varying vec3 vNormalW;
varying vec3 vWorldPos;
void main() {
  vTail = aTail;
  vNormalW = normalize(normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
  #include <logdepthbuf_vertex>
}
`

export const TAIL_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
${NOISE}
${SAFE}
uniform vec3 uColor;
uniform float uIntensity;
uniform float uTime;
uniform float uStreaks;
varying vec2 vTail;
varying vec3 vNormalW;
varying vec3 vWorldPos;
void main() {
  #include <logdepthbuf_fragment>
  vec3 V = normalize(cameraPosition - vWorldPos);
  float facing = abs(dot(normalize(vNormalW), V));
  float s = vTail.x;
  float along = pow(1.0 - s, 2.2) * smoothstep(0.0, 0.05, s);
  float streak = 1.0;
  if (uStreaks > 0.5) {
    float n = snoise(vec3(vTail.y * 3.0, s * 6.0 - uTime * 0.25, uTime * 0.05));
    streak = 0.55 + 0.45 * smoothstep(-0.3, 0.8, n) + 0.3 * pow(max(snoise(vec3(vTail.y * 9.0, s * 2.0 - uTime * 0.4, 1.0)), 0.0), 2.0);
  } else {
    streak = 0.85 + 0.15 * snoise(vec3(vTail.y * 2.0, s * 3.0, uTime * 0.02));
  }
  // profil gaussien à travers la queue (le tube simule un volume), estompage le long de l'axe
  float core = pow(facing, 3.0);
  float a = core * along * streak * uIntensity;
  gl_FragColor = vec4(safeColor(uColor * a), 1.0);
}
`

/** Sprite lumineux générique (coma, halo, marqueurs) — billboard en espace vue. */
export const SPRITE_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uScale;
uniform float uMinPx;
uniform vec2 uResolution;
varying vec2 vP;
void main() {
  vP = position.xy;
  vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  // taille minimale en pixels
  float dist = max(-mv.z, 1e-9);
  float pxPerUnit = uResolution.y / (2.0 * dist / projectionMatrix[1][1]);
  float scale = max(uScale, uMinPx / pxPerUnit);
  mv.xy += position.xy * scale;
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}
`

export const COMA_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
${SAFE}
uniform vec3 uColor;
uniform float uIntensity;
varying vec2 vP;
void main() {
  #include <logdepthbuf_fragment>
  float r = length(vP);
  if (r > 1.0) discard;
  float g = exp(-r * r * 9.0) * 1.2 + exp(-r * 3.5) * 0.35;
  g *= 1.0 - smoothstep(0.7, 1.0, r);
  gl_FragColor = vec4(safeColor(uColor * g * uIntensity), 1.0);
}
`
