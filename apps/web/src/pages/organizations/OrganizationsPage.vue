<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  ApiError,
  type PagedResult,
  type OrganizationView,
  type SurnameView,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import EmptyState from '../../components/EmptyState.vue'
import LoadingSkeleton from '../../components/LoadingSkeleton.vue'
import PaginationBar from '../../components/PaginationBar.vue'
import SectionHeader from '../../components/SectionHeader.vue'
import { useAuthStore } from '../../stores/auth'

const auth = useAuthStore()
const organizations = ref<OrganizationView[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(12)
const keyword = ref('')
const orgType = ref('')
const province = ref('')
const loading = ref(false)

const orgTypes = [
  { value: '', label: '全部层级' },
  { value: 'NATIONAL', label: '全国总会' },
  { value: 'PROVINCIAL', label: '省级组织' },
  { value: 'CITY', label: '市级组织' },
  { value: 'COUNTY', label: '县级组织' },
  { value: 'BRANCH', label: '家族支系' },
]

const TYPE_LABELS: Record<string, string> = {
  NATIONAL: '全国总会',
  PROVINCIAL: '省级组织',
  CITY: '市级组织',
  COUNTY: '县级组织',
  BRANCH: '家族支系',
}

// 入驻申请
const showApply = ref(false)
const surnameOptions = ref<SurnameView[]>([])
const applyForm = ref({
  desiredName: '',
  orgType: 'PROVINCIAL',
  province: '',
  city: '',
  county: '',
  leaderName: '',
  description: '',
})

async function load(): Promise<void> {
  loading.value = true
  try {
    const query = new URLSearchParams({
      page: String(page.value),
      pageSize: String(pageSize.value),
    })
    if (keyword.value) query.set('keyword', keyword.value)
    if (orgType.value) query.set('orgType', orgType.value)
    if (province.value) query.set('province', province.value)
    const result = await apiClient.get<
      PagedResult<OrganizationView>,
      PagedResult<OrganizationView>
    >(`/organizations?${query.toString()}`)
    organizations.value = result.items
    total.value = result.total
  } catch (error) {
    organizations.value = []
    total.value = 0
    ElMessage.error(error instanceof ApiError ? error.message : '加载组织列表失败')
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  await auth.init()
  await load()
})
watch([page, pageSize, orgType, province], () => void load())

function search(): void {
  page.value = 1
  void load()
}

async function openApply(): Promise<void> {
  if (!auth.isLoggedIn) {
    ElMessage.warning('请先登录后再申请入驻')
    return
  }
  if (!surnameOptions.value.length) {
    try {
      const result = await apiClient.get<PagedResult<SurnameView>, PagedResult<SurnameView>>(
        '/surnames?page=1&pageSize=100',
      )
      surnameOptions.value = result.items
    } catch {
      surnameOptions.value = []
    }
  }
  showApply.value = true
}

async function submitApply(): Promise<void> {
  if (!applyForm.value.desiredName.trim()) {
    ElMessage.warning('请填写组织名称')
    return
  }
  try {
    await apiClient.post('/organizations/applications', applyForm.value)
    ElMessage.success('入驻申请已提交，请等待审核')
    showApply.value = false
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '提交失败')
  }
}
</script>

<template>
  <div class="portal-container page-shell">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <SectionHeader title="宗亲组织" description="全国、省、市、县四级宗亲组织与家族支系" />
      <button class="portal-btn-primary" @click="openApply">申请入驻</button>
    </div>

    <form class="filter-bar mt-6" @submit.prevent="search">
      <label class="sr-only" for="org-search">搜索组织</label>
      <input
        id="org-search"
        v-model="keyword"
        class="portal-input max-w-xs"
        placeholder="搜索组织名称"
      />
      <select v-model="orgType" class="portal-input w-auto">
        <option v-for="item in orgTypes" :key="item.value" :value="item.value">
          {{ item.label }}
        </option>
      </select>
      <input v-model="province" class="portal-input w-auto" placeholder="省份" />
      <button type="submit" class="portal-btn-primary">搜索</button>
    </form>

    <el-dialog v-model="showApply" title="组织入驻申请" width="min(520px, 92vw)">
      <form class="space-y-4" @submit.prevent="submitApply">
        <div>
          <label for="apply-name" class="mb-1 block text-sm text-ink-soft">组织名称</label>
          <input id="apply-name" v-model="applyForm.desiredName" class="portal-input" />
        </div>
        <div>
          <label for="apply-type" class="mb-1 block text-sm text-ink-soft">组织层级</label>
          <select id="apply-type" v-model="applyForm.orgType" class="portal-input">
            <option
              v-for="item in orgTypes.filter((t) => t.value)"
              :key="item.value"
              :value="item.value"
            >
              {{ item.label }}
            </option>
          </select>
        </div>
        <div class="grid grid-cols-3 gap-2">
          <input v-model="applyForm.province" class="portal-input" placeholder="省" />
          <input v-model="applyForm.city" class="portal-input" placeholder="市" />
          <input v-model="applyForm.county" class="portal-input" placeholder="县/区" />
        </div>
        <div>
          <label for="apply-leader" class="mb-1 block text-sm text-ink-soft">负责人姓名</label>
          <input id="apply-leader" v-model="applyForm.leaderName" class="portal-input" />
        </div>
        <div>
          <label for="apply-desc" class="mb-1 block text-sm text-ink-soft">组织简介</label>
          <textarea
            id="apply-desc"
            v-model="applyForm.description"
            rows="3"
            class="portal-input"
          ></textarea>
        </div>
        <p class="text-xs text-ink-faint">提交后由平台管理员审核，审核通过后自动创建组织门户</p>
        <div class="flex justify-end gap-3 pt-2">
          <button type="button" class="portal-btn-outline" @click="showApply = false">取消</button>
          <button type="submit" class="portal-btn-primary">提交申请</button>
        </div>
      </form>
    </el-dialog>

    <LoadingSkeleton v-if="loading" :rows="4" />
    <EmptyState
      v-else-if="organizations.length === 0"
      icon="会"
      title="暂无组织"
      description="换个筛选条件，或申请入驻成为第一个"
    />

    <div v-else class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <RouterLink
        v-for="org in organizations"
        :key="org.id"
        :to="`/organizations/${org.id}`"
        class="portal-card portal-list-card block"
      >
        <div class="flex items-start justify-between gap-2">
          <p class="font-serif text-lg font-medium">{{ org.name }}</p>
          <span class="portal-badge bg-china-light text-xs text-china">{{
            TYPE_LABELS[org.orgType] ?? org.orgType
          }}</span>
        </div>
        <p class="mt-2 text-sm text-ink-soft">
          {{ [org.province, org.city, org.county].filter(Boolean).join(' / ') || '全国' }}
        </p>
        <p v-if="org.leaderName" class="mt-1 text-xs text-ink-faint">
          负责人：{{ org.leaderName }}
        </p>
        <div class="mt-4 flex gap-4 text-xs text-ink-faint">
          <span>{{ org.memberCount }} 成员</span>
          <span>{{ org.childCount }} 下级组织</span>
        </div>
      </RouterLink>
    </div>

    <div v-if="organizations.length" class="portal-card portal-pagination mt-6">
      <PaginationBar
        :total="total"
        :page="page"
        :page-size="pageSize"
        @update:page="page = $event"
        @update:page-size="pageSize = $event"
      />
    </div>
  </div>
</template>
