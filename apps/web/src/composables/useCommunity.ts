import type { CommentView, PagedResult, PostView } from '@zqh/shared-types'
import { apiClient } from '@zqh/api-client'

export function postImageUrl(fileId: string): string {
  return `/uploads/${fileId}`
}

export function fetchPosts(params: {
  page: number
  pageSize: number
  filter?: string
  keyword?: string
  province?: string
}): Promise<PagedResult<PostView>> {
  const query = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
  })
  if (params.filter) query.set('filter', params.filter)
  if (params.keyword) query.set('keyword', params.keyword)
  if (params.province) query.set('province', params.province)
  return apiClient.get<PagedResult<PostView>, PagedResult<PostView>>(
    `/community/posts?${query.toString()}`,
  )
}

export function fetchPost(id: string): Promise<PostView> {
  return apiClient.get<PostView, PostView>(`/community/posts/${id}`)
}

export function fetchComments(postId: string): Promise<CommentView[]> {
  return apiClient.get<CommentView[], CommentView[]>(`/community/posts/${postId}/comments`)
}
