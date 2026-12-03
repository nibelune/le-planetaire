<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { dateFromJd, SPEEDS } from '../astro/time'
import { tr } from '../i18n'
import { app, engineRef } from '../state/app'
import { formatDate } from '../ui/format'
import DatePicker from './DatePicker.vue'
import Icon from './Icon.vue'
import LayerMenu from './LayerMenu.vue'

const pickerOpen = ref(false)
const root = ref<HTMLElement>()

/**
 * Taille de la barre, mesurée et publiée en variables CSS (--timebar-h, --timebar-w) : la fiche, l'échelle, l'avis
 * d'échelle, le sélecteur de date et le menu des calques se placent d'après elle, quelles que soient la police, la
 * langue ou une date passée sur deux lignes.
 */
let sizeObserver: ResizeObserver | undefined
onMounted(() => {
  const el = root.value
  if (!el || typeof ResizeObserver === 'undefined') return
  const style = document.documentElement.style
  sizeObserver = new ResizeObserver(() => {
    style.setProperty('--timebar-h', `${el.offsetHeight}px`)
    style.setProperty('--timebar-w', `${el.offsetWidth}px`)
  })
  sizeObserver.observe(el)
})
onBeforeUnmount(() => sizeObserver?.disconnect())
const date = computed(() => (app.jd ? dateFromJd(app.jd) : new Date()))
const dateText = computed(() => formatDate(app.lang, date.value, false))
const timeText = computed(() => {
  const d = date.value
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC`
})
const rate = computed(() => tr.value.time.rates[SPEEDS[app.speedIndex].key])

/** Horloge commandée par l'utilisateur : il reprend la main sur le temps suspendu par un lien direct. */
function clock() {
  const e = engineRef.value
  e?.releaseTime()
  return e?.clock
}
function togglePlay() {
  const c = clock()
  if (!c) return
  c.playing = !c.playing
  // date comprise : l'adresse porte aussitôt l'instant arrêté
  sync()
}
function faster() {
  const c = clock()
  if (!c) return
  if (c.direction < 0) {
    if (c.speedIndex === 0) c.direction = 1
    else c.speedIndex--
  } else c.speedIndex = Math.min(SPEEDS.length - 1, c.speedIndex + 1)
  sync()
}
function slower() {
  const c = clock()
  if (!c) return
  if (c.direction > 0) {
    if (c.speedIndex === 0) c.direction = -1
    else c.speedIndex--
  } else c.speedIndex = Math.min(SPEEDS.length - 1, c.speedIndex + 1)
  sync()
}
function reverse() {
  const c = clock()
  if (!c) return
  c.direction = c.direction > 0 ? -1 : 1
  sync()
}
function now() {
  const c = clock()
  if (!c) return
  c.setDate(new Date())
  c.direction = 1
  c.speedIndex = 0
  c.playing = true
  sync()
}
function sync() {
  const c = engineRef.value?.clock
  if (!c) return
  app.speedIndex = c.speedIndex
  app.direction = c.direction
  app.playing = c.playing
  app.jd = c.jd
}

defineExpose({ togglePlay, faster, slower, now, reverse })
</script>

<template>
  <div ref="root" class="timebar glass-shell" :class="{ raised: pickerOpen || app.ui.layersOpen }" data-ui-block data-panel="timebar">
    <!-- calques ; langue, Voie lactée, qualité, aide et crédits (une seule fenêtre) -->
    <div class="controls tools">
      <div class="layers-wrap">
        <button
          class="btn"
          :class="{ open: app.ui.layersOpen }"
          :title="tr.layers.title"
          :aria-label="tr.layers.title"
          :aria-expanded="app.ui.layersOpen"
          @click="app.ui.layersOpen = !app.ui.layersOpen"
        >
          <Icon name="layers" :size="16" />
        </button>
        <Transition name="pop"><LayerMenu v-if="app.ui.layersOpen" /></Transition>
      </div>
      <button
        class="btn"
        :class="{ open: app.ui.settingsOpen }"
        :title="tr.settings.button"
        :aria-label="tr.settings.button"
        @click="(app.ui.settingsTab = 'settings'), (app.ui.settingsOpen = true)"
      >
        <Icon name="sliders" :size="16" />
      </button>
    </div>
    <span class="sep" aria-hidden="true" />
    <div class="controls transport">
      <button class="btn" :class="{ on: app.direction < 0 }" :title="tr.time.reverse" :aria-label="tr.time.reverse" @click="reverse"><Icon name="reverse" :size="16" /></button>
      <button class="btn" :title="tr.time.slower" :aria-label="tr.time.slower" @click="slower"><Icon name="slower" :size="15" /></button>
      <button class="btn play" :title="app.playing ? tr.time.pause : tr.time.play" :aria-label="app.playing ? tr.time.pause : tr.time.play" @click="togglePlay">
        <Icon :name="app.playing ? 'pause' : 'play'" :size="18" />
      </button>
      <button class="btn" :title="tr.time.faster" :aria-label="tr.time.faster" @click="faster"><Icon name="faster" :size="15" /></button>
    </div>
    <!-- la date ouvre le calendrier -->
    <button
      class="readout"
      :class="{ open: pickerOpen }"
      data-date-toggle
      :title="tr.time.pick"
      :aria-expanded="pickerOpen"
      @click="pickerOpen = !pickerOpen"
    >
      <span class="date display">{{ dateText }}</span>
      <span class="sub">
        <span class="time">{{ timeText }}</span>
        <span class="dot">·</span>
        <span class="rate" :class="{ rev: app.direction < 0, paused: !app.playing }">{{ app.direction < 0 ? '−' : '' }}{{ rate }}</span>
      </span>
    </button>
    <div class="controls extra">
      <button class="btn" :title="tr.time.now" :aria-label="tr.time.now" @click="now"><Icon name="now" :size="16" /></button>
      <Transition name="pop"><DatePicker v-if="pickerOpen" @close="pickerOpen = false" /></Transition>
    </div>
  </div>
</template>

<style scoped>
.timebar {
  position: absolute;
  left: 50%;
  bottom: calc(var(--gutter) + env(safe-area-inset-bottom, 0px));
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 10px 14px;
  border-radius: 999px;
  z-index: 12;
}
/* sélecteur de date ou menu des calques ouvert : devant la barre du haut (sur un écran bas, ils remontent jusqu'à elle) */
.timebar.raised {
  z-index: 25;
}
.layers-wrap {
  position: relative;
}
/* outils, puis le temps */
.sep {
  align-self: stretch;
  width: 1px;
  margin: 6px -6px;
  background: var(--hairline-strong);
}
.controls {
  display: flex;
  align-items: center;
  gap: 2px;
  position: relative;
}
.btn {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: var(--text-2);
  transition: background 0.2s, color 0.2s;
}
.btn:hover {
  background: rgba(255, 255, 255, 0.06);
  color: var(--text-1);
}
.btn.on {
  color: var(--blue);
}
.btn.open {
  background: rgba(255, 255, 255, 0.06);
  color: var(--gold);
}
.btn.play {
  width: 42px;
  height: 42px;
  border: 1px solid var(--hairline-strong);
  color: var(--gold);
}
.readout {
  display: block;
  min-width: 228px;
  padding: 2px 8px;
  border-radius: 10px;
  text-align: center;
  transition: background 0.2s;
}
/* la date ouvre le calendrier : elle se signale au survol, et reste dorée pendant qu'il est ouvert */
.readout:hover {
  background: rgba(255, 255, 255, 0.05);
}
.readout .date {
  transition: color 0.2s;
}
.readout:hover .date,
.readout.open .date {
  color: var(--gold);
}
.date,
.sub {
  display: block;
}
.date {
  font-size: 17.5px;
  font-weight: 650;
  letter-spacing: 0.01em;
  color: var(--text-1);
  line-height: 1.15;
  white-space: nowrap;
}
.sub {
  margin-top: 3px;
  font-size: 10.5px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.dot {
  margin: 0 6px;
}
.rate {
  color: var(--gold);
}
.rate.rev {
  color: var(--blue);
}
.rate.paused {
  opacity: 0.5;
}
/* écran moyen : la barre du temps se range à droite, loin de l'échelle (en bas à gauche) qu'elle chevaucherait */
@media (max-width: 1279.98px) {
  .timebar {
    left: auto;
    right: var(--gutter);
    transform: none;
  }
}
/* juste au-dessus du téléphone : barre resserrée, pour que l'échelle tienne encore à sa gauche */
@media (max-width: 900px) {
  .timebar {
    gap: 8px;
  }
  .readout {
    min-width: 160px;
  }
  .btn {
    width: 30px;
    height: 30px;
  }
  .btn.play {
    width: 38px;
    height: 38px;
  }
}
/* téléphone : deux lignes — la date (heure et vitesse) en haut, tous les boutons en bas, sous le pouce ; hauteur
   --timebar-h, dont dépendent la fiche, l'échelle, l'avis d'échelle et le sélecteur de date */
@media (max-width: 720px) {
  .timebar {
    left: var(--gutter);
    right: var(--gutter);
    transform: none;
    display: grid;
    grid-template-columns: auto auto 1fr auto;
    grid-template-areas:
      'readout readout readout readout'
      'tools sep transport extra';
    align-items: center;
    row-gap: 4px;
    column-gap: 8px;
    padding: 7px 10px 8px;
    border-radius: 24px;
  }
  /* le menu des calques se place d'après la barre entière (et non son bouton, sur la seconde ligne) */
  .tools,
  .layers-wrap {
    position: static;
  }
  .tools {
    grid-area: tools;
  }
  .sep {
    grid-area: sep;
    margin: 6px 0;
  }
  .transport {
    grid-area: transport;
    justify-self: center;
  }
  .extra {
    grid-area: extra;
  }
  /* date, heure et vitesse sur une ligne, ou sur deux si la place manque (écran étroit, date ou vitesse longues) */
  .readout {
    grid-area: readout;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: baseline;
    column-gap: 10px;
    row-gap: 1px;
    min-width: 0;
    padding: 0 8px;
  }
  .date {
    font-size: 14px;
  }
  .sub {
    margin-top: 0;
    white-space: nowrap;
  }
  .btn {
    width: 32px;
    height: 32px;
  }
  .btn.play {
    width: 38px;
    height: 38px;
  }
}
/* téléphone à l'horizontale : une seule ligne, en bas à gauche, au plus près du bord, compacte (hauteur --timebar-h) */
@media (orientation: landscape) and (max-height: 500px) {
  .timebar {
    left: var(--gutter);
    right: auto;
    bottom: var(--bottom-gap);
    transform: none;
    display: flex;
    justify-content: flex-start;
    gap: 8px;
    padding: 6px 12px 6px 8px;
    border-radius: 999px;
  }
  .sep {
    margin: 6px -2px;
  }
  .readout {
    display: block;
    flex: none;
    min-width: 150px;
    padding: 0 8px;
  }
  .date {
    font-size: 15px;
  }
  .sub {
    margin-top: 3px;
  }
  .btn {
    width: 30px;
    height: 30px;
  }
  .btn.play {
    width: 36px;
    height: 36px;
  }
}
</style>
