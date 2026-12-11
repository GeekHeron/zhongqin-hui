import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { PublicStats } from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'

export const useAppStore = defineStore('app', () => {
  const stats = ref<PublicStats | null>(null)
  const siteConfig = ref<{ name: string; slogan: string; disclaimer: string } | null>(null)
  const loading = ref(false)

  async function loadPublicData(): Promise<void> {
    loading.value = true
    try {
      const [statsResult, configResult] = await Promise.all([
        apiClient.get<PublicStats, PublicStats>('/meta/stats'),
        apiClient.get<
          { name: string; slogan: string; disclaimer: string },
          { name: string; slogan: string; disclaimer: string }
        >('/meta/config'),
      ])
      stats.value = statsResult
      siteConfig.value = configResult
    } catch {
      // 接口失败时保持 null，页面显示「—」，不编造统计数据
      stats.value = null
    } finally {
      loading.value = false
    }
  }

  return { stats, siteConfig, loading, loadPublicData }
})
