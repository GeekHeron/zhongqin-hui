<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ApiError, type CharityProjectDetail } from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'
import EmptyState from '../../components/EmptyState.vue'
import PageBreadcrumb from '../../components/PageBreadcrumb.vue'
import SectionHeader from '../../components/SectionHeader.vue'

const route = useRoute()
const project = ref<CharityProjectDetail | null>(null)

onMounted(async () => {
  try {
    project.value = await apiClient.get<CharityProjectDetail, CharityProjectDetail>(
      `/charity/${route.params.id as string}`,
    )
  } catch (error) {
    project.value = null
    ElMessage.error(error instanceof ApiError ? error.message : '加载失败')
  }
})
</script>

<template>
  <div class="portal-container py-10">
    <PageBreadcrumb
      :items="[{ label: '公益互助', to: '/charity' }, { label: project?.title ?? '公益项目' }]"
    />

    <div v-if="!project">
      <EmptyState title="公益项目不存在" description="该项目可能正在审核中" />
      <div class="mt-6 text-center">
        <RouterLink to="/charity" class="portal-btn-primary">返回公益列表</RouterLink>
      </div>
    </div>

    <div v-else>
      <div class="portal-card">
        <h1 class="font-serif text-3xl font-semibold">{{ project.title }}</h1>
        <p class="mt-2 text-sm text-ink-faint">
          主办：{{ project.organizer }}
          <span v-if="project.partnerOrgId"> · 合作机构已关联</span>
        </p>
        <div class="mt-4 rounded-lg border border-warning/30 bg-warning/5 p-3 text-sm text-warning">
          {{ project.disclaimer }}
        </div>
        <div class="mt-4 space-y-3 text-ink-soft">
          <p v-if="project.targetGroup">
            <span class="text-ink-faint">帮扶对象：</span>{{ project.targetGroup }}
          </p>
          <p v-if="project.goalDescription">
            <span class="text-ink-faint">项目目标：</span>{{ project.goalDescription }}
          </p>
          <p v-if="project.progressDescription">
            <span class="text-ink-faint">当前进展：</span>{{ project.progressDescription }}
          </p>
        </div>
      </div>

      <section class="portal-card mt-5">
        <SectionHeader title="项目进展" />
        <div v-if="project.updates.length" class="mt-4 space-y-4">
          <div
            v-for="item in project.updates"
            :key="item.id"
            class="border-b border-line pb-4 last:border-0"
          >
            <div class="flex justify-between gap-3">
              <p class="font-medium">{{ item.title }}</p>
              <span v-if="item.progressPercent !== null" class="text-xs text-china"
                >{{ item.progressPercent }}%</span
              >
            </div>
            <p class="mt-1 text-sm text-ink-soft">{{ item.content }}</p>
            <p class="mt-1 text-xs text-ink-faint">{{ item.createdAt.slice(0, 10) }}</p>
          </div>
        </div>
        <p v-else class="mt-4 text-sm text-ink-faint">暂无进展更新</p>
      </section>

      <div class="mt-6 rounded-lg bg-warm-ivory p-4 text-sm text-ink-soft">
        <p class="font-medium">温馨提示</p>
        <p class="mt-1">本站不提供捐款入口。如需帮扶，请联系项目主办方或相关公益机构核实。</p>
      </div>

      <RouterLink to="/charity" class="portal-btn-outline mt-6 inline-block"
        >返回公益列表</RouterLink
      >
    </div>
  </div>
</template>
