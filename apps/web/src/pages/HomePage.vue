<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  OrgType,
  type ArticleView,
  type CharityProjectView,
  type EnterpriseView,
  type EventView,
  type OrganizationView,
  type PagedResult,
  type PostView,
  type SurnameView,
} from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import EmptyState from '../components/EmptyState.vue'
import SectionHeader from '../components/SectionHeader.vue'
import { useAppStore } from '../stores/app'

const store = useAppStore()
const router = useRouter()
const keyword = ref('')

const quickEntries = [
  { label: '宗亲社区', to: '/community', desc: '发布动态，联络宗亲', icon: '论' },
  { label: '姓氏大全', to: '/surnames', desc: '探寻姓氏源流', icon: '姓' },
  { label: '百家族谱', to: '/genealogy', desc: '数字化家族世系', icon: '谱' },
  { label: '宗亲组织', to: '/organizations', desc: '联系各地宗亲会', icon: '会' },
  { label: '宗亲企业', to: '/enterprises', desc: '共享宗亲资源', icon: '商' },
  { label: '公益互助', to: '/charity', desc: '助学敬老帮扶', icon: '善' },
  { label: '宗亲活动', to: '/events', desc: '参与宗亲聚会', icon: '聚' },
  { label: '宗亲文化', to: '/culture', desc: '家风家训传承', icon: '文' },
]

const statItems = [
  { key: 'users', label: '注册宗亲' },
  { key: 'posts', label: '社区动态' },
  { key: 'clans', label: '入驻家族' },
  { key: 'organizations', label: '宗亲组织' },
  { key: 'enterprises', label: '宗亲企业' },
  { key: 'events', label: '宗亲活动' },
] as const

const posts = ref<PostView[]>([])
const organizations = ref<OrganizationView[]>([])
const surnames = ref<SurnameView[]>([])
const enterprises = ref<EnterpriseView[]>([])
const events = ref<EventView[]>([])
const articles = ref<ArticleView[]>([])
const charityProjects = ref<CharityProjectView[]>([])

const orgTypeLabels: Record<string, string> = {
  [OrgType.NATIONAL]: '全国总会',
  [OrgType.PROVINCIAL]: '省级组织',
  [OrgType.CITY]: '市级组织',
  [OrgType.COUNTY]: '县级组织',
  [OrgType.BRANCH]: '家族支系',
}
const eventTypeLabels: Record<string, string> = {
  REUNION: '宗亲聚会',
  CULTURE: '文化活动',
  CHARITY: '公益活动',
  BUSINESS: '商务活动',
  OTHER: '其他活动',
}

function shortDate(value: string | null | undefined): string {
  return value ? value.slice(0, 10).replace(/-/g, '.') : ''
}

function eventDay(value: string): string {
  return value.slice(8, 10)
}

function eventMonth(value: string): string {
  return `${value.slice(5, 7)}月`
}

async function loadList<T>(path: string, pageSize: number): Promise<T[]> {
  const result = await apiClient.get<PagedResult<T>, PagedResult<T>>(
    `${path}?page=1&pageSize=${pageSize}`,
  )
  return result.items ?? []
}

onMounted(() => {
  void store.loadPublicData()
  // 首页区块彼此独立：某一栏目接口异常不影响其他真实内容呈现
  void loadList<PostView>('/community/posts', 3)
    .then((items) => (posts.value = items))
    .catch(() => (posts.value = []))
  void loadList<OrganizationView>('/organizations', 4)
    .then((items) => (organizations.value = items))
    .catch(() => (organizations.value = []))
  void loadList<SurnameView>('/surnames', 12)
    .then((items) => (surnames.value = items))
    .catch(() => (surnames.value = []))
  void loadList<EnterpriseView>('/enterprises', 3)
    .then((items) => (enterprises.value = items))
    .catch(() => (enterprises.value = []))
  void loadList<EventView>('/events', 3)
    .then((items) => (events.value = items))
    .catch(() => (events.value = []))
  void loadList<ArticleView>('/culture', 3)
    .then((items) => (articles.value = items))
    .catch(() => (articles.value = []))
  void loadList<CharityProjectView>('/charity', 2)
    .then((items) => (charityProjects.value = items))
    .catch(() => (charityProjects.value = []))
})

function search(): void {
  if (!keyword.value.trim()) {
    ElMessage.info('请输入要查找的姓氏或关键词')
    return
  }
  void router.push({ path: '/surnames', query: { keyword: keyword.value.trim() } })
}
</script>

<template>
  <div class="animate-fade-in">
    <!-- 主视觉：品牌叙事 + 平台搜索 -->
    <section class="hero-paper relative overflow-hidden border-b border-line">
      <div
        class="pointer-events-none absolute right-0 top-4 h-56 w-56 rounded-full border border-champagne/20 sm:h-72 sm:w-72"
        aria-hidden="true"
      />
      <div
        class="portal-container relative grid items-center gap-12 py-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,.85fr)] lg:py-20"
      >
        <div class="min-w-0">
          <div class="flex items-center gap-3">
            <p class="section-kicker !mb-0">ZHONGQIN HUI · 天下宗亲一家亲</p>
            <span class="portal-seal h-9 w-9 shrink-0 text-sm lg:hidden">宗</span>
          </div>
          <h1
            class="mt-5 font-serif text-[clamp(2.25rem,6vw,4.25rem)] font-semibold leading-[1.18] tracking-[0.05em] text-ink"
          >
            {{ store.siteConfig?.slogan || '天下宗亲一家亲' }}
          </h1>
          <p class="mt-5 max-w-xl text-[15px] leading-relaxed text-ink-soft sm:text-lg">
            以姓氏为脉络，连接散居各地的宗亲；以文化为根基，让家族的记忆被看见、被延续。
          </p>
          <div class="mt-7 flex flex-wrap gap-3">
            <RouterLink to="/surnames" class="portal-btn-primary">
              寻根探姓 <span aria-hidden="true">→</span>
            </RouterLink>
            <RouterLink to="/community" class="portal-btn-outline">走进宗亲社区</RouterLink>
          </div>

          <form class="mt-9 flex max-w-xl flex-col gap-2 sm:flex-row" @submit.prevent="search">
            <label class="sr-only" for="site-search">平台搜索</label>
            <div class="relative min-w-0 flex-1">
              <span
                class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-serif text-base text-champagne-dark"
                aria-hidden="true"
              >
                寻
              </span>
              <input
                id="site-search"
                v-model="keyword"
                type="search"
                placeholder="搜索姓氏、家族、组织或活动"
                class="portal-input h-12 !pl-10 shadow-sm"
              />
            </div>
            <button type="submit" class="portal-btn-primary !h-12 !px-7">搜索</button>
          </form>
          <p class="mt-2 text-xs text-ink-faint">当前搜索将前往「姓氏大全」，可按姓氏或拼音检索</p>
        </div>

        <!-- 现代印章视觉：以几何与排版重构传统印信 -->
        <div
          class="relative hidden min-h-[340px] items-center justify-center lg:flex"
          aria-hidden="true"
        >
          <div
            class="hero-seal-ring relative flex h-64 w-64 items-center justify-center rounded-full bg-china xl:h-72 xl:w-72"
          >
            <span class="font-serif text-[112px] leading-none text-warm-ivory xl:text-[128px]"
              >宗</span
            >
          </div>
          <div
            class="absolute right-1 top-8 flex flex-col items-center gap-2 text-xs tracking-[0.35em] text-ink-soft [writing-mode:vertical-rl]"
          >
            一脉相承 · 四海同心
          </div>
          <div
            class="absolute bottom-10 left-2 rounded-lg border border-champagne/40 bg-white/80 px-3 py-2 font-serif text-sm text-ink shadow-card backdrop-blur"
          >
            姓 · 谱 · 会 · 文
          </div>
          <span class="absolute bottom-2 right-8 h-16 w-px bg-champagne/60" />
        </div>
      </div>
    </section>

    <!-- 快捷入口 -->
    <section class="portal-container portal-section">
      <SectionHeader title="快捷入口" description="从寻根问祖到宗亲互助，一站抵达核心服务" />
      <div class="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <RouterLink
          v-for="item in quickEntries"
          :key="item.to"
          :to="item.to"
          class="portal-card portal-card-hover group flex min-h-[76px] items-center gap-3"
        >
          <span class="portal-seal h-11 w-11 shrink-0 !rounded-lg text-lg" aria-hidden="true">
            {{ item.icon }}
          </span>
          <span class="min-w-0 flex-1">
            <span class="block font-serif text-[15px] font-semibold text-ink">{{
              item.label
            }}</span>
            <span class="mt-0.5 block truncate text-xs text-ink-faint">{{ item.desc }}</span>
          </span>
          <span
            class="text-champagne-dark opacity-0 transition-opacity group-hover:opacity-100"
            aria-hidden="true"
            >→</span
          >
        </RouterLink>
      </div>
    </section>

    <!-- 真实数据统计 -->
    <section class="border-y border-line bg-white/70">
      <div class="portal-container py-9">
        <div class="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-6">
          <div v-for="item in statItems" :key="item.key" class="text-center">
            <p class="font-serif text-2xl font-semibold tabular-nums text-china sm:text-3xl">
              {{ store.stats ? store.stats[item.key] : '—' }}
            </p>
            <p class="mt-1 text-xs text-ink-soft sm:text-sm">{{ item.label }}</p>
          </div>
        </div>
        <p class="mt-7 text-center text-[11px] tracking-wide text-ink-faint">
          数据来自平台数据库实时聚合，接口不可用时显示「—」
        </p>
      </div>
    </section>

    <!-- 宗亲社区动态 -->
    <section class="portal-container portal-section">
      <SectionHeader
        title="宗亲社区动态"
        description="来自各地宗亲的真实分享"
        more-to="/community"
      />
      <div v-if="posts.length" class="mt-8 grid gap-5 md:grid-cols-3">
        <RouterLink
          v-for="post in posts"
          :key="post.id"
          :to="`/community/post/${post.id}`"
          class="portal-card portal-card-hover group flex min-h-[210px] flex-col"
        >
          <div class="content-meta">
            <span
              class="flex h-7 w-7 items-center justify-center rounded-full bg-china-light font-serif text-xs text-china"
            >
              {{ post.authorName.slice(0, 1) }}
            </span>
            <span class="text-ink-soft">{{ post.authorName }}</span>
            <span class="ml-auto">{{ shortDate(post.createdAt) }}</span>
          </div>
          <h3 class="content-title mt-4 line-clamp-2">{{ post.title || '宗亲分享' }}</h3>
          <p class="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-soft">{{ post.content }}</p>
          <div class="content-meta mt-auto border-t border-line-soft pt-3">
            <span v-if="post.regionProvince" class="rounded bg-warm-ivory px-1.5 py-0.5">{{
              post.regionProvince
            }}</span>
            <span>♡ {{ post.likeCount }}</span>
            <span>◌ {{ post.commentCount }}</span>
          </div>
        </RouterLink>
      </div>
      <EmptyState
        v-else
        class="!mt-8 rounded-panel border border-dashed border-line bg-white/60"
        title="动态栏目建设中"
        description="发布、点赞、评论与审核功能开放后，将通过这里呈现真实内容"
      />
    </section>

    <!-- 全国宗亲组织 -->
    <section class="portal-section-tint portal-section">
      <div class="portal-container">
        <SectionHeader
          title="全国宗亲组织"
          description="全国、省、市、县四级组织与家族支系"
          more-to="/organizations"
        />
        <div class="mt-6 flex flex-wrap gap-2">
          <span
            v-for="label in ['全国总会', '省级组织', '市级组织', '县级组织', '家族支系']"
            :key="label"
            class="portal-chip"
          >
            {{ label }}
          </span>
        </div>
        <div v-if="organizations.length" class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <RouterLink
            v-for="org in organizations"
            :key="org.id"
            :to="`/organizations/${org.id}`"
            class="portal-card portal-card-hover group"
          >
            <div class="flex items-start justify-between gap-2">
              <span class="portal-badge bg-china-light text-china">{{
                orgTypeLabels[org.orgType] || '宗亲组织'
              }}</span>
              <span
                class="text-champagne-dark opacity-0 transition-opacity group-hover:opacity-100"
                aria-hidden="true"
                >↗</span
              >
            </div>
            <h3 class="content-title mt-4 line-clamp-1">{{ org.name }}</h3>
            <p class="mt-2 line-clamp-2 min-h-[42px] text-xs leading-relaxed text-ink-soft">
              {{ org.introduction || '该组织暂未填写详细介绍' }}
            </p>
            <div class="content-meta mt-4 border-t border-line-soft pt-3">
              <span>{{
                [org.province, org.city].filter(Boolean).join(' · ') || '地区待补充'
              }}</span>
              <span class="ml-auto tabular-nums">{{ org.memberCount }} 位成员</span>
            </div>
          </RouterLink>
          <RouterLink
            v-if="organizations.length < 4"
            to="/organizations"
            class="portal-card portal-card-hover group flex min-h-[168px] flex-col justify-between border-dashed bg-warm-ivory/60"
          >
            <span
              class="portal-seal h-10 w-10 !rounded-lg !bg-white !text-champagne-dark"
              aria-hidden="true"
              >会</span
            >
            <span>
              <span class="block font-serif text-base font-semibold">寻找我的宗亲会</span>
              <span class="mt-1 block text-xs text-ink-faint">按地区与层级浏览全部已公开组织</span>
            </span>
            <span class="text-sm font-medium text-china">查看全部 →</span>
          </RouterLink>
        </div>
        <EmptyState
          v-else
          class="!mt-6 rounded-panel border border-dashed border-line bg-white/60"
          title="等待真实组织入驻"
          description="组织资料通过审核后将在此展示"
        />
      </div>
    </section>

    <!-- 百家姓氏文化 -->
    <section class="portal-container portal-section">
      <SectionHeader
        title="百家姓氏文化"
        description="起源、堂号、郡望与字辈；所有史料标注来源或待核实"
        more-to="/surnames"
      />
      <div
        v-if="surnames.length"
        class="mt-8 grid grid-cols-3 gap-3 sm:grid-cols-6 lg:grid-cols-12"
      >
        <RouterLink
          v-for="item in surnames"
          :key="item.id"
          :to="`/surnames/${item.id}`"
          class="portal-card portal-card-hover flex flex-col items-center !px-2 !py-4 text-center"
        >
          <span class="font-serif text-2xl font-semibold text-ink">{{ item.name }}</span>
          <span class="mt-1 text-[11px] uppercase tracking-wide text-ink-faint">{{
            item.pinyin || '—'
          }}</span>
          <span
            class="mt-2 h-1 w-5 rounded-full"
            :class="item.verificationStatus === 'VERIFIED' ? 'bg-success' : 'bg-warning/60'"
            :title="item.verificationStatus === 'VERIFIED' ? '已核实' : '待核实'"
          />
        </RouterLink>
      </div>
      <EmptyState
        v-else
        class="!mt-8 rounded-panel border border-dashed border-line bg-white/60"
        icon="姓"
        title="姓氏资料整理中"
        description="不提供未经核实的姓氏历史，内容由运营方录入有来源的资料后公开"
      />
    </section>

    <!-- 宗亲企业展示 -->
    <section class="portal-section-tint portal-section">
      <div class="portal-container">
        <SectionHeader
          title="宗亲企业展示"
          description="宗亲企业资源与商务合作，商业推广属性明确标注"
          more-to="/enterprises"
        />
        <div v-if="enterprises.length" class="mt-8 grid gap-4 md:grid-cols-3">
          <RouterLink
            v-for="item in enterprises"
            :key="item.id"
            :to="`/enterprises/${item.id}`"
            class="portal-card portal-card-hover group"
          >
            <div class="flex items-center gap-3">
              <span class="portal-seal h-10 w-10 !rounded-lg !bg-warm-ivory !text-champagne-dark">{{
                item.name.slice(0, 1)
              }}</span>
              <div class="min-w-0">
                <h3 class="content-title truncate">{{ item.name }}</h3>
                <p class="text-xs text-ink-faint">{{ item.categoryName || '宗亲企业' }}</p>
              </div>
            </div>
            <p class="mt-4 line-clamp-2 min-h-[44px] text-sm leading-relaxed text-ink-soft">
              {{ item.introduction || '该企业暂未填写介绍' }}
            </p>
            <div class="content-meta mt-4 border-t border-line-soft pt-3">
              <span>{{
                [item.province, item.city].filter(Boolean).join(' · ') || '地区待补充'
              }}</span>
              <span v-if="item.isCommercial" class="portal-badge bg-warning/10 text-warning"
                >商业推广</span
              >
              <span v-else class="portal-badge bg-success/10 text-success">宗亲企业</span>
            </div>
          </RouterLink>
          <RouterLink
            v-if="enterprises.length < 3"
            to="/enterprises"
            class="portal-card portal-card-hover group flex min-h-[168px] flex-col justify-between border-dashed bg-warm-ivory/60"
          >
            <span
              class="portal-seal h-10 w-10 !rounded-lg !bg-white !text-champagne-dark"
              aria-hidden="true"
              >商</span
            >
            <span>
              <span class="block font-serif text-base font-semibold">企业入驻与合作</span>
              <span class="mt-1 block text-xs text-ink-faint">查看入驻要求、招聘与合作项目</span>
            </span>
            <span class="text-sm font-medium text-china">前往企业频道 →</span>
          </RouterLink>
        </div>
        <EmptyState
          v-else
          class="!mt-8 rounded-panel border border-dashed border-line bg-white/60"
          icon="商"
          title="企业入驻开放中"
          description="企业信息经入驻审核后展示，推广内容将标注商业属性"
        />
      </div>
    </section>

    <!-- 公益互助 -->
    <section class="portal-container portal-section">
      <SectionHeader title="公益互助" description="助学、敬老与困难帮扶信息" more-to="/charity" />
      <div class="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)]">
        <div
          class="min-w-0 rounded-panel border border-champagne/40 bg-gradient-to-br from-warm-ivory to-white p-6"
        >
          <span class="portal-seal h-10 w-10 !rounded-lg !bg-warm-white !text-champagne-dark"
            >善</span
          >
          <p class="mt-4 font-serif text-lg leading-relaxed text-ink">
            {{ store.siteConfig?.disclaimer || '本平台不具备公开募捐资格，不开展资金募集' }}
          </p>
          <p class="mt-3 text-xs text-ink-faint">
            公益项目仅展示信息与进展，不涉及任何资金募集入口
          </p>
        </div>
        <div class="min-w-0 space-y-3">
          <RouterLink
            v-for="item in charityProjects"
            :key="item.id"
            :to="`/charity/${item.id}`"
            class="portal-card portal-card-hover flex items-center gap-4"
          >
            <div class="min-w-0 flex-1">
              <h3 class="content-title truncate">{{ item.title }}</h3>
              <p class="mt-1 truncate text-xs text-ink-soft">
                {{ item.organizer }} · {{ item.targetGroup || '公益互助' }}
              </p>
            </div>
            <span class="portal-badge shrink-0 bg-success/10 text-success">{{
              item.status === 'ONGOING' ? '进行中' : '已公示'
            }}</span>
            <span class="text-champagne-dark" aria-hidden="true">→</span>
          </RouterLink>
          <p
            v-if="!charityProjects.length"
            class="rounded-card border border-dashed border-line bg-white/60 px-4 py-8 text-center text-sm text-ink-faint"
          >
            公益项目由运营方录入并公示，暂无公开项目
          </p>
        </div>
      </div>
    </section>

    <!-- 宗亲活动 -->
    <section class="portal-section-tint portal-section">
      <div class="portal-container">
        <SectionHeader
          title="宗亲活动"
          description="聚会、文化、公益与商务活动"
          more-to="/events"
        />
        <div v-if="events.length" class="mt-8 grid gap-4 md:grid-cols-3">
          <RouterLink
            v-for="item in events"
            :key="item.id"
            :to="`/events/${item.id}`"
            class="portal-card portal-card-hover group flex gap-4"
          >
            <div
              class="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-lg bg-china-light text-china"
            >
              <span class="font-serif text-xl leading-none">{{ eventDay(item.startAt) }}</span>
              <span class="mt-1 text-[10px]">{{ eventMonth(item.startAt) }}</span>
            </div>
            <div class="min-w-0 flex-1">
              <span class="portal-badge bg-warm-ivory text-ink-soft">{{
                eventTypeLabels[item.category] || '宗亲活动'
              }}</span>
              <h3 class="content-title mt-2 line-clamp-1">{{ item.title }}</h3>
              <p class="mt-1 truncate text-xs text-ink-soft">{{ item.location }}</p>
              <p class="content-meta mt-2">
                {{ shortDate(item.startAt) }} · {{ item.registrationCount }} 人报名
              </p>
            </div>
          </RouterLink>
          <RouterLink
            v-if="events.length < 3"
            to="/events"
            class="portal-card portal-card-hover group flex min-h-[112px] items-center justify-between gap-3 border-dashed bg-warm-ivory/60"
          >
            <span class="flex items-center gap-3">
              <span
                class="portal-seal h-10 w-10 !rounded-lg !bg-white !text-champagne-dark"
                aria-hidden="true"
                >聚</span
              >
              <span>
                <span class="block font-serif text-base font-semibold">发现更多宗亲活动</span>
                <span class="mt-1 block text-xs text-ink-faint">聚会、文化、公益与商务活动</span>
              </span>
            </span>
            <span class="shrink-0 text-sm font-medium text-china">→</span>
          </RouterLink>
        </div>
        <EmptyState
          v-else
          class="!mt-8 rounded-panel border border-dashed border-line bg-white/60"
          icon="聚"
          title="活动栏目建设中"
          description="活动发布、报名、签到与照片功能开放后，将通过这里呈现真实活动"
        />
      </div>
    </section>

    <!-- 家族文化文章 -->
    <section class="portal-container portal-section">
      <SectionHeader
        title="家族文化文章"
        description="家风家训、祖训文化与家族历史"
        more-to="/culture"
      />
      <div v-if="articles.length" class="mt-8 grid gap-5 md:grid-cols-3">
        <RouterLink
          v-for="item in articles"
          :key="item.id"
          :to="`/culture/${item.id}`"
          class="portal-card portal-card-hover group flex flex-col"
        >
          <div class="flex items-center justify-between gap-2 text-xs">
            <span class="portal-badge bg-warm-ivory text-ink-soft">{{
              item.categoryName || '家族文化'
            }}</span>
            <span v-if="item.verified" class="text-success">来源已核实</span>
            <span v-else class="text-warning">待核实</span>
          </div>
          <h3 class="content-title mt-4 line-clamp-2">{{ item.title }}</h3>
          <p class="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-soft">
            {{ item.summary || '暂无摘要，点击进入正文' }}
          </p>
          <div class="content-meta mt-auto border-t border-line-soft pt-3">
            <span>{{ item.source || '来源待补充' }}</span>
            <span class="ml-auto">{{ shortDate(item.publishedAt || item.createdAt) }}</span>
          </div>
        </RouterLink>
      </div>
      <EmptyState
        v-else
        class="!mt-8 rounded-panel border border-dashed border-line bg-white/60"
        icon="文"
        title="文化内容整理中"
        description="所有文章标注来源，未经核实的历史资料将标记待核实"
      >
        <div class="flex flex-wrap justify-center gap-2">
          <RouterLink to="/culture" class="portal-chip">浏览文化栏目 →</RouterLink>
          <RouterLink to="/surnames" class="portal-chip">查看姓氏资料 →</RouterLink>
        </div>
      </EmptyState>
    </section>

    <!-- 平台介绍 -->
    <section class="border-t border-line bg-warm-ivory">
      <div class="portal-container grid gap-8 py-12 md:grid-cols-3 md:gap-10">
        <div
          v-for="(item, index) in [
            { title: '我们的使命', body: '连接天下宗亲，打破地域与支系隔阂，让宗亲联络更便捷。' },
            { title: '我们的愿景', body: '传承中华家风，建设可长期运营、值得信赖的宗亲数字平台。' },
            { title: '我们的原则', body: '尊重隐私、保护在世人员资料、不编造史料、不虚构数据。' },
          ]"
          :key="item.title"
          class="relative pl-12"
        >
          <span class="absolute left-0 top-0 font-serif text-3xl text-champagne/70"
            >0{{ index + 1 }}</span
          >
          <h3 class="font-serif text-lg font-semibold text-ink">{{ item.title }}</h3>
          <p class="mt-2 text-sm leading-relaxed text-ink-soft">{{ item.body }}</p>
        </div>
      </div>
    </section>

    <!-- 友情链接 -->
    <section class="portal-container py-10">
      <div class="ornament-rule">
        <span class="text-xs tracking-[0.2em] text-ink-faint">友情链接</span>
      </div>
      <p class="mt-4 text-center text-xs text-ink-faint">暂无友情链接，申请开放中</p>
    </section>
  </div>
</template>
