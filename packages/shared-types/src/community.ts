export interface PostView {
  id: string
  authorId: string
  authorName: string
  title: string | null
  content: string
  status: string
  visibility: string
  regionProvince: string | null
  regionCity: string | null
  topicId: string | null
  likeCount: number
  commentCount: number
  favoriteCount: number
  shareCount: number
  images: string[]
  createdAt: string
  publishedAt: string | null
}

export interface CommentView {
  id: string
  postId: string
  userId: string
  userName: string
  parentId: string | null
  content: string
  likeCount: number
  createdAt: string
}

export interface CreatePostRequest {
  title?: string
  content: string
  status?: string
  visibility?: string
  topicId?: string
  regionProvince?: string
  regionCity?: string
  imageIds?: string[]
}

export interface UploadResult {
  id: string
  url: string
  originalName: string
  mimeType: string
  size: number
}
