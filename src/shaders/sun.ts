import { NOISE } from './common'

export const SUN_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vObjDir;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec2 vUv;
void main() {
  vUv = uv;
  vObjDir = normalize(position);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
  #include <logdepthbuf_vertex>
}
`

export const SUN_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
${NOISE}
uniform sampler2D uMap;
uniform float uHasMap;
uniform float uTime;
uniform float uDetail;
varying vec3 vObjDir;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec2 vUv;
void main() {
  #include <logdepthbuf_fragment>
  vec3 V = normalize(cameraPosition - vWorldPos);
  float mu = clamp(dot(normalize(vWorldNormal), V), 0.0, 1.0);
  vec3 p = vObjDir;
  float t = uTime * 0.02;
  // granulation (cellules convectives) et supergranulation animées
  float g1 = snoise(p * 70.0 + vec3(t * 3.0, -t * 2.0, t));
  float g2 = snoise(p * 160.0 - vec3(t * 5.0, t * 4.0, -t * 3.0));
  float sg = fbm(p * 8.0 + vec3(t * 0.4), 4);
  float gran = 0.5 + 0.3 * g1 * uDetail + 0.12 * g2 * uDetail + 0.2 * sg;
  float tex = uHasMap > 0.5 ? dot(texture2D(uMap, vUv).rgb, vec3(0.3, 0.55, 0.15)) : 0.6;
  float heat = clamp(0.55 * tex + 0.45 * gran, 0.0, 1.0);
  // palette de corps noir : du rouge-orangé (zones froides, limbe) au jaune-blanc
  vec3 cool = vec3(1.0, 0.36, 0.06);
  vec3 mid = vec3(1.0, 0.62, 0.18);
  vec3 hot = vec3(1.0, 0.86, 0.52);
  vec3 col = mix(cool, mid, smoothstep(0.15, 0.55, heat));
  col = mix(col, hot, smoothstep(0.55, 0.95, heat));
  // assombrissement centre-bord (Eddington) et rougissement au limbe
  float limb = 0.36 + 0.64 * pow(mu, 0.55);
  col *= limb;
  col = mix(col * vec3(1.0, 0.55, 0.3), col, smoothstep(0.0, 0.5, mu));
  // facules brillantes près du bord
  col += vec3(1.0, 0.7, 0.35) * smoothstep(0.6, 0.95, sg + 0.35) * pow(1.0 - mu, 1.5) * 0.35;
  gl_FragColor = vec4(col * 1.3, 1.0);
}
`

/**
 * Couronne : billboard additif, animée en temps réel (indépendamment de la vitesse de la simulation) — grands jets
 * qui se déforment et dérivent lentement, filaments radiaux qui scintillent, nœuds de matière emportés vers
 * l'extérieur par le vent solaire, et de temps à autre une éjection de masse coronale qui s'élève du limbe.
 */
export const CORONA_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vP;
uniform float uScale;
void main() {
  vP = position.xy;
  vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  mv.xy += position.xy * uScale;
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}
`

export const CORONA_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
${NOISE}
uniform float uTime;
uniform float uScale;
uniform float uRadius;
uniform float uIntensity;
varying vec2 vP;
/** Durée (s) d'un cycle d'éruption ; une éruption sur trois environ est sautée. */
const float CME_PERIOD = 26.0;
void main() {
  #include <logdepthbuf_fragment>
  // couronne invisible de loin (le halo prend le relais) : rien à calculer
  if (uIntensity <= 0.001) discard;
  float rr = length(vP);
  if (rr > 1.0) discard;
  // vP en unités de « uScale » ; ramené en rayons solaires
  float r = rr * uScale / uRadius;
  if (r < 0.98) discard;
  // direction unitaire plutôt qu'angle : pas de couture dans les bruits
  vec2 d = vP / rr;
  float t = uTime;
  float k = r - 1.0;
  float lr = log(r);

  // structure angulaire qui évolue : la direction est tordue par un bruit qui dérive lentement
  float w = snoise(vec3(d * 1.3, t * 0.025)) * 0.35;
  vec2 dw = vec2(cos(w) * d.x - sin(w) * d.y, sin(w) * d.x + cos(w) * d.y);
  // grands jets : quelques secteurs plus brillants, qui naissent, s'élargissent et s'éteignent
  float streamer = smoothstep(-0.15, 0.55, fbm(vec3(dw * 2.2, t * 0.018), 3));
  // filaments fins, radiaux, qui scintillent doucement
  float fil = 0.5 + 0.5 * snoise(vec3(dw * 16.0, t * 0.06 + lr * 0.6));
  fil *= fil;
  // vent solaire : des nœuds de matière remontent le long des jets, de plus en plus vite en s'éloignant
  float flow = 0.5 + 0.5 * fbm(vec3(dw * 6.0, lr * 3.5 - t * 0.22), 3);

  float inner = exp(-k * 8.0) * (0.85 + 0.3 * fil);
  float outer = exp(-k * 2.2) * streamer * (0.35 + 0.9 * flow) * (0.55 + 0.7 * fil);
  float glow = 1.0 / (1.0 + k * k * 60.0);

  // éjection de masse coronale : une bulle claire s'élève d'un point du limbe, s'élargit et se dissipe
  float cycle = floor(t / CME_PERIOD);
  float p = fract(t / CME_PERIOD);
  vec2 h = fract(sin(vec2(cycle * 12.9898, cycle * 78.233)) * 43758.5453);
  vec2 ed = vec2(cos(h.x * 6.2831853), sin(h.x * 6.2831853));
  float ang = acos(clamp(dot(d, ed), -1.0, 1.0));
  float front = 1.0 + p * 4.5;
  float cme = exp(-pow((r - front) / (0.12 + 0.25 * p), 2.0)) * exp(-pow(ang / (0.25 + 0.3 * p), 2.0));
  cme *= smoothstep(0.0, 0.08, p) * (1.0 - p) * (1.0 - p) * step(0.35, h.y);
  // de la matière, pas une bulle lisse : la texture filamenteuse du vent solaire
  cme *= (0.25 + 0.9 * flow) * (0.6 + 0.6 * fil);

  float edge = 1.0 - smoothstep(0.6, 1.0, rr);
  vec3 col = vec3(1.0, 0.78, 0.45) * inner * 1.4
    + vec3(1.0, 0.9, 0.75) * outer * 0.24
    + vec3(1.0, 0.6, 0.25) * glow * 0.35
    + vec3(1.0, 0.88, 0.7) * cme * 0.28;
  col *= edge * uIntensity * smoothstep(0.98, 1.02, r);
  gl_FragColor = vec4(col, 1.0);
}
`

/**
 * Halo de chaleur, sur le billboard SPRITE_VERT (taille minimale en pixels) : le Soleil reste une étoile éclatante vu
 * de Neptune, et son halo vit — respiration lente, rayons qui évoluent, ondes de chaleur qui s'éloignent du disque ;
 * blanc chaud près du disque, orangé vers le bord.
 */
export const GLOW_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
${NOISE}
uniform float uIntensity;
uniform float uTime;
uniform float uRadius;
varying vec2 vP;
varying float vScale;
void main() {
  #include <logdepthbuf_fragment>
  float r = length(vP);
  if (r > 1.0) discard;
  // distance au centre en rayons solaires, et au-delà du disque
  float rs = r * vScale / max(uRadius, 1e-9);
  float k = max(rs - 1.0, 0.0);
  vec2 d = vP / max(r, 1e-4);
  float t = uTime;
  // respiration : deux battements lents, incommensurables
  float breath = 1.0 + 0.06 * sin(t * 0.7) + 0.04 * sin(t * 1.73 + 1.3);
  // rayons qui évoluent lentement, et ondes de chaleur qui s'éloignent du disque
  float rays = smoothstep(0.25, 0.8, 0.5 + 0.5 * fbm(vec3(d * 2.4, t * 0.18), 3));
  float fine = 0.5 + 0.5 * snoise(vec3(d * 8.0, t * 0.35 - rs * 0.4));
  float waves = 0.5 + 0.5 * sin(rs * 5.0 - t * 1.4);
  float core = exp(-k * 2.6);
  float aura = exp(-k * 0.9) * (0.2 + 0.8 * rays) * (0.65 + 0.35 * fine) * (0.75 + 0.25 * waves);
  float g = (core * 1.0 + aura * 0.65) * breath;
  vec3 col = mix(vec3(1.0, 0.5, 0.2), vec3(1.0, 0.86, 0.62), core);
  g *= smoothstep(1.0, 0.55, r);
  gl_FragColor = vec4(col * g * uIntensity, 1.0);
}
`
