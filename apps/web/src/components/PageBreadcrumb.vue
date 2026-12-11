<script setup lang="ts">
import { RouterLink } from 'vue-router'

export interface BreadcrumbItem {
  label: string
  to?: string
}

defineProps<{ items: BreadcrumbItem[] }>()
</script>

<template>
  <nav
    class="mb-7 flex flex-wrap items-center gap-2 text-xs text-ink-faint"
    aria-label="面包屑导航"
  >
    <RouterLink to="/" class="inline-flex items-center gap-1.5 transition-colors hover:text-china">
      <span
        class="flex h-5 w-5 items-center justify-center rounded bg-china-light font-serif text-[10px] text-china"
        aria-hidden="true"
        >宗</span
      >
      首页
    </RouterLink>
    <template v-for="(item, index) in items" :key="`${item.label}-${index}`">
      <span aria-hidden="true" class="text-champagne">/</span>
      <RouterLink v-if="item.to" :to="item.to" class="transition-colors hover:text-china">
        {{ item.label }}
      </RouterLink>
      <span v-else class="font-medium text-ink-soft" aria-current="page">{{ item.label }}</span>
    </template>
  </nav>
</template>
