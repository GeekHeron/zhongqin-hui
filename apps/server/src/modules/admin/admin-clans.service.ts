import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { ClanStatus, Prisma, Visibility } from '@prisma/client'
import type {
  AdminAuditLogView,
  AdminClanDetail,
  AdminClanView,
  AdminReviewRecordView,
  CreateAdminClanRequest,
  PagedResult,
  UpdateAdminClanRequest,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type { AdminClanQueryDto, ReviewClanDto } from './dto/admin-clans.dto'

const CLAN_INCLUDE = {
  surname: { select: { name: true } },
  _count: { select: { branches: true, members: true, persons: true } },
} satisfies Prisma.ClanInclude

type ClanWithRelations = Prisma.ClanGetPayload<{ include: typeof CLAN_INCLUDE }>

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
export class AdminClansService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: AdminClanQueryDto,
    auth: UserAuthorization,
  ): Promise<PagedResult<AdminClanView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const andConditions: Prisma.ClanWhereInput[] = [this.scopeWhere(auth)]
    const orConditions: Prisma.ClanWhereInput[] = []
    if (query.hasNativePlace === 'true') {
      andConditions.push({ nativePlace: { not: null } }, { nativePlace: { not: '' } })
    }
    if (query.hasNativePlace === 'false') {
      orConditions.push({ nativePlace: null }, { nativePlace: '' })
    }
    if (keyword) {
      orConditions.push(
        { name: { contains: keyword } },
        { ancestor: { contains: keyword } },
        { nativePlace: { contains: keyword } },
        { hallName: { contains: keyword } },
      )
    }
    const where: Prisma.ClanWhereInput = {
      deletedAt: null,
      AND: andConditions,
      ...(orConditions.length > 0 ? { OR: orConditions } : {}),
      ...(query.surnameId ? { surnameId: query.surnameId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.visibility ? { visibility: query.visibility } : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.clan.findMany({
        where,
        include: CLAN_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.clan.count({ where }),
    ])

    return {
      items: rows.map((row) => this.toView(row)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string, auth: UserAuthorization): Promise<AdminClanDetail> {
    const clan = await this.findScopedClan(id, auth)
    const [auditRows, reviewRows] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: { targetType: 'CLAN', targetId: id },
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
        where: { targetType: 'CLAN', targetId: id },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          action: true,
          fromStatus: true,
          toStatus: true,
          reviewerId: true,
          note: true,
          createdAt: true,
        },
      }),
    ])

    const reviewerIds = [...new Set(reviewRows.map((item) => item.reviewerId))]
    const reviewers = reviewerIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: reviewerIds } },
          select: { id: true, username: true },
        })
      : []
    const reviewerNames = new Map(reviewers.map((item) => [item.id, item.username]))

    return {
      ...this.toView(clan),
      auditLogs: auditRows.map((row) => this.toAuditView(row)),
      reviewRecords: reviewRows.map((row): AdminReviewRecordView => ({
        id: row.id,
        action: String(row.action),
        fromStatus: row.fromStatus,
        toStatus: row.toStatus,
        reviewerName: reviewerNames.get(row.reviewerId) ?? null,
        note: row.note,
        createdAt: row.createdAt.toISOString(),
      })),
    }
  }

  async create(dto: CreateAdminClanRequest, auth: UserAuthorization): Promise<AdminClanDetail> {
    await this.assertSurname(dto.surnameId)

    const clan = await this.prisma.$transaction(async (tx) => {
      const created = await tx.clan.create({
        data: {
          name: dto.name,
          surnameId: dto.surnameId,
          ancestor: dto.ancestor ?? null,
          nativePlace: dto.nativePlace ?? null,
          hallName: dto.hallName ?? null,
          generationPoem: dto.generationPoem ?? null,
          introduction: dto.introduction ?? null,
          visibility: (dto.visibility ?? 'PUBLIC') as Visibility,
          status: (dto.status ?? ClanStatus.PENDING) as ClanStatus,
          createdBy: auth.userId,
          members: {
            create: { userId: auth.userId, role: 'FOUNDER', joinStatus: 'APPROVED' },
          },
        },
      })
      await tx.reviewRecord.create({
        data: {
          targetType: 'CLAN',
          targetId: created.id,
          action: 'SUBMIT',
          fromStatus: null,
          toStatus: String(created.status),
          reviewerId: auth.userId,
          note: '后台创建家族',
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'clan',
          action: 'clan:create',
          targetType: 'CLAN',
          targetId: created.id,
          afterData: { name: created.name, surnameId: created.surnameId, status: created.status },
          result: 'SUCCESS',
        },
      })
      return created
    })

    return this.detail(clan.id, auth)
  }

  async update(
    id: string,
    dto: UpdateAdminClanRequest,
    auth: UserAuthorization,
  ): Promise<AdminClanDetail> {
    const clan = await this.findScopedClan(id, auth)
    if (dto.surnameId) await this.assertSurname(dto.surnameId)

    const data: Prisma.ClanUpdateInput = {}
    for (const key of [
      'name',
      'ancestor',
      'nativePlace',
      'hallName',
      'generationPoem',
      'introduction',
    ] as const) {
      if (dto[key] !== undefined) data[key] = dto[key]
    }
    if (dto.surnameId !== undefined) data.surname = { connect: { id: dto.surnameId } }
    if (dto.visibility !== undefined) data.visibility = dto.visibility as Visibility
    if (dto.status !== undefined) data.status = dto.status as ClanStatus

    await this.prisma.$transaction(async (tx) => {
      await tx.clan.update({ where: { id }, data })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'clan',
          action: 'clan:update',
          targetType: 'CLAN',
          targetId: id,
          beforeData: {
            name: clan.name,
            status: String(clan.status),
            visibility: String(clan.visibility),
          },
          afterData: {
            name: dto.name ?? clan.name,
            status: dto.status ?? String(clan.status),
            visibility: dto.visibility ?? String(clan.visibility),
          },
          result: 'SUCCESS',
        },
      })
    })

    return this.detail(id, auth)
  }

  async remove(id: string, auth: UserAuthorization): Promise<{ id: string }> {
    const clan = await this.findScopedClan(id, auth)
    await this.prisma.$transaction(async (tx) => {
      await tx.clan.update({ where: { id }, data: { deletedAt: new Date() } })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'clan',
          action: 'clan:delete',
          targetType: 'CLAN',
          targetId: id,
          beforeData: { name: clan.name, status: String(clan.status) },
          result: 'SUCCESS',
        },
      })
    })
    return { id }
  }

  /** 审核仅作用于待审核家族；通过后前台可见，驳回/隐藏则不再公开展示。 */
  async review(
    id: string,
    approve: boolean,
    dto: ReviewClanDto,
    auth: UserAuthorization,
  ): Promise<AdminClanDetail> {
    const clan = await this.findScopedClan(id, auth)
    if (clan.status !== ClanStatus.PENDING) throw new BadRequestException('该家族已审核')

    const toStatus = approve ? ClanStatus.ACTIVE : ClanStatus.HIDDEN
    await this.prisma.$transaction(async (tx) => {
      await tx.clan.update({ where: { id }, data: { status: toStatus } })
      await tx.reviewRecord.create({
        data: {
          targetType: 'CLAN',
          targetId: id,
          action: approve ? 'APPROVE' : 'REJECT',
          fromStatus: String(clan.status),
          toStatus: String(toStatus),
          reviewerId: auth.userId,
          note: dto.note ?? null,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'clan',
          action: approve ? 'clan:approve' : 'clan:reject',
          targetType: 'CLAN',
          targetId: id,
          beforeData: { status: String(clan.status) },
          afterData: { status: String(toStatus) },
          result: 'SUCCESS',
          reason: dto.note ?? null,
        },
      })
    })

    return this.detail(id, auth)
  }

  private async assertSurname(surnameId: string): Promise<void> {
    const surname = await this.prisma.surname.findFirst({
      where: { id: surnameId, deletedAt: null },
      select: { id: true },
    })
    if (!surname) throw new BadRequestException('姓氏不存在')
  }

  private async findScopedClan(id: string, auth: UserAuthorization): Promise<ClanWithRelations> {
    const where: Prisma.ClanWhereInput = {
      id,
      deletedAt: null,
      AND: [this.scopeWhere(auth)],
    }
    const clan = await this.prisma.clan.findFirst({ where, include: CLAN_INCLUDE })
    if (!clan) throw new NotFoundException('家族不存在或不在您的管理范围内')
    return clan
  }

  /** 全站 > 地区 > 家族 > 本人 > 拒绝，与全局 RBAC 数据范围保持同一优先级。 */
  private scopeWhere(auth: UserAuthorization): Prisma.ClanWhereInput {
    if (auth.isSuperAdmin || auth.roles.includes('PLATFORM_ADMIN')) return {}

    const region = auth.scopes.find((item) => item.scopeType === 'REGION')
    if (region) {
      const parts = (region.scopeValue ?? '')
        .split('/')
        .map((part) => part.trim())
        .filter(Boolean)
      if (parts.length > 0) {
        return { AND: parts.map((part) => ({ nativePlace: { contains: part } })) }
      }
    }

    const clan = auth.scopes.find((item) => item.scopeType === 'CLAN' && item.scopeId)
    if (clan?.scopeId) return { id: clan.scopeId }

    if (auth.roles.length > 0) return { createdBy: auth.userId }
    return { id: '__NO_SCOPE__' }
  }

  private toView(clan: ClanWithRelations): AdminClanView {
    return {
      id: clan.id,
      name: clan.name,
      surnameId: clan.surnameId,
      surnameName: clan.surname?.name ?? null,
      ancestor: clan.ancestor,
      nativePlace: clan.nativePlace,
      hallName: clan.hallName,
      generationPoem: clan.generationPoem,
      introduction: clan.introduction,
      visibility: String(clan.visibility),
      status: String(clan.status),
      createdBy: clan.createdBy,
      branchCount: clan._count.branches,
      memberCount: clan._count.members,
      personCount: clan._count.persons,
      createdAt: clan.createdAt.toISOString(),
      updatedAt: clan.updatedAt.toISOString(),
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
