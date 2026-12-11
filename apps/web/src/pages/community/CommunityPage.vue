<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ApiError, type PostView } from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import EmptyState from '../../components/EmptyState.vue'
import LoadingSkeleton from '../../components/LoadingSkeleton.vue'
import PaginationBar from '../../components/PaginationBar.vue'
import SectionHeader from '../../components/SectionHeader.vue'
import { useAuthStore } from '../../stores/auth'
import { fetchPosts } from '../../composables/useCommunity'

const auth = useAuthStore()
const posts = ref<PostView[]>([])
const loading = ref(false)
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const filter = ref('latest')
const keyword = ref('')

const filters = [
  { value: 'latest', label: '最新动态' },
  { value: 'region', label: '地区动态' },
  { value: 'topic', label: '姓氏话题' },
  { value: 'following', label: '我的关注' },
]

async function load(): Promise<void> {
  loading.value = true
  try {
    const result = await fetchPosts({
      page: page.value,
      pageSize: pageSize.value,
      filter: filter.value,
      keyword: keyword.value,
    })
    posts.value = result.items
    total.value = result.total
  } catch (error) {
    posts.value = []
    total.value = 0
    ElMessage.error(error instanceof ApiError ? error.message : '加载动态失败')
  } finally {
    loading.value = false
  }
}

onMounted(() => void auth.init().then(load))

watch([filter, page, pageSize], () => void load())

function search(): void {
  page.value = 1
  void load()
}

function setFilter(value: string): void {
  filter.value = value
  page.value = 1
}

async function toggleLike(post: PostView): Promise<void> {
  if (!auth.isLoggedIn) {
    ElMessage.warning('请先登录后再点赞')
    return
  }
  try {
    const result = await apiClient.post<
      { liked: boolean; count: number },
      { liked: boolean; count: number }
    >(`/community/posts/${post.id}/like`, {})
    post.likeCount = result.count
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '操作失败')
  }
}
</script>

<template>
  <div class="portal-container page-shell">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <SectionHeader title="宗亲社区" description="发布动态，联络宗亲，分享家族故事" />
      <RouterLink to="/community/new" class="portal-btn-primary">发布动态</RouterLink>
    </div>

    <div class="filter-bar mb-6">
      <button
        v-for="item in filters"
        :key="item.value"
        class="rounded-md px-3 py-1.5 text-sm transition-colors"
        :class="
          filter === item.value
            ? 'bg-china-light font-medium text-china'
            : 'text-ink-soft hover:bg-warm-ivory'
        "
        @click="setFilter(item.value)"
      >
        {{ item.label }}
      </button>
    </div>

    <form class="mb-6 flex gap-2" @submit.prevent="search">
      <label class="sr-only" for="post-search">搜索动态</label>
      <input
        id="post-search"
        v-model="keyword"
        class="portal-input max-w-md"
        placeholder="搜索动态内容"
      />
      <button type="submit" class="portal-btn-outline">搜索</button>
    </form>

    <LoadingSkeleton v-if="loading" :rows="4" />

    <EmptyState
      v-else-if="posts.length === 0"
      title="暂无动态"
      description="还没有符合条件的动态，登录后可发布第一条"
    />

    <div v-else class="space-y-4">
      <article v-for="post in posts" :key="post.id" class="portal-card">
        <div class="flex items-center justify-between gap-3">
          <div class="flex items-center gap-2 text-sm text-ink-soft">
            <span
              class="flex h-8 w-8 items-center justify-center rounded-full bg-china-light text-china"
              aria-hidden="true"
            >
              {{ post.authorName.slice(0, 1) }}
            </span>
            <span>{{ post.authorName }}</span>
            <span class="text-xs text-ink-faint">{{ post.createdAt.slice(0, 10) }}</span>
          </div>
          <span v-if="post.regionProvince" class="text-xs text-ink-faint">{{
            post.regionProvince
          }}</span>
        </div>

        <RouterLink :to="`/community/post/${post.id}`" class="mt-3 block">
          <h3 v-if="post.title" class="font-serif text-lg font-medium hover:text-china">
            {{ post.title }}
          </h3>
          <p class="mt-2 line-clamp-3 text-sm text-ink-soft">{{ post.content }}</p>
        </RouterLink>

        <div v-if="post.images.length" class="mt-3 flex gap-2 overflow-hidden">
          <img
            v-for="(url, index) in post.images.slice(0, 3)"
            :key="index"
            :src="url"
            :alt="`动态图片 ${index + 1}`"
            class="h-20 w-20 rounded-lg border border-line object-cover"
          />
        </div>

        <div class="mt-4 flex gap-4 text-sm text-ink-faint">
          <button type="button" class="hover:text-china" @click="toggleLike(post)">
            点赞 {{ post.likeCount }}
          </button>
          <RouterLink :to="`/community/post/${post.id}`" class="hover:text-china"
            >评论 {{ post.commentCount }}</RouterLink
          >
          <span>收藏 {{ post.favoriteCount }}</span>
        </div>
      </article>

      <div class="portal-card">
        <PaginationBar
          :total="total"
          :page="page"
          :page-size="pageSize"
          @update:page="page = $event"
          @update:page-size="pageSize = $event"
        />
      </div>
    </div>
  </div>
</template>
