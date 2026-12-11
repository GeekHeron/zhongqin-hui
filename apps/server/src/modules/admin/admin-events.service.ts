import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { EventCategory, EventStatus, Prisma, RegistrationStatus } from '@prisma/client'
import type {
  AdminAuditLogView,
  AdminEventDetail,
  AdminEventView,
  AdminReviewRecordView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type {
  AdminEventQueryDto,
  CreateAdminEventDto,
  ReviewAdminEventDto,
  UpdateAdminEventDto,
} from './dto/admin-events.dto'

const EVENT_INCLUDE = {
  organizer: { select: { name: true, province: true, city: true, deletedAt: true } },
  clan: { select: { name: true } },
  _count: { select: { registrations: true, checkins: true } },
} satisfies Prisma.EventInclude

type EventWithRelations = Prisma.EventGetPayload<{ include: typeof EVENT_INCLUDE }>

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
 * 后台活动管理。服务端强制校验时间顺序、报名截止时间与人数上限；
 * 状态变更走专用审核动作，编辑接口不直接发布活动。
 */
@Injectable()
export class AdminEventsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: AdminEventQueryDto,
    auth: UserAuthorization,
  ): Promise<PagedResult<AdminEventView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const orConditions: Prisma.EventWhereInput[] = []
    if (keyword) {
      orConditions.push(
        { title: { contains: keyword } },
        { location: { contains: keyword } },
        { description: { contains: keyword } },
      )
    }
    const where: Prisma.EventWhereInput = {
      deletedAt: null,
      AND: [this.scopeWhere(auth)],
      ...(orConditions.length > 0 ? { OR: orConditions } : {}),
      ...(query.status ? { status: query.status as EventStatus } : {}),
      ...(query.category ? { category: query.category as EventCategory } : {}),
      ...(query.organizerId ? { organizerId: query.organizerId } : {}),
      ...(query.clanId ? { clanId: query.clanId } : {}),
      ...(query.province ? { province: query.province } : {}),
      ...(query.city ? { city: query.city } : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.event.findMany({
        where,
        include: EVENT_INCLUDE,
        orderBy: { startAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.event.count({ where }),
    ])
    const [userNames, confirmedCounts] = await Promise.all([
      this.loadUserNames(rows.map((row) => row.createdBy)),
      this.loadConfirmedCounts(rows.map((row) => row.id)),
    ])
    return {
      items: rows.map((row) => this.toView(row, userNames, confirmedCounts.get(row.id) ?? 0)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string, auth: UserAuthorization): Promise<AdminEventDetail> {
    const event = await this.findScopedEvent(id, auth)
    const [auditRows, reviewRows] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: { targetType: 'EVENT', targetId: id },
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
        where: { targetType: 'EVENT', targetId: id },
        orderBy: { createdAt: 'desc' },
      }),
    ])
    const [userNames, confirmedCounts] = await Promise.all([
      this.loadUserNames([event.createdBy, ...reviewRows.map((row) => row.reviewerId)]),
      this.loadConfirmedCounts([event.id]),
    ])
    return {
      ...this.toView(event, userNames, confirmedCounts.get(event.id) ?? 0),
      description: event.description,
      summary: event.summary,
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

  async create(dto: CreateAdminEventDto, auth: UserAuthorization): Promise<AdminEventDetail> {
    const startAt = this.parseDate(dto.startAt, '活动开始时间')
    const endAt = this.parseDate(dto.endAt, '活动结束时间')
    this.assertTimeRange(startAt, endAt, dto.registrationDeadline)
    await this.assertRelations(dto.organizerId, dto.clanId)
    this.assertWriteScope(auth, {
      province: dto.province,
      city: dto.city,
      organizerId: dto.organizerId,
      clanId: dto.clanId,
    })

    const event = await this.prisma.$transaction(async (tx) => {
      const created = await tx.event.create({
        data: {
          title: dto.title.trim(),
          category: dto.category as EventCategory,
          organizerId: dto.organizerId ?? null,
          clanId: dto.clanId ?? null,
          startAt,
          endAt,
          location: dto.location.trim(),
          province: this.text(dto.province),
          city: this.text(dto.city),
          description: this.text(dto.description),
          maxAttendees: dto.maxAttendees ?? null,
          registrationDeadline: dto.registrationDeadline
            ? new Date(dto.registrationDeadline)
            : null,
          status: (dto.status ?? 'PENDING') as EventStatus,
          createdBy: auth.userId,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'event',
          action: 'event:create',
          targetType: 'EVENT',
          targetId: created.id,
          afterData: {
            title: created.title,
            status: String(created.status),
            startAt: created.startAt.toISOString(),
            endAt: created.endAt.toISOString(),
            maxAttendees: created.maxAttendees,
          },
          result: 'SUCCESS',
        },
      })
      return created
    })
    return this.detail(event.id, auth)
  }

  async update(
    id: string,
    dto: UpdateAdminEventDto,
    auth: UserAuthorization,
  ): Promise<AdminEventDetail> {
    const event = await this.findScopedEvent(id, auth)
    if (!this.isEditable(event.status)) {
      throw new BadRequestException('已结束、已取消或已驳回的活动不能编辑')
    }
    const startAt =
      dto.startAt !== undefined ? this.parseDate(dto.startAt, '活动开始时间') : event.startAt
    const endAt = dto.endAt !== undefined ? this.parseDate(dto.endAt, '活动结束时间') : event.endAt
    const deadline =
      dto.registrationDeadline === undefined
        ? event.registrationDeadline
        : dto.registrationDeadline
          ? this.parseDate(dto.registrationDeadline, '报名截止时间')
          : null
    this.assertTimeRange(startAt, endAt, deadline?.toISOString())
    await this.assertRelations(dto.organizerId, dto.clanId)
    this.assertWriteScope(auth, {
      province: dto.province !== undefined ? dto.province : event.province,
      city: dto.city !== undefined ? dto.city : event.city,
      organizerId: dto.organizerId !== undefined ? dto.organizerId : event.organizerId,
      clanId: dto.clanId !== undefined ? dto.clanId : event.clanId,
    })

    if (dto.maxAttendees !== undefined) {
      const confirmed = await this.prisma.eventRegistration.count({
        where: { eventId: id, status: RegistrationStatus.CONFIRMED },
      })
      if (dto.maxAttendees < confirmed) {
        throw new BadRequestException('人数上限不能低于已确认报名人数')
      }
    }

    const data: Prisma.EventUncheckedUpdateInput = {}
    if (dto.title !== undefined) {
      if (!dto.title.trim()) throw new BadRequestException('活动标题不能为空')
      data.title = dto.title.trim()
    }
    if (dto.category !== undefined) data.category = dto.category as EventCategory
    if (dto.organizerId !== undefined) data.organizerId = dto.organizerId
    if (dto.clanId !== undefined) data.clanId = dto.clanId
    if (dto.startAt !== undefined) data.startAt = startAt
    if (dto.endAt !== undefined) data.endAt = endAt
    if (dto.location !== undefined) {
      if (!dto.location.trim()) throw new BadRequestException('活动地点不能为空')
      data.location = dto.location.trim()
    }
    if (dto.province !== undefined) data.province = this.text(dto.province)
    if (dto.city !== undefined) data.city = this.text(dto.city)
    if (dto.description !== undefined) data.description = this.text(dto.description)
    if (dto.maxAttendees !== undefined) data.maxAttendees = dto.maxAttendees
    if (dto.registrationDeadline !== undefined) data.registrationDeadline = deadline

    await this.prisma.$transaction(async (tx) => {
      await tx.event.update({ where: { id }, data })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'event',
          action: 'event:update',
          targetType: 'EVENT',
          targetId: id,
          beforeData: { title: event.title, status: String(event.status) },
          afterData: { title: dto.title?.trim() ?? event.title },
          result: 'SUCCESS',
        },
      })
    })
    return this.detail(id, auth)
  }

  async approve(id: string, auth: UserAuthorization): Promise<AdminEventDetail> {
    const event = await this.findScopedEvent(id, auth)
    if (!this.isReviewable(event.status)) {
      throw new BadRequestException('仅草稿或待审核活动可以审核通过')
    }
    return this.changeStatus(id, EventStatus.PUBLISHED, null, 'APPROVE', 'event:approve', auth)
  }

  async reject(
    id: string,
    dto: ReviewAdminEventDto,
    auth: UserAuthorization,
  ): Promise<AdminEventDetail> {
    const event = await this.findScopedEvent(id, auth)
    if (!this.isReviewable(event.status)) {
      throw new BadRequestException('该活动已处理，不能驳回')
    }
    return this.changeStatus(
      id,
      EventStatus.REJECTED,
      dto.note?.trim() ?? null,
      'REJECT',
      'event:reject',
      auth,
    )
  }

  async cancel(
    id: string,
    dto: ReviewAdminEventDto,
    auth: UserAuthorization,
  ): Promise<AdminEventDetail> {
    const event = await this.findScopedEvent(id, auth)
    if (event.status !== EventStatus.PUBLISHED && event.status !== EventStatus.ONGOING) {
      throw new BadRequestException('仅已发布或进行中的活动可以取消')
    }
    return this.changeStatus(
      id,
      EventStatus.CANCELLED,
      dto.note?.trim() ?? null,
      'REJECT',
      'event:cancel',
      auth,
    )
  }

  async finish(id: string, auth: UserAuthorization): Promise<AdminEventDetail> {
    const event = await this.findScopedEvent(id, auth)
    if (event.status !== EventStatus.PUBLISHED && event.status !== EventStatus.ONGOING) {
      throw new BadRequestException('仅已发布或进行中的活动可以结束')
    }
    return this.changeStatus(id, EventStatus.FINISHED, null, 'APPROVE', 'event:finish', auth)
  }

  async remove(id: string, auth: UserAuthorization): Promise<{ id: string }> {
    const event = await this.findScopedEvent(id, auth)
    if (event.status === EventStatus.PUBLISHED || event.status === EventStatus.ONGOING) {
      throw new BadRequestException('请先取消或结束活动，再执行删除')
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.event.update({ where: { id }, data: { deletedAt: new Date() } })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'event',
          action: 'event:delete',
          targetType: 'EVENT',
          targetId: id,
          beforeData: { title: event.title, status: String(event.status) },
          result: 'SUCCESS',
        },
      })
    })
    return { id }
  }

  private async changeStatus(
    id: string,
    toStatus: EventStatus,
    note: string | null,
    reviewAction: 'APPROVE' | 'REJECT',
    action: string,
    auth: UserAuthorization,
  ): Promise<AdminEventDetail> {
    const event = await this.findScopedEvent(id, auth)
    await this.prisma.$transaction(async (tx) => {
      await tx.event.update({ where: { id }, data: { status: toStatus } })
      await tx.reviewRecord.create({
        data: {
          targetType: 'EVENT',
          targetId: id,
          action: reviewAction,
          fromStatus: String(event.status),
          toStatus: String(toStatus),
          reviewerId: auth.userId,
          note,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'event',
          action,
          targetType: 'EVENT',
          targetId: id,
          beforeData: { status: String(event.status) },
          afterData: { status: String(toStatus) },
          result: 'SUCCESS',
          reason: note,
        },
      })
    })
    return this.detail(id, auth)
  }

  private isReviewable(status: EventStatus): boolean {
    return status === EventStatus.DRAFT || status === EventStatus.PENDING
  }

  private isEditable(status: EventStatus): boolean {
    return (
      status === EventStatus.DRAFT ||
      status === EventStatus.PENDING ||
      status === EventStatus.PUBLISHED ||
      status === EventStatus.ONGOING
    )
  }

  private parseDate(value: string, label: string): Date {
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) throw new BadRequestException(`${label}格式无效`)
    return date
  }

  private assertTimeRange(startAt: Date, endAt: Date, deadline?: string | null): void {
    if (endAt <= startAt) throw new BadRequestException('结束时间必须晚于开始时间')
    if (deadline) {
      const value = this.parseDate(deadline, '报名截止时间')
      if (value > startAt) throw new BadRequestException('报名截止时间不能晚于活动开始时间')
    }
  }

  private async assertRelations(organizerId?: string, clanId?: string): Promise<void> {
    if (organizerId) {
      const org = await this.prisma.organization.findFirst({
        where: { id: organizerId, deletedAt: null },
        select: { id: true },
      })
      if (!org) throw new BadRequestException('主办组织不存在')
    }
    if (clanId) {
      const clan = await this.prisma.clan.findFirst({
        where: { id: clanId, deletedAt: null },
        select: { id: true },
      })
      if (!clan) throw new BadRequestException('关联家族不存在')
    }
  }

  private async findScopedEvent(id: string, auth: UserAuthorization): Promise<EventWithRelations> {
    const event = await this.prisma.event.findFirst({
      where: { id, deletedAt: null, AND: [this.scopeWhere(auth)] },
      include: EVENT_INCLUDE,
    })
    if (!event) throw new NotFoundException('活动不存在或不在您的管理范围内')
    return event
  }

  private scopeWhere(auth: UserAuthorization): Prisma.EventWhereInput {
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
          AND: [{ province: parts[0] }, ...(parts[1] ? [{ city: parts[1] }] : [])],
        }
      }
    }
    const organization = auth.scopes.find(
      (item) => item.scopeType === 'ORGANIZATION' && item.scopeId,
    )
    if (organization?.scopeId) return { organizerId: organization.scopeId }
    const clan = auth.scopes.find((item) => item.scopeType === 'CLAN' && item.scopeId)
    if (clan?.scopeId) return { clanId: clan.scopeId }
    if (auth.roles.length > 0) return { createdBy: auth.userId }
    return { id: '__NO_SCOPE__' }
  }

  private assertWriteScope(
    auth: UserAuthorization,
    input: {
      province?: string | null
      city?: string | null
      organizerId?: string | null
      clanId?: string | null
    },
  ): void {
    if (
      auth.isSuperAdmin ||
      auth.roles.includes('PLATFORM_ADMIN') ||
      auth.roles.includes('CONTENT_REVIEWER')
    ) {
      return
    }
    const region = auth.scopes.find((item) => item.scopeType === 'REGION')
    if (region) {
      const parts = (region.scopeValue ?? '')
        .split('/')
        .map((part) => part.trim())
        .filter(Boolean)
      if (parts[0] && input.province !== parts[0]) {
        throw new BadRequestException('只能在授权省份下创建或维护活动')
      }
      if (parts[1] && input.city !== parts[1]) {
        throw new BadRequestException('只能在授权城市下创建或维护活动')
      }
      return
    }
    const organization = auth.scopes.find(
      (item) => item.scopeType === 'ORGANIZATION' && item.scopeId,
    )
    if (organization?.scopeId) {
      if (input.organizerId !== organization.scopeId) {
        throw new BadRequestException('只能为授权组织创建或维护活动')
      }
      return
    }
    const clan = auth.scopes.find((item) => item.scopeType === 'CLAN' && item.scopeId)
    if (clan?.scopeId && input.clanId !== clan.scopeId) {
      throw new BadRequestException('只能为授权家族创建或维护活动')
    }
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

  private async loadConfirmedCounts(eventIds: string[]): Promise<Map<string, number>> {
    if (eventIds.length === 0) return new Map()
    const rows = await this.prisma.eventRegistration.groupBy({
      by: ['eventId'],
      where: { eventId: { in: eventIds }, status: RegistrationStatus.CONFIRMED },
      _count: { _all: true },
    })
    return new Map(rows.map((row) => [row.eventId, row._count._all]))
  }

  private toView(
    event: EventWithRelations,
    userNames: Map<string, string>,
    confirmedCount: number,
  ): AdminEventView {
    return {
      id: event.id,
      title: event.title,
      category: String(event.category),
      organizerId: event.organizerId,
      organizerName: event.organizer?.name ?? null,
      clanId: event.clanId,
      clanName: event.clan?.name ?? null,
      startAt: event.startAt.toISOString(),
      endAt: event.endAt.toISOString(),
      location: event.location,
      province: event.province,
      city: event.city,
      status: String(event.status),
      maxAttendees: event.maxAttendees,
      registrationDeadline: event.registrationDeadline?.toISOString() ?? null,
      registrationCount: event._count.registrations,
      confirmedCount,
      checkinCount: event._count.checkins,
      createdByName: event.createdBy ? (userNames.get(event.createdBy) ?? null) : null,
      createdAt: event.createdAt.toISOString(),
      updatedAt: event.updatedAt.toISOString(),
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
