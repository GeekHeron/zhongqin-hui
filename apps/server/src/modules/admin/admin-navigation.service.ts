import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { CommonStatus, NavPosition, Prisma } from '@prisma/client'
import type {
  AdminAuditLogView,
  AdminNavigationDetail,
  AdminNavigationTreeNode,
  AdminNavigationView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type {
  AdminNavigationQueryDto,
  CreateAdminNavigationDto,
  UpdateAdminNavigationDto,
} from './dto/admin-navigation.dto'

const NAV_INCLUDE = {
  parent: { select: { title: true } },
  _count: { select: { children: true } },
} satisfies Prisma.NavigationItemInclude

type NavigationWithRelations = Prisma.NavigationItemGetPayload<{ include: typeof NAV_INCLUDE }>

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
export class AdminNavigationService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: AdminNavigationQueryDto,
    _auth: UserAuthorization,
  ): Promise<PagedResult<AdminNavigationView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const where: Prisma.NavigationItemWhereInput = {
      ...(keyword
        ? { OR: [{ title: { contains: keyword } }, { url: { contains: keyword } }] }
        : {}),
      ...(query.position ? { position: query.position as NavPosition } : {}),
      ...(query.status ? { status: query.status as CommonStatus } : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.navigationItem.findMany({
        where,
        include: NAV_INCLUDE,
        orderBy: [{ position: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.navigationItem.count({ where }),
    ])
    return {
      items: rows.map((row) => this.toView(row)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async tree(position?: string, _auth?: UserAuthorization): Promise<AdminNavigationTreeNode[]> {
    const where: Prisma.NavigationItemWhereInput = position
      ? { position: position as NavPosition }
      : {}
    const rows = await this.prisma.navigationItem.findMany({
      where,
      include: NAV_INCLUDE,
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    })
    const nodes = new Map<string, AdminNavigationTreeNode>()
    for (const row of rows) {
      nodes.set(row.id, { ...this.toView(row), children: [] })
    }
    const roots: AdminNavigationTreeNode[] = []
    for (const row of rows) {
      const node = nodes.get(row.id)!
      if (row.parentId && nodes.has(row.parentId)) {
        nodes.get(row.parentId)!.children.push(node)
      } else {
        roots.push(node)
      }
    }
    return roots
  }

  async detail(id: string, _auth: UserAuthorization): Promise<AdminNavigationDetail> {
    const item = await this.findItem(id)
    const auditRows = await this.prisma.auditLog.findMany({
      where: { targetType: 'NAVIGATION', targetId: id },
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
      ...this.toView(item),
      auditLogs: auditRows.map((row) => this.toAuditView(row)),
    }
  }

  async create(
    dto: CreateAdminNavigationDto,
    auth: UserAuthorization,
  ): Promise<AdminNavigationDetail> {
    this.assertUrl(dto.url, dto.isExternal ?? false)
    if (dto.parentId) await this.assertParent(dto.parentId, null, dto.position)

    const item = await this.prisma.$transaction(async (tx) => {
      const created = await tx.navigationItem.create({
        data: {
          title: dto.title.trim(),
          url: dto.url.trim(),
          parentId: dto.parentId ?? null,
          position: dto.position as NavPosition,
          isExternal: dto.isExternal ?? false,
          sortOrder: dto.sortOrder ?? 0,
          status: (dto.status ?? 'ACTIVE') as CommonStatus,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'navigation',
          action: 'navigation:create',
          targetType: 'NAVIGATION',
          targetId: created.id,
          afterData: {
            title: created.title,
            position: String(created.position),
            parentId: created.parentId,
            sortOrder: created.sortOrder,
          },
          result: 'SUCCESS',
        },
      })
      return created
    })
    return this.detail(item.id, auth)
  }

  async update(
    id: string,
    dto: UpdateAdminNavigationDto,
    auth: UserAuthorization,
  ): Promise<AdminNavigationDetail> {
    const item = await this.findItem(id)
    if (dto.title !== undefined && !dto.title.trim()) {
      throw new BadRequestException('导航标题不能为空')
    }
    const url = dto.url !== undefined ? dto.url.trim() : item.url
    const isExternal = dto.isExternal !== undefined ? dto.isExternal : item.isExternal
    this.assertUrl(url, isExternal)

    const position = dto.position !== undefined ? dto.position : String(item.position)
    if (
      dto.position !== undefined &&
      dto.position !== String(item.position) &&
      item._count.children > 0
    ) {
      throw new BadRequestException('存在子导航时不能修改展示位置')
    }
    if (dto.parentId !== undefined && dto.parentId !== null) {
      await this.assertParent(dto.parentId, id, position)
    }

    const data: Prisma.NavigationItemUncheckedUpdateInput = {}
    if (dto.title !== undefined) data.title = dto.title.trim()
    if (dto.url !== undefined) data.url = dto.url.trim()
    if (dto.parentId !== undefined) data.parentId = dto.parentId
    if (dto.position !== undefined) data.position = dto.position as NavPosition
    if (dto.isExternal !== undefined) data.isExternal = dto.isExternal
    if (dto.sortOrder !== undefined) data.sortOrder = dto.sortOrder
    if (dto.status !== undefined) data.status = dto.status as CommonStatus

    await this.prisma.$transaction(async (tx) => {
      await tx.navigationItem.update({ where: { id }, data })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'navigation',
          action: 'navigation:update',
          targetType: 'NAVIGATION',
          targetId: id,
          beforeData: { title: item.title, sortOrder: item.sortOrder, parentId: item.parentId },
          afterData: {
            title: dto.title?.trim() ?? item.title,
            sortOrder: dto.sortOrder ?? item.sortOrder,
            parentId: dto.parentId === undefined ? item.parentId : dto.parentId,
          },
          result: 'SUCCESS',
        },
      })
    })
    return this.detail(id, auth)
  }

  async setStatus(
    id: string,
    status: CommonStatus,
    auth: UserAuthorization,
  ): Promise<AdminNavigationDetail> {
    const item = await this.findItem(id)
    if (item.status === status) {
      throw new BadRequestException(
        status === CommonStatus.ACTIVE ? '该导航已启用' : '该导航已停用',
      )
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.navigationItem.update({ where: { id }, data: { status } })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'navigation',
          action: status === CommonStatus.ACTIVE ? 'navigation:activate' : 'navigation:deactivate',
          targetType: 'NAVIGATION',
          targetId: id,
          beforeData: { status: String(item.status) },
          afterData: { status: String(status) },
          result: 'SUCCESS',
        },
      })
    })
    return this.detail(id, auth)
  }

  async remove(id: string, auth: UserAuthorization): Promise<{ id: string }> {
    const item = await this.findItem(id)
    if (item._count.children > 0) {
      throw new BadRequestException('存在子导航时不能删除，请先删除或迁移子导航')
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.navigationItem.delete({ where: { id } })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'navigation',
          action: 'navigation:delete',
          targetType: 'NAVIGATION',
          targetId: id,
          beforeData: { title: item.title, position: String(item.position) },
          result: 'SUCCESS',
        },
      })
    })
    return { id }
  }

  private assertUrl(url: string, isExternal: boolean): void {
    if (isExternal) {
      if (!/^https?:\/\//i.test(url)) {
        throw new BadRequestException('外部导航链接必须以 http:// 或 https:// 开头')
      }
      return
    }
    if (!url.startsWith('/')) {
      throw new BadRequestException('站内导航链接必须以 / 开头；外部链接请勾选外链')
    }
  }

  private async assertParent(
    parentId: string,
    excludeId: string | null,
    position: string,
  ): Promise<void> {
    if (excludeId && parentId === excludeId) {
      throw new BadRequestException('导航不能以自身作为上级')
    }
    const parent = await this.prisma.navigationItem.findUnique({
      where: { id: parentId },
      select: { id: true, parentId: true, position: true },
    })
    if (!parent) throw new BadRequestException('上级导航不存在')
    if (String(parent.position) !== position) {
      throw new BadRequestException('上级导航必须与目标导航处于同一展示位置')
    }

    const visited = new Set<string>([parentId])
    let current = parent
    while (current.parentId) {
      if (current.parentId === excludeId) {
        throw new BadRequestException('不能将导航挂到自身后代形成循环')
      }
      if (visited.has(current.parentId)) {
        throw new BadRequestException('导航层级存在循环引用')
      }
      visited.add(current.parentId)
      const ancestor = await this.prisma.navigationItem.findUnique({
        where: { id: current.parentId },
        select: { id: true, parentId: true, position: true },
      })
      if (!ancestor) break
      current = ancestor
    }
  }

  private async findItem(id: string): Promise<NavigationWithRelations> {
    const item = await this.prisma.navigationItem.findUnique({
      where: { id },
      include: NAV_INCLUDE,
    })
    if (!item) throw new NotFoundException('导航不存在')
    return item
  }

  private toView(item: NavigationWithRelations): AdminNavigationView {
    return {
      id: item.id,
      title: item.title,
      url: item.url,
      parentId: item.parentId,
      parentTitle: item.parent?.title ?? null,
      position: String(item.position),
      isExternal: item.isExternal,
      sortOrder: item.sortOrder,
      status: String(item.status),
      childCount: item._count.children,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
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
