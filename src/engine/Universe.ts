import { AmbientLight, DirectionalLight, Group, PerspectiveCamera, PointLight, Vector2, Vector3, Vector4 } from 'three'
import { AU_KM, SUN_RADIUS_KM } from '../astro/constants'
import { bodyOrientation, relativePosition } from '../astro/ephemeris'
import type { SpacecraftTracks } from '../astro/spacecraft'
import { landerEnd } from '../astro/surface'
import { CATALOG } from '../data/catalog'
import { LANDER_BY_ID } from '../data/landers'
import { SATELLITES } from '../data/satellites'
import type { BodyDef } from '../data/types'
import { BodyView, minorStretch, type BodyShading } from '../objects/BodyView'
import { procAlbedo } from '../shaders/body'
import { CometView } from '../objects/CometView'
import { LanderView } from '../objects/LanderView'
import { MinorMoons } from '../objects/MinorMoons'
import { OrbitTrack } from '../objects/OrbitTrack'
import type { SatelliteSwarm } from '../objects/SatelliteSwarm'
import { SatelliteView } from '../objects/SatelliteView'
import { SpacecraftView } from '../objects/SpacecraftView'
import { SunView } from '../objects/SunView'
import { BodyNode } from './BodyNode'
import type { FrameContext } from './frame'
import type { LayerWeights } from './layers'
import { pickEclipseOccluders } from './passes/eclipses'
import { computeOcclusion, pickNode, skyOcclusion } from './passes/occlusion'
import { approach, helioFadeFor, OrbitPass } from './passes/orbits'
import { projectNodes } from './passes/screen'
import { computeVisibility } from './passes/visibility'
import { smoothstep, type ScaleModel } from './ScaleModel'
import type { TextureStore } from './textures'

const _v = new Vector3()
const _w = new Vector3()
const _sunPos = new Vector3()
const _occ = new Vector3()

/**
 * L'univers simulé : graphe des corps, éphémérides (double précision), positions affichées (compression),
 * puis, à chaque image, synchronisation des objets three.js placés relativement à l'origine flottante.
 * Les étapes de calcul (projection, visibilité, occultation, éclipses, orbites) vivent dans `passes/`.
 */
export class Universe {
  readonly nodes: BodyNode[] = []
  readonly byId = new Map<string, BodyNode>()
  readonly root = new Group()
  private readonly orbitsGroup = new Group()
  private readonly minorGroups = new Map<string, MinorMoons>()
  private readonly orbits = new OrbitPass(this.orbitsGroup)
  tracks: SpacecraftTracks | null = null
  /** nuage des satellites actifs (chargé en tâche de fond) */
  swarm: SatelliteSwarm | null = null
  sunNode!: BodyNode
  readonly sunLight: PointLight
  /** lumière d'appoint venant de la caméra : les sondes restent lisibles côté ombre */
  readonly fillLight: DirectionalLight
  /** système actuellement « actif » (focus sur la planète ou l'un de ses satellites) */
  activeSystem: string | null = null
  /** présence (0 → 1) de chaque système récemment actif : petites lunes et écheveau de leurs orbites en fondu */
  private systemFade = new Map<string, number>()
  /** présence adoucie d'un système (0 hors du système actif, 1 une fois le fondu terminé) */
  readonly systemWeight = (id: string): number => {
    const v = this.systemFade.get(id) ?? 0
    return v * v * (3 - 2 * v)
  }
  selectedId: string | null = null
  hoveredId: string | null = null
  focusId = 'sun'
  /** dernière image : horloge, caméra et fenêtre (pour les requêtes écran entre deux images) */
  private lastTime = NaN
  private lastCamera?: PerspectiveCamera
  private lastViewport = { w: 1, h: 1 }
  /** dernier résultat de pickPath (le calcul est réutilisé tant que le pointeur et l'image n'ont guère changé) */
  private pathCache = { x: NaN, y: NaN, time: NaN, node: null as BodyNode | null }
  private shading: BodyShading = { sunPos: new Vector3(), sunAngR: 0.005, light: 1, occluders: [new Vector4(), new Vector4(), new Vector4(), new Vector4()], occCount: 0 }

  constructor(
    private store: TextureStore,
    private resolution: Vector2,
  ) {
    this.root.add(this.orbitsGroup)
    // éclairage des matériaux physiques (modèles des sondes) : lumière ponctuelle au Soleil,
    // sans atténuation (même convention que les shaders des astres), et faible lumière d'appoint
    this.sunLight = new PointLight(0xfff3e2, Math.PI * 1.05, 0, 0)
    this.fillLight = new DirectionalLight(0xc8d4ff, 1.0)
    this.root.add(this.sunLight, this.fillLight, this.fillLight.target, new AmbientLight(0x8a96b8, 0.08))
    // création des nœuds (parents d'abord)
    const pending = [...CATALOG]
    const order: BodyDef[] = []
    const placed = new Set<string>()
    while (pending.length) {
      const before = pending.length
      for (let i = pending.length - 1; i >= 0; i--) {
        const d = pending[i]
        if (!d.parent || placed.has(d.parent)) {
          order.push(d)
          placed.add(d.id)
          pending.splice(i, 1)
        }
      }
      // aucun corps placé à ce passage : parents introuvables (le catalogue écarte déjà les orphelins), ou cycle. Ces
      // corps sont laissés de côté plutôt que de figer la page.
      if (pending.length === before) {
        console.warn('Le planétaire : corps sans parent placé, écartés :', pending.map((d) => d.id).join(', '))
        break
      }
    }
    for (const def of order) {
      const parent = def.parent ? this.byId.get(def.parent)! : null
      const node = new BodyNode(def, parent)
      node.system = def.kind === 'moon' || def.kind === 'satellite' || def.kind === 'lander' ? def.parent : null
      parent?.children.push(node)
      this.nodes.push(node)
      this.byId.set(def.id, node)
    }
    this.sunNode = this.byId.get('sun')!
    // tri des enfants par demi-grand axe
    for (const n of this.nodes) n.children.sort((a, b) => (a.def.info.semiMajorKm ?? 0) - (b.def.info.semiMajorKm ?? 0))
    this.buildViews()
  }

  private buildViews(): void {
    const sun = new SunView(this.store, this.resolution)
    this.sunNode.sun = sun
    this.root.add(sun.group)

    const minorByParent = new Map<string, BodyNode[]>()
    for (const node of this.nodes) {
      const d = node.def
      if (d.kind === 'star') continue
      if (d.kind === 'spacecraft') {
        node.craft = new SpacecraftView(d.id, d.color, this.resolution)
        this.root.add(node.craft.group)
        this.orbitsGroup.add(node.craft.path, node.craft.localPath)
        continue
      }
      // frontières de l'héliosphère : dessinées par Heliosphere (moteur), sans vue propre
      if (d.kind === 'region') continue
      if (d.kind === 'lander') {
        node.lander = new LanderView(d, this.resolution)
        this.root.add(node.lander.group)
        this.orbitsGroup.add(node.lander.trackGroup)
        continue
      }
      if (d.kind === 'satellite') {
        const meta = SATELLITES.find((s) => s.id === d.id)
        node.sat = new SatelliteView(d.id, d.color, this.resolution, meta?.attitude ?? 'lvlh')
        this.root.add(node.sat.group)
        node.orbit = new OrbitTrack(d, d.color, { width: 1.1, opacity: 0.5, segments: 256, trail: 1.5, trailLength: 0.25 })
        this.orbitsGroup.add(node.orbit.line)
        continue
      }
      if (d.kind === 'moon' && !d.major) {
        const list = minorByParent.get(d.parent!) ?? []
        list.push(node)
        minorByParent.set(d.parent!, list)
        // petites lunes intérieures (Naïade, Cordélia, Méthone…) : orbite tracée comme celle des grandes,
        // les irrégulières lointaines restant dans l'écheveau
        if (d.group === 'inner' || d.group === 'regular') this.addOrbit(node)
        continue
      }
      node.view = new BodyView(d, this.store)
      this.root.add(node.view.group)
      if (d.kind === 'comet') {
        node.comet = new CometView(d.activity ?? 1, this.resolution)
        this.root.add(node.comet.group)
      }
      this.addOrbit(node)
    }
    for (const [parent, list] of minorByParent) {
      const g = new MinorMoons(
        parent,
        list.map((n) => n.id),
        list.map((n) => minorColor(n.def)),
        list.map((n) => minorStretch(n.def.surface.seed ?? 1)),
      )
      list.forEach((n, k) => (n.minor = { group: g, index: k }))
      this.minorGroups.set(parent, g)
      this.root.add(g.mesh)
      this.orbits.addYarn(parent, lighten(this.byId.get(parent)!.def.color))
    }
  }

  private addOrbit(node: BodyNode): void {
    const d = node.def
    const isMoon = d.kind === 'moon'
    node.orbit = new OrbitTrack(d, isMoon ? lighten(d.color) : d.color, {
      width: d.kind === 'planet' ? 1.5 : isMoon ? 1.2 : 1.15,
      opacity: d.kind === 'planet' ? 0.75 : d.kind === 'comet' ? 0.55 : isMoon ? 0.6 : 0.5,
      segments: d.kind === 'comet' ? 720 : isMoon ? 256 : 512,
      trail: 1.5,
      // longueur de la traînée lumineuse (fraction d'orbite)
      trailLength: d.kind === 'comet' ? 0.08 : isMoon ? 0.2 : d.kind === 'planet' ? 0.15 : 0.12,
    })
    this.orbitsGroup.add(node.orbit.line)
  }

  node(id: string): BodyNode | undefined {
    return this.byId.get(id)
  }

  setSwarm(s: SatelliteSwarm): void {
    this.swarm = s
    this.root.add(s.group)
  }

  // ------------------------------------------------------------------------------ simulation

  /** Étape 1 : éphémérides (double précision). */
  computeEphemerides(jd: number): void {
    for (const n of this.nodes) {
      const d = n.def
      if (d.kind === 'star') {
        n.helio.set(0, 0, 0)
        continue
      }
      if (d.kind === 'spacecraft') {
        n.valid = !!this.tracks && relativePosition(d, jd, n.rel, this.tracks)
        if (n.valid) n.helio.copy(n.rel)
        continue
      }
      if (d.kind === 'lander') {
        // avant son arrivée sur le sol, l'engin n'existe pas ; ensuite, il y reste
        n.valid = jd >= (d.validFrom ?? -Infinity)
        if (!n.valid) continue
      }
      if (d.kind === 'satellite') {
        // hors de la période où les éléments ont un sens (avant le lancement, longtemps après leur époque)
        n.valid = jd >= (d.validFrom ?? -Infinity) && jd <= (d.validUntil ?? Infinity)
        if (!n.valid) continue
        relativePosition(d, jd + 1e-4, _v)
        relativePosition(d, jd - 1e-4, _w)
        n.vel.subVectors(_v, _w).divideScalar(2e-4)
      }
      relativePosition(d, jd, n.rel, this.tracks)
      if (n.parent && n.parent.def.kind !== 'star') n.helio.copy(n.parent.helio).add(n.rel)
      else n.helio.copy(n.rel)
      if (d.kind === 'comet') {
        relativePosition(d, jd + 0.5, _v)
        relativePosition(d, jd - 0.5, _w)
        n.vel.subVectors(_v, _w)
      }
    }
  }

  /** Étape 2 : positions affichées et rayons de base. */
  computeDisplay(scale: ScaleModel): void {
    for (const n of this.nodes) {
      const d = n.def
      if (d.kind === 'star') {
        n.display.set(0, 0, 0)
        n.baseRadius = scale.sunRadius(SUN_RADIUS_KM)
        continue
      }
      n.baseRadius = scale.radius(d.radiusKm)
      if (!n.valid) continue
      if (n.system && n.parent) {
        scale.mapLocal(n.system, n.rel, _v)
        n.display.copy(n.parent.display).add(_v)
      } else if (!d.anchor) {
        scale.mapHelio(n.helio, n.display)
        if (d.kind === 'comet' || d.kind === 'spacecraft' || d.kind === 'asteroid') this.blendSoi(n, scale)
      }
    }
    // sondes rattachées à l'échelle locale d'un astre (James Webb autour de L2) : après lui
    for (const n of this.nodes) {
      const a = n.def.anchor && n.valid ? this.byId.get(n.def.anchor) : null
      if (!a) continue
      scale.mapLocal(a.id, _v.subVectors(n.helio, a.helio), _w)
      n.display.copy(a.display).add(_w)
    }
  }

  /** Objets héliocentriques traversant la sphère d'influence d'une planète : compression locale. */
  private blendSoi(n: BodyNode, scale: ScaleModel): void {
    for (const [id, sys] of scale.systems) {
      const p = this.byId.get(id)
      if (!p) continue
      _v.subVectors(n.helio, p.helio)
      const rho = _v.length()
      if (rho > sys.soiKm) continue
      const w = 1 - smoothstep(0.6, 1.0, rho / sys.soiKm)
      scale.mapLocal(id, _v, _w).add(p.display)
      n.display.lerp(_w, w)
      return
    }
  }

  /** Planète dont la sphère d'influence contient actuellement la sonde (pour sa trajectoire locale). */
  soiPlanetOf(n: BodyNode, scale: ScaleModel): string | null {
    for (const [id, sys] of scale.systems) {
      const p = this.byId.get(id)
      if (p && _v.subVectors(n.helio, p.helio).length() < sys.soiKm * 0.9) return id
    }
    return null
  }

  // ------------------------------------------------------------------------------ vues

  /** Étape 3 : visibilité, rayons apparents, vues, orbites (après placement de la caméra). */
  updateViews(
    camera: PerspectiveCamera,
    origin: Vector3,
    viewport: { w: number; h: number },
    layers: LayerWeights,
    scale: ScaleModel,
    time: number,
    jd: number,
    pixelRatio: number,
  ): void {
    const focus = this.byId.get(this.focusId)
    const dt = Number.isNaN(this.lastTime) ? 0 : Math.min(0.1, Math.max(0, time - this.lastTime))
    this.lastTime = time
    this.lastCamera = camera
    this.lastViewport = viewport
    const ctx: FrameContext = {
      camera,
      origin,
      viewport,
      layers,
      scale,
      time,
      dt,
      jd,
      pixelRatio,
      sunNode: this.sunNode,
      focus,
      focusId: this.focusId,
      selectedId: this.selectedId,
      hoveredId: this.hoveredId,
    }
    _sunPos.copy(this.sunNode.display).sub(origin)
    this.activeSystem = focus ? (focus.system ?? (focus.children.length ? focus.id : null)) : null
    this.updateSystemFade(dt)

    projectNodes(this.nodes, camera, origin, viewport)
    computeVisibility(this.nodes, layers, ctx, this.systemWeight)
    computeOcclusion(this.nodes)

    this.updateLights(camera.position, time)
    this.updateCrafts(ctx)
    for (const n of this.nodes) {
      if (n.minor) this.detailMinor(n, ctx)
      if (n.view) this.updateBodyView(n, ctx)
      if (n.minor) {
        _v.copy(n.display).sub(origin)
        // globe détaillé : orientation déjà calculée par updateBodyView
        if (n.fade > 0.003 && !n.view) bodyOrientation(n.def, jd, n.rel, n.quat)
        // vue de près, la petite lune a son propre globe : son instance s'efface (fondu enchaîné, sans creux)
        n.minor.group.set(n.minor.index, _v, n.quat, n.displayRadius, n.fade * Math.min(1, 2 * (1 - n.detail)))
      }
      if (n.comet) n.comet.update(n.helio, n.vel, n.display, origin, scale, time, n.fade)
      if (n.sat) this.updateSatellite(n, ctx)
      if (n.lander) this.updateLander(n, ctx)
    }
    for (const [parentId, g] of this.minorGroups) this.commitMinor(g, this.byId.get(parentId)!, origin)
    this.updateSwarm(ctx)
    this.orbits.update(this.nodes, this.byId, ctx, this.systemWeight)
  }

  /** Le système actif apparaît en fondu, le précédent s'efface de même. */
  private updateSystemFade(dt: number): void {
    const active = this.activeSystem
    if (active && !this.systemFade.has(active)) this.systemFade.set(active, 0)
    for (const [id, v] of this.systemFade) {
      const next = Math.min(1, Math.max(0, v + (id === active ? dt : -dt) / SYSTEM_FADE_S))
      if (next === 0 && id !== active) this.systemFade.delete(id)
      else this.systemFade.set(id, next)
    }
  }

  /** Lumières des matériaux physiques (Soleil, appoint depuis la caméra) et photosphère. */
  private updateLights(camPos: Vector3, time: number): void {
    const sun = this.sunNode
    this.sunLight.position.copy(_sunPos)
    this.fillLight.position.copy(camPos)
    this.fillLight.target.position.set(0, 0, 0)
    if (sun.sun) {
      sun.sun.group.position.copy(_sunPos)
      // disque au rayon affiché (de loin, une taille minimale à l'écran : passes/screen.ts), effets au rayon vrai
      sun.sun.update(sun.displayRadius, sun.baseRadius / Math.max(sun.camDist, sun.baseRadius * 1.01), time)
    }
  }

  /** Sondes : modèle 3D, trajectoire héliocentrique et trajectoire locale autour d'une planète. */
  private updateCrafts(ctx: FrameContext): void {
    if (!this.tracks) return
    const { layers, scale, jd, origin, pixelRatio } = ctx
    const paths = layers.orbits + layers.trails > 0.003
    for (const n of this.nodes) {
      if (!n.craft) continue
      const vis = n.fade > 0.003
      n.craft.group.visible = vis
      // une sonde rattachée à un astre n'a de trajectoire lisible que relative à lui
      n.craft.path.visible = vis && paths && !n.def.anchor
      n.craft.path.setParts(layers.orbits, layers.trails)
      n.craft.localPath.setParts(layers.orbits, layers.trails)
      if (!vis) {
        n.craft.localPath.visible = false
        continue
      }
      n.craft.rebuild(this.tracks, scale)
      n.craft.setHead(jd)
      n.craft.group.position.copy(n.display).sub(origin)
      n.craft.updateModel({
        helio: n.helio,
        earthHelio: this.byId.get('earth')!.helio,
        scaleX: scale.params.X,
        screenRadius: n.sr,
        opacity: n.fade,
        jd,
        time: ctx.time,
      })
      n.craft.path.position.copy(origin).negate()
      const planet = n.def.anchor ?? this.soiPlanetOf(n, scale)
      n.craft.updateLocal(this.tracks, scale, planet && paths ? planet : null, jd)
      if (planet) n.craft.localPath.position.copy(this.byId.get(planet)!.display).sub(origin)
      const hl = n.id === ctx.selectedId || n.id === ctx.hoveredId || n.id === ctx.focusId
      n.craft.glow = approach(n.craft.glow, hl ? 1 : 0, ctx.dt)
      // tout près du modèle 3D, sa propre trajectoire s'efface (elle le traverserait)
      const closeFade = smoothstep(n.baseRadius * 40, n.baseRadius * 400, n.camDist)
      const context = n.id === ctx.focusId ? closeFade : helioFadeFor(ctx.focus, ctx.camera.position)
      n.craft.path.uniforms.uOpacity.value = (0.12 + 0.83 * n.craft.glow) * context * n.fade
      n.craft.localPath.uniforms.uOpacity.value = 0.7 * closeFade * n.fade
      n.craft.path.uniforms.uWidth.value = 1.3 * pixelRatio
      n.craft.localPath.uniforms.uWidth.value = 1.1 * pixelRatio
    }
  }

  /**
   * Petite lune vue de près (plus de DETAIL_PX de rayon à l'écran, ou suivie) : elle quitte le rendu en série pour un
   * globe détaillé — sa forme propre, sa surface procédurale (cratères, régolithe, relief) —, créé à la demande et
   * libéré une fois redevenue petite (écart entre les deux seuils : pas de va-et-vient). Le passage de l'un à l'autre
   * se fait en fondu enchaîné.
   */
  private detailMinor(n: BodyNode, ctx: FrameContext): void {
    const focus = n.id === this.focusId
    const { w, h } = ctx.viewport
    // dans le champ (disque compris) : pas de globe construit pour une lune hors de vue ou derrière la caméra
    const inView = n.inFront && n.sx > -n.sr && n.sx < w + n.sr && n.sy > -n.sr && n.sy < h + n.sr
    if (n.fade > 0.003 && (focus ? n.sr > 3 : n.sr > DETAIL_PX && inView)) n.detailWanted = true
    else if (n.fade <= 0.003 || (n.sr < DETAIL_PX * 0.6 && !focus)) n.detailWanted = false
    if (n.detailWanted && !n.view) {
      n.view = new BodyView(n.def, this.store)
      this.root.add(n.view.group)
    }
    if (!n.view) return
    n.detail = Math.min(1, Math.max(0, n.detail + (n.detailWanted ? ctx.dt : -ctx.dt) / DETAIL_FADE_S))
    if (n.detail === 0 && !n.detailWanted) {
      this.root.remove(n.view.group)
      n.view.dispose()
      n.view = undefined
    }
  }

  /**
   * Éclairage des petites lunes d'une planète en rendu en série, le même que celui de leurs globes détaillés (le
   * fondu de l'un à l'autre ne change pas leur luminosité) : intensité selon la distance au Soleil — celle de la
   * planète, commune à toutes — et ombre de la planète.
   */
  private commitMinor(g: MinorMoons, parent: BodyNode, origin: Vector3): void {
    const rSun = Math.max(parent.helio.length(), 1)
    const light = Math.min(1.6, Math.max(0.5, Math.pow(rSun / AU_KM, -0.3)))
    // planète gonflée (vue lointaine) : pas d'ombre, comme pour les globes (passes/eclipses.ts)
    const shadow = parent.displayRadius <= parent.baseRadius * 1.05
    _occ.copy(parent.display).sub(origin)
    g.commit(_sunPos, light, Math.min(0.5, SUN_RADIUS_KM / rSun), _occ, shadow ? parent.baseRadius * (parent.view?.eqFactor ?? 1) : 0)
  }

  /** Globe d'un corps majeur : position, orientation, éclairage et éclipses. */
  private updateBodyView(n: BodyNode, ctx: FrameContext): void {
    const v = n.view!
    const vis = n.fade > 0.003
    v.group.visible = vis
    if (!vis) return
    // au-delà de quelques pixels, la vignette ne suffit plus : la carte 2k est demandée
    if (n.sr > 10 || n.id === this.focusId) v.requestLo()
    // petite lune : fondu enchaîné avec son instance (chacun opaque sur la moitié du fondu : pas de creux)
    v.setOpacity(Math.min(1, n.fade) * (n.minor ? Math.min(1, 2 * n.detail) : 1))
    v.group.position.copy(n.display).sub(ctx.origin)
    bodyOrientation(n.def, ctx.jd, n.rel, n.quat)
    v.group.quaternion.copy(n.quat)
    v.group.scale.setScalar(n.displayRadius)
    if (v.rings) {
      // anneaux estompés quand le corps est gonflé pour rester visible (vue lointaine)
      v.rings.material.uniforms.uFade.value = smoothstep(4, 1.5, n.displayRadius / n.baseRadius) * n.fade
    }
    const s = this.shading
    s.sunPos.copy(_sunPos)
    const rSun = Math.max(n.helio.length(), 1)
    s.sunAngR = Math.min(0.5, SUN_RADIUS_KM / rSun)
    s.light = Math.min(1.6, Math.max(0.5, Math.pow(rSun / AU_KM, -0.3)))
    pickEclipseOccluders(n, this.sunNode, ctx.origin, s)
    v.update(n.displayRadius, s, ctx.time, ctx.jd, n.sr)
  }

  /** Engin posé : point lumineux, et tracé parcouru (dans le repère de l'astre) quand on s'en approche. */
  private updateLander(n: BodyNode, ctx: FrameContext): void {
    const v = n.lander!
    const p = n.parent!
    const { layers, origin, scale, jd, pixelRatio } = ctx
    const vis = n.valid && n.fade > 0.003
    v.group.visible = vis
    v.glow = approach(v.glow, n.id === ctx.selectedId || n.id === ctx.hoveredId || n.id === ctx.focusId ? 1 : 0, ctx.dt)
    if (vis) {
      v.group.position.copy(n.display).sub(origin)
      const meta = LANDER_BY_ID.get(n.id)
      v.setMarker(n.fade, !!meta && jd > landerEnd(meta))
    }
    const line = v.track
    if (!line) return
    // de loin, quelques kilomètres de route ne feraient qu'un gribouillis : tracé montré de près seulement
    const near = smoothstep(220, 700, p.displayRadius * p.pxPerUnit)
    const weight = near * layers.landers * Math.max(layers.orbits, layers.trails)
    const show = n.valid && weight > 0.003 && p.fade > 0.003
    v.trackGroup.visible = show
    if (!show) return
    v.trackGroup.position.copy(p.display).sub(origin)
    v.trackGroup.quaternion.copy(p.quat)
    v.trackGroup.scale.setScalar(scale.radius(1))
    const r = p.def.radiusKm
    v.updateTrack(jd, p.def.radii ?? [r, r, r])
    line.setParts(layers.orbits, layers.trails)
    line.uniforms.uOpacity.value = (0.6 + 0.4 * v.glow) * weight
    line.uniforms.uWidth.value = (1.3 + 0.7 * v.glow) * pixelRatio
    line.uniforms.uDepthBias.value = scale.radius(0.5)
  }

  /** Satellite artificiel : l'attitude est tenue à jour même hors de vue (elle sert au cadrage d'arrivée des vols). */
  private updateSatellite(n: BodyNode, ctx: FrameContext): void {
    n.sat!.group.visible = n.fade > 0.003
    if (!n.valid) return
    n.sat!.group.position.copy(n.display).sub(ctx.origin)
    _w.copy(n.helio).negate().normalize()
    n.sat!.update({ rel: n.rel, vel: n.vel, sun: _w, scaleX: ctx.scale.params.X, screenRadius: n.sr, opacity: n.fade })
  }

  /** Nuage des satellites actifs autour de la Terre, à l'échelle du système terrestre. */
  private updateSwarm(ctx: FrameContext): void {
    const s = this.swarm
    if (!s) return
    const earth = this.byId.get('earth')!
    // visible dès que l'orbite géostationnaire couvre quelques dizaines de pixels
    const geoPx = ctx.scale.localDistance('earth', 42164) * earth.pxPerUnit
    const opacity = ctx.layers.satcloud * smoothstep(12, 40, geoPx) * (earth.displayRadius > earth.baseRadius * 1.5 ? 0 : 1)
    s.group.position.copy(earth.display).sub(ctx.origin)
    s.group.scale.setScalar(ctx.scale.params.X / 1e6)
    _w.copy(earth.helio).negate().normalize()
    s.update(ctx.jd, _w, opacity, ctx.pixelRatio, ctx.time, ctx.layers.orbits)
  }

  // ------------------------------------------------------------------------------ requêtes écran

  /** Part masquée d'un point du ciel (étoile à l'infini) par les globes, de 0 à 1. */
  skyOcclusion(x: number, y: number): number {
    return skyOcclusion(this.nodes, x, y)
  }

  /** Corps sous le curseur (pixels CSS), par proximité écran. */
  pick(x: number, y: number): BodyNode | null {
    return pickNode(this.nodes, x, y)
  }

  /**
   * Corps dont l'orbite (ou la trajectoire, pour une sonde) passe sous le curseur, à quelques pixels près.
   * Seules les parties nettement visibles du tracé comptent ; la plus proche l'emporte.
   */
  pickPath(x: number, y: number): BodyNode | null {
    const camera = this.lastCamera
    if (!camera) return null
    const c = this.pathCache
    if (Math.abs(x - c.x) + Math.abs(y - c.y) < 1 && Math.abs(this.lastTime - c.time) < 0.1) return c.node
    let best: BodyNode | null = null
    let bestScore = Infinity
    for (const n of this.nodes) {
      const lines = n.orbit ? [n.orbit.line] : n.craft ? [n.craft.path, n.craft.localPath] : n.lander?.track ? [n.lander.track] : null
      if (!lines || n.fade < 0.3) continue
      for (const line of lines) {
        const d = line.distanceTo(x, y, camera, this.lastViewport, PATH_MIN_ALPHA, PATH_PICK_PX)
        if (d > PATH_PICK_PX) continue
        // orbites qui se croisent : à quelques pixels près, le corps le plus important l'emporte
        const score = d + n.def.priority
        if (score < bestScore) {
          bestScore = score
          best = n
        }
      }
    }
    Object.assign(c, { x, y, time: this.lastTime, node: best })
    return best
  }
}

/** Durée (s) du fondu d'apparition ou d'effacement d'un système (petites lunes, écheveau d'orbites). */
const SYSTEM_FADE_S = 0.8

/** Rayon à l'écran (px) au-delà duquel une petite lune passe au rendu détaillé, et durée (s) du fondu enchaîné. */
const DETAIL_PX = 8
const DETAIL_FADE_S = 0.4

/** Tolérance (pixels CSS) et opacité minimale d'un tracé cliquable. */
const PATH_PICK_PX = 6
const PATH_MIN_ALPHA = 0.03

function lighten(hex: string): string {
  const c = parseInt(hex.slice(1), 16)
  const r = (c >> 16) & 255
  const g = (c >> 8) & 255
  const b = c & 255
  const m = (x: number) => Math.round(x + (255 - x) * 0.25)
  return `#${((m(r) << 16) | (m(g) << 8) | m(b)).toString(16).padStart(6, '0')}`
}

/** Couleur d'une petite lune dans le rendu en série (vue lointaine) : l'albédo moyen de son globe détaillé. */
function minorColor(d: BodyDef): [number, number, number] {
  const a = procAlbedo(d.surface.procedural ?? 'rock')
  const t = d.surface.tint ?? [1, 1, 1]
  return [a[0] * t[0], a[1] * t[1], a[2] * t[2]]
}
