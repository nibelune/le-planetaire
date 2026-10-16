<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { tr } from '../i18n'
import { app } from '../state/app'

/** Message bref au changement d'échelle : ce qui vient de changer dans la scène. */
const shown = ref<{ key: number; mode: 'atlas' | 'real' } | null>(null)
let timer = 0
let n = 0

watch(
  () => app.scaleMode,
  (mode) => {
    if (!app.introDone) return
    shown.value = { key: ++n, mode }
    clearTimeout(timer)
    timer = window.setTimeout(() => (shown.value = null), 3800)
  },
)
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div class="toast-wrap" aria-live="polite">
    <Transition name="toast" mode="out-in">
      <div v-if="shown" :key="shown.key" class="toast glass">
        <strong class="eyebrow">{{ shown.mode === 'atlas' ? tr.scale.atlasToast : tr.scale.realToast }}</strong>
        <span>{{ shown.mode === 'atlas' ? tr.scale.atlasHint : tr.scale.realHint }}</span>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.toast-wrap {
  position: absolute;
  left: 50%;
  bottom: calc(var(--gutter) + 92px + env(safe-area-inset-bottom, 0px));
  transform: translateX(-50%);
  width: max-content;
  max-width: calc(100vw - 2 * var(--gutter));
  pointer-events: none;
  z-index: 15;
}
.toast {
  display: grid;
  gap: 4px;
  padding: 10px 18px 11px;
  border-radius: 12px;
  text-align: center;
  font-size: 13px;
  line-height: 1.45;
  color: var(--text-2);
}
.toast strong {
  color: var(--gold);
  font-weight: 600;
}
.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.45s var(--ease), transform 0.45s var(--ease);
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
/* téléphone : au-dessus du bouton d'échelle, qui se trouve juste au-dessus de la barre du temps */
@media (max-width: 720px) {
  .toast-wrap {
    bottom: calc(var(--gutter) + var(--timebar-h) + 56px + env(safe-area-inset-bottom, 0px));
  }
}
@media (orientation: landscape) and (max-height: 500px) {
  .toast-wrap {
    bottom: calc(var(--bottom-gap) + var(--timebar-h) + 12px);
  }
}
</style>
