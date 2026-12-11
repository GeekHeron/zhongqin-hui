import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { BannerPosition, BannerStatus, Prisma } from '@prisma/client'
import type {
  AdminAuditLogView,
  AdminBannerDetail,
  AdminBannerView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type {
  AdminBannerQueryDto,
  CreateAdminBannerDto,
  UpdateAdminBannerDto,
} from './dto/admin-banners.dto'

const BANNER_INCLUDE = {
  image: { select: { url: true, originalName: true, mimeType: true, deletedAt: true } },
} satisfies Prisma.BannerInclude

type BannerWithImage = Prisma.BannerGetPayload<{ include: typeof BANNER_INCLUDE }>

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
export class AdminBannersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: AdminBannerQueryDto,
    _auth: UserAuthorization,
  ): Promise<PagedResult<AdminBannerView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const where: Prisma.BannerWhereInput = {
      ...(keyword
        ? { OR: [{ title: { contains: keyword } }, { linkUrl: { contains: keyword } }] }
        : {}),
      ...(query.position ? { position: query.position as BannerPosition } : {}),
      ...(query.status ? { status: query.status as BannerStatus } : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.banner.findMany({
        where,
        include: BANNER_INCLUDE,
        orderBy: [{ position: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.banner.count({ where }),
    ])
    return {
      items: rows.map((row) => this.toView(row)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string, _auth: UserAuthorization): Promise<AdminBannerDetail> {
    const banner = await this.findBanner(id)
    const auditRows = await this.prisma.auditLog.findMany({
      where: { targetType: 'BANNER', targetId: id },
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
      ...this.toView(banner),
      auditLogs: auditRows.map((row) => this.toAuditView(row)),
    }
  }

  async create(dto: CreateAdminBannerDto, auth: UserAuthorization): Promise<AdminBannerDetail> {
    await this.assertImage(dto.imageFileId)
    this.assertTimeRange(dto.startAt, dto.endAt)

    const banner = await this.prisma.$transaction(async (tx) => {
      const created = await tx.banner.create({
        data: {
          title: dto.title.trim(),
          imageFileId: dto.imageFileId,
          linkUrl: this.text(dto.linkUrl),
          position: dto.position as BannerPosition,
          sortOrder: dto.sortOrder ?? 0,
          startAt: dto.startAt ? new Date(dto.startAt) : null,
          endAt: dto.endAt ? new Date(dto.endAt) : null,
          status: (dto.status ?? 'INACTIVE') as BannerStatus,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'banner',
          action: 'banner:create',
          targetType: 'BANNER',
          targetId: created.id,
          afterData: {
            title: created.title,
            position: String(created.position),
            sortOrder: created.sortOrder,
            status: String(created.status),
          },
          result: 'SUCCESS',
        },
      })
      return created
    })
    return this.detail(banner.id, auth)
  }

  async update(
    id: string,
    dto: UpdateAdminBannerDto,
    auth: UserAuthorization,
  ): Promise<AdminBannerDetail> {
    const banner = await this.findBanner(id)
    if (dto.imageFileId !== undefined) await this.assertImage(dto.imageFileId)
    if (dto.title !== undefined && !dto.title.trim()) {
      throw new BadRequestException('Banner 标题不能为空')
    }
    const startAt = dto.startAt === undefined ? banner.startAt?.toISOString() : dto.startAt
    const endAt = dto.endAt === undefined ? banner.endAt?.toISOString() : dto.endAt
    this.assertTimeRange(startAt ?? undefined, endAt ?? undefined)

    const data: Prisma.BannerUncheckedUpdateInput = {}
    if (dto.title !== undefined) data.title = dto.title.trim()
    if (dto.imageFileId !== undefined) data.imageFileId = dto.imageFileId
    if (dto.linkUrl !== undefined) data.linkUrl = this.text(dto.linkUrl)
    if (dto.position !== undefined) data.position = dto.position as BannerPosition
    if (dto.sortOrder !== undefined) data.sortOrder = dto.sortOrder
    if (dto.startAt !== undefined) data.startAt = dto.startAt ? new Date(dto.startAt) : null
    if (dto.endAt !== undefined) data.endAt = dto.endAt ? new Date(dto.endAt) : null
    if (dto.status !== undefined) data.status = dto.status as BannerStatus

    await this.prisma.$transaction(async (tx) => {
      await tx.banner.update({ where: { id }, data })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'banner',
          action: 'banner:update',
          targetType: 'BANNER',
          targetId: id,
          beforeData: { title: banner.title, sortOrder: banner.sortOrder },
          afterData: {
            title: dto.title?.trim() ?? banner.title,
            sortOrder: dto.sortOrder ?? banner.sortOrder,
          },
          result: 'SUCCESS',
        },
      })
    })
    return this.detail(id, auth)
  }

  async setStatus(
    id: string,
    status: BannerStatus,
    auth: UserAuthorization,
  ): Promise<AdminBannerDetail> {
    const banner = await this.findBanner(id)
    if (banner.status === status) {
      throw new BadRequestException(
        status === BannerStatus.ACTIVE ? '该 Banner 已启用' : '该 Banner 已停用',
      )
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.banner.update({ where: { id }, data: { status } })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'banner',
          action: status === BannerStatus.ACTIVE ? 'banner:activate' : 'banner:deactivate',
          targetType: 'BANNER',
          targetId: id,
          beforeData: { status: String(banner.status) },
          afterData: { status: String(status) },
          result: 'SUCCESS',
        },
      })
    })
    return this.detail(id, auth)
  }

  async remove(id: string, auth: UserAuthorization): Promise<{ id: string }> {
    const banner = await this.findBanner(id)
    await this.prisma.$transaction(async (tx) => {
      await tx.banner.delete({ where: { id } })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'banner',
          action: 'banner:delete',
          targetType: 'BANNER',
          targetId: id,
          beforeData: {
            title: banner.title,
            position: String(banner.position),
            status: String(banner.status),
          },
          result: 'SUCCESS',
        },
      })
    })
    return { id }
  }

  private async findBanner(id: string): Promise<BannerWithImage> {
    const banner = await this.prisma.banner.findUnique({
      where: { id },
      include: BANNER_INCLUDE,
    })
    if (!banner) throw new NotFoundException('Banner 不存在')
    return banner
  }

  private async assertImage(imageFileId: string): Promise<void> {
    const file = await this.prisma.fileAsset.findUnique({
      where: { id: imageFileId },
      select: { mimeType: true, deletedAt: true },
    })
    if (!file || file.deletedAt) throw new BadRequestException('图片文件不存在')
    if (!file.mimeType.startsWith('image/')) {
      throw new BadRequestException('Banner 只能使用图片文件')
    }
  }

  private assertTimeRange(startAt?: string | null, endAt?: string | null): void {
    if (!startAt || !endAt) return
    const start = new Date(startAt)
    const end = new Date(endAt)
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw new BadRequestException('Banner 展示时间格式无效')
    }
    if (end <= start) throw new BadRequestException('结束时间必须晚于开始时间')
  }

  private text(value: string | undefined | null): string | null {
    const trimmed = value?.trim()
    return trimmed ? trimmed : null
  }

  private toView(banner: BannerWithImage): AdminBannerView {
    return {
      id: banner.id,
      title: banner.title,
      imageFileId: banner.imageFileId,
      imageUrl: banner.image?.deletedAt ? null : (banner.image?.url ?? null),
      imageOriginalName: banner.image?.originalName ?? null,
      linkUrl: banner.linkUrl,
      position: String(banner.position),
      sortOrder: banner.sortOrder,
      startAt: banner.startAt ? banner.startAt.toISOString() : null,
      endAt: banner.endAt ? banner.endAt.toISOString() : null,
      status: String(banner.status),
      createdAt: banner.createdAt.toISOString(),
      updatedAt: banner.updatedAt.toISOString(),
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
