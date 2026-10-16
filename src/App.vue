<script setup lang="ts">
import { markRaw, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import CreditsContent from './components/CreditsContent.vue'
import InfoPanel from './components/InfoPanel.vue'
import Notices from './components/Notices.vue'
import Modal from './components/Modal.vue'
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
      // chaque sélection d'un corps (clic, recherche, touches) ouvre sa fiche, même s'il était déjà sélectionné
      onSelect: (id) => {
        app.selectedId = id
        if (id) app.ui.infoOpen = true
      },
      onHover: (id) => (app.hoveredId = id),
      onNotice: (kind) => {
        // un seul avis par type à la fois (plusieurs cartes manquantes : un message)
        if (!app.notices.some((n) => n.kind === kind)) app.notices.push({ id: ++noticeSeq, kind })
      },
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
    engineRef.value?.intro()
    setTimeout(() => (app.introDone = true), 500)
    // message d'accueil (sauf « Ne plus afficher ») quand le travelling (7,5 s) a presque rejoint la vue d'ensemble
    if (!welcomeHidden()) setTimeout(() => (app.ui.welcomeOpen = true), 6000)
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
    // nom de l'application dans la langue choisie (Le planétaire / The Orrery)
    document.title = `${tr.value.appName} — ${tr.value.appSubtitle}`
  },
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
  // outils et recherche : ne comptent que lorsqu'ils barrent le haut de l'écran (mobile), pas au centre ou dans un coin
  let top = 0
  // (sur téléphone, le champ de recherche fermé n'est qu'un calque transparent : il ne compte pas)
  const phoneSearchHidden = !app.ui.searchOpen && window.matchMedia('(max-width: 720px)').matches
  for (const el of document.querySelectorAll<HTMLElement>('[data-panel="tools"], [data-panel="search"]')) {
    if (el.dataset.panel === 'search' && phoneSearchHidden) continue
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
  () => [app.selectedId, app.ui.infoOpen, app.ui.searchOpen, app.introDone, winW.value, winH.value] as const,
  async ([, , , intro]) => {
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
  if (k === ' ') {
    timebar.value?.togglePlay()
    ev.preventDefault()
  } else if (k === 'ArrowRight') timebar.value?.faster()
  else if (k === 'ArrowLeft') timebar.value?.slower()
  else if (k === 'n' || k === 'N') timebar.value?.now()
  else if (k === 'r' || k === 'R') timebar.value?.reverse()
  else if (/^[0-9]$/.test(k)) e.focus(PLANET_KEYS[+k])
  else if (k === 'f' || k === 'F') {
    // corps de la fiche ouverte, sinon corps centré par un simple clic
    e.focus(app.selectedId ?? app.focusId)
  } else if (k === 'Escape') {
    if (app.ui.helpOpen || app.ui.creditsOpen || app.ui.layersOpen) {
      app.ui.helpOpen = app.ui.creditsOpen = app.ui.layersOpen = false
    } else if (app.selectedId && app.ui.infoOpen) app.ui.infoOpen = false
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
    if (app.selectedId) app.ui.infoOpen = !app.ui.infoOpen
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
  else if (k === '?' || k === 'h' || k === 'H') app.ui.helpOpen = !app.ui.helpOpen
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

  <Modal :open="app.ui.helpOpen" :title="tr.helpTitle" @close="app.ui.helpOpen = false">
    <dl class="help">
      <template v-for="[k, v] in tr.helpRows" :key="k">
        <dt><kbd>{{ k }}</kbd></dt>
        <dd>{{ v }}</dd>
      </template>
    </dl>
  </Modal>
  <Modal :open="app.ui.creditsOpen" :title="tr.creditsTitle" @close="app.ui.creditsOpen = false">
    <CreditsContent />
  </Modal>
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
.help {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0;
  margin: 0;
}
.help dt,
.help dd {
  padding: 9px 0;
  border-bottom: 1px solid var(--hairline);
}
.help dd {
  margin: 0 0 0 18px;
  color: var(--text-2);
  font-size: 13px;
}
.help kbd {
  font-family: var(--font-ui);
  font-size: 11px;
  letter-spacing: 0.06em;
  padding: 3px 8px;
  border: 1px solid var(--hairline-strong);
  border-radius: 6px;
  color: var(--gold);
  white-space: nowrap;
}
</style>
