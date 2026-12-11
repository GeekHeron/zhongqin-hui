import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../../prisma/prisma.service'

export interface UserAuthorization {
  userId: string
  username: string
  roles: string[]
  permissions: string[]
  isSuperAdmin: boolean
  scopes: Array<{
    roleCode: string
    scopeType: string
    scopeId: string | null
    scopeValue: string | null
  }>
}

/** 集中加载用户的角色、权限与数据范围；供守卫与数据过滤共用。 */
@Injectable()
export class PermissionService {
  constructor(private readonly prisma: PrismaService) {}

  async load(userId: string): Promise<UserAuthorization | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        roles: {
          include: {
            role: {
              include: {
                permissions: { include: { permission: { select: { code: true } } } },
              },
            },
          },
        },
      },
    })
    if (!user || user.deletedAt || user.status !== 'ACTIVE') return null

    const roles = user.roles.map((item) => item.role.code)
    const permissions = new Set<string>()
    for (const userRole of user.roles) {
      for (const rp of userRole.role.permissions) {
        permissions.add(rp.permission.code)
      }
    }

    return {
      userId: user.id,
      username: user.username,
      roles,
      permissions: [...permissions],
      isSuperAdmin: roles.includes('SUPER_ADMIN'),
      scopes: user.roles.map((item) => ({
        roleCode: item.role.code,
        scopeType: String(item.scopeType),
        scopeId: item.scopeId,
        scopeValue: item.scopeValue,
      })),
    }
  }
}
