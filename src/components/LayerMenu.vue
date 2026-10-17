<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import type { Layers } from '../engine/layers'
import { tr } from '../i18n'
import { app } from '../state/app'

const root = ref<HTMLElement>()
/** calques généraux ; ceux des satellites artificiels se règlent dans la fiche de la Terre, les engins posés dans
 * celle de Mars, la Voie lactée et la qualité dans les réglages */
const general = [
  'orbits', 'trails', 'labels', 'starNames', 'constellations', 'moons', 'minorMoons', 'dwarfs', 'belts', 'kuiper', 'comets', 'spacecraft', 'heliosphere',
] as const satisfies readonly (keyof Layers)[]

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
/* au-dessus du bouton, dans la barre du temps */
.menu {
  position: absolute;
  left: -8px;
  bottom: calc(100% + 26px);
  width: 260px;
  padding: 14px 16px 16px;
  background: var(--glass-strong);
  /* petits écrans : le menu défile plutôt que de déborder */
  max-height: calc(100dvh - 120px);
  overflow-y: auto;
  overscroll-behavior: contain;
}
/* téléphone : le menu s'ouvre au-dessus de toute la barre du temps (sur deux lignes), sans dépasser le haut de l'écran */
@media (max-width: 720px) {
  .menu {
    left: 0;
    bottom: calc(100% + 10px);
    max-height: calc(
      100dvh - var(--timebar-h) - 2 * var(--gutter) - 10px - env(safe-area-inset-bottom, 0px) - env(safe-area-inset-top, 0px)
    );
  }
}
@media (orientation: landscape) and (max-height: 500px) {
  .menu {
    left: -8px;
    bottom: calc(100% + 20px);
    max-height: calc(100dvh - var(--bottom-gap) - var(--timebar-h) - var(--gutter) - 10px - env(safe-area-inset-top, 0px));
  }
}
/* apparition et disparition en fondu (transition « pop » posée par la barre du temps) */
.menu.pop-enter-active {
  transition: opacity 0.35s var(--ease), transform 0.35s var(--ease);
}
.menu.pop-leave-active {
  transition: opacity 0.22s ease-in, transform 0.22s ease-in;
}
.menu.pop-enter-from,
.menu.pop-leave-to {
  opacity: 0;
  transform: translateY(6px);
}
.head {
  margin: 4px 0 8px;
}
</style>
