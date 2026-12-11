<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string
    description?: string
  }>(),
  { description: '' },
)
</script>

<template>
  <div class="mb-4 flex flex-wrap items-end justify-between gap-3">
    <div class="min-w-0">
      <div class="flex items-center gap-2">
        <span class="h-4 w-[3px] rounded-full bg-china" aria-hidden="true" />
        <h2 class="truncate font-serif text-lg font-semibold leading-tight text-ink sm:text-xl">
          {{ title }}
        </h2>
      </div>
      <p v-if="description" class="mt-1 pl-[11px] text-xs text-ink-faint">{{ description }}</p>
    </div>
    <div class="flex flex-wrap items-center gap-2"><slot name="actions" /></div>
  </div>
</template>
