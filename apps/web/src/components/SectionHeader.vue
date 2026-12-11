<script setup lang="ts">
import { RouterLink } from 'vue-router'

withDefaults(
  defineProps<{
    title: string
    description?: string
    moreTo?: string
    moreText?: string
  }>(),
  { description: '', moreTo: '', moreText: '查看更多' },
)
</script>

<template>
  <div class="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
    <div class="min-w-0">
      <h2 class="section-title">{{ title }}</h2>
      <p v-if="description" class="section-subtitle">{{ description }}</p>
    </div>
    <RouterLink
      v-if="moreTo"
      :to="moreTo"
      class="group inline-flex shrink-0 items-center gap-2 border-b border-line pb-1 text-sm font-medium text-ink-soft transition-colors hover:border-china hover:text-china"
    >
      {{ moreText }}
      <span aria-hidden="true" class="transition-transform group-hover:translate-x-0.5">→</span>
    </RouterLink>
  </div>
</template>
