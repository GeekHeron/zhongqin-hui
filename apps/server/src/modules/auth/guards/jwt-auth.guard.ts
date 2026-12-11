import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'
import type { Request } from 'express'
import { JwtService } from '@nestjs/jwt'
import { ConfigService } from '@nestjs/config'

interface AccessTokenPayload {
  sub: string
  username: string
  type: string
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { user?: unknown }>()
    const header = request.headers.authorization
    if (!header?.startsWith('Bearer ')) {
      throw new UnauthorizedException('请先登录')
    }

    try {
      const payload = await this.jwtService.verifyAsync<AccessTokenPayload>(
        header.slice('Bearer '.length),
        { secret: this.config.get<string>('jwt.accessSecret') },
      )
      if (payload.type !== 'access') throw new Error('invalid token type')
      request.user = { id: payload.sub, username: payload.username }
      return true
    } catch {
      throw new UnauthorizedException('登录已失效，请重新登录')
    }
  }
}
