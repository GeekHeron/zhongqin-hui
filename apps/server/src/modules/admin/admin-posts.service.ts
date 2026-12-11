import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { PostStatus, PostVisibility, Prisma } from '@prisma/client'
import type {
  AdminAuditLogView,
  AdminPostDetail,
  AdminPostView,
  AdminReviewRecordView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type {
  AdminPostQueryDto,
  ReviewAdminPostDto,
  UpdateAdminPostDto,
} from './dto/admin-posts.dto'

const POST_INCLUDE = {
  author: { select: { username: true } },
  topic: { select: { name: true } },
  images: {
    orderBy: { sortOrder: 'asc' },
    include: { file: { select: { url: true } } },
  },
} satisfies Prisma.PostInclude

type PostWithRelations = Prisma.PostGetPayload<{ include: typeof POST_INCLUDE }>

interface AuditRow {
  id: string
  action: string
  module: string
  actorName: string | null
  result: string
  reason: string | null
  createdAt: Date
}

@Injectable()
export class AdminPostsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: AdminPostQueryDto,
    auth: UserAuthorization,
  ): Promise<PagedResult<AdminPostView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const orConditions: Prisma.PostWhereInput[] = []
    if (keyword) {
      orConditions.push({ title: { contains: keyword } }, { content: { contains: keyword } })
    }
    const where: Prisma.PostWhereInput = {
      deletedAt: null,
      AND: [this.scopeWhere(auth)],
      ...(orConditions.length > 0 ? { OR: orConditions } : {}),
      ...(query.status ? { status: query.status as PostStatus } : {}),
      ...(query.visibility ? { visibility: query.visibility as PostVisibility } : {}),
      ...(query.topicId ? { topicId: query.topicId } : {}),
      ...(query.clanId ? { clanId: query.clanId } : {}),
      ...(query.organizationId ? { organizationId: query.organizationId } : {}),
      ...(query.province ? { regionProvince: query.province } : {}),
      ...(query.city ? { regionCity: query.city } : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.post.findMany({
        where,
        include: POST_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.post.count({ where }),
    ])
    const userNames = await this.loadUserNames(rows.map((row) => row.reviewedBy))
    return {
      items: rows.map((row) => this.toView(row, userNames)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string, auth: UserAuthorization): Promise<AdminPostDetail> {
    const post = await this.findScopedPost(id, auth)
    const [auditRows, reviewRows] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: { targetType: 'POST', targetId: id },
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
        where: { targetType: 'POST', targetId: id },
        orderBy: { createdAt: 'desc' },
      }),
    ])
    const userNames = await this.loadUserNames([
      post.reviewedBy,
      ...reviewRows.map((row) => row.reviewerId),
    ])
    return {
      ...this.toView(post, userNames),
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

  async update(
    id: string,
    dto: UpdateAdminPostDto,
    auth: UserAuthorization,
  ): Promise<AdminPostDetail> {
    const post = await this.findScopedPost(id, auth)
    if (post.status === PostStatus.DELETED) throw new BadRequestException('已删除动态不能编辑')
    if (dto.content !== undefined && !dto.content.trim()) {
      throw new BadRequestException('动态内容不能为空')
    }
    if (dto.topicId) await this.assertTopic(dto.topicId)

    const data: Prisma.PostUncheckedUpdateInput = {}
    if (dto.title !== undefined) data.title = dto.title.trim() || null
    if (dto.content !== undefined) data.content = dto.content.trim()
    if (dto.visibility !== undefined) data.visibility = dto.visibility as PostVisibility
    if (dto.topicId !== undefined) data.topicId = dto.topicId
    if (dto.regionProvince !== undefined) data.regionProvince = this.text(dto.regionProvince)
    if (dto.regionCity !== undefined) data.regionCity = this.text(dto.regionCity)

    await this.prisma.$transaction(async (tx) => {
      await tx.post.update({ where: { id }, data })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'post',
          action: 'post:update',
          targetType: 'POST',
          targetId: id,
          beforeData: { title: post.title, status: String(post.status) },
          afterData: { title: dto.title?.trim() ?? post.title },
          result: 'SUCCESS',
        },
      })
    })
    return this.detail(id, auth)
  }

  async approve(
    id: string,
    dto: ReviewAdminPostDto,
    auth: UserAuthorization,
  ): Promise<AdminPostDetail> {
    const post = await this.findScopedPost(id, auth)
    if (post.status !== PostStatus.PENDING) {
      throw new BadRequestException('仅待审核动态可以审核通过')
    }
    return this.changeStatus(
      id,
      PostStatus.PUBLISHED,
      dto.note?.trim() ?? null,
      'APPROVE',
      'post:approve',
      auth,
    )
  }

  async reject(
    id: string,
    dto: ReviewAdminPostDto,
    auth: UserAuthorization,
  ): Promise<AdminPostDetail> {
    const post = await this.findScopedPost(id, auth)
    if (post.status !== PostStatus.PENDING) {
      throw new BadRequestException('该动态已处理，不能驳回')
    }
    return this.changeStatus(
      id,
      PostStatus.REJECTED,
      dto.note?.trim() ?? null,
      'REJECT',
      'post:reject',
      auth,
    )
  }

  async hide(id: string, auth: UserAuthorization): Promise<AdminPostDetail> {
    const post = await this.findScopedPost(id, auth)
    if (post.status !== PostStatus.PUBLISHED) {
      throw new BadRequestException('仅已发布动态可以隐藏')
    }
    await this.statusAudit(id, PostStatus.PUBLISHED, PostStatus.HIDDEN, 'post:hide', null, auth)
    return this.detail(id, auth)
  }

  async restore(id: string, auth: UserAuthorization): Promise<AdminPostDetail> {
    const post = await this.findScopedPost(id, auth)
    if (post.status !== PostStatus.HIDDEN && post.status !== PostStatus.REJECTED) {
      throw new BadRequestException('仅已隐藏或已驳回动态可以恢复发布')
    }
    await this.statusAudit(id, post.status, PostStatus.PUBLISHED, 'post:restore', null, auth)
    return this.detail(id, auth)
  }

  async remove(id: string, auth: UserAuthorization): Promise<{ id: string }> {
    const post = await this.findScopedPost(id, auth)
    if (post.status === PostStatus.DELETED) throw new BadRequestException('该动态已删除')
    await this.prisma.$transaction(async (tx) => {
      await tx.post.update({
        where: { id },
        data: { deletedAt: new Date(), status: PostStatus.DELETED },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'post',
          action: 'post:delete',
          targetType: 'POST',
          targetId: id,
          beforeData: { title: post.title, status: String(post.status) },
          result: 'SUCCESS',
        },
      })
    })
    return { id }
  }

  private async changeStatus(
    id: string,
    toStatus: PostStatus,
    note: string | null,
    reviewAction: 'APPROVE' | 'REJECT',
    action: string,
    auth: UserAuthorization,
  ): Promise<AdminPostDetail> {
    const post = await this.findScopedPost(id, auth)
    await this.prisma.$transaction(async (tx) => {
      await tx.post.update({
        where: { id },
        data: {
          status: toStatus,
          reviewedBy: auth.userId,
          reviewedAt: new Date(),
          reviewNote: note,
          ...(toStatus === PostStatus.PUBLISHED && !post.publishedAt
            ? { publishedAt: new Date() }
            : {}),
        },
      })
      await tx.reviewRecord.create({
        data: {
          targetType: 'POST',
          targetId: id,
          action: reviewAction,
          fromStatus: String(post.status),
          toStatus: String(toStatus),
          reviewerId: auth.userId,
          note,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'post',
          action,
          targetType: 'POST',
          targetId: id,
          beforeData: { status: String(post.status) },
          afterData: { status: String(toStatus) },
          result: 'SUCCESS',
          reason: note,
        },
      })
    })
    return this.detail(id, auth)
  }

  private async statusAudit(
    id: string,
    fromStatus: PostStatus,
    toStatus: PostStatus,
    action: string,
    reason: string | null,
    auth: UserAuthorization,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.post.update({ where: { id }, data: { status: toStatus } })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'post',
          action,
          targetType: 'POST',
          targetId: id,
          beforeData: { status: String(fromStatus) },
          afterData: { status: String(toStatus) },
          result: 'SUCCESS',
          reason,
        },
      })
    })
  }

  private async assertTopic(topicId: string): Promise<void> {
    const topic = await this.prisma.topic.findFirst({
      where: { id: topicId, deletedAt: null },
      select: { id: true },
    })
    if (!topic) throw new BadRequestException('话题不存在')
  }

  private async findScopedPost(id: string, auth: UserAuthorization): Promise<PostWithRelations> {
    const post = await this.prisma.post.findFirst({
      where: { id, deletedAt: null, AND: [this.scopeWhere(auth)] },
      include: POST_INCLUDE,
    })
    if (!post) throw new NotFoundException('动态不存在或不在您的管理范围内')
    return post
  }

  private scopeWhere(auth: UserAuthorization): Prisma.PostWhereInput {
    if (
      auth.isSuperAdmin ||
      auth.roles.includes('PLATFORM_ADMIN') ||
      auth.roles.includes('CONTENT_REVIEWER')
    ) {
      return {}
    }
    const region = auth.scopes.find((item) => item.scopeType === 'REGION')
    if (region) {
      const parts = (region.scopeValue ?? '')
        .split('/')
        .map((part) => part.trim())
        .filter(Boolean)
      if (parts.length > 0) {
        return {
          AND: [{ regionProvince: parts[0] }, ...(parts[1] ? [{ regionCity: parts[1] }] : [])],
        }
      }
    }
    const organization = auth.scopes.find(
      (item) => item.scopeType === 'ORGANIZATION' && item.scopeId,
    )
    if (organization?.scopeId) return { organizationId: organization.scopeId }
    const clan = auth.scopes.find((item) => item.scopeType === 'CLAN' && item.scopeId)
    if (clan?.scopeId) return { clanId: clan.scopeId }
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

  private toView(post: PostWithRelations, userNames: Map<string, string>): AdminPostView {
    return {
      id: post.id,
      authorId: post.authorId,
      authorName: post.author.username,
      title: post.title,
      content: post.content,
      status: String(post.status),
      visibility: String(post.visibility),
      topicId: post.topicId,
      topicName: post.topic?.name ?? null,
      clanId: post.clanId,
      organizationId: post.organizationId,
      regionProvince: post.regionProvince,
      regionCity: post.regionCity,
      likeCount: post.likeCount,
      commentCount: post.commentCount,
      favoriteCount: post.favoriteCount,
      shareCount: post.shareCount,
      images: post.images.map((image) => image.file.url),
      reviewedByName: post.reviewedBy ? (userNames.get(post.reviewedBy) ?? null) : null,
      reviewedAt: post.reviewedAt ? post.reviewedAt.toISOString() : null,
      reviewNote: post.reviewNote,
      createdAt: post.createdAt.toISOString(),
      publishedAt: post.publishedAt?.toISOString() ?? null,
      updatedAt: post.updatedAt.toISOString(),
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
