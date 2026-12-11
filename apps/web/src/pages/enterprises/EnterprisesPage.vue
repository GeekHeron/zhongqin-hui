<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ApiError, type PagedResult, type EnterpriseView } from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import EmptyState from '../../components/EmptyState.vue'
import LoadingSkeleton from '../../components/LoadingSkeleton.vue'
import PaginationBar from '../../components/PaginationBar.vue'
import SectionHeader from '../../components/SectionHeader.vue'
import { useAuthStore } from '../../stores/auth'

const auth = useAuthStore()
const enterprises = ref<EnterpriseView[]>([])
const categories = ref<Array<{ id: string; name: string }>>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(12)
const keyword = ref('')
const categoryId = ref('')
const loading = ref(false)

const showApply = ref(false)
const applyForm = ref({
  companyName: '',
  categoryId: '',
  province: '',
  city: '',
  contactPhone: '',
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
    if (categoryId.value) query.set('categoryId', categoryId.value)
    const result = await apiClient.get<PagedResult<EnterpriseView>, PagedResult<EnterpriseView>>(
      `/enterprises?${query.toString()}`,
    )
    enterprises.value = result.items
    total.value = result.total
  } catch (error) {
    enterprises.value = []
    total.value = 0
    ElMessage.error(error instanceof ApiError ? error.message : '加载企业列表失败')
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  await auth.init()
  await load()
  try {
    categories.value = await apiClient.get<
      Array<{ id: string; name: string }>,
      Array<{ id: string; name: string }>
    >('/enterprises/categories')
  } catch {
    categories.value = []
  }
})
watch([page, pageSize, categoryId], () => void load())

function search(): void {
  page.value = 1
  void load()
}

async function openApply(): Promise<void> {
  if (!auth.isLoggedIn) {
    ElMessage.warning('请先登录后再申请入驻')
    return
  }
  showApply.value = true
}

async function submitApply(): Promise<void> {
  if (!applyForm.value.companyName.trim()) {
    ElMessage.warning('请填写企业名称')
    return
  }
  try {
    await apiClient.post('/enterprises/applications', applyForm.value)
    ElMessage.success('企业入驻申请已提交，等待审核')
    showApply.value = false
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '提交失败')
  }
}
</script>

<template>
  <div class="portal-container page-shell">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <SectionHeader title="宗亲企业" description="宗亲企业资源展示与商务合作" />
      <button class="portal-btn-primary" @click="openApply">企业入驻</button>
    </div>

    <div class="mt-4 rounded-lg border border-champagne/40 bg-warm-ivory p-3 text-xs text-ink-soft">
      商业提示：本站企业展示及推广内容均标注商业属性，仅供参考，不构成任何背书或投资建议。
    </div>

    <form class="filter-bar mt-6" @submit.prevent="search">
      <label class="sr-only" for="ent-search">搜索企业</label>
      <input
        id="ent-search"
        v-model="keyword"
        class="portal-input max-w-xs"
        placeholder="搜索企业名称"
      />
      <select v-model="categoryId" class="portal-input w-auto">
        <option value="">全部分类</option>
        <option v-for="item in categories" :key="item.id" :value="item.id">{{ item.name }}</option>
      </select>
      <button type="submit" class="portal-btn-primary">搜索</button>
    </form>

    <el-dialog v-model="showApply" title="企业入驻申请" width="min(520px, 92vw)">
      <form class="space-y-4" @submit.prevent="submitApply">
        <div>
          <label for="apply-company" class="mb-1 block text-sm text-ink-soft">企业名称</label>
          <input id="apply-company" v-model="applyForm.companyName" class="portal-input" />
        </div>
        <div>
          <label for="apply-category" class="mb-1 block text-sm text-ink-soft">企业分类</label>
          <select id="apply-category" v-model="applyForm.categoryId" class="portal-input">
            <option value="">请选择</option>
            <option v-for="item in categories" :key="item.id" :value="item.id">
              {{ item.name }}
            </option>
          </select>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <input v-model="applyForm.province" class="portal-input" placeholder="省份" />
          <input v-model="applyForm.city" class="portal-input" placeholder="城市" />
        </div>
        <div>
          <label for="apply-phone" class="mb-1 block text-sm text-ink-soft"
            >联系电话（哈希存储）</label
          >
          <input id="apply-phone" v-model="applyForm.contactPhone" class="portal-input" />
        </div>
        <div>
          <label for="apply-desc" class="mb-1 block text-sm text-ink-soft">企业简介</label>
          <textarea
            id="apply-desc"
            v-model="applyForm.description"
            rows="3"
            class="portal-input"
          ></textarea>
        </div>
        <div class="flex justify-end gap-3 pt-2">
          <button type="button" class="portal-btn-outline" @click="showApply = false">取消</button>
          <button type="submit" class="portal-btn-primary">提交申请</button>
        </div>
      </form>
    </el-dialog>

    <LoadingSkeleton v-if="loading" :rows="4" />
    <EmptyState
      v-else-if="enterprises.length === 0"
      icon="商"
      title="暂无企业"
      description="换个筛选条件，或申请企业入驻"
    />

    <div v-else class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <RouterLink
        v-for="enterprise in enterprises"
        :key="enterprise.id"
        :to="`/enterprises/${enterprise.id}`"
        class="portal-card portal-list-card block"
      >
        <div class="flex items-start justify-between gap-2">
          <p class="font-serif text-lg font-medium">{{ enterprise.name }}</p>
          <span class="portal-badge bg-warning/10 text-xs text-warning">商业推广</span>
        </div>
        <p v-if="enterprise.categoryName" class="mt-2 text-sm text-ink-soft">
          {{ enterprise.categoryName }}
        </p>
        <p class="mt-1 text-xs text-ink-faint">
          {{ [enterprise.province, enterprise.city].filter(Boolean).join(' / ') || '全国' }}
        </p>
        <p v-if="enterprise.introduction" class="mt-2 line-clamp-2 text-sm text-ink-soft">
          {{ enterprise.introduction }}
        </p>
        <div class="mt-4 flex gap-4 text-xs text-ink-faint">
          <span>{{ enterprise.jobCount }} 招聘</span>
          <span>{{ enterprise.projectCount }} 合作项目</span>
        </div>
      </RouterLink>
    </div>

    <div v-if="enterprises.length" class="portal-card portal-pagination mt-6">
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
