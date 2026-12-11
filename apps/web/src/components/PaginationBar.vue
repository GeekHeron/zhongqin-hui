<script setup lang="ts">
const props = withDefaults(
  defineProps<{ total: number; page: number; pageSize: number; disabled?: boolean }>(),
  { disabled: false },
)

const emit = defineEmits<{
  'update:page': [value: number]
  'update:pageSize': [value: number]
}>()

function onPageChange(value: number): void {
  emit('update:page', value)
}

function onSizeChange(value: number): void {
  emit('update:pageSize', value)
  emit('update:page', 1)
}
</script>

<template>
  <div class="pagination-shell">
    <p class="rounded-full bg-warm-ivory px-3 py-1 text-xs text-ink-soft">
      共 <span class="font-semibold tabular-nums text-ink">{{ props.total }}</span> 条
    </p>
    <el-pagination
      class="pagination-bar"
      background
      layout="sizes, prev, pager, next"
      :total="props.total"
      :current-page="props.page"
      :page-size="props.pageSize"
      :page-sizes="[10, 20, 50]"
      :pager-count="5"
      :disabled="props.disabled"
      @current-change="onPageChange"
      @size-change="onSizeChange"
    />
  </div>
</template>

<style scoped>
/* 窄屏下分页控件换行，避免页码按钮被 overflow-x-hidden 裁切而无法点击 */
:deep(.pagination-bar) {
  flex-wrap: wrap;
  row-gap: 6px;
  justify-content: flex-start;
  max-width: 100%;
}
</style>
