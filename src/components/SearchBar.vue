<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { tr } from '../i18n'
import { app, engineRef } from '../state/app'
import { category } from '../ui/bodyInfo'
import { searchBodies } from '../ui/search'
import Icon from './Icon.vue'

const query = ref('')
const input = ref<HTMLInputElement>()
const focused = ref(false)
const activeIndex = ref(0)

const results = computed(() => searchBodies(query.value, app.lang))
/** suggestions dès la première lettre, tant que le champ a la main */
const open = computed(() => focused.value && !!query.value.trim())

watch(query, () => (activeIndex.value = 0))
/**
 * Le champ prend la main (touche « / », loupe du téléphone). Appelée dans le geste même : sur iPhone, le clavier
 * ne s'ouvre que si le champ est focalisé pendant le geste, d'où un champ fermé resté focalisable (voir TopBar).
 */
function focusInput() {
  app.ui.searchOpen = true
  input.value?.focus()
  input.value?.select()
}
/** Referme le champ (téléphone) : saisie effacée, clavier rangé. */
function close() {
  query.value = ''
  input.value?.blur()
  app.ui.searchOpen = false
}
defineExpose({ focusInput, close })
watch(() => app.ui.searchFocus, focusInput)

/** Choix d'une suggestion : vol vers le corps et ouverture de sa fiche. */
function go(id: string) {
  engineRef.value?.focus(id)
  hover(null)
  close()
}
function hover(id: string | null) {
  engineRef.value?.hover(id)
}
/** suggestion survolée : elle devient la suggestion active, et son corps est repéré dans la scène */
function point(i: number) {
  activeIndex.value = i
  hover(results.value[i]?.id ?? null)
}
function onBlur() {
  focused.value = false
  hover(null)
  // téléphone : le champ ouvert par la loupe se referme s'il est resté vide
  if (!query.value.trim()) app.ui.searchOpen = false
}
function onKey(ev: KeyboardEvent) {
  const n = results.value.length
  if (ev.key === 'ArrowDown' && n) {
    activeIndex.value = (activeIndex.value + 1) % n
    ev.preventDefault()
  } else if (ev.key === 'ArrowUp' && n) {
    activeIndex.value = (activeIndex.value - 1 + n) % n
    ev.preventDefault()
  } else if (ev.key === 'Enter' && results.value[activeIndex.value]) {
    go(results.value[activeIndex.value].id)
  } else if (ev.key === 'Escape') {
    close()
  }
  // les raccourcis de l'atlas ne s'appliquent pas à la saisie
  ev.stopPropagation()
}
</script>

<template>
  <div class="search" :class="{ open }" role="search" data-panel="search">
    <label class="field glass" data-ui-block>
      <Icon name="search" :size="16" />
      <input
        ref="input"
        v-model="query"
        type="search"
        :placeholder="tr.search"
        :aria-label="tr.search"
        :aria-expanded="open"
        aria-controls="search-suggestions"
        aria-autocomplete="list"
        role="combobox"
        spellcheck="false"
        autocomplete="off"
        @focus="focused = true"
        @blur="onBlur"
        @keydown="onKey"
      />
      <kbd v-if="!query && !focused" aria-hidden="true">/</kbd>
    </label>

    <Transition name="drop">
      <!-- mousedown.prevent : un clic sur une suggestion ne retire pas la main au champ avant d'être traité -->
      <ul v-if="open" id="search-suggestions" class="suggestions glass" role="listbox" data-ui-block @mousedown.prevent>
        <li v-for="(d, i) in results" :key="d.id" role="option" :aria-selected="i === activeIndex">
          <button class="row" :class="{ active: i === activeIndex }" tabindex="-1" @click="go(d.id)" @mouseenter="point(i)" @mouseleave="hover(null)">
            <span class="swatch" :class="d.kind" :style="{ '--c': d.color }" />
            <span class="name">{{ d.name[app.lang] }}</span>
            <span class="sub">{{ category(d, app.lang) }}</span>
          </button>
        </li>
        <li v-if="!results.length" class="empty display">{{ tr.noResult }}</li>
      </ul>
    </Transition>
  </div>
</template>

<style scoped>
.search {
  position: relative;
  width: 100%;
}
.field {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 44px;
  padding: 0 16px;
  border-radius: 22px;
  color: var(--text-3);
  cursor: text;
  transition: border-color 0.25s, background 0.25s;
}
.field:hover {
  border-color: var(--hairline-strong);
}
.field:focus-within {
  border-color: var(--hairline-strong);
  background: var(--glass-strong);
  color: var(--gold);
}
.field input {
  flex: 1;
  min-width: 0;
  height: 100%;
  background: none;
  border: 0;
  outline: none;
  font-size: 14px;
  color: var(--text-1);
}
.field input::placeholder {
  color: var(--text-4);
}
.field input::-webkit-search-cancel-button {
  filter: invert(0.7);
  cursor: pointer;
}
kbd {
  font-family: var(--font-ui);
  font-size: 10px;
  padding: 1px 6px;
  border: 1px solid var(--hairline-strong);
  border-radius: 5px;
  color: var(--text-3);
}
.suggestions {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  right: 0;
  margin: 0;
  padding: 6px;
  list-style: none;
  background: var(--glass-strong);
  max-height: min(420px, 60vh);
  overflow-y: auto;
  z-index: 30;
}
.row {
  display: grid;
  grid-template-columns: 10px 1fr;
  column-gap: 12px;
  width: 100%;
  padding: 7px 12px;
  border-radius: 9px;
  text-align: left;
  transition: background 0.15s;
}
.row.active {
  background: rgba(255, 255, 255, 0.06);
}
.row .swatch {
  grid-row: span 2;
  align-self: center;
}
.name {
  font-size: 13.5px;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sub {
  grid-column: 2;
  font-size: 11px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.empty {
  padding: 14px 12px;
  color: var(--text-3);
  font-style: italic;
}
.swatch {
  width: 9px;
  height: 9px;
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
  clip-path: polygon(50% 0, 100% 100%, 0 100%);
  border-radius: 0;
  box-shadow: none;
}
.drop-enter-active,
.drop-leave-active {
  transition: opacity 0.18s var(--ease), transform 0.25s var(--ease);
}
.drop-enter-from,
.drop-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
