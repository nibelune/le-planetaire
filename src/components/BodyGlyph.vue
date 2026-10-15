<script setup lang="ts">
import { computed } from 'vue'
import { BODY_BY_ID } from '../data/catalog'
import type { BodyDef, ProceduralPreset } from '../data/types'
import { tr } from '../i18n'
import { app, engineRef } from '../state/app'

const props = defineProps<{ def: BodyDef }>()

/** Référence de taille : la Terre, la Lune pour la Terre elle-même et pour les petits corps. */
const ref = computed(() => {
  const r = props.def.radiusKm
  if (props.def.id === 'earth') return BODY_BY_ID.get('moon')!
  if (props.def.kind !== 'star' && r < 400) return BODY_BY_ID.get('moon')!
  return BODY_BY_ID.get('earth')!
})

/** Teintes des surfaces procédurales (celles du rendu 3D, éclaircies pour un disque vu de face). */
const PROC_COLOR: Record<ProceduralPreset, string> = {
  rock: '#8a847d',
  'rock-dark': '#4d4845',
  'rock-red': '#9a6a52',
  ice: '#dde0e3',
  'ice-dirty': '#aaa7a1',
  sponge: '#b9ac98',
  nucleus: '#423e3b',
}

/**
 * Aspect d'un disque : sa carte de surface (un hémisphère ; la vignette s'affiche en attendant la carte 2k),
 * sinon la teinte de sa surface procédurale ; multipliée, comme dans le rendu 3D, par la teinte propre du corps
 * (la brume orangée de Titan sur une carte grise).
 */
function look(d: BodyDef): Record<string, string> {
  const entry = d.surface.map ? engineRef.value?.store.manifest[d.surface.map] : undefined
  const urls = [entry?.lo, entry?.thumb].filter(Boolean).map((u) => `url(${import.meta.env.BASE_URL}${u})`)
  const out: Record<string, string> = urls.length ? { backgroundImage: urls.join(', ') } : { backgroundColor: PROC_COLOR[d.surface.procedural ?? 'rock'] }
  const t = d.surface.tint
  if (t) out['--tint'] = `rgb(${t.map((v) => Math.round(Math.min(1, v) * 255)).join(' ')})`
  return out
}

/** Diamètre de chaque disque, en fraction du côté du carré : le plus grand en occupe 78 %, l'autre à l'échelle. */
const FILL = 0.78
const pair = computed(() => {
  const a = props.def.radiusKm
  const b = ref.value.radiusKm
  const max = Math.max(a, b, 1e-9)
  return [props.def, ref.value].map((d, i) => ({ def: d, style: { width: `${(FILL * (i ? b : a) * 100) / max}%`, ...look(d) } }))
})
</script>

<template>
  <figure class="compare" role="img" :aria-label="tr.scaleCompare(ref.name[app.lang])">
    <div v-for="p in pair" :key="p.def.id" class="cell">
      <div class="box">
        <!-- un corps bien plus petit que l'autre reste visible : un point de quelques pixels -->
        <span class="ball" :class="{ star: p.def.kind === 'star' }" :style="p.style" />
      </div>
      <div class="name">{{ p.def.name[app.lang] }}</div>
    </div>
  </figure>
</template>

<style scoped>
.compare {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin: 0;
}
.box {
  aspect-ratio: 1;
  display: grid;
  place-items: center;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.04);
}
.ball {
  position: relative;
  min-width: 3px;
  aspect-ratio: 1;
  border-radius: 50%;
  overflow: hidden;
  /* un hémisphère de la carte équirectangulaire */
  background-size: 200% 100%;
  background-position: center;
}
/* teinte propre du corps, multipliée à la surface */
.ball::before {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--tint, transparent);
  mix-blend-mode: multiply;
}
/* éclairé d'en haut à gauche, assombri vers le limbe */
.ball::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background:
    radial-gradient(circle at 32% 28%, rgba(255, 255, 255, 0.16), transparent 42%),
    radial-gradient(circle at 40% 36%, transparent 48%, rgba(0, 0, 0, 0.62) 100%);
}
/* le Soleil brille de lui-même : simple assombrissement centre-bord, et un halo */
.ball.star {
  box-shadow: 0 0 22px rgba(255, 190, 110, 0.35);
}
.ball.star::after {
  background: radial-gradient(circle, transparent 55%, rgba(120, 40, 0, 0.35) 100%);
}
.name {
  margin-top: 8px;
  text-align: center;
  font-size: 10.5px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
