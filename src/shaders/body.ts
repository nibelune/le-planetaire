import type { ProceduralPreset } from '../data/types'
import { BUMP, NOISE, SAFE, SHADOWS } from './common'

type Rgb = readonly [number, number, number]

/** Couleur de base de chaque surface procédurale (proceduralSurface, ci-dessous). */
const PROC_BASE: Record<ProceduralPreset, Rgb> = {
  rock: [0.36, 0.34, 0.32],
  'rock-dark': [0.075, 0.068, 0.062],
  'rock-red': [0.42, 0.25, 0.17],
  ice: [0.86, 0.88, 0.9],
  'ice-dirty': [0.6, 0.59, 0.57],
  sponge: [0.72, 0.66, 0.56],
  nucleus: [0.045, 0.042, 0.04],
}
/** Facteur moyen appliqué à cette couleur par le bruit et les cratères de proceduralSurface (à tenir à jour avec elle). */
const PROC_MEAN: Record<ProceduralPreset, number> = {
  rock: 0.83,
  'rock-dark': 0.8,
  'rock-red': 0.8,
  ice: 0.92,
  'ice-dirty': 0.85,
  sponge: 0.76,
  nucleus: 0.89,
}

/** Albédo moyen d'une surface procédurale : la couleur des petites lunes en rendu en série, celle de leur globe détaillé. */
export function procAlbedo(p: ProceduralPreset): [number, number, number] {
  const c = PROC_BASE[p]
  const k = PROC_MEAN[p]
  return [c[0] * k, c[1] * k, c[2] * k]
}

const vec3 = (p: ProceduralPreset) => `vec3(${PROC_BASE[p].map((x) => x.toFixed(4)).join(', ')})`

export const BODY_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vObjPos;
varying vec2 vUv;
varying vec3 vEast;
varying vec3 vNorth;
void main() {
  vUv = uv;
  vObjPos = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  mat3 nm = transpose(inverse(mat3(modelMatrix)));
  vWorldNormal = normalize(nm * normal);
  // repère tangent (est / nord) pour les cartes de normales
  vec3 objN = normalize(normal);
  vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), objN) + vec3(1e-6, 0.0, 0.0));
  vEast = normalize(mat3(modelMatrix) * east);
  vNorth = normalize(mat3(modelMatrix) * cross(objN, east));
  gl_Position = projectionMatrix * viewMatrix * wp;
  #include <logdepthbuf_vertex>
}
`

export const BODY_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
${NOISE}
${SHADOWS}
${BUMP}
${SAFE}
uniform sampler2D uMap;
uniform float uHasMap;
/** masque de couverture de la carte (1 = observé) et ton neutre des zones jamais observées */
uniform sampler2D uCoverage;
uniform float uHasCoverage;
uniform vec3 uUnknownTone;
uniform float uLonOffset;
uniform vec3 uSunPos;
uniform float uSunAngR;
uniform float uLight;
uniform vec4 uOcc[4];
uniform int uOccCount;
uniform int uModel;
uniform float uBump;
uniform vec3 uTint;
uniform int uProc;
/** forme irrégulière : surface procédurale en texture solide (position 3D) plutôt que selon la direction */
uniform float uSolid;
uniform float uSeed;
uniform vec3 uHaze;
uniform float uHazeStrength;
uniform float uRadiusWorld;
uniform float uRingShadow;
uniform vec3 uRingCenter;
uniform vec3 uRingNormal;
uniform float uRingInner;
uniform float uRingOuter;
uniform sampler2D uRingMap;
uniform float uHighlight;
/** fondu des calques (1 = opaque) */
uniform float uAlpha;
#ifdef EARTH
uniform sampler2D uNight;
uniform sampler2D uClouds;
uniform sampler2D uSpec;
uniform sampler2D uNormalMap;
uniform float uHasNormal;
uniform float uCloudShift;
#endif
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vObjPos;
varying vec2 vUv;
varying vec3 vEast;
varying vec3 vNorth;

void proceduralSurface(vec3 p, out vec3 albedo, out float h) {
  float s = uSeed * 0.137;
  vec3 q = p + vec3(s, s * 1.7, s * 2.3);
  float n = fbm(q * 2.5, 5);
  float n2 = fbm(q * 9.0, 4);
  vec2 c1 = craters(q, 3.5, uSeed);
  vec2 c2 = craters(q, 9.0, uSeed + 3.0);
  vec2 c3 = craters(q, 22.0, uSeed + 7.0);
  float bowl = max(c1.x, max(c2.x * 0.8, c3.x * 0.6));
  float rim = max(c1.y, max(c2.y * 0.8, c3.y * 0.5));
  h = 0.5 + 0.35 * n + 0.12 * n2 - 0.45 * bowl + 0.25 * rim;
  vec3 base;
  if (uProc == 0) { // roche grise
    base = ${vec3('rock')} * (0.85 + 0.35 * n) * (1.0 - 0.25 * bowl + 0.15 * rim);
  } else if (uProc == 1) { // carbonée sombre
    base = ${vec3('rock-dark')} * (0.8 + 0.5 * n + 0.2 * n2) * (1.0 - 0.3 * bowl + 0.4 * rim);
  } else if (uProc == 2) { // rougeâtre
    base = ${vec3('rock-red')} * (0.8 + 0.45 * n) * (1.0 - 0.2 * bowl + 0.2 * rim);
  } else if (uProc == 3) { // glace brillante
    float cracks = 1.0 - smoothstep(0.0, 0.035, abs(snoise(q * 4.0 + n)));
    base = ${vec3('ice')} * (0.92 + 0.12 * n) * (1.0 - 0.18 * bowl + 0.06 * rim) - cracks * vec3(0.12, 0.1, 0.08);
  } else if (uProc == 4) { // glace sale
    base = ${vec3('ice-dirty')} * (0.85 + 0.3 * n) * (1.0 - 0.22 * bowl + 0.1 * rim);
  } else if (uProc == 5) { // éponge (Hypérion)
    vec2 c4 = craters(q, 6.0, uSeed + 11.0);
    vec2 c5 = craters(q, 13.0, uSeed + 13.0);
    float pits = max(max(c4.x, c5.x), bowl);
    h = 0.6 - 0.8 * pits + 0.4 * max(c4.y, c5.y) + 0.1 * n;
    base = ${vec3('sponge')} * mix(1.0, 0.35, smoothstep(0.4, 0.95, pits));
  } else { // noyau cométaire
    base = ${vec3('nucleus')} * (0.8 + 0.6 * n) + vec3(0.25) * smoothstep(0.55, 0.75, n2);
  }
  albedo = base * uTint;
}

float ringShadowAt(vec3 P, vec3 L) {
  if (uRingShadow < 0.5) return 1.0;
  float denom = dot(L, uRingNormal);
  if (abs(denom) < 1e-5) return 1.0;
  float t = dot(uRingCenter - P, uRingNormal) / denom;
  if (t <= 0.0) return 1.0;
  float r = length(P + L * t - uRingCenter);
  float u = (r - uRingInner) / (uRingOuter - uRingInner);
  if (u < 0.0 || u > 1.0) return 1.0;
  float a = texture2D(uRingMap, vec2(u, 0.5)).a;
  return 1.0 - 0.92 * a;
}

void main() {
  #include <logdepthbuf_fragment>
  vec3 Ng = normalize(vWorldNormal);
  vec3 N = Ng;
  vec3 L = normalize(uSunPos - vWorldPos);
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec2 uv = vec2(fract(vUv.x + uLonOffset), vUv.y);
  // dérivées des coordonnées non repliées : au méridien où la longitude repasse de 1 à 0, des dérivées implicites
  // feraient croire à une texture vue de très loin (niveau de mip le plus flou), d'où une couture d'un pixel
  vec2 gx = dFdx(vUv);
  vec2 gy = dFdy(vUv);

  vec3 albedo;
  float h;
  if (uHasMap > 0.5) {
    vec4 t = textureGrad(uMap, uv, gx, gy);
    albedo = t.rgb * uTint;
    h = dot(t.rgb, vec3(0.299, 0.587, 0.114));
  } else {
    // sphère : la direction depuis le centre ; forme irrégulière (lobes d'Arrokoth, patates) : la position elle-même,
    // car une surface presque alignée sur le rayon y étirerait le motif en stries
    proceduralSurface(uSolid > 0.5 ? vObjPos : normalize(vObjPos), albedo, h);
  }

  // zones jamais observées (masque aligné sur la carte) : à la manière des terres inconnues des atlas, un ton neutre
  // parcouru d'une fine trame de lignes parallèles, et un trait discret à la limite des observations ; trame et trait
  // s'effacent quand le globe est trop petit pour les porter
  float seen = 1.0;
  if (uHasCoverage > 0.5) {
    seen = textureGrad(uCoverage, uv, gx, gy).r;
    // plans parallèles de l'objet, inclinés sur l'axe : des lignes régulières partout, sans point singulier au pôle
    float s = dot(vObjPos, vec3(0.70710678, 0.70710678, 0.0)) * 28.0;
    float w = max(fwidth(s), 1e-4);
    float d = abs(fract(s + 0.5) - 0.5);
    float hatch = 1.0 - smoothstep(0.07 - w, 0.07 + w, d);
    // une ligne tous les 4 px : trame effacée ; tous les 8 px et plus : pleine
    float legible = smoothstep(0.25, 0.125, w);
    vec3 unknown = uUnknownTone * (1.0 - 0.16 * hatch * legible);
    albedo = mix(unknown, albedo, seen);
    float edge = abs(seen - 0.5) / max(fwidth(seen), 1e-4);
    albedo *= 1.0 - 0.22 * (1.0 - smoothstep(0.6, 1.6, edge)) * legible;
  }

#ifdef EARTH
  if (uHasNormal > 0.5) {
    vec3 nm = textureGrad(uNormalMap, uv, gx, gy).xyz * 2.0 - 1.0;
    N = normalize(Ng * nm.z * 1.0 + (vEast * nm.x + vNorth * nm.y) * 0.9);
  }
#endif
  if (uBump > 0.0) {
    vec2 dH;
    if (uHasMap > 0.5) {
      // relief tiré de la luminance de la carte, filtré : pente mesurée par échantillons voisins sur un niveau de mip
      // plus flou que celui affiché (le bruit et les blocs JPEG de la carte ne deviennent pas du relief), puis
      // ramenée à l'écran par la règle de dérivation — et non par dFdx/dFdy de la luminance, calculées par blocs de
      // 2 × 2 pixels, qui pixelisaient le relief en gros plan. Dérivées des coordonnées vUv non repliées, et voisins
      // est/ouest repliés en longitude (la carte ne se répète pas d'elle-même) : pas de couture.
      vec2 ts = vec2(textureSize(uMap, 0));
      vec2 dx = gx;
      vec2 dy = gy;
      float tpp = max(length(dx * ts), length(dy * ts));
      // carte agrandie au-delà de sa résolution (un texel sur plusieurs pixels) : le relief s'estompe
      float mag = smoothstep(0.12, 0.7, tpp);
      float lod = max(log2(max(tpp, 1e-6)), 0.0) + 1.0;
      vec2 e = exp2(lod) / ts;
      const vec3 LUM = vec3(0.299, 0.587, 0.114);
      float hE = dot(textureLod(uMap, vec2(fract(uv.x + e.x), uv.y), lod).rgb, LUM);
      float hW = dot(textureLod(uMap, vec2(fract(uv.x - e.x), uv.y), lod).rgb, LUM);
      float hN = dot(textureLod(uMap, uv + vec2(0.0, e.y), lod).rgb, LUM);
      float hS = dot(textureLod(uMap, uv - vec2(0.0, e.y), lod).rgb, LUM);
      vec2 gradUv = vec2(hE - hW, hN - hS) / (2.0 * e);
      dH = vec2(dot(gradUv, dx), dot(gradUv, dy)) * mag;
    } else {
      dH = vec2(dFdx(h), dFdy(h));
    }
    // pas de relief dans les zones jamais observées (celui du remplissage serait inventé)
    N = perturbNormalArb(vWorldPos, N, dH * seen * uBump * uRadiusWorld * 0.012);
  }

  float mu0g = dot(Ng, L);
  float mu0 = max(dot(N, L), 0.0);
  float mu = max(dot(N, V), 0.0);
  float terminator = smoothstep(-0.03, 0.08, mu0g);
  float diffuse;
  if (uModel == 0) {
    float ls = mu0 / (mu0 + mu + 1e-4);
    diffuse = mix(mu0, 2.0 * ls, 0.55);
    // léger effet d'opposition
    float phase = acos(clamp(dot(L, V), -1.0, 1.0));
    diffuse *= 1.0 + 0.25 * exp(-phase / 0.08);
  } else if (uModel == 1) {
    diffuse = pow(mu0, 0.9) * (0.72 + 0.28 * pow(max(dot(Ng, V), 0.0), 0.4));
  } else if (uModel == 2) {
    diffuse = mix(mu0, 2.0 * mu0 / (mu0 + mu + 1e-4), 0.3);
  } else {
    diffuse = smoothstep(-0.15, 1.0, mu0g) * (0.82 + 0.18 * mu);
    terminator = 1.0;
  }
  diffuse *= terminator;

  // ombres : éclipses + anneaux
  float sh = 1.0;
  for (int k = 0; k < 4; k++) {
    if (k >= uOccCount) break;
    sh *= sphereOcclusion(vWorldPos, L, uSunAngR, uOcc[k]);
  }
  sh *= ringShadowAt(vWorldPos, L);

  if (uHazeStrength > 0.0) {
    float limb = pow(1.0 - max(dot(Ng, V), 0.0), 2.0);
    albedo = mix(albedo, uHaze, clamp(uHazeStrength * (0.35 + limb), 0.0, 1.0));
  }

  vec3 col = albedo * diffuse * sh * uLight;

  if (uModel == 2) {
    vec3 H = normalize(L + V);
    col += vec3(0.06) * pow(max(dot(N, H), 0.0), 36.0) * sh * terminator * uLight;
  }

#ifdef EARTH
  // ombres des nuages : échantillonnage décalé vers le Soleil
  vec2 toSun = vec2(dot(L, vEast), dot(L, vNorth));
  float cosLat = max(0.15, sqrt(1.0 - pow(dot(Ng, normalize(vNorth + Ng * 0.0)), 2.0)));
  vec2 shOff = toSun * 0.0035 / vec2(6.2831 * cosLat, 3.1416);
  float cloudHere = textureGrad(uClouds, vec2(fract(uv.x + uCloudShift), uv.y), gx, gy).r;
  float cloudSh = textureGrad(uClouds, vec2(fract(uv.x + uCloudShift) + shOff.x, uv.y + shOff.y), gx, gy).r;
  col *= 1.0 - 0.45 * cloudSh * terminator;
  // reflet du Soleil sur les océans
  float ocean = textureGrad(uSpec, uv, gx, gy).r;
  vec3 H = normalize(L + V);
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(Ng, V), 0.0), 5.0);
  float nh = max(dot(N, H), 0.0);
  float glint = pow(nh, 900.0) * 3.0 + pow(nh, 140.0) * 0.35 + pow(nh, 30.0) * 0.03;
  col += vec3(1.0, 0.9, 0.75) * ocean * (glint + fres * 0.08) * sh * terminator * (1.0 - cloudHere) * uLight;
  // lumières des villes côté nuit
  float night = smoothstep(0.08, -0.18, mu0g);
  vec3 lights = textureGrad(uNight, uv, gx, gy).rgb;
  lights = pow(lights, vec3(1.6)) * vec3(1.6, 1.15, 0.7) * 2.4;
  col += lights * night * (1.0 - 0.75 * cloudHere);
  // diffusion atmosphérique au sol (bleu au limbe, rougeoiement au terminateur)
  float limb = pow(1.0 - max(dot(Ng, V), 0.0), 3.0);
  vec3 sky = mix(vec3(0.28, 0.5, 1.0), vec3(1.0, 0.45, 0.2), smoothstep(0.35, 0.0, mu0g) * terminator);
  col = mix(col, sky * terminator * uLight * 0.9, limb * 0.55 * smoothstep(-0.2, 0.25, mu0g));
#endif

  // ambiance nocturne très faible (lumière cendrée / diffusion)
  col += albedo * 0.0035;
  gl_FragColor = vec4(safeColor(col), uAlpha);
}
`

/** Couche nuageuse de la Terre. */
export const CLOUDS_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
${SHADOWS}
${SAFE}
uniform sampler2D uClouds;
uniform float uCloudShift;
uniform float uAlpha;
uniform vec3 uSunPos;
uniform float uSunAngR;
uniform float uLight;
uniform vec4 uOcc[4];
uniform int uOccCount;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec2 vUv;
void main() {
  #include <logdepthbuf_fragment>
  vec3 N = normalize(vWorldNormal);
  vec3 L = normalize(uSunPos - vWorldPos);
  vec3 V = normalize(cameraPosition - vWorldPos);
  // dérivées continues : pas de couture au méridien de repli (voir plus haut)
  float c = textureGrad(uClouds, vec2(fract(vUv.x + uCloudShift), vUv.y), dFdx(vUv), dFdy(vUv)).r;
  float a = smoothstep(0.08, 0.9, c);
  float mu0 = dot(N, L);
  float lit = smoothstep(-0.12, 0.3, mu0);
  float sh = 1.0;
  for (int k = 0; k < 4; k++) {
    if (k >= uOccCount) break;
    sh *= sphereOcclusion(vWorldPos, L, uSunAngR, uOcc[k]);
  }
  vec3 tint = mix(vec3(1.0, 0.55, 0.32), vec3(1.0), smoothstep(0.0, 0.35, mu0));
  vec3 col = vec3(0.95) * tint * lit * sh * uLight;
  float mu = max(dot(N, V), 0.0);
  float rim = pow(1.0 - mu, 2.0);
  // au limbe, les nuages s'effacent (sinon liseré sombre côté nuit)
  float edge = smoothstep(0.0, 0.22, mu) * mix(0.35, 1.0, lit);
  gl_FragColor = vec4(safeColor(col), clamp(a * (0.92 - 0.4 * rim) * edge, 0.0, 1.0) * uAlpha);
}
`
