<script setup lang="ts">
defineProps<{ name: string; size?: number }>()
</script>

<template>
  <svg
    :width="size ?? 18"
    :height="size ?? 18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.4"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <template v-if="name === 'play'"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none" /></template>
    <template v-else-if="name === 'pause'"><path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="2.2" /></template>
    <template v-else-if="name === 'faster'"><path d="M5 6.5l6.5 5.5L5 17.5zM12.5 6.5l6.5 5.5-6.5 5.5z" fill="currentColor" stroke="none" /></template>
    <template v-else-if="name === 'slower'"><path d="M19 6.5L12.5 12l6.5 5.5zM11.5 6.5L5 12l6.5 5.5z" fill="currentColor" stroke="none" /></template>
    <template v-else-if="name === 'reverse'"><path d="M4 12a8 8 0 1 0 2.3-5.6" /><path d="M4 4.5v4h4" /></template>
    <template v-else-if="name === 'now'"><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3.2 2" /></template>
    <template v-else-if="name === 'calendar'"><rect x="4" y="5.5" width="16" height="14" rx="2" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></template>
    <template v-else-if="name === 'search'"><circle cx="10.5" cy="10.5" r="6" /><path d="M15 15l5 5" /></template>
    <template v-else-if="name === 'layers'"><path d="M12 4l9 4.5-9 4.5-9-4.5z" /><path d="M3 12.5l9 4.5 9-4.5" /><path d="M3 16.5l9 4.5 9-4.5" opacity=".6" /></template>
    <template v-else-if="name === 'help'"><circle cx="12" cy="12" r="8.5" /><path d="M9.6 9.5a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.2 1-1.2 1.8v.5" /><circle cx="12" cy="16.8" r=".6" fill="currentColor" /></template>
    <template v-else-if="name === 'info'"><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5.5" /><circle cx="12" cy="7.8" r=".6" fill="currentColor" /></template>
    <template v-else-if="name === 'close'"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></template>
    <template v-else-if="name === 'target'"><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="1.6" fill="currentColor" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" /></template>
    <template v-else-if="name === 'menu'"><path d="M4 7h16M4 12h16M4 17h10" /></template>
    <template v-else-if="name === 'chevron'"><path d="M9 6l6 6-6 6" /></template>
    <template v-else-if="name === 'globe'"><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.6 2.6 2.6 14.4 0 17M12 3.5c-2.6 2.6-2.6 14.4 0 17" /></template>
    <template v-else-if="name === 'credits'"><path d="M6 4.5h9l3 3v12H6z" /><path d="M15 4.5v3h3M9 11h6M9 14.5h6M9 18h4" /></template>
    <!-- vue d'ensemble : le système solaire dans un cadre de visée (Soleil bien détaché de son orbite à 18 px) -->
    <template v-else-if="name === 'home'"
      ><path
        d="M2.75 6.75V4.25A1.5 1.5 0 0 1 4.25 2.75H6.75M17.25 2.75H19.75A1.5 1.5 0 0 1 21.25 4.25V6.75M21.25 17.25V19.75A1.5 1.5 0 0 1 19.75 21.25H17.25M6.75 21.25H4.25A1.5 1.5 0 0 1 2.75 19.75V17.25" /><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" /><ellipse cx="12" cy="12" rx="7" ry="3.8" transform="rotate(-28 12 12)"
    /></template>
    <template v-else-if="name === 'spark'"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6" /></template>
  </svg>
</template>
