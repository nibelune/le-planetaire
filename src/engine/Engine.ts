import './depth'
import { BloomEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode, VignetteEffect, SMAAEffect } from 'postprocessing'
import { HalfFloatType, NoToneMapping, PMREMGenerator, Scene, SRGBColorSpace, Texture, Timer, Vector2, Vector3, WebGLRenderer, type Mesh, type ShaderMaterial } from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type Stats from 'three/addons/libs/stats.module.js'
import { AU_KM, J2000, KM_PER_UNIT } from '../astro/constants'
import { SpacecraftTracks } from '../astro/spacecraft'
import { setOfficialTracks } from '../astro/surface'
import { fetchOk } from '../data/load'
import { jdNow, SimClock } from '../astro/time'
import { BODY_BY_ID } from '../data/catalog'
import type { Lang } from '../data/types'
import { Belts } from '../objects/Belts'
import { Constellations } from '../objects/Constellations'
import { Heliosphere } from '../objects/Heliosphere'
import { SatelliteSwarm } from '../objects/SatelliteSwarm'
import { lineResolution } from '../objects/FatLine'
import { Starfield } from '../objects/Starfield'
import { CameraRig } from './CameraRig'
import { LabelLayer, type RegionLabel } from './LabelLayer'
import { rulerTicks, type RulerTick } from './scaleRuler'
import { ScaleModel } from './ScaleModel'
import { TextureStore } from './textures'
import { BootProgress, type BootStage } from './bootProgress'
import type { BodyNode } from './BodyNode'
import type { LayerWeights, Layers } from './layers'
import { Universe } from './Universe'


// Le moteur et ses dépendances ne supportent pas le remplacement à chaud : rechargement complet.
if (import.meta.hot) import.meta.hot.accept(() => location.reload())

export interface EngineEvents {
  /** progression du démarrage (0 → 1) et étape en cours, affichée sous la barre */
  onProgress?: (p: number, stage?: BootStage | null) => void
  onTick?: (jd: number) => void
  onFocus?: (id: string) => void
  /** sélection d'un corps ; `flying` : un vol vers lui commence (sa fiche attend l'arrivée) */
  onSelect?: (id: string | null, flying: boolean) => void
  /** arrivée imminente d'un vol, quel qu'il soit, un peu avant sa fin (un vol remplacé par un autre n'arrive pas) */
  onArriving?: () => void
  onHover?: (id: string | null) => void
  /** nuage des satellites chargé : flottes et nombre total */
  onSwarm?: (fleets: { id: string; count: number }[], total: number) => void
  /** échec d'un chargement non bloquant (l'atlas reste utilisable) */
  onNotice?: (kind: NoticeKind) => void
  /**
   * données secondaires arrivées (trajectoires des sondes, trajets des rovers), positions déjà recalculées : ce que
   * l'interface en tire est à refaire, même si la date ne bouge pas (temps arrêté)
   */
  onData?: () => void
}

/** Échecs de chargement signalés à l'interface. */
export type NoticeKind = 'tracks' | 'satellites' | 'stars' | 'faintStars' | 'textures' | 'manifest' | 'rovers' | 'constellations'

export type Quality = 'high' | 'medium'

export type ScaleInfo =
  | { kind: 'linear'; kmPerPx: number; atlas: boolean }
  | { kind: 'ruler'; unit: 'au' | 'Mkm'; center: string; ticks: RulerTick[] }

const _sunOffset = new Vector3()

/** durée du fondu d'un calque (s) */
const LAYER_FADE_S = 0.7

/** délai maximal entre les deux clics d'un double-clic (ms) */
const DOUBLE_MS = 500

/** longueur visée de l'indication d'échelle (px) */
const LEGEND_PX = 110

export class Engine {
  readonly renderer: WebGLRenderer
  readonly scene = new Scene()
  readonly clock = new SimClock()
  readonly scale = new ScaleModel()
  readonly store: TextureStore
  readonly resolution = new Vector2(1, 1)
  universe!: Universe
  rig!: CameraRig
  starfield!: Starfield
  belts!: Belts
  heliosphere!: Heliosphere
  readonly constellations = new Constellations()
  labels!: LabelLayer
  layers: Layers = { orbits: true, trails: true, labels: true, moons: true, minorMoons: true, belts: false, kuiper: false, comets: true, spacecraft: false, dwarfs: true, satellites: true, satcloud: true, landers: true, heliosphere: true, constellations: false, starNames: false }
  /** avancement linéaire de chaque fondu de calque, et poids adoucis qui en découlent */
  private layerProgress = Object.fromEntries(Object.entries(this.layers).map(([k, on]) => [k, on ? 1 : 0])) as LayerWeights
  private layerWeights = { ...this.layerProgress }
  lang: Lang = 'fr'
  private fleets: Record<string, boolean> = {}
  private milkyWay = 1
  private insets: [number, number, number, number] = [0, 0, 0, 0]
  quality: Quality = 'high'
  private composer!: EffectComposer
  private bloom!: BloomEffect
  private realClock = new Timer()
  private raf = 0
  private time = 0
  private tickAcc = 0
  private viewport = { w: 1, h: 1 }
  private pointer = { x: -1, y: -1, downX: 0, downY: 0, downT: 0, inside: false }
  /** dernier clic (instant, position) : pour reconnaître le second clic d'un double-clic */
  private lastClick = { t: -Infinity, x: 0, y: 0 }
  private disposed = false
  private ro?: ResizeObserver
  /** progression du démarrage, en octets */
  private readonly boot = new BootProgress()
  /** moniteur de performances (images/s, temps par image, mémoire, appels de dessin, triangles), chargé à la demande */
  private stats: { monitor: Stats; calls: Stats.Panel; tris: Stats.Panel } | null = null
  private statsOn = false

  constructor(
    private canvasHost: HTMLElement,
    private labelHost: HTMLElement,
    private events: EngineEvents = {},
    private base = import.meta.env.BASE_URL,
  ) {
    this.renderer = new WebGLRenderer({
      antialias: false,
      logarithmicDepthBuffer: true,
      powerPreference: 'high-performance',
      stencil: false,
      depth: true,
    })
    this.renderer.outputColorSpace = SRGBColorSpace
    this.renderer.toneMapping = NoToneMapping
    this.renderer.setClearColor(0x000000, 1)
    this.canvasHost.appendChild(this.renderer.domElement)
    this.store = new TextureStore(this.base, this.boot)
    this.store.onError = (kind) => this.notice(kind === 'manifest' ? 'manifest' : 'textures')
  }

  async init(): Promise<void> {
    await this.store.init(this.renderer)
    if (this.disposed) return
    // barre de chargement : octets reçus des cartes de démarrage et du catalogue d'étoiles ; terminée quand toutes
    // les cartes sont là
    this.boot.onChange = (p, stage) => this.events.onProgress?.(Math.min(0.98, p), stage)
    this.store.manager.onLoad = () => {
      this.events.onProgress?.(1)
      this.loadSecondary()
    }

    // reflets doux pour les matériaux physiques (modèles des sondes uniquement : les astres ont leurs shaders)
    const pmrem = new PMREMGenerator(this.renderer)
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    this.scene.environmentIntensity = 0.4
    pmrem.dispose()

    this.starfield = new Starfield(this.store)
    this.starfield.setMilkyWay(this.milkyWay)
    this.scene.add(this.starfield.group)
    this.universe = new Universe(this.store, this.resolution)
    this.scene.add(this.universe.root)
    this.belts = new Belts(this.quality)
    for (const b of this.belts.all) this.scene.add(b)
    this.heliosphere = new Heliosphere()
    this.scene.add(this.heliosphere.group)
    this.scene.add(this.constellations.group)
    this.rig = new CameraRig(this.renderer.domElement, this.universe.sunNode)
    this.rig.setInsets(...this.insets)
    this.rig.onFocusChange = (n) => {
      this.universe.focusId = n.id
      this.events.onFocus?.(n.id)
    }
    this.rig.onArriving = () => this.events.onArriving?.()
    this.labels = new LabelLayer(this.labelHost)
    this.setupComposer()
    this.setupInput()
    this.resize()
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(this.canvasHost)

    // catalogue d'étoiles : nécessaire au ciel dès la première image
    this.loadStars()
    // au plus tard quelques secondes après le démarrage, même si une texture tarde
    setTimeout(() => this.loadSecondary(), 4000)

    // position initiale : vue d'ensemble légèrement inclinée
    this.universe.computeEphemerides(this.clock.jd)
    this.universe.computeDisplay(this.scale)
    this.rig.camera.position.set(0, 0.42, 1).normalize().multiplyScalar(this.rig.overviewDistance(this.scale))
    // si rien n'est à charger, la progression est complète
    if (Object.keys(this.store.manifest).length === 0) {
      this.events.onProgress?.(1)
      this.loadSecondary()
    }
    this.loop()
  }

  private setupComposer(): void {
    this.composer = new EffectComposer(this.renderer, { frameBufferType: HalfFloatType, multisampling: this.quality === 'high' ? 4 : 0 })
    this.composer.addPass(new RenderPass(this.scene, this.rig.camera))
    this.bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.0, luminanceSmoothing: 0.25, intensity: 0.9, radius: 0.72, levels: 7 })
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL })
    const vignette = new VignetteEffect({ offset: 0.32, darkness: 0.55 })
    const effects = this.quality === 'high' ? [this.bloom, tone, vignette] : [this.bloom, tone, vignette, new SMAAEffect()]
    this.composer.addPass(new EffectPass(this.rig.camera, ...effects))
  }

  setQuality(q: Quality): void {
    if (q === this.quality) return
    this.quality = q
    if (!this.composer) return // appliqué par init()
    this.composer.dispose()
    this.setupComposer()
    this.resize()
    // ceintures : deux fois moins de particules en qualité moyenne
    for (const b of this.belts.all) {
      this.scene.remove(b)
      b.geometry.dispose()
      b.material.dispose()
    }
    this.belts = new Belts(q)
    for (const b of this.belts.all) this.scene.add(b)
  }

  private resize(): void {
    const w = this.canvasHost.clientWidth || 1
    const h = this.canvasHost.clientHeight || 1
    const pr = Math.min(window.devicePixelRatio || 1, this.quality === 'high' ? 2 : 1.25)
    this.renderer.setPixelRatio(pr)
    this.renderer.setSize(w, h, false)
    this.renderer.domElement.style.width = `${w}px`
    this.renderer.domElement.style.height = `${h}px`
    this.composer.setSize(w, h, false)
    this.viewport = { w, h }
    this.rig?.setViewport(w, h)
    this.resolution.set(w * pr, h * pr)
    lineResolution.set(w * pr, h * pr)
  }

  /** Noms des régions : frontières de l'héliosphère (cliquables), puis constellations (sur le ciel). */
  private regionLabels(constellations: number): RegionLabel[] {
    const out: RegionLabel[] = this.heliosphere.labels.map((l) => ({
      key: l.kind,
      text: BODY_BY_ID.get(l.kind)?.name[this.lang] ?? l.kind,
      pos: l.pos,
      opacity: l.opacity,
    }))
    if (constellations > 0.003) {
      const cam = this.rig.camera.position
      for (const c of this.constellations.labels) {
        const pos = (this.constellationPos.get(c.id) ?? this.constellationPos.set(c.id, new Vector3()).get(c.id))!
        this.constellations.labelPosition(c, cam, pos)
        out.push({ key: c.id, text: c.name[this.lang], pos, opacity: constellations, className: 'constellation', clickable: false, sky: true })
      }
    }
    return out
  }
  private constellationPos = new Map<string, Vector3>()

  // ------------------------------------------------------------------------------ entrées
  private setupInput(): void {
    const el = this.renderer.domElement
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect()
      this.pointer.x = e.clientX - r.left
      this.pointer.y = e.clientY - r.top
      this.pointer.inside = true
    })
    el.addEventListener('pointerleave', () => {
      this.pointer.inside = false
      this.setHover(null)
    })
    el.addEventListener('pointerdown', (e) => {
      this.pointer.downX = e.clientX
      this.pointer.downY = e.clientY
      this.pointer.downT = performance.now()
    })
    el.addEventListener('pointerup', (e) => {
      const moved = Math.hypot(e.clientX - this.pointer.downX, e.clientY - this.pointer.downY)
      if (moved > 5 || performance.now() - this.pointer.downT > 400) return
      const now = performance.now()
      const last = this.lastClick
      // second clic d'un double-clic donné par habitude : ignoré. Le premier a lancé le vol, et le corps a déjà
      // quitté le pointeur : ce clic tomberait dans le vide et ramènerait à la vue d'ensemble
      if (now - last.t < DOUBLE_MS && Math.hypot(e.clientX - last.x, e.clientY - last.y) < (e.pointerType === 'mouse' ? 8 : 30)) {
        last.t = -Infinity
        return
      }
      this.lastClick = { t: now, x: e.clientX, y: e.clientY }
      const r = el.getBoundingClientRect()
      this.click(this.pickId(e.clientX - r.left, e.clientY - r.top))
    })
  }

  /**
   * Corps sous le pointeur : d'abord une étiquette affichée (dessinée par-dessus la scène),
   * puis un disque ou un point, une orbite ou une trajectoire, enfin le liseré d'une frontière de l'héliosphère.
   * Les étiquettes restent transparentes aux événements, si bien qu'un glisser commencé sur un nom fait
   * toujours tourner la vue.
   */
  private pickId(x: number, y: number): string | null {
    return (
      this.labels.hit(x, y) ??
      this.universe.pick(x, y)?.id ??
      this.universe.pickPath(x, y)?.id ??
      this.heliosphere.pick(x, y, this.rig.camera, this.viewport) ??
      null
    )
  }

  /** Survol depuis l'interface (liste des corps célestes) : mêmes effets que le survol dans la scène. */
  hover(id: string | null): void {
    this.setHover(id)
  }

  private setHover(id: string | null): void {
    if (!this.universe || id === this.universe.hoveredId) return
    this.universe.hoveredId = id
    this.renderer.domElement.style.cursor = id ? 'pointer' : ''
    this.events.onHover?.(id)
  }

  /**
   * Clic : vol vers le corps visé, cadré de près, et ouverture de sa fiche. Dans le vide : retour à la vue
   * d'ensemble, face au Soleil, si l'on n'y est pas déjà (fiche ouverte, ou vue centrée sur un corps, fiche fermée).
   */
  private click(id: string | null): void {
    if (id) this.focus(id)
    else if (this.universe.selectedId || this.rig.awayFromOverview(this.scale)) this.overview()
  }

  // ------------------------------------------------------------------------------ API
  select(id: string | null, flying = false): void {
    if (!this.universe) return
    // une autre destination remplace le vol attendu par un lien direct
    this.pendingFocus = null
    this.universe.selectedId = id
    this.events.onSelect?.(id, flying)
  }

  /**
   * Vol vers un corps et ouverture de sa fiche. Une sonde attend ses trajectoires, chargées après le démarrage :
   * sélectionnée aussitôt (sa fiche paraît à la fin du vol en cours, sinon tout de suite), le vol vers elle part à leur
   * arrivée.
   */
  focus(id: string, opts: { distance?: number; duration?: number } = {}): void {
    const n = this.universe?.node(id)
    if (!n) return
    if (n.kind === 'spacecraft' && !this.universe.tracks) {
      this.select(id, this.rig.flying)
      this.pendingFocus = id
      return
    }
    // hors de la période couverte (sondes) : fiche seule, sans vol
    if (!n.valid) return this.select(id)
    this.rig.flyTo(n, this.universe.sunNode, this.scale, opts)
    this.select(id, true)
  }

  /** Nouvelle date, positions recalculées aussitôt (validité des sondes, départ d'un vol). */
  jumpTo(jd: number): void {
    if (!this.universe) return
    this.clock.jd = Math.min(this.clock.maxJd, Math.max(this.clock.minJd, jd))
    this.universe.computeEphemerides(this.clock.jd)
    this.universe.computeDisplay(this.scale)
    this.events.onTick?.(this.clock.jd)
  }

  /**
   * Voyage dans le temps et l'espace : nouvelle date, puis vol vers le corps (positions et activité à jour), le temps
   * suspendu jusqu'à l'arrivée pour la trouver à cette date.
   */
  travelTo(id: string, jd: number): void {
    if (!this.universe) return
    this.jumpTo(jd)
    this.focus(id)
    this.holdTime(id)
  }

  overview(): void {
    if (!this.rig) return
    this.select(null)
    this.rig.flyTo(this.universe.sunNode, this.universe.sunNode, this.scale, { distance: this.rig.overviewDistance(this.scale) })
  }

  /**
   * Travelling d'ouverture : depuis la photosphère jusqu'à la vue d'ensemble, ou jusqu'au corps d'un lien direct, à
   * sa date (sans date : au présent, l'horloge ayant tourné pendant le chargement). `hold` : lien direct, le temps
   * reste suspendu jusqu'à l'arrivée (voir holdTime). Une sonde a sa fiche dès la fin du travelling, et le vol vers
   * elle part à l'arrivée de ses trajectoires.
   */
  intro(target?: string, jd?: number, hold = false): void {
    const sun = this.universe.sunNode
    this.jumpTo(jd ?? jdNow())
    this.rig.camera.position.set(-0.55, 0.12, 1).normalize().multiplyScalar(sun.baseRadius * 3.2)
    this.rig.flyTo(sun, sun, this.scale, { duration: 7.5, distance: this.rig.overviewDistance(this.scale) })
    if (target) this.focus(target)
    // vol attendu : vers le corps, ou le travelling lui-même (corps hors de sa période, sonde dont le vol attend ses
    // trajectoires, vue d'ensemble)
    if (hold) this.timeHold = { flight: this.rig.focus.id, pending: this.pendingFocus, present: jd === undefined }
    // panorama 8k chargé après l'ouverture (ne ralentit pas le chargement initial)
    if (this.quality === 'high') this.store.requestHi('milkyway')
  }

  /**
   * Vol vers une date donnée (lien direct, voyage dans le temps) : le temps reste suspendu pendant le vol vers
   * `target` qui vient de partir, ou pendant l'attente des trajectoires de cette sonde, pour arriver à cette date
   * quelle que soit la vitesse ; il reprend ensuite à la vitesse réglée. Un autre vol lancé entre-temps (clic,
   * recherche, touches) y met fin : l'utilisateur a repris la main. `present` : lien sans date, le temps reprend au
   * présent.
   */
  holdTime(target: string | null, present = false): void {
    const to = this.rig?.flying ? this.rig.focus.id : null
    this.timeHold = { flight: to !== null && to === target ? to : null, pending: target !== null && this.pendingFocus === target ? target : null, present }
  }

  /** Fin de la suspension du temps : arrivée, ou commande du temps par l'utilisateur, qui la reprend à son compte. */
  releaseTime(): void {
    const hold = this.timeHold
    if (!hold) return
    this.timeHold = null
    if (hold.present) this.jumpTo(jdNow())
  }

  /** suspension du temps : vol attendu (corps visé), sonde dont le vol attend les trajectoires */
  private timeHold: { flight: string | null; pending: string | null; present: boolean } | null = null

  /** La suspension tient tant que le vol attendu est en cours, ou que la sonde attendue attend ou rejoint son vol. */
  private holdKept(h: { flight: string | null; pending: string | null }): boolean {
    const to = this.rig.flying ? this.rig.focus.id : null
    if (h.pending !== null && (this.pendingFocus === h.pending || to === h.pending)) return true
    return to !== null && to === h.flight
  }

  /**
   * Données secondaires (trajectoires des sondes, nuage des satellites) : chargées une fois le démarrage
   * terminé, pour laisser toute la bande passante à l'écran de chargement.
   */
  private secondaryStarted = false
  private loadSecondary(): void {
    if (this.secondaryStarted || this.disposed || !this.universe) return
    this.secondaryStarted = true
    this.loadTracks()
    this.loadSwarm()
    this.loadRovers()
    this.loadConstellations()
    this.loadFaintStars()
  }

  private loadConstellations(): void {
    if (this.constellations.loaded) return
    this.constellations.load(this.base).catch((e) => this.notice('constellations', e))
  }

  /** Trajets officiels de Curiosity et Perseverance (avant leur arrivée : site d'atterrissage). */
  private roversLoaded = false
  private loadRovers(): void {
    if (this.roversLoaded) return
    fetchOk(this.base + 'data/rovers.json')
      .then((r) => r.json())
      .then((json) => {
        if (this.disposed) return
        setOfficialTracks(json)
        this.roversLoaded = true
        this.universe.computeEphemerides(this.clock.jd)
        this.universe.computeDisplay(this.scale)
        this.events.onData?.()
      })
      .catch((e) => this.notice('rovers', e))
  }

  /** Étoiles faibles (Hipparcos) : enrichissent le ciel, rien n'en dépend. */
  private loadFaintStars(): void {
    this.starfield.loadFaintStars(this.base, this.renderer.getPixelRatio()).catch((e) => this.notice('faintStars', e))
  }

  private loadStars(): void {
    this.starfield.loadStars(this.base, this.renderer.getPixelRatio(), (url) => this.boot.fetch(url, 2.6e5, 'stars')).catch((e) => this.notice('stars', e))
  }

  /** sonde visée avant l'arrivée des trajectoires : le vol vers elle part à leur arrivée */
  private pendingFocus: string | null = null
  private loadTracks(): void {
    SpacecraftTracks.load(this.base)
      .then((t) => {
        if (this.disposed) return
        this.universe.tracks = t
        // positions à jour : fiches (validité, distances, vitesse) et départ du vol attendu (hors de sa période, la
        // sonde n'a que sa fiche)
        this.universe.computeEphemerides(this.clock.jd)
        this.universe.computeDisplay(this.scale)
        this.events.onData?.()
        const id = this.pendingFocus
        if (!id) return
        this.pendingFocus = null
        this.focus(id)
      })
      .catch((e) => {
        // plus de vol à attendre : le temps suspendu reprend, et une nouvelle tentative qui aboutirait bien plus tard
        // ne fera pas partir la caméra à l'improviste (la fiche reste ouverte)
        this.pendingFocus = null
        this.notice('tracks', e)
      })
  }

  private loadSwarm(): void {
    SatelliteSwarm.load(this.base)
      .then((s) => {
        if (this.disposed) return
        this.universe.setSwarm(s)
        s.setFleets(this.fleets)
        this.events.onSwarm?.(s.fleets, s.count)
      })
      .catch((e) => this.notice('satellites', e))
  }

  /** Nouvelle tentative après un échec signalé (données secondaires). */
  retry(kind: NoticeKind): void {
    if (this.disposed) return
    if (kind === 'tracks') this.loadTracks()
    else if (kind === 'satellites') this.loadSwarm()
    else if (kind === 'rovers') this.loadRovers()
    else if (kind === 'constellations') this.loadConstellations()
    else if (kind === 'stars') this.loadStars()
    else if (kind === 'faintStars') this.loadFaintStars()
  }

  private notice(kind: NoticeKind, err?: unknown): void {
    if (this.disposed) return
    if (err) console.warn(`Le planétaire : chargement « ${kind} » impossible`, err)
    this.events.onNotice?.(kind)
  }

  // Les réglages peuvent arriver de l'interface avant la fin d'init() : ils sont mémorisés puis appliqués.
  setMilkyWay(level: number): void {
    this.milkyWay = level
    this.starfield?.setMilkyWay(level)
  }

  setInsets(left: number, right: number, bottom: number, top = 0): void {
    this.insets = [left, right, bottom, top]
    this.rig?.setInsets(left, right, bottom, top)
  }

  setScaleMode(mode: 'atlas' | 'real'): void {
    this.scale.setMode(mode)
  }

  setLayers(l: Partial<Layers>): void {
    Object.assign(this.layers, l)
    // avant la première image, l'état est pris tel quel : pas de fondu au démarrage
    if (this.time === 0) {
      for (const k of Object.keys(l) as (keyof Layers)[]) this.layerProgress[k] = this.layerWeights[k] = this.layers[k] ? 1 : 0
    }
  }

  /** Flottes du nuage de satellites affichées (absent = affichée). */
  setFleets(f: Record<string, boolean>): void {
    this.fleets = { ...f }
    this.universe?.swarm?.setFleets(this.fleets)
  }

  node(id: string): BodyNode | undefined {
    return this.universe?.node(id)
  }

  /** Distance actuelle à la Terre (km). */
  earthDistanceKm(id: string): number | null {
    const n = this.universe?.node(id)
    const e = this.universe?.node('earth')
    return n && e && n.valid ? n.helio.distanceTo(e.helio) : null
  }

  /**
   * Indication d'échelle de la vue courante, à la profondeur du corps suivi :
   * barre linéaire là où les distances sont vraies (mode réel, ou proportions vraies ×X du mode atlas),
   * sinon règle graduée non linéaire depuis le centre de la compression (planète ou Soleil), y compris pendant
   * la transition atlas ↔ réel.
   */
  scaleInfo(): ScaleInfo | null {
    if (!this.rig) return null
    const s = this.scale
    const f = this.rig.focus
    const d = this.rig.camera.position.length()
    const pxPerUnit = this.viewport.h / (2 * d * Math.tan((this.rig.camera.fov * Math.PI) / 360))
    if (!(pxPerUnit > 0) || !isFinite(pxPerUnit)) return null
    if (s.t >= 0.999) return { kind: 'linear', kmPerPx: KM_PER_UNIT / pxPerUnit, atlas: false }
    // pendant la transition entre les échelles, la règle suit les paramètres du moment : ses graduations
    // s'égalisent (vers l'échelle réelle) ou se resserrent (vers l'échelle adaptée) en direct
    const barU = LEGEND_PX / pxPerUnit
    const parent = f.def.anchor ?? f.def.parent
    const sysId = s.systems.has(f.id) ? f.id : parent && s.systems.has(parent) ? parent : null
    const sys = sysId ? s.systems.get(sysId)! : null
    // zone en proportions vraies : le système d'une planète, ou les abords immédiats d'un petit corps
    const linU = sys ? s.radius(sys.linKm) : f.kind === 'star' ? 0 : 1
    const linear: ScaleInfo = { kind: 'linear', kmPerPx: KM_PER_UNIT / (s.params.X * pxPerUnit), atlas: true }
    if (barU <= linU) return linear
    // près du Soleil, graduations jusqu'au dix-millième d'UA (son rayon vaut 0,005 UA)
    const helio = rulerTicks((v) => s.helioDistance(v * AU_KM) * pxPerUnit, f.kind === 'star' ? -4 : -2)
    if (sys) {
      // règle depuis la planète, limitée à sa sphère d'influence (au-delà, la compression est héliocentrique) ;
      // elle prend le relais tant que la règle héliocentrique n'a pas de graduation lisible
      const soiM = sys.soiKm / 1e6
      const ticks = rulerTicks((v) => (v <= soiM ? s.localDistance(sys.id, v * 1e6) * pxPerUnit : Infinity))
      if (ticks && (barU <= s.localDistance(sys.id, sys.soiKm) || !helio)) {
        return { kind: 'ruler', unit: 'Mkm', center: sys.id, ticks }
      }
    }
    if (helio) return { kind: 'ruler', unit: 'au', center: 'sun', ticks: helio }
    // tout près d'un petit corps : ses proportions vraies (le Soleil, lui, suit la compression héliocentrique)
    return f.kind === 'star' ? null : linear
  }

  credits(): string[] {
    return this.store.credits()
  }

  // ------------------------------------------------------------------------------ boucle
  private loop = (): void => {
    if (this.disposed) return
    this.raf = requestAnimationFrame(this.loop)
    this.realClock.update()
    const st = this.statsOn ? this.stats : null
    if (st) {
      st.monitor.begin()
      // compteurs du rendu cumulés sur toute l'image (passes de post-traitement comprises)
      this.renderer.info.reset()
    }
    this.frame(Math.min(0.1, this.realClock.getDelta()))
    if (st) {
      st.calls.update(this.renderer.info.render.calls, 2000)
      st.tris.update(this.renderer.info.render.triangles / 1000, 3000)
      st.monitor.end()
    }
  }

  /** Affiche ou masque le moniteur de performances de three.js (chargé à la première demande). */
  async setStats(on: boolean): Promise<void> {
    this.statsOn = on
    // le rendu remet ses compteurs à zéro à chaque passe ; le moniteur les cumule sur l'image
    this.renderer.info.autoReset = !on
    if (on && !this.stats) {
      const { default: StatsCtor } = await import('three/addons/libs/stats.module.js')
      if (this.stats || this.disposed) return
      const monitor = new StatsCtor()
      const calls = monitor.addPanel(new StatsCtor.Panel('CALLS', '#fc6', '#210'))
      const tris = monitor.addPanel(new StatsCtor.Panel('KTRI', '#9cf', '#012'))
      // tous les panneaux côte à côte, au lieu d'un seul à faire défiler d'un clic
      monitor.dom.className = 'stats-monitor'
      monitor.dom.removeAttribute('style')
      monitor.dom.setAttribute('data-ui-block', '')
      for (const c of monitor.dom.children) (c as HTMLElement).style.display = 'block'
      document.body.appendChild(monitor.dom)
      this.stats = { monitor, calls, tris }
    }
    if (this.stats) this.stats.monitor.dom.hidden = !this.statsOn
  }

  /** Avance la simulation de n images (débogage / captures). */
  step(n = 1, dt = 1 / 30): void {
    for (let i = 0; i < n; i++) this.frame(dt)
  }

  /** Fait progresser les fondus des calques vers leur état demandé (affiché ou masqué). */
  private updateLayerWeights(dt: number): LayerWeights {
    const step = dt / LAYER_FADE_S
    for (const k of Object.keys(this.layers) as (keyof Layers)[]) {
      const target = this.layers[k] ? 1 : 0
      const p = this.layerProgress[k]
      if (p !== target) this.layerProgress[k] = target > p ? Math.min(1, p + step) : Math.max(0, p - step)
      const t = this.layerProgress[k]
      this.layerWeights[k] = t * t * (3 - 2 * t)
    }
    return this.layerWeights
  }

  private frame(dt: number): void {
    this.time += dt
    // temps suspendu (lien direct, voyage à une date) : il reprend à l'arrivée du vol attendu, ou quand un autre vol
    // l'a remplacé
    if (this.timeHold && !this.holdKept(this.timeHold)) this.releaseTime()
    if (!this.timeHold) this.clock.advance(dt)
    const jd = this.clock.jd
    const scaleChanged = this.scale.update(dt)

    const u = this.universe
    u.computeEphemerides(jd)
    u.computeDisplay(this.scale)
    this.rig.update(dt, this.scale, scaleChanged, this.viewport.w / this.viewport.h)
    const origin = this.rig.origin
    const w = this.updateLayerWeights(dt)
    const pr = this.renderer.getPixelRatio()
    u.updateViews(this.rig.camera, origin, this.viewport, w, this.scale, this.time, jd, pr)

    _sunOffset.copy(u.sunNode.display).sub(origin)
    this.belts.update(jd - J2000, this.scale.params.A, this.scale.params.p, _sunOffset, pr, w.belts, w.kuiper)
    this.heliosphere.update(_sunOffset, this.rig.camera.position, this.scale.params.A, this.scale.params.p, this.scale.version, w.heliosphere, { selected: u.selectedId, hovered: u.hoveredId }, dt)
    this.starfield.update((this.rig.camera.fov * Math.PI) / 180, pr, dt)
    this.constellations.update(this.rig.camera.position, w.constellations, pr)

    if (this.pointer.inside && !this.rig.flying) this.setHover(this.pickId(this.pointer.x, this.pointer.y))
    this.labels.update(
      u.nodes,
      this.lang,
      this.layers.labels,
      { selected: u.selectedId, hovered: u.hoveredId, focus: u.focusId },
      this.layers.starNames ? this.starfield.names : [],
      this.rig.camera,
      this.viewport,
      (x, y) => u.skyOcclusion(x, y),
      this.regionLabels(w.constellations),
    )

    this.composer.render(dt)

    this.tickAcc += dt
    if (this.tickAcc > 0.1) {
      this.tickAcc = 0
      this.events.onTick?.(jd)
    }
  }

  dispose(): void {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.ro?.disconnect()
    this.stats?.monitor.dom.remove()
    // ressources GPU de la scène (géométries, matériaux et leurs textures), puis le magasin de textures
    this.scene.traverse((o) => {
      const mesh = o as Mesh
      mesh.geometry?.dispose()
      const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []
      for (const m of materials) {
        for (const u of Object.values((m as ShaderMaterial).uniforms ?? {})) if (u.value instanceof Texture) u.value.dispose()
        m.dispose()
      }
    })
    this.scene.environment?.dispose()
    this.store.dispose()
    this.composer?.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
