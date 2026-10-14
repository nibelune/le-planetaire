import { SAFE } from './common'

export const RINGS_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uInner;
uniform float uOuter;
varying vec3 vWorldPos;
varying float vR;
varying vec2 vLocal;
void main() {
  vLocal = position.xy;
  vR = (length(position.xy) - uInner) / (uOuter - uInner);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
  #include <logdepthbuf_vertex>
}
`

export const RINGS_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
${SAFE}
uniform sampler2D uMap;
uniform vec3 uSunPos;
uniform vec3 uCenter;
uniform vec3 uNormal;
uniform float uPlanetRadius;
uniform float uPlanetFlattening;
uniform float uLight;
uniform float uBrightness;
uniform float uArcs;
uniform float uArcR0;
uniform float uArcR1;
uniform float uTime;
uniform float uFade;
varying vec3 vWorldPos;
varying float vR;
varying vec2 vLocal;

void main() {
  #include <logdepthbuf_fragment>
  if (vR < 0.0 || vR > 1.0) discard;
  vec4 t = texture2D(uMap, vec2(vR, 0.5));
  float alpha = t.a;
  if (uArcs > 0.5 && vR > uArcR0 && vR < uArcR1) {
    // arcs de l'anneau Adams (Liberté, Égalité, Fraternité, Courage)
    float ang = atan(vLocal.y, vLocal.x) + uTime;
    // centres (rad) et demi-largeurs des arcs Courage, Liberté, Égalité, Fraternité
    vec4 centers = vec4(0.00, 0.12, 0.26, 0.42);
    vec4 halfW = vec4(0.012, 0.035, 0.03, 0.07);
    float arc = 0.0;
    for (int k = 0; k < 4; k++) {
      float d = abs(mod(ang - centers[k] + 3.14159265, 6.2831853) - 3.14159265);
      arc = max(arc, 1.0 - smoothstep(halfW[k] * 0.6, halfW[k], d));
    }
    alpha *= 1.0 + 9.0 * arc;
  }
  if (alpha < 0.003) discard;
  vec3 L = normalize(uSunPos - vWorldPos);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float sunSide = dot(uNormal, L);
  float viewSide = dot(uNormal, V);
  float mu0 = abs(sunSide);
  float mu = abs(viewSide);
  // face éclairée : Lommel-Seeliger ; face sombre : lumière transmise
  float lit = sign(sunSide) == sign(viewSide) ? 1.0 : 0.0;
  float reflectTerm = mu0 / (mu0 + mu + 1e-3) * 2.0;
  float transmit = (1.0 - alpha) * alpha * 3.0 * mu0 / (mu + 0.05);
  float forward = pow(max(dot(-V, L), 0.0), 8.0) * 1.5;
  float bright = mix(transmit * 0.6 + forward * alpha, reflectTerm, lit);
  bright *= smoothstep(0.0, 0.02, mu0) * 0.85 + 0.15 * lit;

  // ombre de la planète (sphère aplatie approchée)
  vec3 P = vWorldPos - uCenter;
  float ndotP = dot(P, uNormal);
  vec3 Ps = P - uNormal * ndotP * uPlanetFlattening;
  vec3 Ls = normalize(L - uNormal * dot(L, uNormal) * uPlanetFlattening);
  float b = dot(Ps, Ls);
  float c = dot(Ps, Ps) - uPlanetRadius * uPlanetRadius;
  float disc = b * b - c;
  float shadow = 1.0;
  if (b < 0.0 && disc > 0.0) {
    float closest = sqrt(max(dot(Ps, Ps) - b * b, 0.0));
    shadow = smoothstep(uPlanetRadius * 0.985, uPlanetRadius * 1.01, closest);
  }
  vec3 col = t.rgb * bright * shadow * uLight * uBrightness;
  gl_FragColor = vec4(safeColor(col), clamp(alpha, 0.0, 1.0) * uFade);
}
`
