import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { Request } from 'express'
import { JwtService } from '@nestjs/jwt'
import { ConfigService } from '@nestjs/config'
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator'
import { PermissionService, type UserAuthorization } from '../services/permission.service'

interface AccessTokenPayload {
  sub: string
  username: string
  type: string
}

/** 服务端强制权限校验：先验证 JWT，再校验角色权限码。 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly permissions: PermissionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { user?: UserAuthorization }>()
    const header = request.headers.authorization
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('请先登录')

    let userId: string
    try {
      const payload = await this.jwt.verifyAsync<AccessTokenPayload>(
        header.slice('Bearer '.length),
        { secret: this.config.get<string>('jwt.accessSecret') },
      )
      if (payload.type !== 'access') throw new Error('invalid type')
      userId = payload.sub
    } catch {
      throw new UnauthorizedException('登录已失效，请重新登录')
    }

    const auth = await this.permissions.load(userId)
    if (!auth) throw new UnauthorizedException('账号不可用')

    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ])
    if (!required || required.length === 0) {
      request.user = auth
      return true
    }

    if (!auth.isSuperAdmin) {
      const missing = required.filter((code) => !auth.permissions.includes(code))
      if (missing.length > 0) {
        throw new ForbiddenException(`缺少权限：${missing.join('、')}`)
      }
    }

    request.user = auth
    return true
  }
}
