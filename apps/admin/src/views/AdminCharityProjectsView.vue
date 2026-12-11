<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ApiError,
  type AdminCharityProjectDetail,
  type AdminCharityProjectView,
  type AdminOrganizationView,
  type PagedResult,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'

const DISCLAIMER = '本平台不具备公开募捐资格，不开展资金募集；后台仅维护项目与服务进展。'

interface CharityQuery {
  page: number
  pageSize: number
  keyword?: string
  status?: string
  category?: string
  partnerOrgId?: string
}

interface CharityForm {
  title: string
  category: string
  organizer: string
  partnerOrgId: string
  targetGroup: string
  goalDescription: string
  progressDescription: string
}

const query = reactive<CharityQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminCharityProjectView[]>([])
const total = ref(0)
const loading = ref(false)
const organizations = ref<AdminOrganizationView[]>([])

const detailVisible = ref(false)
const detail = ref<AdminCharityProjectDetail | null>(null)

const formVisible = ref(false)
const editingId = ref<string | null>(null)
const saving = ref(false)
const form = reactive<CharityForm>({
  title: '',
  category: 'EDUCATION',
  organizer: '',
  partnerOrgId: '',
  targetGroup: '',
  goalDescription: '',
  progressDescription: '',
})

const rejectVisible = ref(false)
const rejectTarget = ref<AdminCharityProjectView | null>(null)
const rejectNote = ref('')
const rejectSaving = ref(false)

const progressVisible = ref(false)
const progressTarget = ref<AdminCharityProjectView | null>(null)
const progressTitle = ref('')
const progressContent = ref('')
const progressPercent = ref<number | undefined>(undefined)
const progressSaving = ref(false)

const STATUS_OPTIONS = [
  { value: 'PENDING', label: '待审核' },
  { value: 'PUBLISHED', label: '已发布' },
  { value: 'CLOSED', label: '已关闭' },
  { value: 'DRAFT', label: '草稿' },
] as const

const CATEGORY_LABELS: Record<string, string> = {
  EDUCATION: '助学帮扶',
  ELDERLY: '敬老服务',
  POOR_RELIEF: '困难帮扶',
  OTHER: '其他公益',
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
    if (query.status) params.set('status', query.status)
    if (query.category) params.set('category', query.category)
    if (query.partnerOrgId) params.set('partnerOrgId', query.partnerOrgId)
    const result = await apiClient.get<
      PagedResult<AdminCharityProjectView>,
      PagedResult<AdminCharityProjectView>
    >(`/admin/charity-projects?${params.toString()}`)
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载公益项目列表失败'))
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
  void loadProjects()
}

async function openDetail(row: AdminCharityProjectView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminCharityProjectDetail, AdminCharityProjectDetail>(
      `/admin/charity-projects/${row.id}`,
    )
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载公益项目详情失败'))
  }
}

function resetForm(): void {
  editingId.value = null
  form.title = ''
  form.category = 'EDUCATION'
  form.organizer = ''
  form.partnerOrgId = ''
  form.targetGroup = ''
  form.goalDescription = ''
  form.progressDescription = ''
}

function openCreate(): void {
  resetForm()
  formVisible.value = true
}

async function openEdit(row: AdminCharityProjectView): Promise<void> {
  try {
    const data = await apiClient.get<AdminCharityProjectDetail, AdminCharityProjectDetail>(
      `/admin/charity-projects/${row.id}`,
    )
    editingId.value = data.id
    form.title = data.title
    form.category = data.category
    form.organizer = data.organizer
    form.partnerOrgId = data.partnerOrgId ?? ''
    form.targetGroup = data.targetGroup ?? ''
    form.goalDescription = data.goalDescription ?? ''
    form.progressDescription = data.progressDescription ?? ''
    formVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载公益项目数据失败'))
  }
}

async function submitForm(): Promise<void> {
  if (!form.title.trim() || !form.organizer.trim()) {
    ElMessage.warning('请填写项目名称和发起方')
    return
  }
  saving.value = true
  try {
    const payload = {
      title: form.title.trim(),
      category: form.category,
      organizer: form.organizer.trim(),
      partnerOrgId: form.partnerOrgId || undefined,
      targetGroup: form.targetGroup.trim() || undefined,
      goalDescription: form.goalDescription.trim() || undefined,
      progressDescription: form.progressDescription.trim() || undefined,
    }
    if (editingId.value) {
      await apiClient.put(`/admin/charity-projects/${editingId.value}`, payload)
      ElMessage.success('项目已更新')
    } else {
      await apiClient.post('/admin/charity-projects', payload)
      ElMessage.success('项目已创建，待审核')
    }
    formVisible.value = false
    await loadProjects()
  } catch (error) {
    ElMessage.error(errorMessage(error, '保存公益项目失败'))
  } finally {
    saving.value = false
  }
}

async function reviewAction(
  row: AdminCharityProjectView,
  action: 'approve' | 'close',
  label: string,
): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认${label}公益项目「${row.title}」？`, '审核确认', {
      confirmButtonText: `确认${label}`,
      cancelButtonText: '取消',
      type: action === 'approve' ? 'success' : 'warning',
    })
  } catch {
    ElMessage.info('已取消操作')
    return
  }
  try {
    await apiClient.post(`/admin/charity-projects/${row.id}/${action}`, {})
    ElMessage.success(`${label}成功`)
    await loadProjects()
  } catch (error) {
    ElMessage.error(errorMessage(error, `${label}失败`))
  }
}

function openReject(row: AdminCharityProjectView): void {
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
    await apiClient.post(`/admin/charity-projects/${rejectTarget.value.id}/reject`, {
      note: rejectNote.value.trim(),
    })
    ElMessage.success('项目已驳回并退回草稿')
    rejectVisible.value = false
    await loadProjects()
  } catch (error) {
    ElMessage.error(errorMessage(error, '驳回失败'))
  } finally {
    rejectSaving.value = false
  }
}

function openProgress(row: AdminCharityProjectView): void {
  progressTarget.value = row
  progressTitle.value = ''
  progressContent.value = ''
  progressPercent.value = undefined
  progressVisible.value = true
}

async function submitProgress(): Promise<void> {
  if (!progressTarget.value) return
  if (!progressTitle.value.trim() || !progressContent.value.trim()) {
    ElMessage.warning('请填写进展标题和内容')
    return
  }
  progressSaving.value = true
  try {
    await apiClient.post(`/admin/charity-projects/${progressTarget.value.id}/updates`, {
      title: progressTitle.value.trim(),
      content: progressContent.value.trim(),
      ...(progressPercent.value !== undefined ? { progressPercent: progressPercent.value } : {}),
    })
    ElMessage.success('服务进展已记录')
    progressVisible.value = false
    await loadProjects()
  } catch (error) {
    ElMessage.error(errorMessage(error, '记录服务进展失败'))
  } finally {
    progressSaving.value = false
  }
}

async function deleteProject(row: AdminCharityProjectView): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认删除公益项目「${row.title}」？`, '删除确认', {
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
      type: 'warning',
    })
  } catch {
    ElMessage.info('已取消删除')
    return
  }
  try {
    await apiClient.delete(`/admin/charity-projects/${row.id}`)
    ElMessage.success('公益项目已删除')
    await loadProjects()
  } catch (error) {
    ElMessage.error(errorMessage(error, '删除公益项目失败'))
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadProjects(),
)

onMounted(() => {
  void Promise.all([loadProjects(), loadOrganizations()])
})
</script>

<template>
  <div>
    <PageHeader
      title="公益项目管理"
      description="公益项目审核、服务进展与状态维护；按组织/地区数据范围过滤，操作写入审计日志"
    />

    <div
      class="mb-4 rounded-xl border border-warning/30 bg-warning/5 px-4 py-3 text-sm text-ink-soft"
    >
      <span class="font-medium text-warning">合规提示：</span>{{ DISCLAIMER }}
    </div>

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-48">
          <label class="mb-1 block text-xs text-ink-faint" for="cp-keyword">关键词</label>
          <el-input
            id="cp-keyword"
            v-model="query.keyword"
            placeholder="项目 / 发起方 / 帮扶对象"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="cp-status">状态</label>
          <el-select
            id="cp-status"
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
          <label class="mb-1 block text-xs text-ink-faint" for="cp-category">分类</label>
          <el-select
            id="cp-category"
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
          <label class="mb-1 block text-xs text-ink-faint" for="cp-org">合作组织</label>
          <el-select
            id="cp-org"
            v-model="query.partnerOrgId"
            placeholder="全部组织"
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
        <el-button type="primary" @click="applyFilters">查询</el-button>
        <el-button type="success" @click="openCreate">新建项目</el-button>
      </div>

      <div class="table-scroll">
        <el-table v-loading="loading" :data="items" row-key="id" stripe>
          <el-table-column prop="title" label="项目名称" min-width="180" />
          <el-table-column label="分类 / 发起方" min-width="160">
            <template #default="{ row }: { row: AdminCharityProjectView }">
              {{ CATEGORY_LABELS[row.category] ?? row.category }} / {{ row.organizer }}
            </template>
          </el-table-column>
          <el-table-column label="合作组织 / 帮扶对象" min-width="180">
            <template #default="{ row }: { row: AdminCharityProjectView }">
              {{ row.partnerOrgName ?? '—' }} / {{ row.targetGroup ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="进展" width="90">
            <template #default="{ row }: { row: AdminCharityProjectView }">
              {{ row.updateCount }} 条
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }: { row: AdminCharityProjectView }">
              <StatusTag :status="row.status" />
            </template>
          </el-table-column>
          <el-table-column label="审核人" min-width="120">
            <template #default="{ row }: { row: AdminCharityProjectView }">
              {{ row.reviewerName ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="创建时间" min-width="150">
            <template #default="{ row }: { row: AdminCharityProjectView }">
              <span class="text-xs text-ink-faint">{{ formatTime(row.createdAt) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="300" fixed="right">
            <template #default="{ row }: { row: AdminCharityProjectView }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button
                v-if="row.status === 'DRAFT' || row.status === 'PENDING'"
                link
                type="primary"
                @click="openEdit(row)"
              >
                编辑
              </el-button>
              <template v-if="row.status === 'DRAFT' || row.status === 'PENDING'">
                <el-button link type="primary" @click="reviewAction(row, 'approve', '通过')">
                  通过
                </el-button>
                <el-button link type="danger" @click="openReject(row)">驳回</el-button>
              </template>
              <el-button
                v-if="row.status === 'PUBLISHED'"
                link
                type="primary"
                @click="openProgress(row)"
              >
                记进展
              </el-button>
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

    <el-drawer v-model="detailVisible" title="公益项目详情" size="min(560px, 94vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">项目名称</dt>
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
            <dt class="text-ink-faint">发起方 / 合作组织</dt>
            <dd>{{ detail.organizer }} / {{ detail.partnerOrgName ?? '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">帮扶对象</dt>
            <dd>{{ detail.targetGroup ?? '—' }}</dd>
          </div>
          <div v-if="detail.goalDescription" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">项目目标</dt>
            <dd class="whitespace-pre-wrap">{{ detail.goalDescription }}</dd>
          </div>
          <div class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">合规声明</dt>
            <dd class="text-xs text-ink-soft">{{ detail.disclaimer }}</dd>
          </div>
          <div v-if="detail.reviewNote" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">审核意见</dt>
            <dd class="whitespace-pre-wrap">{{ detail.reviewNote }}</dd>
          </div>
        </dl>

        <h4 class="mt-6 font-serif text-base">服务进展</h4>
        <ul class="mt-2 space-y-2 text-sm">
          <li
            v-for="update in detail.updates"
            :key="update.id"
            class="rounded-lg border border-line px-3 py-2"
          >
            <p class="font-medium">{{ update.title }}</p>
            <p class="mt-0.5 whitespace-pre-wrap text-xs text-ink-soft">{{ update.content }}</p>
            <p class="mt-0.5 text-xs text-ink-faint">
              {{ update.createdByName ?? '系统' }} ·
              {{ update.progressPercent === null ? '未设进度' : `${update.progressPercent}%` }} ·
              {{ formatTime(update.createdAt) }}
            </p>
          </li>
          <li v-if="!detail.updates.length" class="text-ink-faint">暂无服务进展</li>
        </ul>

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
      :title="editingId ? '编辑公益项目' : '新建公益项目'"
      width="min(560px, 94vw)"
    >
      <el-form label-position="top">
        <el-form-item label="项目名称" required>
          <el-input v-model="form.title" maxlength="256" placeholder="请输入项目名称" />
        </el-form-item>
        <el-form-item label="项目分类">
          <el-select v-model="form.category" class="w-full">
            <el-option
              v-for="(label, value) in CATEGORY_LABELS"
              :key="value"
              :label="label"
              :value="value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="发起方" required>
          <el-input v-model="form.organizer" maxlength="128" placeholder="如：某某宗亲会" />
        </el-form-item>
        <el-form-item label="合作组织">
          <el-select
            v-model="form.partnerOrgId"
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
        <el-form-item label="帮扶对象">
          <el-input
            v-model="form.targetGroup"
            maxlength="256"
            placeholder="如：贫困学子、孤寡老人"
          />
        </el-form-item>
        <el-form-item label="项目目标">
          <el-input v-model="form.goalDescription" type="textarea" :rows="3" maxlength="4000" />
        </el-form-item>
        <el-form-item label="当前进展">
          <el-input v-model="form.progressDescription" type="textarea" :rows="3" maxlength="4000" />
        </el-form-item>
      </el-form>
      <p class="text-xs text-ink-faint">合规声明由服务端统一写入，不提供募捐金额与支付入口。</p>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitForm">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="progressVisible" title="记录服务进展" width="min(520px, 94vw)">
      <p class="mb-3 text-sm text-ink-soft">
        项目：<span class="font-medium">{{ progressTarget?.title }}</span>
      </p>
      <el-form label-position="top">
        <el-form-item label="进展标题" required>
          <el-input v-model="progressTitle" maxlength="256" placeholder="如：完成第一批助学走访" />
        </el-form-item>
        <el-form-item label="进展内容" required>
          <el-input v-model="progressContent" type="textarea" :rows="4" maxlength="4000" />
        </el-form-item>
        <el-form-item label="完成比例（可选）">
          <el-input-number v-model="progressPercent" :min="0" :max="100" :step="10" />
        </el-form-item>
      </el-form>
      <p class="text-xs text-ink-faint">只记录服务成果，不记录资金往来。</p>
      <template #footer>
        <el-button @click="progressVisible = false">取消</el-button>
        <el-button type="primary" :loading="progressSaving" @click="submitProgress"
          >保存进展</el-button
        >
      </template>
    </el-dialog>

    <el-dialog v-model="rejectVisible" title="驳回公益项目" width="min(480px, 92vw)">
      <p class="mb-3 text-sm text-ink-soft">
        项目：<span class="font-medium">{{ rejectTarget?.title }}</span>
      </p>
      <label class="mb-1 block text-xs text-ink-faint" for="cp-reject-note">驳回原因（必填）</label>
      <el-input
        id="cp-reject-note"
        v-model="rejectNote"
        type="textarea"
        :rows="4"
        placeholder="请说明项目信息存在的问题，驳回后退回草稿"
      />
      <template #footer>
        <el-button @click="rejectVisible = false">取消</el-button>
        <el-button type="danger" :loading="rejectSaving" @click="submitReject">确认驳回</el-button>
      </template>
    </el-dialog>
  </div>
</template>
