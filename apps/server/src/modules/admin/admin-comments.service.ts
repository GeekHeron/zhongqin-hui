import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { CommentStatus, Prisma } from '@prisma/client'
import type {
  AdminAuditLogView,
  AdminCommentDetail,
  AdminCommentView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type { AdminCommentQueryDto } from './dto/admin-comments.dto'

const COMMENT_INCLUDE = {
  post: {
    select: {
      title: true,
      status: true,
      authorId: true,
      regionProvince: true,
      organizationId: true,
      clanId: true,
      deletedAt: true,
    },
  },
  user: { select: { username: true } },
  parent: { select: { content: true } },
} satisfies Prisma.CommentInclude

type CommentWithRelations = Prisma.CommentGetPayload<{ include: typeof COMMENT_INCLUDE }>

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
export class AdminCommentsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: AdminCommentQueryDto,
    auth: UserAuthorization,
  ): Promise<PagedResult<AdminCommentView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const where: Prisma.CommentWhereInput = {
      deletedAt: null,
      AND: [{ post: this.postScopeWhere(auth) }],
      ...(keyword ? { content: { contains: keyword } } : {}),
      ...(query.status ? { status: query.status as CommentStatus } : {}),
      ...(query.postId ? { postId: query.postId } : {}),
      ...(query.userId ? { userId: query.userId } : {}),
      ...(query.topicId ? { post: { topicId: query.topicId } } : {}),
      ...(query.province ? { post: { regionProvince: query.province } } : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.comment.findMany({
        where,
        include: COMMENT_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.comment.count({ where }),
    ])
    return {
      items: rows.map((row) => this.toView(row)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string, auth: UserAuthorization): Promise<AdminCommentDetail> {
    const comment = await this.findScopedComment(id, auth)
    const auditRows = await this.prisma.auditLog.findMany({
      where: { targetType: 'COMMENT', targetId: id },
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
    })
    return {
      ...this.toView(comment),
      auditLogs: auditRows.map((row) => this.toAuditView(row)),
    }
  }

  async approve(id: string, auth: UserAuthorization): Promise<AdminCommentDetail> {
    const comment = await this.findScopedComment(id, auth)
    if (comment.status !== CommentStatus.PENDING) {
      throw new BadRequestException('仅待审核评论可以通过')
    }
    await this.changeStatus(id, CommentStatus.PUBLISHED, 'comment:approve', auth)
    return this.detail(id, auth)
  }

  async hide(id: string, auth: UserAuthorization): Promise<AdminCommentDetail> {
    const comment = await this.findScopedComment(id, auth)
    if (comment.status !== CommentStatus.PUBLISHED) {
      throw new BadRequestException('仅已发布评论可以隐藏')
    }
    await this.changeStatus(id, CommentStatus.HIDDEN, 'comment:hide', auth)
    return this.detail(id, auth)
  }

  async restore(id: string, auth: UserAuthorization): Promise<AdminCommentDetail> {
    const comment = await this.findScopedComment(id, auth)
    if (comment.status !== CommentStatus.HIDDEN) {
      throw new BadRequestException('仅已隐藏评论可以恢复')
    }
    await this.changeStatus(id, CommentStatus.PUBLISHED, 'comment:restore', auth)
    return this.detail(id, auth)
  }

  async remove(id: string, auth: UserAuthorization): Promise<{ id: string }> {
    const comment = await this.findScopedComment(id, auth)
    if (comment.status === CommentStatus.DELETED) {
      throw new BadRequestException('该评论已删除')
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.comment.update({
        where: { id },
        data: { deletedAt: new Date(), status: CommentStatus.DELETED },
      })
      await tx.post.update({
        where: { id: comment.postId },
        data: { commentCount: { decrement: 1 } },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'comment',
          action: 'comment:delete',
          targetType: 'COMMENT',
          targetId: id,
          beforeData: { status: String(comment.status), postId: comment.postId },
          result: 'SUCCESS',
        },
      })
    })
    return { id }
  }

  private async changeStatus(
    id: string,
    toStatus: CommentStatus,
    action: string,
    auth: UserAuthorization,
  ): Promise<void> {
    const comment = await this.findScopedComment(id, auth)
    await this.prisma.$transaction(async (tx) => {
      await tx.comment.update({ where: { id }, data: { status: toStatus } })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'comment',
          action,
          targetType: 'COMMENT',
          targetId: id,
          beforeData: { status: String(comment.status) },
          afterData: { status: String(toStatus) },
          result: 'SUCCESS',
        },
      })
    })
  }

  private async findScopedComment(
    id: string,
    auth: UserAuthorization,
  ): Promise<CommentWithRelations> {
    const comment = await this.prisma.comment.findFirst({
      where: { id, deletedAt: null, AND: [{ post: this.postScopeWhere(auth) }] },
      include: COMMENT_INCLUDE,
    })
    if (!comment) throw new NotFoundException('评论不存在或不在您的管理范围内')
    return comment
  }

  private postScopeWhere(auth: UserAuthorization): Prisma.PostWhereInput {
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

  private toView(comment: CommentWithRelations): AdminCommentView {
    return {
      id: comment.id,
      postId: comment.postId,
      postTitle: comment.post.title,
      userId: comment.userId,
      userName: comment.user.username,
      parentId: comment.parentId,
      parentContent: comment.parent?.content ?? null,
      content: comment.content,
      status: String(comment.status),
      likeCount: comment.likeCount,
      createdAt: comment.createdAt.toISOString(),
      updatedAt: comment.updatedAt.toISOString(),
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
