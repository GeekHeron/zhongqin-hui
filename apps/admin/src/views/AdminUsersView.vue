<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  ApiError,
  type AdminRoleOption,
  type AdminUserDetail,
  type AdminUserView,
  type AssignUserRolesRequest,
  type PagedResult,
  type UserRoleAssignmentRequest,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import PageHeader from '../components/PageHeader.vue'
import PaginationBar from '../components/PaginationBar.vue'
import StatusTag from '../components/StatusTag.vue'

interface UserQuery {
  page: number
  pageSize: number
  keyword?: string
  status?: 'ACTIVE' | 'DISABLED' | 'PENDING'
  roleCode?: string
}

const query = reactive<UserQuery>({ page: 1, pageSize: 20 })
const items = ref<AdminUserView[]>([])
const total = ref(0)
const loading = ref(false)
const roleOptions = ref<AdminRoleOption[]>([])

const detailVisible = ref(false)
const detail = ref<AdminUserDetail | null>(null)

const statusVisible = ref(false)
const statusTarget = ref<AdminUserView | null>(null)
const statusDraft = ref<'ACTIVE' | 'DISABLED' | 'PENDING'>('ACTIVE')
const statusSaving = ref(false)

const rolesVisible = ref(false)
const rolesTarget = ref<AdminUserView | null>(null)
const selectedRoles = ref<string[]>([])
const scopeDrafts = reactive<Record<string, UserRoleAssignmentRequest>>({})
const rolesSaving = ref(false)

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: '启用' },
  { value: 'DISABLED', label: '停用' },
  { value: 'PENDING', label: '待审核' },
] as const

const SCOPE_LABELS: Record<string, string> = {
  ALL: '全站',
  REGION: '地区',
  CLAN: '家族',
  ORGANIZATION: '组织',
  SELF: '本人',
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message : fallback
}

async function loadUsers(): Promise<void> {
  loading.value = true
  try {
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
    })
    if (query.keyword) params.set('keyword', query.keyword)
    if (query.status) params.set('status', query.status)
    if (query.roleCode) params.set('roleCode', query.roleCode)

    const result = await apiClient.get<PagedResult<AdminUserView>, PagedResult<AdminUserView>>(
      `/admin/users?${params.toString()}`,
    )
    items.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载用户列表失败'))
  } finally {
    loading.value = false
  }
}

async function loadRoles(): Promise<void> {
  try {
    roleOptions.value = await apiClient.get<AdminRoleOption[], AdminRoleOption[]>(
      '/admin/user-role-options',
    )
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载角色选项失败'))
  }
}

function applyFilters(): void {
  query.page = 1
  void loadUsers()
}

async function openDetail(row: AdminUserView): Promise<void> {
  try {
    detail.value = await apiClient.get<AdminUserDetail, AdminUserDetail>(`/admin/users/${row.id}`)
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(errorMessage(error, '加载用户详情失败'))
  }
}

function openStatus(row: AdminUserView): void {
  statusTarget.value = row
  statusDraft.value = row.status as 'ACTIVE' | 'DISABLED' | 'PENDING'
  statusVisible.value = true
}

async function saveStatus(): Promise<void> {
  if (!statusTarget.value) return
  statusSaving.value = true
  try {
    await apiClient.put<AdminUserDetail, AdminUserDetail>(
      `/admin/users/${statusTarget.value.id}/status`,
      { status: statusDraft.value },
    )
    ElMessage.success('用户状态已更新')
    statusVisible.value = false
    await loadUsers()
  } catch (error) {
    ElMessage.error(errorMessage(error, '更新用户状态失败'))
  } finally {
    statusSaving.value = false
  }
}

function openRoles(row: AdminUserView): void {
  rolesTarget.value = row
  selectedRoles.value = row.roles.map((item) => item.roleCode)
  for (const role of row.roles) {
    scopeDrafts[role.roleCode] = {
      roleCode: role.roleCode,
      scopeType: role.scopeType as UserRoleAssignmentRequest['scopeType'],
      scopeId: role.scopeId ?? undefined,
      scopeValue: role.scopeValue ?? undefined,
    }
  }
  rolesVisible.value = true
}

watch(selectedRoles, (codes) => {
  for (const code of codes) {
    if (!scopeDrafts[code]) scopeDrafts[code] = { roleCode: code, scopeType: 'SELF' }
  }
  for (const code of Object.keys(scopeDrafts)) {
    if (!codes.includes(code)) delete scopeDrafts[code]
  }
})

async function saveRoles(): Promise<void> {
  if (!rolesTarget.value) return
  rolesSaving.value = true
  try {
    const payload: AssignUserRolesRequest = {
      roles: selectedRoles.value.map((code) => scopeDrafts[code] ?? { roleCode: code }),
    }
    await apiClient.put<AdminUserDetail, AdminUserDetail>(
      `/admin/users/${rolesTarget.value.id}/roles`,
      payload,
    )
    ElMessage.success('用户角色已更新')
    rolesVisible.value = false
    await loadUsers()
  } catch (error) {
    ElMessage.error(errorMessage(error, '分配角色失败'))
  } finally {
    rolesSaving.value = false
  }
}

function roleSummary(row: AdminUserView): string {
  if (!row.roles.length) return '未分配'
  return row.roles
    .map((role) => `${role.roleName}·${SCOPE_LABELS[role.scopeType] ?? role.scopeType}`)
    .join('、')
}

watch(
  () => [query.page, query.pageSize],
  () => void loadUsers(),
)

onMounted(() => {
  void Promise.all([loadUsers(), loadRoles()])
})
</script>

<template>
  <div>
    <PageHeader
      title="用户管理"
      description="真实用户数据；支持状态维护与角色分配，所有变更写入审计日志"
    />

    <div class="admin-card">
      <div class="mb-4 flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-64">
          <label class="mb-1 block text-xs text-ink-faint" for="user-keyword">关键词</label>
          <el-input
            id="user-keyword"
            v-model="query.keyword"
            placeholder="用户名 / 邮箱 / 籍贯 / 姓氏"
            clearable
            @keyup.enter="applyFilters"
          />
        </div>
        <div class="w-full sm:w-40">
          <label class="mb-1 block text-xs text-ink-faint" for="user-status">状态</label>
          <el-select
            id="user-status"
            v-model="query.status"
            placeholder="全部状态"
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
        <div class="w-full sm:w-48">
          <label class="mb-1 block text-xs text-ink-faint" for="user-role">角色</label>
          <el-select
            id="user-role"
            v-model="query.roleCode"
            placeholder="全部角色"
            clearable
            class="w-full"
            @change="applyFilters"
          >
            <el-option
              v-for="role in roleOptions"
              :key="role.code"
              :label="role.name"
              :value="role.code"
            />
          </el-select>
        </div>
        <el-button type="primary" @click="applyFilters">查询</el-button>
      </div>

      <div class="table-scroll">
        <el-table v-loading="loading" :data="items" row-key="id" stripe>
          <el-table-column prop="username" label="用户" min-width="150" />
          <el-table-column label="实名" min-width="110">
            <template #default="{ row }: { row: AdminUserView }">
              {{ row.realName ?? '未填写' }}
            </template>
          </el-table-column>
          <el-table-column label="姓氏 / 籍贯" min-width="160">
            <template #default="{ row }: { row: AdminUserView }">
              {{ row.surnameName ?? '—' }} / {{ row.nativePlace ?? '—' }}
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }: { row: AdminUserView }">
              <StatusTag :status="row.status" />
            </template>
          </el-table-column>
          <el-table-column label="角色与范围" min-width="220">
            <template #default="{ row }: { row: AdminUserView }">
              <span class="text-ink-soft">{{ roleSummary(row) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="认证" width="100">
            <template #default="{ row }: { row: AdminUserView }">
              <StatusTag :status="row.verificationStatus ?? 'NONE'" />
            </template>
          </el-table-column>
          <el-table-column label="注册时间" min-width="160">
            <template #default="{ row }: { row: AdminUserView }">
              <span class="text-xs text-ink-faint">{{
                row.createdAt.slice(0, 16).replace('T', ' ')
              }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="190" fixed="right">
            <template #default="{ row }: { row: AdminUserView }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button link type="primary" @click="openStatus(row)">状态</el-button>
              <el-button link type="primary" @click="openRoles(row)">角色</el-button>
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

    <el-drawer v-model="detailVisible" title="用户详情" size="min(520px, 92vw)">
      <template v-if="detail">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">用户名</dt>
            <dd>{{ detail.username }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">邮箱</dt>
            <dd>{{ detail.email ?? '未填写' }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">实名</dt>
            <dd>{{ detail.realName ?? '未填写' }}</dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">状态</dt>
            <dd><StatusTag :status="detail.status" /></dd>
          </div>
          <div class="flex justify-between gap-4 border-b border-line pb-2">
            <dt class="text-ink-faint">最近登录</dt>
            <dd>{{ detail.lastLoginAt?.slice(0, 16).replace('T', ' ') ?? '从未登录' }}</dd>
          </div>
        </dl>

        <h4 class="mt-6 font-serif text-base">角色与数据范围</h4>
        <ul class="mt-2 space-y-2 text-sm">
          <li
            v-for="role in detail.roles"
            :key="`${role.roleCode}-${role.scopeType}-${role.scopeId ?? ''}`"
            class="rounded-lg bg-warm-ivory px-3 py-2"
          >
            {{ role.roleName }} · {{ SCOPE_LABELS[role.scopeType] ?? role.scopeType }}
            <span v-if="role.scopeValue" class="text-ink-faint">（{{ role.scopeValue }}）</span>
          </li>
          <li v-if="!detail.roles.length" class="text-ink-faint">未分配角色</li>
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
              {{ log.actorName ?? '系统' }} · {{ log.result }} ·
              {{ log.createdAt.slice(0, 16).replace('T', ' ') }}
            </p>
            <p v-if="log.reason" class="mt-1 text-xs text-ink-soft">{{ log.reason }}</p>
          </li>
          <li v-if="!detail.auditLogs.length" class="text-ink-faint">暂无该用户的操作审计</li>
        </ul>
      </template>
    </el-drawer>

    <el-dialog v-model="statusVisible" title="修改用户状态" width="min(420px, 92vw)">
      <p class="mb-3 text-sm text-ink-soft">
        用户：<span class="font-medium">{{ statusTarget?.username }}</span>
      </p>
      <el-select v-model="statusDraft" class="w-full">
        <el-option
          v-for="option in STATUS_OPTIONS"
          :key="option.value"
          :label="option.label"
          :value="option.value"
        />
      </el-select>
      <template #footer>
        <el-button @click="statusVisible = false">取消</el-button>
        <el-button type="primary" :loading="statusSaving" @click="saveStatus">确认修改</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="rolesVisible" title="分配角色" width="min(640px, 94vw)">
      <p class="mb-3 text-sm text-ink-soft">
        用户：<span class="font-medium">{{ rolesTarget?.username }}</span>
        <span class="ml-2 text-xs text-ink-faint">提交后将完整替换原有角色</span>
      </p>
      <el-checkbox-group v-model="selectedRoles" class="flex flex-wrap gap-4">
        <el-checkbox
          v-for="role in roleOptions"
          :key="role.code"
          :value="role.code"
          :label="role.code"
        >
          {{ role.name }}
        </el-checkbox>
      </el-checkbox-group>

      <div v-if="selectedRoles.length" class="mt-5 space-y-4">
        <div v-for="code in selectedRoles" :key="code" class="rounded-lg border border-line p-3">
          <p class="mb-2 text-sm font-medium">
            {{ roleOptions.find((role) => role.code === code)?.name ?? code }}
          </p>
          <div class="flex flex-wrap items-end gap-3">
            <div class="w-36">
              <label class="mb-1 block text-xs text-ink-faint">数据范围</label>
              <el-select v-model="scopeDrafts[code].scopeType" class="w-full">
                <el-option
                  v-for="(label, value) in SCOPE_LABELS"
                  :key="value"
                  :label="label"
                  :value="value"
                />
              </el-select>
            </div>
            <div v-if="scopeDrafts[code].scopeType === 'REGION'" class="w-full sm:w-64">
              <label class="mb-1 block text-xs text-ink-faint">地区值（如：广东省/深圳市）</label>
              <el-input v-model="scopeDrafts[code].scopeValue" placeholder="广东省/深圳市" />
            </div>
            <div
              v-if="['CLAN', 'ORGANIZATION'].includes(scopeDrafts[code].scopeType ?? '')"
              class="w-full sm:w-64"
            >
              <label class="mb-1 block text-xs text-ink-faint">目标 ID（UUID）</label>
              <el-input v-model="scopeDrafts[code].scopeId" placeholder="请输入家族或组织 ID" />
            </div>
          </div>
        </div>
      </div>

      <template #footer>
        <el-button @click="rolesVisible = false">取消</el-button>
        <el-button type="primary" :loading="rolesSaving" @click="saveRoles">保存角色</el-button>
      </template>
    </el-dialog>
  </div>
</template>
