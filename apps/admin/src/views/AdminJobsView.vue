<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ApiError,
  type AdminEnterpriseView,
  type AdminJobDetail,
  type AdminJobView,
  type PagedResult,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'

interface JobQuery {
  page: number
  pageSize: number
  keyword?: string
  enterpriseId?: string
  status?: string
  jobType?: string
  province?: string
}

const query = reactive<JobQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminJobView[]>([])
const total = ref(0)
const loading = ref(false)
const enterprises = ref<AdminEnterpriseView[]>([])

const detailVisible = ref(false)
const detail = ref<AdminJobDetail | null>(null)

const rejectVisible = ref(false)
const rejectTarget = ref<AdminJobView | null>(null)
const rejectNote = ref('')
const rejectSaving = ref(false)

const STATUS_OPTIONS = [
  { value: 'PENDING', label: '待审核' },
  { value: 'PUBLISHED', label: '已发布' },
  { value: 'REJECTED', label: '已驳回' },
  { value: 'CLOSED', label: '已关闭' },
  { value: 'DRAFT', label: '草稿' },
] as const

const JOB_TYPE_LABELS: Record<string, string> = {
  FULL_TIME: '全职',
  PART_TIME: '兼职',
  INTERN: '实习',
  OTHER: '其他',
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '—'
}

async function loadJobs(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.enterpriseId) params.set('enterpriseId', query.enterpriseId)
    if (query.status) params.set('status', query.status)
    if (query.jobType) params.set('jobType', query.jobType)
    if (query.province) params.set('province', query.province)

    const result = await apiClient.get<PagedResult<AdminJobView>, PagedResult<AdminJobView>>(
      `/admin/jobs?${params.toString()}`,
    )
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载招聘列表失败'))
  } finally {
    loading.value = false
  }
}

async function loadEnterprises(): Promise<void> {
  try {
    const result = await apiClient.get<
      PagedResult<AdminEnterpriseView>,
      PagedResult<AdminEnterpriseView>
    >('/admin/enterprises?page=1&pageSize=100')
    enterprises.value = result.items
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载企业选项失败'))
  }
}

function applyFilters(): void {
  query.page = 1
  void loadJobs()
}

async function openDetail(row: AdminJobView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminJobDetail, AdminJobDetail>(`/admin/jobs/${row.id}`)
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载招聘详情失败'))
  }
}

async function reviewAction(
  row: AdminJobView,
  action: 'approve' | 'close',
  label: string,
): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认${label}招聘「${row.title}」？`, '审核确认', {
      confirmButtonText: `确认${label}`,
      cancelButtonText: '取消',
      type: action === 'approve' ? 'success' : 'warning',
    })
  } catch {
    ElMessage.info('已取消操作')
    return
  }
  try {
    await apiClient.post(`/admin/jobs/${row.id}/${action}`, {})
    ElMessage.success(`${label}成功`)
    await loadJobs()
  } catch (error) {
    ElMessage.error(errorMessage(error, `${label}失败`))
  }
}

function openReject(row: AdminJobView): void {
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
    await apiClient.post(`/admin/jobs/${rejectTarget.value.id}/reject`, {
      note: rejectNote.value.trim(),
    })
    ElMessage.success('招聘已驳回')
    rejectVisible.value = false
    await loadJobs()
  } catch (error) {
    ElMessage.error(errorMessage(error, '驳回失败'))
  } finally {
    rejectSaving.value = false
  }
}

async function deleteJob(row: AdminJobView): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认删除招聘「${row.title}」？`, '删除确认', {
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
      type: 'warning',
    })
  } catch {
    ElMessage.info('已取消删除')
    return
  }
  try {
    await apiClient.delete(`/admin/jobs/${row.id}`)
    ElMessage.success('招聘已删除')
    await loadJobs()
  } catch (error) {
    ElMessage.error(errorMessage(error, '删除招聘失败'))
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadJobs(),
)

onMounted(() => {
  void Promise.all([loadJobs(), loadEnterprises()])
})
</script>

<template>
  <div>
    <PageHeader
      title="招聘管理"
      description="招聘岗位审核与状态维护；列表按企业地区数据范围过滤，操作写入审计日志"
    />

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-48">
          <label class="mb-1 block text-xs text-ink-faint" for="job-keyword">关键词</label>
          <el-input
            id="job-keyword"
            v-model="query.keyword"
            placeholder="职位 / 要求 / 描述"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-40">
          <label class="mb-1 block text-xs text-ink-faint" for="job-enterprise">企业</label>
          <el-select
            id="job-enterprise"
            v-model="query.enterpriseId"
            placeholder="全部企业"
            clearable
            filterable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="enterprise in enterprises"
              :key="enterprise.id"
              :label="enterprise.name"
              :value="enterprise.id"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="job-status">状态</label>
          <el-select
            id="job-status"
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
          <label class="mb-1 block text-xs text-ink-faint" for="job-type">类型</label>
          <el-select
            id="job-type"
            v-model="query.jobType"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="(label, value) in JOB_TYPE_LABELS"
              :key="value"
              :label="label"
              :value="value"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-36">
          <label class="mb-1 block text-xs text-ink-faint" for="job-province">省份</label>
          <el-input
            id="job-province"
            v-model="query.province"
            placeholder="如：广东省"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <el-button type="primary" @click="applyFilters">查询</el-button>
      </div>

      <div class="table-scroll">
        <el-table v-loading="loading" :data="items" row-key="id" stripe>
          <el-table-column prop="title" label="职位" min-width="170" />
          <el-table-column label="企业 / 地区" min-width="180">
            <template #default="{ row }: { row: AdminJobView }">
              {{ row.enterpriseName ?? '—' }} /
              {{ [row.province, row.city].filter(Boolean).join(' / ') || '—' }}
            </template>
          </el-table-column>
          <el-table-column label="类型 / 地点" min-width="140">
            <template #default="{ row }: { row: AdminJobView }">
              {{ JOB_TYPE_LABELS[row.jobType] ?? row.jobType }} / {{ row.location ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="薪资" min-width="120">
            <template #default="{ row }: { row: AdminJobView }">
              {{ row.salaryMin ?? '—' }} - {{ row.salaryMax ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }: { row: AdminJobView }">
              <StatusTag :status="row.status" />
            </template>
          </el-table-column>
          <el-table-column label="发布时间" min-width="150">
            <template #default="{ row }: { row: AdminJobView }">
              <span class="text-xs text-ink-faint">{{ formatTime(row.createdAt) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="260" fixed="right">
            <template #default="{ row }: { row: AdminJobView }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <template v-if="row.status === 'PENDING' || row.status === 'DRAFT'">
                <el-button link type="primary" @click="reviewAction(row, 'approve', '通过')">
                  通过
                </el-button>
                <el-button link type="danger" @click="openReject(row)">驳回</el-button>
              </template>
              <el-button
                v-if="row.status === 'PUBLISHED'"
                link
                type="primary"
                @click="reviewAction(row, 'close', '关闭')"
              >
                关闭
              </el-button>
              <el-button link type="danger" @click="deleteJob(row)">删除</el-button>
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

    <el-drawer v-model="detailVisible" title="招聘详情" size="min(560px, 94vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">职位</dt>
            <dd>{{ detail.title }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">企业</dt>
            <dd>{{ detail.enterpriseName ?? '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">类型 / 地点</dt>
            <dd>
              {{ JOB_TYPE_LABELS[detail.jobType] ?? detail.jobType }} / {{ detail.location ?? '—' }}
            </dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">状态</dt>
            <dd><StatusTag :status="detail.status" /></dd>
          </div>
          <div v-if="detail.requirement" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">任职要求</dt>
            <dd class="whitespace-pre-wrap">{{ detail.requirement }}</dd>
          </div>
          <div v-if="detail.description" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">职位说明</dt>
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

    <el-dialog v-model="rejectVisible" title="驳回招聘" width="min(480px, 92vw)">
      <p class="mb-3 text-sm text-ink-soft">
        职位：<span class="font-medium">{{ rejectTarget?.title }}</span>
      </p>
      <label class="mb-1 block text-xs text-ink-faint" for="job-reject-note"
        >驳回原因（必填）</label
      >
      <el-input
        id="job-reject-note"
        v-model="rejectNote"
        type="textarea"
        :rows="4"
        placeholder="请说明职位信息存在的问题"
      />
      <template #footer>
        <el-button @click="rejectVisible = false">取消</el-button>
        <el-button type="danger" :loading="rejectSaving" @click="submitReject">确认驳回</el-button>
      </template>
    </el-dialog>
  </div>
</template>
