import { createHash } from 'node:crypto'
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { OrgStatus, Prisma } from '@prisma/client'
import type {
  AdminAuditLogView,
  AdminEnterpriseDetail,
  AdminEnterpriseView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type {
  AdminEnterpriseQueryDto,
  CreateAdminEnterpriseDto,
  UpdateAdminEnterpriseDto,
} from './dto/admin-enterprises.dto'

const ENTERPRISE_INCLUDE = {
  category: { select: { name: true } },
  owner: { select: { username: true } },
  _count: {
    select: {
      jobs: { where: { deletedAt: null } },
      projects: { where: { deletedAt: null } },
    },
  },
} satisfies Prisma.EnterpriseInclude

type EnterpriseWithRelations = Prisma.EnterpriseGetPayload<{ include: typeof ENTERPRISE_INCLUDE }>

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
export class AdminEnterprisesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: AdminEnterpriseQueryDto,
    auth: UserAuthorization,
  ): Promise<PagedResult<AdminEnterpriseView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const andConditions: Prisma.EnterpriseWhereInput[] = [this.scopeWhere(auth)]
    const orConditions: Prisma.EnterpriseWhereInput[] = []
    if (keyword) {
      orConditions.push(
        { name: { contains: keyword } },
        { introduction: { contains: keyword } },
        { contactName: { contains: keyword } },
      )
    }
    const where: Prisma.EnterpriseWhereInput = {
      deletedAt: null,
      AND: andConditions,
      ...(orConditions.length > 0 ? { OR: orConditions } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.status ? { status: query.status as OrgStatus } : {}),
      ...(query.province ? { province: query.province } : {}),
      ...(query.city ? { city: query.city } : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.enterprise.findMany({
        where,
        include: ENTERPRISE_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.enterprise.count({ where }),
    ])
    return {
      items: rows.map((row) => this.toView(row)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string, auth: UserAuthorization): Promise<AdminEnterpriseDetail> {
    const enterprise = await this.findScopedEnterprise(id, auth)
    const auditRows = await this.prisma.auditLog.findMany({
      where: { targetType: 'ENTERPRISE', targetId: id },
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
      ...this.toView(enterprise),
      auditLogs: auditRows.map((row) => this.toAuditView(row)),
    }
  }

  async create(
    dto: CreateAdminEnterpriseDto,
    auth: UserAuthorization,
  ): Promise<AdminEnterpriseDetail> {
    await this.assertCategory(dto.categoryId)
    await this.assertOwner(dto.ownerUserId)
    this.assertRegionAccess(auth, dto.province, dto.city)

    const enterprise = await this.prisma.$transaction(async (tx) => {
      const created = await tx.enterprise.create({
        data: {
          name: dto.name,
          categoryId: dto.categoryId,
          industry: this.text(dto.industry),
          province: this.text(dto.province),
          city: this.text(dto.city),
          introduction: this.text(dto.introduction),
          contactName: this.text(dto.contactName),
          contactPhone: this.hashPhone(dto.contactPhone),
          website: this.text(dto.website),
          // 商业属性强制标注，任何入口都不得把企业伪装成非商业主体
          isCommercial: true,
          ownerUserId: dto.ownerUserId,
          status: (dto.status ?? 'ACTIVE') as OrgStatus,
          reviewerId: auth.userId,
          reviewedAt: new Date(),
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'enterprise',
          action: 'enterprise:create',
          targetType: 'ENTERPRISE',
          targetId: created.id,
          afterData: {
            name: created.name,
            status: String(created.status),
            ownerUserId: created.ownerUserId,
            isCommercial: created.isCommercial,
          },
          result: 'SUCCESS',
        },
      })
      return created
    })
    return this.detail(enterprise.id, auth)
  }

  async update(
    id: string,
    dto: UpdateAdminEnterpriseDto,
    auth: UserAuthorization,
  ): Promise<AdminEnterpriseDetail> {
    const enterprise = await this.findScopedEnterprise(id, auth)
    if (dto.categoryId) await this.assertCategory(dto.categoryId)
    this.assertRegionAccess(
      auth,
      dto.province !== undefined ? this.text(dto.province) : enterprise.province,
      dto.city !== undefined ? this.text(dto.city) : enterprise.city,
    )

    const data: Prisma.EnterpriseUncheckedUpdateInput = {}
    if (dto.name !== undefined) data.name = dto.name
    if (dto.categoryId !== undefined) data.categoryId = dto.categoryId
    if (dto.industry !== undefined) data.industry = this.text(dto.industry)
    if (dto.province !== undefined) data.province = this.text(dto.province)
    if (dto.city !== undefined) data.city = this.text(dto.city)
    if (dto.introduction !== undefined) data.introduction = this.text(dto.introduction)
    if (dto.contactName !== undefined) data.contactName = this.text(dto.contactName)
    if (dto.contactPhone !== undefined) data.contactPhone = this.hashPhone(dto.contactPhone)
    if (dto.website !== undefined) data.website = this.text(dto.website)
    if (dto.status !== undefined) data.status = dto.status as OrgStatus
    data.isCommercial = true

    await this.prisma.$transaction(async (tx) => {
      await tx.enterprise.update({ where: { id }, data })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'enterprise',
          action: 'enterprise:update',
          targetType: 'ENTERPRISE',
          targetId: id,
          beforeData: { name: enterprise.name, status: String(enterprise.status) },
          afterData: {
            name: dto.name ?? enterprise.name,
            status: dto.status ?? String(enterprise.status),
          },
          result: 'SUCCESS',
        },
      })
    })
    return this.detail(id, auth)
  }

  async remove(id: string, auth: UserAuthorization): Promise<{ id: string }> {
    const enterprise = await this.findScopedEnterprise(id, auth)
    if (enterprise._count.jobs > 0 || enterprise._count.projects > 0) {
      throw new BadRequestException('该企业仍有招聘或商务合作项目，不能删除')
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.enterprise.update({ where: { id }, data: { deletedAt: new Date() } })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'enterprise',
          action: 'enterprise:delete',
          targetType: 'ENTERPRISE',
          targetId: id,
          beforeData: { name: enterprise.name },
          result: 'SUCCESS',
        },
      })
    })
    return { id }
  }

  private async assertCategory(categoryId: string): Promise<void> {
    const category = await this.prisma.enterpriseCategory.findUnique({
      where: { id: categoryId },
      select: { id: true },
    })
    if (!category) throw new BadRequestException('企业分类不存在')
  }

  private async assertOwner(userId: string): Promise<void> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true },
    })
    if (!user) throw new BadRequestException('负责人用户不存在')
  }

  private assertRegionAccess(
    auth: UserAuthorization,
    province: string | undefined | null,
    city: string | undefined | null,
  ): void {
    if (auth.isSuperAdmin || auth.roles.includes('PLATFORM_ADMIN')) return
    const region = auth.scopes.find((item) => item.scopeType === 'REGION')
    if (!region) return
    const parts = (region.scopeValue ?? '')
      .split('/')
      .map((part) => part.trim())
      .filter(Boolean)
    if (parts[0] && province !== parts[0]) {
      throw new BadRequestException('只能在授权省份下创建或维护企业')
    }
    if (parts[1] && city !== parts[1]) {
      throw new BadRequestException('只能在授权城市下创建或维护企业')
    }
  }

  private async findScopedEnterprise(
    id: string,
    auth: UserAuthorization,
  ): Promise<EnterpriseWithRelations> {
    const enterprise = await this.prisma.enterprise.findFirst({
      where: { id, deletedAt: null, AND: [this.scopeWhere(auth)] },
      include: ENTERPRISE_INCLUDE,
    })
    if (!enterprise) throw new NotFoundException('企业不存在或不在您的管理范围内')
    return enterprise
  }

  private scopeWhere(auth: UserAuthorization): Prisma.EnterpriseWhereInput {
    if (auth.isSuperAdmin || auth.roles.includes('PLATFORM_ADMIN')) return {}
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
    if (auth.roles.includes('VERIFIED_MEMBER') || auth.roles.includes('USER')) {
      return { ownerUserId: auth.userId }
    }
    if (auth.roles.length > 0) return { ownerUserId: auth.userId }
    return { id: '__NO_SCOPE__' }
  }

  private text(value: string | undefined | null): string | null {
    const trimmed = value?.trim()
    return trimmed ? trimmed : null
  }

  private hashPhone(value: string | undefined | null): string | null {
    const trimmed = this.text(value)
    return trimmed ? createHash('sha256').update(trimmed).digest('hex') : null
  }

  private toView(enterprise: EnterpriseWithRelations): AdminEnterpriseView {
    return {
      id: enterprise.id,
      name: enterprise.name,
      categoryId: enterprise.categoryId,
      categoryName: enterprise.category?.name ?? null,
      industry: enterprise.industry,
      province: enterprise.province,
      city: enterprise.city,
      introduction: enterprise.introduction,
      contactName: enterprise.contactName,
      website: enterprise.website,
      isCommercial: enterprise.isCommercial,
      status: String(enterprise.status),
      ownerUserId: enterprise.ownerUserId,
      ownerName: enterprise.owner?.username ?? null,
      jobCount: enterprise._count.jobs,
      projectCount: enterprise._count.projects,
      createdBy: enterprise.reviewerId,
      createdAt: enterprise.createdAt.toISOString(),
      updatedAt: enterprise.updatedAt.toISOString(),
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
