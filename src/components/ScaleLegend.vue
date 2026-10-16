<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import { AU_KM } from '../astro/constants'
import type { ScaleInfo } from '../engine/Engine'
import { tr } from '../i18n'
import { app, engineRef } from '../state/app'
import { num } from '../ui/format'
import Icon from './Icon.vue'

/**
 * L'échelle dépend de la caméra (zoom, cible, mode) et non de l'état Vue :
 * elle est relue à intervalle régulier, même lorsque le temps est en pause.
 */
const info = shallowRef<ScaleInfo | null>(null)
let key = ''
let timer = 0

function poll() {
  const next = engineRef.value?.scaleInfo() ?? null
  const k = !next
    ? ''
    : next.kind === 'linear'
      ? `l${next.atlas}${next.kmPerPx.toPrecision(3)}`
      : `r${next.center}${next.ticks.map((t) => `${t.v}@${t.px.toFixed(0)}`).join()}`
  if (k !== key) {
    key = k
    info.value = next
  }
}
onMounted(() => {
  poll()
  timer = window.setInterval(poll, 150)
})
onBeforeUnmount(() => clearInterval(timer))

const bar = computed(() => {
  const i = info.value
  if (i?.kind !== 'linear') return null
  const kmpp = i.kmPerPx
  const target = kmpp * 110
  let len: number
  let label: string
  if (target < 1) {
    // échelle des sondes : mètres
    const m = niceNumber(target * 1000)
    len = m / 1000
    label = `${num(app.lang, m, m < 1 ? 2 : 0)} m`
  } else if (target > 0.3 * AU_KM) {
    const au = niceNumber(target / AU_KM)
    len = au * AU_KM
    label = `${num(app.lang, au, au < 1 ? 2 : 0)} ${tr.value.scale.au}`
  } else {
    len = niceNumber(target)
    label = `${num(app.lang, len)} km`
  }
  return { px: len / kmpp, label }
})

const ruler = computed(() => {
  const i = info.value
  if (i?.kind !== 'ruler') return null
  const unit = i.unit === 'au' ? tr.value.scale.au : 'M km'
  const last = i.ticks.length - 1
  return {
    width: i.ticks[last].px,
    ticks: i.ticks.map((t, k) => ({
      px: t.px,
      label: num(app.lang, t.v, t.v < 1 ? 4 : 0) + (k === last ? ` ${unit}` : ''),
      inner: k > 0 && k < last,
      first: k === 0,
    })),
  }
})

/**
 * Au-dessus de la règle, ce qu'elle mesure : graduations inégales, distances compressées ; simple barre, distances
 * réelles (près d'un astre, même en échelle adaptée, les distances sont dessinées à leur vraie proportion).
 */
const title = computed(() => {
  const i = info.value
  if (!i) return app.scaleMode === 'real' ? tr.value.scale.legendReal : tr.value.scale.legendAtlas
  return i.kind === 'ruler' ? tr.value.scale.legendAtlas : tr.value.scale.legendReal
})

/** Bouton d'échelle : son état (grisé en mode adapté, doré en mode réel) et l'action qu'il propose. */
const real = computed(() => app.scaleMode === 'real')
const toggleTitle = computed(() => {
  const s = tr.value.scale
  return `${real.value ? s.toAtlas : s.toReal} (E)`
})
function toggleScale() {
  app.scaleMode = real.value ? 'atlas' : 'real'
}

function niceNumber(x: number): number {
  const e = Math.pow(10, Math.floor(Math.log10(x)))
  const m = x / e
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * e
}
</script>

<template>
  <div class="legend">
    <button class="scale-toggle" :class="{ on: real }" data-ui-block :aria-pressed="real" :aria-label="tr.scale.realToast" :title="toggleTitle" @click="toggleScale">
      <Icon name="spread" :size="17" />
    </button>
    <div class="readout">
      <div v-if="title" class="mode eyebrow">{{ title }}</div>
      <div v-if="bar" class="bar">
        <span class="line" :style="{ width: bar.px + 'px' }" />
        <span class="scale-lbl">{{ bar.label }}</span>
      </div>
      <div v-else-if="ruler" class="ruler" :style="{ width: ruler.width + 'px' }">
        <span class="axis" />
        <template v-for="t in ruler.ticks" :key="t.label">
          <span v-if="t.inner" class="tick" :style="{ left: t.px + 'px' }" />
          <span class="scale-lbl tl" :class="{ first: t.first }" :style="{ left: t.px + 'px' }">{{ t.label }}</span>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.legend {
  position: absolute;
  left: var(--gutter);
  bottom: calc(var(--gutter) + 8px);
  z-index: 5;
  display: flex;
  align-items: center;
  gap: 12px;
  pointer-events: none;
}
/* échelle adaptée / réelle : une icône seule, grisée en mode adapté, dorée en mode réel */
.scale-toggle {
  flex: none;
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  color: var(--text-3);
  background: var(--glass);
  border: 1px solid var(--hairline);
  backdrop-filter: var(--blur);
  -webkit-backdrop-filter: var(--blur);
  pointer-events: auto;
  transition: color 0.25s, border-color 0.25s, background 0.25s;
}
.scale-toggle:hover {
  color: var(--text-1);
  border-color: var(--hairline-strong);
}
.scale-toggle.on {
  color: var(--gold);
  border-color: rgba(216, 182, 115, 0.4);
}
.mode {
  font-size: 9.5px;
  color: var(--text-4);
}
/* barre seule (sans intitulé) : pas d'écart au-dessus */
.readout > :first-child {
  margin-top: 0;
}
.bar {
  margin-top: 8px;
  display: flex;
  align-items: center;
  gap: 10px;
}
.line {
  height: 6px;
  border: 1px solid var(--text-3);
  border-top: 0;
  transition: width 0.3s var(--ease);
}
.scale-lbl {
  font-size: 11px;
  color: var(--text-2);
  font-variant-numeric: tabular-nums;
}
/* règle non linéaire : graduations rondes à leur distance compressée */
.ruler {
  position: relative;
  height: 26px;
  margin-top: 8px;
  transition: width 0.3s var(--ease);
}
.axis {
  position: absolute;
  inset: 0 0 auto;
  height: 6px;
  border: 1px solid var(--text-3);
  border-top: 0;
}
.tick {
  position: absolute;
  top: 1px;
  width: 1px;
  height: 5px;
  background: var(--text-3);
  transition: left 0.3s var(--ease);
}
.tl {
  position: absolute;
  top: 11px;
  transform: translateX(-50%);
  white-space: nowrap;
  font-size: 10.5px;
  transition: left 0.3s var(--ease);
}
/* le zéro s'aligne sur le bord gauche plutôt que de déborder */
.tl.first {
  transform: translateX(-3px);
}
/* juste au-dessus du téléphone, la barre du temps (à droite) n'en laisse pas la place : la règle s'efface */
@media (max-width: 739.98px) {
  .readout {
    display: none;
  }
}
/* téléphone : la légende s'efface, le bouton reste seul, en petite pastille juste au-dessus de la barre du temps
   (à gauche, en face de la pastille de la fiche) ; une fiche ouverte le recouvre */
@media (max-width: 720px) {
  .legend {
    bottom: calc(var(--gutter) + env(safe-area-inset-bottom, 0px) + var(--timebar-h) + 12px);
  }
  .readout {
    display: none;
  }
  .scale-toggle {
    width: 32px;
    height: 32px;
  }
}
/* téléphone à l'horizontale : la règle s'efface ; le bouton, seul moyen d'y changer d'échelle, reste en petite
   pastille juste au-dessus de la barre du temps */
@media (orientation: landscape) and (max-height: 500px) {
  .legend {
    bottom: calc(var(--bottom-gap) + var(--timebar-h) + 8px);
  }
  .readout {
    display: none;
  }
  .scale-toggle {
    width: 32px;
    height: 32px;
  }
}
</style>
