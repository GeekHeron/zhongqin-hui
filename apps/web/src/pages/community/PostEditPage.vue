<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import { ElMessage } from 'element-plus'
import axios from 'axios'
import { ApiError, type UploadResult } from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageBreadcrumb from '../../components/PageBreadcrumb.vue'
import { useAuthStore } from '../../stores/auth'

const auth = useAuthStore()
const router = useRouter()
const title = ref('')
const content = ref('')
const status = ref('PUBLISHED')
const uploading = ref(false)
const percent = ref(0)
const imageIds = ref<string[]>([])
const submitting = ref(false)

onMounted(() => void auth.init())

async function onFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
    ElMessage.error('仅支持 JPG/PNG/WebP/GIF 图片')
    return
  }
  if (file.size > 5 * 1024 * 1024) {
    ElMessage.error('图片不能超过 5MB')
    return
  }

  const token = auth.accessToken
  uploading.value = true
  percent.value = 0
  try {
    const form = new FormData()
    form.append('file', file)
    const result = await axios.post<{ code: number; data: UploadResult }>(
      '/api/v1/files/upload',
      form,
      {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (event) => {
          if (event.total) percent.value = Math.round((event.loaded / event.total) * 100)
        },
      },
    )
    imageIds.value.push(result.data.data.id)
    ElMessage.success('图片上传成功')
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '上传失败，请重试')
  } finally {
    uploading.value = false
  }
}

async function submit(): Promise<void> {
  if (!auth.isLoggedIn) {
    ElMessage.warning('请先登录')
    return
  }
  if (content.value.trim().length < 1) {
    ElMessage.warning('请输入动态内容')
    return
  }
  submitting.value = true
  try {
    await apiClient.post('/community/posts', {
      title: title.value || undefined,
      content: content.value,
      status: status.value,
      ...(imageIds.value.length ? { imageIds: imageIds.value } : {}),
    })
    ElMessage.success(status.value === 'PUBLISHED' ? '动态已发布' : '草稿已保存')
    await router.push('/community')
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '发布失败，请重试')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="portal-container py-10">
    <PageBreadcrumb :items="[{ label: '宗亲社区', to: '/community' }, { label: '发布动态' }]" />

    <div v-if="!auth.isLoggedIn" class="portal-card p-10 text-center">
      <p class="font-serif text-xl">请先登录</p>
      <p class="mt-2 text-sm text-ink-soft">登录后即可发布动态</p>
      <RouterLink to="/login" class="portal-btn-primary mt-6 inline-block">前往登录</RouterLink>
    </div>

    <div v-else class="portal-card mx-auto max-w-3xl">
      <h1 class="font-serif text-2xl font-semibold">发布动态</h1>
      <form class="mt-6 space-y-5" @submit.prevent="submit">
        <div>
          <label for="post-title" class="mb-1 block text-sm text-ink-soft">标题（选填）</label>
          <input
            id="post-title"
            v-model="title"
            class="portal-input"
            maxlength="256"
            placeholder="为动态起个标题"
          />
        </div>
        <div>
          <label for="post-content" class="mb-1 block text-sm text-ink-soft">内容</label>
          <textarea
            id="post-content"
            v-model="content"
            rows="8"
            class="portal-input"
            placeholder="分享您的家族故事、寻亲信息或宗亲活动"
          ></textarea>
        </div>
        <div>
          <label class="mb-1 block text-sm text-ink-soft">添加图片</label>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            class="block text-sm"
            @change="onFileChange"
          />
          <div v-if="uploading" class="mt-2" role="status" aria-label="上传进度">
            <el-progress :percentage="percent" />
          </div>
          <div v-if="imageIds.length" class="mt-2 text-xs text-ink-faint">
            已上传 {{ imageIds.length }} 张图片
          </div>
        </div>
        <div>
          <label for="post-status" class="mb-1 block text-sm text-ink-soft">发布状态</label>
          <select id="post-status" v-model="status" class="portal-input">
            <option value="PUBLISHED">直接发布</option>
            <option value="PENDING">提交审核</option>
            <option value="DRAFT">保存草稿</option>
          </select>
        </div>
        <div class="flex gap-3">
          <button type="submit" class="portal-btn-primary" :disabled="submitting">
            {{ submitting ? '提交中…' : '提交' }}
          </button>
          <RouterLink to="/community" class="portal-btn-outline">取消</RouterLink>
        </div>
      </form>
    </div>
  </div>
</template>
