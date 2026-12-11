export interface ArticleCategoryView {
  id: string
  name: string
  slug: string
  articleCount: number
}

export interface ArticleView {
  id: string
  title: string
  summary: string | null
  categoryId: string
  categoryName: string | null
  categorySlug: string | null
  source: string | null
  verified: boolean
  viewCount: number
  publishedAt: string | null
  createdAt: string
}

export interface ArticleDetail extends ArticleView {
  content: string
}
