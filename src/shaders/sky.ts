import { BLACKBODY } from './common'

export const STARS_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
${BLACKBODY}
attribute float aMag;
attribute float aTemp;
uniform float uPixelRatio;
uniform float uBrightness;
uniform float uFov;
varying vec3 vColor;
varying float vCore;
varying float vSize;
void main() {
  // étoiles à l'infini : seule la rotation de la vue compte
  vec3 dir = normalize(position);
  vec4 mv = vec4(mat3(viewMatrix) * dir * 4.0e6, 1.0);
  gl_Position = projectionMatrix * mv;
  float flux = pow(10.0, -0.4 * (aMag - 1.0));
  // grossissement léger quand le champ se resserre
  float zoom = clamp(0.8 / tan(uFov * 0.5), 0.8, 2.0);
  float size = clamp(1.0 + 2.0 * pow(flux, 0.35), 1.0, 5.5) * uPixelRatio * zoom;
  gl_PointSize = size;
  vSize = size;
  vec3 bb = blackbody(aTemp);
  // éclat perçu plutôt que flux (l'œil, comme une photographie du ciel, compresse fortement les écarts) : écarts de
  // magnitude divisés par deux jusqu'à la magnitude 4, par près de cinq au-delà. Les quelque 85 000 étoiles des deux
  // catalogues forment ainsi un ciel étoilé dense, jusqu'aux plus faibles (magnitude 9) en fine poussière, et les plus
  // brillantes dépassent le seuil du bloom : un léger halo, sans éblouir
  float dm = aMag - 1.0;
  float e = dm < 3.0 ? 0.5 * dm : 1.5 + 0.22 * (dm - 3.0);
  vColor = bb / max(max(bb.r, bb.g), 0.2) * uBrightness * min(2.55 * pow(10.0, -0.4 * e), 4.0);
  vCore = clamp(flux, 0.0, 1.0);
  #include <logdepthbuf_vertex>
}
`

export const STARS_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vColor;
varying float vCore;
varying float vSize; // en pixels physiques
void main() {
  #include <logdepthbuf_fragment>
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  // Profil gaussien d'au moins 0,6 pixel physique d'écart type : sur un point de 2 à 4 px, une gaussienne
  // proportionnelle à la taille tomberait entre les pixels et l'étoile perdrait l'essentiel de son éclat
  // (écrans standard, qualité moyenne). L'amplitude compense l'élargissement : l'énergie reste celle du profil
  // de référence (k = 9), donc l'éclat apparent ne change pas là où il était bien échantillonné.
  float k = min(9.0, vSize * vSize / 2.88);
  float g = exp(-r2 * k) * k / (1.0 - exp(-k)) * (1.0 - exp(-9.0)) / 9.0;
  // aigrettes discrètes pour les plus brillantes
  float spikes = (exp(-abs(p.x) * 18.0) * exp(-abs(p.y) * 2.4) + exp(-abs(p.y) * 18.0) * exp(-abs(p.x) * 2.4)) * vCore * 0.35;
  gl_FragColor = vec4(vColor * (g + spikes), 1.0);
}
`

export const MILKYWAY_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vUv;
void main() {
  // les panoramas du ciel, vus de l'intérieur, ont la longitude croissante vers la gauche ;
  // la sphère de three.js enroule ses coordonnées u dans l'autre sens : sans ce retournement, le ciel serait en miroir
  vUv = vec2(1.0 - uv.x, uv.y);
  vec4 mv = vec4(mat3(viewMatrix) * mat3(modelMatrix) * normalize(position) * 5.0e6, 1.0);
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}
`

export const MILKYWAY_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D uMap;
uniform float uBrightness;
uniform float uWarm;
/** renfort des étoiles ponctuelles du panorama, par rapport à sa lueur diffuse */
uniform float uStarBoost;
varying vec2 vUv;
void main() {
  #include <logdepthbuf_fragment>
  // lueur diffuse (niveau de mip plus flou : la bande, ses nuages sombres) et étoiles ponctuelles (ce qui en dépasse) :
  // les étoiles sont renforcées sans que la lueur de la bande n'envahisse le ciel
  vec3 c0 = texture2D(uMap, vUv).rgb;
  vec3 glow = texture2D(uMap, vUv, 3.0).rgb;
  vec3 c = min(glow, c0) + max(c0 - glow, 0.0) * uStarBoost;
  // correction optionnelle d'une dominante bleue (désaturation légère, teinte plus chaude)
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(c, mix(vec3(l), c, 0.7) * vec3(1.06, 1.0, 0.9), uWarm);
  c *= uBrightness;
  gl_FragColor = vec4(c, 1.0);
}
`

/** Particules des ceintures : Kepler résolu sur GPU, même compression héliocentrique que le CPU. */
export const BELT_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 aOrbit;   // a (UA), e, i (rad), Ω (rad)
attribute vec4 aOrbit2;  // ω (rad), M0 (rad), n (rad/j), taille
attribute vec3 aColor;
uniform float uDays;     // jours depuis l'époque
uniform float uA;
uniform float uP;
uniform vec3 uSunOffset; // position du Soleil dans la scène
uniform float uPixelRatio;
uniform float uSize;
uniform float uScaleK;   // pixels par unité à distance 1
uniform vec3 uSunCam;
varying vec3 vColor;
varying float vAlpha;
void main() {
  float a = aOrbit.x, e = aOrbit.y, inc = aOrbit.z, node = aOrbit.w;
  float w = aOrbit2.x, M = aOrbit2.y + aOrbit2.z * uDays;
  M = mod(M, 6.2831853);
  float E = M + e * sin(M);
  for (int k = 0; k < 4; k++) E = E - (E - e * sin(E) - M) / (1.0 - e * cos(E));
  vec3 p = vec3(a * (cos(E) - e), a * sqrt(1.0 - e * e) * sin(E), 0.0);
  float cw = cos(w), sw = sin(w), cn = cos(node), sn = sin(node), ci = cos(inc), si = sin(inc);
  vec3 q1 = vec3(cw * p.x - sw * p.y, sw * p.x + cw * p.y, 0.0);
  vec3 q2 = vec3(q1.x, ci * q1.y, si * q1.y);
  vec3 ecl = vec3(cn * q2.x - sn * q2.y, sn * q2.x + cn * q2.y, q2.z);
  float r = length(ecl);
  float d = uA * pow(r, uP);
  vec3 scenePos = vec3(ecl.x, ecl.z, -ecl.y) * (d / r) + uSunOffset;
  vec4 mv = modelViewMatrix * vec4(scenePos, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = -mv.z;
  float s = aOrbit2.w * uSize * uPixelRatio * clamp(uScaleK / dist, 0.35, 3.0);
  gl_PointSize = max(s, 1.0 * uPixelRatio);
  // phase : plus brillant à l'opposition
  vec3 toSun = normalize(uSunOffset - scenePos);
  vec3 toCam = normalize(-scenePos);
  float phase = 0.55 + 0.45 * max(dot(toSun, toCam), 0.0);
  vColor = aColor * phase;
  vAlpha = clamp(s / uPixelRatio, 0.25, 1.0);
  #include <logdepthbuf_vertex>
}
`

export const BELT_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uOpacity;
varying vec3 vColor;
varying float vAlpha;
void main() {
  #include <logdepthbuf_fragment>
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  float g = exp(-r2 * 3.0);
  gl_FragColor = vec4(vColor * g, g * vAlpha * uOpacity);
}
`
