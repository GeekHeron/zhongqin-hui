import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { Prisma } from '@prisma/client'
import type {
  AdminAuditLogView,
  AdminRoleDetail,
  AdminRoleView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type {
  AdminRoleQueryDto,
  AssignRolePermissionsDto,
  CreateRoleDto,
  UpdateRoleDto,
} from './dto/admin-roles.dto'

const ROLE_INCLUDE = {
  permissions: { include: { permission: { select: { code: true } } } },
  _count: { select: { users: true, permissions: true } },
} satisfies Prisma.RoleInclude

type RoleWithRelations = Prisma.RoleGetPayload<{ include: typeof ROLE_INCLUDE }>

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
export class AdminRolesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: AdminRoleQueryDto): Promise<PagedResult<AdminRoleView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const where: Prisma.RoleWhereInput = {
      ...(keyword
        ? {
            OR: [
              { code: { contains: keyword, mode: 'insensitive' } },
              { name: { contains: keyword, mode: 'insensitive' } },
              { description: { contains: keyword, mode: 'insensitive' } },
            ],
          }
        : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.role.findMany({
        where,
        include: ROLE_INCLUDE,
        orderBy: [{ level: 'desc' }, { code: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.role.count({ where }),
    ])

    return {
      items: rows.map((row) => this.toView(row)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string): Promise<AdminRoleDetail> {
    const role = await this.findRole(id)
    const auditRows = await this.prisma.auditLog.findMany({
      where: { targetType: 'ROLE', targetId: id },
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
    return { ...this.toView(role), auditLogs: auditRows.map((row) => this.toAuditView(row)) }
  }

  async create(dto: CreateRoleDto, auth: UserAuthorization): Promise<AdminRoleDetail> {
    const exists = await this.prisma.role.findUnique({ where: { code: dto.code } })
    if (exists) throw new BadRequestException('角色编码已存在')

    const role = await this.prisma.$transaction(async (tx) => {
      const created = await tx.role.create({
        data: {
          code: dto.code,
          name: dto.name,
          description: dto.description ?? null,
          level: dto.level ?? 0,
          isSystem: false,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'role',
          action: 'role:create',
          targetType: 'ROLE',
          targetId: created.id,
          afterData: {
            code: created.code,
            name: created.name,
            level: created.level,
            description: created.description,
          },
          result: 'SUCCESS',
        },
      })
      return created
    })

    return this.detail(role.id)
  }

  async update(id: string, dto: UpdateRoleDto, auth: UserAuthorization): Promise<AdminRoleDetail> {
    const role = await this.findRole(id)
    if (role.code === 'SUPER_ADMIN') {
      throw new ForbiddenException('超级管理员角色不可修改')
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.role.update({
        where: { id },
        data: {
          name: dto.name,
          description: dto.description ?? null,
          level: dto.level ?? role.level,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'role',
          action: 'role:update',
          targetType: 'ROLE',
          targetId: id,
          beforeData: {
            name: role.name,
            level: role.level,
            description: role.description,
          },
          afterData: {
            name: dto.name,
            level: dto.level ?? role.level,
            description: dto.description ?? null,
          },
          result: 'SUCCESS',
        },
      })
    })

    return this.detail(id)
  }

  async remove(id: string, auth: UserAuthorization): Promise<{ id: string }> {
    const role = await this.findRole(id)
    if (role.isSystem) throw new ForbiddenException('系统内置角色不可删除')
    if (role._count.users > 0) throw new BadRequestException('该角色已分配给用户，请先移除用户角色')

    await this.prisma.$transaction(async (tx) => {
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'role',
          action: 'role:delete',
          targetType: 'ROLE',
          targetId: id,
          beforeData: { code: role.code, name: role.name },
          result: 'SUCCESS',
        },
      })
      await tx.role.delete({ where: { id } })
    })

    return { id }
  }

  /** 权限为完整替换语义：提交列表即该角色最终权限集合。 */
  async assignPermissions(
    id: string,
    dto: AssignRolePermissionsDto,
    auth: UserAuthorization,
  ): Promise<AdminRoleDetail> {
    const role = await this.findRole(id)
    if (role.code === 'SUPER_ADMIN') {
      throw new ForbiddenException('超级管理员权限不可修改，始终拥有全部权限')
    }

    const codes = dto.permissionCodes
    if (new Set(codes).size !== codes.length) {
      throw new BadRequestException('同一权限不可重复分配')
    }
    const permissions = await this.prisma.permission.findMany({
      where: { code: { in: codes } },
      select: { id: true, code: true },
    })
    if (permissions.length !== codes.length) throw new BadRequestException('存在未知权限码')

    const beforeCodes = role.permissions.map((item) => item.permission.code)
    await this.prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId: id } })
      if (permissions.length > 0) {
        await tx.rolePermission.createMany({
          data: permissions.map((permission) => ({
            roleId: id,
            permissionId: permission.id,
          })),
        })
      }
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'role',
          action: 'role:permissions',
          targetType: 'ROLE',
          targetId: id,
          beforeData: { permissionCodes: beforeCodes },
          afterData: { permissionCodes: codes },
          result: 'SUCCESS',
        },
      })
    })

    return this.detail(id)
  }

  private async findRole(id: string): Promise<RoleWithRelations> {
    const role = await this.prisma.role.findUnique({ where: { id }, include: ROLE_INCLUDE })
    if (!role) throw new NotFoundException('角色不存在')
    return role
  }

  private toView(role: RoleWithRelations): AdminRoleView {
    return {
      id: role.id,
      code: role.code,
      name: role.name,
      description: role.description,
      level: role.level,
      isSystem: role.isSystem,
      userCount: role._count.users,
      permissionCodes: role.permissions.map((item) => item.permission.code),
      createdAt: role.createdAt.toISOString(),
      updatedAt: role.updatedAt.toISOString(),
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
