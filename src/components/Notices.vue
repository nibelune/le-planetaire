<script setup lang="ts">
import { watch } from 'vue'
import type { NoticeKind } from '../engine/Engine'
import { tr } from '../i18n'
import { app, engineRef } from '../state/app'
import Icon from './Icon.vue'

/**
 * Avis non bloquants : un chargement secondaire a échoué (trajectoires, nuage de satellites, étoiles, cartes),
 * l'atlas reste utilisable. Un avis disparaît seul après quelques secondes ; certains proposent une nouvelle tentative.
 */
const RETRYABLE = new Set<NoticeKind>(['tracks', 'satellites', 'stars', 'rovers', 'constellations'])
const timers = new Map<number, number>()

function dismiss(id: number) {
  clearTimeout(timers.get(id))
  timers.delete(id)
  app.notices = app.notices.filter((n) => n.id !== id)
}
function retry(id: number, kind: NoticeKind) {
  dismiss(id)
  engineRef.value?.retry(kind)
}

// fermeture automatique de chaque nouvel avis
watch(
  () => app.notices.map((n) => n.id),
  (ids) => {
    for (const id of ids) if (!timers.has(id)) timers.set(id, window.setTimeout(() => dismiss(id), 12000))
  },
)
</script>

<template>
  <TransitionGroup tag="div" name="notice" class="notices" aria-live="polite">
    <div v-for="n in app.notices" :key="n.id" class="notice glass" role="status">
      <Icon name="info" :size="16" class="ico" />
      <p>{{ tr.notices[n.kind] }}</p>
      <button v-if="RETRYABLE.has(n.kind)" class="act" @click="retry(n.id, n.kind)">{{ tr.retry }}</button>
      <button class="x" :aria-label="tr.close" @click="dismiss(n.id)"><Icon name="close" :size="14" /></button>
    </div>
  </TransitionGroup>
</template>

<style scoped>
.notices {
  position: absolute;
  top: calc(var(--gutter) + 62px + env(safe-area-inset-top, 0px));
  left: 50%;
  transform: translateX(-50%);
  width: min(460px, calc(100vw - 2 * var(--gutter)));
  display: grid;
  gap: 8px;
  /* sous les suggestions de la recherche, au-dessus de la fiche */
  z-index: 15;
  pointer-events: none;
}
/* écran étroit : sous la recherche, qui a sa propre ligne (voir TopBar) */
@media (max-width: 860px) {
  .notices {
    top: calc(var(--gutter) + 112px + env(safe-area-inset-top, 0px));
  }
}
.notice {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 10px 10px 14px;
  border-radius: 12px;
  pointer-events: auto;
}
.ico {
  flex: none;
  color: var(--gold);
}
p {
  flex: 1;
  margin: 0;
  font-size: 12.5px;
  line-height: 1.45;
  color: var(--text-2);
}
.act {
  flex: none;
  padding: 5px 9px;
  border-radius: 8px;
  font-size: 12px;
  color: var(--gold);
  transition: background 0.2s;
}
.act:hover {
  background: var(--gold-soft);
}
.x {
  flex: none;
  padding: 5px;
  border-radius: 7px;
  color: var(--text-3);
  transition: color 0.2s;
}
.x:hover {
  color: var(--text-1);
}
.notice-enter-active,
.notice-leave-active {
  transition: opacity 0.35s var(--ease), transform 0.35s var(--ease);
}
.notice-enter-from,
.notice-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
</style>
