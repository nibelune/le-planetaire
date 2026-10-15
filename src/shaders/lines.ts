// Lignes épaisses anti-crénelées en espace écran (segments instanciés), avec estompage le long du tracé.
// Inspiré de LineMaterial (three.js, MIT) : découpe au plan proche et expansion en espace NDC.

export const LINE_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 instanceStart;
attribute vec3 instanceEnd;
attribute vec2 instanceParam;
uniform vec2 uResolution;
uniform float uWidth;
// rapprochement (unités de la scène) le long de la ligne de visée : même position à l'écran, profondeur
// moindre — un tracé posé sur un globe à facettes reste devant lui sans être surélevé
uniform float uDepthBias;
varying float vParam;
varying float vSide;

void trimSegment(const in vec4 start, inout vec4 end) {
  float a = projectionMatrix[2][2];
  float b = projectionMatrix[3][2];
  float nearEstimate = -0.5 * b / a;
  float alpha = (nearEstimate - start.z) / (end.z - start.z);
  end.xyz = mix(start.xyz, end.xyz, alpha);
}

void main() {
  vec4 start = modelViewMatrix * vec4(instanceStart, 1.0);
  vec4 end = modelViewMatrix * vec4(instanceEnd, 1.0);
  if (uDepthBias > 0.0) {
    start.xyz *= max(0.5, 1.0 - uDepthBias / max(length(start.xyz), 1e-30));
    end.xyz *= max(0.5, 1.0 - uDepthBias / max(length(end.xyz), 1e-30));
  }
  vParam = mix(instanceParam.x, instanceParam.y, position.y);
  bool perspective = (projectionMatrix[2][3] == -1.0);
  if (perspective) {
    if (start.z < 0.0 && end.z >= 0.0) trimSegment(start, end);
    else if (end.z < 0.0 && start.z >= 0.0) trimSegment(end, start);
  }
  vec4 clipStart = projectionMatrix * start;
  vec4 clipEnd = projectionMatrix * end;
  vec3 ndcStart = clipStart.xyz / clipStart.w;
  vec3 ndcEnd = clipEnd.xyz / clipEnd.w;
  vec2 dir = ndcEnd.xy - ndcStart.xy;
  float aspect = uResolution.x / uResolution.y;
  dir.x *= aspect;
  dir = normalize(dir + vec2(1e-9));
  vec2 offset = vec2(dir.y, -dir.x);
  dir.x /= aspect;
  offset.x /= aspect;
  if (position.x < 0.0) offset *= -1.0;
  vSide = sign(position.x);
  float w = max(uWidth, 1.0) + 2.0;
  offset *= w;
  offset /= uResolution.y;
  vec4 clip = (position.y < 0.5) ? clipStart : clipEnd;
  offset *= clip.w;
  clip.xy += offset;
  gl_Position = clip;
  #include <logdepthbuf_vertex>
}
`

export const LINE_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uColor;
uniform float uOpacity;
uniform float uWidth;
uniform float uHead;
uniform float uTrail;
uniform float uTrailLen;
uniform float uMinAlpha;
uniform float uOrbitOn;
uniform float uTrailOn;
uniform int uMode;
// profil adouci (halo) : opacité gaussienne sur toute la largeur au lieu d'un trait net
uniform float uSoft;
varying float vParam;
varying float vSide;
void main() {
  #include <logdepthbuf_fragment>
  float core = max(uWidth, 1.0);
  float dist = abs(vSide) * (core + 2.0) * 0.5;
  float aa = (1.0 - smoothstep(core * 0.5 - 0.5, core * 0.5 + 0.5, dist)) * min(1.0, uWidth);
  if (uSoft > 0.5) {
    float u = dist / (core * 0.5 + 1.0);
    aa = exp(-u * u * 4.0);
  }
  float a;
  if (uMode == 0) {
    // orbite fermée. Orbite (tracé complet) et traînée (derrière le corps) sont indépendantes :
    // seule, l'orbite est un trait lisible ; avec la traînée, elle passe en filigrane.
    float behind = fract(uHead - vParam);
    float t = clamp(behind / uTrailLen, 0.0, 1.0);
    float trail = pow(1.0 - t, uTrail) * uTrailOn;
    float base = uOrbitOn * mix(0.42, uMinAlpha, uTrailOn);
    a = base + (1.0 - base) * trail;
  } else if (uMode == 1) {
    // trajectoire ouverte : tracé (passé plus marqué que le futur) et traînée récente
    float age = uHead - vParam;
    float past = age >= 0.0 ? 1.0 : 0.0;
    float base = uOrbitOn * mix(mix(0.22, 0.42, past), mix(uMinAlpha, uMinAlpha * 2.0, past), uTrailOn);
    float trail = past * uTrailOn * (1.0 - clamp(age / uTrail, 0.0, 1.0));
    a = base + (1.0 - base) * trail;
  } else {
    a = uOrbitOn;
  }
  gl_FragColor = vec4(uColor, a * uOpacity * aa);
}
`
