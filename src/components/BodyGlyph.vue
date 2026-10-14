<script setup lang="ts">
import { computed } from 'vue'
import { BODY_BY_ID } from '../data/catalog'
import type { BodyDef } from '../data/types'
import { tr } from '../i18n'
import { app } from '../state/app'

const props = defineProps<{ def: BodyDef }>()

/** Référence de taille : la Terre, la Lune pour les petits corps, Jupiter pour le Soleil. */
const ref = computed(() => {
  const r = props.def.radiusKm
  if (props.def.id === 'earth') return BODY_BY_ID.get('moon')!
  if (props.def.kind === 'star') return BODY_BY_ID.get('earth')!
  if (r < 400) return BODY_BY_ID.get('moon')!
  return BODY_BY_ID.get('earth')!
})

const geom = computed(() => {
  const W = 260
  const H = 92
  const a = props.def.radiusKm
  const b = ref.value.radiusKm
  const max = Math.max(a, b)
  const scale = (H / 2 - 4) / max
  let ra = Math.max(a * scale, 0.8)
  let rb = Math.max(b * scale, 0.8)
  // le Soleil déborde du cadre : on n'en montre qu'un arc
  const sunMode = props.def.kind === 'star'
  if (sunMode) {
    ra = 900
    rb = Math.max(900 * (b / a), 0.9)
  }
  return { W, H, ra, rb, sunMode }
})
</script>

<template>
  <figure class="glyph">
    <svg :viewBox="`0 0 ${geom.W} ${geom.H}`" role="img" :aria-label="tr.scaleCompare(ref.name[app.lang])">
      <defs>
        <radialGradient :id="`g-${def.id}`" cx="35%" cy="35%" r="75%">
          <stop offset="0%" :stop-color="def.color" stop-opacity="1" />
          <stop offset="70%" :stop-color="def.color" stop-opacity="0.75" />
          <stop offset="100%" stop-color="#000" stop-opacity="0.6" />
        </radialGradient>
      </defs>
      <line x1="0" :y1="geom.H - 1" :x2="geom.W" :y2="geom.H - 1" class="base" />
      <template v-if="geom.sunMode">
        <circle :cx="-geom.ra + 120" :cy="geom.H / 2" :r="geom.ra" :fill="`url(#g-${def.id})`" />
        <circle :cx="200" :cy="geom.H / 2" :r="geom.rb" fill="#7fb0e0" />
        <text x="200" :y="geom.H / 2 - 8" class="lbl">{{ ref.name[app.lang] }}</text>
      </template>
      <template v-else>
        <circle :cx="geom.W / 2 - geom.ra - 14" :cy="geom.H - 1 - geom.ra" :r="geom.ra" :fill="`url(#g-${def.id})`" />
        <circle :cx="geom.W / 2 + geom.rb + 14" :cy="geom.H - 1 - geom.rb" :r="geom.rb" class="ref" :style="{ fill: ref.color }" />
        <text :x="geom.W / 2 + geom.rb + 14" :y="geom.H - 1 - 2 * geom.rb - 6" class="lbl">{{ ref.name[app.lang] }}</text>
      </template>
    </svg>
    <figcaption>{{ tr.scaleCompare(ref.name[app.lang]) }}</figcaption>
  </figure>
</template>

<style scoped>
.glyph {
  margin: 0;
}
svg {
  width: 100%;
  height: auto;
  display: block;
  overflow: visible;
}
.base {
  stroke: var(--hairline-strong);
  stroke-width: 0.6;
}
.ref {
  opacity: 0.55;
}
.lbl {
  fill: var(--text-3);
  font-size: 8px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  text-anchor: middle;
}
figcaption {
  font-size: 10px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--text-4);
  margin-top: 6px;
}
</style>
