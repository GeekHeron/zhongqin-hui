<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ApiError,
  type AdminBusinessProjectDetail,
  type AdminBusinessProjectView,
  type AdminEnterpriseView,
  type PagedResult,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'

interface BusinessProjectQuery {
  page: number
  pageSize: number
  keyword?: string
  enterpriseId?: string
  status?: string
  projectType?: string
  province?: string
}

interface ProjectForm {
  enterpriseId: string
  title: string
  projectType: string
  region: string
  budget: string
  description: string
}

const query = reactive<BusinessProjectQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminBusinessProjectView[]>([])
const total = ref(0)
const loading = ref(false)
const enterprises = ref<AdminEnterpriseView[]>([])

const detailVisible = ref(false)
const detail = ref<AdminBusinessProjectDetail | null>(null)

const formVisible = ref(false)
const editingId = ref<string | null>(null)
const saving = ref(false)
const form = reactive<ProjectForm>({
  enterpriseId: '',
  title: '',
  projectType: 'COOPERATION',
  region: '',
  budget: '',
  description: '',
})

const rejectVisible = ref(false)
const rejectTarget = ref<AdminBusinessProjectView | null>(null)
const rejectNote = ref('')
const rejectSaving = ref(false)

const STATUS_OPTIONS = [
  { value: 'PENDING', label: '待审核' },
  { value: 'PUBLISHED', label: '已发布' },
  { value: 'CLOSED', label: '已关闭' },
  { value: 'REJECTED', label: '已驳回' },
  { value: 'DRAFT', label: '草稿' },
] as const

const PROJECT_TYPE_LABELS: Record<string, string> = {
  COOPERATION: '商务合作',
  INVESTMENT: '投资合作',
  SUPPLY: '供需对接',
  OTHER: '其他',
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '—'
}

async function loadProjects(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.enterpriseId) params.set('enterpriseId', query.enterpriseId)
    if (query.status) params.set('status', query.status)
    if (query.projectType) params.set('projectType', query.projectType)
    if (query.province) params.set('province', query.province)
    const result = await apiClient.get<
      PagedResult<AdminBusinessProjectView>,
      PagedResult<AdminBusinessProjectView>
    >(`/admin/business-projects?${params.toString()}`)
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载商务合作列表失败'))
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
  void loadProjects()
}

async function openDetail(row: AdminBusinessProjectView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminBusinessProjectDetail, AdminBusinessProjectDetail>(
      `/admin/business-projects/${row.id}`,
    )
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载商务合作详情失败'))
  }
}

function resetForm(): void {
  editingId.value = null
  form.enterpriseId = enterprises.value[0]?.id ?? ''
  form.title = ''
  form.projectType = 'COOPERATION'
  form.region = ''
  form.budget = ''
  form.description = ''
}

function openCreate(): void {
  resetForm()
  formVisible.value = true
}

async function openEdit(row: AdminBusinessProjectView): Promise<void> {
  try {
    const data = await apiClient.get<AdminBusinessProjectDetail, AdminBusinessProjectDetail>(
      `/admin/business-projects/${row.id}`,
    )
    editingId.value = data.id
    form.enterpriseId = data.enterpriseId
    form.title = data.title
    form.projectType = data.projectType
    form.region = data.region ?? ''
    form.budget = data.budget ?? ''
    form.description = data.description ?? ''
    formVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载项目数据失败'))
  }
}

async function submitForm(): Promise<void> {
  if (!form.title.trim()) {
    ElMessage.warning('请填写项目标题')
    return
  }
  if (!form.enterpriseId) {
    ElMessage.warning('请选择所属企业')
    return
  }
  saving.value = true
  try {
    const payload = {
      enterpriseId: form.enterpriseId,
      title: form.title.trim(),
      projectType: form.projectType,
      region: form.region.trim() || undefined,
      budget: form.budget.trim() || undefined,
      description: form.description.trim() || undefined,
    }
    if (editingId.value) {
      await apiClient.put(`/admin/business-projects/${editingId.value}`, {
        title: payload.title,
        projectType: payload.projectType,
        region: payload.region,
        budget: payload.budget,
        description: payload.description,
      })
      ElMessage.success('项目已更新')
    } else {
      await apiClient.post('/admin/business-projects', payload)
      ElMessage.success('项目已创建，待审核')
    }
    formVisible.value = false
    await loadProjects()
  } catch (error) {
    ElMessage.error(errorMessage(error, '保存项目失败'))
  } finally {
    saving.value = false
  }
}

async function reviewAction(
  row: AdminBusinessProjectView,
  action: 'approve' | 'close',
  label: string,
): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认${label}项目「${row.title}」？`, '审核确认', {
      confirmButtonText: `确认${label}`,
      cancelButtonText: '取消',
      type: action === 'approve' ? 'success' : 'warning',
    })
  } catch {
    ElMessage.info('已取消操作')
    return
  }
  try {
    await apiClient.post(`/admin/business-projects/${row.id}/${action}`, {})
    ElMessage.success(`${label}成功`)
    await loadProjects()
  } catch (error) {
    ElMessage.error(errorMessage(error, `${label}失败`))
  }
}

function openReject(row: AdminBusinessProjectView): void {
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
    await apiClient.post(`/admin/business-projects/${rejectTarget.value.id}/reject`, {
      note: rejectNote.value.trim(),
    })
    ElMessage.success('项目已驳回')
    rejectVisible.value = false
    await loadProjects()
  } catch (error) {
    ElMessage.error(errorMessage(error, '驳回失败'))
  } finally {
    rejectSaving.value = false
  }
}

async function deleteProject(row: AdminBusinessProjectView): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认删除项目「${row.title}」？`, '删除确认', {
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
      type: 'warning',
    })
  } catch {
    ElMessage.info('已取消删除')
    return
  }
  try {
    await apiClient.delete(`/admin/business-projects/${row.id}`)
    ElMessage.success('项目已删除')
    await loadProjects()
  } catch (error) {
    ElMessage.error(errorMessage(error, '删除项目失败'))
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadProjects(),
)

onMounted(() => {
  void Promise.all([loadProjects(), loadEnterprises()])
})
</script>

<template>
  <div>
    <PageHeader
      title="商务合作管理"
      description="企业合作项目审核与状态维护；项目强制标注商业属性，列表按企业地区数据范围过滤"
    />

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-48">
          <label class="mb-1 block text-xs text-ink-faint" for="bp-keyword">关键词</label>
          <el-input
            id="bp-keyword"
            v-model="query.keyword"
            placeholder="标题 / 地区 / 预算"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-44">
          <label class="mb-1 block text-xs text-ink-faint" for="bp-enterprise">企业</label>
          <el-select
            id="bp-enterprise"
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
          <label class="mb-1 block text-xs text-ink-faint" for="bp-status">状态</label>
          <el-select
            id="bp-status"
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
          <label class="mb-1 block text-xs text-ink-faint" for="bp-type">类型</label>
          <el-select
            id="bp-type"
            v-model="query.projectType"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="(label, value) in PROJECT_TYPE_LABELS"
              :key="value"
              :label="label"
              :value="value"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-36">
          <label class="mb-1 block text-xs text-ink-faint" for="bp-province">省份</label>
          <el-input
            id="bp-province"
            v-model="query.province"
            placeholder="如：广东省"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <el-button type="primary" @click="applyFilters">查询</el-button>
        <el-button type="success" @click="openCreate">新建项目</el-button>
      </div>

      <div class="table-scroll">
        <el-table v-loading="loading" :data="items" row-key="id" stripe>
          <el-table-column prop="title" label="项目名称" min-width="180" />
          <el-table-column label="企业 / 地区" min-width="180">
            <template #default="{ row }: { row: AdminBusinessProjectView }">
              {{ row.enterpriseName ?? '—' }} /
              {{ [row.province, row.city].filter(Boolean).join(' / ') || '—' }}
            </template>
          </el-table-column>
          <el-table-column label="类型" min-width="110">
            <template #default="{ row }: { row: AdminBusinessProjectView }">
              {{ PROJECT_TYPE_LABELS[row.projectType] ?? row.projectType }}
            </template>
          </el-table-column>
          <el-table-column label="预算 / 地区" min-width="140">
            <template #default="{ row }: { row: AdminBusinessProjectView }">
              {{ row.budget ?? '—' }} / {{ row.region ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="商业属性" width="90">
            <template #default="{ row }: { row: AdminBusinessProjectView }">
              <span :class="row.isCommercial ? 'text-success' : 'text-danger'">
                {{ row.isCommercial ? '商业' : '非商业' }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }: { row: AdminBusinessProjectView }">
              <StatusTag :status="row.status" />
            </template>
          </el-table-column>
          <el-table-column label="创建时间" min-width="150">
            <template #default="{ row }: { row: AdminBusinessProjectView }">
              <span class="text-xs text-ink-faint">{{ formatTime(row.createdAt) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="270" fixed="right">
            <template #default="{ row }: { row: AdminBusinessProjectView }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button
                v-if="row.status === 'DRAFT' || row.status === 'PENDING'"
                link
                type="primary"
                @click="openEdit(row)"
              >
                编辑
              </el-button>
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
              <el-button link type="danger" @click="deleteProject(row)">删除</el-button>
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

    <el-drawer v-model="detailVisible" title="商务合作详情" size="min(560px, 94vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">项目名称</dt>
            <dd>{{ detail.title }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">所属企业</dt>
            <dd>{{ detail.enterpriseName ?? '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">类型 / 状态</dt>
            <dd>
              {{ PROJECT_TYPE_LABELS[detail.projectType] ?? detail.projectType }}
              <StatusTag :status="detail.status" />
            </dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">预算 / 地区</dt>
            <dd>{{ detail.budget ?? '—' }} / {{ detail.region ?? '—' }}</dd>
          </div>
          <div class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">项目说明</dt>
            <dd class="whitespace-pre-wrap">{{ detail.description ?? '—' }}</dd>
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
      :title="editingId ? '编辑商务合作' : '新建商务合作'"
      width="min(560px, 94vw)"
    >
      <el-form label-position="top">
        <el-form-item label="所属企业" required>
          <el-select v-model="form.enterpriseId" placeholder="请选择企业" filterable class="w-full">
            <el-option
              v-for="enterprise in enterprises"
              :key="enterprise.id"
              :label="enterprise.name"
              :value="enterprise.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="项目名称" required>
          <el-input v-model="form.title" maxlength="256" placeholder="请输入项目名称" />
        </el-form-item>
        <el-form-item label="项目类型">
          <el-select v-model="form.projectType" class="w-full">
            <el-option
              v-for="(label, value) in PROJECT_TYPE_LABELS"
              :key="value"
              :label="label"
              :value="value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="覆盖地区">
          <el-input v-model="form.region" maxlength="256" placeholder="如：广东省 / 广州市" />
        </el-form-item>
        <el-form-item label="预算说明">
          <el-input v-model="form.budget" maxlength="128" placeholder="如：按实际项目核算" />
        </el-form-item>
        <el-form-item label="项目说明">
          <el-input v-model="form.description" type="textarea" :rows="4" maxlength="4000" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitForm">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="rejectVisible" title="驳回商务合作" width="min(480px, 92vw)">
      <p class="mb-3 text-sm text-ink-soft">
        项目：<span class="font-medium">{{ rejectTarget?.title }}</span>
      </p>
      <label class="mb-1 block text-xs text-ink-faint" for="bp-reject-note">驳回原因（必填）</label>
      <el-input
        id="bp-reject-note"
        v-model="rejectNote"
        type="textarea"
        :rows="4"
        placeholder="请说明项目信息存在的问题"
      />
      <template #footer>
        <el-button @click="rejectVisible = false">取消</el-button>
        <el-button type="danger" :loading="rejectSaving" @click="submitReject">确认驳回</el-button>
      </template>
    </el-dialog>
  </div>
</template>
