<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  ApiError,
  type AdminPermissionDetail,
  type AdminPermissionModule,
  type AdminPermissionView,
  type CreatePermissionRequest,
  type PagedResult,
  type UpdatePermissionRequest,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'

const query = reactive<{ page: number; pageSize: number; keyword?: string; module?: string }>({
  page: 1,
  pageSize: 20,
})
const items = ref<AdminPermissionView[]>([])
const total = ref(0)
const loading = ref(false)
const modules = ref<AdminPermissionModule[]>([])

const formVisible = ref(false)
const formSaving = ref(false)
const formRef = ref<FormInstance>()
const editingId = ref<string | null>(null)
const form = reactive({ code: '', name: '', module: '', action: '', description: '' })

const detailVisible = ref(false)
const detail = ref<AdminPermissionDetail | null>(null)

const formRules: FormRules = {
  code: [
    { required: true, message: '请输入权限码', trigger: 'blur' },
    {
      pattern: /^[a-z][a-z0-9_]*(:[a-z][a-z0-9_]*)?$/,
      message: '格式应为 module:action，例如 user:audit',
      trigger: 'blur',
    },
  ],
  name: [{ required: true, message: '请输入权限名称', trigger: 'blur' }],
  module: [{ required: true, message: '请输入所属模块', trigger: 'blur' }],
  action: [{ required: true, message: '请输入动作', trigger: 'blur' }],
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

async function loadPermissions(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.module) params.set('module', query.module)
    const result = await apiClient.get<
      PagedResult<AdminPermissionView>,
      PagedResult<AdminPermissionView>
    >(`/admin/permissions?${params.toString()}`)
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载权限列表失败'))
  } finally {
    loading.value = false
  }
}

async function loadModules(): Promise<void> {
  try {
    modules.value = await apiClient.get<AdminPermissionModule[], AdminPermissionModule[]>(
      '/admin/permissions/modules',
    )
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载权限模块失败'))
  }
}

function applyFilters(): void {
  query.page = 1
  void loadPermissions()
}

function openCreate(): void {
  editingId.value = null
  form.code = ''
  form.name = ''
  form.module = ''
  form.action = ''
  form.description = ''
  formVisible.value = true
}

function openEdit(row: AdminPermissionView): void {
  editingId.value = row.id
  form.code = row.code
  form.name = row.name
  form.module = row.module
  form.action = row.action
  form.description = row.description ?? ''
  formVisible.value = true
}

async function submitForm(): Promise<void> {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  formSaving.value = true
  try {
    if (editingId.value) {
      const payload: UpdatePermissionRequest = {
        name: form.name,
        module: form.module,
        action: form.action,
        description: form.description || undefined,
      }
      await apiClient.put<AdminPermissionDetail, AdminPermissionDetail>(
        `/admin/permissions/${editingId.value}`,
        payload,
      )
      ElMessage.success('权限已更新')
    } else {
      const payload: CreatePermissionRequest = {
        code: form.code,
        name: form.name,
        module: form.module,
        action: form.action,
        description: form.description || undefined,
      }
      await apiClient.post<AdminPermissionDetail, AdminPermissionDetail>(
        '/admin/permissions',
        payload,
      )
      ElMessage.success('权限已创建')
    }
    formVisible.value = false
    await Promise.all([loadPermissions(), loadModules()])
  } catch (error) {
    ElMessage.error(errorMessage(error, '保存权限失败'))
  } finally {
    formSaving.value = false
  }
}

async function openDetail(row: AdminPermissionView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminPermissionDetail, AdminPermissionDetail>(
      `/admin/permissions/${row.id}`,
    )
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载权限详情失败'))
  }
}

async function deletePermission(row: AdminPermissionView): Promise<void> {
  try {
    await ElMessageBox.confirm(
      `确认删除权限「${row.name}」？已分配给角色的权限不可删除。`,
      '删除确认',
      { confirmButtonText: '确认删除', cancelButtonText: '取消', type: 'warning' },
    )
  } catch {
    ElMessage.info('已取消删除')
    return
  }
  try {
    await apiClient.delete(`/admin/permissions/${row.id}`)
    ElMessage.success('权限已删除')
    await Promise.all([loadPermissions(), loadModules()])
  } catch (error) {
    ElMessage.error(errorMessage(error, '删除权限失败'))
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadPermissions(),
)

onMounted(() => {
  void Promise.all([loadPermissions(), loadModules()])
})
</script>

<template>
  <div>
    <PageHeader
      title="权限管理"
      description="权限码创建后不可修改；已分配给角色的权限受保护，变更写入审计日志"
    >
      <template #actions>
        <el-button type="primary" @click="openCreate">新建权限</el-button>
      </template>
    </PageHeader>

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-64">
          <label class="mb-1 block text-xs text-ink-faint" for="permission-keyword">关键词</label>
          <el-input
            id="permission-keyword"
            v-model="query.keyword"
            placeholder="权限码 / 名称 / 说明"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-40">
          <label class="mb-1 block text-xs text-ink-faint" for="permission-module">模块</label>
          <el-select
            id="permission-module"
            v-model="query.module"
            placeholder="全部模块"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="module in modules"
              :key="module.module"
              :label="`${module.module}（${module.count}）`"
              :value="module.module"
            />
          </el-select>
        </div>
        <el-button type="primary" @click="applyFilters">查询</el-button>
      </div>

      <div class="table-scroll">
        <el-table v-loading="loading" :data="items" row-key="id" stripe>
          <el-table-column prop="code" label="权限码" min-width="180" />
          <el-table-column prop="name" label="权限名称" min-width="130" />
          <el-table-column prop="module" label="模块" width="120" />
          <el-table-column prop="action" label="动作" width="120" />
          <el-table-column label="角色数" width="90">
            <template #default="{ row }: { row: AdminPermissionView }">
              {{ row.roleCount }}
            </template>
          </el-table-column>
          <el-table-column label="说明" min-width="180">
            <template #default="{ row }: { row: AdminPermissionView }">
              <span class="text-ink-soft">{{ row.description ?? '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="190" fixed="right">
            <template #default="{ row }: { row: AdminPermissionView }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
              <el-button
                link
                type="danger"
                :disabled="row.roleCount > 0"
                @click="deletePermission(row)"
              >
                删除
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

    <el-dialog
      v-model="formVisible"
      :title="editingId ? '编辑权限' : '新建权限'"
      width="min(520px, 92vw)"
    >
      <el-form ref="formRef" :model="form" :rules="formRules" label-position="top">
        <el-form-item label="权限码" prop="code">
          <el-input v-model="form.code" :disabled="Boolean(editingId)" placeholder="user:audit" />
        </el-form-item>
        <el-form-item label="权限名称" prop="name">
          <el-input v-model="form.name" placeholder="审计用户" />
        </el-form-item>
        <div class="grid grid-cols-2 gap-4">
          <el-form-item label="所属模块" prop="module">
            <el-input v-model="form.module" placeholder="user" />
          </el-form-item>
          <el-form-item label="动作" prop="action">
            <el-input v-model="form.action" placeholder="audit" />
          </el-form-item>
        </div>
        <el-form-item label="权限说明">
          <el-input
            v-model="form.description"
            type="textarea"
            :rows="3"
            placeholder="说明该权限用途"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="formSaving" @click="submitForm">保存</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="detailVisible" title="权限详情" size="min(480px, 92vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">权限码</dt>
            <dd>{{ detail.code }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">模块 / 动作</dt>
            <dd>{{ detail.module }} / {{ detail.action }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">角色数</dt>
            <dd>{{ detail.roleCount }}</dd>
          </div>
          <div v-if="detail.description" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">权限说明</dt>
            <dd>{{ detail.description }}</dd>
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
              {{ log.actorName ?? '系统' }} · {{ log.result }} ·
              {{ log.createdAt.slice(0, 16).replace('T', ' ') }}
            </p>
          </li>
          <li v-if="!detail.auditLogs.length" class="text-ink-faint">暂无审计记录</li>
        </ul>
      </template>
    </el-drawer>
  </div>
</template>
