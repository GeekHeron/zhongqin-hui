<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  ApiError,
  type AdminClanBranchDetail,
  type AdminClanBranchTreeNode,
  type AdminClanBranchView,
  type AdminClanView,
  type CreateAdminClanBranchRequest,
  type PagedResult,
  type UpdateAdminClanBranchRequest,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'

interface BranchQuery {
  page: number
  pageSize: number
  keyword?: string
  clanId?: string
  hasParent?: 'true' | 'false'
}

const query = reactive<BranchQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminClanBranchView[]>([])
const treeData = ref<AdminClanBranchTreeNode[]>([])
const total = ref(0)
const loading = ref(false)
const viewMode = ref<'list' | 'tree'>('list')
const clanOptions = ref<AdminClanView[]>([])
const parentOptions = ref<AdminClanBranchView[]>([])

const formVisible = ref(false)
const formSaving = ref(false)
const formRef = ref<FormInstance>()
const editingId = ref<string | null>(null)
const form = reactive({
  clanId: '',
  parentId: '',
  name: '',
  generationStart: undefined as number | undefined,
  description: '',
  sortOrder: 0,
})

const detailVisible = ref(false)
const detail = ref<AdminClanBranchDetail | null>(null)

const HAS_PARENT_OPTIONS = [
  { value: 'true', label: '子支系' },
  { value: 'false', label: '根支系' },
] as const

const availableParents = computed(() =>
  parentOptions.value.filter((item) => item.id !== editingId.value),
)

const formRules: FormRules = {
  name: [{ required: true, message: '请输入支系名称', trigger: 'blur' }],
  clanId: [{ required: true, message: '请选择家族', trigger: 'change' }],
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '—'
}

async function loadBranches(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.clanId) params.set('clanId', query.clanId)
    if (query.hasParent) params.set('hasParent', query.hasParent)

    const result = await apiClient.get<
      PagedResult<AdminClanBranchView>,
      PagedResult<AdminClanBranchView>
    >(`/admin/clan-branches?${params.toString()}`)
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载支系列表失败'))
  } finally {
    loading.value = false
  }
}

async function loadTree(): Promise<void> {
  if (!query.clanId) {
    treeData.value = []
    return
  }
  try {
    treeData.value = await apiClient.get<AdminClanBranchTreeNode[], AdminClanBranchTreeNode[]>(
      `/admin/clan-branches/tree?clanId=${query.clanId}`,
    )
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载支系树失败'))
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

async function loadParentOptions(): Promise<void> {
  if (!form.clanId) {
    parentOptions.value = []
    return
  }
  try {
    const result = await apiClient.get<
      PagedResult<AdminClanBranchView>,
      PagedResult<AdminClanBranchView>
    >(`/admin/clan-branches?clanId=${form.clanId}&page=1&pageSize=100`)
    parentOptions.value = result.items
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载上级支系失败'))
  }
}

function applyFilters(): void {
  query.page = 1
  void loadBranches()
  if (viewMode.value === 'tree') void loadTree()
}

function resetForm(): void {
  form.clanId = ''
  form.parentId = ''
  form.name = ''
  form.generationStart = undefined
  form.description = ''
  form.sortOrder = 0
}

async function openCreate(): Promise<void> {
  editingId.value = null
  resetForm()
  if (query.clanId) form.clanId = query.clanId
  formVisible.value = true
  await loadParentOptions()
}

async function openEdit(row: AdminClanBranchView): Promise<void> {
  editingId.value = row.id
  form.clanId = row.clanId
  form.parentId = row.parentId ?? ''
  form.name = row.name
  form.generationStart = row.generationStart ?? undefined
  form.description = row.description ?? ''
  form.sortOrder = row.sortOrder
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
      parentId: form.parentId || null,
      name: form.name,
      generationStart: form.generationStart ?? null,
      description: form.description,
      sortOrder: form.sortOrder,
    }
    if (editingId.value) {
      await apiClient.put<AdminClanBranchDetail, AdminClanBranchDetail>(
        `/admin/clan-branches/${editingId.value}`,
        payload as UpdateAdminClanBranchRequest,
      )
      ElMessage.success('支系已更新')
    } else {
      await apiClient.post<AdminClanBranchDetail, AdminClanBranchDetail>('/admin/clan-branches', {
        ...payload,
        clanId: form.clanId,
      } as CreateAdminClanBranchRequest)
      ElMessage.success('支系已创建')
    }
    formVisible.value = false
    await Promise.all([loadBranches(), loadTree()])
  } catch (error) {
    ElMessage.error(errorMessage(error, '保存支系失败'))
  } finally {
    formSaving.value = false
  }
}

async function openDetail(row: AdminClanBranchView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminClanBranchDetail, AdminClanBranchDetail>(
      `/admin/clan-branches/${row.id}`,
    )
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载支系详情失败'))
  }
}

async function deleteBranch(row: AdminClanBranchView): Promise<void> {
  try {
    await ElMessageBox.confirm(
      `确认删除支系「${row.name}」？存在子支系、成员或族谱人物时不可删除。`,
      '删除确认',
      { confirmButtonText: '确认删除', cancelButtonText: '取消', type: 'warning' },
    )
  } catch {
    ElMessage.info('已取消删除')
    return
  }
  try {
    await apiClient.delete(`/admin/clan-branches/${row.id}`)
    ElMessage.success('支系已删除')
    await Promise.all([loadBranches(), loadTree(), loadParentOptions()])
  } catch (error) {
    ElMessage.error(errorMessage(error, '删除支系失败'))
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadBranches(),
)

watch(
  () => query.clanId,
  () => void loadTree(),
)

watch(
  () => form.clanId,
  () => {
    if (formVisible.value) void loadParentOptions()
  },
)

onMounted(() => {
  void Promise.all([loadBranches(), loadTree(), loadClans()])
})
</script>

<template>
  <div>
    <PageHeader
      title="支系管理"
      description="家族分支层级维护；禁止跨家族挂载父级与父子循环，列表按家族数据范围过滤"
    >
      <template #actions>
        <el-button type="primary" @click="openCreate">新建支系</el-button>
      </template>
    </PageHeader>

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-56">
          <label class="mb-1 block text-xs text-ink-faint" for="branch-keyword">关键词</label>
          <el-input
            id="branch-keyword"
            v-model="query.keyword"
            placeholder="支系名称 / 说明"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-40">
          <label class="mb-1 block text-xs text-ink-faint" for="branch-clan">家族</label>
          <el-select
            id="branch-clan"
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
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="branch-parent">层级</label>
          <el-select
            id="branch-parent"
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
        <el-radio-group v-model="viewMode" @change="viewMode === 'tree' ? loadTree() : undefined">
          <el-radio-button value="list">列表</el-radio-button>
          <el-radio-button value="tree">树形</el-radio-button>
        </el-radio-group>
        <el-button type="primary" @click="applyFilters">查询</el-button>
      </div>

      <template v-if="viewMode === 'list'">
        <div class="table-scroll">
          <el-table v-loading="loading" :data="items" row-key="id" stripe>
            <el-table-column prop="name" label="支系名称" min-width="160" />
            <el-table-column label="家族" min-width="130">
              <template #default="{ row }: { row: AdminClanBranchView }">
                {{ row.clanName ?? '—' }}
              </template>
            </el-table-column>
            <el-table-column label="上级支系" min-width="140">
              <template #default="{ row }: { row: AdminClanBranchView }">
                {{ row.parentName ?? '根支系' }}
              </template>
            </el-table-column>
            <el-table-column label="起始世代" width="100">
              <template #default="{ row }: { row: AdminClanBranchView }">
                {{ row.generationStart ?? '—' }}
              </template>
            </el-table-column>
            <el-table-column label="排序" width="80">
              <template #default="{ row }: { row: AdminClanBranchView }">
                {{ row.sortOrder }}
              </template>
            </el-table-column>
            <el-table-column label="子/员/人" width="110">
              <template #default="{ row }: { row: AdminClanBranchView }">
                {{ row.childCount }} / {{ row.memberCount }} / {{ row.personCount }}
              </template>
            </el-table-column>
            <el-table-column label="操作" width="190" fixed="right">
              <template #default="{ row }: { row: AdminClanBranchView }">
                <el-button link type="primary" @click="openDetail(row)">详情</el-button>
                <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
                <el-button link type="danger" @click="deleteBranch(row)">删除</el-button>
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
        <el-alert
          v-if="!query.clanId"
          type="info"
          :closable="false"
          title="请先选择家族以查看支系树"
          class="mb-4"
        />
        <el-table
          v-else
          :data="treeData"
          row-key="id"
          :tree-props="{ children: 'children' }"
          stripe
        >
          <el-table-column prop="name" label="支系名称" min-width="200" />
          <el-table-column label="起始世代" width="110">
            <template #default="{ row }: { row: AdminClanBranchTreeNode }">
              {{ row.generationStart ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="排序" width="90">
            <template #default="{ row }: { row: AdminClanBranchTreeNode }">
              {{ row.sortOrder }}
            </template>
          </el-table-column>
          <el-table-column label="子/员/人" width="120">
            <template #default="{ row }: { row: AdminClanBranchTreeNode }">
              {{ row.childCount }} / {{ row.memberCount }} / {{ row.personCount }}
            </template>
          </el-table-column>
          <el-table-column label="操作" width="190" fixed="right">
            <template #default="{ row }: { row: AdminClanBranchTreeNode }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
              <el-button link type="danger" @click="deleteBranch(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </template>
    </div>

    <el-dialog
      v-model="formVisible"
      :title="editingId ? `编辑支系 · ${form.name}` : '新建支系'"
      width="min(620px, 94vw)"
    >
      <el-form ref="formRef" :model="form" :rules="formRules" label-position="top">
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
        <el-form-item label="上级支系">
          <el-select v-model="form.parentId" placeholder="根支系" clearable class="w-full">
            <el-option
              v-for="branch in availableParents"
              :key="branch.id"
              :label="`${branch.clanName ?? ''} / ${branch.name}`"
              :value="branch.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="支系名称" prop="name">
          <el-input v-model="form.name" />
        </el-form-item>
        <div class="grid grid-cols-2 gap-4">
          <el-form-item label="起始世代">
            <el-input-number v-model="form.generationStart" :min="1" :max="100" class="w-full" />
          </el-form-item>
          <el-form-item label="排序值">
            <el-input-number v-model="form.sortOrder" :min="0" :max="9999" class="w-full" />
          </el-form-item>
        </div>
        <el-form-item label="支系说明">
          <el-input v-model="form.description" type="textarea" :rows="4" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="formSaving" @click="submitForm">保存</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="detailVisible" title="支系详情" size="min(520px, 94vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">支系名称</dt>
            <dd>{{ detail.name }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">家族 / 上级</dt>
            <dd>{{ detail.clanName ?? '—' }} / {{ detail.parentName ?? '根支系' }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">起始世代 / 排序</dt>
            <dd>{{ detail.generationStart ?? '—' }} / {{ detail.sortOrder }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">子/员/人</dt>
            <dd>{{ detail.childCount }} / {{ detail.memberCount }} / {{ detail.personCount }}</dd>
          </div>
          <div v-if="detail.description" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">支系说明</dt>
            <dd class="whitespace-pre-wrap">{{ detail.description }}</dd>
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
