<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { VueFlow, type Node, type Edge, MarkerType } from '@vue-flow/core'
import '@vue-flow/core/dist/style.css'
import '@vue-flow/core/dist/theme-default.css'
import {
  ApiError,
  type BranchView,
  type ClanView,
  type PagedResult,
  type PersonView,
  type TreeView,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import EmptyState from '../../components/EmptyState.vue'
import PageBreadcrumb from '../../components/PageBreadcrumb.vue'
import PaginationBar from '../../components/PaginationBar.vue'
import StatusTag from '../../components/StatusTag.vue'
import { useAuthStore } from '../../stores/auth'

const route = useRoute()
const auth = useAuthStore()
const clan = ref<(ClanView & { canManage: boolean }) | null>(null)
const branches = ref<BranchView[]>([])
const persons = ref<PersonView[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(20)
const loading = ref(false)
const activeTab = ref<'info' | 'persons' | 'tree'>('info')
const tree = ref<TreeView | null>(null)

const clanId = computed(() => route.params.id as string)

async function loadClan(): Promise<void> {
  loading.value = true
  try {
    clan.value = await apiClient.get<
      ClanView & { canManage: boolean },
      ClanView & { canManage: boolean }
    >(`/genealogy/clans/${clanId.value}`)
    const [branchData, personData] = await Promise.all([
      apiClient.get<BranchView[], BranchView[]>(`/genealogy/clans/${clanId.value}/branches`),
      apiClient.get<PagedResult<PersonView>, PagedResult<PersonView>>(
        `/genealogy/clans/${clanId.value}/persons?page=${page.value}&pageSize=${pageSize.value}`,
      ),
    ])
    branches.value = branchData
    persons.value = personData.items
    total.value = personData.total
  } catch (error) {
    clan.value = null
    ElMessage.error(error instanceof ApiError ? error.message : '加载家族失败')
  } finally {
    loading.value = false
  }
}

async function loadTree(): Promise<void> {
  try {
    tree.value = await apiClient.get<TreeView, TreeView>(`/genealogy/clans/${clanId.value}/tree`)
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '加载世系树失败')
  }
}

onMounted(async () => {
  await auth.init()
  await loadClan()
})
watch(clanId, () => void loadClan())
watch(activeTab, (tab) => {
  if (tab === 'tree' && !tree.value) void loadTree()
})

const flowNodes = computed<Node[]>(() => {
  if (!tree.value) return []
  const generationMap = new Map<number, number>()
  return tree.value.persons.map((person) => {
    const gen = person.generationNo ?? 1
    const row = generationMap.get(gen) ?? 0
    generationMap.set(gen, row + 1)
    return {
      id: person.id,
      type: 'default',
      position: { x: (gen - 1) * 260, y: row * 110 },
      data: {
        label: `${person.name}${person.isLiving ? '（在世·隐私）' : ''}`,
      },
      style: {
        background: person.isLiving ? '#F9EDED' : '#F7F2E9',
        border: '1px solid #E8E0D4',
        borderRadius: '8px',
        color: '#1F1B18',
      },
    }
  })
})

const flowEdges = computed<Edge[]>(() => {
  if (!tree.value) return []
  return tree.value.relations.map((relation) => ({
    id: relation.id,
    source: relation.from,
    target: relation.to,
    label:
      relation.type === 'FATHER'
        ? '父'
        : relation.type === 'MOTHER'
          ? '母'
          : relation.type === 'SPOUSE'
            ? '配偶'
            : '亲',
    markerEnd: MarkerType.ArrowClosed,
  }))
})
</script>

<template>
  <div class="portal-container py-10">
    <PageBreadcrumb
      :items="[{ label: '百家族谱', to: '/genealogy' }, { label: clan?.name ?? '家族主页' }]"
    />

    <div v-if="loading" class="portal-card p-10 text-center text-ink-soft">加载中…</div>
    <EmptyState v-else-if="!clan" title="家族不存在或无权访问" description="私密家族仅成员可查看" />

    <div v-else>
      <div class="portal-card">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 class="font-serif text-3xl font-semibold">{{ clan.name }}</h1>
            <p class="mt-2 text-sm text-ink-soft">
              <span v-if="clan.surnameName">{{ clan.surnameName }}姓 · </span>
              <span v-if="clan.hallName">堂号 {{ clan.hallName }} · </span>
              <span v-if="clan.nativePlace">祖籍 {{ clan.nativePlace }}</span>
            </p>
          </div>
          <StatusTag :status="clan.status" />
        </div>
        <p v-if="clan.introduction" class="mt-4 whitespace-pre-wrap text-ink-soft">
          {{ clan.introduction }}
        </p>
        <div v-if="clan.generationPoem" class="mt-4 rounded-lg bg-warm-ivory p-3 text-sm">
          <span class="text-ink-soft">字辈：</span>{{ clan.generationPoem }}
        </div>
      </div>

      <div class="mt-6 flex gap-2 border-b border-line">
        <button
          v-for="tab in [
            { key: 'info', label: '家族信息' },
            { key: 'persons', label: '族谱人物' },
            { key: 'tree', label: '世系树' },
          ]"
          :key="tab.key"
          class="px-4 py-2 text-sm transition-colors"
          :class="
            activeTab === tab.key
              ? 'border-b-2 border-china font-medium text-china'
              : 'text-ink-soft'
          "
          @click="activeTab = tab.key as 'info' | 'persons' | 'tree'"
        >
          {{ tab.label }}
        </button>
      </div>

      <div v-if="activeTab === 'info'" class="mt-6 grid gap-4 sm:grid-cols-3">
        <div class="portal-card">
          <p class="text-sm text-ink-soft">支系数</p>
          <p class="mt-2 font-serif text-2xl text-china">{{ clan.branchCount }}</p>
        </div>
        <div class="portal-card">
          <p class="text-sm text-ink-soft">族谱人物</p>
          <p class="mt-2 font-serif text-2xl text-china">{{ clan.personCount }}</p>
        </div>
        <div class="portal-card">
          <p class="text-sm text-ink-soft">家族成员</p>
          <p class="mt-2 font-serif text-2xl text-china">{{ clan.memberCount }}</p>
        </div>

        <div class="portal-card sm:col-span-3">
          <h2 class="font-serif text-lg">支系</h2>
          <p v-if="!branches.length" class="mt-3 text-sm text-ink-faint">暂无支系</p>
          <ul v-else class="mt-3 space-y-2 text-sm">
            <li v-for="branch in branches" :key="branch.id">· {{ branch.name }}</li>
          </ul>
        </div>
      </div>

      <div v-else-if="activeTab === 'persons'" class="mt-6">
        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div v-for="person in persons" :key="person.id" class="portal-card">
            <p class="font-serif text-base">
              {{ person.name }}
              <span v-if="person.isLiving" class="ml-1 text-xs text-warning">在世</span>
            </p>
            <p class="mt-1 text-xs text-ink-faint">
              <span v-if="person.generationNo">第 {{ person.generationNo }} 世 · </span>
              <span v-if="person.birthYear">{{ person.birthYear }}</span>
              <span v-if="person.nativePlace"> · {{ person.nativePlace }}</span>
            </p>
            <div class="mt-2">
              <span
                class="portal-badge text-xs"
                :class="
                  person.privacyLevel === 'PRIVATE'
                    ? 'bg-warning/10 text-warning'
                    : 'bg-success/10 text-success'
                "
              >
                {{
                  person.privacyLevel === 'PRIVATE'
                    ? '私密'
                    : person.privacyLevel === 'MEMBERS_ONLY'
                      ? '仅成员'
                      : '公开'
                }}
              </span>
            </div>
          </div>
        </div>
        <p v-if="!persons.length" class="portal-card mt-4 text-center text-sm text-ink-faint">
          暂无可见的族谱人物
        </p>
        <div v-if="persons.length" class="portal-card mt-6">
          <PaginationBar
            :total="total"
            :page="page"
            :page-size="pageSize"
            @update:page="page = $event"
            @update:page-size="pageSize = $event"
          />
        </div>
      </div>

      <div v-else class="mt-6">
        <div v-if="tree && tree.persons.length" class="portal-card">
          <p class="mb-3 text-sm text-ink-faint">世系图仅显示您有权查看的人物</p>
          <div style="height: 520px">
            <VueFlow :nodes="flowNodes" :edges="flowEdges" fit-view-on-init />
          </div>
        </div>
        <EmptyState
          v-else
          icon="谱"
          title="暂无世系数据"
          description="添加族谱人物与关系后可查看世系树"
        />
      </div>
    </div>
  </div>
</template>
