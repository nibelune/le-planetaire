<script setup lang="ts">
import { tr } from '../i18n'
import { app } from '../state/app'

/**
 * Fiche de Mars : les engins posés à sa surface (atterrisseurs, rovers, hélicoptère) et leurs trajets. Même
 * présentation que le bloc « Autour de la Terre » (styles communs .card-section, styles/base.css).
 */
</script>

<template>
  <section class="card-section" :aria-label="tr.layers.marsTitle">
    <div class="eyebrow card-section-head">{{ tr.layers.marsTitle }}</div>
    <label class="switch">
      <span class="switch-txt">
        <span>{{ tr.layers.landersHere }}</span>
        <small>{{ tr.layerHints.landers }}</small>
      </span>
      <input v-model="app.layers.landers" type="checkbox" />
      <i />
    </label>
  </section>
</template>
