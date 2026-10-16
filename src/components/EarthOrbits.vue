<script setup lang="ts">
import { computed } from 'vue'
import type { Layers } from '../engine/layers'
import { FLEET_BY_ID, type FleetDef } from '../data/fleets'
import { tr } from '../i18n'
import { app } from '../state/app'
import { num } from '../ui/format'

/**
 * Fiche de la Terre : ce qui tourne autour d'elle — satellites remarquables, nuage des satellites actifs et ses
 * flottes (afficher, masquer, isoler).
 */
const layers: (keyof Layers)[] = ['satellites', 'satcloud']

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
</script>

<template>
  <section class="orbits" :aria-label="tr.layers.earthTitle">
    <div class="eyebrow head">{{ tr.layers.earthTitle }}</div>
    <template v-for="k in layers" :key="k">
      <label class="switch">
        <span class="txt">
          <span>{{ tr.layers[k] }}</span>
          <small v-if="k === 'satellites'">{{ tr.layerHints.satellites }}</small>
          <small v-else>{{ tr.layerHints.satcloud(swarmCount) }}</small>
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
</template>

<style scoped>
.orbits {
  margin-top: 22px;
}
.head {
  margin-bottom: 6px;
}
.switch {
  border-bottom: 1px solid var(--hairline);
  padding: 9px 0;
}
.txt {
  display: grid;
  gap: 2px;
  padding-right: 12px;
}
.txt small {
  font-size: 11px;
  line-height: 1.4;
  color: var(--text-3);
}
/* flottes du nuage de satellites */
.fleets {
  margin: 10px 0 4px;
  transition: opacity 0.3s;
}
.fleets.dim {
  opacity: 0.45;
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
  gap: 12px;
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
.fgroup {
  margin: 8px 0 5px;
  font-size: 9.5px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--text-4);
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
  padding: 3px 8px 3px 7px;
  border-radius: 999px;
  border: 1px solid var(--hairline-strong);
  background: rgba(255, 255, 255, 0.04);
  font-size: 11px;
  color: var(--text-1);
  transition: opacity 0.25s, background 0.25s, border-color 0.25s;
}
.chip:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.08);
}
.chip:disabled {
  cursor: default;
}
.chip b {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  box-shadow: 0 0 6px currentColor;
}
.chip .n {
  font-size: 9.5px;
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
  margin: 8px 0 0;
  font-size: 10.5px;
  line-height: 1.4;
  color: var(--text-4);
}
</style>
