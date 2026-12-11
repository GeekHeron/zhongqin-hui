<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ApiError,
  type AdminNavigationDetail,
  type AdminNavigationTreeNode,
  type AdminNavigationView,
  type PagedResult,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'

interface NavigationQuery {
  page: number
  pageSize: number
  keyword?: string
  position?: string
  status?: string
}

interface NavigationForm {
  title: string
  url: string
  parentId: string
  position: string
  isExternal: boolean
  sortOrder: number
  status: string
}

const query = reactive<NavigationQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminNavigationView[]>([])
const treeItems = ref<AdminNavigationTreeNode[]>([])
const total = ref(0)
const loading = ref(false)
const viewMode = ref<'list' | 'tree'>('list')
const treePosition = ref('')

const detailVisible = ref(false)
const detail = ref<AdminNavigationDetail | null>(null)

const formVisible = ref(false)
const editingId = ref<string | null>(null)
const saving = ref(false)
const form = reactive<NavigationForm>({
  title: '',
  url: '',
  parentId: '',
  position: 'HEADER',
  isExternal: false,
  sortOrder: 0,
  status: 'ACTIVE',
})

const POSITION_LABELS: Record<string, string> = {
  HEADER: '顶部导航',
  FOOTER: '底部导航',
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '—'
}

async function loadItems(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.position) params.set('position', query.position)
    if (query.status) params.set('status', query.status)
    const result = await apiClient.get<
      PagedResult<AdminNavigationView>,
      PagedResult<AdminNavigationView>
    >(`/admin/navigation?${params.toString()}`)
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载导航列表失败'))
  } finally {
    loading.value = false
  }
}

async function loadTree(): Promise<void> {
  try {
    const suffix = treePosition.value ? `?position=${treePosition.value}` : ''
    treeItems.value = await apiClient.get<AdminNavigationTreeNode[], AdminNavigationTreeNode[]>(
      `/admin/navigation/tree${suffix}`,
    )
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载导航树失败'))
  }
}

function applyFilters(): void {
  query.page = 1
  void loadItems()
}

async function openDetail(row: AdminNavigationView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminNavigationDetail, AdminNavigationDetail>(
      `/admin/navigation/${row.id}`,
    )
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载导航详情失败'))
  }
}

function resetForm(): void {
  editingId.value = null
  form.title = ''
  form.url = ''
  form.parentId = ''
  form.position = 'HEADER'
  form.isExternal = false
  form.sortOrder = 0
  form.status = 'ACTIVE'
}

function openCreate(parent?: AdminNavigationView): void {
  resetForm()
  if (parent) {
    form.parentId = parent.id
    form.position = parent.position
  }
  formVisible.value = true
}

async function openEdit(row: AdminNavigationView): Promise<void> {
  try {
    const data = await apiClient.get<AdminNavigationDetail, AdminNavigationDetail>(
      `/admin/navigation/${row.id}`,
    )
    editingId.value = data.id
    form.title = data.title
    form.url = data.url
    form.parentId = data.parentId ?? ''
    form.position = data.position
    form.isExternal = data.isExternal
    form.sortOrder = data.sortOrder
    form.status = data.status
    formVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载导航数据失败'))
  }
}

async function submitForm(): Promise<void> {
  if (!form.title.trim() || !form.url.trim()) {
    ElMessage.warning('请填写标题和链接')
    return
  }
  saving.value = true
  try {
    const payload = {
      title: form.title.trim(),
      url: form.url.trim(),
      parentId: form.parentId || undefined,
      position: form.position,
      isExternal: form.isExternal,
      sortOrder: form.sortOrder,
      status: form.status,
    }
    if (editingId.value) {
      await apiClient.put(`/admin/navigation/${editingId.value}`, {
        ...payload,
        parentId: form.parentId || null,
      })
      ElMessage.success('导航已更新')
    } else {
      await apiClient.post('/admin/navigation', payload)
      ElMessage.success('导航已创建')
    }
    formVisible.value = false
    await Promise.all([loadItems(), loadTree()])
  } catch (error) {
    ElMessage.error(errorMessage(error, '保存导航失败'))
  } finally {
    saving.value = false
  }
}

async function setStatus(row: AdminNavigationView, activate: boolean): Promise<void> {
  const label = activate ? '启用' : '停用'
  try {
    await ElMessageBox.confirm(`确认${label}「${row.title}」？`, '操作确认', {
      confirmButtonText: `确认${label}`,
      cancelButtonText: '取消',
      type: activate ? 'success' : 'warning',
    })
  } catch {
    ElMessage.info('已取消操作')
    return
  }
  try {
    await apiClient.post(`/admin/navigation/${row.id}/${activate ? 'activate' : 'deactivate'}`, {})
    ElMessage.success(`${label}成功`)
    await Promise.all([loadItems(), loadTree()])
  } catch (error) {
    ElMessage.error(errorMessage(error, `${label}失败`))
  }
}

async function deleteItem(row: AdminNavigationView): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认删除「${row.title}」？存在子项时将被拒绝。`, '删除确认', {
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
      type: 'warning',
    })
  } catch {
    ElMessage.info('已取消删除')
    return
  }
  try {
    await apiClient.delete(`/admin/navigation/${row.id}`)
    ElMessage.success('导航已删除')
    await Promise.all([loadItems(), loadTree()])
  } catch (error) {
    ElMessage.error(errorMessage(error, '删除导航失败'))
  }
}

function renderTree(node: AdminNavigationTreeNode): string {
  return node.title
}

watch(
  () => [query.page, query.pageSize],
  () => void loadItems(),
)

watch(viewMode, (mode) => {
  if (mode === 'tree') void loadTree()
})

onMounted(() => {
  void Promise.all([loadItems(), loadTree()])
})
</script>

<template>
  <div>
    <PageHeader
      title="网站导航管理"
      description="栏目导航层级、排序与启停；父子必须同位置，禁止自挂与循环，操作写入审计日志"
    />

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-48">
          <label class="mb-1 block text-xs text-ink-faint" for="nav-keyword">关键词</label>
          <el-input
            id="nav-keyword"
            v-model="query.keyword"
            placeholder="标题 / 链接"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="nav-position">位置</label>
          <el-select
            id="nav-position"
            v-model="query.position"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="(label, value) in POSITION_LABELS"
              :key="value"
              :label="label"
              :value="value"
            />
          </el-select>
        </div>
        <div class="w-full sm:w-32">
          <label class="mb-1 block text-xs text-ink-faint" for="nav-status">状态</label>
          <el-select
            id="nav-status"
            v-model="query.status"
            placeholder="全部"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option label="启用" value="ACTIVE" />
            <el-option label="停用" value="INACTIVE" />
          </el-select>
        </div>
        <el-button type="primary" @click="applyFilters">查询</el-button>
        <el-button type="success" @click="openCreate()">新建导航</el-button>
        <el-radio-group v-model="viewMode" class="ml-auto">
          <el-radio-button value="list">列表</el-radio-button>
          <el-radio-button value="tree">树形</el-radio-button>
        </el-radio-group>
      </div>

      <template v-if="viewMode === 'list'">
        <div class="table-scroll">
          <el-table v-loading="loading" :data="items" row-key="id" stripe>
            <el-table-column prop="title" label="导航标题" min-width="150" />
            <el-table-column label="链接" min-width="200">
              <template #default="{ row }: { row: AdminNavigationView }">
                {{ row.url }}
                <span v-if="row.isExternal" class="text-xs text-warning">（外链）</span>
              </template>
            </el-table-column>
            <el-table-column label="上级 / 位置" min-width="160">
              <template #default="{ row }: { row: AdminNavigationView }">
                {{ row.parentTitle ?? '—' }} / {{ POSITION_LABELS[row.position] ?? row.position }}
              </template>
            </el-table-column>
            <el-table-column label="排序 / 子项" min-width="120">
              <template #default="{ row }: { row: AdminNavigationView }">
                {{ row.sortOrder }} / {{ row.childCount }}
              </template>
            </el-table-column>
            <el-table-column label="状态" width="100">
              <template #default="{ row }: { row: AdminNavigationView }">
                <StatusTag :status="row.status" />
              </template>
            </el-table-column>
            <el-table-column label="操作" width="290" fixed="right">
              <template #default="{ row }: { row: AdminNavigationView }">
                <el-button link type="primary" @click="openDetail(row)">详情</el-button>
                <el-button link type="primary" @click="openCreate(row)">加子项</el-button>
                <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
                <el-button
                  v-if="row.status === 'INACTIVE'"
                  link
                  type="primary"
                  @click="setStatus(row, true)"
                >
                  启用
                </el-button>
                <el-button v-else link type="warning" @click="setStatus(row, false)"
                  >停用</el-button
                >
                <el-button link type="danger" @click="deleteItem(row)">删除</el-button>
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
        <div class="mb-3 flex items-end gap-3">
          <div class="w-48">
            <label class="mb-1 block text-xs text-ink-faint" for="tree-position">树形位置</label>
            <el-select
              id="tree-position"
              v-model="treePosition"
              placeholder="全部位置"
              clearable
              class="w-full"
              @change="loadTree"
            >
              <el-option
                v-for="(label, value) in POSITION_LABELS"
                :key="value"
                :label="label"
                :value="value"
              />
            </el-select>
          </div>
        </div>
        <el-tree
          :data="treeItems"
          node-key="id"
          :props="{ children: 'children', label: renderTree }"
          default-expand-all
        >
          <template #default="{ data }: { data: AdminNavigationTreeNode }">
            <div class="flex w-full items-center justify-between gap-3 py-1">
              <span>
                {{ data.title }}
                <span class="ml-2 text-xs text-ink-faint">{{ data.url }}</span>
              </span>
              <span class="flex items-center gap-2">
                <StatusTag :status="data.status" />
                <el-button link type="primary" @click.stop="openCreate(data)">加子项</el-button>
                <el-button link type="primary" @click.stop="openEdit(data)">编辑</el-button>
                <el-button link type="danger" @click.stop="deleteItem(data)">删除</el-button>
              </span>
            </div>
          </template>
        </el-tree>
      </template>
    </div>

    <el-drawer v-model="detailVisible" title="导航详情" size="min(520px, 94vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">标题 / 状态</dt>
            <dd>{{ detail.title }} <StatusTag :status="detail.status" /></dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">链接</dt>
            <dd>
              {{ detail.url
              }}<span v-if="detail.isExternal" class="text-xs text-warning">（外链）</span>
            </dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">上级 / 位置</dt>
            <dd>
              {{ detail.parentTitle ?? '—' }} /
              {{ POSITION_LABELS[detail.position] ?? detail.position }}
            </dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">排序 / 子项</dt>
            <dd>{{ detail.sortOrder }} / {{ detail.childCount }}</dd>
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
          </li>
          <li v-if="!detail.auditLogs.length" class="text-ink-faint">暂无审计日志</li>
        </ul>
      </template>
    </el-drawer>

    <el-dialog
      v-model="formVisible"
      :title="`${editingId ? '编辑' : '新建'}导航`"
      width="min(560px, 94vw)"
    >
      <el-form label-position="top">
        <el-form-item label="标题" required>
          <el-input v-model="form.title" maxlength="64" />
        </el-form-item>
        <el-form-item label="链接" required>
          <el-input
            v-model="form.url"
            maxlength="256"
            placeholder="站内以 / 开头，外链以 https:// 开头"
          />
        </el-form-item>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <el-form-item label="展示位置">
            <el-select v-model="form.position" class="w-full">
              <el-option
                v-for="(label, value) in POSITION_LABELS"
                :key="value"
                :label="label"
                :value="value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="上级导航">
            <el-select v-model="form.parentId" placeholder="无（顶级）" clearable class="w-full">
              <el-option
                v-for="item in items.filter(
                  (row) => row.position === form.position && row.id !== editingId,
                )"
                :key="item.id"
                :label="item.title"
                :value="item.id"
              />
            </el-select>
          </el-form-item>
        </div>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <el-form-item label="排序（越小越靠前）">
            <el-input-number v-model="form.sortOrder" :min="0" :max="9999" />
          </el-form-item>
          <el-form-item label="状态">
            <el-select v-model="form.status" class="w-full">
              <el-option label="启用" value="ACTIVE" />
              <el-option label="停用" value="INACTIVE" />
            </el-select>
          </el-form-item>
        </div>
        <el-form-item label="外部链接">
          <el-switch v-model="form.isExternal" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitForm">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
