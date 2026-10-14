<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { tr } from '../i18n'
import Icon from './Icon.vue'

const props = defineProps<{ open: boolean; title: string }>()
const emit = defineEmits<{ close: [] }>()

// accessibilité : le focus entre dans la fenêtre à l'ouverture et revient où il était à la fermeture
const closeBtn = ref<HTMLButtonElement>()
let previous: HTMLElement | null = null
watch(
  () => props.open,
  async (open) => {
    if (open) {
      previous = document.activeElement as HTMLElement | null
      await nextTick()
      closeBtn.value?.focus()
    } else {
      previous?.focus?.()
      previous = null
    }
  },
)
</script>

<template>
  <Transition name="modal">
    <div v-if="open" class="backdrop" @pointerdown.self="emit('close')" @keydown.esc="emit('close')">
      <div class="dialog glass" role="dialog" aria-modal="true" :aria-label="title">
        <header>
          <h2 class="display">{{ title }}</h2>
          <button ref="closeBtn" class="x" :aria-label="tr.close" @click="emit('close')"><Icon name="close" :size="18" /></button>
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
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 22px;
  border-bottom: 1px solid var(--hairline);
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
