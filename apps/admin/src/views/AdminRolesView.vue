<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  ApiError,
  type AdminPermissionModule,
  type AdminPermissionView,
  type AdminRoleDetail,
  type AdminRoleView,
  type AssignRolePermissionsRequest,
  type CreateRoleRequest,
  type PagedResult,
  type UpdateRoleRequest,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'

const query = reactive<{ page: number; pageSize: number; keyword?: string }>({
  page: 1,
  pageSize: 20,
})
const items = ref<AdminRoleView[]>([])
const total = ref(0)
const loading = ref(false)

const formVisible = ref(false)
const formSaving = ref(false)
const formRef = ref<FormInstance>()
const editingId = ref<string | null>(null)
const form = reactive({ code: '', name: '', level: 0, description: '' })

const detailVisible = ref(false)
const detail = ref<AdminRoleDetail | null>(null)

const permissionsVisible = ref(false)
const permissionsSaving = ref(false)
const permissionTarget = ref<AdminRoleView | null>(null)
const permissionModules = ref<AdminPermissionModule[]>([])
const allPermissions = ref<AdminPermissionView[]>([])
const selectedPermissionCodes = ref<string[]>([])

const groupedPermissions = computed(() =>
  permissionModules.value.map((module) => ({
    ...module,
    permissions: allPermissions.value.filter((item) => item.module === module.module),
  })),
)

const formRules: FormRules = {
  code: [
    { required: true, message: '请输入角色编码', trigger: 'blur' },
    { pattern: /^[A-Z][A-Z0-9_]*$/, message: '只能使用大写字母、数字和下划线', trigger: 'blur' },
  ],
  name: [{ required: true, message: '请输入角色名称', trigger: 'blur' }],
  level: [{ required: true, message: '请输入角色层级', trigger: 'blur' }],
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

async function loadRoles(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    const result = await apiClient.get<PagedResult<AdminRoleView>, PagedResult<AdminRoleView>>(
      `/admin/roles?${params.toString()}`,
    )
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载角色列表失败'))
  } finally {
    loading.value = false
  }
}

function applyFilters(): void {
  query.page = 1
  void loadRoles()
}

function openCreate(): void {
  editingId.value = null
  form.code = ''
  form.name = ''
  form.level = 0
  form.description = ''
  formVisible.value = true
}

function openEdit(row: AdminRoleView): void {
  editingId.value = row.id
  form.code = row.code
  form.name = row.name
  form.level = row.level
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
      const payload: UpdateRoleRequest = {
        name: form.name,
        level: form.level,
        description: form.description || undefined,
      }
      await apiClient.put<AdminRoleDetail, AdminRoleDetail>(
        `/admin/roles/${editingId.value}`,
        payload,
      )
      ElMessage.success('角色已更新')
    } else {
      const payload: CreateRoleRequest = {
        code: form.code,
        name: form.name,
        level: form.level,
        description: form.description || undefined,
      }
      await apiClient.post<AdminRoleDetail, AdminRoleDetail>('/admin/roles', payload)
      ElMessage.success('角色已创建')
    }
    formVisible.value = false
    await loadRoles()
  } catch (error) {
    ElMessage.error(errorMessage(error, '保存角色失败'))
  } finally {
    formSaving.value = false
  }
}

async function openDetail(row: AdminRoleView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminRoleDetail, AdminRoleDetail>(`/admin/roles/${row.id}`)
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载角色详情失败'))
  }
}

async function openPermissions(row: AdminRoleView): Promise<void> {
  permissionTarget.value = row
  try {
    const [modules, list] = await Promise.all([
      apiClient.get<AdminPermissionModule[], AdminPermissionModule[]>('/admin/permissions/modules'),
      apiClient.get<PagedResult<AdminPermissionView>, PagedResult<AdminPermissionView>>(
        '/admin/permissions?page=1&pageSize=200',
      ),
    ])
    permissionModules.value = modules
    allPermissions.value = list.items
    const role = await apiClient.get<AdminRoleDetail, AdminRoleDetail>(`/admin/roles/${row.id}`)
    selectedPermissionCodes.value = [...role.permissionCodes]
    permissionsVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载权限矩阵失败'))
  }
}

async function savePermissions(): Promise<void> {
  if (!permissionTarget.value) return
  permissionsSaving.value = true
  try {
    const payload: AssignRolePermissionsRequest = {
      permissionCodes: selectedPermissionCodes.value,
    }
    await apiClient.put<AdminRoleDetail, AdminRoleDetail>(
      `/admin/roles/${permissionTarget.value.id}/permissions`,
      payload,
    )
    ElMessage.success('角色权限已更新')
    permissionsVisible.value = false
    await loadRoles()
  } catch (error) {
    ElMessage.error(errorMessage(error, '保存角色权限失败'))
  } finally {
    permissionsSaving.value = false
  }
}

async function deleteRole(row: AdminRoleView): Promise<void> {
  try {
    await ElMessageBox.confirm(
      `确认删除角色「${row.name}」？该角色的权限配置将一并移除，此操作不可撤销。`,
      '删除确认',
      { confirmButtonText: '确认删除', cancelButtonText: '取消', type: 'warning' },
    )
  } catch {
    ElMessage.info('已取消删除')
    return
  }
  try {
    await apiClient.delete(`/admin/roles/${row.id}`)
    ElMessage.success('角色已删除')
    await loadRoles()
  } catch (error) {
    ElMessage.error(errorMessage(error, '删除角色失败'))
  }
}

watch(
  () => [query.page, query.pageSize],
  () => void loadRoles(),
)

onMounted(() => void loadRoles())
</script>

<template>
  <div>
    <PageHeader
      title="角色管理"
      description="角色权限完整替换，系统内置角色与已分配用户角色受保护，所有变更写入审计日志"
    >
      <template #actions>
        <el-button type="primary" @click="openCreate">新建角色</el-button>
      </template>
    </PageHeader>

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-64">
          <label class="mb-1 block text-xs text-ink-faint" for="role-keyword">关键词</label>
          <el-input
            id="role-keyword"
            v-model="query.keyword"
            placeholder="角色编码 / 名称 / 说明"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <el-button type="primary" @click="applyFilters">查询</el-button>
      </div>

      <div class="table-scroll">
        <el-table v-loading="loading" :data="items" row-key="id" stripe>
          <el-table-column prop="code" label="角色编码" min-width="170" />
          <el-table-column prop="name" label="角色名称" min-width="140" />
          <el-table-column label="层级" width="80">
            <template #default="{ row }: { row: AdminRoleView }">
              {{ row.level }}
            </template>
          </el-table-column>
          <el-table-column label="类型" width="100">
            <template #default="{ row }: { row: AdminRoleView }">
              <el-tag v-if="row.isSystem" type="warning" size="small">系统</el-tag>
              <el-tag v-else type="success" size="small">自定义</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="用户数" width="90">
            <template #default="{ row }: { row: AdminRoleView }">
              {{ row.userCount }}
            </template>
          </el-table-column>
          <el-table-column label="权限数" width="90">
            <template #default="{ row }: { row: AdminRoleView }">
              {{ row.permissionCodes.length }}
            </template>
          </el-table-column>
          <el-table-column label="更新时间" min-width="160">
            <template #default="{ row }: { row: AdminRoleView }">
              <span class="text-xs text-ink-faint">
                {{ row.updatedAt.slice(0, 16).replace('T', ' ') }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="270" fixed="right">
            <template #default="{ row }: { row: AdminRoleView }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button link type="primary" @click="openPermissions(row)">权限</el-button>
              <el-button
                link
                type="primary"
                :disabled="row.code === 'SUPER_ADMIN'"
                @click="openEdit(row)"
              >
                编辑
              </el-button>
              <el-button
                link
                type="danger"
                :disabled="row.isSystem || row.userCount > 0"
                @click="deleteRole(row)"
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
      :title="editingId ? '编辑角色' : '新建角色'"
      width="min(520px, 92vw)"
    >
      <el-form ref="formRef" :model="form" :rules="formRules" label-position="top">
        <el-form-item label="角色编码" prop="code">
          <el-input v-model="form.code" :disabled="Boolean(editingId)" placeholder="CLAN_EDITOR" />
        </el-form-item>
        <el-form-item label="角色名称" prop="name">
          <el-input v-model="form.name" placeholder="家族编辑" />
        </el-form-item>
        <el-form-item label="角色层级" prop="level">
          <el-input-number v-model="form.level" :min="0" :max="100" class="w-full" />
        </el-form-item>
        <el-form-item label="角色说明">
          <el-input
            v-model="form.description"
            type="textarea"
            :rows="3"
            placeholder="说明该角色职责"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="formSaving" @click="submitForm">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="permissionsVisible"
      :title="`分配权限 · ${permissionTarget?.name ?? ''}`"
      width="min(760px, 94vw)"
    >
      <el-alert
        v-if="permissionTarget?.code === 'SUPER_ADMIN'"
        type="warning"
        :closable="false"
        title="超级管理员始终拥有全部权限，无需分配"
        class="mb-4"
      />
      <div class="max-h-[55vh] space-y-5 overflow-y-auto pr-1">
        <section v-for="module in groupedPermissions" :key="module.module">
          <div class="mb-2 flex items-center justify-between border-b border-line pb-1">
            <h4 class="font-serif text-base">{{ module.module }}</h4>
            <span class="text-xs text-ink-faint">{{ module.permissions.length }} 项权限</span>
          </div>
          <el-checkbox-group
            v-model="selectedPermissionCodes"
            class="flex flex-wrap gap-x-6 gap-y-2"
          >
            <el-checkbox
              v-for="permission in module.permissions"
              :key="permission.code"
              :value="permission.code"
              :disabled="permissionTarget?.code === 'SUPER_ADMIN'"
            >
              {{ permission.name }}
              <span class="ml-1 text-xs text-ink-faint">{{ permission.code }}</span>
            </el-checkbox>
          </el-checkbox-group>
        </section>
      </div>
      <template #footer>
        <el-button @click="permissionsVisible = false">取消</el-button>
        <el-button
          type="primary"
          :loading="permissionsSaving"
          :disabled="permissionTarget?.code === 'SUPER_ADMIN'"
          @click="savePermissions"
        >
          保存权限
        </el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="detailVisible" title="角色详情" size="min(520px, 92vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">角色编码</dt>
            <dd>{{ detail.code }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">层级</dt>
            <dd>{{ detail.level }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">用户数</dt>
            <dd>{{ detail.userCount }}</dd>
          </div>
          <div v-if="detail.description" class="border-b border-line pb-2">
            <dt class="mb-1 text-ink-faint">角色说明</dt>
            <dd>{{ detail.description }}</dd>
          </div>
        </dl>

        <h4 class="mt-6 font-serif text-base">权限列表</h4>
        <div class="mt-2 flex flex-wrap gap-2">
          <el-tag v-for="code in detail.permissionCodes" :key="code" size="small">
            {{ code }}
          </el-tag>
          <span v-if="!detail.permissionCodes.length" class="text-sm text-ink-faint">暂无权限</span>
        </div>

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
