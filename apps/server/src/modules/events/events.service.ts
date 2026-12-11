import { createHash } from 'node:crypto'
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import type { PagedResult } from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type {
  CheckinDto,
  CreateEventDto,
  QueryEventDto,
  RegistrationDecisionDto,
} from './dto/event.dto'

export interface EventView {
  id: string
  title: string
  category: string
  organizerId: string | null
  startAt: string
  endAt: string
  location: string
  province: string | null
  city: string | null
  status: string
  maxAttendees: number | null
  registrationDeadline: string | null
  registrationCount: number
  checkinCount: number
  createdAt: string
}

export interface EventDetail extends EventView {
  description: string | null
  summary: string | null
  photos: string[]
  myRegistration: { id: string; status: string; attendeeCount: number } | null
  canManage: boolean
}

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: QueryEventDto): Promise<PagedResult<EventView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const where: Record<string, unknown> = {
      deletedAt: null,
      status: 'PUBLISHED',
      ...(query.category ? { category: query.category } : {}),
      ...(query.province ? { province: query.province } : {}),
      ...(query.keyword ? { title: { contains: query.keyword } } : {}),
    }
    const [items, total] = await Promise.all([
      this.prisma.event.findMany({
        where,
        include: { _count: { select: { registrations: true, checkins: true } } },
        orderBy: { startAt: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.event.count({ where }),
    ])
    return {
      items: items.map((item) => this.toView(item)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string, viewerId?: string): Promise<EventDetail> {
    const event = await this.prisma.event.findFirst({ where: { id, deletedAt: null } })
    if (!event || event.status !== 'PUBLISHED') throw new NotFoundException('活动不存在')
    const [photos, registration, counts] = await Promise.all([
      this.prisma.eventPhoto.findMany({
        where: { eventId: id },
        include: { file: { select: { url: true } } },
        orderBy: { createdAt: 'asc' },
        take: 30,
      }),
      viewerId
        ? this.prisma.eventRegistration.findFirst({ where: { eventId: id, userId: viewerId } })
        : null,
      this.prisma.event.findUniqueOrThrow({
        where: { id },
        include: { _count: { select: { registrations: true, checkins: true } } },
      }),
    ])
    return {
      ...this.toView(counts),
      description: event.description,
      summary: event.summary,
      photos: photos.map((photo) => photo.file.url),
      myRegistration: registration
        ? {
            id: registration.id,
            status: String(registration.status),
            attendeeCount: registration.attendeeCount,
          }
        : null,
      canManage: Boolean(viewerId && event.createdBy === viewerId),
    }
  }

  async create(userId: string, dto: CreateEventDto): Promise<EventView> {
    const startAt = new Date(dto.startAt)
    const endAt = new Date(dto.endAt)
    if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
      throw new BadRequestException('活动时间格式无效')
    }
    if (endAt <= startAt) throw new BadRequestException('结束时间必须晚于开始时间')
    const deadline = dto.registrationDeadline ? new Date(dto.registrationDeadline) : null
    if (deadline && deadline > startAt)
      throw new BadRequestException('报名截止时间不能晚于活动开始时间')

    const event = await this.prisma.event.create({
      data: {
        title: dto.title,
        category: dto.category,
        organizerId: dto.organizerId,
        clanId: dto.clanId,
        startAt,
        endAt,
        location: dto.location,
        province: dto.province,
        city: dto.city,
        description: dto.description,
        maxAttendees: dto.maxAttendees,
        registrationDeadline: deadline,
        status: 'PENDING',
        createdBy: userId,
      },
    })
    return this.toView(
      await this.prisma.event.findUniqueOrThrow({
        where: { id: event.id },
        include: { _count: { select: { registrations: true, checkins: true } } },
      }),
    )
  }

  async register(
    eventId: string,
    userId: string,
    name: string,
    phone: string,
  ): Promise<{ id: string; status: string }> {
    const event = await this.prisma.event.findFirst({ where: { id: eventId, deletedAt: null } })
    if (!event || event.status !== 'PUBLISHED') throw new NotFoundException('活动未开放报名')
    if (event.registrationDeadline && new Date() > event.registrationDeadline) {
      throw new BadRequestException('报名已截止')
    }
    const existing = await this.prisma.eventRegistration.findFirst({ where: { eventId, userId } })
    if (existing) {
      if (existing.status === 'CANCELLED') {
        const updated = await this.prisma.eventRegistration.update({
          where: { id: existing.id },
          data: { status: 'PENDING', name, phone: this.hashPhone(phone), attendeeCount: 1 },
        })
        return { id: updated.id, status: String(updated.status) }
      }
      throw new BadRequestException('您已报名该活动')
    }
    if (event.maxAttendees) {
      const count = await this.prisma.eventRegistration.count({
        where: { eventId, status: { not: 'CANCELLED' } },
      })
      if (count >= event.maxAttendees) throw new BadRequestException('活动人数已满')
    }
    const registration = await this.prisma.eventRegistration.create({
      data: {
        eventId,
        userId,
        name,
        phone: this.hashPhone(phone),
        attendeeCount: 1,
        status: 'PENDING',
      },
    })
    return { id: registration.id, status: String(registration.status) }
  }

  async cancelRegistration(eventId: string, userId: string): Promise<{ success: boolean }> {
    const registration = await this.prisma.eventRegistration.findFirst({
      where: { eventId, userId },
    })
    if (!registration) throw new NotFoundException('报名记录不存在')
    if (registration.status === 'CANCELLED') throw new BadRequestException('已取消报名')
    const event = await this.prisma.event.findUniqueOrThrow({ where: { id: eventId } })
    if (new Date() >= new Date(event.startAt))
      throw new BadRequestException('活动已开始，无法取消报名')
    await this.prisma.eventRegistration.update({
      where: { id: registration.id },
      data: { status: 'CANCELLED' },
    })
    return { success: true }
  }

  async registrations(
    eventId: string,
    userId: string,
  ): Promise<Array<{ id: string; name: string; status: string; attendeeCount: number }>> {
    const event = await this.prisma.event.findFirst({ where: { id: eventId, deletedAt: null } })
    if (!event) throw new NotFoundException('活动不存在')
    if (event.createdBy !== userId) throw new ForbiddenException('仅活动发布者可查看名单')
    const items = await this.prisma.eventRegistration.findMany({
      where: { eventId },
      orderBy: { createdAt: 'asc' },
    })
    return items.map((item) => ({
      id: item.id,
      name: item.name,
      status: String(item.status),
      attendeeCount: item.attendeeCount,
    }))
  }

  async decideRegistration(
    registrationId: string,
    userId: string,
    dto: RegistrationDecisionDto,
  ): Promise<{ id: string; status: string }> {
    const registration = await this.prisma.eventRegistration.findUnique({
      where: { id: registrationId },
      include: { event: true },
    })
    if (!registration) throw new NotFoundException('报名记录不存在')
    if (registration.event.createdBy !== userId)
      throw new ForbiddenException('仅活动发布者可审核报名')
    const updated = await this.prisma.eventRegistration.update({
      where: { id: registrationId },
      data: { status: dto.status },
    })
    return { id: updated.id, status: String(updated.status) }
  }

  async checkin(
    eventId: string,
    userId: string,
    dto: CheckinDto,
  ): Promise<{ id: string; checkedInAt: string }> {
    const event = await this.prisma.event.findFirst({ where: { id: eventId, deletedAt: null } })
    if (!event) throw new NotFoundException('活动不存在')
    if (event.createdBy !== userId) throw new ForbiddenException('仅活动发布者可签到管理')
    const registration = dto.registrationId
      ? await this.prisma.eventRegistration.findFirst({
          where: { id: dto.registrationId, eventId },
        })
      : await this.prisma.eventRegistration.findFirst({
          where: { eventId, userId, status: { not: 'CANCELLED' } },
        })
    if (!registration) throw new NotFoundException('报名记录不存在')
    const existing = await this.prisma.eventCheckin.findFirst({
      where: { registrationId: registration.id },
    })
    if (existing) throw new BadRequestException('该报名已签到')
    const checkin = await this.prisma.eventCheckin.create({
      data: { registrationId: registration.id, eventId, checkedBy: userId },
    })
    return { id: checkin.id, checkedInAt: checkin.checkedInAt.toISOString() }
  }

  async addPhoto(
    eventId: string,
    userId: string,
    fileId: string,
    caption?: string,
  ): Promise<{ id: string }> {
    const event = await this.prisma.event.findFirst({ where: { id: eventId, deletedAt: null } })
    if (!event) throw new NotFoundException('活动不存在')
    if (event.createdBy !== userId) throw new ForbiddenException('仅活动发布者可上传活动照片')
    const file = await this.prisma.fileAsset.findUnique({ where: { id: fileId } })
    if (!file) throw new BadRequestException('图片不存在')
    const photo = await this.prisma.eventPhoto.create({
      data: { eventId, fileId, caption, uploadedBy: userId },
    })
    return { id: photo.id }
  }

  private hashPhone(phone: string): string {
    return createHash('sha256').update(phone).digest('hex')
  }

  private toView(event: {
    id: string
    title: string
    category: string
    organizerId: string | null
    startAt: Date
    endAt: Date
    location: string
    province: string | null
    city: string | null
    status: string
    maxAttendees: number | null
    registrationDeadline: Date | null
    createdAt: Date
    _count: { registrations: number; checkins: number }
  }): EventView {
    return {
      id: event.id,
      title: event.title,
      category: event.category,
      organizerId: event.organizerId,
      startAt: event.startAt.toISOString(),
      endAt: event.endAt.toISOString(),
      location: event.location,
      province: event.province,
      city: event.city,
      status: event.status,
      maxAttendees: event.maxAttendees,
      registrationDeadline: event.registrationDeadline?.toISOString() ?? null,
      registrationCount: event._count.registrations,
      checkinCount: event._count.checkins,
      createdAt: event.createdAt.toISOString(),
    }
  }
}
