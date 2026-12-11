import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import type {
  AdminAuditLogView,
  AdminPermissionDetail,
  AdminPermissionModule,
  AdminPermissionView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type {
  AdminPermissionQueryDto,
  CreatePermissionDto,
  UpdatePermissionDto,
} from './dto/admin-permissions.dto'

const PERMISSION_INCLUDE = {
  roles: { include: { role: { select: { code: true } } } },
  _count: { select: { roles: true } },
} satisfies Prisma.PermissionInclude

type PermissionWithRelations = Prisma.PermissionGetPayload<{
  include: typeof PERMISSION_INCLUDE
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
export class AdminPermissionsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: AdminPermissionQueryDto): Promise<PagedResult<AdminPermissionView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const where: Prisma.PermissionWhereInput = {
      ...(query.module ? { module: query.module } : {}),
      ...(keyword
        ? {
            OR: [
              { code: { contains: keyword, mode: 'insensitive' } },
              { name: { contains: keyword, mode: 'insensitive' } },
              { module: { contains: keyword, mode: 'insensitive' } },
              { action: { contains: keyword, mode: 'insensitive' } },
              { description: { contains: keyword, mode: 'insensitive' } },
            ],
          }
        : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.permission.findMany({
        where,
        include: PERMISSION_INCLUDE,
        orderBy: [{ module: 'asc' }, { action: 'asc' }, { code: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.permission.count({ where }),
    ])

    return {
      items: rows.map((row) => this.toView(row)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async modules(): Promise<AdminPermissionModule[]> {
    const rows = await this.prisma.permission.findMany({ select: { module: true } })
    const counts = new Map<string, number>()
    for (const row of rows) counts.set(row.module, (counts.get(row.module) ?? 0) + 1)
    return [...counts.entries()]
      .map(([module, count]) => ({ module, count }))
      .sort((a, b) => a.module.localeCompare(b.module))
  }

  async detail(id: string): Promise<AdminPermissionDetail> {
    const permission = await this.findPermission(id)
    const auditRows = await this.prisma.auditLog.findMany({
      where: { targetType: 'PERMISSION', targetId: id },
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
      ...this.toView(permission),
      auditLogs: auditRows.map((row) => this.toAuditView(row)),
    }
  }

  async create(dto: CreatePermissionDto, auth: UserAuthorization): Promise<AdminPermissionDetail> {
    const exists = await this.prisma.permission.findUnique({ where: { code: dto.code } })
    if (exists) throw new BadRequestException('权限码已存在')

    const permission = await this.prisma.$transaction(async (tx) => {
      const created = await tx.permission.create({
        data: {
          code: dto.code,
          name: dto.name,
          module: dto.module,
          action: dto.action,
          description: dto.description ?? null,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'permission',
          action: 'permission:create',
          targetType: 'PERMISSION',
          targetId: created.id,
          afterData: {
            code: created.code,
            name: created.name,
            module: created.module,
            action: created.action,
            description: created.description,
          },
          result: 'SUCCESS',
        },
      })
      return created
    })

    return this.detail(permission.id)
  }

  async update(
    id: string,
    dto: UpdatePermissionDto,
    auth: UserAuthorization,
  ): Promise<AdminPermissionDetail> {
    const permission = await this.findPermission(id)

    await this.prisma.$transaction(async (tx) => {
      await tx.permission.update({
        where: { id },
        data: {
          name: dto.name,
          module: dto.module,
          action: dto.action,
          description: dto.description ?? null,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'permission',
          action: 'permission:update',
          targetType: 'PERMISSION',
          targetId: id,
          beforeData: {
            name: permission.name,
            module: permission.module,
            action: permission.action,
            description: permission.description,
          },
          afterData: {
            name: dto.name,
            module: dto.module,
            action: dto.action,
            description: dto.description ?? null,
          },
          result: 'SUCCESS',
        },
      })
    })

    return this.detail(id)
  }

  async remove(id: string, auth: UserAuthorization): Promise<{ id: string }> {
    const permission = await this.findPermission(id)
    if (permission._count.roles > 0) {
      throw new BadRequestException('该权限已分配给角色，请先从角色权限中移除')
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'permission',
          action: 'permission:delete',
          targetType: 'PERMISSION',
          targetId: id,
          beforeData: { code: permission.code, name: permission.name },
          result: 'SUCCESS',
        },
      })
      await tx.permission.delete({ where: { id } })
    })

    return { id }
  }

  private async findPermission(id: string): Promise<PermissionWithRelations> {
    const permission = await this.prisma.permission.findUnique({
      where: { id },
      include: PERMISSION_INCLUDE,
    })
    if (!permission) throw new NotFoundException('权限不存在')
    return permission
  }

  private toView(permission: PermissionWithRelations): AdminPermissionView {
    return {
      id: permission.id,
      code: permission.code,
      name: permission.name,
      module: permission.module,
      action: permission.action,
      description: permission.description,
      roleCount: permission._count.roles,
      createdAt: permission.createdAt.toISOString(),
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
