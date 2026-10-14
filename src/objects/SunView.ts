import { AdditiveBlending, Color, Group, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector2 } from 'three'
import type { TextureStore } from '../engine/textures'
import { SPRITE_VERT } from '../shaders/comet'
import { CORONA_FRAG, CORONA_VERT, GLOW_FRAG, SUN_FRAG, SUN_VERT } from '../shaders/sun'

/** Le Soleil : photosphère animée, couronne et halo lointain. */
export class SunView {
  readonly group = new Group()
  readonly surface: Mesh<SphereGeometry, ShaderMaterial>
  readonly corona: Mesh<PlaneGeometry, ShaderMaterial>
  readonly glow: Mesh<PlaneGeometry, ShaderMaterial>
  private unsub: () => void

  constructor(store: TextureStore, resolution: Vector2) {
    const map = store.get('sun')
    const mat = new ShaderMaterial({
      vertexShader: SUN_VERT,
      fragmentShader: SUN_FRAG,
      uniforms: {
        uMap: { value: map },
        uHasMap: { value: map ? 1 : 0 },
        uTime: { value: 0 },
        uDetail: { value: 1 },
      },
    })
    this.surface = new Mesh(new SphereGeometry(1, 128, 64), mat)
    this.group.add(this.surface)

    const corona = new ShaderMaterial({
      vertexShader: CORONA_VERT,
      fragmentShader: CORONA_FRAG,
      uniforms: { uTime: { value: 0 }, uScale: { value: 6 }, uRadius: { value: 1 }, uIntensity: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    })
    this.corona = new Mesh(new PlaneGeometry(2, 2), corona)
    this.corona.frustumCulled = false
    this.corona.renderOrder = 5
    this.group.add(this.corona)

    const glow = new ShaderMaterial({
      vertexShader: SPRITE_VERT,
      fragmentShader: GLOW_FRAG,
      uniforms: {
        uScale: { value: 30 },
        uMinPx: { value: 40 },
        uResolution: { value: resolution },
        uIntensity: { value: 1 },
        uColor: { value: new Color(1.0, 0.72, 0.42) },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    })
    this.glow = new Mesh(new PlaneGeometry(2, 2), glow)
    this.glow.frustumCulled = false
    this.glow.renderOrder = 4
    this.group.add(this.glow)

    this.unsub = store.onUpgrade((id, tex) => {
      if (id === 'sun') mat.uniforms.uMap.value = tex
    })
  }

  update(radius: number, time: number, camDist: number): void {
    this.surface.scale.setScalar(radius)
    const t = time
    this.surface.material.uniforms.uTime.value = t
    // détail de granulation atténué quand le disque est petit (évite le scintillement)
    this.surface.material.uniforms.uDetail.value = Math.min(1, (radius / camDist) * 12)
    const cu = this.corona.material.uniforms
    cu.uTime.value = t
    cu.uRadius.value = radius
    cu.uScale.value = radius * 5
    // le halo lointain prend le relais quand le disque devient petit
    const apparent = radius / camDist
    const gu = this.glow.material.uniforms
    gu.uScale.value = radius * 2.2
    gu.uIntensity.value = Math.min(0.7, 0.08 + 0.0025 / Math.max(apparent, 1e-4))
    // la couronne n'apparaît qu'à proximité ; de loin, le halo prend le relais
    cu.uIntensity.value = Math.min(1, Math.max(0, (apparent - 0.012) / 0.05))
  }

  dispose(): void {
    this.unsub()
    this.surface.geometry.dispose()
    this.surface.material.dispose()
    this.corona.geometry.dispose()
    this.corona.material.dispose()
    this.glow.geometry.dispose()
    this.glow.material.dispose()
  }
}
