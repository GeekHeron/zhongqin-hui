<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import * as echarts from 'echarts/core'
import { BarChart, LineChart, PieChart } from 'echarts/charts'
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { ApiError, type DashboardData } from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import { ElMessage } from 'element-plus'
import PageHeader from '../components/PageHeader.vue'

echarts.use([
  BarChart,
  LineChart,
  PieChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  CanvasRenderer,
])

const data = ref<DashboardData | null>(null)
const loading = ref(true)
const trendEl = ref<HTMLDivElement | null>(null)
const distributionEl = ref<HTMLDivElement | null>(null)
const regionEl = ref<HTMLDivElement | null>(null)
let charts: echarts.ECharts[] = []

const metricCards = [
  { key: 'users', label: '注册宗亲', icon: '人' },
  { key: 'verifiedMembers', label: '认证宗亲', icon: '宗' },
  { key: 'posts', label: '社区动态', icon: '论' },
  { key: 'clans', label: '入驻家族', icon: '谱' },
  { key: 'organizations', label: '宗亲组织', icon: '会' },
  { key: 'enterprises', label: '宗亲企业', icon: '商' },
  { key: 'events', label: '宗亲活动', icon: '聚' },
  { key: 'articles', label: '文化文章', icon: '文' },
  { key: 'charityProjects', label: '公益项目', icon: '善' },
] as const

const todoItems = [
  { key: 'pendingVerifications', label: '宗亲认证', to: '/用户与权限-1-宗亲认证管理' },
  { key: 'pendingOrganizations', label: '组织入驻', to: '/宗亲体系-5-组织入驻审核' },
  { key: 'pendingEnterprises', label: '企业入驻', to: '/商务与公益-1-企业入驻审核' },
  { key: 'pendingPosts', label: '动态审核', to: '/社区运营-0-社区动态管理' },
  { key: 'pendingReports', label: '举报处理', to: '/社区运营-2-举报管理' },
] as const

function renderCharts(): void {
  if (!data.value) return
  charts.forEach((chart) => chart.dispose())
  charts = []

  if (trendEl.value) {
    const chart = echarts.init(trendEl.value)
    chart.setOption({
      tooltip: { trigger: 'axis' },
      grid: { left: 40, right: 16, top: 24, bottom: 28 },
      xAxis: {
        type: 'category',
        data: data.value.userTrend.map((item) => item.date.slice(5)),
        axisLabel: { color: '#8C8278', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        axisLabel: { color: '#8C8278', fontSize: 11 },
        splitLine: { lineStyle: { color: '#F0EBE1' } },
      },
      series: [
        {
          name: '新增注册',
          type: 'line',
          smooth: true,
          data: data.value.userTrend.map((item) => item.count),
          lineStyle: { color: '#9E1B1E', width: 2 },
          areaStyle: { color: 'rgba(158,27,30,.12)' },
          itemStyle: { color: '#9E1B1E' },
        },
      ],
    })
    charts.push(chart)
  }

  if (distributionEl.value) {
    const chart = echarts.init(distributionEl.value)
    chart.setOption({
      tooltip: { trigger: 'item' },
      legend: { bottom: 0, textStyle: { color: '#5C544D', fontSize: 11 } },
      series: [
        {
          name: '内容分布',
          type: 'pie',
          radius: ['40%', '65%'],
          center: ['50%', '42%'],
          data: data.value.contentDistribution,
          itemStyle: { borderColor: '#fff', borderWidth: 2 },
          label: { color: '#5C544D', fontSize: 11 },
        },
      ],
    })
    charts.push(chart)
  }

  if (regionEl.value) {
    const chart = echarts.init(regionEl.value)
    const regions = [...data.value.regionDistribution].reverse()
    chart.setOption({
      tooltip: { trigger: 'axis' },
      grid: { left: 80, right: 20, top: 16, bottom: 24 },
      xAxis: {
        type: 'value',
        minInterval: 1,
        axisLabel: { color: '#8C8278', fontSize: 11 },
        splitLine: { lineStyle: { color: '#F0EBE1' } },
      },
      yAxis: {
        type: 'category',
        data: regions.map((item) => item.name),
        axisLabel: { color: '#5C544D', fontSize: 11 },
      },
      series: [
        {
          name: '组织数',
          type: 'bar',
          data: regions.map((item) => item.value),
          itemStyle: { color: '#C4A46A', borderRadius: [0, 4, 4, 0] },
        },
      ],
    })
    charts.push(chart)
  }
}

function onResize(): void {
  charts.forEach((chart) => chart.resize())
}

onMounted(async () => {
  try {
    data.value = await apiClient.get<DashboardData, DashboardData>('/admin/dashboard')
    setTimeout(renderCharts, 0)
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '加载驾驶舱数据失败')
  } finally {
    loading.value = false
  }
  window.addEventListener('resize', onResize)
})

onUnmounted(() => {
  window.removeEventListener('resize', onResize)
  charts.forEach((chart) => chart.dispose())
  charts = []
})
</script>

<template>
  <div>
    <PageHeader title="数据驾驶舱" description="全部数据由数据库实时聚合，不含任何写死数字">
      <template #actions>
        <span
          class="rounded-full border border-champagne/40 bg-warm-ivory px-2.5 py-1 text-[11px] text-champagne-dark"
        >
          实时聚合 · 无需刷新
        </span>
      </template>
    </PageHeader>

    <el-alert
      v-if="loading"
      type="info"
      :closable="false"
      title="正在加载真实统计数据…"
      class="!mb-3"
    />

    <template v-if="data">
      <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        <div v-for="card in metricCards" :key="card.key" class="admin-stat-card">
          <div class="flex items-center justify-between gap-2">
            <p class="truncate text-xs text-ink-soft">{{ card.label }}</p>
            <span
              class="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-china-light text-[11px] text-china"
              aria-hidden="true"
            >
              {{ card.icon }}
            </span>
          </div>
          <p class="mt-1 font-serif text-2xl font-semibold tabular-nums text-china">
            {{ data.metrics[card.key] }}
          </p>
        </div>
      </div>

      <div class="mt-3 grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
        <div class="admin-card">
          <div class="admin-panel-title -mx-4 -mt-4 mb-3">
            <span>近 30 天注册趋势</span>
            <span class="text-[11px] font-normal text-ink-faint">新增用户</span>
          </div>
          <div ref="trendEl" class="h-56 w-full"></div>
        </div>

        <div class="admin-card">
          <div class="admin-panel-title -mx-4 -mt-4 mb-2">
            <span>待办审核</span>
            <span class="text-[11px] font-normal text-ink-faint">点击直达</span>
          </div>
          <div class="space-y-1.5">
            <RouterLink
              v-for="item in todoItems"
              :key="item.key"
              :to="item.to"
              class="admin-todo-row"
            >
              <span class="truncate text-ink-soft">{{ item.label }}</span>
              <span
                class="shrink-0 font-semibold tabular-nums"
                :class="data.todos[item.key] > 0 ? 'text-warning' : 'text-ink-faint'"
              >
                {{ data.todos[item.key] }} 待处理 →
              </span>
            </RouterLink>
          </div>
        </div>
      </div>

      <div class="mt-3 grid gap-3 lg:grid-cols-2">
        <div class="admin-card">
          <div class="admin-panel-title -mx-4 -mt-4 mb-3">
            <span>组织地区分布</span>
            <span class="text-[11px] font-normal text-ink-faint">已公开组织</span>
          </div>
          <div v-if="data.regionDistribution.length" ref="regionEl" class="h-56 w-full"></div>
          <p v-else class="py-16 text-center text-xs text-ink-faint">暂无已公开组织的地区数据</p>
        </div>

        <div class="admin-card">
          <div class="admin-panel-title -mx-4 -mt-4 mb-3">
            <span>内容分布</span>
            <span class="text-[11px] font-normal text-ink-faint">全站内容</span>
          </div>
          <div ref="distributionEl" class="h-56 w-full"></div>
        </div>
      </div>

      <div class="admin-table-panel mt-3">
        <div class="admin-panel-title">
          <span>最近操作审计</span>
          <span class="text-[11px] font-normal text-ink-faint">最近 8 条</span>
        </div>
        <div v-if="data.auditTrail.length" class="table-scroll">
          <table class="w-full min-w-[640px] text-xs">
            <thead>
              <tr class="border-b border-line text-left text-[11px] text-ink-faint">
                <th class="px-4 py-2">操作</th>
                <th class="px-4 py-2">模块</th>
                <th class="px-4 py-2">操作人</th>
                <th class="px-4 py-2">时间</th>
                <th class="px-4 py-2">结果</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in data.auditTrail"
                :key="row.id"
                class="border-b border-line-soft last:border-0 hover:bg-warm-ivory/60"
              >
                <td class="px-4 py-2">{{ row.action }}</td>
                <td class="px-4 py-2">{{ row.module }}</td>
                <td class="px-4 py-2">{{ row.actorName || '系统' }}</td>
                <td class="px-4 py-2 text-ink-faint">
                  {{ row.createdAt.slice(0, 16).replace('T', ' ') }}
                </td>
                <td
                  class="px-4 py-2"
                  :class="row.result === 'SUCCESS' ? 'text-success' : 'text-danger'"
                >
                  {{ row.result }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="px-4 py-10 text-center text-xs text-ink-faint">暂无审计记录</p>
      </div>
    </template>
  </div>
</template>
