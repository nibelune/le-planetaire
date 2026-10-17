import { PerspectiveCamera, Quaternion, Vector3 } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { AU_KM, EARTH_RADIUS_KM } from '../astro/constants'
import { fitShell, NORTH, NOSE, shellRadius, type ShellKind } from '../astro/heliosphere'
import { SATELLITES } from '../data/satellites'
import { SPACECRAFT } from '../data/spacecraft'
import { COMET_WEAK, cometActivity } from '../objects/CometView'
import { DEPTH_SCALE, FAR_PLANE } from './depth'
import type { ScaleModel } from './ScaleModel'
import type { BodyNode } from './BodyNode'

const EXPO_FLOOR = 2 ** -10
/**
 * Courbe des vols (expoInOut) : départ et arrivée très doux, l'essentiel du trajet au milieu. Ramenée exactement
 * à 0 et à 1 aux extrémités : la formule usuelle s'arrête à 0,05 % du but, et ce reste sautait à la dernière image.
 */
const expoInOut = (t: number): number => {
  if (t <= 0) return 0
  if (t >= 1) return 1
  const half = (x: number) => (2 ** (20 * x - 10) - EXPO_FLOOR) / (2 * (1 - EXPO_FLOOR))
  return t < 0.5 ? half(t) : 1 - half(1 - t)
}
/** Vitesse et accélération nulles aux deux bouts (smootherstep). */
const settle = (x: number) => x * x * x * (x * (x * 6 - 15) + 10)

interface Flight {
  from: BodyNode
  to: BodyNode
  t: number
  duration: number
  d0: number
  d1: number
  dir0: Vector3
  dir1: Vector3
  /** recul à mi-parcours (u) : la caméra embrasse le départ et l'arrivée */
  mid: number
  /** distance d'arrivée calculée (et non imposée) : recalculée si les panneaux changent pendant le vol */
  auto: boolean
  scale: ScaleModel
  /** arrivée imminente déjà annoncée (onArriving) */
  arriving: boolean
}

/**
 * Arrivée annoncée avant la fin du vol : au plus ARRIVING_S secondes et ARRIVING_FRACTION de sa durée avant. Avec
 * l'accélération expo, la caméra a alors parcouru plus de 97 % du trajet ; la fiche qui glisse en vue (0,55 s) finit
 * avec le vol.
 */
const ARRIVING_S = 0.7
const ARRIVING_FRACTION = 0.3

const _a = new Vector3()
const _b = new Vector3()
const _dir = new Vector3()
const _q = new Quaternion()
const _qi = new Quaternion()
const UP = new Vector3(0, 1, 0)
/** engins posés : champ embrassé à l'arrivée, distance minimale à l'engin, altitude minimale (km réels) */
const LANDER_VIEW_KM = 900
const LANDER_MIN_KM = 25
const LANDER_MIN_ALT_KM = 8
/** engins posés : vue plongeante depuis le sud, inclinée de 30° sur la verticale */
const LANDER_TILT = (30 * Math.PI) / 180

/**
 * Caméra suivant le corps focalisé (origine flottante = position affichée du corps),
 * avec vols cinématiques entre corps en mouvement.
 */
export class CameraRig {
  readonly camera: PerspectiveCamera
  readonly controls: OrbitControls
  /** origine flottante (u, coordonnées affichées absolues) */
  readonly origin = new Vector3()
  focus: BodyNode
  private flight: Flight | null = null
  private lastRef = 0
  /** début d'un vol : nouveau corps suivi */
  onFocusChange?: (node: BodyNode) => void
  /**
   * arrivée imminente d'un vol, quel qu'il soit (vers un corps, vue d'ensemble, travelling d'ouverture), annoncée une
   * fois : un peu avant la fin (ARRIVING_S, ARRIVING_FRACTION), quand la caméra ralentie n'avance presque plus, et au
   * plus tard à l'arrivée. Un vol remplacé par un autre n'arrive pas ; les commandes de la caméra sont coupées pendant
   * un vol, l'utilisateur ne peut l'interrompre.
   */
  onArriving?: () => void
  /** décalage de projection (px) pour centrer l'astre dans l'espace libre entre les panneaux */
  private offsetTarget = { x: 0, y: 0 }
  /** marges occupées par les panneaux (px) : liste à gauche, fiche à droite, et sur mobile fiche en bas, barre en haut */
  private insets = { left: 0, right: 0, bottom: 0, top: 0 }
  private offset = { x: 0, y: 0 }
  private viewport = { w: 1, h: 1 }
  /** caméra près du globe solaire (et non en vue d'ensemble) : référence de cadrage du changement d'échelle */
  private sunClose = false
  /** repère orbital du satellite suivi à l'image précédente : la caméra l'accompagne (la Terre reste en dessous) */
  private satFrame: { id: string; q: Quaternion } | null = null
  // (repère suivi : orbital pour un satellite artificiel, celui de l'astre pour un engin posé)

  constructor(dom: HTMLElement, initial: BodyNode) {
    this.camera = new PerspectiveCamera(38, 1, 1e-7, FAR_PLANE * DEPTH_SCALE)
    this.controls = new OrbitControls(this.camera, dom)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.075
    this.controls.rotateSpeed = 0.55
    this.controls.zoomSpeed = 1.1
    this.controls.enablePan = false
    this.controls.target.set(0, 0, 0)
    this.controls.maxDistance = 6e4
    this.focus = initial
    this.camera.position.set(0, 300, 900)
  }

  get flying(): boolean {
    return !!this.flight
  }

  setViewport(w: number, h: number): void {
    this.viewport = { w, h }
  }

  /** Marges occupées par l'interface (px) : l'astre est centré dans la zone restante. */
  setInsets(left: number, right: number, bottom: number, top = 0): void {
    this.insets = { left, right, bottom, top }
    this.offsetTarget = { x: (right - left) / 2, y: (bottom - top) / 2 }
    // une fiche qui s'ouvre pendant un vol réduit l'espace libre : l'arrivée est recadrée
    const f = this.flight
    if (f?.auto) f.d1 = this.framingDistance(f.to, f.scale)
  }

  /** Zone de la vue laissée libre par les panneaux (px). */
  private get free(): { w: number; h: number } {
    const { w, h } = this.viewport
    return { w: Math.max(160, w - this.insets.left - this.insets.right), h: Math.max(160, h - this.insets.bottom - this.insets.top) }
  }

  /** Recul supplémentaire des vues étroites (portrait), d'après la zone libre. */
  private get portrait(): number {
    const free = this.free
    return Math.min(2.6, Math.max(1, 1.6 / (free.w / free.h)))
  }

  /** Recul nécessaire pour que le cadrage tienne dans la hauteur libre (fiche en bas d'écran sur mobile). */
  private get heightFit(): number {
    return this.viewport.h / this.free.h
  }

  /** Distance de la vue d'ensemble : tout le système jusqu'à la ceinture de Kuiper. */
  overviewDistance(scale: ScaleModel): number {
    return scale.helioDistance(46 * AU_KM) * 2.0 * this.portrait * this.heightFit
  }

  /**
   * Vue éloignée de la vue d'ensemble : centrée sur un autre corps que le Soleil, ou sur le Soleil de bien plus près
   * (vol en cours compris). Une vue reculée au-delà de la vue d'ensemble n'en est pas éloignée.
   */
  awayFromOverview(scale: ScaleModel): boolean {
    if (this.focus.def.kind !== 'star') return true
    const d = this.flight ? this.flight.d1 : this.camera.position.length()
    return d < this.overviewDistance(scale) * 0.5
  }

  /** Distance de cadrage idéale pour un corps, dans la zone laissée libre par les panneaux. */
  framingDistance(n: BodyNode, scale: ScaleModel): number {
    return this.fullFraming(n, scale) * this.heightFit
  }

  /** Distance de cadrage sur toute la hauteur de la vue (le Soleil : son globe et sa couronne). */
  private fullFraming(n: BodyNode, scale: ScaleModel): number {
    const d = n.def
    const portrait = this.portrait
    if (d.kind === 'star') return n.baseRadius * 4.6 * Math.sqrt(portrait)
    // sonde : cadrage sur le corps du modèle 3D (taille réelle, ×X en mode atlas)
    if (d.kind === 'spacecraft' || d.kind === 'satellite') {
      const meta = d.kind === 'spacecraft' ? SPACECRAFT.find((s) => s.id === d.id) : SATELLITES.find((s) => s.id === d.id)
      return scale.radius((meta?.frameM ?? 3) / 1000) * 3.2
    }
    // frontière de l'héliosphère : la bulle entière, nez et départ de la queue compris
    if (d.kind === 'region') return scale.helioDistance(shellRadius(fitShell(d.id as ShellKind), NORTH) * AU_KM) * 6.4 * Math.sqrt(portrait)
    // engin posé : la région alentour (un cratère et ses abords)
    if (d.kind === 'lander') return scale.radius(LANDER_VIEW_KM) * Math.sqrt(portrait)
    // comète active : chevelure et queues ; éteinte (loin du Soleil) : cadrée sur son noyau, comme un astéroïde
    if (d.kind === 'comet' && cometActivity(d.activity ?? 1, n.helio.length() / AU_KM) >= COMET_WEAK) return Math.max(scale.radius(3e6), n.baseRadius * 40)
    // globe entouré d'espace (il occupe environ 60 % de la hauteur) ; anneaux en entier, avec un peu de marge
    const globe = n.baseRadius * (n.view?.eqFactor ?? 1)
    const rings = d.rings ? scale.radius(Math.min(d.rings.outer, (d.radiusKm || 1) * 2.4)) : 0
    return Math.max(globe * (d.kind === 'planet' ? 4.8 : 4.5), rings * 3.6) * Math.sqrt(portrait)
  }

  /** Direction d'arrivée : vue de trois quarts, côté éclairé. */
  private arrivalDir(n: BodyNode, sun: BodyNode, out: Vector3): Vector3 {
    if (n.def.kind === 'star') return out.set(0.15, 0.42, 1).normalize()
    // héliosphère : de profil, un peu au-dessus de l'écliptique (le nez d'un côté, la queue de l'autre)
    if (n.def.kind === 'region') return out.copy(UP).cross(NOSE).normalize().multiplyScalar(0.94).addScaledVector(UP, 0.34).normalize()
    // engin posé : depuis le sud, le nord de l'astre vers le haut de l'image
    if (n.def.kind === 'lander' && n.parent) {
      const normal = _a.subVectors(n.display, n.parent.display).normalize()
      const north = _b.set(0, 1, 0).applyQuaternion(n.parent.quat)
      north.addScaledVector(normal, -north.dot(normal))
      if (north.lengthSq() < 1e-10) north.set(1, 0, 0).addScaledVector(normal, -normal.x)
      north.normalize()
      return out.copy(normal).multiplyScalar(Math.cos(LANDER_TILT)).addScaledVector(north, -Math.sin(LANDER_TILT)).normalize()
    }
    // satellite : au-dessus, de côté et un peu en arrière, la Terre en toile de fond ;
    // l'écart au nadir se resserre avec l'altitude pour que le globe reste dans le cadre
    const sat = n.sat
    if (sat) {
      const q = sat.orbitQ
      const zenith = _a.set(0, -1, 0).applyQuaternion(q) // le nadir est +Y
      _b.copy(n.helio).negate().normalize() // vers le Soleil
      const side = _dir.set(0.62, 0, -0.32).applyQuaternion(q).addScaledVector(_b, 0.35)
      side.addScaledVector(zenith, -side.dot(zenith)).normalize()
      const theta = Math.min(0.98, Math.asin(Math.min(1, EARTH_RADIUS_KM / Math.max(EARTH_RADIUS_KM, n.rel.length()))) + 0.12)
      return out.copy(zenith).multiplyScalar(Math.cos(theta)).addScaledVector(side, Math.sin(theta)).normalize()
    }
    // sonde : vue de trois quarts côté éclairé (cellules solaires et faces dorées visibles) ;
    // Parker, bouclier face au Soleil, est montrée depuis l'ombre avec le Soleil en toile de fond
    const craft = n.craft?.model
    if (craft?.view) return out.copy(craft.view).applyQuaternion(craft.root.quaternion).normalize()
    if (craft) {
      const q = craft.root.quaternion
      _b.copy(n.helio).negate().normalize() // vers le Soleil
      const towardSun = craft.pointing === 'sun' ? -0.4 : 0.55
      return out
        .copy(_b)
        .multiplyScalar(towardSun)
        .add(_a.set(1, 0, 0).applyQuaternion(q).multiplyScalar(0.72))
        .add(_a.set(0, 1, 0).multiplyScalar(0.35))
        .normalize()
    }
    _a.subVectors(sun.display, n.display).normalize()
    _b.crossVectors(UP, _a).normalize()
    return out
      .copy(_a)
      .multiplyScalar(0.62)
      .addScaledVector(_b, 0.72)
      .addScaledVector(UP, 0.3)
      .normalize()
  }

  flyTo(target: BodyNode, sun: BodyNode, scale: ScaleModel, opts: { distance?: number; duration?: number } = {}): void {
    const from = this.flight ? this.flight.to : this.focus
    if (this.flight) this.finishFlight('replaced')
    const d0 = this.camera.position.length()
    const d1 = opts.distance ?? this.framingDistance(target, scale)
    const travel = Math.max(1e-9, from.display.distanceTo(target.display))
    const ratio = Math.abs(Math.log10(Math.max(d0, d1) / Math.min(d0, d1)))
    const span = Math.log10(Math.max(1, travel / Math.max(d0, d1)))
    const duration = opts.duration ?? Math.min(5.2, 1.6 + 0.35 * ratio + 0.55 * span)
    this.flight = {
      from,
      to: target,
      t: 0,
      duration,
      d0,
      d1,
      dir0: this.camera.position.clone().normalize(),
      dir1: this.arrivalDir(target, sun, new Vector3()),
      // recul en arc : à mi-parcours, la caméra voit à la fois le départ et l'arrivée
      mid: 0.7 * travel > Math.max(d0, d1) ? 0.7 * travel : 0,
      auto: opts.distance === undefined,
      scale,
      arriving: false,
    }
    this.controls.enabled = false
    this.focus = target
    target.view?.requestHi()
    // autour d'un satellite artificiel, la Terre emplit l'arrière-plan : cartes haute résolution
    if (target.def.kind === 'satellite' || target.def.kind === 'lander') target.parent?.view?.requestHi()
    this.onFocusChange?.(target)
  }

  private finishFlight(how: 'arrived' | 'replaced'): void {
    const f = this.flight
    if (!f) return
    this.flight = null
    this.controls.enabled = true
    this.controls.target.set(0, 0, 0)
    if (how === 'arrived' && !f.arriving) this.onArriving?.()
  }

  /** Conserve le cadrage lors d'un changement d'échelle (atlas ↔ réel). */
  private referenceLength(scale: ScaleModel): number {
    const n = this.focus
    if (n.def.kind === 'star') return this.sunClose ? n.baseRadius : scale.helioDistance(5 * AU_KM)
    if (n.def.kind === 'region') return scale.helioDistance(100 * AU_KM)
    return n.baseRadius
  }

  update(dt: number, scale: ScaleModel, scaleChanged: boolean, aspect: number): void {
    this.camera.aspect = aspect
    // la référence ne change pas en cours de transition d'échelle (elle fausserait le rapport)
    if (!scaleChanged) this.sunClose = this.focus.def.kind === 'star' && this.camera.position.length() < this.focus.baseRadius * 30
    const ref = this.referenceLength(scale)
    if (scaleChanged && this.lastRef > 0 && !this.flight) {
      this.camera.position.multiplyScalar(ref / this.lastRef)
    }
    this.lastRef = ref

    // caméra embarquée : autour d'un satellite, elle tourne avec son repère orbital ;
    // au-dessus d'un engin posé, avec l'astre (le site reste sous les yeux pendant que la planète tourne)
    // (seulement de près ou en vol vers lui : visé de loin, un satellite ferait tournoyer la vue au rythme de son orbite)
    const near = !!this.flight || this.camera.position.length() < this.framingDistance(this.focus, scale) * 6
    const frameQ = near ? (this.focus.sat?.orbitQ ?? (this.focus.def.kind === 'lander' ? this.focus.parent?.quat : undefined)) : undefined
    if (frameQ) {
      if (this.satFrame?.id === this.focus.id) {
        _q.copy(frameQ).multiply(_qi.copy(this.satFrame.q).invert())
        this.camera.position.applyQuaternion(_q)
        this.flight?.dir1.applyQuaternion(_q)
        this.satFrame.q.copy(frameQ)
      } else this.satFrame = { id: this.focus.id, q: frameQ.clone() }
    } else this.satFrame = null

    const f = this.flight
    if (f) {
      f.t = Math.min(1, f.t + dt / f.duration)
      // fin de vol ralentie (expo) : la caméra n'avance presque plus, l'arrivée peut s'annoncer (fiche du corps)
      if (!f.arriving && (1 - f.t) * f.duration <= Math.min(ARRIVING_S, ARRIVING_FRACTION * f.duration)) {
        f.arriving = true
        this.onArriving?.()
      }
      const s = expoInOut(f.t)
      // origine : interpolation entre deux corps en mouvement, posée un peu avant la fin du zoom. Le trajet peut
      // valoir des milliers de fois la distance finale de la caméra : la moindre vitesse résiduelle à l'arrivée
      // se verrait, d'où l'arrêt en douceur (settle) par-dessus la courbe expo
      this.origin.copy(f.from.display).lerp(f.to.display, settle(expoInOut(Math.min(1, f.t * 1.08))))
      // zoom logarithmique entre les deux distances, combiné en douceur au recul (valeur absolue,
      // indépendante de l'écart d'échelle entre départ et arrivée — ex. d'une sonde à une planète)
      const base = Math.exp(Math.log(f.d0) + (Math.log(f.d1) - Math.log(f.d0)) * s)
      const dist = Math.hypot(base, f.mid * Math.sin(Math.PI * f.t) ** 2)
      _dir.copy(f.dir0).lerp(f.dir1, s).normalize()
      if (_dir.lengthSq() < 0.5) _dir.copy(f.dir1)
      this.camera.position.copy(_dir).multiplyScalar(dist)
      this.camera.lookAt(0, 0, 0)
      if (f.t >= 1) {
        this.origin.copy(f.to.display)
        this.finishFlight('arrived')
      }
    } else {
      this.origin.copy(this.focus.display)
    }

    // limites de zoom
    const kind = this.focus.def.kind
    const minR =
      kind === 'star'
        ? this.focus.baseRadius * 1.3
        : kind === 'spacecraft' || kind === 'satellite'
          ? this.focus.baseRadius * 0.3
          : kind === 'lander'
            ? scale.radius(LANDER_MIN_KM)
            : kind === 'region'
              ? scale.helioDistance(AU_KM)
            : this.focus.displayRadius * (this.focus.view?.eqFactor ?? 1) * 1.12
    this.controls.minDistance = Math.max(1e-7, minR)
    // assez loin pour embrasser l'héliosphère entière, queue comprise
    this.controls.maxDistance = scale.helioDistance(12000 * AU_KM)
    if (!this.flight) this.controls.update(dt)
    // au-dessus d'un engin posé, la caméra ne passe jamais sous la surface de l'astre
    const ground = kind === 'lander' ? this.focus.parent : null
    if (ground && !this.flight) {
      const center = _a.subVectors(ground.display, this.focus.display)
      const off = _b.subVectors(this.camera.position, center)
      const floor = ground.displayRadius * (ground.view?.eqFactor ?? 1) + scale.radius(LANDER_MIN_ALT_KM)
      if (off.length() < floor) this.camera.position.copy(center).addScaledVector(off.normalize(), floor)
    }
    // décalage de projection lissé
    const k = 1 - Math.exp(-dt * 5)
    this.offset.x += (this.offsetTarget.x - this.offset.x) * k
    this.offset.y += (this.offsetTarget.y - this.offset.y) * k
    const { w, h } = this.viewport
    if (Math.abs(this.offset.x) > 0.5 || Math.abs(this.offset.y) > 0.5) this.camera.setViewOffset(w, h, this.offset.x, this.offset.y, w, h)
    else if (this.camera.view) this.camera.clearViewOffset()
    // plans de découpe adaptés à la distance
    const dist = this.camera.position.length()
    this.camera.near = Math.max(1e-13, Math.min(dist * 1e-3, (dist - minR / 1.12) * 0.25))
    // le plan lointain porte le même facteur que la profondeur logarithmique (voir depth.ts)
    this.camera.far = FAR_PLANE * DEPTH_SCALE
    this.camera.updateProjectionMatrix()
  }
}
