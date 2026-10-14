<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import { AU_KM } from '../astro/constants'
import type { ScaleInfo } from '../engine/Engine'
import { tr } from '../i18n'
import { app, engineRef } from '../state/app'
import { num } from '../ui/format'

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

const title = computed(() => {
  const i = info.value
  if (!i) return app.scaleMode === 'atlas' ? tr.value.scale.legendTrue : tr.value.scale.legendReal
  if (i.kind === 'linear') return i.atlas ? tr.value.scale.legendTrue : tr.value.scale.legendReal
  if (i.center === 'sun') return tr.value.scale.legendSun
  const name = i.center === 'earth' && app.lang === 'fr' ? 'la Terre' : i.centerName[app.lang]
  return tr.value.scale.legendFrom.replace('{name}', name)
})

function niceNumber(x: number): number {
  const e = Math.pow(10, Math.floor(Math.log10(x)))
  const m = x / e
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * e
}
</script>

<template>
  <div class="legend">
    <div class="mode eyebrow">
      {{ title }}<span v-if="info?.kind === 'ruler' && info.center === 'sun'" class="math"> (√r)</span>
    </div>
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
</template>

<style scoped>
.legend {
  position: absolute;
  left: var(--gutter);
  bottom: calc(var(--gutter) + 8px);
  z-index: 5;
  pointer-events: none;
}
.mode {
  font-size: 9.5px;
  color: var(--text-4);
}
.math {
  text-transform: none;
  letter-spacing: 0.04em;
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
@media (max-width: 720px) {
  .legend {
    display: none;
  }
}
</style>
