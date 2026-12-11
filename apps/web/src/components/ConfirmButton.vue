<script setup lang="ts">
import { ElMessageBox, ElMessage } from 'element-plus'

const props = withDefaults(
  defineProps<{
    title?: string
    message?: string
    confirmText?: string
    buttonText?: string
    danger?: boolean
    disabled?: boolean
  }>(),
  {
    title: '确认操作',
    message: '此操作不可撤销，是否继续？',
    confirmText: '确认',
    buttonText: '删除',
    danger: true,
    disabled: false,
  },
)

const emit = defineEmits<{ confirm: [] }>()

async function handleClick(): Promise<void> {
  try {
    await ElMessageBox.confirm(props.message, props.title, {
      confirmButtonText: props.confirmText,
      cancelButtonText: '取消',
      type: props.danger ? 'warning' : 'info',
      confirmButtonClass: props.danger ? 'el-button--danger' : '',
    })
    emit('confirm')
  } catch {
    ElMessage.info('已取消操作')
  }
}
</script>

<template>
  <button
    type="button"
    class="inline-flex items-center justify-center rounded-lg px-3 py-1.5 text-sm transition-colors disabled:opacity-50"
    :class="danger ? 'text-danger hover:bg-danger/10' : 'text-china hover:bg-china-light'"
    :disabled="disabled"
    @click="handleClick"
  >
    {{ buttonText }}
  </button>
</template>
