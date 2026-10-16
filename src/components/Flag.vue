<script setup lang="ts">
import type { Lang } from '../data/types'

/** Drapeau d'une langue (français, anglais britannique), dessiné en SVG : sous Windows, les emoji de drapeaux s'affichent en lettres. */
defineProps<{ lang: Lang }>()
</script>

<template>
  <svg v-if="lang === 'fr'" class="flag" viewBox="0 0 3 2" aria-hidden="true">
    <rect width="1" height="2" fill="#0055a4" />
    <rect x="1" width="1" height="2" fill="#fff" />
    <rect x="2" width="1" height="2" fill="#ef4135" />
  </svg>
  <svg v-else class="flag" viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <clipPath id="flag-gb-t"><path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" /></clipPath>
    <rect width="60" height="30" fill="#012169" />
    <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" stroke-width="6" />
    <path d="M0,0 L60,30 M60,0 L0,30" clip-path="url(#flag-gb-t)" stroke="#c8102e" stroke-width="4" />
    <path d="M30,0 v30 M0,15 h60" stroke="#fff" stroke-width="10" />
    <path d="M30,0 v30 M0,15 h60" stroke="#c8102e" stroke-width="6" />
  </svg>
</template>

<style scoped>
.flag {
  width: 16px;
  height: 11px;
  flex: none;
  border-radius: 2px;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.14);
}
</style>
