import { Color, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, ShaderMaterial, Vector3, type BufferGeometry } from 'three'
import { NOISE } from '../shaders/common'
import { potatoGeometry } from './BodyView'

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
  vNormalW = normalize(mat3(m) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
  #include <logdepthbuf_vertex>
}
`
const FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
${NOISE}
uniform vec3 uSunPos;
uniform float uLight;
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
  vec3 albedo = vColor * (0.8 + 0.3 * n);
  gl_FragColor = vec4(albedo * mix(mu0, ls, 0.5) * uLight + albedo * 0.004, vFade);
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
    colors: [number, number, number][],
  ) {
    const mat = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uSunPos: { value: new Vector3() }, uLight: { value: 1 } },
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
    this.s.setScalar(visible ? radius : 0)
    this.m.compose(pos, quat, this.s)
    this.mesh.setMatrixAt(k, this.m)
    const a = visible ? Math.min(1, opacity) : 1
    this.fade.array[k] = a
    if (a < 0.999) this.fading = true
  }

  commit(sunPos: Vector3, light: number): void {
    // rendu transparent seulement pendant un fondu
    const mat = this.mesh.material
    if (mat.transparent !== this.fading) {
      mat.transparent = this.fading
      mat.needsUpdate = true
    }
    this.fading = false
    this.fade.needsUpdate = true
    this.mesh.instanceMatrix.needsUpdate = true
    this.mesh.material.uniforms.uSunPos.value.copy(sunPos)
    this.mesh.material.uniforms.uLight.value = light
  }
}
