<script setup lang="ts">
import { computed, ref } from 'vue'
import { BODY_BY_ID } from '../data/catalog'
import type { BodyDef } from '../data/types'
import { tr } from '../i18n'
import { app, engineRef } from '../state/app'
import { distanceKm } from '../ui/format'
import Icon from './Icon.vue'

const props = defineProps<{ def: BodyDef }>()

const defs = (ids?: string[]) => (ids ?? []).map((id) => BODY_BY_ID.get(id)!).filter(Boolean)

/** Satellites naturels, du plus proche au plus lointain : les grands en liste, les petits repliés. */
const moons = computed(() => {
  const all = defs(props.def.children).sort((a, b) => (a.info.semiMajorKm ?? 0) - (b.info.semiMajorKm ?? 0))
  const major = all.filter((m) => m.major)
  const minor = all.filter((m) => !m.major)
  // peu de petits satellites, ou aucun grand : tous en liste
  if (!major.length || minor.length <= 4) return { rows: all, more: [] }
  return { rows: major, more: minor }
})
const artificial = computed(() => defs(props.def.artificial))
const landed = computed(() => defs(props.def.landed))
const showMore = ref(false)

/** Visite : vol vers le corps, dont la fiche remplace celle-ci. */
function visit(id: string) {
  hover(null)
  engineRef.value?.focus(id)
}
function hover(id: string | null) {
  engineRef.value?.hover(id)
}
</script>

<template>
  <section v-if="moons.rows.length" class="kids">
    <div class="eyebrow head">{{ tr.data.moons }}<span class="count">{{ moons.rows.length + moons.more.length }}</span></div>
    <ul class="rows">
      <li v-for="m in moons.rows" :key="m.id">
        <button class="row" @click="visit(m.id)" @mouseenter="hover(m.id)" @mouseleave="hover(null)">
          <span class="name">{{ m.name[app.lang] }}</span>
          <span v-if="m.info.semiMajorKm" class="sub">{{ distanceKm(app.lang, m.info.semiMajorKm) }}</span>
        </button>
      </li>
    </ul>
    <template v-if="moons.more.length">
      <button class="more" :aria-expanded="showMore" @click="showMore = !showMore">
        <Icon name="chevron" :size="12" :class="{ rot: showMore }" />{{ tr.otherMoons(moons.more.length) }}
      </button>
      <ul v-if="showMore" class="grid">
        <li v-for="m in moons.more" :key="m.id">
          <button class="cell" @click="visit(m.id)" @mouseenter="hover(m.id)" @mouseleave="hover(null)">{{ m.name[app.lang] }}</button>
        </li>
      </ul>
    </template>
  </section>

  <section v-if="artificial.length" class="kids">
    <div class="eyebrow head">{{ tr.sections.satellites }}<span class="count">{{ artificial.length }}</span></div>
    <ul class="rows">
      <li v-for="m in artificial" :key="m.id">
        <button class="row" @click="visit(m.id)" @mouseenter="hover(m.id)" @mouseleave="hover(null)">
          <span class="name">{{ m.name[app.lang] }}</span>
          <span v-if="m.role" class="sub">{{ tr.roles[m.role] }}</span>
        </button>
      </li>
    </ul>
  </section>

  <section v-if="landed.length" class="kids">
    <div class="eyebrow head">{{ tr.sections.landers }}<span class="count">{{ landed.length }}</span></div>
    <ul class="rows">
      <li v-for="m in landed" :key="m.id">
        <button class="row" @click="visit(m.id)" @mouseenter="hover(m.id)" @mouseleave="hover(null)">
          <span class="name">{{ m.name[app.lang] }}</span>
          <span v-if="m.landerRole" class="sub">{{ tr.landerKinds[m.landerRole] }}</span>
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.kids {
  margin-top: 22px;
}
.head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 8px;
}
.count {
  font-size: 10px;
  letter-spacing: 0.06em;
  color: var(--text-4);
}
ul {
  list-style: none;
  margin: 0;
  padding: 0;
}
.rows {
  border-top: 1px solid var(--hairline);
}
.row {
  display: flex;
  align-items: baseline;
  gap: 12px;
  width: 100%;
  padding: 8px 0;
  border-bottom: 1px solid var(--hairline);
  text-align: left;
  font-size: 12.5px;
}
.name {
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: color 0.2s;
}
.sub {
  margin-left: auto;
  flex: none;
  font-size: 11.5px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.row:hover .name {
  color: var(--gold);
}
.more {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  padding: 4px 0;
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--gold);
  opacity: 0.85;
}
.more:hover {
  opacity: 1;
}
.more :deep(svg) {
  transition: transform 0.3s var(--ease);
}
.more .rot {
  transform: rotate(90deg);
}
/* petits satellites : noms serrés sur deux colonnes */
.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1px 10px;
  margin-top: 6px;
}
.cell {
  width: 100%;
  padding: 4px 6px;
  margin-left: -6px;
  border-radius: 6px;
  text-align: left;
  font-size: 11.5px;
  color: var(--text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: background 0.15s, color 0.15s;
}
.cell:hover {
  background: rgba(255, 255, 255, 0.05);
  color: var(--gold);
}
</style>
