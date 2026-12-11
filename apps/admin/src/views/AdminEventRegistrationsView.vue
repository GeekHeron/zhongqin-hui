<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ApiError,
  type AdminEventRegistrationDetail,
  type AdminEventRegistrationView,
  type AdminEventView,
  type PagedResult,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'

interface RegistrationQuery {
  page: number
  pageSize: number
  keyword?: string
  eventId?: string
  status?: string
  checkedIn?: boolean
}

const query = reactive<RegistrationQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminEventRegistrationView[]>([])
const total = ref(0)
const loading = ref(false)
const events = ref<AdminEventView[]>([])

const detailVisible = ref(false)
const detail = ref<AdminEventRegistrationDetail | null>(null)

const statusOptions = [
  { value: 'PENDING', label: '待确认' },
  { value: 'CONFIRMED', label: '已确认' },
  { value: 'CANCELLED', label: '已取消' },
] as const

const CHECKED_OPTIONS = [
  { value: 'true', label: '已签到' },
  { value: 'false', label: '未签到' },
] as const

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '—'
}

async function loadRegistrations(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.eventId) params.set('eventId', query.eventId)
    if (query.status) params.set('status', query.status)
    if (query.checkedIn !== undefined) params.set('checkedIn', String(query.checkedIn))
    const result = await apiClient.get<
      PagedResult<AdminEventRegistrationView>,
      PagedResult<AdminEventRegistrationView>
    >(`/admin/event-registrations?${params.toString()}`)
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载报名列表失败'))
  } finally {
    loading.value = false
  }
}

async function loadEvents(): Promise<void> {
  try {
    const result = await apiClient.get<PagedResult<AdminEventView>, PagedResult<AdminEventView>>(
      '/admin/events?page=1&pageSize=100',
    )
    events.value = result.items
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载活动选项失败'))
  }
}

function applyFilters(): void {
  query.page = 1
  void loadRegistrations()
}

async function openDetail(row: AdminEventRegistrationView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminEventRegistrationDetail, AdminEventRegistrationDetail>(
      `/admin/event-registrations/${row.id}`,
    )
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载报名详情失败'))
  }
}

async function decide(
  row: AdminEventRegistrationView,
  status: 'CONFIRMED' | 'CANCELLED',
): Promise<void> {
  const label = status === 'CONFIRMED' ? '确认' : '取消'
  try {
    await ElMessageBox.confirm(`确认${label}「${row.name}」的报名？`, '操作确认', {
      confirmButtonText: `确认${label}`,
      cancelButtonText: '返回',
      type: status === 'CONFIRMED' ? 'success' : 'warning',
    })
  } catch {
    ElMessage.info('已取消操作')
    return
  }
  try {
    await apiClient.post(`/admin/event-registrations/${row.id}/decide`, { status })
    ElMessage.success(`${label}报名成功`)
    await loadRegistrations()
  } catch (error) {
    ElMessage.error(errorMessage(error, `${label}报名失败`))
  }
}

async function checkin(row: AdminEventRegistrationView): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认为「${row.name}」办理签到？`, '签到确认', {
      confirmButtonText: '确认签到',
      cancelButtonText: '返回',
      type: 'success',
    })
  } catch {
    ElMessage.info('已取消操作')
    return
  }
  try {
    await apiClient.post(`/admin/event-registrations/${row.id}/checkin`, {})
    ElMessage.success('签到成功')
    await loadRegistrations()
  } catch (error) {
    ElMessage.error(errorMessage(error, '签到失败'))
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadRegistrations(),
)

onMounted(() => {
  void Promise.all([loadRegistrations(), loadEvents()])
})
</script>

<template>
  <div>
    <PageHeader
      title="活动报名管理"
      description="报名确认、取消与签到；手机号仅哈希存储，后台不展示明文，操作写入审计日志"
    />

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-48">
          <label class="mb-1 block text-xs text-ink-faint" for="reg-keyword">关键词</label>
          <el-input
            id="reg-keyword"
            v-model="query.keyword"
            placeholder="姓名 / 活动 / 备注"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-52">
          <label class="mb-1 block text-xs text-ink-faint" for="reg-event">活动</label>
          <el-select
            id="reg-event"
            v-model="query.eventId"
            placeholder="全部活动"
            clearable
            filterable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="event in events"
              :key="event.id"
              :label="event.title"
              :value="event.id"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="reg-status">状态</label>
          <el-select
            id="reg-status"
            v-model="query.status"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="option in statusOptions"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="reg-checked">签到</label>
          <el-select
            id="reg-checked"
            v-model="query.checkedIn"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="option in CHECKED_OPTIONS"
              :key="option.value"
              :label="option.label"
              :value="option.value === 'true'"
            />
          </el-select>
        </div>
        <el-button type="primary" @click="applyFilters">查询</el-button>
      </div>

      <div class="table-scroll">
        <el-table v-loading="loading" :data="items" row-key="id" stripe>
          <el-table-column prop="name" label="报名人" min-width="120" />
          <el-table-column label="用户 / 人数" min-width="150">
            <template #default="{ row }: { row: AdminEventRegistrationView }">
              {{ row.username ?? '—' }} · {{ row.attendeeCount }} 人
            </template>
          </el-table-column>
          <el-table-column prop="eventTitle" label="活动" min-width="180" />
          <el-table-column label="活动时间" min-width="150">
            <template #default="{ row }: { row: AdminEventRegistrationView }">
              <span class="text-xs text-ink-faint">{{ formatTime(row.eventStartAt) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }: { row: AdminEventRegistrationView }">
              <StatusTag :status="row.status" />
            </template>
          </el-table-column>
          <el-table-column label="签到" min-width="150">
            <template #default="{ row }: { row: AdminEventRegistrationView }">
              <span v-if="row.checkedInAt" class="text-success"
                >已签到 {{ formatTime(row.checkedInAt) }}</span
              >
              <span v-else class="text-ink-faint">未签到</span>
            </template>
          </el-table-column>
          <el-table-column label="报名时间" min-width="150">
            <template #default="{ row }: { row: AdminEventRegistrationView }">
              <span class="text-xs text-ink-faint">{{ formatTime(row.registeredAt) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="230" fixed="right">
            <template #default="{ row }: { row: AdminEventRegistrationView }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button
                v-if="row.status === 'PENDING'"
                link
                type="primary"
                @click="decide(row, 'CONFIRMED')"
              >
                确认
              </el-button>
              <el-button
                v-if="row.status === 'PENDING' || row.status === 'CONFIRMED'"
                link
                type="danger"
                @click="decide(row, 'CANCELLED')"
              >
                取消
              </el-button>
              <el-button
                v-if="row.status === 'CONFIRMED' && !row.checkedInAt"
                link
                type="primary"
                @click="checkin(row)"
              >
                签到
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <div class="mt-4">
        <PaginationBar
          v-model:page="query.page"
          v-model:page-size="query.pageSize"
          :total="total"
          :disabled="loading"
        />
      </div>
    </div>

    <el-drawer v-model="detailVisible" title="报名详情" size="min(520px, 94vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">报名人</dt>
            <dd>{{ detail.name }}（{{ detail.username ?? '—' }}）</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">活动 / 状态</dt>
            <dd>
              {{ detail.eventTitle }}
              <StatusTag :status="detail.status" />
            </dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">人数 / 报名时间</dt>
            <dd>{{ detail.attendeeCount }} 人 · {{ formatTime(detail.registeredAt) }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">手机号</dt>
            <dd>{{ detail.phoneOnFile ? '已登记（哈希存储，不明文展示）' : '未登记' }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">签到</dt>
            <dd>
              {{
                detail.checkedInAt
                  ? `${formatTime(detail.checkedInAt)} / ${detail.checkinBy ?? '系统'}`
                  : '未签到'
              }}
            </dd>
          </div>
          <div v-if="detail.note" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">备注</dt>
            <dd class="whitespace-pre-wrap">{{ detail.note }}</dd>
          </div>
        </dl>

        <h4 class="mt-6 font-serif text-base">审计日志</h4>
        <ul class="mt-2 space-y-2 text-sm">
          <li
            v-for="log in detail.auditLogs"
            :key="log.id"
            class="rounded-lg border border-line px-3 py-2"
          >
            <p class="font-medium">{{ log.action }}</p>
            <p class="mt-0.5 text-xs text-ink-faint">
              {{ log.actorName ?? '系统' }} · {{ log.result }} · {{ formatTime(log.createdAt) }}
            </p>
            <p v-if="log.reason" class="mt-1 text-xs text-ink-soft">{{ log.reason }}</p>
          </li>
          <li v-if="!detail.auditLogs.length" class="text-ink-faint">暂无审计日志</li>
        </ul>
      </template>
    </el-drawer>
  </div>
</template>
