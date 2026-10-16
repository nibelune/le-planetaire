import { Color, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, ShaderMaterial, Vector3, Vector4, type BufferGeometry } from 'three'
import { NOISE, SHADOWS } from '../shaders/common'
import { potatoGeometry } from './BodyView'

type Vec3 = [number, number, number]

const VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vWorldPos;
varying vec3 vNormalW;
varying vec3 vObj;
varying vec3 vColor;
attribute float aFade;
varying float vFade;
void main() {
  vObj = position;
  vColor = instanceColor;
  vFade = aFade;
  mat4 m = modelMatrix * instanceMatrix;
  vec4 wp = m * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  // échelle non uniforme (lune allongée) : la normale se transforme par l'inverse de l'échelle, retrouvée par la
  // longueur des colonnes de la matrice
  mat3 m3 = mat3(m);
  vec3 s2 = vec3(dot(m3[0], m3[0]), dot(m3[1], m3[1]), dot(m3[2], m3[2]));
  vNormalW = normalize(m3 * (normal / max(s2, vec3(1e-30))));
  gl_Position = projectionMatrix * viewMatrix * wp;
  #include <logdepthbuf_vertex>
}
`
const FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
${NOISE}
${SHADOWS}
uniform vec3 uSunPos;
uniform float uLight;
uniform float uSunAngR;
/** planète : position et rayon (rayon nul : pas d'ombre) */
uniform vec4 uOcc;
varying vec3 vWorldPos;
varying vec3 vNormalW;
varying vec3 vObj;
varying vec3 vColor;
varying float vFade;
void main() {
  #include <logdepthbuf_fragment>
  vec3 N = normalize(vNormalW);
  vec3 L = normalize(uSunPos - vWorldPos);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float mu0 = max(dot(N, L), 0.0);
  float mu = max(dot(N, V), 0.0);
  float ls = 2.0 * mu0 / (mu0 + mu + 1e-4);
  float n = snoise(vObj * 3.0 + vColor * 10.0);
  vec3 albedo = vColor * (1.0 + 0.2 * n);
  float sh = uOcc.w > 0.0 ? sphereOcclusion(vWorldPos, L, uSunAngR, uOcc) : 1.0;
  gl_FragColor = vec4(albedo * mix(mu0, ls, 0.5) * sh * uLight + albedo * 0.004, vFade);
}
`

/** Satellites mineurs d'une planète, rendus en instances. */
export class MinorMoons {
  readonly mesh: InstancedMesh<BufferGeometry, ShaderMaterial>
  private m = new Matrix4()
  private s = new Vector3()
  /** opacité par instance (fondu des calques) */
  private fade: InstancedBufferAttribute
  private fading = false

  constructor(
    readonly parentId: string,
    readonly ids: string[],
    colors: Vec3[],
    /** allongement de chaque lune (le même que celui de son globe détaillé) */
    private stretches: Vec3[],
  ) {
    const mat = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uSunPos: { value: new Vector3() },
        uLight: { value: 1 },
        uSunAngR: { value: 0.001 },
        uOcc: { value: new Vector4() },
      },
    })
    this.mesh = new InstancedMesh(potatoGeometry(parentId.length * 31 + 7, 24, 0.25), mat, ids.length)
    this.mesh.frustumCulled = false
    this.fade = new InstancedBufferAttribute(new Float32Array(ids.length).fill(1), 1)
    this.mesh.geometry.setAttribute('aFade', this.fade)
    const c = new Color()
    colors.forEach((rgb, k) => this.mesh.setColorAt(k, c.setRGB(...rgb)))
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }

  /** Met à jour une instance (position relative à l'origine, rotation, rayon affiché, opacité 0 → 1). */
  set(k: number, pos: Vector3, quat: Quaternion, radius: number, opacity: number): void {
    const visible = opacity > 0.003
    const st = this.stretches[k]
    if (visible) this.s.set(st[0] * radius, st[1] * radius, st[2] * radius)
    else this.s.setScalar(0)
    this.m.compose(pos, quat, this.s)
    this.mesh.setMatrixAt(k, this.m)
    const a = visible ? Math.min(1, opacity) : 1
    this.fade.array[k] = a
    if (a < 0.999) this.fading = true
  }

  /** Fin de l'image : éclairage (intensité, diamètre apparent du Soleil) et ombre de la planète (`occR` nul : aucune). */
  commit(sunPos: Vector3, light: number, sunAngR: number, occPos: Vector3, occR: number): void {
    // rendu transparent seulement pendant un fondu
    const mat = this.mesh.material
    if (mat.transparent !== this.fading) {
      mat.transparent = this.fading
      mat.needsUpdate = true
    }
    this.fading = false
    this.fade.needsUpdate = true
    this.mesh.instanceMatrix.needsUpdate = true
    const u = this.mesh.material.uniforms
    u.uSunPos.value.copy(sunPos)
    u.uLight.value = light
    u.uSunAngR.value = sunAngR
    u.uOcc.value.set(occPos.x, occPos.y, occPos.z, occR)
  }
}
