import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { CommonStatus, Prisma } from '@prisma/client'
import type {
  AdminAuditLogView,
  AdminFriendLinkDetail,
  AdminFriendLinkView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type {
  AdminFriendLinkQueryDto,
  CreateAdminFriendLinkDto,
  UpdateAdminFriendLinkDto,
} from './dto/admin-friend-links.dto'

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
export class AdminFriendLinksService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: AdminFriendLinkQueryDto,
    _auth: UserAuthorization,
  ): Promise<PagedResult<AdminFriendLinkView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const where: Prisma.FriendLinkWhereInput = {
      ...(keyword ? { OR: [{ name: { contains: keyword } }, { url: { contains: keyword } }] } : {}),
      ...(query.status ? { status: query.status as CommonStatus } : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.friendLink.findMany({
        where,
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.friendLink.count({ where }),
    ])
    const logos = await this.loadLogos(rows.map((row) => row.logoFileId))
    return {
      items: rows.map((row) => this.toView(row, logos)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string, _auth: UserAuthorization): Promise<AdminFriendLinkDetail> {
    const link = await this.findLink(id)
    const [auditRows, logos] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: { targetType: 'FRIEND_LINK', targetId: id },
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
      this.loadLogos([link.logoFileId]),
    ])
    return {
      ...this.toView(link, logos),
      auditLogs: auditRows.map((row) => this.toAuditView(row)),
    }
  }

  async create(
    dto: CreateAdminFriendLinkDto,
    auth: UserAuthorization,
  ): Promise<AdminFriendLinkDetail> {
    this.assertUrl(dto.url)
    if (dto.logoFileId) await this.assertImage(dto.logoFileId)

    const link = await this.prisma.$transaction(async (tx) => {
      const created = await tx.friendLink.create({
        data: {
          name: dto.name.trim(),
          url: dto.url.trim(),
          logoFileId: dto.logoFileId ?? null,
          sortOrder: dto.sortOrder ?? 0,
          status: (dto.status ?? 'ACTIVE') as CommonStatus,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'friendlink',
          action: 'friendlink:create',
          targetType: 'FRIEND_LINK',
          targetId: created.id,
          afterData: {
            name: created.name,
            url: created.url,
            sortOrder: created.sortOrder,
            status: String(created.status),
          },
          result: 'SUCCESS',
        },
      })
      return created
    })
    return this.detail(link.id, auth)
  }

  async update(
    id: string,
    dto: UpdateAdminFriendLinkDto,
    auth: UserAuthorization,
  ): Promise<AdminFriendLinkDetail> {
    const link = await this.findLink(id)
    if (dto.name !== undefined && !dto.name.trim()) {
      throw new BadRequestException('友情链接名称不能为空')
    }
    if (dto.url !== undefined) this.assertUrl(dto.url)
    if (dto.logoFileId) await this.assertImage(dto.logoFileId)

    const data: Prisma.FriendLinkUncheckedUpdateInput = {}
    if (dto.name !== undefined) data.name = dto.name.trim()
    if (dto.url !== undefined) data.url = dto.url.trim()
    if (dto.logoFileId !== undefined) data.logoFileId = dto.logoFileId
    if (dto.sortOrder !== undefined) data.sortOrder = dto.sortOrder
    if (dto.status !== undefined) data.status = dto.status as CommonStatus

    await this.prisma.$transaction(async (tx) => {
      await tx.friendLink.update({ where: { id }, data })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'friendlink',
          action: 'friendlink:update',
          targetType: 'FRIEND_LINK',
          targetId: id,
          beforeData: { name: link.name, sortOrder: link.sortOrder },
          afterData: {
            name: dto.name?.trim() ?? link.name,
            sortOrder: dto.sortOrder ?? link.sortOrder,
          },
          result: 'SUCCESS',
        },
      })
    })
    return this.detail(id, auth)
  }

  async setStatus(
    id: string,
    status: CommonStatus,
    auth: UserAuthorization,
  ): Promise<AdminFriendLinkDetail> {
    const link = await this.findLink(id)
    if (link.status === status) {
      throw new BadRequestException(
        status === CommonStatus.ACTIVE ? '该友链已启用' : '该友链已停用',
      )
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.friendLink.update({ where: { id }, data: { status } })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'friendlink',
          action: status === CommonStatus.ACTIVE ? 'friendlink:activate' : 'friendlink:deactivate',
          targetType: 'FRIEND_LINK',
          targetId: id,
          beforeData: { status: String(link.status) },
          afterData: { status: String(status) },
          result: 'SUCCESS',
        },
      })
    })
    return this.detail(id, auth)
  }

  async remove(id: string, auth: UserAuthorization): Promise<{ id: string }> {
    const link = await this.findLink(id)
    await this.prisma.$transaction(async (tx) => {
      await tx.friendLink.delete({ where: { id } })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'friendlink',
          action: 'friendlink:delete',
          targetType: 'FRIEND_LINK',
          targetId: id,
          beforeData: { name: link.name, url: link.url },
          result: 'SUCCESS',
        },
      })
    })
    return { id }
  }

  private assertUrl(url: string): void {
    if (!/^https?:\/\//i.test(url.trim())) {
      throw new BadRequestException('友情链接必须是 http:// 或 https:// 开头的站外链接')
    }
  }

  private async assertImage(fileId: string): Promise<void> {
    const file = await this.prisma.fileAsset.findUnique({
      where: { id: fileId },
      select: { mimeType: true, deletedAt: true },
    })
    if (!file || file.deletedAt) throw new BadRequestException('Logo 图片文件不存在')
    if (!file.mimeType.startsWith('image/')) {
      throw new BadRequestException('Logo 只能使用图片文件')
    }
  }

  private async loadLogos(fileIds: Array<string | null>): Promise<Map<string, string>> {
    const ids = [...new Set(fileIds.filter((id): id is string => Boolean(id)))]
    if (ids.length === 0) return new Map()
    const files = await this.prisma.fileAsset.findMany({
      where: { id: { in: ids } },
      select: { id: true, url: true, deletedAt: true },
    })
    return new Map(files.filter((file) => !file.deletedAt).map((file) => [file.id, file.url]))
  }

  private async findLink(id: string) {
    const link = await this.prisma.friendLink.findUnique({ where: { id } })
    if (!link) throw new NotFoundException('友情链接不存在')
    return link
  }

  private toView(
    link: {
      id: string
      name: string
      url: string
      logoFileId: string | null
      sortOrder: number
      status: CommonStatus
      createdAt: Date
      updatedAt: Date
    },
    logos: Map<string, string>,
  ): AdminFriendLinkView {
    return {
      id: link.id,
      name: link.name,
      url: link.url,
      logoFileId: link.logoFileId,
      logoUrl: link.logoFileId ? (logos.get(link.logoFileId) ?? null) : null,
      sortOrder: link.sortOrder,
      status: String(link.status),
      createdAt: link.createdAt.toISOString(),
      updatedAt: link.updatedAt.toISOString(),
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
