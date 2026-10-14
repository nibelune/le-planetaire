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

/** Couronne : billboard additif avec jets polaires animés. */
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
void main() {
  #include <logdepthbuf_fragment>
  // vP en unités de « uScale » ; ramené en rayons solaires
  float r = length(vP) * uScale / uRadius;
  if (r < 0.98) discard;
  float a = atan(vP.y, vP.x);
  float t = uTime * 0.015;
  float streak = fbm(vec3(cos(a) * 2.2, sin(a) * 2.2, r * 0.35 - t), 5);
  float rays = 0.55 + 0.45 * snoise(vec3(cos(a) * 6.0, sin(a) * 6.0, t * 0.5));
  float k = (r - 1.0);
  float inner = exp(-k * 9.0);
  float outer = exp(-k * 2.6) * smoothstep(0.1, 0.9, streak) * rays;
  float glow = 1.0 / (1.0 + k * k * 60.0);
  float edge = 1.0 - smoothstep(0.6, 1.0, length(vP));
  vec3 col = vec3(1.0, 0.78, 0.45) * inner * 1.4 + vec3(1.0, 0.9, 0.75) * outer * 0.22 + vec3(1.0, 0.6, 0.25) * glow * 0.35;
  col *= edge * uIntensity * smoothstep(0.98, 1.02, r);
  gl_FragColor = vec4(col, 1.0);
}
`

/** Halo lointain (le Soleil reste une étoile éclatante vu de Neptune). */
export const GLOW_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uIntensity;
uniform vec3 uColor;
varying vec2 vP;
void main() {
  #include <logdepthbuf_fragment>
  float r = length(vP);
  float g = exp(-r * 9.0) * 1.2 + 0.012 / (r * r * 60.0 + 0.012);
  g *= smoothstep(1.0, 0.5, r);
  gl_FragColor = vec4(uColor * g * uIntensity, 1.0);
}
`
