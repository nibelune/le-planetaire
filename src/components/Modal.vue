<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { tr } from '../i18n'
import Icon from './Icon.vue'

/**
 * `noClose` : pas de croix (la fenêtre a son propre bouton pour se fermer) ; le titre est alors centré.
 * `fixed` : hauteur constante (fenêtre à onglets : les onglets ne bougent pas d'un contenu à l'autre).
 */
const props = defineProps<{ open: boolean; title: string; noClose?: boolean; fixed?: boolean }>()
const emit = defineEmits<{ close: [] }>()

// accessibilité : le focus entre dans la fenêtre à l'ouverture et revient où il était à la fermeture
const closeBtn = ref<HTMLButtonElement>()
const dialog = ref<HTMLDivElement>()
let previous: HTMLElement | null = null
watch(
  () => props.open,
  async (open) => {
    if (open) {
      previous = document.activeElement as HTMLElement | null
      await nextTick()
      // sans croix, la fenêtre elle-même prend la main (Échap la ferme toujours)
      ;(closeBtn.value ?? dialog.value)?.focus()
    } else {
      previous?.focus?.()
      previous = null
    }
  },
)
</script>

<template>
  <Transition name="modal">
    <!-- Échap ferme la fenêtre, et seulement elle : sans .stop, les raccourcis de l'atlas ramèneraient en plus
         à la vue d'ensemble -->
    <div v-if="open" class="backdrop" @pointerdown.self="emit('close')" @keydown.esc.stop="emit('close')">
      <div ref="dialog" class="dialog glass" :class="{ fixed }" role="dialog" aria-modal="true" :aria-label="title" tabindex="-1">
        <header :class="{ centered: noClose }">
          <h2 class="display">{{ title }}</h2>
          <button v-if="!noClose" ref="closeBtn" class="x" :aria-label="tr.close" @click="emit('close')"><Icon name="close" :size="18" /></button>
        </header>
        <div class="content scroll"><slot /></div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 40;
  display: grid;
  place-items: center;
  background: rgba(2, 3, 7, 0.55);
  backdrop-filter: blur(3px);
  padding: 16px;
}
.dialog {
  width: min(560px, 100%);
  max-height: min(78vh, 720px);
  display: flex;
  flex-direction: column;
  background: var(--glass-strong);
}
.dialog.fixed {
  height: min(78vh, 720px);
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 22px;
  border-bottom: 1px solid var(--hairline);
}
header.centered {
  justify-content: center;
  text-align: center;
}
.dialog:focus {
  outline: none;
}
h2 {
  margin: 0;
  font-weight: 700;
  font-size: 21px;
}
.x {
  color: var(--text-2);
  padding: 6px;
  border-radius: 8px;
}
.x:hover {
  color: var(--gold);
}
.content {
  overflow-y: auto;
  padding: 18px 22px 22px;
}
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.35s var(--ease);
}
.modal-enter-active .dialog,
.modal-leave-active .dialog {
  transition: transform 0.45s var(--ease);
}
.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
.modal-enter-from .dialog,
.modal-leave-to .dialog {
  transform: translateY(12px) scale(0.98);
}
</style>
