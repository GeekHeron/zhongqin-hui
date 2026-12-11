<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ApiError, type CharityProjectView, type PagedResult } from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import EmptyState from '../../components/EmptyState.vue'
import LoadingSkeleton from '../../components/LoadingSkeleton.vue'
import PaginationBar from '../../components/PaginationBar.vue'
import SectionHeader from '../../components/SectionHeader.vue'

const projects = ref<CharityProjectView[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(12)
const category = ref('')
const keyword = ref('')
const loading = ref(false)
const disclaimer = ref('')

const categories = [
  { value: '', label: '全部' },
  { value: 'EDUCATION', label: '助学' },
  { value: 'ELDERLY', label: '敬老' },
  { value: 'POOR_RELIEF', label: '困难帮扶' },
  { value: 'OTHER', label: '其他' },
]

async function load(): Promise<void> {
  loading.value = true
  try {
    const query = new URLSearchParams({
      page: String(page.value),
      pageSize: String(pageSize.value),
    })
    if (category.value) query.set('category', category.value)
    if (keyword.value) query.set('keyword', keyword.value)
    const result = await apiClient.get<
      PagedResult<CharityProjectView>,
      PagedResult<CharityProjectView>
    >(`/charity?${query.toString()}`)
    projects.value = result.items
    total.value = result.total
  } catch (error) {
    projects.value = []
    total.value = 0
    ElMessage.error(error instanceof ApiError ? error.message : '加载公益项目失败')
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  await load()
  try {
    const result = await apiClient.get<
      { disclaimer: string; donationEnabled: false },
      { disclaimer: string; donationEnabled: false }
    >('/charity/disclaimer')
    disclaimer.value = result.disclaimer
  } catch {
    disclaimer.value = ''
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
    <SectionHeader title="公益互助" description="助学、敬老、困难帮扶信息与合作机构" />

    <div class="mt-5 rounded-lg border border-warning/30 bg-warning/5 p-4">
      <p class="text-sm font-medium text-warning">合规声明</p>
      <p class="mt-1 text-sm text-ink-soft">
        {{ disclaimer || '本平台不具备公开募捐资格，不开展资金募集' }}
      </p>
      <p class="mt-1 text-xs text-ink-faint">本站仅展示公益项目信息与进展，不提供任何捐款入口</p>
    </div>

    <div class="filter-bar mt-6">
      <button
        v-for="item in categories"
        :key="item.value"
        class="rounded-md border border-line px-3 py-1.5 text-sm transition-colors"
        :class="
          category === item.value
            ? 'border-china bg-china-light text-china'
            : 'text-ink-soft hover:border-china'
        "
        @click="setCategory(item.value)"
      >
        {{ item.label }}
      </button>
    </div>

    <LoadingSkeleton v-if="loading" :rows="4" />
    <EmptyState
      v-else-if="projects.length === 0"
      icon="善"
      title="暂无公益项目"
      description="换个分类看看"
    />

    <div v-else class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <RouterLink
        v-for="project in projects"
        :key="project.id"
        :to="`/charity/${project.id}`"
        class="portal-card portal-list-card block"
      >
        <p class="font-serif text-lg font-medium">{{ project.title }}</p>
        <p class="mt-2 text-xs text-ink-faint">主办：{{ project.organizer }}</p>
        <p v-if="project.targetGroup" class="mt-1 text-sm text-ink-soft">
          帮扶对象：{{ project.targetGroup }}
        </p>
        <p v-if="project.goalDescription" class="mt-2 line-clamp-2 text-sm text-ink-soft">
          {{ project.goalDescription }}
        </p>
        <p class="mt-3 text-xs text-warning">合规声明：{{ project.disclaimer }}</p>
      </RouterLink>
    </div>

    <div v-if="projects.length" class="portal-card portal-pagination mt-6">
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
