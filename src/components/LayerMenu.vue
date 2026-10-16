<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import type { Layers } from '../engine/layers'
import { tr } from '../i18n'
import { app } from '../state/app'

const root = ref<HTMLElement>()
/** calques généraux ; ceux des satellites artificiels se règlent dans la fiche de la Terre, la Voie lactée et la
 * qualité dans les réglages */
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
</style>
