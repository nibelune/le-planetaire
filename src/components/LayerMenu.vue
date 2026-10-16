<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import type { Layers } from '../engine/layers'
import { tr } from '../i18n'
import { app } from '../state/app'

const root = ref<HTMLElement>()
/** calques généraux ; ceux des satellites artificiels se règlent dans la fiche de la Terre */
const general: (keyof Layers)[] = ['orbits', 'trails', 'labels', 'starNames', 'constellations', 'moons', 'minorMoons', 'dwarfs', 'belts', 'kuiper', 'comets', 'spacecraft', 'landers', 'heliosphere']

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

    <section class="quality">
      <div class="eyebrow head">{{ tr.quality.title }}</div>
      <div class="seg">
        <button :class="{ on: app.quality === 'high' }" @click="app.quality = 'high'">{{ tr.quality.high }}</button>
        <button :class="{ on: app.quality === 'medium' }" @click="app.quality = 'medium'">{{ tr.quality.medium }}</button>
      </div>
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
/* section après les calques généraux (qualité) : un simple filet la sépare */
.quality {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--hairline);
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
