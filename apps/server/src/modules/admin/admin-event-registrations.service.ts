import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { EventCategory, EventStatus, Prisma, RegistrationStatus } from '@prisma/client'
import type {
  AdminAuditLogView,
  AdminEventRegistrationDetail,
  AdminEventRegistrationView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type {
  AdminEventRegistrationQueryDto,
  DecideAdminEventRegistrationDto,
} from './dto/admin-event-registrations.dto'

const REGISTRATION_INCLUDE = {
  event: {
    select: {
      title: true,
      startAt: true,
      endAt: true,
      status: true,
      province: true,
      city: true,
      organizerId: true,
      deletedAt: true,
    },
  },
  user: { select: { username: true } },
  checkin: { select: { checkedInAt: true, checkedBy: true } },
} satisfies Prisma.EventRegistrationInclude

type RegistrationWithRelations = Prisma.EventRegistrationGetPayload<{
  include: typeof REGISTRATION_INCLUDE
}>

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
 * 后台报名管理。报名记录无物理删除入口：取消报名保留记录与审计轨迹；
 * 手机号在报名时已哈希，后台只展示是否已登记，不展示明文。
 */
@Injectable()
export class AdminEventRegistrationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: AdminEventRegistrationQueryDto,
    auth: UserAuthorization,
  ): Promise<PagedResult<AdminEventRegistrationView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const orConditions: Prisma.EventRegistrationWhereInput[] = []
    if (keyword) {
      orConditions.push(
        { name: { contains: keyword } },
        { note: { contains: keyword } },
        { event: { title: { contains: keyword } } },
      )
    }
    const where: Prisma.EventRegistrationWhereInput = {
      AND: [{ event: this.eventScopeWhere(auth) }],
      ...(orConditions.length > 0 ? { OR: orConditions } : {}),
      ...(query.eventId ? { eventId: query.eventId } : {}),
      ...(query.status ? { status: query.status as RegistrationStatus } : {}),
      ...(query.eventCategory ? { event: { category: query.eventCategory as EventCategory } } : {}),
      ...(query.province ? { event: { province: query.province } } : {}),
      ...(query.city ? { event: { city: query.city } } : {}),
      ...(query.checkedIn === true ? { checkin: { isNot: null } } : {}),
      ...(query.checkedIn === false ? { checkin: null } : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.eventRegistration.findMany({
        where,
        include: REGISTRATION_INCLUDE,
        orderBy: { registeredAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.eventRegistration.count({ where }),
    ])
    return {
      items: rows.map((row) => this.toView(row)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string, auth: UserAuthorization): Promise<AdminEventRegistrationDetail> {
    const registration = await this.findScopedRegistration(id, auth)
    const auditRows = await this.prisma.auditLog.findMany({
      where: { targetType: 'EVENT_REGISTRATION', targetId: id },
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
    const checkedBy = registration.checkin?.checkedBy
    let checkinByName: string | null = null
    if (checkedBy) {
      const user = await this.prisma.user.findUnique({
        where: { id: checkedBy },
        select: { username: true },
      })
      checkinByName = user?.username ?? null
    }
    return {
      ...this.toView(registration),
      checkinBy: checkinByName,
      auditLogs: auditRows.map((row) => this.toAuditView(row)),
    }
  }

  async decide(
    id: string,
    dto: DecideAdminEventRegistrationDto,
    auth: UserAuthorization,
  ): Promise<AdminEventRegistrationDetail> {
    const registration = await this.findScopedRegistration(id, auth)
    if (registration.status === RegistrationStatus.CANCELLED) {
      throw new BadRequestException('已取消的报名不能再次处理')
    }
    if (dto.status === RegistrationStatus.CONFIRMED) {
      if (registration.status === RegistrationStatus.CONFIRMED) {
        throw new BadRequestException('该报名已确认')
      }
      await this.assertCapacity(registration)
    } else {
      if (registration.checkin) {
        throw new BadRequestException('该报名已签到，不能取消')
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.eventRegistration.update({
        where: { id },
        data: {
          status: dto.status as RegistrationStatus,
          ...(dto.note?.trim() ? { note: dto.note.trim() } : {}),
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'event',
          action:
            dto.status === RegistrationStatus.CONFIRMED
              ? 'registration:confirm'
              : 'registration:cancel',
          targetType: 'EVENT_REGISTRATION',
          targetId: id,
          beforeData: { status: String(registration.status) },
          afterData: { status: dto.status },
          result: 'SUCCESS',
          reason: dto.note?.trim() || null,
        },
      })
    })
    return this.detail(id, auth)
  }

  async checkin(id: string, auth: UserAuthorization): Promise<AdminEventRegistrationDetail> {
    const registration = await this.findScopedRegistration(id, auth)
    if (registration.status !== RegistrationStatus.CONFIRMED) {
      throw new BadRequestException('仅已确认报名可以签到')
    }
    if (registration.checkin) throw new BadRequestException('该报名已签到')
    const status = registration.event.status as EventStatus
    if (
      status !== EventStatus.PUBLISHED &&
      status !== EventStatus.ONGOING &&
      status !== EventStatus.FINISHED
    ) {
      throw new BadRequestException('活动未开放签到')
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.eventCheckin.create({
        data: {
          registrationId: id,
          eventId: registration.eventId,
          checkedBy: auth.userId,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'event',
          action: 'registration:checkin',
          targetType: 'EVENT_REGISTRATION',
          targetId: id,
          afterData: { eventId: registration.eventId, checkedBy: auth.userId },
          result: 'SUCCESS',
        },
      })
    })
    return this.detail(id, auth)
  }

  private async assertCapacity(registration: RegistrationWithRelations): Promise<void> {
    const event = await this.prisma.event.findFirst({
      where: { id: registration.eventId, deletedAt: null },
      select: { maxAttendees: true, title: true },
    })
    if (!event?.maxAttendees) return
    const aggregate = await this.prisma.eventRegistration.aggregate({
      where: {
        eventId: registration.eventId,
        status: RegistrationStatus.CONFIRMED,
        id: { not: registration.id },
      },
      _sum: { attendeeCount: true },
    })
    const used = aggregate._sum.attendeeCount ?? 0
    if (used + registration.attendeeCount > event.maxAttendees) {
      throw new BadRequestException(`活动「${event.title}」人数已满，无法确认该报名`)
    }
  }

  private async findScopedRegistration(
    id: string,
    auth: UserAuthorization,
  ): Promise<RegistrationWithRelations> {
    const registration = await this.prisma.eventRegistration.findFirst({
      where: { id, AND: [{ event: this.eventScopeWhere(auth) }] },
      include: REGISTRATION_INCLUDE,
    })
    if (!registration) throw new NotFoundException('报名记录不存在或不在您的管理范围内')
    return registration
  }

  private eventScopeWhere(auth: UserAuthorization): Prisma.EventWhereInput {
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

  private toView(registration: RegistrationWithRelations): AdminEventRegistrationView {
    return {
      id: registration.id,
      eventId: registration.eventId,
      eventTitle: registration.event.title,
      eventStartAt: registration.event.startAt.toISOString(),
      eventStatus: String(registration.event.status),
      userId: registration.userId,
      username: registration.user?.username ?? null,
      name: registration.name,
      phoneOnFile: Boolean(registration.phone),
      attendeeCount: registration.attendeeCount,
      status: String(registration.status),
      note: registration.note,
      checkedInAt: registration.checkin?.checkedInAt.toISOString() ?? null,
      registeredAt: registration.registeredAt.toISOString(),
      createdAt: registration.createdAt.toISOString(),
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
