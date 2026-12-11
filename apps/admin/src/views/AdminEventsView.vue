<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ApiError,
  type AdminEventDetail,
  type AdminEventView,
  type AdminOrganizationView,
  type PagedResult,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'

interface EventQuery {
  page: number
  pageSize: number
  keyword?: string
  status?: string
  category?: string
  organizerId?: string
  province?: string
}

interface EventForm {
  title: string
  category: string
  organizerId: string
  startAt: string
  endAt: string
  location: string
  province: string
  city: string
  description: string
  maxAttendees: number | undefined
  registrationDeadline: string
}

const query = reactive<EventQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminEventView[]>([])
const total = ref(0)
const loading = ref(false)
const organizations = ref<AdminOrganizationView[]>([])

const detailVisible = ref(false)
const detail = ref<AdminEventDetail | null>(null)

const formVisible = ref(false)
const editingId = ref<string | null>(null)
const saving = ref(false)
const form = reactive<EventForm>({
  title: '',
  category: 'REUNION',
  organizerId: '',
  startAt: '',
  endAt: '',
  location: '',
  province: '',
  city: '',
  description: '',
  maxAttendees: undefined,
  registrationDeadline: '',
})

const rejectVisible = ref(false)
const rejectTarget = ref<AdminEventView | null>(null)
const rejectNote = ref('')
const rejectSaving = ref(false)

const STATUS_OPTIONS = [
  { value: 'PENDING', label: '待审核' },
  { value: 'PUBLISHED', label: '已发布' },
  { value: 'ONGOING', label: '进行中' },
  { value: 'FINISHED', label: '已结束' },
  { value: 'CANCELLED', label: '已取消' },
  { value: 'REJECTED', label: '已驳回' },
  { value: 'DRAFT', label: '草稿' },
] as const

const CATEGORY_LABELS: Record<string, string> = {
  REUNION: '宗亲聚会',
  CULTURE: '文化活动',
  CHARITY: '公益活动',
  BUSINESS: '商务交流',
  OTHER: '其他',
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '—'
}

async function loadEvents(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.status) params.set('status', query.status)
    if (query.category) params.set('category', query.category)
    if (query.organizerId) params.set('organizerId', query.organizerId)
    if (query.province) params.set('province', query.province)
    const result = await apiClient.get<PagedResult<AdminEventView>, PagedResult<AdminEventView>>(
      `/admin/events?${params.toString()}`,
    )
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载活动列表失败'))
  } finally {
    loading.value = false
  }
}

async function loadOrganizations(): Promise<void> {
  try {
    const result = await apiClient.get<
      PagedResult<AdminOrganizationView>,
      PagedResult<AdminOrganizationView>
    >('/admin/organizations?page=1&pageSize=100')
    organizations.value = result.items
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载组织选项失败'))
  }
}

function applyFilters(): void {
  query.page = 1
  void loadEvents()
}

async function openDetail(row: AdminEventView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminEventDetail, AdminEventDetail>(
      `/admin/events/${row.id}`,
    )
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载活动详情失败'))
  }
}

function resetForm(): void {
  editingId.value = null
  form.title = ''
  form.category = 'REUNION'
  form.organizerId = ''
  form.startAt = ''
  form.endAt = ''
  form.location = ''
  form.province = ''
  form.city = ''
  form.description = ''
  form.maxAttendees = undefined
  form.registrationDeadline = ''
}

function openCreate(): void {
  resetForm()
  formVisible.value = true
}

async function openEdit(row: AdminEventView): Promise<void> {
  try {
    const data = await apiClient.get<AdminEventDetail, AdminEventDetail>(`/admin/events/${row.id}`)
    editingId.value = data.id
    form.title = data.title
    form.category = data.category
    form.organizerId = data.organizerId ?? ''
    form.startAt = data.startAt
    form.endAt = data.endAt
    form.location = data.location
    form.province = data.province ?? ''
    form.city = data.city ?? ''
    form.description = data.description ?? ''
    form.maxAttendees = data.maxAttendees ?? undefined
    form.registrationDeadline = data.registrationDeadline ?? ''
    formVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载活动数据失败'))
  }
}

function buildPayload() {
  return {
    title: form.title.trim(),
    category: form.category,
    organizerId: form.organizerId || undefined,
    startAt: form.startAt,
    endAt: form.endAt,
    location: form.location.trim(),
    province: form.province.trim() || undefined,
    city: form.city.trim() || undefined,
    description: form.description.trim() || undefined,
    maxAttendees: form.maxAttendees,
    registrationDeadline: form.registrationDeadline || undefined,
  }
}

async function submitForm(): Promise<void> {
  if (!form.title.trim() || !form.startAt || !form.endAt || !form.location.trim()) {
    ElMessage.warning('请填写标题、起止时间和地点')
    return
  }
  saving.value = true
  try {
    if (editingId.value) {
      await apiClient.put(`/admin/events/${editingId.value}`, buildPayload())
      ElMessage.success('活动已更新')
    } else {
      await apiClient.post('/admin/events', buildPayload())
      ElMessage.success('活动已创建，待审核')
    }
    formVisible.value = false
    await loadEvents()
  } catch (error) {
    ElMessage.error(errorMessage(error, '保存活动失败'))
  } finally {
    saving.value = false
  }
}

async function reviewAction(
  row: AdminEventView,
  action: 'approve' | 'finish',
  label: string,
): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认${label}活动「${row.title}」？`, '操作确认', {
      confirmButtonText: `确认${label}`,
      cancelButtonText: '取消',
      type: action === 'approve' ? 'success' : 'warning',
    })
  } catch {
    ElMessage.info('已取消操作')
    return
  }
  try {
    await apiClient.post(`/admin/events/${row.id}/${action}`, {})
    ElMessage.success(`${label}成功`)
    await loadEvents()
  } catch (error) {
    ElMessage.error(errorMessage(error, `${label}失败`))
  }
}

function openReject(row: AdminEventView): void {
  rejectTarget.value = row
  rejectNote.value = ''
  rejectVisible.value = true
}

async function submitReject(): Promise<void> {
  if (!rejectTarget.value) return
  if (!rejectNote.value.trim()) {
    ElMessage.warning('请填写驳回原因')
    return
  }
  rejectSaving.value = true
  try {
    await apiClient.post(`/admin/events/${rejectTarget.value.id}/reject`, {
      note: rejectNote.value.trim(),
    })
    ElMessage.success('活动已驳回')
    rejectVisible.value = false
    await loadEvents()
  } catch (error) {
    ElMessage.error(errorMessage(error, '驳回失败'))
  } finally {
    rejectSaving.value = false
  }
}

async function cancelEvent(row: AdminEventView): Promise<void> {
  try {
    const { value } = await ElMessageBox.prompt('请填写取消原因', '取消活动', {
      confirmButtonText: '确认取消',
      cancelButtonText: '返回',
      inputPlaceholder: '如：场地临时不可用',
    })
    await apiClient.post(`/admin/events/${row.id}/cancel`, { note: value })
    ElMessage.success('活动已取消')
    await loadEvents()
  } catch (error) {
    if (error === 'cancel' || error === 'close') {
      ElMessage.info('已取消操作')
      return
    }
    ElMessage.error(errorMessage(error, '取消活动失败'))
  }
}

async function deleteEvent(row: AdminEventView): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认删除活动「${row.title}」？`, '删除确认', {
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
      type: 'warning',
    })
  } catch {
    ElMessage.info('已取消删除')
    return
  }
  try {
    await apiClient.delete(`/admin/events/${row.id}`)
    ElMessage.success('活动已删除')
    await loadEvents()
  } catch (error) {
    ElMessage.error(errorMessage(error, '删除活动失败'))
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadEvents(),
)

onMounted(() => {
  void Promise.all([loadEvents(), loadOrganizations()])
})
</script>

<template>
  <div>
    <PageHeader
      title="活动管理"
      description="活动审核、时间与人数校验、状态维护；按组织/地区/家族数据范围过滤，操作写入审计日志"
    />

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-48">
          <label class="mb-1 block text-xs text-ink-faint" for="ev-keyword">关键词</label>
          <el-input
            id="ev-keyword"
            v-model="query.keyword"
            placeholder="标题 / 地点 / 描述"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="ev-status">状态</label>
          <el-select
            id="ev-status"
            v-model="query.status"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="option in STATUS_OPTIONS"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="ev-category">分类</label>
          <el-select
            id="ev-category"
            v-model="query.category"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="(label, value) in CATEGORY_LABELS"
              :key="value"
              :label="label"
              :value="value"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-44">
          <label class="mb-1 block text-xs text-ink-faint" for="ev-org">主办组织</label>
          <el-select
            id="ev-org"
            v-model="query.organizerId"
            placeholder="全部"
            clearable
            filterable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="org in organizations"
              :key="org.id"
              :label="org.name"
              :value="org.id"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-36">
          <label class="mb-1 block text-xs text-ink-faint" for="ev-province">省份</label>
          <el-input
            id="ev-province"
            v-model="query.province"
            placeholder="如：广东省"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <el-button type="primary" @click="applyFilters">查询</el-button>
        <el-button type="success" @click="openCreate">新建活动</el-button>
      </div>

      <div class="table-scroll">
        <el-table v-loading="loading" :data="items" row-key="id" stripe>
          <el-table-column prop="title" label="活动名称" min-width="180" />
          <el-table-column label="分类 / 地区" min-width="150">
            <template #default="{ row }: { row: AdminEventView }">
              {{ CATEGORY_LABELS[row.category] ?? row.category }} /
              {{ [row.province, row.city].filter(Boolean).join(' / ') || '—' }}
            </template>
          </el-table-column>
          <el-table-column label="开始时间" min-width="160">
            <template #default="{ row }: { row: AdminEventView }">
              <span class="text-xs text-ink-faint">{{ formatTime(row.startAt) }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="location" label="地点" min-width="140" />
          <el-table-column label="报名 / 签到" min-width="130">
            <template #default="{ row }: { row: AdminEventView }">
              {{ row.confirmedCount }}/{{ row.maxAttendees ?? '不限' }} · 签到
              {{ row.checkinCount }}
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }: { row: AdminEventView }">
              <StatusTag :status="row.status" />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="300" fixed="right">
            <template #default="{ row }: { row: AdminEventView }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button
                v-if="
                  row.status === 'DRAFT' ||
                  row.status === 'PENDING' ||
                  row.status === 'PUBLISHED' ||
                  row.status === 'ONGOING'
                "
                link
                type="primary"
                @click="openEdit(row)"
              >
                编辑
              </el-button>
              <el-button
                v-if="row.status === 'DRAFT' || row.status === 'PENDING'"
                link
                type="primary"
                @click="reviewAction(row, 'approve', '通过')"
              >
                通过
              </el-button>
              <el-button
                v-if="row.status === 'DRAFT' || row.status === 'PENDING'"
                link
                type="danger"
                @click="openReject(row)"
              >
                驳回
              </el-button>
              <el-button
                v-if="row.status === 'PUBLISHED' || row.status === 'ONGOING'"
                link
                type="primary"
                @click="reviewAction(row, 'finish', '结束')"
              >
                结束
              </el-button>
              <el-button
                v-if="row.status === 'PUBLISHED' || row.status === 'ONGOING'"
                link
                type="danger"
                @click="cancelEvent(row)"
              >
                取消
              </el-button>
              <el-button link type="danger" @click="deleteEvent(row)">删除</el-button>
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

    <el-drawer v-model="detailVisible" title="活动详情" size="min(560px, 94vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">活动名称</dt>
            <dd>{{ detail.title }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">分类 / 状态</dt>
            <dd>
              {{ CATEGORY_LABELS[detail.category] ?? detail.category }}
              <StatusTag :status="detail.status" />
            </dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">时间</dt>
            <dd>{{ formatTime(detail.startAt) }} ~ {{ formatTime(detail.endAt) }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">地点 / 主办</dt>
            <dd>{{ detail.location }} / {{ detail.organizerName ?? '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">报名 / 签到</dt>
            <dd>
              总 {{ detail.registrationCount }} · 确认 {{ detail.confirmedCount }} /
              {{ detail.maxAttendees ?? '不限' }} · 签到 {{ detail.checkinCount }}
            </dd>
          </div>
          <div v-if="detail.description" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">活动说明</dt>
            <dd class="whitespace-pre-wrap">{{ detail.description }}</dd>
          </div>
        </dl>

        <h4 class="mt-6 font-serif text-base">审核轨迹</h4>
        <ul class="mt-2 space-y-2 text-sm">
          <li
            v-for="record in detail.reviewRecords"
            :key="record.id"
            class="rounded-lg border border-line px-3 py-2"
          >
            <p class="font-medium">{{ record.action }}</p>
            <p class="mt-0.5 text-xs text-ink-faint">
              {{ record.reviewerName ?? '系统' }} · {{ record.fromStatus ?? '—' }} →
              {{ record.toStatus ?? '—' }} · {{ formatTime(record.createdAt) }}
            </p>
            <p v-if="record.note" class="mt-1 text-xs text-ink-soft">{{ record.note }}</p>
          </li>
          <li v-if="!detail.reviewRecords.length" class="text-ink-faint">暂无审核轨迹</li>
        </ul>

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
          </li>
          <li v-if="!detail.auditLogs.length" class="text-ink-faint">暂无审计日志</li>
        </ul>
      </template>
    </el-drawer>

    <el-dialog
      v-model="formVisible"
      :title="editingId ? '编辑活动' : '新建活动'"
      width="min(640px, 94vw)"
    >
      <el-form label-position="top">
        <el-form-item label="活动名称" required>
          <el-input v-model="form.title" maxlength="256" />
        </el-form-item>
        <el-form-item label="活动分类">
          <el-select v-model="form.category" class="w-full">
            <el-option
              v-for="(label, value) in CATEGORY_LABELS"
              :key="value"
              :label="label"
              :value="value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="主办组织">
          <el-select
            v-model="form.organizerId"
            placeholder="可不选"
            filterable
            clearable
            class="w-full"
          >
            <el-option
              v-for="org in organizations"
              :key="org.id"
              :label="org.name"
              :value="org.id"
            />
          </el-select>
        </el-form-item>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <el-form-item label="开始时间（ISO 8601，如 2026-12-10T09:00:00+08:00）" required>
            <el-input v-model="form.startAt" placeholder="2026-12-10T09:00:00+08:00" />
          </el-form-item>
          <el-form-item label="结束时间（ISO 8601）" required>
            <el-input v-model="form.endAt" placeholder="2026-12-10T17:00:00+08:00" />
          </el-form-item>
        </div>
        <el-form-item label="活动地点" required>
          <el-input v-model="form.location" maxlength="256" />
        </el-form-item>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <el-form-item label="省份">
            <el-input v-model="form.province" maxlength="64" />
          </el-form-item>
          <el-form-item label="城市">
            <el-input v-model="form.city" maxlength="64" />
          </el-form-item>
        </div>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <el-form-item label="人数上限">
            <el-input-number v-model="form.maxAttendees" :min="1" :max="100000" />
          </el-form-item>
          <el-form-item label="报名截止（ISO 8601）">
            <el-input v-model="form.registrationDeadline" placeholder="2026-12-05T18:00:00+08:00" />
          </el-form-item>
        </div>
        <el-form-item label="活动说明">
          <el-input v-model="form.description" type="textarea" :rows="4" maxlength="5000" />
        </el-form-item>
      </el-form>
      <p class="text-xs text-ink-faint">
        服务端校验结束时间晚于开始时间、报名截止不晚于开始时间、人数上限不低于已确认报名数。
      </p>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitForm">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="rejectVisible" title="驳回活动" width="min(480px, 92vw)">
      <p class="mb-3 text-sm text-ink-soft">
        活动：<span class="font-medium">{{ rejectTarget?.title }}</span>
      </p>
      <label class="mb-1 block text-xs text-ink-faint" for="ev-reject-note">驳回原因（必填）</label>
      <el-input
        id="ev-reject-note"
        v-model="rejectNote"
        type="textarea"
        :rows="4"
        placeholder="请说明活动信息存在的问题"
      />
      <template #footer>
        <el-button @click="rejectVisible = false">取消</el-button>
        <el-button type="danger" :loading="rejectSaving" @click="submitReject">确认驳回</el-button>
      </template>
    </el-dialog>
  </div>
</template>
