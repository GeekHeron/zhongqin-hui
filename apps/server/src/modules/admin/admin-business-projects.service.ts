import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { BusinessProjectType, BusinessStatus, Prisma } from '@prisma/client'
import type {
  AdminAuditLogView,
  AdminBusinessProjectDetail,
  AdminBusinessProjectView,
  AdminReviewRecordView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type {
  AdminBusinessProjectQueryDto,
  CreateAdminBusinessProjectDto,
  ReviewBusinessProjectDto,
  UpdateAdminBusinessProjectDto,
} from './dto/admin-business-projects.dto'

const PROJECT_INCLUDE = {
  enterprise: { select: { name: true, province: true, city: true, deletedAt: true } },
} satisfies Prisma.BusinessProjectInclude

type ProjectWithEnterprise = Prisma.BusinessProjectGetPayload<{ include: typeof PROJECT_INCLUDE }>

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
export class AdminBusinessProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: AdminBusinessProjectQueryDto,
    auth: UserAuthorization,
  ): Promise<PagedResult<AdminBusinessProjectView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const orConditions: Prisma.BusinessProjectWhereInput[] = []
    if (keyword) {
      orConditions.push(
        { title: { contains: keyword } },
        { description: { contains: keyword } },
        { region: { contains: keyword } },
        { budget: { contains: keyword } },
      )
    }
    const where: Prisma.BusinessProjectWhereInput = {
      deletedAt: null,
      AND: [this.scopeWhere(auth)],
      ...(orConditions.length > 0 ? { OR: orConditions } : {}),
      ...(query.enterpriseId ? { enterpriseId: query.enterpriseId } : {}),
      ...(query.status ? { status: query.status as BusinessStatus } : {}),
      ...(query.projectType ? { projectType: query.projectType as BusinessProjectType } : {}),
      ...(query.province ? { enterprise: { province: query.province } } : {}),
      ...(query.city ? { enterprise: { city: query.city } } : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.businessProject.findMany({
        where,
        include: PROJECT_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.businessProject.count({ where }),
    ])
    return {
      items: rows.map((row) => this.toView(row)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string, auth: UserAuthorization): Promise<AdminBusinessProjectDetail> {
    const project = await this.findScopedProject(id, auth)
    const [auditRows, reviewRows] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: { targetType: 'BUSINESS_PROJECT', targetId: id },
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
        where: { targetType: 'BUSINESS_PROJECT', targetId: id },
        orderBy: { createdAt: 'desc' },
      }),
    ])
    const reviewerIds = [...new Set(reviewRows.map((row) => row.reviewerId))]
    const reviewers = reviewerIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: reviewerIds } },
          select: { id: true, username: true },
        })
      : []
    const reviewerNames = new Map(reviewers.map((item) => [item.id, item.username]))

    return {
      ...this.toView(project),
      reviewRecords: reviewRows.map((row): AdminReviewRecordView => ({
        id: row.id,
        action: String(row.action),
        fromStatus: row.fromStatus,
        toStatus: row.toStatus,
        reviewerName: reviewerNames.get(row.reviewerId) ?? null,
        note: row.note,
        createdAt: row.createdAt.toISOString(),
      })),
      auditLogs: auditRows.map((row) => this.toAuditView(row)),
    }
  }

  async create(
    dto: CreateAdminBusinessProjectDto,
    auth: UserAuthorization,
  ): Promise<AdminBusinessProjectDetail> {
    const enterprise = await this.prisma.enterprise.findFirst({
      where: { id: dto.enterpriseId, deletedAt: null },
      select: { id: true, province: true, city: true, isCommercial: true },
    })
    if (!enterprise) throw new BadRequestException('企业不存在')
    if (!enterprise.isCommercial) {
      throw new BadRequestException('非商业主体不得发布商务合作项目')
    }
    this.assertRegionAccess(auth, enterprise.province, enterprise.city)

    const project = await this.prisma.$transaction(async (tx) => {
      const created = await tx.businessProject.create({
        data: {
          enterpriseId: dto.enterpriseId,
          title: dto.title.trim(),
          projectType: dto.projectType as BusinessProjectType,
          region: this.text(dto.region),
          budget: this.text(dto.budget),
          description: this.text(dto.description),
          // 商业属性强制标注，禁止把商业项目混入公益栏目
          isCommercial: true,
          status: (dto.status ?? 'PENDING') as BusinessStatus,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'business',
          action: 'business:create',
          targetType: 'BUSINESS_PROJECT',
          targetId: created.id,
          afterData: {
            title: created.title,
            status: String(created.status),
            enterpriseId: created.enterpriseId,
            isCommercial: created.isCommercial,
          },
          result: 'SUCCESS',
        },
      })
      return created
    })
    return this.detail(project.id, auth)
  }

  async update(
    id: string,
    dto: UpdateAdminBusinessProjectDto,
    auth: UserAuthorization,
  ): Promise<AdminBusinessProjectDetail> {
    const project = await this.findScopedProject(id, auth)
    this.assertRegionAccess(
      auth,
      project.enterprise?.province ?? null,
      project.enterprise?.city ?? null,
    )
    if (dto.title !== undefined && !dto.title.trim()) {
      throw new BadRequestException('项目标题不能为空')
    }

    const data: Prisma.BusinessProjectUncheckedUpdateInput = {}
    if (dto.title !== undefined) data.title = dto.title.trim()
    if (dto.projectType !== undefined) {
      data.projectType = dto.projectType as BusinessProjectType
    }
    if (dto.region !== undefined) data.region = this.text(dto.region)
    if (dto.budget !== undefined) data.budget = this.text(dto.budget)
    if (dto.description !== undefined) data.description = this.text(dto.description)
    if (dto.status !== undefined) data.status = dto.status as BusinessStatus
    // 商业属性不允许被修改为 false
    data.isCommercial = true

    await this.prisma.$transaction(async (tx) => {
      await tx.businessProject.update({ where: { id }, data })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'business',
          action: 'business:update',
          targetType: 'BUSINESS_PROJECT',
          targetId: id,
          beforeData: { title: project.title, status: String(project.status) },
          afterData: {
            title: dto.title?.trim() ?? project.title,
            status: dto.status ?? String(project.status),
          },
          result: 'SUCCESS',
        },
      })
    })
    return this.detail(id, auth)
  }

  async approve(id: string, auth: UserAuthorization): Promise<AdminBusinessProjectDetail> {
    const project = await this.findScopedProject(id, auth)
    if (!this.isReviewable(project.status)) {
      throw new BadRequestException('仅草稿或待审核项目可以审核通过')
    }
    return this.changeStatus(
      id,
      BusinessStatus.PUBLISHED,
      null,
      'APPROVE',
      'business:approve',
      auth,
    )
  }

  async reject(
    id: string,
    dto: ReviewBusinessProjectDto,
    auth: UserAuthorization,
  ): Promise<AdminBusinessProjectDetail> {
    const project = await this.findScopedProject(id, auth)
    if (!this.isReviewable(project.status)) {
      throw new BadRequestException('该项目已处理，不能驳回')
    }
    return this.changeStatus(
      id,
      BusinessStatus.REJECTED,
      dto.note?.trim() ?? null,
      'REJECT',
      'business:reject',
      auth,
    )
  }

  async close(id: string, auth: UserAuthorization): Promise<AdminBusinessProjectDetail> {
    const project = await this.findScopedProject(id, auth)
    if (project.status !== BusinessStatus.PUBLISHED) {
      throw new BadRequestException('仅已发布项目可以关闭')
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.businessProject.update({
        where: { id },
        data: { status: BusinessStatus.CLOSED },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'business',
          action: 'business:close',
          targetType: 'BUSINESS_PROJECT',
          targetId: id,
          beforeData: { status: String(project.status) },
          afterData: { status: String(BusinessStatus.CLOSED) },
          result: 'SUCCESS',
        },
      })
    })
    return this.detail(id, auth)
  }

  async remove(id: string, auth: UserAuthorization): Promise<{ id: string }> {
    const project = await this.findScopedProject(id, auth)
    await this.prisma.$transaction(async (tx) => {
      await tx.businessProject.update({ where: { id }, data: { deletedAt: new Date() } })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'business',
          action: 'business:delete',
          targetType: 'BUSINESS_PROJECT',
          targetId: id,
          beforeData: { title: project.title, status: String(project.status) },
          result: 'SUCCESS',
        },
      })
    })
    return { id }
  }

  private async changeStatus(
    id: string,
    toStatus: BusinessStatus,
    note: string | null,
    reviewAction: 'APPROVE' | 'REJECT',
    action: string,
    auth: UserAuthorization,
  ): Promise<AdminBusinessProjectDetail> {
    const project = await this.findScopedProject(id, auth)
    await this.prisma.$transaction(async (tx) => {
      await tx.businessProject.update({ where: { id }, data: { status: toStatus } })
      await tx.reviewRecord.create({
        data: {
          targetType: 'BUSINESS_PROJECT',
          targetId: id,
          action: reviewAction,
          fromStatus: String(project.status),
          toStatus: String(toStatus),
          reviewerId: auth.userId,
          note,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'business',
          action,
          targetType: 'BUSINESS_PROJECT',
          targetId: id,
          beforeData: { status: String(project.status) },
          afterData: { status: String(toStatus) },
          result: 'SUCCESS',
          reason: note,
        },
      })
    })
    return this.detail(id, auth)
  }

  private isReviewable(status: BusinessStatus): boolean {
    return status === BusinessStatus.DRAFT || status === BusinessStatus.PENDING
  }

  private async findScopedProject(
    id: string,
    auth: UserAuthorization,
  ): Promise<ProjectWithEnterprise> {
    const project = await this.prisma.businessProject.findFirst({
      where: { id, deletedAt: null, AND: [this.scopeWhere(auth)] },
      include: PROJECT_INCLUDE,
    })
    if (!project) throw new NotFoundException('商务合作项目不存在或不在您的管理范围内')
    return project
  }

  private scopeWhere(auth: UserAuthorization): Prisma.BusinessProjectWhereInput {
    if (auth.isSuperAdmin || auth.roles.includes('PLATFORM_ADMIN')) return {}
    const region = auth.scopes.find((item) => item.scopeType === 'REGION')
    if (region) {
      const parts = (region.scopeValue ?? '')
        .split('/')
        .map((part) => part.trim())
        .filter(Boolean)
      if (parts.length > 0) {
        return {
          enterprise: {
            AND: [{ province: parts[0] }, ...(parts[1] ? [{ city: parts[1] }] : [])],
          },
        }
      }
    }
    if (auth.roles.length > 0) {
      return { enterprise: { ownerUserId: auth.userId } }
    }
    return { id: '__NO_SCOPE__' }
  }

  private assertRegionAccess(
    auth: UserAuthorization,
    province: string | null,
    city: string | null,
  ): void {
    if (auth.isSuperAdmin || auth.roles.includes('PLATFORM_ADMIN')) return
    const region = auth.scopes.find((item) => item.scopeType === 'REGION')
    if (!region) return
    const parts = (region.scopeValue ?? '')
      .split('/')
      .map((part) => part.trim())
      .filter(Boolean)
    if (parts[0] && province !== parts[0]) {
      throw new BadRequestException('只能在授权省份下创建或维护商务合作项目')
    }
    if (parts[1] && city !== parts[1]) {
      throw new BadRequestException('只能在授权城市下创建或维护商务合作项目')
    }
  }

  private text(value: string | undefined | null): string | null {
    const trimmed = value?.trim()
    return trimmed ? trimmed : null
  }

  private toView(project: ProjectWithEnterprise): AdminBusinessProjectView {
    return {
      id: project.id,
      enterpriseId: project.enterpriseId,
      enterpriseName: project.enterprise?.name ?? null,
      title: project.title,
      projectType: String(project.projectType),
      region: project.region,
      budget: project.budget,
      description: project.description,
      isCommercial: project.isCommercial,
      status: String(project.status),
      province: project.enterprise?.province ?? null,
      city: project.enterprise?.city ?? null,
      createdAt: project.createdAt.toISOString(),
      updatedAt: project.updatedAt.toISOString(),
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
