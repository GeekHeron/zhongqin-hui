import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { CharityCategory, CharityStatus, Prisma } from '@prisma/client'
import type {
  AdminAuditLogView,
  AdminCharityProjectDetail,
  AdminCharityProjectView,
  AdminCharityUpdateView,
  AdminReviewRecordView,
  PagedResult,
} from '@zqh/shared-types'
import { CHARITY_DISCLAIMER } from '../charity/charity.service'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type {
  AdminCharityProjectQueryDto,
  CreateAdminCharityProjectDto,
  CreateAdminCharityUpdateDto,
  ReviewCharityProjectDto,
  UpdateAdminCharityProjectDto,
} from './dto/admin-charity-projects.dto'

const PROJECT_INCLUDE = {
  partnerOrg: { select: { name: true, province: true, city: true, deletedAt: true } },
  _count: { select: { updates: true } },
} satisfies Prisma.CharityProjectInclude

type ProjectWithRelations = Prisma.CharityProjectGetPayload<{ include: typeof PROJECT_INCLUDE }>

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
 * 后台公益项目管理。合规红线：
 * - 不提供任何募捐、支付、资金募集字段或接口；
 * - 合规免责声明由服务端强制写入，后台输入无法覆盖；
 * - 进展记录只记录和展示服务成果，不记录资金往来。
 */
@Injectable()
export class AdminCharityProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: AdminCharityProjectQueryDto,
    auth: UserAuthorization,
  ): Promise<PagedResult<AdminCharityProjectView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const orConditions: Prisma.CharityProjectWhereInput[] = []
    if (keyword) {
      orConditions.push(
        { title: { contains: keyword } },
        { organizer: { contains: keyword } },
        { targetGroup: { contains: keyword } },
      )
    }
    const where: Prisma.CharityProjectWhereInput = {
      deletedAt: null,
      AND: [this.scopeWhere(auth)],
      ...(orConditions.length > 0 ? { OR: orConditions } : {}),
      ...(query.status ? { status: query.status as CharityStatus } : {}),
      ...(query.category ? { category: query.category as CharityCategory } : {}),
      ...(query.partnerOrgId ? { partnerOrgId: query.partnerOrgId } : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.charityProject.findMany({
        where,
        include: PROJECT_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.charityProject.count({ where }),
    ])
    const reviewerNames = await this.loadUserNames(rows.map((row) => row.reviewerId))
    return {
      items: rows.map((row) => this.toView(row, reviewerNames)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string, auth: UserAuthorization): Promise<AdminCharityProjectDetail> {
    const project = await this.findScopedProject(id, auth)
    const [auditRows, updateRows, reviewRows] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: { targetType: 'CHARITY_PROJECT', targetId: id },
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
      this.prisma.charityUpdate.findMany({
        where: { projectId: id },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.reviewRecord.findMany({
        where: { targetType: 'CHARITY_PROJECT', targetId: id },
        orderBy: { createdAt: 'desc' },
      }),
    ])
    const userNames = await this.loadUserNames([
      ...reviewRows.map((row) => row.reviewerId),
      project.reviewerId,
      ...updateRows.map((row) => row.createdBy),
    ])

    return {
      ...this.toView(project, userNames),
      updates: updateRows.map((row): AdminCharityUpdateView => ({
        id: row.id,
        title: row.title,
        content: row.content,
        progressPercent: row.progressPercent,
        createdByName: row.createdBy ? (userNames.get(row.createdBy) ?? null) : null,
        createdAt: row.createdAt.toISOString(),
      })),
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

  async create(
    dto: CreateAdminCharityProjectDto,
    auth: UserAuthorization,
  ): Promise<AdminCharityProjectDetail> {
    await this.assertPartnerAccess(auth, dto.partnerOrgId)

    const project = await this.prisma.$transaction(async (tx) => {
      const created = await tx.charityProject.create({
        data: {
          title: dto.title.trim(),
          category: dto.category as CharityCategory,
          organizer: dto.organizer.trim(),
          partnerOrgId: dto.partnerOrgId ?? null,
          targetGroup: this.text(dto.targetGroup),
          goalDescription: this.text(dto.goalDescription),
          progressDescription: this.text(dto.progressDescription),
          // 合规声明由服务端统一写入，不接受任何用户输入覆盖
          disclaimer: CHARITY_DISCLAIMER,
          status: (dto.status ?? 'PENDING') as CharityStatus,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'charity',
          action: 'charity:create',
          targetType: 'CHARITY_PROJECT',
          targetId: created.id,
          afterData: {
            title: created.title,
            status: String(created.status),
            category: String(created.category),
            donationEnabled: false,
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
    dto: UpdateAdminCharityProjectDto,
    auth: UserAuthorization,
  ): Promise<AdminCharityProjectDetail> {
    const project = await this.findScopedProject(id, auth)
    if (dto.partnerOrgId !== undefined) {
      await this.assertPartnerAccess(auth, dto.partnerOrgId)
    }
    if (dto.title !== undefined && !dto.title.trim()) {
      throw new BadRequestException('项目标题不能为空')
    }
    if (dto.organizer !== undefined && !dto.organizer.trim()) {
      throw new BadRequestException('发起方不能为空')
    }

    const data: Prisma.CharityProjectUncheckedUpdateInput = {}
    if (dto.title !== undefined) data.title = dto.title.trim()
    if (dto.category !== undefined) data.category = dto.category as CharityCategory
    if (dto.organizer !== undefined) data.organizer = dto.organizer.trim()
    if (dto.partnerOrgId !== undefined) data.partnerOrgId = dto.partnerOrgId
    if (dto.targetGroup !== undefined) data.targetGroup = this.text(dto.targetGroup)
    if (dto.goalDescription !== undefined) data.goalDescription = this.text(dto.goalDescription)
    if (dto.progressDescription !== undefined) {
      data.progressDescription = this.text(dto.progressDescription)
    }
    data.disclaimer = CHARITY_DISCLAIMER

    await this.prisma.$transaction(async (tx) => {
      await tx.charityProject.update({ where: { id }, data })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'charity',
          action: 'charity:update',
          targetType: 'CHARITY_PROJECT',
          targetId: id,
          beforeData: { title: project.title, status: String(project.status) },
          afterData: { title: dto.title?.trim() ?? project.title },
          result: 'SUCCESS',
        },
      })
    })
    return this.detail(id, auth)
  }

  async approve(id: string, auth: UserAuthorization): Promise<AdminCharityProjectDetail> {
    const project = await this.findScopedProject(id, auth)
    if (!this.isReviewable(project.status)) {
      throw new BadRequestException('仅草稿或待审核公益项目可以审核通过')
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.charityProject.update({
        where: { id },
        data: {
          status: CharityStatus.PUBLISHED,
          reviewerId: auth.userId,
          reviewedAt: new Date(),
          reviewNote: null,
        },
      })
      await tx.reviewRecord.create({
        data: {
          targetType: 'CHARITY_PROJECT',
          targetId: id,
          action: 'APPROVE',
          fromStatus: String(project.status),
          toStatus: String(CharityStatus.PUBLISHED),
          reviewerId: auth.userId,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'charity',
          action: 'charity:approve',
          targetType: 'CHARITY_PROJECT',
          targetId: id,
          beforeData: { status: String(project.status) },
          afterData: { status: String(CharityStatus.PUBLISHED) },
          result: 'SUCCESS',
        },
      })
    })
    return this.detail(id, auth)
  }

  /** 驳回不改变枚举，退回草稿并记录原因与审核轨迹。 */
  async reject(
    id: string,
    dto: ReviewCharityProjectDto,
    auth: UserAuthorization,
  ): Promise<AdminCharityProjectDetail> {
    const project = await this.findScopedProject(id, auth)
    if (!this.isReviewable(project.status)) {
      throw new BadRequestException('该项目已处理，不能驳回')
    }
    const note = dto.note?.trim() ?? null
    await this.prisma.$transaction(async (tx) => {
      await tx.charityProject.update({
        where: { id },
        data: {
          status: CharityStatus.DRAFT,
          reviewerId: auth.userId,
          reviewedAt: new Date(),
          reviewNote: note,
        },
      })
      await tx.reviewRecord.create({
        data: {
          targetType: 'CHARITY_PROJECT',
          targetId: id,
          action: 'REJECT',
          fromStatus: String(project.status),
          toStatus: String(CharityStatus.DRAFT),
          reviewerId: auth.userId,
          note,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'charity',
          action: 'charity:reject',
          targetType: 'CHARITY_PROJECT',
          targetId: id,
          beforeData: { status: String(project.status) },
          afterData: { status: String(CharityStatus.DRAFT) },
          result: 'SUCCESS',
          reason: note,
        },
      })
    })
    return this.detail(id, auth)
  }

  async close(id: string, auth: UserAuthorization): Promise<AdminCharityProjectDetail> {
    const project = await this.findScopedProject(id, auth)
    if (project.status !== CharityStatus.PUBLISHED) {
      throw new BadRequestException('仅已发布公益项目可以关闭')
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.charityProject.update({
        where: { id },
        data: { status: CharityStatus.CLOSED },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'charity',
          action: 'charity:close',
          targetType: 'CHARITY_PROJECT',
          targetId: id,
          beforeData: { status: String(project.status) },
          afterData: { status: String(CharityStatus.CLOSED) },
          result: 'SUCCESS',
        },
      })
    })
    return this.detail(id, auth)
  }

  async addUpdate(
    id: string,
    dto: CreateAdminCharityUpdateDto,
    auth: UserAuthorization,
  ): Promise<AdminCharityProjectDetail> {
    const project = await this.findScopedProject(id, auth)
    if (project.status !== CharityStatus.PUBLISHED) {
      throw new BadRequestException('仅已发布项目可以记录服务进展')
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.charityUpdate.create({
        data: {
          projectId: id,
          title: dto.title.trim(),
          content: dto.content.trim(),
          progressPercent: dto.progressPercent,
          createdBy: auth.userId,
        },
      })
      await tx.charityProject.update({
        where: { id },
        data: { progressDescription: dto.content.trim() },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'charity',
          action: 'charity:progress',
          targetType: 'CHARITY_PROJECT',
          targetId: id,
          afterData: {
            title: dto.title.trim(),
            progressPercent: dto.progressPercent ?? null,
            donationEnabled: false,
          },
          result: 'SUCCESS',
        },
      })
    })
    return this.detail(id, auth)
  }

  async remove(id: string, auth: UserAuthorization): Promise<{ id: string }> {
    const project = await this.findScopedProject(id, auth)
    if (project.status === CharityStatus.PUBLISHED) {
      throw new BadRequestException('请先关闭已发布项目，再执行删除')
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.charityProject.update({ where: { id }, data: { deletedAt: new Date() } })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'charity',
          action: 'charity:delete',
          targetType: 'CHARITY_PROJECT',
          targetId: id,
          beforeData: { title: project.title, status: String(project.status) },
          result: 'SUCCESS',
        },
      })
    })
    return { id }
  }

  private isReviewable(status: CharityStatus): boolean {
    return status === CharityStatus.DRAFT || status === CharityStatus.PENDING
  }

  private async findScopedProject(
    id: string,
    auth: UserAuthorization,
  ): Promise<ProjectWithRelations> {
    const project = await this.prisma.charityProject.findFirst({
      where: { id, deletedAt: null, AND: [this.scopeWhere(auth)] },
      include: PROJECT_INCLUDE,
    })
    if (!project) throw new NotFoundException('公益项目不存在或不在您的管理范围内')
    return project
  }

  private async assertPartnerAccess(
    auth: UserAuthorization,
    partnerOrgId: string | undefined,
  ): Promise<void> {
    const isPlatformRole =
      auth.isSuperAdmin ||
      auth.roles.includes('PLATFORM_ADMIN') ||
      auth.roles.includes('CONTENT_REVIEWER')
    if (isPlatformRole) {
      if (partnerOrgId) await this.assertPartnerOrg(partnerOrgId)
      return
    }
    const region = auth.scopes.find((item) => item.scopeType === 'REGION')
    if (region) {
      if (!partnerOrgId) {
        throw new BadRequestException('地区管理员创建公益项目必须绑定本地区合作组织')
      }
      const org = await this.assertPartnerOrg(partnerOrgId)
      const parts = (region.scopeValue ?? '')
        .split('/')
        .map((part) => part.trim())
        .filter(Boolean)
      if (parts[0] && org.province !== parts[0]) {
        throw new BadRequestException('只能绑定授权省份内的合作组织')
      }
      if (parts[1] && org.city !== parts[1]) {
        throw new BadRequestException('只能绑定授权城市内的合作组织')
      }
      return
    }
    const organization = auth.scopes.find(
      (item) => item.scopeType === 'ORGANIZATION' && item.scopeId,
    )
    if (organization?.scopeId) {
      if (partnerOrgId !== organization.scopeId) {
        throw new BadRequestException('只能为授权组织创建或维护公益项目')
      }
      return
    }
    throw new BadRequestException('当前账号没有可维护的公益项目数据范围')
  }

  private async assertPartnerOrg(
    partnerOrgId: string,
  ): Promise<{ id: string; province: string | null; city: string | null }> {
    const org = await this.prisma.organization.findFirst({
      where: { id: partnerOrgId, deletedAt: null },
      select: { id: true, province: true, city: true },
    })
    if (!org) throw new BadRequestException('合作组织不存在')
    return org
  }

  private scopeWhere(auth: UserAuthorization): Prisma.CharityProjectWhereInput {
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
          partnerOrg: {
            AND: [{ province: parts[0] }, ...(parts[1] ? [{ city: parts[1] }] : [])],
          },
        }
      }
    }
    const organization = auth.scopes.find(
      (item) => item.scopeType === 'ORGANIZATION' && item.scopeId,
    )
    if (organization?.scopeId) return { partnerOrgId: organization.scopeId }
    return { id: '__NO_SCOPE__' }
  }

  private text(value: string | undefined | null): string | null {
    const trimmed = value?.trim()
    return trimmed ? trimmed : null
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

  private toView(
    project: ProjectWithRelations,
    userNames: Map<string, string>,
  ): AdminCharityProjectView {
    return {
      id: project.id,
      title: project.title,
      category: String(project.category),
      organizer: project.organizer,
      partnerOrgId: project.partnerOrgId,
      partnerOrgName: project.partnerOrg?.name ?? null,
      targetGroup: project.targetGroup,
      goalDescription: project.goalDescription,
      progressDescription: project.progressDescription,
      disclaimer: project.disclaimer,
      status: String(project.status),
      updateCount: project._count.updates,
      reviewerName: project.reviewerId ? (userNames.get(project.reviewerId) ?? null) : null,
      reviewedAt: project.reviewedAt ? project.reviewedAt.toISOString() : null,
      reviewNote: project.reviewNote,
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
