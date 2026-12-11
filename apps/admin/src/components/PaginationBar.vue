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
  <div class="admin-pagination">
    <p class="rounded bg-warm-ivory px-2 py-1 text-xs text-ink-soft">
      共 <span class="font-semibold tabular-nums text-ink">{{ props.total }}</span> 条
    </p>
    <el-pagination
      background
      layout="sizes, prev, pager, next"
      :total="props.total"
      :current-page="props.page"
      :page-size="props.pageSize"
      :page-sizes="[10, 20, 50]"
      :disabled="props.disabled"
      @current-change="onPageChange"
      @size-change="onSizeChange"
    />
  </div>
</template>
