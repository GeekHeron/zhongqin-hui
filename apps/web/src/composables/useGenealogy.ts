import type { PagedResult, ClanView } from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'

export function fetchClans(params: {
  page: number
  pageSize: number
  keyword?: string
  surnameId?: string
}): Promise<PagedResult<ClanView>> {
  const query = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
  })
  if (params.keyword) query.set('keyword', params.keyword)
  if (params.surnameId) query.set('surnameId', params.surnameId)
  return apiClient.get<PagedResult<ClanView>, PagedResult<ClanView>>(
    `/genealogy/clans?${query.toString()}`,
  )
}
