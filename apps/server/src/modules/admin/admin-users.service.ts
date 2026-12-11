import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { DataScope, Prisma, UserStatus } from '@prisma/client'
import type {
  AdminAuditLogView,
  AdminRoleOption,
  AdminUserDetail,
  AdminUserView,
  PagedResult,
} from '@zqh/shared-types'
import { maskName } from '@zqh/shared-utils'
import { FieldCipher } from '../../common/crypto.util'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type {
  AdminUserQueryDto,
  AssignUserRolesDto,
  UpdateUserStatusDto,
} from './dto/admin-users.dto'

const USER_INCLUDE = {
  profile: { include: { surname: true } },
  roles: { include: { role: true } },
  verifications: {
    orderBy: { createdAt: 'desc' },
    take: 1,
    select: { reviewStatus: true },
  },
} satisfies Prisma.UserInclude

type ScopedUser = Prisma.UserGetPayload<{ include: typeof USER_INCLUDE }>

const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'PLATFORM_ADMIN'])

@Injectable()
export class AdminUsersService {
  private readonly cipher: FieldCipher

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.cipher = new FieldCipher(config)
  }

  async list(
    query: AdminUserQueryDto,
    auth: UserAuthorization,
  ): Promise<PagedResult<AdminUserView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      AND: [this.scopeWhere(auth)],
      ...(query.status ? { status: query.status as UserStatus } : {}),
      ...(query.roleCode ? { roles: { some: { role: { code: query.roleCode } } } } : {}),
      ...(keyword
        ? {
            OR: [
              { username: { contains: keyword, mode: 'insensitive' } },
              { email: { contains: keyword, mode: 'insensitive' } },
              { profile: { nativePlace: { contains: keyword } } },
              { profile: { surname: { name: { contains: keyword } } } },
            ],
          }
        : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        include: USER_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.user.count({ where }),
    ])

    return {
      items: rows.map((row) => this.toView(row)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string, auth: UserAuthorization): Promise<AdminUserDetail> {
    const user = await this.findScopedUser(id, auth)
    const auditRows = await this.prisma.auditLog.findMany({
      where: { targetType: 'USER', targetId: id },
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
      ...this.toView(user),
      auditLogs: auditRows.map((row) => this.toAuditView(row)),
    }
  }

  async roleOptions(auth: UserAuthorization): Promise<AdminRoleOption[]> {
    const roles = await this.prisma.role.findMany({
      orderBy: [{ level: 'desc' }, { code: 'asc' }],
    })
    return roles
      .filter((role) => auth.isSuperAdmin || !ADMIN_ROLES.has(role.code))
      .map((role) => ({
        code: role.code,
        name: role.name,
        level: role.level,
        isSystem: role.isSystem,
        description: role.description,
      }))
  }

  async updateStatus(
    id: string,
    dto: UpdateUserStatusDto,
    auth: UserAuthorization,
  ): Promise<AdminUserDetail> {
    const user = await this.findScopedUser(id, auth)
    this.assertModifiable(user, auth)

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: { status: dto.status as UserStatus },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'user',
          action: 'user:status',
          targetType: 'USER',
          targetId: id,
          beforeData: { status: String(user.status) },
          afterData: { status: dto.status },
          result: 'SUCCESS',
        },
      })
    })

    return this.detail(id, auth)
  }

  /** 角色为完整替换语义：提交的角色列表即用户最终角色集合。 */
  async assignRoles(
    id: string,
    dto: AssignUserRolesDto,
    auth: UserAuthorization,
  ): Promise<AdminUserDetail> {
    const user = await this.findScopedUser(id, auth)
    this.assertModifiable(user, auth)

    const codes = dto.roles.map((item) => item.roleCode)
    if (new Set(codes).size !== codes.length) {
      throw new BadRequestException('同一角色不可重复分配')
    }
    if (codes.length === 0) throw new BadRequestException('用户至少需要一个角色')

    const roles = await this.prisma.role.findMany({ where: { code: { in: codes } } })
    if (roles.length !== codes.length) throw new BadRequestException('存在未知角色，请刷新后重试')
    const roleByCode = new Map(roles.map((role) => [role.code, role]))

    for (const item of dto.roles) {
      const role = roleByCode.get(item.roleCode)
      if (!role) continue
      if (ADMIN_ROLES.has(role.code) && !auth.isSuperAdmin) {
        throw new ForbiddenException('仅超级管理员可以授予平台管理角色')
      }
      this.assertScope(item.scopeType, item.scopeId, item.scopeValue)
    }

    const currentCodes = user.roles.map((item) => item.role.code)
    if (currentCodes.includes('SUPER_ADMIN') && !codes.includes('SUPER_ADMIN')) {
      const remaining = await this.prisma.userRole.count({
        where: { role: { code: 'SUPER_ADMIN' } },
      })
      if (remaining <= 1) throw new BadRequestException('必须保留至少一名超级管理员')
    }

    const beforeRoles = user.roles.map((item) => ({
      roleCode: item.role.code,
      scopeType: String(item.scopeType),
      scopeId: item.scopeId,
      scopeValue: item.scopeValue,
    }))
    const afterRoles = dto.roles.map((item) => ({
      roleCode: item.roleCode,
      scopeType: item.scopeType ?? 'SELF',
      scopeId: item.scopeId ?? null,
      scopeValue: item.scopeValue ?? null,
    }))

    await this.prisma.$transaction(async (tx) => {
      await tx.userRole.deleteMany({ where: { userId: id } })
      for (const item of dto.roles) {
        await tx.userRole.create({
          data: {
            userId: id,
            roleId: roleByCode.get(item.roleCode)!.id,
            scopeType: (item.scopeType ?? 'SELF') as DataScope,
            scopeId: item.scopeId ?? null,
            scopeValue: item.scopeValue ?? null,
            grantedBy: auth.userId,
          },
        })
      }
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'user',
          action: 'user:roles',
          targetType: 'USER',
          targetId: id,
          beforeData: { roles: beforeRoles },
          afterData: { roles: afterRoles },
          result: 'SUCCESS',
        },
      })
    })

    return this.detail(id, auth)
  }

  private assertScope(
    scopeType: string | undefined,
    scopeId: string | undefined,
    scopeValue: string | undefined,
  ): void {
    const type = (scopeType ?? 'SELF') as DataScope
    switch (type) {
      case 'REGION':
        if (!scopeValue?.trim() || scopeId) {
          throw new BadRequestException('地区范围必须填写 scopeValue，且不能传 scopeId')
        }
        return
      case 'CLAN':
      case 'ORGANIZATION':
        if (!scopeId) throw new BadRequestException(`${type} 范围必须提供 scopeId`)
        return
      case 'SELF':
        if (scopeId || scopeValue) {
          throw new BadRequestException('本人范围不能指定 scopeId 或 scopeValue')
        }
        return
      case 'ALL':
        if (scopeId || scopeValue) {
          throw new BadRequestException('全站范围不能指定 scopeId 或 scopeValue')
        }
        return
      default:
        throw new BadRequestException('未知的数据范围类型')
    }
  }

  private assertModifiable(user: ScopedUser, auth: UserAuthorization): void {
    if (user.id === auth.userId) throw new ForbiddenException('不能修改自己的账号状态或角色')
    const codes = user.roles.map((item) => item.role.code)
    if (codes.some((code) => ADMIN_ROLES.has(code)) && !auth.isSuperAdmin) {
      throw new ForbiddenException('仅超级管理员可以修改平台管理账号')
    }
  }

  private async findScopedUser(id: string, auth: UserAuthorization): Promise<ScopedUser> {
    const where: Prisma.UserWhereInput = {
      id,
      deletedAt: null,
      AND: [this.scopeWhere(auth)],
    }
    const user = await this.prisma.user.findFirst({ where, include: USER_INCLUDE })
    if (!user) throw new NotFoundException('用户不存在或不在您的管理范围内')
    return user
  }

  /** 用户表没有结构化地区字段，地区范围按资料中的籍贯文本强制匹配。 */
  private scopeWhere(auth: UserAuthorization): Prisma.UserWhereInput {
    if (auth.isSuperAdmin || auth.roles.includes('PLATFORM_ADMIN')) return {}

    const region = auth.scopes.find((item) => item.scopeType === 'REGION')
    if (region) {
      const parts = (region.scopeValue ?? '')
        .split('/')
        .map((part) => part.trim())
        .filter(Boolean)
      if (parts.length > 0) {
        return {
          AND: parts.map((part) => ({ profile: { nativePlace: { contains: part } } })),
        }
      }
    }

    const clan = auth.scopes.find((item) => item.scopeType === 'CLAN' && item.scopeId)
    if (clan?.scopeId) {
      return {
        clanMemberships: {
          some: { clanId: clan.scopeId, joinStatus: 'APPROVED', deletedAt: null },
        },
      }
    }

    const organization = auth.scopes.find(
      (item) => item.scopeType === 'ORGANIZATION' && item.scopeId,
    )
    if (organization?.scopeId) {
      return {
        organizationMemberships: {
          some: { organizationId: organization.scopeId, joinStatus: 'APPROVED', deletedAt: null },
        },
      }
    }

    if (auth.roles.length > 0 || auth.scopes.some((item) => item.scopeType === 'SELF')) {
      return { id: auth.userId }
    }
    return { id: '__NO_SCOPE__' }
  }

  private toView(user: ScopedUser): AdminUserView {
    const realName = user.profile?.realName
      ? maskName(this.cipher.decrypt(user.profile.realName))
      : null
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      status: String(user.status),
      realName,
      surnameName: user.profile?.surname?.name ?? null,
      nativePlace: user.profile?.nativePlace ?? null,
      verificationStatus: user.verifications[0] ? String(user.verifications[0].reviewStatus) : null,
      roles: user.roles.map((item) => ({
        roleCode: item.role.code,
        roleName: item.role.name,
        scopeType: String(item.scopeType),
        scopeId: item.scopeId,
        scopeValue: item.scopeValue,
      })),
      lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
      createdAt: user.createdAt.toISOString(),
    }
  }

  private toAuditView(
    row: Pick<
      Prisma.AuditLogGetPayload<{
        select: {
          id: true
          action: true
          module: true
          actorName: true
          result: true
          reason: true
          createdAt: true
        }
      }>,
      'id' | 'action' | 'module' | 'actorName' | 'result' | 'reason' | 'createdAt'
    >,
  ): AdminAuditLogView {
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
