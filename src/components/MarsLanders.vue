<script setup lang="ts">
import { tr } from '../i18n'
import { app } from '../state/app'

/** Fiche de Mars : les engins posés à sa surface (atterrisseurs, rovers, hélicoptère) et leurs trajets. */
</script>

<template>
  <section class="landers" :aria-label="tr.layers.marsTitle">
    <div class="eyebrow head">{{ tr.layers.marsTitle }}</div>
    <label class="switch">
      <span class="txt">
        <span>{{ tr.layers.landersHere }}</span>
        <small>{{ tr.layerHints.landers }}</small>
      </span>
      <input v-model="app.layers.landers" type="checkbox" />
      <i />
    </label>
  </section>
</template>

<style scoped>
/* même présentation que le bloc « Autour de la Terre » */
.landers {
  margin-top: 22px;
}
.head {
  margin-bottom: 6px;
}
.switch {
  border-bottom: 1px solid var(--hairline);
  padding: 9px 0;
}
.txt {
  display: grid;
  gap: 2px;
  padding-right: 12px;
}
.txt small {
  font-size: 11px;
  line-height: 1.4;
  color: var(--text-3);
}
</style>
