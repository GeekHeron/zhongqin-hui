import { createHash } from 'node:crypto'
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import type {
  AdminAuditLogView,
  AdminOrganizationApplicationDetail,
  AdminReviewRecordView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type {
  ApplyOrganizationDto,
  CreateAnnouncementDto,
  QueryApplicationDto,
  QueryOrganizationDto,
} from './dto/organization.dto'

export interface OrganizationView {
  id: string
  name: string
  orgType: string
  parentId: string | null
  surnameId: string | null
  province: string | null
  city: string | null
  county: string | null
  leaderName: string | null
  introduction: string | null
  status: string
  memberCount: number
  childCount: number
  createdAt: string
}

export interface OrganizationDetail extends OrganizationView {
  children: OrganizationView[]
  announcements: Array<{ id: string; title: string; content: string; publishedAt: string | null }>
  canManage: boolean
  isMember: boolean
}

export interface ApplicationView {
  id: string
  userId: string
  applicantName: string
  desiredName: string
  orgType: string
  region: string
  reviewStatus: string
  reviewNote: string | null
  createdAt: string
}

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: QueryOrganizationDto): Promise<PagedResult<OrganizationView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const where: Record<string, unknown> = {
      deletedAt: null,
      status: 'ACTIVE',
      ...(query.orgType ? { orgType: query.orgType } : {}),
      ...(query.province ? { province: query.province } : {}),
      ...(query.surnameId ? { surnameId: query.surnameId } : {}),
      ...(query.parentId ? { parentId: query.parentId } : {}),
      ...(query.keyword
        ? {
            OR: [
              { name: { contains: query.keyword } },
              { introduction: { contains: query.keyword } },
            ],
          }
        : {}),
    }
    const [orgs, total] = await Promise.all([
      this.prisma.organization.findMany({
        where,
        include: { _count: { select: { members: true, children: true } } },
        orderBy: [{ orgType: 'asc' }, { name: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.organization.count({ where }),
    ])
    return {
      items: orgs.map((org) => this.toView(org)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  /** 组织层级树（全部活跃组织，按类型与上级组织组织） */
  async tree(): Promise<OrganizationView[]> {
    const orgs = await this.prisma.organization.findMany({
      where: { deletedAt: null, status: 'ACTIVE' },
      include: { _count: { select: { members: true, children: true } } },
      orderBy: { name: 'asc' },
    })
    return orgs.map((org) => this.toView(org))
  }

  async detail(id: string, viewerId?: string): Promise<OrganizationDetail> {
    const org = await this.prisma.organization.findFirst({ where: { id, deletedAt: null } })
    if (!org || org.status !== 'ACTIVE') throw new NotFoundException('组织不存在或未公开')

    const [membership, children, announcements, counts] = await Promise.all([
      viewerId
        ? this.prisma.organizationMember.findFirst({
            where: {
              organizationId: id,
              userId: viewerId,
              joinStatus: 'APPROVED',
              deletedAt: null,
            },
          })
        : null,
      this.prisma.organization.findMany({
        where: { parentId: id, deletedAt: null, status: 'ACTIVE' },
        include: { _count: { select: { members: true, children: true } } },
      }),
      this.prisma.organizationAnnouncement.findMany({
        where: { organizationId: id, deletedAt: null },
        orderBy: { publishedAt: 'desc' },
        take: 20,
      }),
      this.prisma.organization.findUniqueOrThrow({
        where: { id },
        include: { _count: { select: { members: true, children: true } } },
      }),
    ])
    const canManage = Boolean(
      membership && ['LEADER', 'DEPUTY', 'SECRETARY'].includes(membership.role),
    )
    return {
      ...this.toView(counts),
      children: children.map((child) => this.toView(child)),
      announcements: announcements.map((item) => ({
        id: item.id,
        title: item.title,
        content: item.content,
        publishedAt: item.publishedAt?.toISOString() ?? null,
      })),
      canManage,
      isMember: Boolean(membership),
    }
  }

  async apply(userId: string, dto: ApplyOrganizationDto): Promise<ApplicationView> {
    if (dto.parentId) {
      const parent = await this.prisma.organization.findFirst({
        where: { id: dto.parentId, deletedAt: null },
      })
      if (!parent) throw new BadRequestException('上级组织不存在')
    }
    const existing = await this.prisma.organizationApplication.findFirst({
      where: { userId, desiredName: dto.desiredName, reviewStatus: 'PENDING' },
    })
    if (existing) throw new BadRequestException('已有相同名称的待审核申请')

    const application = await this.prisma.organizationApplication.create({
      data: {
        userId,
        desiredName: dto.desiredName,
        orgType: dto.orgType,
        parentId: dto.parentId,
        surnameId: dto.surnameId,
        province: dto.province,
        city: dto.city,
        county: dto.county,
        leaderName: dto.leaderName,
        contactPhone: dto.contactPhone
          ? createHash('sha256').update(dto.contactPhone).digest('hex')
          : null,
        description: dto.description,
        reviewStatus: 'PENDING',
      },
    })
    await this.prisma.reviewRecord.create({
      data: {
        targetType: 'ORGANIZATION_APPLICATION',
        targetId: application.id,
        action: 'SUBMIT',
        toStatus: 'PENDING',
        reviewerId: userId,
        note: '提交组织入驻申请',
      },
    })
    return this.applicationView(application.id)
  }

  async myApplications(userId: string): Promise<ApplicationView[]> {
    const applications = await this.prisma.organizationApplication.findMany({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    })
    return Promise.all(applications.map((item) => this.applicationView(item.id)))
  }

  async listApplications(
    query: QueryApplicationDto,
    scopeWhere: Record<string, unknown> = {},
  ): Promise<PagedResult<ApplicationView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const where = {
      deletedAt: null,
      ...scopeWhere,
      ...(query.reviewStatus ? { reviewStatus: query.reviewStatus } : {}),
      ...(keyword
        ? {
            OR: [
              { desiredName: { contains: keyword } },
              { leaderName: { contains: keyword } },
              { user: { username: { contains: keyword } } },
            ],
          }
        : {}),
    }
    const [items, total] = await Promise.all([
      this.prisma.organizationApplication.findMany({
        where,
        include: { user: { select: { username: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.organizationApplication.count({ where }),
    ])
    return {
      items: await Promise.all(items.map((item) => this.applicationView(item.id))),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  /** 后台审核详情：申请资料、审核轨迹与审计日志，仍受数据范围约束。 */
  async applicationDetail(
    id: string,
    scopeWhere: Record<string, unknown> = {},
  ): Promise<AdminOrganizationApplicationDetail> {
    const item = await this.prisma.organizationApplication.findFirst({
      where: { id, deletedAt: null, ...scopeWhere },
      include: { user: { select: { username: true } } },
    })
    if (!item) throw new NotFoundException('入驻申请不存在或不在您的管理范围内')

    const reviewer = item.reviewerId
      ? await this.prisma.user.findUnique({
          where: { id: item.reviewerId },
          select: { username: true },
        })
      : null
    const [reviews, audits] = await Promise.all([
      this.prisma.reviewRecord.findMany({
        where: { targetType: 'ORGANIZATION_APPLICATION', targetId: id },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.auditLog.findMany({
        where: { targetType: 'ORGANIZATION_APPLICATION', targetId: id },
        orderBy: { createdAt: 'desc' },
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
    ])

    const reviewRecords: AdminReviewRecordView[] = reviews.map((row) => ({
      id: row.id,
      action: String(row.action),
      fromStatus: row.fromStatus,
      toStatus: row.toStatus,
      reviewerName: reviewer?.username ?? null,
      note: row.note,
      createdAt: row.createdAt.toISOString(),
    }))
    const auditLogs: AdminAuditLogView[] = audits.map((row) => ({
      id: row.id,
      action: row.action,
      module: row.module,
      actorName: row.actorName,
      result: String(row.result),
      reason: row.reason,
      createdAt: row.createdAt.toISOString(),
    }))

    return {
      id: item.id,
      userId: item.userId,
      applicantName: item.user.username,
      desiredName: item.desiredName,
      orgType: String(item.orgType),
      region: [item.province, item.city, item.county].filter(Boolean).join(' / '),
      leaderName: item.leaderName,
      description: item.description,
      reviewStatus: String(item.reviewStatus),
      reviewNote: item.reviewNote,
      reviewerName: reviewer?.username ?? null,
      reviewedAt: item.reviewedAt ? item.reviewedAt.toISOString() : null,
      createdAt: item.createdAt.toISOString(),
      reviewRecords,
      auditLogs,
    }
  }

  /** 审核通过：创建组织并把申请人设为负责人；写入审核与审计记录。 */
  async review(
    applicationId: string,
    reviewerId: string,
    approve: boolean,
    note?: string,
    scopeWhere: Record<string, unknown> = {},
  ): Promise<ApplicationView> {
    const application = await this.prisma.organizationApplication.findFirst({
      where: { id: applicationId, deletedAt: null, ...scopeWhere },
    })
    if (!application) throw new NotFoundException('入驻申请不存在或不在管理范围内')
    if (application.reviewStatus !== 'PENDING') throw new BadRequestException('该申请已处理')

    const toStatus = approve ? 'APPROVED' : 'REJECTED'
    await this.prisma.$transaction(async (tx) => {
      await tx.organizationApplication.update({
        where: { id: applicationId },
        data: {
          reviewStatus: toStatus,
          reviewerId,
          reviewedAt: new Date(),
          reviewNote: note ?? null,
        },
      })
      if (approve) {
        const org = await tx.organization.create({
          data: {
            name: application.desiredName,
            orgType: application.orgType,
            parentId: application.parentId,
            surnameId: application.surnameId,
            province: application.province,
            city: application.city,
            county: application.county,
            leaderName: application.leaderName,
            leaderUserId: application.userId,
            introduction: application.description,
            status: 'ACTIVE',
            createdBy: reviewerId,
            members: {
              create: {
                userId: application.userId,
                role: 'LEADER',
                joinStatus: 'APPROVED',
                approvedBy: reviewerId,
              },
            },
          },
        })
        await tx.organizationAnnouncement.create({
          data: {
            organizationId: org.id,
            title: '组织成立公告',
            content: `${org.name} 已正式入驻中华宗亲汇平台。`,
            publishedAt: new Date(),
            createdBy: reviewerId,
          },
        })
      }
      await tx.reviewRecord.create({
        data: {
          targetType: 'ORGANIZATION_APPLICATION',
          targetId: applicationId,
          action: approve ? 'APPROVE' : 'REJECT',
          fromStatus: 'PENDING',
          toStatus,
          reviewerId,
          note: note ?? null,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: reviewerId,
          module: 'organization',
          action: approve ? 'organization:approve' : 'organization:reject',
          targetType: 'ORGANIZATION_APPLICATION',
          targetId: applicationId,
          result: 'SUCCESS',
          reason: note ?? null,
        },
      })
    })
    return this.applicationView(applicationId)
  }

  async createAnnouncement(
    organizationId: string,
    userId: string,
    dto: CreateAnnouncementDto,
  ): Promise<{ id: string }> {
    const membership = await this.prisma.organizationMember.findFirst({
      where: { organizationId, userId, joinStatus: 'APPROVED', deletedAt: null },
    })
    if (!membership || !['LEADER', 'DEPUTY', 'SECRETARY'].includes(membership.role)) {
      throw new ForbiddenException('仅组织负责人可发布公告')
    }
    const announcement = await this.prisma.organizationAnnouncement.create({
      data: {
        organizationId,
        title: dto.title,
        content: dto.content,
        publishedAt: new Date(),
        createdBy: userId,
      },
    })
    return { id: announcement.id }
  }

  async join(organizationId: string, userId: string): Promise<{ id: string; status: string }> {
    const org = await this.prisma.organization.findFirst({
      where: { id: organizationId, deletedAt: null },
    })
    if (!org || org.status !== 'ACTIVE') throw new NotFoundException('组织不存在')
    const existing = await this.prisma.organizationMember.findFirst({
      where: { organizationId, userId },
    })
    if (existing) throw new BadRequestException('已是组织成员或已申请')
    const member = await this.prisma.organizationMember.create({
      data: { organizationId, userId, joinStatus: 'PENDING' },
    })
    return { id: member.id, status: String(member.joinStatus) }
  }

  private toView(org: {
    id: string
    name: string
    orgType: string
    parentId: string | null
    surnameId: string | null
    province: string | null
    city: string | null
    county: string | null
    leaderName: string | null
    introduction: string | null
    status: string
    createdAt: Date
    _count: { members: number; children: number }
  }): OrganizationView {
    return {
      id: org.id,
      name: org.name,
      orgType: org.orgType,
      parentId: org.parentId,
      surnameId: org.surnameId,
      province: org.province,
      city: org.city,
      county: org.county,
      leaderName: org.leaderName,
      introduction: org.introduction,
      status: org.status,
      memberCount: org._count.members,
      childCount: org._count.children,
      createdAt: org.createdAt.toISOString(),
    }
  }

  private async applicationView(id: string): Promise<ApplicationView> {
    const item = await this.prisma.organizationApplication.findUniqueOrThrow({
      where: { id },
      include: { user: { select: { username: true } } },
    })
    return {
      id: item.id,
      userId: item.userId,
      applicantName: item.user.username,
      desiredName: item.desiredName,
      orgType: String(item.orgType),
      region: [item.province, item.city, item.county].filter(Boolean).join(' / '),
      reviewStatus: String(item.reviewStatus),
      reviewNote: item.reviewNote,
      createdAt: item.createdAt.toISOString(),
    }
  }
}
