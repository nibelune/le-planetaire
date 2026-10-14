<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { BODY_BY_ID, CATALOG } from '../data/catalog'
import type { BodyDef } from '../data/types'
import { tr } from '../i18n'
import { app, engineRef } from '../state/app'
import { category } from '../ui/bodyInfo'
import { normalize } from '../ui/format'
import Icon from './Icon.vue'

const query = ref('')
const input = ref<HTMLInputElement>()
const expanded = ref<Set<string>>(new Set())
const showMinor = ref<Set<string>>(new Set())
const activeIndex = ref(0)

const byKind = (k: BodyDef['kind']) => CATALOG.filter((d) => d.kind === k)
const sections = computed(() => [
  { key: 'sun', items: byKind('star') },
  { key: 'planets', items: byKind('planet') },
  { key: 'dwarfs', items: byKind('dwarf') },
  { key: 'small', items: [...byKind('asteroid'), ...byKind('kbo')] },
  { key: 'comets', items: byKind('comet') },
  { key: 'spacecraft', items: byKind('spacecraft') },
  { key: 'satellites', items: byKind('satellite') },
  { key: 'landers', items: byKind('lander') },
  { key: 'heliosphere', items: byKind('region') },
])

/** satellites de chaque corps, triés par distance — le catalogue est figé : calculé une seule fois */
const NO_MOONS = { major: [] as BodyDef[], minor: [] as BodyDef[] }
const MOONS = new Map(
  CATALOG.filter((d) => d.children?.length).map((d) => {
    const kids = d.children!.map((c) => BODY_BY_ID.get(c)!).sort((a, b) => (a.info.semiMajorKm ?? 0) - (b.info.semiMajorKm ?? 0))
    return [d.id, { major: kids.filter((k) => k.major), minor: kids.filter((k) => !k.major) }]
  }),
)
const moonsOf = (id: string) => MOONS.get(id) ?? NO_MOONS

const results = computed(() => {
  const q = normalize(query.value.trim())
  if (!q) return []
  const scored: [number, BodyDef][] = []
  for (const d of CATALOG) {
    const names = [d.name.fr, d.name.en, d.designation ?? ''].map(normalize)
    let best = Infinity
    for (const n of names) {
      if (!n) continue
      if (n === q) best = Math.min(best, 0)
      else if (n.startsWith(q)) best = Math.min(best, 1)
      else if (n.split(/[\s/-]+/).some((w) => w.startsWith(q))) best = Math.min(best, 2)
      else if (n.includes(q)) best = Math.min(best, 3)
    }
    if (best < Infinity) scored.push([best * 10 + d.priority, d])
  }
  scored.sort((a, b) => a[0] - b[0] || a[1].name[app.lang].localeCompare(b[1].name[app.lang]))
  return scored.slice(0, 14).map((s) => s[1])
})

watch(query, () => (activeIndex.value = 0))
watch(
  () => app.ui.searchFocus,
  async () => {
    app.ui.navOpen = true
    await nextTick()
    input.value?.focus()
    input.value?.select()
  },
)
// déplie automatiquement le parent du corps sélectionné
watch(
  () => app.selectedId,
  (id) => {
    const d = id ? BODY_BY_ID.get(id) : null
    if (d?.kind === 'moon' && d.parent) {
      expanded.value = new Set([...expanded.value, d.parent])
      if (!d.major) showMinor.value = new Set([...showMinor.value, d.parent])
    } else if (d?.kind === 'satellite' && d.parent) {
      expanded.value = new Set([...expanded.value, d.parent])
      showMinor.value = new Set([...showMinor.value, artKey(d.parent)])
    } else if (d?.kind === 'lander' && d.parent) {
      expanded.value = new Set([...expanded.value, d.parent])
      showMinor.value = new Set([...showMinor.value, landKey(d.parent)])
    }
  },
)

function go(id: string) {
  engineRef.value?.focus(id)
  query.value = ''
  if (window.innerWidth < 720) app.ui.navOpen = false
}
function toggle(id: string) {
  const s = new Set(expanded.value)
  if (s.has(id)) s.delete(id)
  else s.add(id)
  expanded.value = s
}
/** clé de dépliage de la liste des satellites artificiels d'un astre */
const artKey = (id: string) => `${id}:artificial`
const ARTIFICIAL = new Map(CATALOG.filter((d) => d.artificial?.length).map((d) => [d.id, d.artificial!.map((c) => BODY_BY_ID.get(c)!)]))
const artificialOf = (id: string) => ARTIFICIAL.get(id) ?? []
/** engins posés à la surface d'un astre (Mars) */
const landKey = (id: string) => `${id}:landed`
const LANDED = new Map(CATALOG.filter((d) => d.landed?.length).map((d) => [d.id, d.landed!.map((c) => BODY_BY_ID.get(c)!)]))
const landedOf = (id: string) => LANDED.get(id) ?? []
/** compteur entre parenthèses : satellites artificiels (Terre) ou engins posés (Mars) */
const extraCount = (d: BodyDef) => d.artificial?.length ?? d.landed?.length ?? 0
const extraTitle = (d: BodyDef) => (d.artificial?.length ? tr.value.artificialCount(d.artificial.length) : tr.value.landedCount(d.landed?.length ?? 0))
function toggleMinor(id: string) {
  const s = new Set(showMinor.value)
  if (s.has(id)) s.delete(id)
  else s.add(id)
  showMinor.value = s
}
function hover(id: string | null) {
  engineRef.value?.hover(id)
}
function onKey(ev: KeyboardEvent) {
  if (ev.key === 'ArrowDown') {
    activeIndex.value = Math.min(results.value.length - 1, activeIndex.value + 1)
    ev.preventDefault()
  } else if (ev.key === 'ArrowUp') {
    activeIndex.value = Math.max(0, activeIndex.value - 1)
    ev.preventDefault()
  } else if (ev.key === 'Enter' && results.value[activeIndex.value]) {
    go(results.value[activeIndex.value].id)
    input.value?.blur()
  } else if (ev.key === 'Escape') {
    query.value = ''
    input.value?.blur()
  }
  ev.stopPropagation()
}
</script>

<template>
  <aside class="nav glass" data-ui-block data-panel="nav" :class="{ open: app.ui.navOpen }" :aria-label="tr.explore">
    <div class="search">
      <Icon name="search" :size="16" />
      <input ref="input" v-model="query" type="search" :placeholder="tr.search" spellcheck="false" autocomplete="off" @keydown="onKey" />
      <kbd v-if="!query">/</kbd>
    </div>

    <div class="body scroll">
      <template v-if="query">
        <ul class="results">
          <li v-for="(d, i) in results" :key="d.id">
            <button class="row result" :class="{ active: i === activeIndex }" @click="go(d.id)" @mouseenter="hover(d.id)" @mouseleave="hover(null)">
              <span class="swatch" :style="{ '--c': d.color }" />
              <span class="name">{{ d.name[app.lang] }}</span>
              <span class="sub">{{ category(d, app.lang) }}</span>
            </button>
          </li>
          <li v-if="!results.length" class="empty display">{{ tr.noResult }}</li>
        </ul>
      </template>

      <template v-else>
        <section v-for="s in sections" :key="s.key" class="section">
          <h3 class="eyebrow">{{ tr.sections[s.key as keyof typeof tr.sections] }}</h3>
          <ul>
            <li v-for="d in s.items" :key="d.id">
              <div class="row" :class="{ selected: app.selectedId === d.id, focus: app.focusId === d.id }">
                <button class="main" @click="go(d.id)" @mouseenter="hover(d.id)" @mouseleave="hover(null)">
                  <span class="swatch" :class="d.kind" :style="{ '--c': d.color }" />
                  <span class="name" :class="{ big: d.kind === 'planet' || d.kind === 'star' }">{{ d.name[app.lang] }}</span>
                  <span v-if="d.moonCount" class="count"
                    >{{ d.moonCount }}<span v-if="extraCount(d)" class="art" :title="extraTitle(d)"> ({{ extraCount(d) }})</span></span
                  >
                </button>
                <button v-if="d.moonCount" class="chev" :class="{ open: expanded.has(d.id) }" :aria-label="tr.moonsCount(d.moonCount)" @click="toggle(d.id)">
                  <Icon name="chevron" :size="14" />
                </button>
              </div>
              <ul v-if="d.moonCount && expanded.has(d.id)" class="moons">
                <li v-for="m in moonsOf(d.id).major" :key="m.id">
                  <button class="row moon" :class="{ selected: app.selectedId === m.id }" @click="go(m.id)" @mouseenter="hover(m.id)" @mouseleave="hover(null)">
                    <span class="tick" />
                    <span class="name">{{ m.name[app.lang] }}</span>
                  </button>
                </li>
                <li v-if="moonsOf(d.id).minor.length">
                  <button class="more" @click="toggleMinor(d.id)">
                    <Icon name="chevron" :size="12" :class="{ rot: showMinor.has(d.id) }" />
                    {{ tr.otherMoons(moonsOf(d.id).minor.length) }}
                  </button>
                  <ul v-if="showMinor.has(d.id)" class="minor">
                    <li v-for="m in moonsOf(d.id).minor" :key="m.id">
                      <button class="row moon small" :class="{ selected: app.selectedId === m.id, retro: m.retrograde }" @click="go(m.id)" @mouseenter="hover(m.id)" @mouseleave="hover(null)">
                        <span class="tick" />
                        <span class="name">{{ m.name[app.lang] }}</span>
                      </button>
                    </li>
                  </ul>
                </li>
                <li v-if="d.artificial?.length">
                  <button class="more" @click="toggleMinor(artKey(d.id))">
                    <Icon name="chevron" :size="12" :class="{ rot: showMinor.has(artKey(d.id)) }" />
                    {{ tr.artificialCount(d.artificial.length) }}
                  </button>
                  <ul v-if="showMinor.has(artKey(d.id))" class="minor">
                    <li v-for="m in artificialOf(d.id)" :key="m.id">
                      <button class="row moon artificial" :class="{ selected: app.selectedId === m.id }" @click="go(m.id)" @mouseenter="hover(m.id)" @mouseleave="hover(null)">
                        <span class="swatch satellite" :style="{ '--c': m.color }" />
                        <span class="name">{{ m.name[app.lang] }}</span>
                      </button>
                    </li>
                  </ul>
                </li>
                <li v-if="d.landed?.length">
                  <button class="more" @click="toggleMinor(landKey(d.id))">
                    <Icon name="chevron" :size="12" :class="{ rot: showMinor.has(landKey(d.id)) }" />
                    {{ tr.landedCount(d.landed.length) }}
                  </button>
                  <ul v-if="showMinor.has(landKey(d.id))" class="minor">
                    <li v-for="m in landedOf(d.id)" :key="m.id">
                      <button class="row moon artificial" :class="{ selected: app.selectedId === m.id }" @click="go(m.id)" @mouseenter="hover(m.id)" @mouseleave="hover(null)">
                        <span class="swatch lander" :style="{ '--c': m.color }" />
                        <span class="name">{{ m.name[app.lang] }}</span>
                      </button>
                    </li>
                  </ul>
                </li>
              </ul>
            </li>
          </ul>
        </section>
      </template>
    </div>
  </aside>
</template>

<style scoped>
.nav {
  position: absolute;
  left: var(--gutter);
  top: 84px;
  bottom: 112px;
  width: 268px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  transform: translateX(calc(-100% - 40px));
  opacity: 0;
  transition: transform 0.6s var(--ease), opacity 0.5s var(--ease);
  z-index: 10;
}
.nav.open {
  transform: none;
  opacity: 1;
}
.search {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--hairline);
  color: var(--text-3);
}
.search input {
  flex: 1;
  min-width: 0;
  background: none;
  border: 0;
  outline: none;
  font-size: 13.5px;
  color: var(--text-1);
}
.search input::placeholder {
  color: var(--text-4);
}
.search input::-webkit-search-cancel-button {
  filter: invert(0.7);
}
kbd {
  font-family: var(--font-ui);
  font-size: 10px;
  padding: 1px 6px;
  border: 1px solid var(--hairline-strong);
  border-radius: 5px;
  color: var(--text-3);
}
.body {
  flex: 1;
  overflow-y: auto;
  padding: 6px 8px 16px;
}
.section {
  margin-top: 12px;
}
.section h3 {
  margin: 0 0 4px 10px;
}
ul {
  list-style: none;
  margin: 0;
  padding: 0;
}
.row {
  display: flex;
  align-items: center;
  width: 100%;
  border-radius: 8px;
  transition: background 0.2s;
}
.row:hover {
  background: rgba(255, 255, 255, 0.04);
}
.row.selected {
  background: var(--gold-soft);
}
.row .main {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 10px;
  text-align: left;
  min-width: 0;
}
.result {
  display: grid;
  grid-template-columns: 10px 1fr;
  grid-template-rows: auto auto;
  column-gap: 10px;
  padding: 7px 10px;
  text-align: left;
}
.result .swatch {
  grid-row: span 2;
  align-self: center;
}
.result .sub {
  grid-column: 2;
  font-size: 11px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.result.active {
  background: rgba(255, 255, 255, 0.06);
}
.swatch {
  width: 9px;
  height: 9px;
  flex: none;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, color-mix(in srgb, var(--c) 100%, white 30%), var(--c) 55%, color-mix(in srgb, var(--c) 40%, black));
  box-shadow: 0 0 8px color-mix(in srgb, var(--c) 40%, transparent);
}
.swatch.star {
  width: 11px;
  height: 11px;
  box-shadow: 0 0 10px var(--c);
}
.swatch.comet {
  border-radius: 50% 0 50% 50%;
  transform: rotate(-45deg);
}
.swatch.spacecraft {
  border-radius: 1px;
  transform: rotate(45deg) scale(0.8);
}
/* satellite artificiel : petit corps entre deux ailes */
.swatch.satellite {
  width: 11px;
  height: 5px;
  border-radius: 1px;
  background: linear-gradient(90deg, var(--c) 0 35%, transparent 35% 42%, color-mix(in srgb, var(--c) 100%, white 35%) 42% 58%, transparent 58% 65%, var(--c) 65%);
  box-shadow: 0 0 6px color-mix(in srgb, var(--c) 40%, transparent);
}
/* frontière de l'héliosphère : anneau */
.swatch.region {
  background: none;
  border: 1.5px solid var(--c);
  box-shadow: 0 0 6px color-mix(in srgb, var(--c) 40%, transparent);
}
/* engin posé : petit triangle */
.swatch.lander {
  width: 9px;
  height: 8px;
  border-radius: 0;
  clip-path: polygon(50% 0, 100% 100%, 0 100%);
  box-shadow: none;
}
.artificial .swatch {
  margin-left: 2px;
}
.name {
  font-size: 13px;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.name.big {
  font-family: var(--font-display);
  font-size: 14.5px;
  font-weight: 650;
  letter-spacing: 0.02em;
}
.count {
  margin-left: auto;
  font-size: 10.5px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
/* satellites artificiels, entre parenthèses après les satellites naturels */
.count .art {
  color: var(--text-4);
}
.chev {
  padding: 6px 8px;
  color: var(--text-3);
  transition: transform 0.3s var(--ease), color 0.2s;
}
.chev:hover {
  color: var(--text-1);
}
.chev.open {
  transform: rotate(90deg);
}
.moons {
  margin: 2px 0 6px 16px;
  border-left: 1px solid var(--hairline);
}
.moon {
  gap: 9px;
  padding: 4px 10px;
  text-align: left;
}
.moon .name {
  font-size: 12.5px;
  color: var(--text-2);
}
.moon.small .name {
  font-size: 11.5px;
  color: var(--text-3);
}
.moon.retro .tick {
  background: rgba(143, 182, 232, 0.6);
}
.tick {
  width: 8px;
  height: 1px;
  background: var(--hairline-strong);
  flex: none;
}
.more {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--gold);
  opacity: 0.85;
}
.more .rot {
  transform: rotate(90deg);
}
.minor {
  max-height: 260px;
  overflow-y: auto;
}
.empty {
  padding: 18px 12px;
  color: var(--text-3);
  font-style: italic;
}
@media (max-width: 720px) {
  .nav {
    top: 64px;
    bottom: 132px;
    width: calc(100vw - 2 * var(--gutter));
  }
}
</style>
