<script setup lang="ts">
import { markRaw, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import InfoPanel from './components/InfoPanel.vue'
import Notices from './components/Notices.vue'
import Settings from './components/Settings.vue'
import ScaleLegend from './components/ScaleLegend.vue'
import ScaleToast from './components/ScaleToast.vue'
import TimeBar from './components/TimeBar.vue'
import TopBar from './components/TopBar.vue'
import Welcome, { welcomeHidden } from './components/Welcome.vue'
import { Engine } from './engine/Engine'
import type { BootStage } from './engine/bootProgress'
import { tr } from './i18n'
import { app, engineRef } from './state/app'
import { BODY_BY_ID } from './data/catalog'
import { DEFAULT_SPEED, jdNow } from './astro/time'
import { isWrittenEntry, parseHash, writeHash, type DeepLink } from './ui/deepLink'
import { layersFor } from './ui/layersFor'

/**
 * Écran de chargement d'index.html (affiché avant tout JavaScript) : l'application lui transmet
 * la progression des cartes et données, puis le fait disparaître au début du travelling d'ouverture.
 */
const boot = (window as { __solarBoot?: { stage(key: BootStage | 'ready'): void; assets(p: number): void; done(): void; fail(kind: 'webgl' | 'net'): void } }).__solarBoot
watch(
  () => app.progress,
  (p) => boot?.assets(p),
  { immediate: true },
)
watch(
  () => app.introDone,
  (done) => done && boot?.done(),
)

const canvasHost = ref<HTMLDivElement>()
const labelHost = ref<HTMLDivElement>()
const timebar = ref<InstanceType<typeof TimeBar>>()
let engine: Engine | null = null
let noticeSeq = 0

onMounted(async () => {
  document.documentElement.lang = app.lang
  let e: Engine
  try {
    e = createEngine()
  } catch (err) {
    // pas de contexte WebGL : l'écran de chargement l'explique au lieu de rester figé
    console.error(err)
    boot?.fail('webgl')
    return
  }
  engine = e
  engineRef.value = e
  // contexte WebGL créé : reste à bâtir la scène (catalogue des cartes, astres, matériaux)
  boot?.stage('init')
  if (import.meta.env.DEV) (window as unknown as { engine: Engine }).engine = e
  e.lang = app.lang
  e.setLayers(app.layers)
  if (app.ui.stats) e.setStats(true)
  await e.init()
  e.clock.speedIndex = app.speedIndex
  app.jd = e.clock.jd
})

function createEngine(): Engine {
  const e: Engine = markRaw(
    new Engine(canvasHost.value!, labelHost.value!, {
      onProgress: (p, stage) => {
        app.progress = Math.max(app.progress, p)
        if (p >= 1) {
          boot?.stage('ready')
          enter()
        } else if (stage) boot?.stage(stage)
      },
      onTick: (jd) => {
        app.jd = jd
        app.playing = e.clock.playing
        app.speedIndex = e.clock.speedIndex
        app.direction = e.clock.direction
      },
      onFocus: (id) => (app.focusId = id),
      // chaque sélection d'un corps (clic, recherche, touches) ouvre sa fiche, même s'il était déjà sélectionné ; s'il
      // faut voler jusqu'à lui, elle n'apparaît qu'en fin de vol (déjà affichée pour ce corps, elle reste)
      onSelect: (id, flying) => {
        const shown = id !== null && id === app.selectedId && app.ui.infoOpen && !app.ui.infoPending
        app.selectedId = id
        if (id) app.ui.infoOpen = true
        app.ui.infoPending = !!id && flying && !shown
      },
      // la fiche paraît un peu avant la fin du vol, quand la caméra ralentie n'avance presque plus
      onArriving: () => (app.ui.infoPending = false),
      onHover: (id) => (app.hoveredId = id),
      onNotice: (kind) => {
        // un seul avis par type à la fois (plusieurs cartes manquantes : un message)
        if (!app.notices.some((n) => n.kind === kind)) app.notices.push({ id: ++noticeSeq, kind })
      },
      onData: () => app.dataVersion++,
      onSwarm: (fleets, total) => {
        app.fleetList = fleets
        app.swarmCount = total
        for (const f of fleets) if (!(f.id in app.fleets)) app.fleets[f.id] = true
      },
    }),
  )
  return e
}

let entered = false
function enter() {
  if (entered) return
  entered = true
  // le titre du loader (index.html) achève son apparition ≈ 2,1 s après le début de la navigation
  const wait = Math.max(0, 2100 - performance.now())
  setTimeout(() => {
    // lien direct (#mars@1979-03-05~1d) : le travelling s'achève sur le corps, à la date donnée (le temps reste
    // suspendu pendant le vol) puis à la vitesse donnée, sans message d'accueil qui masquerait sa fiche
    const link = parseHash()
    linkRead = true
    hashSeen = location.hash
    applyTime(link)
    // un lien qui ne règle que la vitesse ou l'arrêt n'a ni corps ni date à atteindre : le temps défile
    const hold = link.id !== null || link.jd !== null
    engineRef.value?.intro(link.id ?? undefined, link.jd ?? undefined, hold)
    syncHash(true)
    setTimeout(() => (app.introDone = true), 500)
    // message d'accueil (sauf « Ne plus afficher ») quand le travelling (7,5 s) a presque rejoint la vue d'ensemble
    if (!link.id && !welcomeHidden()) setTimeout(() => (app.ui.welcomeOpen = true), 6000)
  }, wait)
}

onBeforeUnmount(() => {
  // chaque instance détruit son propre moteur (le remontage à chaud peut précéder le démontage)
  engine?.dispose()
  if (engineRef.value === engine) engineRef.value = null
  engine = null
})

watch(
  () => ({ ...app.layers }),
  (l) => engineRef.value?.setLayers(l),
  { deep: true },
)
// un corps sélectionné (clic, liste, recherche, fiche) rallume les calques masqués dont il dépend
watch(
  () => app.selectedId,
  (id) => {
    const def = id ? BODY_BY_ID.get(id) : undefined
    if (def) for (const k of layersFor(def)) app.layers[k] = true
  },
)
/**
 * L'adresse suit le corps sélectionné, la date affichée et l'écoulement du temps : on peut la copier pour partager ce
 * que l'on regarde. Elle est réécrite au plus une fois par seconde (les navigateurs limitent ces réécritures, et
 * Espace ou une flèche maintenus en demanderaient des dizaines), aussitôt seulement quand la sélection change, et
 * jamais avant que le lien d'arrivée ait été lu.
 */
const HASH_MS = 1000
let linkRead = false
let hashAt = -Infinity
let hashTimer: ReturnType<typeof setTimeout> | undefined
/**
 * Dates que l'application a écrites dans l'adresse depuis que la page a perdu le focus (clic dans la barre
 * d'adresse) ou depuis la dernière adresse modifiée, null pour une adresse sans date (instant proche du présent).
 * Une adresse retouchée qui porte l'une d'elles, ou qui reste sans date comme l'application l'avait écrite, est
 * partie de l'état affiché, que le temps a pu faire avancer pendant la saisie : seuls la vitesse, l'arrêt ou le corps
 * ont changé.
 */
const writtenDates = new Set<number | null>()
const WRITTEN_MAX = 3600
/** fragment que l'application a lu ou écrit en dernier */
let hashSeen = ''
function syncHash(now = false) {
  if (!linkRead) return
  // adresse changée (saisie, historique) que onHashChange n'a pas encore lue : ne pas l'écraser, il la réécrira
  if (location.hash !== hashSeen) return
  clearTimeout(hashTimer)
  const wait = now ? 0 : hashAt + HASH_MS - performance.now()
  if (wait > 0) {
    hashTimer = setTimeout(syncHash, wait)
    return
  }
  hashAt = performance.now()
  // l'horloge plutôt que app.jd, rafraîchi seulement tous les dixièmes de seconde
  const c = engineRef.value?.clock
  const hash = writeHash(
    c
      ? { id: app.selectedId, jd: c.jd, speedIndex: c.speedIndex, direction: c.direction, playing: c.playing }
      : { id: app.selectedId, jd: app.jd, speedIndex: app.speedIndex, direction: app.direction, playing: app.playing },
  )
  hashSeen = hash
  const jd = parseHash(hash).jd
  if (writtenDates.has(jd)) return
  if (writtenDates.size >= WRITTEN_MAX) writtenDates.delete(writtenDates.values().next().value!)
  writtenDates.add(jd)
}
watch(
  () => app.selectedId,
  () => syncHash(true),
)
watch(
  () => [app.jd, app.speedIndex, app.direction, app.playing],
  () => syncHash(),
)
onBeforeUnmount(() => clearTimeout(hashTimer))
// page quittée (barre d'adresse, autre fenêtre) : l'adresse porte l'état exact, point de départ d'une retouche
function onBlur() {
  writtenDates.clear()
  syncHash(true)
}
onMounted(() => window.addEventListener('blur', onBlur))
onBeforeUnmount(() => window.removeEventListener('blur', onBlur))

/**
 * Écoulement du temps d'un lien direct, appliqué entier à l'horloge et à l'interface : sans vitesse, 1 h/s en avant ;
 * sans ~pause, le temps défile.
 */
function applyTime(link: DeepLink) {
  const c = engineRef.value?.clock
  if (!c) return
  c.speedIndex = link.speed?.index ?? DEFAULT_SPEED
  c.direction = link.speed?.direction ?? 1
  c.playing = !link.paused
  app.speedIndex = c.speedIndex
  app.direction = c.direction
  app.playing = c.playing
  app.jd = c.jd
}
/**
 * Adresse modifiée à la main, ou par l'historique (Précédent, Suivant) : appliquée comme à l'ouverture, l'onglet
 * montre ce qu'en montrerait un nouveau. Sans date, le temps revient au présent ; sans vitesse, à 1 h/s ; sans ~pause,
 * il défile ; le temps reste suspendu pendant le vol vers le corps. Un corps absent ou inconnu ne change rien. Une
 * retouche à la main qui garde la date que l'application avait écrite, ou son absence (voir writtenDates), part de
 * l'instant affiché ; une entrée de l'historique, elle, est rendue telle qu'elle avait été écrite. L'adresse reprend
 * ensuite l'état affiché.
 */
function onHashChange() {
  hashSeen = location.hash
  const e = engineRef.value
  // pendant le travelling d'ouverture : ignorée, l'adresse reprend l'état affiché
  if (!e || !app.introDone) return syncHash(true)
  const link = parseHash()
  const own = !isWrittenEntry() && writtenDates.has(link.jd)
  writtenDates.clear()
  applyTime(link)
  if (!own) e.jumpTo(link.jd ?? jdNow())
  const target = link.id && link.id !== app.selectedId ? link.id : null
  if (target) e.focus(target)
  if (!own) e.holdTime(target, link.jd === null)
  syncHash(true)
}
onMounted(() => window.addEventListener('hashchange', onHashChange))
onBeforeUnmount(() => window.removeEventListener('hashchange', onHashChange))
watch(
  () => ({ ...app.fleets }),
  (f) => engineRef.value?.setFleets(f),
  { deep: true },
)
watch(
  () => app.scaleMode,
  (m) => engineRef.value?.setScaleMode(m),
)
watch(
  () => app.lang,
  (l) => {
    if (engineRef.value) engineRef.value.lang = l
  },
)
// titre de la page (onglets, favoris, historique) : le corps sélectionné, sinon l'application, dans la langue choisie
// (Le planétaire / The Orrery)
watch(
  () => [app.lang, app.selectedId] as const,
  ([l, id]) => {
    const name = id ? BODY_BY_ID.get(id)?.name[l] : undefined
    document.title = name ? `${name} — ${tr.value.appName}` : `${tr.value.appName} — ${tr.value.appSubtitle}`
  },
  { immediate: true },
)
watch(
  () => app.quality,
  (q) => engineRef.value?.setQuality(q),
)
watch(
  () => app.ui.stats,
  (on) => engineRef.value?.setStats(on),
)
watch(
  () => app.milkyWay,
  (v) => engineRef.value?.setMilkyWay(v),
)

// l'astre centré occupe l'espace laissé libre par les panneaux
const winW = ref(window.innerWidth)
const winH = ref(window.innerHeight)
function onResize() {
  winW.value = window.innerWidth
  winH.value = window.innerHeight
}
onMounted(() => window.addEventListener('resize', onResize))
onBeforeUnmount(() => window.removeEventListener('resize', onResize))
/**
 * Marges occupées par les panneaux, mesurées dans la mise en page (offsetLeft/offsetWidth ignorent les
 * translations des transitions) : rien à reporter à la main quand le CSS change. Un panneau plus large que
 * la moitié de l'écran est une feuille mobile : la fiche occupe le bas.
 */
function measureInsets(): [number, number, number, number] {
  const w = window.innerWidth
  const h = window.innerHeight
  let right = 0
  let bottom = 0
  // recherche : ne compte que lorsqu'elle barre le haut de l'écran (mobile), pas au centre ou dans un coin
  let top = 0
  for (const el of document.querySelectorAll<HTMLElement>('[data-panel="search"]')) {
    if (el.offsetWidth > w / 2) top = Math.max(top, el.getBoundingClientRect().bottom)
  }
  // barre du temps : de même en bas (mobile) ; fiche fermée, l'astre est centré au-dessus d'elle
  const timebar = document.querySelector<HTMLElement>('[data-panel="timebar"]')
  if (timebar && timebar.offsetWidth > w / 2) bottom = h - timebar.getBoundingClientRect().top
  const info = app.selectedId && app.ui.infoOpen ? document.querySelector<HTMLElement>('[data-panel="info"]') : null
  if (info) {
    if (info.offsetWidth < w / 2) right = w - info.offsetLeft
    else bottom = Math.max(bottom, h - info.offsetTop)
  }
  return [0, right, bottom, top]
}
watch(
  () => [app.selectedId, app.ui.infoOpen, app.introDone, winW.value, winH.value] as const,
  async ([, , intro]) => {
    const e = engineRef.value
    if (!e) return
    if (!intro) return e.setInsets(0, 0, 0, 0)
    // la fiche n'est insérée dans la page qu'après la mise à jour du DOM
    await nextTick()
    e.setInsets(...measureInsets())
  },
)

const PLANET_KEYS = ['sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto']

function onKey(ev: KeyboardEvent) {
  const target = ev.target as HTMLElement
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return
  if (ev.metaKey || ev.ctrlKey || ev.altKey) return
  const e = engineRef.value
  if (!e) return
  const k = ev.key
  // Espace et R maintenus ne basculent qu'une fois (la répétition alternerait au hasard)
  if (k === ' ') {
    if (!ev.repeat) timebar.value?.togglePlay()
    ev.preventDefault()
  } else if (k === 'ArrowRight') timebar.value?.faster()
  else if (k === 'ArrowLeft') timebar.value?.slower()
  else if (k === 'n' || k === 'N') timebar.value?.now()
  else if (k === 'r' || k === 'R') {
    if (!ev.repeat) timebar.value?.reverse()
  }
  else if (/^[0-9]$/.test(k)) e.focus(PLANET_KEYS[+k])
  else if (k === 'f' || k === 'F') {
    // corps de la fiche ouverte, sinon corps centré par un simple clic
    e.focus(app.selectedId ?? app.focusId)
  } else if (k === 'Escape') {
    // une fiche qui attend la fin du vol n'est pas encore visible : Échap ramène directement à la vue d'ensemble
    if (app.ui.settingsOpen || app.ui.layersOpen) {
      app.ui.settingsOpen = app.ui.layersOpen = false
    } else if (app.selectedId && app.ui.infoOpen && !app.ui.infoPending) app.ui.infoOpen = false
    else e.overview()
  } else if (k === '/') {
    app.ui.searchFocus++
    ev.preventDefault()
  } else if (k === 'o' || k === 'O') app.layers.orbits = !app.layers.orbits
  else if (k === 't' || k === 'T') app.layers.trails = !app.layers.trails
  else if (k === 'l' || k === 'L') app.layers.labels = !app.layers.labels
  else if (k === 'c' || k === 'C') app.layers.constellations = !app.layers.constellations
  else if (k === 'p' || k === 'P') app.ui.stats = !app.ui.stats
  else if (k === 'i' || k === 'I') {
    // fiche en attente de la fin du vol : « I » l'affiche sans attendre
    if (app.selectedId && app.ui.infoPending) app.ui.infoPending = false
    else if (app.selectedId) app.ui.infoOpen = !app.ui.infoOpen
  }
  else if (k === 'm' || k === 'M') app.layers.moons = !app.layers.moons
  else if (k === 'b' || k === 'B') app.layers.belts = !app.layers.belts
  else if (k === 'k' || k === 'K') app.layers.kuiper = !app.layers.kuiper
  else if (k === 's' || k === 'S') {
    // satellites remarquables et nuage basculent ensemble
    const on = !(app.layers.satellites || app.layers.satcloud)
    app.layers.satellites = app.layers.satcloud = on
  }
  else if (k === 'e' || k === 'E') app.scaleMode = app.scaleMode === 'atlas' ? 'real' : 'atlas'
  // aide : la fenêtre des réglages, sur l'onglet Aide (une seconde frappe la referme)
  else if (k === '?' || k === 'h' || k === 'H') {
    const onHelp = app.ui.settingsOpen && app.ui.settingsTab === 'help'
    app.ui.settingsTab = 'help'
    app.ui.settingsOpen = !onHelp
  }
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="stage">
    <div ref="canvasHost" class="canvas-host" />
    <div ref="labelHost" class="labels" />
  </div>

  <div class="chrome" :class="{ shown: app.introDone }">
    <TopBar />
    <InfoPanel />
    <TimeBar ref="timebar" />
    <ScaleLegend />
    <ScaleToast />
    <Notices />
  </div>

  <Settings />
  <Welcome />

</template>

<style scoped>
.stage {
  position: fixed;
  inset: 0;
  background: #000;
}
.canvas-host {
  position: absolute;
  inset: 0;
}
.canvas-host :deep(canvas) {
  display: block;
  touch-action: none;
  outline: none;
}
.chrome {
  position: fixed;
  inset: 0;
  pointer-events: none;
  opacity: 0;
  transition: opacity 1.8s var(--ease) 0.6s;
}
.chrome.shown {
  opacity: 1;
}
.chrome > :deep(*) {
  pointer-events: auto;
}
.chrome > :deep(.legend) {
  pointer-events: none;
}
.chrome > :deep(.topbar) {
  pointer-events: none;
}
</style>
