import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common'
import type { Request } from 'express'
import { JwtService } from '@nestjs/jwt'
import { ConfigService } from '@nestjs/config'

/**
 * 可选认证守卫：有 Bearer Token 时解析并挂载用户；无 Token 也放行（按游客处理）。
 * 用于公开列表/详情，让登录用户看到其有权限的成员内容。
 */
@Injectable()
export class OptionalJwtGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { user?: unknown }>()
    const header = request.headers.authorization
    if (!header?.startsWith('Bearer ')) return true

    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; username: string; type: string }>(
        header.slice('Bearer '.length),
        { secret: this.config.get<string>('jwt.accessSecret') },
      )
      if (payload.type === 'access') {
        request.user = { id: payload.sub, username: payload.username }
      }
    } catch {
      // 无效令牌按游客处理
    }
    return true
  }
}
