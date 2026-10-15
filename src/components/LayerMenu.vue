<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { Layers } from '../engine/layers'
import { tr } from '../i18n'
import { FLEET_BY_ID, type FleetDef } from '../data/fleets'
import { app } from '../state/app'
import { num } from '../ui/format'

const root = ref<HTMLElement>()
/** calques généraux, puis calques propres à la Terre (satellites artificiels) */
const general: (keyof Layers)[] = ['orbits', 'trails', 'labels', 'starNames', 'constellations', 'moons', 'minorMoons', 'dwarfs', 'belts', 'kuiper', 'comets', 'spacecraft', 'landers', 'heliosphere']
const earth: (keyof Layers)[] = ['satellites', 'satcloud']

/** nombre de satellites du nuage (chargé en tâche de fond), pour l'explication du calque */
const swarmCount = computed(() => (app.swarmCount ? num(app.lang, app.swarmCount) : '≈ 16 700'))

/** flottes du nuage, regroupées par usage */
const fleetGroups = computed(() => {
  const groups: { id: FleetDef['group']; items: (FleetDef & { count: number })[] }[] = [
    { id: 'internet', items: [] },
    { id: 'navigation', items: [] },
    { id: 'other', items: [] },
  ]
  for (const f of app.fleetList) {
    const def = FLEET_BY_ID.get(f.id)
    if (def) groups.find((g) => g.id === def.group)!.items.push({ ...def, count: f.count })
  }
  return groups.filter((g) => g.items.length)
})
const someHidden = computed(() => app.fleetList.some((f) => app.fleets[f.id] === false))
const someShown = computed(() => app.fleetList.some((f) => app.fleets[f.id] !== false))
// les flottes ne se règlent que lorsque le nuage est affiché
function toggleFleet(id: string) {
  if (app.layers.satcloud) app.fleets[id] = app.fleets[id] === false
}
/** double-clic : cette flotte seule */
function soloFleet(id: string) {
  if (app.layers.satcloud) for (const f of app.fleetList) app.fleets[f.id] = f.id === id
}
function showAll() {
  for (const f of app.fleetList) app.fleets[f.id] = true
}
/** tout masquer : pour ne réafficher ensuite qu'une ou deux flottes */
function hideAll() {
  for (const f of app.fleetList) app.fleets[f.id] = false
}

function onDoc(e: PointerEvent) {
  const el = root.value
  if (el && !el.parentElement!.contains(e.target as Node)) app.ui.layersOpen = false
}
onMounted(() => document.addEventListener('pointerdown', onDoc))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDoc))
</script>

<template>
  <div ref="root" class="menu glass scroll">
    <div class="eyebrow head">{{ tr.layers.title }}</div>
    <label v-for="k in general" :key="k" class="switch">
      <span>{{ tr.layers[k] }}</span>
      <input v-model="app.layers[k]" type="checkbox" />
      <i />
    </label>
    <label class="range">
      <span>{{ tr.milkyWay }}</span>
      <input v-model.number="app.milkyWay" type="range" min="0" max="2" step="0.05" :aria-label="tr.milkyWay" />
    </label>

    <!-- réglages propres à la Terre : satellites artificiels -->
    <section class="earth" :aria-label="tr.layers.earthTitle">
      <div class="eyebrow head"><i class="globe" aria-hidden="true" />{{ tr.layers.earthTitle }}</div>
      <template v-for="k in earth" :key="k">
        <label class="switch">
          <span class="txt">
            <span>{{ tr.layers[k] }}</span>
            <small v-if="k === 'satellites'">{{ tr.layerHints.satellites }}</small>
            <small v-else-if="k === 'satcloud'">{{ tr.layerHints.satcloud(swarmCount) }}</small>
          </span>
          <input v-model="app.layers[k]" type="checkbox" />
          <i />
        </label>
        <!-- flottes du nuage : afficher, masquer, isoler -->
        <div v-if="k === 'satcloud' && fleetGroups.length" class="fleets" :class="{ dim: !app.layers.satcloud }">
          <div class="fleet-head">
            <span>{{ tr.fleetsTitle }}</span>
            <span class="acts">
              <button :disabled="!app.layers.satcloud || !someHidden" @click="showAll">{{ tr.fleetAll }}</button>
              <button :disabled="!app.layers.satcloud || !someShown" @click="hideAll">{{ tr.fleetNone }}</button>
            </span>
          </div>
          <template v-for="g in fleetGroups" :key="g.id">
            <div class="fgroup">{{ tr.fleetGroups[g.id] }}</div>
            <div class="chips">
              <button
                v-for="f in g.items"
                :key="f.id"
                class="chip"
                :class="{ off: app.fleets[f.id] === false }"
                :aria-pressed="app.fleets[f.id] !== false"
                :disabled="!app.layers.satcloud"
                :title="`${f.name[app.lang]} · ${f.note[app.lang]}`"
                @click="toggleFleet(f.id)"
                @dblclick="soloFleet(f.id)"
              >
                <b :style="{ background: f.color }" />{{ f.name[app.lang] }}<span class="n">{{ num(app.lang, f.count) }}</span>
              </button>
            </div>
          </template>
          <p class="fleet-foot">{{ tr.fleetHint }}</p>
        </div>
      </template>
    </section>

    <section class="quality">
      <div class="eyebrow head">{{ tr.quality.title }}</div>
      <div class="seg">
        <button :class="{ on: app.quality === 'high' }" @click="app.quality = 'high'">{{ tr.quality.high }}</button>
        <button :class="{ on: app.quality === 'medium' }" @click="app.quality = 'medium'">{{ tr.quality.medium }}</button>
      </div>
      <p class="hint">{{ app.scaleMode === 'atlas' ? tr.scale.atlasHint : tr.scale.realHint }}</p>
    </section>
  </div>
</template>

<style scoped>
.menu {
  position: absolute;
  right: -6px;
  top: 46px;
  width: 260px;
  padding: 14px 16px 16px;
  background: var(--glass-strong);
  /* petits écrans : le menu défile plutôt que de déborder */
  max-height: calc(100dvh - 96px);
  overflow-y: auto;
  overscroll-behavior: contain;
}
/* apparition et disparition en fondu (transition « pop » posée par la barre d'outils) */
.menu.pop-enter-active {
  transition: opacity 0.35s var(--ease), transform 0.35s var(--ease);
}
.menu.pop-leave-active {
  transition: opacity 0.22s ease-in, transform 0.22s ease-in;
}
.menu.pop-enter-from,
.menu.pop-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
.head {
  margin: 4px 0 8px;
}
/* sections après les calques généraux (Terre, qualité) : un simple filet les sépare */
.earth,
.quality {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--hairline);
}
.earth .head {
  display: flex;
  align-items: center;
  gap: 6px;
}
.globe {
  width: 6px;
  height: 6px;
  flex: none;
  border-radius: 50%;
  background: #6fa3e0;
  opacity: 0.8;
}
.switch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 0;
  font-size: 13px;
  color: var(--text-2);
  cursor: pointer;
}
.txt {
  display: grid;
  gap: 2px;
  padding-right: 10px;
}
.txt small {
  font-size: 11px;
  line-height: 1.4;
  color: var(--text-4);
}
/* flottes du nuage de satellites */
.fleets {
  margin: 2px 0 8px;
  padding: 8px 0 2px 10px;
  border-left: 1px solid var(--hairline);
  transition: opacity 0.3s;
}
.fleets.dim {
  opacity: 0.45;
}
.fgroup {
  margin: 6px 0 5px;
  font-size: 9.5px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--text-4);
}
.fgroup:first-child {
  margin-top: 0;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px 2px 6px;
  border-radius: 999px;
  border: 1px solid var(--hairline-strong);
  background: rgba(255, 255, 255, 0.04);
  font-size: 10.5px;
  color: var(--text-1);
  transition: opacity 0.25s, background 0.25s, border-color 0.25s;
}
.chip:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.08);
}
.chip:disabled {
  cursor: default;
}
.fleet-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 9.5px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--text-3);
}
.acts {
  display: flex;
  gap: 10px;
  letter-spacing: 0.02em;
  text-transform: none;
}
.acts button {
  font-size: 11px;
  color: var(--gold);
  transition: opacity 0.2s;
}
.acts button:hover:not(:disabled) {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.acts button:disabled {
  opacity: 0.35;
  cursor: default;
}
.chip b {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  box-shadow: 0 0 6px currentColor;
}
.chip .n {
  font-size: 9px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.chip.off {
  opacity: 0.4;
  border-color: var(--hairline);
  background: none;
}
.chip.off b {
  box-shadow: none;
}
.fleet-foot {
  margin: 7px 0 0;
  font-size: 10.5px;
  line-height: 1.4;
  color: var(--text-4);
}
.switch input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}
.switch i {
  position: relative;
  width: 30px;
  height: 17px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  transition: background 0.25s;
  flex: none;
}
.switch i::after {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: var(--text-2);
  transition: transform 0.3s var(--ease), background 0.25s;
}
.switch input:checked + i {
  background: var(--gold-soft);
}
.switch input:checked + i::after {
  transform: translateX(13px);
  background: var(--gold);
}
.switch input:focus-visible + i {
  outline: 1px solid var(--gold);
  outline-offset: 2px;
}
.range {
  display: grid;
  gap: 8px;
  padding: 10px 0 2px;
  font-size: 13px;
  color: var(--text-2);
}
.range input {
  width: 100%;
  height: 17px;
  appearance: none;
  -webkit-appearance: none;
  background: transparent;
  cursor: pointer;
}
.range input::-webkit-slider-runnable-track {
  height: 3px;
  border-radius: 2px;
  background: linear-gradient(90deg, var(--gold-soft), rgba(255, 255, 255, 0.12));
}
.range input::-moz-range-track {
  height: 3px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.12);
}
.range input::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 13px;
  height: 13px;
  margin-top: -5px;
  border-radius: 50%;
  background: var(--gold);
  box-shadow: 0 0 8px var(--gold-glow);
}
.range input::-moz-range-thumb {
  width: 13px;
  height: 13px;
  border: 0;
  border-radius: 50%;
  background: var(--gold);
}
.seg {
  display: flex;
  gap: 4px;
  padding: 3px;
  background: rgba(0, 0, 0, 0.35);
  border-radius: 9px;
}
.seg button {
  flex: 1;
  padding: 6px;
  border-radius: 7px;
  font-size: 12px;
  color: var(--text-3);
}
.seg button.on {
  background: var(--gold-soft);
  color: var(--gold);
}
.hint {
  margin: 14px 0 0;
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--text-3);
}
</style>
