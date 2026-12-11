<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ApiError, type ArticleDetail } from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import EmptyState from '../../components/EmptyState.vue'
import PageBreadcrumb from '../../components/PageBreadcrumb.vue'

const route = useRoute()
const article = ref<ArticleDetail | null>(null)

onMounted(async () => {
  try {
    article.value = await apiClient.get<ArticleDetail, ArticleDetail>(
      `/culture/${route.params.id as string}`,
    )
  } catch (error) {
    article.value = null
    ElMessage.error(error instanceof ApiError ? error.message : '加载文章失败')
  }
})
</script>

<template>
  <div class="portal-container py-10">
    <PageBreadcrumb
      :items="[{ label: '宗亲文化', to: '/culture' }, { label: article?.title ?? '文化文章' }]"
    />

    <div v-if="!article">
      <EmptyState title="文章不存在" description="该文章可能尚未发布" />
      <div class="mt-6 text-center">
        <RouterLink to="/culture" class="portal-btn-primary">返回文化栏目</RouterLink>
      </div>
    </div>

    <div v-else class="mx-auto max-w-3xl">
      <article class="portal-card">
        <div class="flex flex-wrap items-center gap-3 text-xs text-ink-faint">
          <span class="portal-badge bg-warm-ivory">{{ article.categoryName }}</span>
          <span>{{ article.publishedAt?.slice(0, 10) ?? '—' }}</span>
          <span>{{ article.viewCount }} 浏览</span>
        </div>
        <h1 class="mt-4 font-serif text-3xl font-semibold">{{ article.title }}</h1>
        <p v-if="article.summary" class="mt-3 text-ink-soft">{{ article.summary }}</p>

        <div
          class="mt-4 rounded-lg border p-3 text-sm"
          :class="
            article.verified
              ? 'border-success/30 bg-success/5 text-success'
              : 'border-warning/30 bg-warning/5 text-warning'
          "
        >
          <span class="font-medium">{{ article.verified ? '来源已核实' : '资料待核实' }}：</span>
          <span>{{ article.source || '暂无来源标注，本站不保证内容准确性，请自行核实' }}</span>
        </div>

        <div class="mt-6 whitespace-pre-wrap leading-relaxed text-ink-soft">
          {{ article.content }}
        </div>
      </article>

      <div class="mt-6 rounded-lg bg-warm-ivory p-4 text-sm text-ink-soft">
        <p class="font-medium">温馨提示</p>
        <p class="mt-1">
          本站文化内容由运营方录入并标注来源。标注「待核实」的内容仅供参考，欢迎提供史料线索。
        </p>
      </div>

      <RouterLink to="/culture" class="portal-btn-outline mt-6 inline-block"
        >返回文化栏目</RouterLink
      >
    </div>
  </div>
</template>
