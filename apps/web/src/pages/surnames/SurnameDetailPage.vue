<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ApiError, type SurnameDetail } from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import EmptyState from '../../components/EmptyState.vue'
import PageBreadcrumb from '../../components/PageBreadcrumb.vue'
import SectionHeader from '../../components/SectionHeader.vue'

const route = useRoute()
const detail = ref<SurnameDetail | null>(null)
const loading = ref(false)

async function load(): Promise<void> {
  loading.value = true
  try {
    detail.value = await apiClient.get<SurnameDetail, SurnameDetail>(
      `/surnames/${route.params.id as string}`,
    )
  } catch (error) {
    detail.value = null
    ElMessage.error(error instanceof ApiError ? error.message : '加载姓氏详情失败')
  } finally {
    loading.value = false
  }
}

onMounted(() => void load())
watch(
  () => route.params.id,
  () => void load(),
)

const ORG_TYPE_LABELS: Record<string, string> = {
  NATIONAL: '全国总会',
  PROVINCIAL: '省级组织',
  CITY: '市级组织',
  COUNTY: '县级组织',
  BRANCH: '家族支系',
}
</script>

<template>
  <div class="portal-container py-10">
    <PageBreadcrumb
      :items="[{ label: '姓氏大全', to: '/surnames' }, { label: detail?.name ?? '姓氏详情' }]"
    />

    <div v-if="loading" class="portal-card p-10 text-center text-ink-soft">加载中…</div>
    <EmptyState v-else-if="!detail" title="姓氏资料不存在" description="该姓氏可能尚未录入" />

    <div v-else>
      <div class="portal-card flex flex-wrap items-center justify-between gap-4">
        <div class="flex items-center gap-4">
          <span
            class="flex h-16 w-16 items-center justify-center rounded-panel bg-china font-serif text-3xl text-white"
            aria-hidden="true"
          >
            {{ detail.name }}
          </span>
          <div>
            <h1 class="font-serif text-3xl font-semibold">{{ detail.name }}姓</h1>
            <p class="mt-1 text-sm text-ink-faint">
              {{ detail.pinyin || '暂无拼音资料' }} · 浏览 {{ detail.viewCount }} 次
            </p>
          </div>
        </div>
        <span
          class="portal-badge text-sm"
          :class="detail.verified ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning'"
        >
          {{ detail.verified ? '资料已核实' : '资料待核实' }}
        </span>
      </div>

      <div class="mt-6 grid gap-6 lg:grid-cols-3">
        <div class="space-y-6 lg:col-span-2">
          <section class="portal-card">
            <SectionHeader title="姓氏起源" />
            <div v-if="detail.origin" class="mt-4 whitespace-pre-wrap text-ink-soft">
              {{ detail.origin }}
            </div>
            <p v-else class="mt-4 text-sm text-ink-faint">尚无起源资料，待运营方录入有来源的内容</p>
          </section>

          <section class="portal-card">
            <SectionHeader title="历史文化" />
            <div v-if="detail.history" class="mt-4 whitespace-pre-wrap text-ink-soft">
              {{ detail.history }}
            </div>
            <p v-else class="mt-4 text-sm text-ink-faint">
              尚无历史文化资料，待运营方录入有来源的内容
            </p>
          </section>

          <section class="portal-card">
            <SectionHeader title="堂号 · 郡望 · 字辈" />
            <div class="mt-4 space-y-3 text-sm">
              <div>
                <p class="text-ink-soft">堂号</p>
                <p v-if="detail.hallNames.length" class="mt-1">{{ detail.hallNames.join('、') }}</p>
                <p v-else class="mt-1 text-ink-faint">暂无资料</p>
              </div>
              <div>
                <p class="text-ink-soft">郡望</p>
                <p v-if="detail.ancestralSeats.length" class="mt-1">
                  {{ detail.ancestralSeats.join('、') }}
                </p>
                <p v-else class="mt-1 text-ink-faint">暂无资料</p>
              </div>
              <div>
                <p class="text-ink-soft">字辈</p>
                <p v-if="detail.generationPoems.length" class="mt-1">
                  {{ detail.generationPoems.join('、') }}
                </p>
                <p v-else class="mt-1 text-ink-faint">暂无资料</p>
              </div>
            </div>
          </section>
        </div>

        <aside class="space-y-6">
          <div class="portal-card">
            <h2 class="font-serif text-lg">资料来源</h2>
            <p v-if="detail.source" class="mt-2 text-sm text-ink-soft">{{ detail.source }}</p>
            <p v-else class="mt-2 text-sm text-warning">待核实 — 本站不提供未经核实的姓氏历史</p>
          </div>

          <div class="portal-card">
            <h2 class="font-serif text-lg">相关家族（{{ detail.relatedClans.length }}）</h2>
            <div v-if="detail.relatedClans.length" class="mt-3 space-y-2">
              <p v-for="clan in detail.relatedClans" :key="clan.id" class="text-sm text-ink-soft">
                · {{ clan.name }}<span v-if="clan.hallName">（{{ clan.hallName }}）</span>
              </p>
            </div>
            <p v-else class="mt-3 text-sm text-ink-faint">暂无入驻家族</p>
          </div>

          <div class="portal-card">
            <h2 class="font-serif text-lg">相关组织（{{ detail.relatedOrganizations.length }}）</h2>
            <div v-if="detail.relatedOrganizations.length" class="mt-3 space-y-2">
              <p
                v-for="org in detail.relatedOrganizations"
                :key="org.id"
                class="text-sm text-ink-soft"
              >
                · {{ org.name }}
                <span class="text-xs text-ink-faint">
                  {{ ORG_TYPE_LABELS[org.orgType] ?? org.orgType }}
                </span>
              </p>
            </div>
            <p v-else class="mt-3 text-sm text-ink-faint">暂无相关宗亲组织</p>
          </div>

          <RouterLink to="/surnames" class="portal-btn-outline block text-center"
            >返回姓氏大全</RouterLink
          >
        </aside>
      </div>
    </div>
  </div>
</template>
