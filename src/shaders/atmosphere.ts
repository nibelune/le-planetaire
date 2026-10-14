import { SAFE } from './common'

export const ATMO_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vWorldPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
  #include <logdepthbuf_vertex>
}
`

// Diffusion simple Rayleigh + Mie dans une coquille sphérique (unités : rayon planétaire = 1).
export const ATMO_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
${SAFE}
uniform vec3 uCenter;
uniform float uRadius;
uniform float uAtmoRadius;
uniform vec3 uSunPos;
uniform vec3 uBetaR;
uniform float uBetaM;
uniform float uMieG;
uniform float uScaleH;
uniform float uIntensity;
uniform float uLight;
uniform vec4 uOcc[4];
uniform int uOccCount;
uniform float uSunAngR;
uniform vec3 uPole;
uniform float uStretch;
varying vec3 vWorldPos;

// étire l'espace le long du pôle : la planète aplatie devient une sphère
vec3 unflatten(vec3 v) { return v + uPole * dot(v, uPole) * (uStretch - 1.0); }

vec2 raySphere(vec3 ro, vec3 rd, float r) {
  float b = dot(ro, rd);
  float c = dot(ro, ro) - r * r;
  float d = b * b - c;
  if (d < 0.0) return vec2(1e9, -1e9);
  d = sqrt(d);
  return vec2(-b - d, -b + d);
}

float densityAt(vec3 p, float atmo) {
  float h = (length(p) - 1.0) / (atmo - 1.0);
  return exp(-max(h, 0.0) / uScaleH);
}

float occl(vec3 P, vec3 L, vec4 occ) {
  vec3 D = occ.xyz - P;
  float dist = length(D);
  if (dot(D, L) <= 0.0) return 1.0;
  float ro = asin(clamp(occ.w / dist, 0.0, 1.0));
  float sep = acos(clamp(dot(D / dist, L), -1.0, 1.0));
  return smoothstep(ro - uSunAngR, ro + uSunAngR, sep);
}

void main() {
  #include <logdepthbuf_fragment>
  float atmo = uAtmoRadius / uRadius;
  vec3 ro = unflatten((cameraPosition - uCenter) / uRadius);
  vec3 rd = normalize(unflatten(vWorldPos - cameraPosition));
  vec3 L = normalize(unflatten(uSunPos - uCenter));
  vec2 ta = raySphere(ro, rd, atmo);
  if (ta.x > ta.y) discard;
  vec2 tp = raySphere(ro, rd, 1.0);
  float t0 = max(ta.x, 0.0);
  float t1 = ta.y;
  if (tp.x < tp.y && tp.x > 0.0) t1 = min(t1, tp.x);
  if (t1 <= t0) discard;

  const int STEPS = 14;
  const int LSTEPS = 5;
  float ds = (t1 - t0) / float(STEPS);
  vec3 sumR = vec3(0.0);
  vec3 sumM = vec3(0.0);
  float odR = 0.0;
  float thick = atmo - 1.0;
  for (int i = 0; i < STEPS; i++) {
    vec3 p = ro + rd * (t0 + ds * (float(i) + 0.5));
    float d = densityAt(p, atmo) * ds;
    odR += d;
    // profondeur optique vers le Soleil
    vec2 tl = raySphere(p, L, atmo);
    vec2 tlp = raySphere(p, L, 1.0);
    if (tlp.x < tlp.y && tlp.x > 0.0) continue; // dans l'ombre de la planète
    float dl = tl.y / float(LSTEPS);
    float odL = 0.0;
    for (int j = 0; j < LSTEPS; j++) {
      vec3 q = p + L * dl * (float(j) + 0.5);
      odL += densityAt(q, atmo) * dl;
    }
    vec3 tau = (uBetaR + vec3(uBetaM * 1.1)) * (odR + odL) / thick;
    vec3 att = exp(-tau);
    float sh = 1.0;
    vec3 wp = uCenter + p * uRadius;
    for (int k = 0; k < 4; k++) {
      if (k >= uOccCount) break;
      sh *= occl(wp, L, uOcc[k]);
    }
    sumR += d * att * sh;
    sumM += d * att * sh;
  }
  float mu = dot(rd, L);
  float phaseR = 0.0596831 * (1.0 + mu * mu);
  float g = uMieG;
  float phaseM = 0.1193662 * ((1.0 - g * g) * (1.0 + mu * mu)) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
  vec3 col = (sumR * uBetaR * phaseR + sumM * uBetaM * phaseM) / thick;
  col *= uIntensity * uLight * 14.0;
  float tView = (uBetaR.b + uBetaM) * odR / thick;
  float alpha = clamp(1.0 - exp(-tView * 0.6), 0.0, 1.0);
  gl_FragColor = vec4(safeColor(col), 1.0);
}
`
