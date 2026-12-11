<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  ApiError,
  type AdminClanDetail,
  type AdminClanView,
  type CreateAdminClanRequest,
  type PagedResult,
  type SurnameView,
  type UpdateAdminClanRequest,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'

interface ClanQuery {
  page: number
  pageSize: number
  keyword?: string
  surnameId?: string
  status?: 'ACTIVE' | 'PENDING' | 'HIDDEN'
  visibility?: 'PUBLIC' | 'MEMBERS_ONLY' | 'PRIVATE'
  hasNativePlace?: 'true' | 'false'
}

const query = reactive<ClanQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminClanView[]>([])
const total = ref(0)
const loading = ref(false)
const surnameOptions = ref<SurnameView[]>([])

const formVisible = ref(false)
const formSaving = ref(false)
const formRef = ref<FormInstance>()
const editingId = ref<string | null>(null)
const form = reactive({
  name: '',
  surnameId: '',
  ancestor: '',
  nativePlace: '',
  hallName: '',
  generationPoem: '',
  introduction: '',
  visibility: 'PUBLIC',
  status: 'PENDING',
})

const detailVisible = ref(false)
const detail = ref<AdminClanDetail | null>(null)

const rejectVisible = ref(false)
const rejectTarget = ref<AdminClanView | null>(null)
const rejectNote = ref('')
const rejectSaving = ref(false)

const STATUS_OPTIONS = [
  { value: 'PENDING', label: '待审核' },
  { value: 'ACTIVE', label: '已通过' },
  { value: 'HIDDEN', label: '已隐藏' },
] as const

const VISIBILITY_OPTIONS = [
  { value: 'PUBLIC', label: '公开' },
  { value: 'MEMBERS_ONLY', label: '仅成员可见' },
  { value: 'PRIVATE', label: '私密' },
] as const

const HAS_NATIVE_OPTIONS = [
  { value: 'true', label: '有祖籍' },
  { value: 'false', label: '无祖籍' },
] as const

const formRules: FormRules = {
  name: [{ required: true, message: '请输入家族名称', trigger: 'blur' }],
  surnameId: [{ required: true, message: '请选择姓氏', trigger: 'change' }],
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '—'
}

function visibilityLabel(value: string): string {
  return VISIBILITY_OPTIONS.find((item) => item.value === value)?.label ?? value
}

async function loadClans(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.surnameId) params.set('surnameId', query.surnameId)
    if (query.status) params.set('status', query.status)
    if (query.visibility) params.set('visibility', query.visibility)
    if (query.hasNativePlace) params.set('hasNativePlace', query.hasNativePlace)

    const result = await apiClient.get<PagedResult<AdminClanView>, PagedResult<AdminClanView>>(
      `/admin/clans?${params.toString()}`,
    )
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载家族列表失败'))
  } finally {
    loading.value = false
  }
}

async function loadSurnames(): Promise<void> {
  try {
    const result = await apiClient.get<PagedResult<SurnameView>, PagedResult<SurnameView>>(
      '/surnames?page=1&pageSize=100',
    )
    surnameOptions.value = result.items
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载姓氏选项失败'))
  }
}

function applyFilters(): void {
  query.page = 1
  void loadClans()
}

function resetForm(): void {
  form.name = ''
  form.surnameId = ''
  form.ancestor = ''
  form.nativePlace = ''
  form.hallName = ''
  form.generationPoem = ''
  form.introduction = ''
  form.visibility = 'PUBLIC'
  form.status = 'PENDING'
}

function openCreate(): void {
  editingId.value = null
  resetForm()
  formVisible.value = true
}

function openEdit(row: AdminClanView): void {
  editingId.value = row.id
  form.name = row.name
  form.surnameId = row.surnameId
  form.ancestor = row.ancestor ?? ''
  form.nativePlace = row.nativePlace ?? ''
  form.hallName = row.hallName ?? ''
  form.generationPoem = row.generationPoem ?? ''
  form.introduction = row.introduction ?? ''
  form.visibility = row.visibility
  form.status = row.status
  formVisible.value = true
}

async function submitForm(): Promise<void> {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  formSaving.value = true
  try {
    const payload = {
      name: form.name,
      surnameId: form.surnameId,
      ancestor: form.ancestor,
      nativePlace: form.nativePlace,
      hallName: form.hallName,
      generationPoem: form.generationPoem,
      introduction: form.introduction,
      visibility: form.visibility,
      status: form.status,
    }
    if (editingId.value) {
      await apiClient.put<AdminClanDetail, AdminClanDetail>(
        `/admin/clans/${editingId.value}`,
        payload as UpdateAdminClanRequest,
      )
      ElMessage.success('家族已更新')
    } else {
      await apiClient.post<AdminClanDetail, AdminClanDetail>(
        '/admin/clans',
        payload as CreateAdminClanRequest,
      )
      ElMessage.success('家族已创建')
    }
    formVisible.value = false
    await loadClans()
  } catch (error) {
    ElMessage.error(errorMessage(error, '保存家族失败'))
  } finally {
    formSaving.value = false
  }
}

async function openDetail(row: AdminClanView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminClanDetail, AdminClanDetail>(`/admin/clans/${row.id}`)
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载家族详情失败'))
  }
}

async function approve(row: AdminClanView): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认通过家族「${row.name}」？通过后前台将公开展示。`, '审核确认', {
      confirmButtonText: '确认通过',
      cancelButtonText: '取消',
      type: 'success',
    })
  } catch {
    ElMessage.info('已取消审核')
    return
  }
  try {
    await apiClient.post(`/admin/clans/${row.id}/approve`, {})
    ElMessage.success('家族已通过审核')
    await loadClans()
  } catch (error) {
    ElMessage.error(errorMessage(error, '审核失败'))
  }
}

function openReject(row: AdminClanView): void {
  rejectTarget.value = row
  rejectNote.value = ''
  rejectVisible.value = true
}

async function submitReject(): Promise<void> {
  if (!rejectTarget.value) return
  try {
    await apiClient.post(`/admin/clans/${rejectTarget.value.id}/reject`, {
      note: rejectNote.value.trim() || undefined,
    })
    ElMessage.success('家族已隐藏')
    rejectVisible.value = false
    await loadClans()
  } catch (error) {
    ElMessage.error(errorMessage(error, '驳回失败'))
  } finally {
    rejectSaving.value = false
  }
}

async function deleteClan(row: AdminClanView): Promise<void> {
  try {
    await ElMessageBox.confirm(
      `确认删除家族「${row.name}」？删除后前台将不再展示，族谱数据保留但隐藏。`,
      '删除确认',
      { confirmButtonText: '确认删除', cancelButtonText: '取消', type: 'warning' },
    )
  } catch {
    ElMessage.info('已取消删除')
    return
  }
  try {
    await apiClient.delete(`/admin/clans/${row.id}`)
    ElMessage.success('家族已删除')
    await loadClans()
  } catch (error) {
    ElMessage.error(errorMessage(error, '删除家族失败'))
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadClans(),
)

onMounted(() => {
  void Promise.all([loadClans(), loadSurnames()])
})
</script>

<template>
  <div>
    <PageHeader
      title="家族管理"
      description="家族资料维护、审核与软删除；列表按当前账号数据范围强制过滤"
    >
      <template #actions>
        <el-button type="primary" @click="openCreate">新建家族</el-button>
      </template>
    </PageHeader>

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-56">
          <label class="mb-1 block text-xs text-ink-faint" for="clan-keyword">关键词</label>
          <el-input
            id="clan-keyword"
            v-model="query.keyword"
            placeholder="家族 / 始祖 / 祖籍 / 堂号"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-40">
          <label class="mb-1 block text-xs text-ink-faint" for="clan-surname">姓氏</label>
          <el-select
            id="clan-surname"
            v-model="query.surnameId"
            placeholder="全部姓氏"
            clearable
            filterable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="surname in surnameOptions"
              :key="surname.id"
              :label="surname.name"
              :value="surname.id"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="clan-status">状态</label>
          <el-select
            id="clan-status"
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
        <div class="w-full sm:w-36">
          <label class="mb-1 block text-xs text-ink-faint" for="clan-visibility">可见性</label>
          <el-select
            id="clan-visibility"
            v-model="query.visibility"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="option in VISIBILITY_OPTIONS"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="clan-native">祖籍</label>
          <el-select
            id="clan-native"
            v-model="query.hasNativePlace"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="option in HAS_NATIVE_OPTIONS"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </div>
        <el-button type="primary" @click="applyFilters">查询</el-button>
      </div>

      <div class="table-scroll">
        <el-table v-loading="loading" :data="items" row-key="id" stripe>
          <el-table-column prop="name" label="家族" min-width="150" />
          <el-table-column label="姓氏" width="90">
            <template #default="{ row }: { row: AdminClanView }">
              {{ row.surnameName ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="始祖 / 堂号" min-width="160">
            <template #default="{ row }: { row: AdminClanView }">
              {{ row.ancestor ?? '—' }} / {{ row.hallName ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="祖籍" min-width="130">
            <template #default="{ row }: { row: AdminClanView }">
              {{ row.nativePlace ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }: { row: AdminClanView }">
              <StatusTag :status="row.status" />
            </template>
          </el-table-column>
          <el-table-column label="可见性" width="110">
            <template #default="{ row }: { row: AdminClanView }">
              {{ visibilityLabel(row.visibility) }}
            </template>
          </el-table-column>
          <el-table-column label="支/员/人" width="110">
            <template #default="{ row }: { row: AdminClanView }">
              {{ row.branchCount }} / {{ row.memberCount }} / {{ row.personCount }}
            </template>
          </el-table-column>
          <el-table-column label="创建时间" min-width="150">
            <template #default="{ row }: { row: AdminClanView }">
              <span class="text-xs text-ink-faint">{{ formatTime(row.createdAt) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="250" fixed="right">
            <template #default="{ row }: { row: AdminClanView }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
              <template v-if="row.status === 'PENDING'">
                <el-button link type="primary" @click="approve(row)">通过</el-button>
                <el-button link type="danger" @click="openReject(row)">隐藏</el-button>
              </template>
              <el-button link type="danger" @click="deleteClan(row)">删除</el-button>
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

    <el-dialog
      v-model="formVisible"
      :title="editingId ? `编辑家族 · ${form.name}` : '新建家族'"
      width="min(720px, 94vw)"
    >
      <el-form ref="formRef" :model="form" :rules="formRules" label-position="top">
        <div class="grid grid-cols-2 gap-4">
          <el-form-item label="家族名称" prop="name">
            <el-input v-model="form.name" placeholder="清河张氏" />
          </el-form-item>
          <el-form-item label="姓氏" prop="surnameId">
            <el-select v-model="form.surnameId" placeholder="选择姓氏" filterable class="w-full">
              <el-option
                v-for="surname in surnameOptions"
                :key="surname.id"
                :label="surname.name"
                :value="surname.id"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="始祖">
            <el-input v-model="form.ancestor" />
          </el-form-item>
          <el-form-item label="祖籍">
            <el-input v-model="form.nativePlace" />
          </el-form-item>
          <el-form-item label="堂号">
            <el-input v-model="form.hallName" />
          </el-form-item>
          <el-form-item label="状态">
            <el-select v-model="form.status" class="w-full">
              <el-option
                v-for="option in STATUS_OPTIONS"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="可见性">
            <el-select v-model="form.visibility" class="w-full">
              <el-option
                v-for="option in VISIBILITY_OPTIONS"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
          </el-form-item>
        </div>
        <el-form-item label="字辈">
          <el-input v-model="form.generationPoem" type="textarea" :rows="3" />
        </el-form-item>
        <el-form-item label="家族介绍">
          <el-input v-model="form.introduction" type="textarea" :rows="4" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="formSaving" @click="submitForm">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="rejectVisible" title="隐藏家族申请" width="min(480px, 92vw)">
      <p class="mb-3 text-sm text-ink-soft">
        家族：<span class="font-medium">{{ rejectTarget?.name }}</span>
      </p>
      <label class="mb-1 block text-xs text-ink-faint" for="clan-reject-note">审核意见</label>
      <el-input
        id="clan-reject-note"
        v-model="rejectNote"
        type="textarea"
        :rows="4"
        placeholder="请说明需要补充或修正的内容"
      />
      <template #footer>
        <el-button @click="rejectVisible = false">取消</el-button>
        <el-button type="danger" :loading="rejectSaving" @click="submitReject">确认隐藏</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="detailVisible" title="家族详情" size="min(560px, 94vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">家族</dt>
            <dd>{{ detail.name }}（{{ detail.surnameName ?? '—' }}）</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">状态 / 可见性</dt>
            <dd><StatusTag :status="detail.status" /> {{ visibilityLabel(detail.visibility) }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">支系 / 成员 / 人物</dt>
            <dd>{{ detail.branchCount }} / {{ detail.memberCount }} / {{ detail.personCount }}</dd>
          </div>
          <div v-if="detail.ancestor" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">始祖</dt>
            <dd>{{ detail.ancestor }}</dd>
          </div>
          <div v-if="detail.nativePlace" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">祖籍</dt>
            <dd>{{ detail.nativePlace }}</dd>
          </div>
          <div v-if="detail.hallName" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">堂号</dt>
            <dd>{{ detail.hallName }}</dd>
          </div>
          <div v-if="detail.generationPoem" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">字辈</dt>
            <dd class="whitespace-pre-wrap">{{ detail.generationPoem }}</dd>
          </div>
          <div v-if="detail.introduction" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">家族介绍</dt>
            <dd class="whitespace-pre-wrap">{{ detail.introduction }}</dd>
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

        <h4 class="mt-6 font-serif text-base">近期操作审计</h4>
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
          <li v-if="!detail.auditLogs.length" class="text-ink-faint">暂无审计记录</li>
        </ul>
      </template>
    </el-drawer>
  </div>
</template>
