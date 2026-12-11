<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ApiError, type EventView, type PagedResult } from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import EmptyState from '../../components/EmptyState.vue'
import LoadingSkeleton from '../../components/LoadingSkeleton.vue'
import PaginationBar from '../../components/PaginationBar.vue'
import SectionHeader from '../../components/SectionHeader.vue'
import { useAuthStore } from '../../stores/auth'

const auth = useAuthStore()
const events = ref<EventView[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(12)
const category = ref('')
const keyword = ref('')
const loading = ref(false)
const showCreate = ref(false)
const createForm = ref({
  title: '',
  category: 'REUNION',
  startAt: '',
  endAt: '',
  location: '',
  description: '',
  maxAttendees: undefined as number | undefined,
})

const categories = [
  { value: '', label: '全部' },
  { value: 'REUNION', label: '宗亲聚会' },
  { value: 'CULTURE', label: '文化活动' },
  { value: 'CHARITY', label: '公益活动' },
  { value: 'BUSINESS', label: '商务活动' },
]

const TYPE_LABELS: Record<string, string> = {
  REUNION: '宗亲聚会',
  CULTURE: '文化活动',
  CHARITY: '公益活动',
  BUSINESS: '商务活动',
  OTHER: '其他',
}

async function load(): Promise<void> {
  loading.value = true
  try {
    const query = new URLSearchParams({
      page: String(page.value),
      pageSize: String(pageSize.value),
    })
    if (category.value) query.set('category', category.value)
    if (keyword.value) query.set('keyword', keyword.value)
    const result = await apiClient.get<PagedResult<EventView>, PagedResult<EventView>>(
      `/events?${query.toString()}`,
    )
    events.value = result.items
    total.value = result.total
  } catch (error) {
    events.value = []
    total.value = 0
    ElMessage.error(error instanceof ApiError ? error.message : '加载活动失败')
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  await auth.init()
  await load()
})
watch([page, pageSize, category], () => void load())

function setCategory(value: string): void {
  category.value = value
  page.value = 1
}

async function createEvent(): Promise<void> {
  if (!auth.isLoggedIn) {
    ElMessage.warning('请先登录')
    return
  }
  if (
    !createForm.value.title ||
    !createForm.value.startAt ||
    !createForm.value.endAt ||
    !createForm.value.location
  ) {
    ElMessage.warning('请填写必填项')
    return
  }
  try {
    await apiClient.post('/events', {
      ...createForm.value,
      startAt: new Date(createForm.value.startAt).toISOString(),
      endAt: new Date(createForm.value.endAt).toISOString(),
    })
    ElMessage.success('活动已提交审核')
    showCreate.value = false
    createForm.value = {
      title: '',
      category: 'REUNION',
      startAt: '',
      endAt: '',
      location: '',
      description: '',
      maxAttendees: undefined,
    }
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '发布失败')
  }
}
</script>

<template>
  <div class="portal-container py-10">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <SectionHeader title="宗亲活动" description="宗亲聚会、文化、公益与商务活动" />
      <button class="portal-btn-primary" @click="showCreate = true">发布活动</button>
    </div>

    <el-dialog v-model="showCreate" title="发布活动" width="min(560px, 92vw)">
      <form class="space-y-4" @submit.prevent="createEvent">
        <div>
          <label for="ev-title" class="mb-1 block text-sm text-ink-soft">活动名称</label>
          <input id="ev-title" v-model="createForm.title" class="portal-input" />
        </div>
        <div>
          <label for="ev-category" class="mb-1 block text-sm text-ink-soft">活动分类</label>
          <select id="ev-category" v-model="createForm.category" class="portal-input">
            <option
              v-for="item in categories.filter((c) => c.value)"
              :key="item.value"
              :value="item.value"
            >
              {{ item.label }}
            </option>
          </select>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label for="ev-start" class="mb-1 block text-sm text-ink-soft">开始时间</label>
            <input
              id="ev-start"
              v-model="createForm.startAt"
              type="datetime-local"
              class="portal-input"
            />
          </div>
          <div>
            <label for="ev-end" class="mb-1 block text-sm text-ink-soft">结束时间</label>
            <input
              id="ev-end"
              v-model="createForm.endAt"
              type="datetime-local"
              class="portal-input"
            />
          </div>
        </div>
        <div>
          <label for="ev-location" class="mb-1 block text-sm text-ink-soft">活动地点</label>
          <input id="ev-location" v-model="createForm.location" class="portal-input" />
        </div>
        <div>
          <label for="ev-max" class="mb-1 block text-sm text-ink-soft">人数上限（选填）</label>
          <input
            id="ev-max"
            v-model.number="createForm.maxAttendees"
            type="number"
            min="1"
            class="portal-input"
          />
        </div>
        <div>
          <label for="ev-desc" class="mb-1 block text-sm text-ink-soft">活动介绍</label>
          <textarea
            id="ev-desc"
            v-model="createForm.description"
            rows="3"
            class="portal-input"
          ></textarea>
        </div>
        <div class="flex justify-end gap-3">
          <button type="button" class="portal-btn-outline" @click="showCreate = false">取消</button>
          <button type="submit" class="portal-btn-primary">提交</button>
        </div>
      </form>
    </el-dialog>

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
      v-else-if="events.length === 0"
      icon="聚"
      title="暂无活动"
      description="发布活动后经审核即可展示"
    />

    <div v-else class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <RouterLink
        v-for="event in events"
        :key="event.id"
        :to="`/events/${event.id}`"
        class="portal-card portal-list-card block"
      >
        <div class="flex items-start justify-between gap-2">
          <p class="font-serif text-lg font-medium">{{ event.title }}</p>
          <span class="portal-badge bg-china-light text-xs text-china">{{
            TYPE_LABELS[event.category] ?? event.category
          }}</span>
        </div>
        <p class="mt-2 text-sm text-ink-soft">
          {{ event.startAt.slice(0, 10) }} · {{ event.location }}
        </p>
        <p class="mt-1 text-xs text-ink-faint">已报名 {{ event.registrationCount }} 人</p>
      </RouterLink>
    </div>

    <div v-if="events.length" class="portal-card mt-6">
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
