<script setup lang="ts">
import { ElMessageBox, ElMessage } from 'element-plus'

const props = withDefaults(
  defineProps<{
    title?: string
    message?: string
    buttonText?: string
  }>(),
  {
    title: '确认操作',
    message: '此操作不可撤销，是否继续？',
    buttonText: '删除',
  },
)

const emit = defineEmits<{ confirm: [] }>()

async function handleClick(): Promise<void> {
  try {
    await ElMessageBox.confirm(props.message, props.title, {
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
      type: 'warning',
      confirmButtonClass: 'el-button--danger',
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
    class="rounded-md px-2 py-1 text-sm text-danger transition-colors hover:bg-danger/10"
    @click="handleClick"
  >
    {{ buttonText }}
  </button>
</template>
