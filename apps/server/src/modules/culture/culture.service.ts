import { Injectable, NotFoundException } from '@nestjs/common'
import type { PagedResult } from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { QueryArticleDto } from './dto/article.dto'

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

@Injectable()
export class CultureService {
  constructor(private readonly prisma: PrismaService) {}

  async categories(): Promise<ArticleCategoryView[]> {
    const categories = await this.prisma.articleCategory.findMany({
      include: { _count: { select: { articles: true } } },
      orderBy: { sortOrder: 'asc' },
    })
    return categories.map((item) => ({
      id: item.id,
      name: item.name,
      slug: item.slug,
      articleCount: item._count.articles,
    }))
  }

  async list(query: QueryArticleDto): Promise<PagedResult<ArticleView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const where: Record<string, unknown> = {
      deletedAt: null,
      status: 'PUBLISHED',
      ...(query.category ? { category: { slug: query.category } } : {}),
      ...(query.keyword
        ? { OR: [{ title: { contains: query.keyword } }, { summary: { contains: query.keyword } }] }
        : {}),
    }
    const [articles, total] = await Promise.all([
      this.prisma.article.findMany({
        where,
        include: { category: { select: { name: true, slug: true } } },
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.article.count({ where }),
    ])
    return {
      items: articles.map((item) => this.toView(item)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string): Promise<ArticleDetail> {
    const article = await this.prisma.article.findFirst({ where: { id, deletedAt: null } })
    if (!article || article.status !== 'PUBLISHED') throw new NotFoundException('文章不存在')
    await this.prisma.article.update({ where: { id }, data: { viewCount: { increment: 1 } } })
    const fresh = await this.prisma.article.findUniqueOrThrow({
      where: { id },
      include: { category: { select: { name: true, slug: true } } },
    })
    return { ...this.toView(fresh), viewCount: fresh.viewCount, content: fresh.content }
  }

  private toView(article: {
    id: string
    title: string
    summary: string | null
    categoryId: string
    category: { name: string; slug: string } | null
    source: string | null
    verificationStatus: string
    viewCount: number
    publishedAt: Date | null
    createdAt: Date
  }): ArticleView {
    return {
      id: article.id,
      title: article.title,
      summary: article.summary,
      categoryId: article.categoryId,
      categoryName: article.category?.name ?? null,
      categorySlug: article.category?.slug ?? null,
      source: article.source,
      verified: Boolean(article.source && article.verificationStatus === 'VERIFIED'),
      viewCount: article.viewCount,
      publishedAt: article.publishedAt?.toISOString() ?? null,
      createdAt: article.createdAt.toISOString(),
    }
  }
}
