// Fragments GLSL partagés.

/** Bruit simplex 3D (Ashima Arts / Ian McEwan, MIT) + fBm. */
export const NOISE = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 10.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
float fbm(vec3 p, int oct) {
  float a = 0.5, s = 0.0;
  for (int k = 0; k < 8; k++) {
    if (k >= oct) break;
    s += a * snoise(p);
    p = p * 2.03 + vec3(17.1, 3.7, 9.2);
    a *= 0.5;
  }
  return s;
}
vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
// Champ de cratères : renvoie (profondeur du bol, bourrelet) pour une échelle donnée
vec2 craters(vec3 p, float scale, float seed) {
  p *= scale;
  vec3 ip = floor(p);
  vec3 fp = fract(p);
  float bowl = 0.0, rim = 0.0;
  for (int x = -1; x <= 1; x++)
  for (int y = -1; y <= 1; y++)
  for (int z = -1; z <= 1; z++) {
    vec3 o = vec3(float(x), float(y), float(z));
    vec3 h = hash33(ip + o + seed);
    if (h.z > 0.55) continue;
    vec3 c = o + h * 0.8 + 0.1;
    float r = 0.18 + 0.32 * fract(h.x * 7.13 + h.y);
    float d = length(fp - c) / r;
    bowl = max(bowl, (1.0 - smoothstep(0.0, 1.0, d)) * (0.6 + 0.4 * h.y));
    rim = max(rim, exp(-pow((d - 1.0) * 5.0, 2.0)) * (0.5 + 0.5 * h.x));
  }
  return vec2(bowl, rim);
}
`

/** Remplace une couleur invalide (NaN/Inf) : un seul pixel NaN contaminerait tout l'écran via le bloom. */
export const SAFE = /* glsl */ `
vec3 safeColor(vec3 c) {
  if (any(isnan(c)) || any(isinf(c))) return vec3(0.0);
  return max(c, vec3(0.0));
}
`

/** Ombres analytiques : éclipses par sphères et anneaux, pénombre selon le diamètre apparent du Soleil. */
export const SHADOWS = /* glsl */ `
float sphereOcclusion(vec3 P, vec3 L, float sunAngR, vec4 occ) {
  vec3 D = occ.xyz - P;
  float dist = length(D);
  if (dist <= occ.w || dot(D, L) <= 0.0) return 1.0;
  float ro = asin(clamp(occ.w / dist, 0.0, 1.0));
  float rs = max(sunAngR, 1e-5);
  float sep = acos(clamp(dot(D / dist, L), -1.0, 1.0));
  if (sep >= rs + ro) return 1.0;
  float full = ro >= rs ? 0.0 : 1.0 - (ro * ro) / (rs * rs);
  float inner = abs(ro - rs);
  if (sep <= inner) return full;
  float t = (sep - inner) / max(rs + ro - inner, 1e-6);
  return mix(full, 1.0, smoothstep(0.0, 1.0, t));
}
`

export const BUMP = /* glsl */ `
vec3 perturbNormalArb(vec3 surfPos, vec3 surfNorm, vec2 dHdxy) {
  vec3 vSigmaX = dFdx(surfPos);
  vec3 vSigmaY = dFdy(surfPos);
  vec3 R1 = cross(vSigmaY, surfNorm);
  vec3 R2 = cross(surfNorm, vSigmaX);
  float fDet = dot(vSigmaX, R1);
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  vec3 n = abs(fDet) * surfNorm - vGrad;
  float l = length(n);
  // dérivées dégénérées (corps sous-pixel) : normale géométrique
  if (!(l > 1e-30) || any(isnan(n))) return surfNorm;
  return n / l;
}
`

/** Couleur d'un corps noir (approximation, K → RGB linéaire normalisé). */
export const BLACKBODY = /* glsl */ `
vec3 blackbody(float t) {
  t = clamp(t, 1500.0, 40000.0) / 100.0;
  vec3 c;
  c.r = t <= 66.0 ? 1.0 : clamp(1.292936 * pow(t - 60.0, -0.1332047), 0.0, 1.0);
  c.g = t <= 66.0 ? clamp(0.3900816 * log(t) - 0.6318414, 0.0, 1.0) : clamp(1.1298909 * pow(t - 60.0, -0.0755148), 0.0, 1.0);
  c.b = t >= 66.0 ? 1.0 : (t <= 19.0 ? 0.0 : clamp(0.5432068 * log(t - 10.0) - 1.1962541, 0.0, 1.0));
  return pow(c, vec3(2.2));
}
`

/**
 * Billboard d'une taille minimale en pixels (coma, marqueurs, halo du Soleil) ; vScale : demi-largeur effective (u),
 * pour qui veut situer ses fragments en unités de la scène.
 */
export const SPRITE_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uScale;
uniform float uMinPx;
uniform vec2 uResolution;
varying vec2 vP;
varying float vScale;
void main() {
  vP = position.xy;
  vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  // taille minimale en pixels
  float dist = max(-mv.z, 1e-9);
  float pxPerUnit = uResolution.y / (2.0 * dist / projectionMatrix[1][1]);
  float scale = max(uScale, uMinPx / pxPerUnit);
  vScale = scale;
  mv.xy += position.xy * scale;
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}
`
