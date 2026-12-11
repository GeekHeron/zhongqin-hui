<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ApiError, ReportReason, type CommentView, type PostView } from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import EmptyState from '../../components/EmptyState.vue'
import PageBreadcrumb from '../../components/PageBreadcrumb.vue'
import { useAuthStore } from '../../stores/auth'
import { fetchComments, fetchPost } from '../../composables/useCommunity'

const route = useRoute()
const auth = useAuthStore()
const post = ref<PostView | null>(null)
const comments = ref<CommentView[]>([])
const content = ref('')
const loading = ref(false)
const reportReason = ref<ReportReason>(ReportReason.SPAM)

const reasons = [
  { value: 'SPAM', label: '垃圾广告' },
  { value: 'PORNOGRAPHY', label: '色情低俗' },
  { value: 'VIOLENCE', label: '暴力信息' },
  { value: 'PRIVACY', label: '侵犯隐私' },
  { value: 'FRAUD', label: '欺诈信息' },
  { value: 'OTHER', label: '其他' },
] as const

async function load(): Promise<void> {
  loading.value = true
  try {
    const id = route.params.id as string
    const [postData, commentsData] = await Promise.all([fetchPost(id), fetchComments(id)])
    post.value = postData
    comments.value = commentsData
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '加载失败')
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  await auth.init()
  await load()
})

async function requireLogin(): Promise<boolean> {
  if (!auth.isLoggedIn) {
    ElMessage.warning('请先登录')
    return false
  }
  return true
}

async function toggleLike(): Promise<void> {
  if (!post.value || !(await requireLogin())) return
  try {
    const result = await apiClient.post<
      { liked: boolean; count: number },
      { liked: boolean; count: number }
    >(`/community/posts/${post.value.id}/like`, {})
    post.value.likeCount = result.count
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '操作失败')
  }
}

async function toggleFavorite(): Promise<void> {
  if (!post.value || !(await requireLogin())) return
  try {
    const result = await apiClient.post<{ favorited: boolean }, { favorited: boolean }>(
      `/community/posts/${post.value.id}/favorite`,
      {},
    )
    ElMessage.success(result.favorited ? '已收藏' : '已取消收藏')
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '操作失败')
  }
}

async function submitComment(): Promise<void> {
  if (!post.value || !(await requireLogin())) return
  if (!content.value.trim()) {
    ElMessage.warning('请输入评论内容')
    return
  }
  try {
    const comment = await apiClient.post<CommentView, CommentView>(
      `/community/posts/${post.value.id}/comments`,
      { content: content.value },
    )
    comments.value.push(comment)
    post.value.commentCount += 1
    content.value = ''
    ElMessage.success('评论已发表')
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '评论失败')
  }
}

async function submitReport(): Promise<void> {
  if (!post.value || !(await requireLogin())) return
  try {
    await apiClient.post('/community/reports', {
      targetType: 'POST',
      targetId: post.value.id,
      reason: reportReason.value,
    })
    ElMessage.success('举报已提交，管理员将尽快处理')
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '举报失败')
  }
}
</script>

<template>
  <div class="portal-container py-10">
    <PageBreadcrumb :items="[{ label: '宗亲社区', to: '/community' }, { label: '动态详情' }]" />

    <div v-if="loading" class="portal-card p-10 text-center text-ink-soft">加载中…</div>
    <EmptyState v-else-if="!post" title="动态不存在" description="该动态可能已被删除" />

    <div v-else class="grid gap-6 lg:grid-cols-3">
      <div class="lg:col-span-2">
        <article class="portal-card">
          <div class="flex items-center gap-2 text-sm text-ink-soft">
            <span
              class="flex h-9 w-9 items-center justify-center rounded-full bg-china-light text-china"
              aria-hidden="true"
            >
              {{ post.authorName.slice(0, 1) }}
            </span>
            <span>{{ post.authorName }}</span>
            <span class="text-xs text-ink-faint">{{ post.createdAt.slice(0, 10) }}</span>
          </div>
          <h1 v-if="post.title" class="mt-5 font-serif text-2xl font-semibold">{{ post.title }}</h1>
          <p class="mt-4 whitespace-pre-wrap text-ink-soft">{{ post.content }}</p>
          <div v-if="post.images.length" class="mt-5 flex flex-wrap gap-3">
            <img
              v-for="(url, index) in post.images"
              :key="index"
              :src="url"
              :alt="`动态图片 ${index + 1}`"
              class="max-h-64 rounded-lg border border-line object-cover"
            />
          </div>
          <div class="mt-6 flex flex-wrap gap-3 border-t border-line pt-4 text-sm">
            <button type="button" class="portal-btn-outline" @click="toggleLike">
              点赞 {{ post.likeCount }}
            </button>
            <button type="button" class="portal-btn-outline" @click="toggleFavorite">
              收藏 {{ post.favoriteCount }}
            </button>
            <span class="text-ink-faint">评论 {{ post.commentCount }}</span>
          </div>
        </article>

        <div class="portal-card mt-5">
          <h2 class="font-serif text-lg">评论（{{ comments.length }}）</h2>
          <div class="mt-4">
            <textarea
              v-model="content"
              rows="3"
              class="portal-input"
              placeholder="写下您的评论"
            ></textarea>
            <button type="button" class="portal-btn-primary mt-3" @click="submitComment">
              发表评论
            </button>
          </div>
          <div class="mt-6 space-y-4">
            <div v-for="comment in comments" :key="comment.id" class="border-t border-line pt-4">
              <p class="text-sm font-medium">{{ comment.userName }}</p>
              <p class="mt-1 text-sm text-ink-soft">{{ comment.content }}</p>
              <p class="mt-1 text-xs text-ink-faint">
                {{ comment.createdAt.slice(0, 16).replace('T', ' ') }}
              </p>
            </div>
            <p v-if="comments.length === 0" class="text-sm text-ink-faint">
              暂无评论，来发表第一条吧
            </p>
          </div>
        </div>
      </div>

      <aside class="portal-card h-fit">
        <h2 class="font-serif text-lg">举报此动态</h2>
        <p class="mt-1 text-xs text-ink-faint">举报将提交管理员审核处理</p>
        <label for="report-reason" class="mb-1 mt-4 block text-sm text-ink-soft">举报原因</label>
        <select id="report-reason" v-model="reportReason" class="portal-input">
          <option v-for="item in reasons" :key="item.value" :value="item.value">
            {{ item.label }}
          </option>
        </select>
        <button type="button" class="portal-btn-outline mt-4 w-full" @click="submitReport">
          提交举报
        </button>
        <RouterLink to="/community" class="portal-link mt-4 block text-center">返回社区</RouterLink>
      </aside>
    </div>
  </div>
</template>
