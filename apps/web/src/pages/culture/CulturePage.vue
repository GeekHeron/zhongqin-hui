<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  ApiError,
  type ArticleCategoryView,
  type ArticleView,
  type PagedResult,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import EmptyState from '../../components/EmptyState.vue'
import LoadingSkeleton from '../../components/LoadingSkeleton.vue'
import PaginationBar from '../../components/PaginationBar.vue'
import SectionHeader from '../../components/SectionHeader.vue'

const articles = ref<ArticleView[]>([])
const categories = ref<ArticleCategoryView[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(12)
const category = ref('')
const loading = ref(false)

async function load(): Promise<void> {
  loading.value = true
  try {
    const query = new URLSearchParams({
      page: String(page.value),
      pageSize: String(pageSize.value),
    })
    if (category.value) query.set('category', category.value)
    const result = await apiClient.get<PagedResult<ArticleView>, PagedResult<ArticleView>>(
      `/culture?${query.toString()}`,
    )
    articles.value = result.items
    total.value = result.total
  } catch (error) {
    articles.value = []
    total.value = 0
    ElMessage.error(error instanceof ApiError ? error.message : '加载文章失败')
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  await load()
  try {
    categories.value = await apiClient.get<ArticleCategoryView[], ArticleCategoryView[]>(
      '/culture/categories',
    )
  } catch {
    categories.value = []
  }
})
watch([page, pageSize, category], () => void load())

function setCategory(value: string): void {
  category.value = value
  page.value = 1
}
</script>

<template>
  <div class="portal-container page-shell">
    <SectionHeader title="宗亲文化" description="家风家训、祖训文化与家族历史；所有内容标注来源" />

    <div class="filter-bar mt-6">
      <button
        class="rounded-md border border-line px-3 py-1.5 text-sm transition-colors"
        :class="
          category === ''
            ? 'border-china bg-china-light text-china'
            : 'text-ink-soft hover:border-china'
        "
        @click="setCategory('')"
      >
        全部
      </button>
      <button
        v-for="item in categories"
        :key="item.id"
        class="rounded-md border border-line px-3 py-1.5 text-sm transition-colors"
        :class="
          category === item.slug
            ? 'border-china bg-china-light text-china'
            : 'text-ink-soft hover:border-china'
        "
        @click="setCategory(item.slug)"
      >
        {{ item.name }}
      </button>
    </div>

    <LoadingSkeleton v-if="loading" :rows="4" />
    <EmptyState
      v-else-if="articles.length === 0"
      icon="文"
      title="暂无文章"
      description="该分类尚无已发布的文化内容"
    />

    <div v-else class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <RouterLink
        v-for="article in articles"
        :key="article.id"
        :to="`/culture/${article.id}`"
        class="portal-card portal-list-card block"
      >
        <div class="flex items-start justify-between gap-2">
          <p class="font-serif text-lg font-medium">{{ article.title }}</p>
          <span class="portal-badge bg-warm-ivory text-xs text-ink-faint">
            {{ article.categoryName }}
          </span>
        </div>
        <p v-if="article.summary" class="mt-2 line-clamp-3 text-sm text-ink-soft">
          {{ article.summary }}
        </p>
        <div class="mt-4 flex flex-wrap items-center gap-3 text-xs">
          <span :class="article.verified ? 'text-success' : 'text-warning'">
            {{ article.verified ? '来源已核实' : '待核实' }}
          </span>
          <span class="text-ink-faint">{{ article.publishedAt?.slice(0, 10) ?? '—' }}</span>
          <span class="text-ink-faint">{{ article.viewCount }} 浏览</span>
        </div>
      </RouterLink>
    </div>

    <div v-if="articles.length" class="portal-card portal-pagination mt-6">
      <PaginationBar
        :total="total"
        :page="page"
        :page-size="pageSize"
        @update:page="page = $event"
        @update:page-size="pageSize = $event"
      />
    </div>
  </div>
</template>
