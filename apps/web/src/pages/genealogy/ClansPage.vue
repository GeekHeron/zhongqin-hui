<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  ApiError,
  type ClanView,
  type PagedResult as SurnamePagedResult,
  type SurnameView,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import EmptyState from '../../components/EmptyState.vue'
import LoadingSkeleton from '../../components/LoadingSkeleton.vue'
import PaginationBar from '../../components/PaginationBar.vue'
import SectionHeader from '../../components/SectionHeader.vue'
import { useAuthStore } from '../../stores/auth'
import { fetchClans } from '../../composables/useGenealogy'

const auth = useAuthStore()
const router = useRouter()
const clans = ref<ClanView[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(12)
const keyword = ref('')
const loading = ref(false)

async function load(): Promise<void> {
  loading.value = true
  try {
    const result = await fetchClans({
      page: page.value,
      pageSize: pageSize.value,
      keyword: keyword.value,
    })
    clans.value = result.items
    total.value = result.total
  } catch (error) {
    clans.value = []
    total.value = 0
    ElMessage.error(error instanceof ApiError ? error.message : '加载家族列表失败')
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  await auth.init()
  await load()
})
watch([page, pageSize], () => void load())

function search(): void {
  page.value = 1
  void load()
}

const showCreate = ref(false)
const surnameOptions = ref<SurnameView[]>([])
const createForm = ref({ name: '', surnameId: '', ancestor: '', nativePlace: '', hallName: '' })

async function openCreate(): Promise<void> {
  if (!auth.isLoggedIn) {
    ElMessage.warning('请先登录后再创建家族')
    return
  }
  if (!surnameOptions.value.length) {
    try {
      const result = await apiClient.get<
        SurnamePagedResult<SurnameView>,
        SurnamePagedResult<SurnameView>
      >('/surnames?page=1&pageSize=100')
      surnameOptions.value = result.items
    } catch {
      surnameOptions.value = []
    }
  }
  showCreate.value = true
}

async function createClan(): Promise<void> {
  if (!createForm.value.name.trim() || !createForm.value.surnameId) {
    ElMessage.warning('请填写家族名称并选择姓氏')
    return
  }
  try {
    const created = await apiClient.post<ClanView, ClanView>('/genealogy/clans', createForm.value)
    ElMessage.success('家族已创建，待审核后公开')
    showCreate.value = false
    await router.push(`/genealogy/${created.id}`)
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '创建失败')
  }
}
</script>

<template>
  <div class="portal-container page-shell">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <SectionHeader
        title="百家族谱"
        description="数字化家族世系，传承家风；在世人物资料默认私有"
      />
      <button class="portal-btn-primary" @click="openCreate">创建家族</button>
    </div>

    <el-dialog v-model="showCreate" title="创建家族" width="min(520px, 92vw)">
      <form class="space-y-4" @submit.prevent="createClan">
        <div>
          <label for="clan-name" class="mb-1 block text-sm text-ink-soft">家族名称</label>
          <input id="clan-name" v-model="createForm.name" class="portal-input" />
        </div>
        <div>
          <label for="clan-surname" class="mb-1 block text-sm text-ink-soft">姓氏</label>
          <select id="clan-surname" v-model="createForm.surnameId" class="portal-input">
            <option value="">请选择</option>
            <option v-for="s in surnameOptions" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
        </div>
        <div>
          <label for="clan-ancestor" class="mb-1 block text-sm text-ink-soft">始祖（选填）</label>
          <input id="clan-ancestor" v-model="createForm.ancestor" class="portal-input" />
        </div>
        <div>
          <label for="clan-native" class="mb-1 block text-sm text-ink-soft">祖籍（选填）</label>
          <input id="clan-native" v-model="createForm.nativePlace" class="portal-input" />
        </div>
        <div>
          <label for="clan-hall" class="mb-1 block text-sm text-ink-soft">堂号（选填）</label>
          <input id="clan-hall" v-model="createForm.hallName" class="portal-input" />
        </div>
        <div class="flex justify-end gap-3 pt-2">
          <button type="button" class="portal-btn-outline" @click="showCreate = false">取消</button>
          <button type="submit" class="portal-btn-primary">提交</button>
        </div>
      </form>
    </el-dialog>

    <form class="filter-bar mt-6" @submit.prevent="search">
      <label class="sr-only" for="clan-search">搜索家族</label>
      <input
        id="clan-search"
        v-model="keyword"
        class="portal-input max-w-md"
        placeholder="搜索家族名称或祖籍"
      />
      <button type="submit" class="portal-btn-primary">搜索</button>
    </form>

    <LoadingSkeleton v-if="loading" :rows="4" />
    <EmptyState
      v-else-if="clans.length === 0"
      icon="谱"
      title="暂无家族"
      description="还没有公开的家族，登录后可创建家族并邀请宗亲加入"
    />

    <div v-else class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <RouterLink
        v-for="clan in clans"
        :key="clan.id"
        :to="`/genealogy/${clan.id}`"
        class="portal-card portal-list-card block"
      >
        <div class="flex items-start justify-between gap-2">
          <div>
            <p class="font-serif text-lg font-medium">{{ clan.name }}</p>
            <p v-if="clan.surnameName" class="mt-1 text-xs text-ink-faint">
              {{ clan.surnameName }}姓
            </p>
          </div>
          <span class="portal-badge bg-warm-ivory text-xs text-ink-faint">
            {{
              clan.visibility === 'PUBLIC'
                ? '公开'
                : clan.visibility === 'MEMBERS_ONLY'
                  ? '仅成员'
                  : '私密'
            }}
          </span>
        </div>
        <p v-if="clan.hallName" class="mt-3 text-sm text-ink-soft">堂号：{{ clan.hallName }}</p>
        <p v-if="clan.nativePlace" class="mt-1 text-sm text-ink-soft">
          祖籍：{{ clan.nativePlace }}
        </p>
        <div class="mt-4 flex gap-4 text-xs text-ink-faint">
          <span>{{ clan.branchCount }} 支系</span>
          <span>{{ clan.personCount }} 人物</span>
          <span>{{ clan.memberCount }} 成员</span>
        </div>
      </RouterLink>
    </div>

    <div v-if="clans.length" class="portal-card portal-pagination mt-6">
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
