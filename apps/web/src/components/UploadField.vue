<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { UploadRawFile, UploadProgressEvent } from 'element-plus'

/** 上传组件框架：真实上传接口在阶段三接入；此处已具备类型/大小校验与进度反馈。 */
const props = withDefaults(
  defineProps<{
    action: string
    accept?: string
    maxSizeMb?: number
    multiple?: boolean
  }>(),
  {
    accept: 'image/jpeg,image/png,image/webp,application/pdf',
    maxSizeMb: 5,
    multiple: false,
  },
)

const emit = defineEmits<{ success: [response: unknown] }>()
const uploading = ref(false)
const percent = ref(0)

function beforeUpload(file: UploadRawFile): boolean {
  const allowed = props.accept.split(',')
  const sizeOk = file.size <= props.maxSizeMb * 1024 * 1024
  if (!allowed.includes(file.type)) {
    ElMessage.error('不支持的文件类型')
    return false
  }
  if (!sizeOk) {
    ElMessage.error(`文件大小不能超过 ${props.maxSizeMb}MB`)
    return false
  }
  return true
}

function onProgress(event: UploadProgressEvent): void {
  uploading.value = true
  percent.value = Math.round(event.percent ?? 0)
}

function onSuccess(response: unknown): void {
  uploading.value = false
  percent.value = 100
  emit('success', response)
  ElMessage.success('上传成功')
}

function onError(): void {
  uploading.value = false
  ElMessage.error('上传失败，请重试')
}
</script>

<template>
  <div>
    <el-upload
      :action="action"
      :accept="accept"
      :multiple="multiple"
      :before-upload="beforeUpload"
      :on-progress="onProgress"
      :on-success="onSuccess"
      :on-error="onError"
      :show-file-list="true"
      drag
    >
      <slot>
        <p class="text-sm text-ink-soft">将文件拖到此处，或点击选择</p>
        <p class="mt-1 text-xs text-ink-faint">
          支持 JPG / PNG / WebP / PDF，单个不超过 {{ maxSizeMb }}MB
        </p>
      </slot>
    </el-upload>
    <div v-if="uploading" class="mt-2" role="status" aria-label="上传进度">
      <el-progress :percentage="percent" />
    </div>
  </div>
</template>
