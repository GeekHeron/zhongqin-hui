<script setup lang="ts">
withDefaults(
  defineProps<{
    title?: string
    description?: string
    icon?: string
  }>(),
  {
    title: '暂无数据',
    description: '该栏目将在后续阶段开放真实内容',
    icon: '空',
  },
)
</script>

<template>
  <div
    class="flex min-h-[180px] flex-col items-center justify-center px-4 py-10 text-center"
    role="status"
  >
    <div class="relative flex h-14 w-14 items-center justify-center" aria-hidden="true">
      <span class="absolute inset-0 rounded-seal border border-champagne/40" />
      <span class="font-serif text-xl text-champagne-dark">{{ icon }}</span>
    </div>
    <p class="mt-4 font-serif text-base font-medium text-ink">{{ title }}</p>
    <p class="mt-2 max-w-md text-xs leading-relaxed text-ink-faint">{{ description }}</p>
    <div class="mt-4"><slot /></div>
  </div>
</template>
