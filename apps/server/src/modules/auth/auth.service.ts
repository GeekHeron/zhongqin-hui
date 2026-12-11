import { createHash } from 'node:crypto'
import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { JwtService } from '@nestjs/jwt'
import * as bcrypt from 'bcryptjs'
import { PrismaService } from '../../prisma/prisma.service'
import type { LoginDto } from './dto/login.dto'
import type { RegisterDto } from './dto/register.dto'

export interface TokenPair {
  accessToken: string
  refreshToken: string
  expiresIn: string
}

export interface AuthUser {
  id: string
  username: string
  email: string | null
  profile: { realName: string | null; surnameId: string | null } | null
  roles: string[]
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthUser> {
    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [{ username: dto.username }, ...(dto.email ? [{ email: dto.email }] : [])],
      },
    })
    if (existing) throw new ConflictException('登录名或邮箱已被注册')

    const passwordHash = await bcrypt.hash(dto.password, 12)
    const userRole = await this.prisma.role.findUnique({ where: { code: 'USER' } })

    const user = await this.prisma.user.create({
      data: {
        username: dto.username,
        email: dto.email,
        // 手机号以确定性哈希存储并用于唯一性判断，不保留明文
        phone: dto.phone ? `hash:${this.hashPhone(dto.phone)}` : null,
        phoneHash: dto.phone ? this.hashPhone(dto.phone) : null,
        passwordHash,
        status: 'ACTIVE',
        profile: { create: {} },
        ...(userRole ? { roles: { create: { roleId: userRole.id, scopeType: 'SELF' } } } : {}),
      },
    })

    return this.toAuthUser(user.id)
  }

  async login(dto: LoginDto): Promise<TokenPair> {
    const user = await this.prisma.user.findFirst({
      where: {
        OR: [{ username: dto.account }, { email: dto.account }],
      },
    })
    if (!user || user.status !== 'ACTIVE' || user.deletedAt) {
      throw new UnauthorizedException('账号或密码错误')
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new UnauthorizedException('账号已临时锁定，请稍后再试')
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash)
    if (!valid) {
      const failedLoginAttempts = user.failedLoginAttempts + 1
      const lockedUntil = failedLoginAttempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null
      await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts, lockedUntil },
      })
      throw new UnauthorizedException('账号或密码错误')
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date(), failedLoginAttempts: 0, lockedUntil: null },
    })

    return this.issueTokens(user.id, user.username)
  }

  async refresh(refreshToken: string): Promise<TokenPair> {
    let payload: { sub: string; username: string; type: string }
    try {
      payload = await this.jwt.verifyAsync(refreshToken, {
        secret: this.config.get<string>('jwt.refreshSecret'),
      })
    } catch {
      throw new UnauthorizedException('刷新令牌无效或已过期')
    }
    if (payload.type !== 'refresh') throw new UnauthorizedException('令牌类型错误')

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } })
    if (!user || user.status !== 'ACTIVE' || user.deletedAt) {
      throw new UnauthorizedException('账号不可用')
    }

    return this.issueTokens(user.id, user.username)
  }

  async me(userId: string): Promise<AuthUser> {
    return this.toAuthUser(userId)
  }

  private async issueTokens(userId: string, username: string): Promise<TokenPair> {
    const accessSecret = this.config.get<string>('jwt.accessSecret') as string
    const refreshSecret = this.config.get<string>('jwt.refreshSecret') as string
    const accessTtl = this.config.get<string>('jwt.accessTtl') ?? '15m'
    const refreshTtl = this.config.get<string>('jwt.refreshTtl') ?? '7d'

    const accessToken = await this.jwt.signAsync(
      { sub: userId, username, type: 'access' },
      { secret: accessSecret, expiresIn: accessTtl as import('ms').StringValue },
    )
    const refreshToken = await this.jwt.signAsync(
      { sub: userId, username, type: 'refresh' },
      { secret: refreshSecret, expiresIn: refreshTtl as import('ms').StringValue },
    )

    return { accessToken, refreshToken, expiresIn: accessTtl }
  }

  private async toAuthUser(userId: string): Promise<AuthUser> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        profile: { select: { realName: true, surnameId: true } },
        roles: { include: { role: { select: { code: true } } } },
      },
    })
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      profile: user.profile
        ? { realName: user.profile.realName, surnameId: user.profile.surnameId }
        : null,
      roles: user.roles.map((item) => item.role.code),
    }
  }

  /** 手机号确定性哈希，仅用于唯一性判断，不存明文。 */
  private hashPhone(phone: string): string {
    return createHash('sha256').update(phone).digest('hex')
  }
}
