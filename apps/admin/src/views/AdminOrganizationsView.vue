<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  ApiError,
  type AdminOrganizationDetail,
  type AdminOrganizationTreeNode,
  type AdminOrganizationView,
  type CreateAdminOrganizationRequest,
  type PagedResult,
  type SurnameView,
  type UpdateAdminOrganizationRequest,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'

interface OrganizationQuery {
  page: number
  pageSize: number
  keyword?: string
  orgType?: string
  status?: string
  province?: string
  surnameId?: string
  hasParent?: 'true' | 'false'
}

const query = reactive<OrganizationQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminOrganizationView[]>([])
const treeData = ref<AdminOrganizationTreeNode[]>([])
const total = ref(0)
const loading = ref(false)
const viewMode = ref<'list' | 'tree'>('list')
const surnameOptions = ref<SurnameView[]>([])
const parentOptions = ref<AdminOrganizationView[]>([])

const formVisible = ref(false)
const formSaving = ref(false)
const formRef = ref<FormInstance>()
const editingId = ref<string | null>(null)
const form = reactive({
  name: '',
  orgType: 'BRANCH',
  parentId: '',
  surnameId: '',
  province: '',
  city: '',
  county: '',
  leaderName: '',
  contactPhone: '',
  introduction: '',
  status: 'ACTIVE',
})

const detailVisible = ref(false)
const detail = ref<AdminOrganizationDetail | null>(null)

const ORG_TYPE_OPTIONS = [
  { value: 'NATIONAL', label: '全国总会' },
  { value: 'PROVINCIAL', label: '省级分会' },
  { value: 'CITY', label: '市级分会' },
  { value: 'COUNTY', label: '县级分会' },
  { value: 'BRANCH', label: '分支组织' },
] as const

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: '启用' },
  { value: 'PENDING', label: '待审核' },
  { value: 'HIDDEN', label: '隐藏' },
] as const

const HAS_PARENT_OPTIONS = [
  { value: 'true', label: '下属组织' },
  { value: 'false', label: '根组织' },
] as const

const availableParents = computed(() =>
  parentOptions.value.filter((item) => item.id !== editingId.value),
)

const formRules: FormRules = {
  name: [{ required: true, message: '请输入组织名称', trigger: 'blur' }],
  orgType: [{ required: true, message: '请选择组织类型', trigger: 'change' }],
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '—'
}

function orgTypeLabel(value: string): string {
  return ORG_TYPE_OPTIONS.find((item) => item.value === value)?.label ?? value
}

function region(org: {
  province: string | null
  city: string | null
  county: string | null
}): string {
  return [org.province, org.city, org.county].filter(Boolean).join(' / ') || '—'
}

async function loadOrganizations(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.orgType) params.set('orgType', query.orgType)
    if (query.status) params.set('status', query.status)
    if (query.province) params.set('province', query.province)
    if (query.surnameId) params.set('surnameId', query.surnameId)
    if (query.hasParent) params.set('hasParent', query.hasParent)

    const result = await apiClient.get<
      PagedResult<AdminOrganizationView>,
      PagedResult<AdminOrganizationView>
    >(`/admin/organizations?${params.toString()}`)
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载组织列表失败'))
  } finally {
    loading.value = false
  }
}

async function loadTree(): Promise<void> {
  try {
    treeData.value = await apiClient.get<AdminOrganizationTreeNode[], AdminOrganizationTreeNode[]>(
      '/admin/organizations/tree',
    )
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载组织树失败'))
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

async function loadParentOptions(): Promise<void> {
  try {
    const result = await apiClient.get<
      PagedResult<AdminOrganizationView>,
      PagedResult<AdminOrganizationView>
    >('/admin/organizations?page=1&pageSize=100')
    parentOptions.value = result.items
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载上级组织失败'))
  }
}

function applyFilters(): void {
  query.page = 1
  void loadOrganizations()
}

function resetForm(): void {
  form.name = ''
  form.orgType = 'BRANCH'
  form.parentId = ''
  form.surnameId = ''
  form.province = ''
  form.city = ''
  form.county = ''
  form.leaderName = ''
  form.contactPhone = ''
  form.introduction = ''
  form.status = 'ACTIVE'
}

async function openCreate(): Promise<void> {
  editingId.value = null
  resetForm()
  formVisible.value = true
  await loadParentOptions()
}

async function openEdit(row: AdminOrganizationView): Promise<void> {
  editingId.value = row.id
  form.name = row.name
  form.orgType = row.orgType
  form.parentId = row.parentId ?? ''
  form.surnameId = row.surnameId ?? ''
  form.province = row.province ?? ''
  form.city = row.city ?? ''
  form.county = row.county ?? ''
  form.leaderName = row.leaderName ?? ''
  form.contactPhone = ''
  form.introduction = row.introduction ?? ''
  form.status = row.status
  formVisible.value = true
  await loadParentOptions()
}

async function submitForm(): Promise<void> {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  formSaving.value = true
  try {
    const payload = {
      name: form.name,
      orgType: form.orgType,
      parentId: form.parentId || null,
      surnameId: form.surnameId || undefined,
      province: form.province,
      city: form.city,
      county: form.county,
      leaderName: form.leaderName,
      contactPhone: form.contactPhone,
      introduction: form.introduction,
      status: form.status,
    }
    if (editingId.value) {
      await apiClient.put<AdminOrganizationDetail, AdminOrganizationDetail>(
        `/admin/organizations/${editingId.value}`,
        payload as UpdateAdminOrganizationRequest,
      )
      ElMessage.success('组织已更新')
    } else {
      await apiClient.post<AdminOrganizationDetail, AdminOrganizationDetail>(
        '/admin/organizations',
        payload as CreateAdminOrganizationRequest,
      )
      ElMessage.success('组织已创建')
    }
    formVisible.value = false
    await Promise.all([loadOrganizations(), loadTree()])
  } catch (error) {
    ElMessage.error(errorMessage(error, '保存组织失败'))
  } finally {
    formSaving.value = false
  }
}

async function openDetail(row: AdminOrganizationView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminOrganizationDetail, AdminOrganizationDetail>(
      `/admin/organizations/${row.id}`,
    )
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载组织详情失败'))
  }
}

async function deleteOrganization(row: AdminOrganizationView): Promise<void> {
  try {
    await ElMessageBox.confirm(
      `确认删除组织「${row.name}」？存在下属组织或成员时不可删除。`,
      '删除确认',
      { confirmButtonText: '确认删除', cancelButtonText: '取消', type: 'warning' },
    )
  } catch {
    ElMessage.info('已取消删除')
    return
  }
  try {
    await apiClient.delete(`/admin/organizations/${row.id}`)
    ElMessage.success('组织已删除')
    await Promise.all([loadOrganizations(), loadTree(), loadParentOptions()])
  } catch (error) {
    ElMessage.error(errorMessage(error, '删除组织失败'))
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadOrganizations(),
)

onMounted(() => {
  void Promise.all([loadOrganizations(), loadTree(), loadSurnames(), loadParentOptions()])
})
</script>

<template>
  <div>
    <PageHeader
      title="宗亲组织管理"
      description="组织层级、地区与状态维护；联系电话哈希存储，列表按数据范围过滤"
    >
      <template #actions>
        <el-button type="primary" @click="openCreate">新建组织</el-button>
      </template>
    </PageHeader>

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-48">
          <label class="mb-1 block text-xs text-ink-faint" for="org-keyword">关键词</label>
          <el-input
            id="org-keyword"
            v-model="query.keyword"
            placeholder="组织 / 负责人 / 简介"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-36">
          <label class="mb-1 block text-xs text-ink-faint" for="org-type">类型</label>
          <el-select
            id="org-type"
            v-model="query.orgType"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="option in ORG_TYPE_OPTIONS"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="org-status">状态</label>
          <el-select
            id="org-status"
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
          <label class="mb-1 block text-xs text-ink-faint" for="org-parent">层级</label>
          <el-select
            id="org-parent"
            v-model="query.hasParent"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="option in HAS_PARENT_OPTIONS"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-36">
          <label class="mb-1 block text-xs text-ink-faint" for="org-province">省份</label>
          <el-input
            id="org-province"
            v-model="query.province"
            placeholder="如：广东省"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-36">
          <label class="mb-1 block text-xs text-ink-faint" for="org-surname">姓氏</label>
          <el-select
            id="org-surname"
            v-model="query.surnameId"
            placeholder="全部"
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
        <el-radio-group v-model="viewMode" @change="viewMode === 'tree' ? loadTree() : undefined">
          <el-radio-button value="list">列表</el-radio-button>
          <el-radio-button value="tree">树形</el-radio-button>
        </el-radio-group>
        <el-button type="primary" @click="applyFilters">查询</el-button>
      </div>

      <template v-if="viewMode === 'list'">
        <div class="table-scroll">
          <el-table v-loading="loading" :data="items" row-key="id" stripe>
            <el-table-column prop="name" label="组织名称" min-width="170" />
            <el-table-column label="类型" width="110">
              <template #default="{ row }: { row: AdminOrganizationView }">
                {{ orgTypeLabel(row.orgType) }}
              </template>
            </el-table-column>
            <el-table-column label="上级组织" min-width="130">
              <template #default="{ row }: { row: AdminOrganizationView }">
                {{ row.parentName ?? '根组织' }}
              </template>
            </el-table-column>
            <el-table-column label="地区 / 姓氏" min-width="180">
              <template #default="{ row }: { row: AdminOrganizationView }">
                {{ region(row) }} / {{ row.surnameName ?? '—' }}
              </template>
            </el-table-column>
            <el-table-column label="负责人" min-width="120">
              <template #default="{ row }: { row: AdminOrganizationView }">
                {{ row.leaderName ?? row.leaderUsername ?? '—' }}
              </template>
            </el-table-column>
            <el-table-column label="状态" width="90">
              <template #default="{ row }: { row: AdminOrganizationView }">
                <StatusTag :status="row.status" />
              </template>
            </el-table-column>
            <el-table-column label="员/子/公告" width="120">
              <template #default="{ row }: { row: AdminOrganizationView }">
                {{ row.memberCount }} / {{ row.childCount }} / {{ row.announcementCount }}
              </template>
            </el-table-column>
            <el-table-column label="操作" width="190" fixed="right">
              <template #default="{ row }: { row: AdminOrganizationView }">
                <el-button link type="primary" @click="openDetail(row)">详情</el-button>
                <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
                <el-button link type="danger" @click="deleteOrganization(row)">删除</el-button>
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
      </template>

      <template v-else>
        <el-table :data="treeData" row-key="id" :tree-props="{ children: 'children' }" stripe>
          <el-table-column prop="name" label="组织名称" min-width="200" />
          <el-table-column label="类型" width="110">
            <template #default="{ row }: { row: AdminOrganizationTreeNode }">
              {{ orgTypeLabel(row.orgType) }}
            </template>
          </el-table-column>
          <el-table-column label="地区" min-width="170">
            <template #default="{ row }: { row: AdminOrganizationTreeNode }">
              {{ region(row) }}
            </template>
          </el-table-column>
          <el-table-column label="状态" width="90">
            <template #default="{ row }: { row: AdminOrganizationTreeNode }">
              <StatusTag :status="row.status" />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="190" fixed="right">
            <template #default="{ row }: { row: AdminOrganizationTreeNode }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
              <el-button link type="danger" @click="deleteOrganization(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </template>
    </div>

    <el-dialog
      v-model="formVisible"
      :title="editingId ? `编辑组织 · ${form.name}` : '新建组织'"
      width="min(760px, 94vw)"
    >
      <el-form ref="formRef" :model="form" :rules="formRules" label-position="top">
        <div class="grid grid-cols-2 gap-4">
          <el-form-item label="组织名称" prop="name">
            <el-input v-model="form.name" />
          </el-form-item>
          <el-form-item label="组织类型" prop="orgType">
            <el-select v-model="form.orgType" class="w-full">
              <el-option
                v-for="option in ORG_TYPE_OPTIONS"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="上级组织">
            <el-select v-model="form.parentId" placeholder="根组织" clearable class="w-full">
              <el-option
                v-for="org in availableParents"
                :key="org.id"
                :label="org.name"
                :value="org.id"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="关联姓氏">
            <el-select
              v-model="form.surnameId"
              placeholder="不限"
              clearable
              filterable
              class="w-full"
            >
              <el-option
                v-for="surname in surnameOptions"
                :key="surname.id"
                :label="surname.name"
                :value="surname.id"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="省份">
            <el-input v-model="form.province" />
          </el-form-item>
          <el-form-item label="城市">
            <el-input v-model="form.city" />
          </el-form-item>
          <el-form-item label="区县">
            <el-input v-model="form.county" />
          </el-form-item>
          <el-form-item label="负责人姓名">
            <el-input v-model="form.leaderName" />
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
          <el-form-item label="联系电话">
            <el-input v-model="form.contactPhone" placeholder="提交后仅存哈希，不明文展示" />
          </el-form-item>
        </div>
        <el-form-item label="组织介绍">
          <el-input v-model="form.introduction" type="textarea" :rows="4" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="formSaving" @click="submitForm">保存</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="detailVisible" title="组织详情" size="min(560px, 94vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">组织</dt>
            <dd>{{ detail.name }}（{{ orgTypeLabel(detail.orgType) }}）</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">上级组织</dt>
            <dd>{{ detail.parentName ?? '根组织' }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">地区 / 姓氏</dt>
            <dd>{{ region(detail) }} / {{ detail.surnameName ?? '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">负责人</dt>
            <dd>{{ detail.leaderName ?? detail.leaderUsername ?? '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">员/子/公告</dt>
            <dd>
              {{ detail.memberCount }} / {{ detail.childCount }} / {{ detail.announcementCount }}
            </dd>
          </div>
          <div v-if="detail.introduction" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">组织介绍</dt>
            <dd class="whitespace-pre-wrap">{{ detail.introduction }}</dd>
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
