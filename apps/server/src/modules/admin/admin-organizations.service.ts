import { createHash } from 'node:crypto'
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { OrgStatus, OrgType, Prisma } from '@prisma/client'
import type {
  AdminAuditLogView,
  AdminOrganizationDetail,
  AdminOrganizationTreeNode,
  AdminOrganizationView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type {
  AdminOrganizationQueryDto,
  CreateAdminOrganizationDto,
  UpdateAdminOrganizationDto,
} from './dto/admin-organizations.dto'

const ORGANIZATION_INCLUDE = {
  parent: { select: { name: true } },
  surname: { select: { name: true } },
  leader: { select: { username: true } },
  _count: {
    select: {
      children: { where: { deletedAt: null } },
      members: { where: { deletedAt: null } },
      announcements: { where: { deletedAt: null } },
    },
  },
} satisfies Prisma.OrganizationInclude

type OrganizationWithRelations = Prisma.OrganizationGetPayload<{
  include: typeof ORGANIZATION_INCLUDE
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

@Injectable()
export class AdminOrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: AdminOrganizationQueryDto,
    auth: UserAuthorization,
  ): Promise<PagedResult<AdminOrganizationView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const andConditions: Prisma.OrganizationWhereInput[] = [await this.scopeWhere(auth)]
    const orConditions: Prisma.OrganizationWhereInput[] = []
    if (query.hasParent === 'true') andConditions.push({ parentId: { not: null } })
    if (query.hasParent === 'false') andConditions.push({ parentId: null })
    if (keyword) {
      orConditions.push(
        { name: { contains: keyword } },
        { introduction: { contains: keyword } },
        { leaderName: { contains: keyword } },
      )
    }

    const where: Prisma.OrganizationWhereInput = {
      deletedAt: null,
      AND: andConditions,
      ...(orConditions.length > 0 ? { OR: orConditions } : {}),
      ...(query.orgType ? { orgType: query.orgType as OrgType } : {}),
      ...(query.status ? { status: query.status as OrgStatus } : {}),
      ...(query.province ? { province: query.province } : {}),
      ...(query.city ? { city: query.city } : {}),
      ...(query.surnameId ? { surnameId: query.surnameId } : {}),
      ...(query.parentId ? { parentId: query.parentId } : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.organization.findMany({
        where,
        include: ORGANIZATION_INCLUDE,
        orderBy: [{ orgType: 'asc' }, { name: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.organization.count({ where }),
    ])

    return {
      items: rows.map((row) => this.toView(row)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async tree(auth: UserAuthorization): Promise<AdminOrganizationTreeNode[]> {
    const rows = await this.prisma.organization.findMany({
      where: { deletedAt: null, AND: [await this.scopeWhere(auth)] },
      include: ORGANIZATION_INCLUDE,
      orderBy: [{ orgType: 'asc' }, { name: 'asc' }],
    })
    const views = rows.map((row) => this.toView(row))
    const byParent = new Map<string | null, AdminOrganizationTreeNode[]>()
    for (const view of views) {
      const siblings = byParent.get(view.parentId) ?? []
      siblings.push({ ...view, children: [] })
      byParent.set(view.parentId, siblings)
    }
    const build = (parentId: string | null): AdminOrganizationTreeNode[] =>
      (byParent.get(parentId) ?? []).map((node) => ({ ...node, children: build(node.id) }))
    return build(null)
  }

  async detail(id: string, auth: UserAuthorization): Promise<AdminOrganizationDetail> {
    const org = await this.findScopedOrganization(id, auth)
    const auditRows = await this.prisma.auditLog.findMany({
      where: { targetType: 'ORGANIZATION', targetId: id },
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
      ...this.toView(org),
      auditLogs: auditRows.map((row) => this.toAuditView(row)),
    }
  }

  async create(
    dto: CreateAdminOrganizationDto,
    auth: UserAuthorization,
  ): Promise<AdminOrganizationDetail> {
    await this.assertParent(dto.parentId, auth)
    this.assertRegionAccess(auth, dto.province, dto.city, dto.county)
    if (dto.surnameId) await this.assertSurname(dto.surnameId)
    const leader = dto.leaderUserId ? await this.assertLeader(dto.leaderUserId) : null

    const org = await this.prisma.$transaction(async (tx) => {
      const created = await tx.organization.create({
        data: {
          name: dto.name,
          orgType: dto.orgType as OrgType,
          parentId: dto.parentId ?? null,
          surnameId: dto.surnameId ?? null,
          province: this.text(dto.province),
          city: this.text(dto.city),
          county: this.text(dto.county),
          leaderName: this.text(dto.leaderName) ?? leader?.username ?? null,
          leaderUserId: dto.leaderUserId ?? null,
          contactPhone: this.hashPhone(dto.contactPhone),
          introduction: this.text(dto.introduction),
          status: (dto.status ?? 'ACTIVE') as OrgStatus,
          createdBy: auth.userId,
        },
      })
      if (dto.leaderUserId) {
        await this.upsertLeader(tx, created.id, dto.leaderUserId, auth.userId)
      }
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'organization',
          action: 'organization:create',
          targetType: 'ORGANIZATION',
          targetId: created.id,
          afterData: {
            name: created.name,
            orgType: String(created.orgType),
            status: String(created.status),
          },
          result: 'SUCCESS',
        },
      })
      return created
    })

    return this.detail(org.id, auth)
  }

  async update(
    id: string,
    dto: UpdateAdminOrganizationDto,
    auth: UserAuthorization,
  ): Promise<AdminOrganizationDetail> {
    const org = await this.findScopedOrganization(id, auth)
    if (dto.parentId !== undefined) await this.assertParent(dto.parentId, auth, id)
    this.assertRegionAccess(
      auth,
      dto.province !== undefined ? this.text(dto.province) : org.province,
      dto.city !== undefined ? this.text(dto.city) : org.city,
      dto.county !== undefined ? this.text(dto.county) : org.county,
    )
    if (dto.surnameId !== undefined && dto.surnameId) await this.assertSurname(dto.surnameId)
    if (dto.leaderUserId !== undefined && dto.leaderUserId) {
      await this.assertLeader(dto.leaderUserId)
    }

    const data: Prisma.OrganizationUncheckedUpdateInput = {}
    if (dto.name !== undefined) data.name = dto.name
    if (dto.orgType !== undefined) data.orgType = dto.orgType as OrgType
    if (dto.parentId !== undefined) data.parentId = dto.parentId
    if (dto.surnameId !== undefined) data.surnameId = dto.surnameId
    if (dto.province !== undefined) data.province = this.text(dto.province)
    if (dto.city !== undefined) data.city = this.text(dto.city)
    if (dto.county !== undefined) data.county = this.text(dto.county)
    if (dto.leaderName !== undefined) data.leaderName = this.text(dto.leaderName)
    if (dto.leaderUserId !== undefined) data.leaderUserId = dto.leaderUserId
    if (dto.contactPhone !== undefined) data.contactPhone = this.hashPhone(dto.contactPhone)
    if (dto.introduction !== undefined) data.introduction = this.text(dto.introduction)
    if (dto.status !== undefined) data.status = dto.status as OrgStatus

    await this.prisma.$transaction(async (tx) => {
      await tx.organization.update({ where: { id }, data })
      if (dto.leaderUserId) await this.upsertLeader(tx, id, dto.leaderUserId, auth.userId)
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'organization',
          action: 'organization:update',
          targetType: 'ORGANIZATION',
          targetId: id,
          beforeData: {
            name: org.name,
            status: String(org.status),
            parentId: org.parentId,
          },
          afterData: {
            name: dto.name ?? org.name,
            status: dto.status ?? String(org.status),
            parentId: dto.parentId === undefined ? org.parentId : dto.parentId,
          },
          result: 'SUCCESS',
        },
      })
    })

    return this.detail(id, auth)
  }

  async remove(id: string, auth: UserAuthorization): Promise<{ id: string }> {
    const org = await this.findScopedOrganization(id, auth)
    if (org._count.children > 0 || org._count.members > 0) {
      throw new BadRequestException('该组织仍有下属组织或成员，不能删除')
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.organization.update({ where: { id }, data: { deletedAt: new Date() } })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'organization',
          action: 'organization:delete',
          targetType: 'ORGANIZATION',
          targetId: id,
          beforeData: { name: org.name, orgType: String(org.orgType) },
          result: 'SUCCESS',
        },
      })
    })
    return { id }
  }

  private async assertParent(
    parentId: string | null | undefined,
    auth: UserAuthorization,
    excludeId?: string,
  ): Promise<void> {
    if (!parentId) return
    if (excludeId && parentId === excludeId) {
      throw new BadRequestException('组织不能以自己作为上级')
    }
    const scope = await this.scopeWhere(auth)
    let currentId: string | null = parentId
    const visited = new Set<string>()
    for (let depth = 0; currentId && depth < 100; depth += 1) {
      if (visited.has(currentId)) throw new BadRequestException('组织层级存在循环')
      visited.add(currentId)
      if (excludeId && currentId === excludeId) {
        throw new BadRequestException('不能将组织挂到自己的下级')
      }
      const parent: { id: string; parentId: string | null } | null =
        await this.prisma.organization.findFirst({
          where: { id: currentId, deletedAt: null, AND: [scope] },
          select: { id: true, parentId: true },
        })
      if (!parent) throw new BadRequestException('上级组织不存在或不在管理范围内')
      currentId = parent.parentId
    }
  }

  /** 地区管理员只能在自己的省/市/县范围内创建或移动组织。 */
  private assertRegionAccess(
    auth: UserAuthorization,
    province: string | undefined | null,
    city: string | undefined | null,
    county: string | undefined | null,
  ): void {
    if (auth.isSuperAdmin || auth.roles.includes('PLATFORM_ADMIN')) return
    const region = auth.scopes.find((item) => item.scopeType === 'REGION')
    if (!region) return
    const parts = (region.scopeValue ?? '')
      .split('/')
      .map((part) => part.trim())
      .filter(Boolean)
    if (parts[0] && province !== parts[0]) {
      throw new BadRequestException('只能在授权省份下创建或维护组织')
    }
    if (parts[1] && city !== parts[1]) {
      throw new BadRequestException('只能在授权城市下创建或维护组织')
    }
    if (parts[2] && county !== parts[2]) {
      throw new BadRequestException('只能在授权区县下创建或维护组织')
    }
  }

  private async assertSurname(surnameId: string): Promise<void> {
    const surname = await this.prisma.surname.findFirst({
      where: { id: surnameId, deletedAt: null },
      select: { id: true },
    })
    if (!surname) throw new BadRequestException('姓氏不存在')
  }

  private async assertLeader(userId: string): Promise<{ username: string }> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { username: true },
    })
    if (!user) throw new BadRequestException('负责人用户不存在')
    return user
  }

  private async upsertLeader(
    tx: Prisma.TransactionClient,
    organizationId: string,
    userId: string,
    reviewerId: string,
  ): Promise<void> {
    const existing = await tx.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
      select: { id: true },
    })
    if (existing) {
      await tx.organizationMember.update({
        where: { id: existing.id },
        data: {
          role: 'LEADER',
          joinStatus: 'APPROVED',
          approvedBy: reviewerId,
          approvedAt: new Date(),
        },
      })
      return
    }
    await tx.organizationMember.create({
      data: {
        organizationId,
        userId,
        role: 'LEADER',
        joinStatus: 'APPROVED',
        approvedBy: reviewerId,
        approvedAt: new Date(),
      },
    })
  }

  private async findScopedOrganization(
    id: string,
    auth: UserAuthorization,
  ): Promise<OrganizationWithRelations> {
    const org = await this.prisma.organization.findFirst({
      where: { id, deletedAt: null, AND: [await this.scopeWhere(auth)] },
      include: ORGANIZATION_INCLUDE,
    })
    if (!org) throw new NotFoundException('组织不存在或不在您的管理范围内')
    return org
  }

  private async scopeWhere(auth: UserAuthorization): Promise<Prisma.OrganizationWhereInput> {
    if (auth.isSuperAdmin || auth.roles.includes('PLATFORM_ADMIN')) return {}

    const region = auth.scopes.find((item) => item.scopeType === 'REGION')
    if (region) {
      const parts = (region.scopeValue ?? '')
        .split('/')
        .map((part) => part.trim())
        .filter(Boolean)
      if (parts.length > 0) {
        return {
          AND: [
            { province: parts[0] },
            ...(parts[1] ? [{ city: parts[1] }] : []),
            ...(parts[2] ? [{ county: parts[2] }] : []),
          ],
        }
      }
    }

    const organization = auth.scopes.find(
      (item) => item.scopeType === 'ORGANIZATION' && item.scopeId,
    )
    if (organization?.scopeId) return { id: organization.scopeId }

    const clan = auth.scopes.find((item) => item.scopeType === 'CLAN' && item.scopeId)
    if (clan?.scopeId) {
      const linked = await this.prisma.clan.findFirst({
        where: { id: clan.scopeId, deletedAt: null },
        select: { surnameId: true },
      })
      if (linked?.surnameId) return { surnameId: linked.surnameId }
    }

    if (auth.roles.length > 0) return { createdBy: auth.userId }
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

  private toView(org: OrganizationWithRelations): AdminOrganizationView {
    return {
      id: org.id,
      name: org.name,
      orgType: String(org.orgType),
      parentId: org.parentId,
      parentName: org.parent?.name ?? null,
      surnameId: org.surnameId,
      surnameName: org.surname?.name ?? null,
      province: org.province,
      city: org.city,
      county: org.county,
      leaderName: org.leaderName,
      leaderUsername: org.leader?.username ?? null,
      introduction: org.introduction,
      status: String(org.status),
      memberCount: org._count.members,
      childCount: org._count.children,
      announcementCount: org._count.announcements,
      createdBy: org.createdBy,
      createdAt: org.createdAt.toISOString(),
      updatedAt: org.updatedAt.toISOString(),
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
