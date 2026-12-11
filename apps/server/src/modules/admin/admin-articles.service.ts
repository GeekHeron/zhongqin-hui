import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { ArticleStatus, Prisma, VerificationStatus } from '@prisma/client'
import type {
  AdminArticleDetail,
  AdminArticleView,
  AdminAuditLogView,
  AdminReviewRecordView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type {
  AdminArticleQueryDto,
  CreateAdminArticleDto,
  ReviewAdminArticleDto,
  UpdateAdminArticleDto,
} from './dto/admin-articles.dto'

const ARTICLE_INCLUDE = {
  category: { select: { name: true, slug: true } },
  author: { select: { username: true } },
} satisfies Prisma.ArticleInclude

type ArticleWithRelations = Prisma.ArticleGetPayload<{ include: typeof ARTICLE_INCLUDE }>

interface AuditRow {
  id: string
  action: string
  module: string
  actorName: string | null
  result: string
  reason: string | null
  createdAt: Date
}

/**
 * 后台文章与新闻管理。新闻是 category.slug='news' 的文章子集，不另建表；
 * 核实状态为 VERIFIED 时必须填写资料来源，杜绝无来源的“虚构史料”。
 */
@Injectable()
export class AdminArticlesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: AdminArticleQueryDto,
    auth: UserAuthorization,
    newsOnly = false,
  ): Promise<PagedResult<AdminArticleView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const orConditions: Prisma.ArticleWhereInput[] = []
    if (keyword) {
      orConditions.push(
        { title: { contains: keyword } },
        { summary: { contains: keyword } },
        { source: { contains: keyword } },
      )
    }
    const where: Prisma.ArticleWhereInput = {
      deletedAt: null,
      AND: [this.scopeWhere(auth), ...(newsOnly ? [{ category: { slug: 'news' } }] : [])],
      ...(orConditions.length > 0 ? { OR: orConditions } : {}),
      ...(query.status ? { status: query.status as ArticleStatus } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.categorySlug ? { category: { slug: query.categorySlug } } : {}),
      ...(query.verificationStatus
        ? { verificationStatus: query.verificationStatus as VerificationStatus }
        : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.article.findMany({
        where,
        include: ARTICLE_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.article.count({ where }),
    ])
    const userNames = await this.loadUserNames(rows.map((row) => row.reviewerId))
    return {
      items: rows.map((row) => this.toView(row, userNames)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string, auth: UserAuthorization, newsOnly = false): Promise<AdminArticleDetail> {
    const article = await this.findScopedArticle(id, auth, newsOnly)
    const [auditRows, reviewRows] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: { targetType: 'ARTICLE', targetId: id },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: {
          id: true,
          action: true,
          module: true,
          actorName: true,
          result: true,
          reason: true,
          createdAt: true,
        },
      }),
      this.prisma.reviewRecord.findMany({
        where: { targetType: 'ARTICLE', targetId: id },
        orderBy: { createdAt: 'desc' },
      }),
    ])
    const userNames = await this.loadUserNames([
      article.reviewerId,
      ...reviewRows.map((row) => row.reviewerId),
    ])
    return {
      ...this.toView(article, userNames),
      reviewRecords: reviewRows.map((row): AdminReviewRecordView => ({
        id: row.id,
        action: String(row.action),
        fromStatus: row.fromStatus,
        toStatus: row.toStatus,
        reviewerName: userNames.get(row.reviewerId) ?? null,
        note: row.note,
        createdAt: row.createdAt.toISOString(),
      })),
      auditLogs: auditRows.map((row) => this.toAuditView(row)),
    }
  }

  async create(
    dto: CreateAdminArticleDto,
    auth: UserAuthorization,
    newsOnly = false,
  ): Promise<AdminArticleDetail> {
    const categoryId = newsOnly
      ? await this.newsCategoryId()
      : await this.assertCategory(dto.categoryId)
    this.assertSource(dto.verificationStatus, dto.source)
    if (dto.authorId) await this.assertAuthor(dto.authorId)

    const article = await this.prisma.$transaction(async (tx) => {
      const created = await tx.article.create({
        data: {
          categoryId,
          authorId: dto.authorId ?? auth.userId,
          title: dto.title.trim(),
          summary: this.text(dto.summary),
          content: dto.content.trim(),
          source: this.text(dto.source),
          verificationStatus: (dto.verificationStatus ?? 'UNVERIFIED') as VerificationStatus,
          status: (dto.status ?? 'PENDING') as ArticleStatus,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'article',
          action: newsOnly ? 'news:create' : 'article:create',
          targetType: 'ARTICLE',
          targetId: created.id,
          afterData: {
            title: created.title,
            categoryId: created.categoryId,
            status: String(created.status),
            verificationStatus: String(created.verificationStatus),
            hasSource: Boolean(created.source),
          },
          result: 'SUCCESS',
        },
      })
      return created
    })
    return this.detail(article.id, auth, newsOnly)
  }

  async update(
    id: string,
    dto: UpdateAdminArticleDto,
    auth: UserAuthorization,
    newsOnly = false,
  ): Promise<AdminArticleDetail> {
    const article = await this.findScopedArticle(id, auth, newsOnly)
    const nextStatus = dto.verificationStatus ?? String(article.verificationStatus)
    const nextSource = dto.source !== undefined ? this.text(dto.source) : article.source
    this.assertSource(nextStatus, nextSource ?? undefined)
    if (dto.title !== undefined && !dto.title.trim()) {
      throw new BadRequestException('文章标题不能为空')
    }
    if (dto.content !== undefined && !dto.content.trim()) {
      throw new BadRequestException('文章正文不能为空')
    }

    const data: Prisma.ArticleUncheckedUpdateInput = {}
    if (dto.title !== undefined) data.title = dto.title.trim()
    if (dto.content !== undefined) data.content = dto.content.trim()
    if (dto.summary !== undefined) data.summary = this.text(dto.summary)
    if (dto.source !== undefined) data.source = this.text(dto.source)
    if (dto.verificationStatus !== undefined) {
      data.verificationStatus = dto.verificationStatus as VerificationStatus
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.article.update({ where: { id }, data })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'article',
          action: newsOnly ? 'news:update' : 'article:update',
          targetType: 'ARTICLE',
          targetId: id,
          beforeData: {
            title: article.title,
            verificationStatus: String(article.verificationStatus),
          },
          afterData: {
            title: dto.title?.trim() ?? article.title,
            verificationStatus: nextStatus,
            hasSource: Boolean(nextSource),
          },
          result: 'SUCCESS',
        },
      })
    })
    return this.detail(id, auth, newsOnly)
  }

  async approve(
    id: string,
    dto: ReviewAdminArticleDto,
    auth: UserAuthorization,
    newsOnly = false,
  ): Promise<AdminArticleDetail> {
    const article = await this.findScopedArticle(id, auth, newsOnly)
    if (!this.isReviewable(article.status)) {
      throw new BadRequestException('仅草稿或待审核文章可以审核通过')
    }
    return this.changeStatus(
      id,
      ArticleStatus.PUBLISHED,
      dto.note?.trim() ?? null,
      'APPROVE',
      newsOnly ? 'news:approve' : 'article:approve',
      auth,
      newsOnly,
    )
  }

  async reject(
    id: string,
    dto: ReviewAdminArticleDto,
    auth: UserAuthorization,
    newsOnly = false,
  ): Promise<AdminArticleDetail> {
    const article = await this.findScopedArticle(id, auth, newsOnly)
    if (!this.isReviewable(article.status)) {
      throw new BadRequestException('该文章已处理，不能驳回')
    }
    return this.changeStatus(
      id,
      ArticleStatus.REJECTED,
      dto.note?.trim() ?? null,
      'REJECT',
      newsOnly ? 'news:reject' : 'article:reject',
      auth,
      newsOnly,
    )
  }

  async hide(id: string, auth: UserAuthorization, newsOnly = false): Promise<AdminArticleDetail> {
    const article = await this.findScopedArticle(id, auth, newsOnly)
    if (article.status !== ArticleStatus.PUBLISHED) {
      throw new BadRequestException('仅已发布文章可以下线')
    }
    return this.changeStatus(
      id,
      ArticleStatus.HIDDEN,
      null,
      'REJECT',
      newsOnly ? 'news:hide' : 'article:hide',
      auth,
      newsOnly,
    )
  }

  async restore(
    id: string,
    auth: UserAuthorization,
    newsOnly = false,
  ): Promise<AdminArticleDetail> {
    const article = await this.findScopedArticle(id, auth, newsOnly)
    if (article.status !== ArticleStatus.HIDDEN && article.status !== ArticleStatus.REJECTED) {
      throw new BadRequestException('仅已下线或已驳回文章可以恢复')
    }
    return this.changeStatus(
      id,
      ArticleStatus.PUBLISHED,
      null,
      'APPROVE',
      newsOnly ? 'news:restore' : 'article:restore',
      auth,
      newsOnly,
    )
  }

  async remove(id: string, auth: UserAuthorization, newsOnly = false): Promise<{ id: string }> {
    const article = await this.findScopedArticle(id, auth, newsOnly)
    await this.prisma.$transaction(async (tx) => {
      await tx.article.update({ where: { id }, data: { deletedAt: new Date() } })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'article',
          action: newsOnly ? 'news:delete' : 'article:delete',
          targetType: 'ARTICLE',
          targetId: id,
          beforeData: { title: article.title, status: String(article.status) },
          result: 'SUCCESS',
        },
      })
    })
    return { id }
  }

  private async changeStatus(
    id: string,
    toStatus: ArticleStatus,
    note: string | null,
    reviewAction: 'APPROVE' | 'REJECT',
    action: string,
    auth: UserAuthorization,
    newsOnly: boolean,
  ): Promise<AdminArticleDetail> {
    const article = await this.findScopedArticle(id, auth, newsOnly)
    await this.prisma.$transaction(async (tx) => {
      await tx.article.update({
        where: { id },
        data: {
          status: toStatus,
          reviewerId: auth.userId,
          reviewedAt: new Date(),
          reviewNote: note,
          ...(toStatus === ArticleStatus.PUBLISHED && !article.publishedAt
            ? { publishedAt: new Date() }
            : {}),
        },
      })
      await tx.reviewRecord.create({
        data: {
          targetType: 'ARTICLE',
          targetId: id,
          action: reviewAction,
          fromStatus: String(article.status),
          toStatus: String(toStatus),
          reviewerId: auth.userId,
          note,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'article',
          action,
          targetType: 'ARTICLE',
          targetId: id,
          beforeData: { status: String(article.status) },
          afterData: { status: String(toStatus) },
          result: 'SUCCESS',
          reason: note,
        },
      })
    })
    return this.detail(id, auth, newsOnly)
  }

  private isReviewable(status: ArticleStatus): boolean {
    return status === ArticleStatus.DRAFT || status === ArticleStatus.PENDING
  }

  private assertSource(verificationStatus: string | undefined, source: string | undefined): void {
    if (verificationStatus === 'VERIFIED' && !source?.trim()) {
      throw new BadRequestException('标记已核实必须填写资料来源，禁止无来源史料')
    }
  }

  private async assertCategory(categoryId: string | undefined): Promise<string> {
    if (!categoryId) throw new BadRequestException('请选择文章分类')
    const category = await this.prisma.articleCategory.findUnique({
      where: { id: categoryId },
      select: { id: true },
    })
    if (!category) throw new BadRequestException('文章分类不存在')
    return categoryId
  }

  private async newsCategoryId(): Promise<string> {
    const category = await this.prisma.articleCategory.findUnique({
      where: { slug: 'news' },
      select: { id: true },
    })
    if (!category) throw new BadRequestException('新闻分类不存在，请先执行种子脚本')
    return category.id
  }

  private async assertAuthor(authorId: string): Promise<void> {
    const user = await this.prisma.user.findFirst({
      where: { id: authorId, deletedAt: null },
      select: { id: true },
    })
    if (!user) throw new BadRequestException('作者用户不存在')
  }

  private async findScopedArticle(
    id: string,
    auth: UserAuthorization,
    newsOnly: boolean,
  ): Promise<ArticleWithRelations> {
    const article = await this.prisma.article.findFirst({
      where: {
        id,
        deletedAt: null,
        AND: [this.scopeWhere(auth), ...(newsOnly ? [{ category: { slug: 'news' } }] : [])],
      },
      include: ARTICLE_INCLUDE,
    })
    if (!article) throw new NotFoundException('文章不存在或不在您的管理范围内')
    return article
  }

  private scopeWhere(auth: UserAuthorization): Prisma.ArticleWhereInput {
    if (auth.isSuperAdmin || auth.roles.includes('PLATFORM_ADMIN')) return {}
    // 内容审核员负责全站内容审核，可见全部文章
    if (auth.roles.includes('CONTENT_REVIEWER')) return {}
    if (auth.roles.length > 0) return { authorId: auth.userId }
    return { id: '__NO_SCOPE__' }
  }

  private async loadUserNames(ids: Array<string | null>): Promise<Map<string, string>> {
    const uniqueIds = [...new Set(ids.filter((id): id is string => Boolean(id)))]
    if (uniqueIds.length === 0) return new Map()
    const users = await this.prisma.user.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true, username: true },
    })
    return new Map(users.map((item) => [item.id, item.username]))
  }

  private text(value: string | undefined | null): string | null {
    const trimmed = value?.trim()
    return trimmed ? trimmed : null
  }

  private toView(article: ArticleWithRelations, userNames: Map<string, string>): AdminArticleView {
    return {
      id: article.id,
      title: article.title,
      summary: article.summary,
      content: article.content,
      categoryId: article.categoryId,
      categoryName: article.category?.name ?? null,
      categorySlug: article.category?.slug ?? null,
      authorId: article.authorId,
      authorName: article.author?.username ?? null,
      source: article.source,
      verificationStatus: String(article.verificationStatus),
      status: String(article.status),
      viewCount: article.viewCount,
      publishedAt: article.publishedAt?.toISOString() ?? null,
      reviewerName: article.reviewerId ? (userNames.get(article.reviewerId) ?? null) : null,
      reviewedAt: article.reviewedAt ? article.reviewedAt.toISOString() : null,
      reviewNote: article.reviewNote,
      createdAt: article.createdAt.toISOString(),
      updatedAt: article.updatedAt.toISOString(),
    }
  }

  private toAuditView(row: AuditRow): AdminAuditLogView {
    return {
      id: row.id,
      action: row.action,
      module: row.module,
      actorName: row.actorName,
      result: String(row.result),
      reason: row.reason,
      createdAt: row.createdAt.toISOString(),
    }
  }
}
