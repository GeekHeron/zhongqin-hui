import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { NotificationType, Prisma } from '@prisma/client'
import type {
  AdminAuditLogView,
  AdminNotificationDetail,
  AdminNotificationView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type {
  AdminNotificationQueryDto,
  CreateAdminNotificationDto,
  MarkAdminNotificationsReadDto,
  UpdateAdminNotificationDto,
} from './dto/admin-notifications.dto'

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
export class AdminNotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: AdminNotificationQueryDto,
    auth: UserAuthorization,
  ): Promise<PagedResult<AdminNotificationView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const where: Prisma.NotificationWhereInput = {
      AND: [this.scopeWhere(auth)],
      ...(keyword
        ? { OR: [{ title: { contains: keyword } }, { content: { contains: keyword } }] }
        : {}),
      ...(query.userId ? { userId: query.userId } : {}),
      ...(query.type ? { type: query.type as NotificationType } : {}),
      ...(query.isRead !== undefined ? { isRead: query.isRead } : {}),
      ...(query.relatedType ? { relatedType: query.relatedType } : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        include: { user: { select: { username: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.notification.count({ where }),
    ])
    return {
      items: rows.map((row) => this.toView(row)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string, auth: UserAuthorization): Promise<AdminNotificationDetail> {
    const notification = await this.findScopedNotification(id, auth)
    const auditRows = await this.prisma.auditLog.findMany({
      where: { targetType: 'NOTIFICATION', targetId: id },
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
      ...this.toView(notification),
      auditLogs: auditRows.map((row) => this.toAuditView(row)),
    }
  }

  async create(
    dto: CreateAdminNotificationDto,
    auth: UserAuthorization,
  ): Promise<AdminNotificationDetail> {
    await this.assertUser(dto.userId)
    const notification = await this.prisma.$transaction(async (tx) => {
      const created = await tx.notification.create({
        data: {
          userId: dto.userId,
          type: dto.type as NotificationType,
          title: dto.title.trim(),
          content: dto.content.trim(),
          relatedType: this.text(dto.relatedType),
          relatedId: dto.relatedId ?? null,
          isRead: false,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'notification',
          action: 'notification:create',
          targetType: 'NOTIFICATION',
          targetId: created.id,
          afterData: {
            userId: created.userId,
            type: String(created.type),
            title: created.title,
          },
          result: 'SUCCESS',
        },
      })
      return created
    })
    return this.detail(notification.id, auth)
  }

  async update(
    id: string,
    dto: UpdateAdminNotificationDto,
    auth: UserAuthorization,
  ): Promise<AdminNotificationDetail> {
    const notification = await this.findScopedNotification(id, auth)
    if (dto.title !== undefined && !dto.title.trim()) {
      throw new BadRequestException('通知标题不能为空')
    }
    if (dto.content !== undefined && !dto.content.trim()) {
      throw new BadRequestException('通知内容不能为空')
    }
    const data: Prisma.NotificationUncheckedUpdateInput = {}
    if (dto.title !== undefined) data.title = dto.title.trim()
    if (dto.content !== undefined) data.content = dto.content.trim()

    await this.prisma.$transaction(async (tx) => {
      await tx.notification.update({ where: { id }, data })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'notification',
          action: 'notification:update',
          targetType: 'NOTIFICATION',
          targetId: id,
          beforeData: { title: notification.title },
          afterData: { title: dto.title?.trim() ?? notification.title },
          result: 'SUCCESS',
        },
      })
    })
    return this.detail(id, auth)
  }

  async markRead(
    dto: MarkAdminNotificationsReadDto,
    auth: UserAuthorization,
  ): Promise<{ updated: number }> {
    const rows = await this.prisma.notification.findMany({
      where: { id: { in: dto.ids }, AND: [this.scopeWhere(auth)] },
      select: { id: true, isRead: true },
    })
    if (rows.length === 0) throw new NotFoundException('没有可操作的通知')
    await this.prisma.$transaction(async (tx) => {
      await tx.notification.updateMany({
        where: { id: { in: rows.map((row) => row.id) } },
        data: { isRead: dto.isRead },
      })
      for (const row of rows) {
        await tx.auditLog.create({
          data: {
            actorId: auth.userId,
            actorName: auth.username,
            module: 'notification',
            action: dto.isRead ? 'notification:mark_read' : 'notification:mark_unread',
            targetType: 'NOTIFICATION',
            targetId: row.id,
            beforeData: { isRead: row.isRead },
            afterData: { isRead: dto.isRead },
            result: 'SUCCESS',
          },
        })
      }
    })
    return { updated: rows.length }
  }

  async remove(id: string, auth: UserAuthorization): Promise<{ id: string }> {
    const notification = await this.findScopedNotification(id, auth)
    await this.prisma.$transaction(async (tx) => {
      await tx.notification.delete({ where: { id } })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'notification',
          action: 'notification:delete',
          targetType: 'NOTIFICATION',
          targetId: id,
          beforeData: { title: notification.title, userId: notification.userId },
          result: 'SUCCESS',
        },
      })
    })
    return { id }
  }

  private scopeWhere(auth: UserAuthorization): Prisma.NotificationWhereInput {
    if (auth.isSuperAdmin || auth.roles.includes('PLATFORM_ADMIN')) return {}
    if (auth.roles.length > 0) return { userId: auth.userId }
    return { id: '__NO_SCOPE__' }
  }

  private async assertUser(userId: string): Promise<void> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true },
    })
    if (!user) throw new BadRequestException('通知接收用户不存在')
  }

  private async findScopedNotification(id: string, auth: UserAuthorization) {
    const notification = await this.prisma.notification.findFirst({
      where: { id, AND: [this.scopeWhere(auth)] },
      include: { user: { select: { username: true } } },
    })
    if (!notification) throw new NotFoundException('通知不存在或不在您的管理范围内')
    return notification
  }

  private text(value: string | undefined | null): string | null {
    const trimmed = value?.trim()
    return trimmed ? trimmed : null
  }

  private toView(notification: {
    id: string
    userId: string
    user: { username: string }
    type: NotificationType
    title: string
    content: string
    relatedType: string | null
    relatedId: string | null
    isRead: boolean
    createdAt: Date
  }): AdminNotificationView {
    return {
      id: notification.id,
      userId: notification.userId,
      username: notification.user.username,
      type: String(notification.type),
      title: notification.title,
      content: notification.content,
      relatedType: notification.relatedType,
      relatedId: notification.relatedId,
      isRead: notification.isRead,
      createdAt: notification.createdAt.toISOString(),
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
