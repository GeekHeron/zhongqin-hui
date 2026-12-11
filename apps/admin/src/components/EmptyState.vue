<script setup lang="ts">
withDefaults(
  defineProps<{
    title?: string
    description?: string
  }>(),
  { title: '暂无数据', description: '没有符合条件的记录' },
)
</script>

<template>
  <div class="flex flex-col items-center justify-center px-4 py-10 text-center" role="status">
    <div class="relative flex h-12 w-12 items-center justify-center" aria-hidden="true">
      <span class="absolute inset-0 rounded-seal border border-champagne/50" />
      <span class="font-serif text-lg text-champagne-dark">空</span>
    </div>
    <p class="mt-3 font-serif text-sm font-medium text-ink">{{ title }}</p>
    <p class="mt-1 text-xs text-ink-faint">{{ description }}</p>
    <div class="mt-4"><slot /></div>
  </div>
</template>
