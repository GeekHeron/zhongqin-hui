<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import PageBreadcrumb from '../components/PageBreadcrumb.vue'

const route = useRoute()
const menuOpen = ref(false)

const navItems = [
  { label: '首页', to: '/' },
  { label: '宗亲社区', to: '/community' },
  { label: '姓氏大全', to: '/surnames' },
  { label: '百家族谱', to: '/genealogy' },
  { label: '宗亲组织', to: '/organizations' },
  { label: '宗亲企业', to: '/enterprises' },
  { label: '公益互助', to: '/charity' },
  { label: '宗亲活动', to: '/events' },
  { label: '宗亲文化', to: '/culture' },
]

const breadcrumbItems = computed(() => {
  const title = route.meta.title as string | undefined
  return title && route.path !== '/' ? [{ label: title }] : []
})
</script>

<template>
  <div class="flex min-h-screen flex-col overflow-x-hidden">
    <!-- 顶部细条：品牌语与账户入口 -->
    <div class="hidden border-b border-line bg-warm-ivory/80 lg:block">
      <div
        class="portal-container flex h-8 items-center justify-between text-[11px] tracking-wide text-ink-faint"
      >
        <span>中华宗亲汇 · 全国性多姓氏宗亲综合服务平台</span>
        <span class="flex items-center gap-4">
          <RouterLink to="/culture" class="hover:text-china">家风家训</RouterLink>
          <span aria-hidden="true" class="h-3 w-px bg-line" />
          <RouterLink to="/login" class="hover:text-china">登录</RouterLink>
          <RouterLink to="/register" class="hover:text-china">注册</RouterLink>
        </span>
      </div>
    </div>

    <header
      class="sticky top-0 z-40 border-b border-line bg-warm-white/95 shadow-[0_1px_0_rgba(196,164,106,.18)] backdrop-blur-md"
    >
      <div class="portal-container flex h-[68px] items-center justify-between gap-4">
        <RouterLink
          to="/"
          class="group flex shrink-0 items-center gap-2.5"
          aria-label="中华宗亲汇首页"
        >
          <span
            class="portal-seal h-10 w-10 !text-lg transition-transform group-hover:-rotate-3"
            aria-hidden="true"
          >
            宗
          </span>
          <span class="min-w-0">
            <span
              class="block font-serif text-lg font-semibold leading-tight tracking-[0.08em] text-ink sm:text-xl"
            >
              中华宗亲汇
            </span>
            <span class="hidden text-[10px] tracking-[0.22em] text-champagne-dark sm:block">
              ZHONGQIN HUI
            </span>
          </span>
        </RouterLink>

        <nav class="hidden flex-1 items-center justify-center gap-0.5 lg:flex" aria-label="主导航">
          <RouterLink v-for="item in navItems" :key="item.to" :to="item.to" class="nav-link">
            {{ item.label }}
          </RouterLink>
        </nav>

        <div class="flex shrink-0 items-center gap-2">
          <RouterLink
            to="/member"
            class="hidden items-center gap-2 rounded-lg border border-china/30 px-3 py-2 text-sm font-medium text-china transition-colors hover:bg-china-light sm:inline-flex lg:hidden"
          >
            用户中心
          </RouterLink>
          <RouterLink
            to="/member"
            class="hidden items-center gap-2 rounded-lg bg-china px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-china-dark lg:inline-flex"
          >
            <span
              class="flex h-5 w-5 items-center justify-center rounded-full bg-white/15 text-[11px]"
              aria-hidden="true"
              >我</span
            >
            用户中心
          </RouterLink>
          <button
            type="button"
            class="flex h-10 w-10 items-center justify-center rounded-lg border border-line text-ink-soft transition-colors hover:border-china hover:text-china lg:hidden"
            aria-label="打开导航菜单"
            @click="menuOpen = true"
          >
            <span class="flex flex-col gap-[5px]" aria-hidden="true">
              <span class="block h-px w-5 bg-current" />
              <span class="block h-px w-5 bg-current" />
              <span class="block h-px w-5 bg-current" />
            </span>
          </button>
        </div>
      </div>
    </header>

    <el-drawer v-model="menuOpen" title="导航菜单" direction="rtl" size="min(320px, 88vw)">
      <div class="mb-4 flex items-center gap-3 border-b border-line pb-4">
        <span class="portal-seal h-10 w-10 text-base" aria-hidden="true">宗</span>
        <div>
          <p class="font-serif text-base font-semibold">中华宗亲汇</p>
          <p class="text-xs text-ink-faint">天下宗亲一家亲</p>
        </div>
      </div>
      <nav class="flex flex-col gap-0.5" aria-label="移动端导航">
        <RouterLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="flex min-h-11 items-center rounded-lg px-3 text-[15px] text-ink-soft transition-colors hover:bg-china-light hover:text-china"
          active-class="!bg-china-light !font-medium !text-china"
          @click="menuOpen = false"
        >
          {{ item.label }}
        </RouterLink>
        <RouterLink
          to="/member"
          class="mt-2 flex min-h-11 items-center rounded-lg bg-china px-3 text-[15px] font-medium text-white"
          @click="menuOpen = false"
        >
          用户中心
        </RouterLink>
      </nav>
      <div class="mt-6 flex gap-2 border-t border-line pt-4 text-sm">
        <RouterLink to="/login" class="portal-btn-outline flex-1 !px-2" @click="menuOpen = false"
          >登录</RouterLink
        >
        <RouterLink to="/register" class="portal-btn-primary flex-1 !px-2" @click="menuOpen = false"
          >注册</RouterLink
        >
      </div>
    </el-drawer>

    <main class="flex-1">
      <div v-if="breadcrumbItems.length" class="portal-container pt-7">
        <PageBreadcrumb :items="breadcrumbItems" />
      </div>
      <slot />
    </main>

    <footer class="mt-8 border-t border-line bg-warm-ivory">
      <div class="portal-container grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div class="flex items-center gap-2.5">
            <span class="portal-seal h-9 w-9 text-base" aria-hidden="true">宗</span>
            <span class="font-serif text-lg font-semibold tracking-wide">中华宗亲汇</span>
          </div>
          <p class="mt-4 font-serif text-sm text-ink">天下宗亲一家亲</p>
          <p class="mt-2 max-w-xs text-xs leading-relaxed text-ink-faint">
            连接天下宗亲，传承中华家风，共享宗亲资源。
          </p>
        </div>
        <div>
          <p class="mb-3 border-b border-line pb-2 text-sm font-semibold text-ink">核心服务</p>
          <RouterLink
            v-for="item in navItems.slice(0, 5)"
            :key="item.to"
            :to="item.to"
            class="portal-link mb-1.5 block"
          >
            {{ item.label }}
          </RouterLink>
        </div>
        <div>
          <p class="mb-3 border-b border-line pb-2 text-sm font-semibold text-ink">更多栏目</p>
          <RouterLink
            v-for="item in navItems.slice(5)"
            :key="item.to"
            :to="item.to"
            class="portal-link mb-1.5 block"
          >
            {{ item.label }}
          </RouterLink>
        </div>
        <div>
          <p class="mb-3 border-b border-line pb-2 text-sm font-semibold text-ink">法律与合规</p>
          <RouterLink to="/legal/privacy" class="portal-link mb-1.5 block">隐私政策</RouterLink>
          <RouterLink to="/legal/terms" class="portal-link mb-1.5 block">用户协议</RouterLink>
          <RouterLink to="/legal/disclaimer" class="portal-link mb-1.5 block">免责声明</RouterLink>
          <p
            class="mt-4 rounded-lg border border-champagne/30 bg-white/70 px-3 py-2 text-xs leading-relaxed text-ink-faint"
          >
            本站不开展公开募捐，不提供未经核实的姓氏史料。
          </p>
        </div>
      </div>
      <div class="border-t border-line">
        <div
          class="portal-container flex flex-wrap items-center justify-between gap-2 py-4 text-[11px] text-ink-faint"
        >
          <p>© 2026 中华宗亲汇 · 备案信息待补充</p>
          <p>友情链接：暂无，申请开放中</p>
        </div>
      </div>
    </footer>
  </div>
</template>
