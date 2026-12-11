import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import type {
  AdminAuditLogView,
  AdminClanBranchDetail,
  AdminClanBranchTreeNode,
  AdminClanBranchView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type {
  AdminBranchQueryDto,
  AdminBranchTreeQueryDto,
  CreateAdminBranchDto,
  UpdateAdminBranchDto,
} from './dto/admin-clan-branches.dto'

const BRANCH_INCLUDE = {
  clan: { select: { name: true } },
  parent: { select: { name: true } },
  _count: {
    select: {
      children: { where: { deletedAt: null } },
      members: { where: { deletedAt: null } },
      persons: { where: { deletedAt: null } },
    },
  },
} satisfies Prisma.ClanBranchInclude

type BranchWithRelations = Prisma.ClanBranchGetPayload<{ include: typeof BRANCH_INCLUDE }>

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
export class AdminClanBranchesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: AdminBranchQueryDto,
    auth: UserAuthorization,
  ): Promise<PagedResult<AdminClanBranchView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const andConditions: Prisma.ClanBranchWhereInput[] = [this.scopeWhere(auth)]
    const orConditions: Prisma.ClanBranchWhereInput[] = []
    if (query.hasParent === 'true') andConditions.push({ parentId: { not: null } })
    if (query.hasParent === 'false') andConditions.push({ parentId: null })
    if (keyword) {
      orConditions.push({ name: { contains: keyword } }, { description: { contains: keyword } })
    }

    const where: Prisma.ClanBranchWhereInput = {
      deletedAt: null,
      AND: andConditions,
      ...(orConditions.length > 0 ? { OR: orConditions } : {}),
      ...(query.clanId ? { clanId: query.clanId } : {}),
      ...(query.parentId ? { parentId: query.parentId } : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.clanBranch.findMany({
        where,
        include: BRANCH_INCLUDE,
        orderBy: [{ clanId: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.clanBranch.count({ where }),
    ])

    return {
      items: rows.map((row) => this.toView(row)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async tree(
    query: AdminBranchTreeQueryDto,
    auth: UserAuthorization,
  ): Promise<AdminClanBranchTreeNode[]> {
    await this.assertClan(query.clanId, auth)
    const rows = await this.prisma.clanBranch.findMany({
      where: {
        clanId: query.clanId,
        deletedAt: query.includeInactive ? undefined : null,
      },
      include: BRANCH_INCLUDE,
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    })
    const views = rows.map((row) => this.toView(row))
    const byParent = new Map<string | null, AdminClanBranchTreeNode[]>()
    for (const view of views) {
      const siblings = byParent.get(view.parentId) ?? []
      siblings.push({ ...view, children: [] })
      byParent.set(view.parentId, siblings)
    }
    const build = (parentId: string | null): AdminClanBranchTreeNode[] =>
      (byParent.get(parentId) ?? []).map((node) => ({ ...node, children: build(node.id) }))
    return build(null)
  }

  async detail(id: string, auth: UserAuthorization): Promise<AdminClanBranchDetail> {
    const branch = await this.findScopedBranch(id, auth)
    const auditRows = await this.prisma.auditLog.findMany({
      where: { targetType: 'CLAN_BRANCH', targetId: id },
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
      ...this.toView(branch),
      auditLogs: auditRows.map((row) => this.toAuditView(row)),
    }
  }

  async create(dto: CreateAdminBranchDto, auth: UserAuthorization): Promise<AdminClanBranchDetail> {
    await this.assertClan(dto.clanId, auth)
    await this.assertParent(dto.clanId, dto.parentId)

    const branch = await this.prisma.$transaction(async (tx) => {
      const created = await tx.clanBranch.create({
        data: {
          clanId: dto.clanId,
          parentId: dto.parentId ?? null,
          name: dto.name,
          generationStart: dto.generationStart ?? null,
          description: this.text(dto.description),
          sortOrder: dto.sortOrder ?? 0,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'genealogy',
          action: 'genealogy:branch_create',
          targetType: 'CLAN_BRANCH',
          targetId: created.id,
          afterData: {
            clanId: created.clanId,
            parentId: created.parentId,
            name: created.name,
            sortOrder: created.sortOrder,
          },
          result: 'SUCCESS',
        },
      })
      return created
    })

    return this.detail(branch.id, auth)
  }

  async update(
    id: string,
    dto: UpdateAdminBranchDto,
    auth: UserAuthorization,
  ): Promise<AdminClanBranchDetail> {
    const branch = await this.findScopedBranch(id, auth)
    if (dto.parentId !== undefined) await this.assertParent(branch.clanId, dto.parentId, id)

    const data: Prisma.ClanBranchUncheckedUpdateInput = {}
    if (dto.parentId !== undefined) data.parentId = dto.parentId
    if (dto.name !== undefined) data.name = dto.name
    if (dto.generationStart !== undefined) data.generationStart = dto.generationStart
    if (dto.description !== undefined) data.description = this.text(dto.description)
    if (dto.sortOrder !== undefined) data.sortOrder = dto.sortOrder

    await this.prisma.$transaction(async (tx) => {
      await tx.clanBranch.update({ where: { id }, data })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'genealogy',
          action: 'genealogy:branch_update',
          targetType: 'CLAN_BRANCH',
          targetId: id,
          beforeData: {
            parentId: branch.parentId,
            name: branch.name,
            sortOrder: branch.sortOrder,
          },
          afterData: {
            parentId: dto.parentId === undefined ? branch.parentId : dto.parentId,
            name: dto.name ?? branch.name,
            sortOrder: dto.sortOrder ?? branch.sortOrder,
          },
          result: 'SUCCESS',
        },
      })
    })

    return this.detail(id, auth)
  }

  async remove(id: string, auth: UserAuthorization): Promise<{ id: string }> {
    const branch = await this.findScopedBranch(id, auth)
    if (branch._count.children > 0 || branch._count.members > 0 || branch._count.persons > 0) {
      throw new BadRequestException('该支系仍有子支系、成员或族谱人物，不能删除')
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.clanBranch.update({ where: { id }, data: { deletedAt: new Date() } })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'genealogy',
          action: 'genealogy:branch_delete',
          targetType: 'CLAN_BRANCH',
          targetId: id,
          beforeData: { name: branch.name, clanId: branch.clanId },
          result: 'SUCCESS',
        },
      })
    })
    return { id }
  }

  private async assertClan(clanId: string, auth: UserAuthorization): Promise<void> {
    const clan = await this.prisma.clan.findFirst({
      where: { id: clanId, deletedAt: null, AND: [this.clanScope(auth)] },
      select: { id: true },
    })
    if (!clan) throw new BadRequestException('家族不存在或不在您的管理范围内')
  }

  /** 父级必须同家族；同时向上遍历，禁止把支系挂到自己的后代形成环。 */
  private async assertParent(
    clanId: string,
    parentId: string | null | undefined,
    excludeId?: string,
  ): Promise<void> {
    if (!parentId) return
    if (excludeId && parentId === excludeId) {
      throw new BadRequestException('支系不能以自己作为上级')
    }
    let currentId: string | null = parentId
    const visited = new Set<string>()
    for (let depth = 0; currentId && depth < 100; depth += 1) {
      if (visited.has(currentId)) throw new BadRequestException('支系层级存在循环')
      visited.add(currentId)
      if (excludeId && currentId === excludeId) {
        throw new BadRequestException('不能将支系挂到自己的后代')
      }
      const parent: { id: string; parentId: string | null } | null =
        await this.prisma.clanBranch.findFirst({
          where: { id: currentId, clanId, deletedAt: null },
          select: { id: true, parentId: true },
        })
      if (!parent) throw new BadRequestException('上级支系不存在或不属于该家族')
      currentId = parent.parentId
    }
  }

  private async findScopedBranch(
    id: string,
    auth: UserAuthorization,
  ): Promise<BranchWithRelations> {
    const branch = await this.prisma.clanBranch.findFirst({
      where: { id, deletedAt: null, AND: [this.scopeWhere(auth)] },
      include: BRANCH_INCLUDE,
    })
    if (!branch) throw new NotFoundException('支系不存在或不在您的管理范围内')
    return branch
  }

  private scopeWhere(auth: UserAuthorization): Prisma.ClanBranchWhereInput {
    return { clan: this.clanScope(auth) }
  }

  private clanScope(auth: UserAuthorization): Prisma.ClanWhereInput {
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

  private text(value: string | undefined | null): string | null {
    const trimmed = value?.trim()
    return trimmed ? trimmed : null
  }

  private toView(branch: BranchWithRelations): AdminClanBranchView {
    return {
      id: branch.id,
      clanId: branch.clanId,
      clanName: branch.clan?.name ?? null,
      parentId: branch.parentId,
      parentName: branch.parent?.name ?? null,
      name: branch.name,
      generationStart: branch.generationStart,
      description: branch.description,
      sortOrder: branch.sortOrder,
      childCount: branch._count.children,
      memberCount: branch._count.members,
      personCount: branch._count.persons,
      createdAt: branch.createdAt.toISOString(),
      updatedAt: branch.updatedAt.toISOString(),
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
