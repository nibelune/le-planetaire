import { Group, Matrix4, Quaternion, Vector3, type Mesh, type PlaneGeometry, type ShaderMaterial, type Vector2 } from 'three'
import { createMarker } from './marker'
import type { CraftModel } from './spacecraftModels'
import { buildSatelliteModel } from './satelliteModels'

const _x = new Vector3()
const _y = new Vector3()
const _z = new Vector3()
const _sun = new Vector3()
const _m = new Matrix4()
const _qi = new Quaternion()
const ECL_NORTH = new Vector3(0, 1, 0)

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/**
 * Satellite artificiel : point lumineux de loin, modèle 3D à taille réelle de près.
 * Attitude : repère orbital local (nadir +Y, vol +Z) pour les satellites pointés vers la Terre,
 * visée fixe dans l'espace pour les télescopes ; ailes solaires tournées vers le Soleil.
 */
export class SatelliteView {
  readonly group = new Group()
  readonly marker: Mesh<PlaneGeometry, ShaderMaterial>
  readonly model: CraftModel | null
  /** repère orbital local (X latéral, Y nadir, Z sens du vol), suivi par la caméra */
  readonly orbitQ = new Quaternion()

  constructor(
    readonly id: string,
    color: string,
    resolution: Vector2,
    private attitude: 'lvlh' | 'inertial',
  ) {
    this.marker = createMarker(color, resolution, { gain: 1.5, minPx: 4 })
    this.group.add(this.marker)
    this.model = buildSatelliteModel(id)
    if (this.model) {
      this.model.root.visible = false
      this.group.add(this.model.root)
    }
  }

  /**
   * rel : position géocentrique (km, axes scène) ; vel : vitesse géocentrique (km/j) ;
   * sun : direction du Soleil (unitaire, scène) ; opacity : fondu des calques.
   */
  update(opts: { rel: Vector3; vel: Vector3; sun: Vector3; scaleX: number; screenRadius: number; opacity: number }): void {
    const sr = opts.screenRadius
    _y.copy(opts.rel).negate().normalize()
    _z.copy(opts.vel).addScaledVector(_y, -opts.vel.dot(_y)).normalize()
    _x.crossVectors(_y, _z).normalize()
    if (_x.lengthSq() > 0.5 && _z.lengthSq() > 0.5) this.orbitQ.setFromRotationMatrix(_m.makeBasis(_x, _y, _z))
    this.marker.material.uniforms.uIntensity.value = (1 - smooth(5, 16, sr)) * opts.opacity
    this.marker.visible = sr < 16
    const model = this.model
    if (!model) return
    // matériaux partagés : le modèle (visible seulement de très près) disparaît à mi-fondu
    model.root.visible = opts.opacity > 0.5 && sr > 1.2
    model.root.scale.setScalar(opts.scaleX * 1e-9)
    _sun.copy(opts.sun)
    if (this.attitude === 'lvlh') {
      model.root.quaternion.copy(this.orbitQ)
    } else {
      // visée fixe : perpendiculaire au Soleil dans l'écliptique (Hubble, Chandra),
      // ou à l'opposé du Soleil vers le pôle de l'écliptique (TESS)
      if (this.id === 'tess') _y.copy(_sun).negate().multiplyScalar(0.6).addScaledVector(ECL_NORTH, 0.8).normalize()
      else _y.crossVectors(_sun, ECL_NORTH).normalize()
      _x.crossVectors(_y, ECL_NORTH)
      if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0)
      _x.normalize()
      _z.crossVectors(_x, _y).normalize()
      if (!(_x.lengthSq() > 0.5 && _z.lengthSq() > 0.5)) return
      model.root.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z))
    }
    // ailes : cellules (+Y local) vers le Soleil, rotation autour de X — Rx(θ)·Y = (0, cos θ, sin θ)
    if (model.wings.length) {
      const s = _sun.applyQuaternion(_qi.copy(model.root.quaternion).invert())
      const theta = Math.atan2(s.z, s.y)
      for (const w of model.wings) w.rotation.x = theta
    }
  }
}
