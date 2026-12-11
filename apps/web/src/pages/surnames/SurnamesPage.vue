<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  ApiError,
  type PagedResult,
  type SurnameCategory,
  type SurnameView,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import EmptyState from '../../components/EmptyState.vue'
import LoadingSkeleton from '../../components/LoadingSkeleton.vue'
import PaginationBar from '../../components/PaginationBar.vue'
import SectionHeader from '../../components/SectionHeader.vue'

const surnames = ref<SurnameView[]>([])
const categories = ref<SurnameCategory[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(24)
const keyword = ref('')
const letter = ref('')
const loading = ref(false)

async function load(): Promise<void> {
  loading.value = true
  try {
    const query = new URLSearchParams({
      page: String(page.value),
      pageSize: String(pageSize.value),
    })
    if (keyword.value) query.set('keyword', keyword.value)
    if (letter.value) query.set('letter', letter.value)
    const result = await apiClient.get<PagedResult<SurnameView>, PagedResult<SurnameView>>(
      `/surnames?${query.toString()}`,
    )
    surnames.value = result.items
    total.value = result.total
  } catch (error) {
    surnames.value = []
    total.value = 0
    ElMessage.error(error instanceof ApiError ? error.message : '加载姓氏列表失败')
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  await load()
  try {
    categories.value = await apiClient.get<SurnameCategory[], SurnameCategory[]>(
      '/surnames/categories',
    )
  } catch {
    categories.value = []
  }
})

watch([page, pageSize, letter], () => void load())

function search(): void {
  page.value = 1
  void load()
}

function setLetter(value: string): void {
  letter.value = letter.value === value ? '' : value
  page.value = 1
}
</script>

<template>
  <div class="portal-container page-shell">
    <SectionHeader
      title="姓氏大全"
      description="探索百家姓氏文化；所有史料标注来源，未核实的条目标记待核实"
    />

    <form class="mt-6 flex gap-2" @submit.prevent="search">
      <label class="sr-only" for="surname-search">搜索姓氏</label>
      <input
        id="surname-search"
        v-model="keyword"
        class="portal-input max-w-md"
        placeholder="输入姓氏或拼音"
      />
      <button type="submit" class="portal-btn-primary">搜索</button>
    </form>

    <div class="filter-bar mt-6">
      <button
        class="rounded-md border border-line px-2.5 py-1 text-xs transition-colors"
        :class="
          letter === ''
            ? 'border-china bg-china-light text-china'
            : 'text-ink-soft hover:border-china'
        "
        @click="setLetter('')"
      >
        全部
      </button>
      <button
        v-for="item in categories"
        :key="item.letter"
        class="rounded-md border border-line px-2.5 py-1 text-xs transition-colors"
        :class="
          letter === item.letter
            ? 'border-china bg-china-light text-china'
            : 'text-ink-soft hover:border-china'
        "
        :title="`${item.count} 个姓氏`"
        @click="setLetter(item.letter)"
      >
        {{ item.letter }}
      </button>
    </div>

    <LoadingSkeleton v-if="loading" :rows="4" />
    <EmptyState
      v-else-if="surnames.length === 0"
      title="未找到姓氏"
      description="换个关键词或字母试试"
    />

    <div v-else class="mt-6">
      <div class="grid grid-cols-3 gap-3 sm:grid-cols-6 lg:grid-cols-8">
        <RouterLink
          v-for="item in surnames"
          :key="item.id"
          :to="`/surnames/${item.id}`"
          class="portal-card flex flex-col items-center justify-center py-4 text-center"
        >
          <span class="font-serif text-2xl font-medium text-ink">{{ item.name }}</span>
          <span v-if="item.pinyin" class="mt-1 text-xs text-ink-faint">{{ item.pinyin }}</span>
          <span
            class="mt-2 text-xs"
            :class="item.verificationStatus === 'VERIFIED' ? 'text-success' : 'text-warning'"
          >
            {{ item.verificationStatus === 'VERIFIED' ? '已核实' : '待核实' }}
          </span>
        </RouterLink>
      </div>

      <div class="portal-card portal-pagination mt-6">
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
