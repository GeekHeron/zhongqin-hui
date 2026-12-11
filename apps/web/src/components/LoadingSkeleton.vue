<script setup lang="ts">
withDefaults(defineProps<{ rows?: number; showAvatar?: boolean }>(), {
  rows: 3,
  showAvatar: false,
})
</script>

<template>
  <div class="animate-pulse space-y-3" role="status" aria-label="正在加载">
    <div v-for="row in rows" :key="row" class="flex items-center gap-3">
      <div v-if="showAvatar" class="h-10 w-10 shrink-0 rounded-full bg-line"></div>
      <div class="flex-1 space-y-2">
        <div class="h-3 w-2/5 rounded bg-line"></div>
        <div class="h-3 w-4/5 rounded bg-line/70"></div>
      </div>
    </div>
  </div>
</template>
