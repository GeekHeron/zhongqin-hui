<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  ApiError,
  type AdminClanView,
  type AdminGenealogyPersonDetail,
  type AdminGenealogyPersonView,
  type CreateAdminGenealogyPersonRequest,
  type PagedResult,
  type UpdateAdminGenealogyPersonRequest,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'

interface PersonQuery {
  page: number
  pageSize: number
  keyword?: string
  clanId?: string
  isLiving?: 'true' | 'false'
  privacyLevel?: 'PUBLIC' | 'MEMBERS_ONLY' | 'PRIVATE'
  verificationStatus?: 'VERIFIED' | 'PENDING' | 'UNVERIFIED'
  gender?: 'MALE' | 'FEMALE' | 'UNKNOWN'
  hasSource?: 'true' | 'false'
}

const query = reactive<PersonQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminGenealogyPersonView[]>([])
const total = ref(0)
const loading = ref(false)
const clanOptions = ref<AdminClanView[]>([])

const formVisible = ref(false)
const formSaving = ref(false)
const formRef = ref<FormInstance>()
const editingId = ref<string | null>(null)
const form = reactive({
  clanId: '',
  name: '',
  gender: 'UNKNOWN',
  birthYear: undefined as number | undefined,
  deathYear: undefined as number | undefined,
  isLiving: false,
  generationNo: undefined as number | undefined,
  privacyLevel: 'PRIVATE',
  verificationStatus: 'UNVERIFIED',
  source: '',
  nativePlace: '',
  biography: '',
})

const detailVisible = ref(false)
const detail = ref<AdminGenealogyPersonDetail | null>(null)

const BOOLEAN_OPTIONS = [
  { value: 'true', label: '是' },
  { value: 'false', label: '否' },
] as const

const PRIVACY_OPTIONS = [
  { value: 'PUBLIC', label: '公开' },
  { value: 'MEMBERS_ONLY', label: '仅成员可见' },
  { value: 'PRIVATE', label: '私密' },
] as const

const VERIFICATION_OPTIONS = [
  { value: 'UNVERIFIED', label: '待核实' },
  { value: 'PENDING', label: '核实中' },
  { value: 'VERIFIED', label: '已核实' },
] as const

const GENDER_OPTIONS = [
  { value: 'MALE', label: '男' },
  { value: 'FEMALE', label: '女' },
  { value: 'UNKNOWN', label: '未知' },
] as const

const formRules: FormRules = {
  name: [{ required: true, message: '请输入姓名', trigger: 'blur' }],
  clanId: [{ required: true, message: '请选择家族', trigger: 'change' }],
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '—'
}

function privacyLabel(value: string): string {
  return PRIVACY_OPTIONS.find((item) => item.value === value)?.label ?? value
}

function genderLabel(value: string): string {
  return GENDER_OPTIONS.find((item) => item.value === value)?.label ?? value
}

async function loadPersons(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.clanId) params.set('clanId', query.clanId)
    if (query.isLiving) params.set('isLiving', query.isLiving)
    if (query.privacyLevel) params.set('privacyLevel', query.privacyLevel)
    if (query.verificationStatus) params.set('verificationStatus', query.verificationStatus)
    if (query.gender) params.set('gender', query.gender)
    if (query.hasSource) params.set('hasSource', query.hasSource)

    const result = await apiClient.get<
      PagedResult<AdminGenealogyPersonView>,
      PagedResult<AdminGenealogyPersonView>
    >(`/admin/genealogy-persons?${params.toString()}`)
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载族谱人物失败'))
  } finally {
    loading.value = false
  }
}

async function loadClans(): Promise<void> {
  try {
    const result = await apiClient.get<PagedResult<AdminClanView>, PagedResult<AdminClanView>>(
      '/admin/clans?page=1&pageSize=100',
    )
    clanOptions.value = result.items
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载家族选项失败'))
  }
}

function applyFilters(): void {
  query.page = 1
  void loadPersons()
}

function resetForm(): void {
  form.clanId = ''
  form.name = ''
  form.gender = 'UNKNOWN'
  form.birthYear = undefined
  form.deathYear = undefined
  form.isLiving = false
  form.generationNo = undefined
  form.privacyLevel = 'PRIVATE'
  form.verificationStatus = 'UNVERIFIED'
  form.source = ''
  form.nativePlace = ''
  form.biography = ''
}

function openCreate(): void {
  editingId.value = null
  resetForm()
  formVisible.value = true
}

function openEdit(row: AdminGenealogyPersonView): void {
  editingId.value = row.id
  form.clanId = row.clanId
  form.name = row.name
  form.gender = row.gender
  form.birthYear = row.birthYear ?? undefined
  form.deathYear = row.deathYear ?? undefined
  form.isLiving = row.isLiving
  form.generationNo = row.generationNo ?? undefined
  form.privacyLevel = row.privacyLevel
  form.verificationStatus = row.verificationStatus
  form.source = row.source ?? ''
  form.nativePlace = row.nativePlace ?? ''
  form.biography = row.biography ?? ''
  formVisible.value = true
}

async function submitForm(): Promise<void> {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  if (form.isLiving && form.privacyLevel === 'PUBLIC') {
    ElMessage.warning('在世人物不得公开，请选择私密或仅成员可见')
    return
  }
  if (form.verificationStatus === 'VERIFIED' && !form.source.trim()) {
    ElMessage.warning('标记已核实必须填写资料来源')
    return
  }

  formSaving.value = true
  try {
    const payload = {
      name: form.name,
      gender: form.gender,
      birthYear: form.birthYear,
      deathYear: form.deathYear,
      isLiving: form.isLiving,
      generationNo: form.generationNo,
      privacyLevel: form.privacyLevel,
      verificationStatus: form.verificationStatus,
      source: form.source,
      nativePlace: form.nativePlace,
      biography: form.biography,
    }
    if (editingId.value) {
      await apiClient.put<AdminGenealogyPersonDetail, AdminGenealogyPersonDetail>(
        `/admin/genealogy-persons/${editingId.value}`,
        payload as UpdateAdminGenealogyPersonRequest,
      )
      ElMessage.success('人物已更新')
    } else {
      await apiClient.post<AdminGenealogyPersonDetail, AdminGenealogyPersonDetail>(
        '/admin/genealogy-persons',
        { ...payload, clanId: form.clanId } as CreateAdminGenealogyPersonRequest,
      )
      ElMessage.success('人物已创建')
    }
    formVisible.value = false
    await loadPersons()
  } catch (error) {
    ElMessage.error(errorMessage(error, '保存人物失败'))
  } finally {
    formSaving.value = false
  }
}

async function openDetail(row: AdminGenealogyPersonView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminGenealogyPersonDetail, AdminGenealogyPersonDetail>(
      `/admin/genealogy-persons/${row.id}`,
    )
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载人物详情失败'))
  }
}

async function deletePerson(row: AdminGenealogyPersonView): Promise<void> {
  try {
    await ElMessageBox.confirm(
      `确认删除人物「${row.name}」？删除后族谱前台不再展示该人物。`,
      '删除确认',
      { confirmButtonText: '确认删除', cancelButtonText: '取消', type: 'warning' },
    )
  } catch {
    ElMessage.info('已取消删除')
    return
  }
  try {
    await apiClient.delete(`/admin/genealogy-persons/${row.id}`)
    ElMessage.success('人物已删除')
    await loadPersons()
  } catch (error) {
    ElMessage.error(errorMessage(error, '删除人物失败'))
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadPersons(),
)

onMounted(() => {
  void Promise.all([loadPersons(), loadClans()])
})
</script>

<template>
  <div>
    <PageHeader
      title="族谱人物管理"
      description="在世人物强制私密，核实状态必须有来源；列表按家族数据范围过滤"
    >
      <template #actions>
        <el-button type="primary" @click="openCreate">新建人物</el-button>
      </template>
    </PageHeader>

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-48">
          <label class="mb-1 block text-xs text-ink-faint" for="person-keyword">关键词</label>
          <el-input
            id="person-keyword"
            v-model="query.keyword"
            placeholder="姓名 / 简介 / 籍贯"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-40">
          <label class="mb-1 block text-xs text-ink-faint" for="person-clan">家族</label>
          <el-select
            id="person-clan"
            v-model="query.clanId"
            placeholder="全部家族"
            clearable
            filterable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="clan in clanOptions"
              :key="clan.id"
              :label="clan.name"
              :value="clan.id"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-28">
          <label class="mb-1 block text-xs text-ink-faint" for="person-living">在世</label>
          <el-select
            id="person-living"
            v-model="query.isLiving"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="option in BOOLEAN_OPTIONS"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-36">
          <label class="mb-1 block text-xs text-ink-faint" for="person-privacy">隐私</label>
          <el-select
            id="person-privacy"
            v-model="query.privacyLevel"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="option in PRIVACY_OPTIONS"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-36">
          <label class="mb-1 block text-xs text-ink-faint" for="person-verify">核实</label>
          <el-select
            id="person-verify"
            v-model="query.verificationStatus"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="option in VERIFICATION_OPTIONS"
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
          <el-table-column prop="name" label="姓名" width="110" />
          <el-table-column label="家族 / 支系" min-width="180">
            <template #default="{ row }: { row: AdminGenealogyPersonView }">
              {{ row.clanName ?? '—' }} / {{ row.branchName ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="性别 / 世代" width="110">
            <template #default="{ row }: { row: AdminGenealogyPersonView }">
              {{ genderLabel(row.gender) }} / {{ row.generationNo ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="生卒 / 在世" width="140">
            <template #default="{ row }: { row: AdminGenealogyPersonView }">
              {{ row.birthYear ?? '—' }} - {{ row.deathYear ?? '—' }}
              <el-tag v-if="row.isLiving" type="warning" size="small">在世</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="隐私" width="110">
            <template #default="{ row }: { row: AdminGenealogyPersonView }">
              {{ privacyLabel(row.privacyLevel) }}
            </template>
          </el-table-column>
          <el-table-column label="核实" width="100">
            <template #default="{ row }: { row: AdminGenealogyPersonView }">
              <StatusTag :status="row.verificationStatus" />
            </template>
          </el-table-column>
          <el-table-column label="来源" min-width="150">
            <template #default="{ row }: { row: AdminGenealogyPersonView }">
              <span v-if="row.source" class="text-ink-soft">{{ row.source }}</span>
              <el-tag v-else type="warning" size="small">未标注</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="关系数" width="80">
            <template #default="{ row }: { row: AdminGenealogyPersonView }">
              {{ row.relationCount }}
            </template>
          </el-table-column>
          <el-table-column label="操作" width="170" fixed="right">
            <template #default="{ row }: { row: AdminGenealogyPersonView }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
              <el-button link type="danger" @click="deletePerson(row)">删除</el-button>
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
      :title="editingId ? `编辑人物 · ${form.name}` : '新建人物'"
      width="min(760px, 94vw)"
    >
      <el-form ref="formRef" :model="form" :rules="formRules" label-position="top">
        <div class="grid grid-cols-2 gap-4">
          <el-form-item label="所属家族" prop="clanId">
            <el-select
              v-model="form.clanId"
              placeholder="选择家族"
              filterable
              :disabled="Boolean(editingId)"
              class="w-full"
            >
              <el-option
                v-for="clan in clanOptions"
                :key="clan.id"
                :label="clan.name"
                :value="clan.id"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="姓名" prop="name">
            <el-input v-model="form.name" />
          </el-form-item>
          <el-form-item label="性别">
            <el-select v-model="form.gender" class="w-full">
              <el-option
                v-for="option in GENDER_OPTIONS"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="世代">
            <el-input-number v-model="form.generationNo" :min="1" :max="100" class="w-full" />
          </el-form-item>
          <el-form-item label="出生年">
            <el-input-number v-model="form.birthYear" :min="1000" :max="2100" class="w-full" />
          </el-form-item>
          <el-form-item label="逝世年">
            <el-input-number v-model="form.deathYear" :min="1000" :max="2100" class="w-full" />
          </el-form-item>
          <el-form-item label="是否在世">
            <el-switch v-model="form.isLiving" />
          </el-form-item>
          <el-form-item label="隐私级别">
            <el-select v-model="form.privacyLevel" class="w-full">
              <el-option
                v-for="option in PRIVACY_OPTIONS"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="核实状态">
            <el-select v-model="form.verificationStatus" class="w-full">
              <el-option
                v-for="option in VERIFICATION_OPTIONS"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="籍贯">
            <el-input v-model="form.nativePlace" />
          </el-form-item>
        </div>
        <el-form-item label="资料来源">
          <el-input v-model="form.source" placeholder="标记已核实时必填" />
        </el-form-item>
        <el-alert
          type="warning"
          :closable="false"
          title="在世人物不得设为公开；核实状态必须有资料来源"
          class="mb-4"
        />
        <el-form-item label="生平简介">
          <el-input v-model="form.biography" type="textarea" :rows="4" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="formSaving" @click="submitForm">保存</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="detailVisible" title="人物详情" size="min(560px, 94vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">姓名</dt>
            <dd>{{ detail.name }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">家族 / 支系</dt>
            <dd>{{ detail.clanName ?? '—' }} / {{ detail.branchName ?? '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">隐私 / 核实</dt>
            <dd>
              {{ privacyLabel(detail.privacyLevel) }} /
              <StatusTag :status="detail.verificationStatus" />
            </dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">在世 / 关系数</dt>
            <dd>{{ detail.isLiving ? '是' : '否' }} / {{ detail.relationCount }}</dd>
          </div>
          <div v-if="detail.source" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">资料来源</dt>
            <dd>{{ detail.source }}</dd>
          </div>
          <div v-if="detail.biography" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">生平简介</dt>
            <dd class="whitespace-pre-wrap">{{ detail.biography }}</dd>
          </div>
        </dl>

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
          </li>
          <li v-if="!detail.auditLogs.length" class="text-ink-faint">暂无审计记录</li>
        </ul>
      </template>
    </el-drawer>
  </div>
</template>
