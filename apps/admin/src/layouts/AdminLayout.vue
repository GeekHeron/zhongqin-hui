<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { adminMenuGroups } from '../modules'
import { useAdminAuthStore } from '../stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAdminAuthStore()
const drawerVisible = ref(false)
const collapsed = ref(false)
/** 前台地址：构建时由 VITE_WEB_URL 注入，开发环境回退到本地 5175。 */
const webUrl = import.meta.env.VITE_WEB_URL || 'http://localhost:5175/'

try {
  collapsed.value = localStorage.getItem('zqh-admin-sidebar') === 'collapsed'
} catch {
  collapsed.value = false
}

function toggleSidebar(): void {
  collapsed.value = !collapsed.value
  try {
    localStorage.setItem('zqh-admin-sidebar', collapsed.value ? 'collapsed' : 'expanded')
  } catch {
    // 隐私模式下忽略持久化失败
  }
}

async function logout(): Promise<void> {
  await auth.logout()
  await router.replace('/login')
}

const currentTitle = computed(() => (route.meta.title as string) ?? '管理后台')
const currentGroup = computed(() => (route.meta.group as string) ?? '')
const sidebarWidth = computed(() => (collapsed.value ? '64px' : '224px'))
const today = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
}).format(new Date())
</script>

<template>
  <el-container class="h-full overflow-x-hidden">
    <el-aside :width="sidebarWidth" class="hidden md:block">
      <div class="flex h-full flex-col border-r border-line bg-white">
        <div
          class="flex h-14 shrink-0 items-center gap-2 border-b border-line"
          :class="collapsed ? 'justify-center px-2' : 'px-4'"
        >
          <span
            class="portal-seal flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-china font-serif text-base text-white"
            aria-hidden="true"
          >
            宗
          </span>
          <div v-if="!collapsed" class="min-w-0">
            <p class="truncate font-serif text-sm font-semibold leading-tight">中华宗亲汇</p>
            <p class="text-[11px] text-ink-faint">管理后台</p>
          </div>
        </div>

        <el-scrollbar class="flex-1">
          <div v-for="group in adminMenuGroups" :key="group.group" class="px-2 py-1">
            <p v-if="!collapsed" class="admin-section-label">{{ group.group }}</p>
            <div v-else class="mx-2 my-2 h-px bg-line" aria-hidden="true" />
            <RouterLink
              v-for="item in group.items"
              :key="item.to"
              :to="item.to"
              class="admin-nav-link"
              :class="collapsed ? 'justify-center !px-0' : ''"
              :title="item.label"
            >
              <span v-if="collapsed" class="font-serif text-sm">{{ item.label.slice(0, 1) }}</span>
              <span v-else class="truncate">{{ item.label }}</span>
            </RouterLink>
          </div>
        </el-scrollbar>

        <div class="shrink-0 space-y-1 border-t border-line p-2">
          <a
            :href="webUrl"
            target="_blank"
            rel="noopener"
            class="admin-nav-link justify-center !px-0"
            title="查看网站前台"
          >
            <span class="font-serif text-sm">前</span>
            <span v-if="!collapsed" class="ml-2 truncate text-xs">查看网站前台 ↗</span>
          </a>
          <button
            type="button"
            class="admin-nav-link w-full justify-center !px-0"
            :aria-label="collapsed ? '展开侧边栏' : '收起侧边栏'"
            :title="collapsed ? '展开侧边栏' : '收起侧边栏'"
            @click="toggleSidebar"
          >
            <span class="text-base leading-none">{{ collapsed ? '»' : '«' }}</span>
            <span v-if="!collapsed" class="ml-2 text-xs">收起导航</span>
          </button>
        </div>
      </div>
    </el-aside>

    <el-container class="min-w-0">
      <el-header
        class="flex h-14 items-center justify-between gap-3 border-b border-line bg-white px-4 sm:px-5"
      >
        <div class="flex min-w-0 items-center gap-2">
          <button
            type="button"
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line text-ink-soft md:hidden"
            aria-label="打开后台菜单"
            @click="drawerVisible = true"
          >
            <span class="flex flex-col gap-[4px]" aria-hidden="true">
              <span class="block h-px w-4 bg-current" />
              <span class="block h-px w-4 bg-current" />
              <span class="block h-px w-4 bg-current" />
            </span>
          </button>
          <nav
            class="flex min-w-0 items-center gap-1.5 text-xs text-ink-faint"
            aria-label="后台面包屑"
          >
            <RouterLink to="/" class="shrink-0 hover:text-china">数据驾驶舱</RouterLink>
            <template v-if="currentGroup">
              <span aria-hidden="true" class="text-champagne">/</span>
              <span class="shrink-0">{{ currentGroup }}</span>
            </template>
            <template v-if="currentTitle !== '数据驾驶舱'">
              <span aria-hidden="true" class="text-champagne">/</span>
              <span class="truncate font-medium text-ink" aria-current="page">{{
                currentTitle
              }}</span>
            </template>
          </nav>
        </div>
        <div class="flex shrink-0 items-center gap-3 text-xs text-ink-soft">
          <span class="hidden lg:inline">{{ today }}</span>
          <span class="hidden h-4 w-px bg-line sm:block" aria-hidden="true" />
          <span class="hidden sm:inline">{{ auth.user?.username ?? '管理员' }}</span>
          <el-button size="small" text @click="logout">退出</el-button>
          <span
            class="flex h-7 w-7 items-center justify-center rounded-full bg-warm-ivory text-[11px] font-medium text-china"
            aria-hidden="true"
          >
            {{ (auth.user?.username ?? '管').slice(0, 1).toUpperCase() }}
          </span>
        </div>
      </el-header>

      <el-main class="overflow-auto bg-[#F4F1EB] p-3 sm:p-5">
        <RouterView />
      </el-main>
    </el-container>

    <el-drawer v-model="drawerVisible" title="后台导航" direction="ltr" size="min(280px, 86vw)">
      <div v-for="group in adminMenuGroups" :key="group.group" class="mb-3">
        <p class="admin-section-label">{{ group.group }}</p>
        <RouterLink
          v-for="item in group.items"
          :key="item.to"
          :to="item.to"
          class="admin-nav-link"
          @click="drawerVisible = false"
        >
          {{ item.label }}
        </RouterLink>
      </div>
    </el-drawer>
  </el-container>
</template>
