import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import type { CookieOptions, Request, Response } from 'express'
import { ConfigService } from '@nestjs/config'
import { AuthService, type AuthUser, type TokenPair } from './auth.service'
import { CurrentUser, type AuthenticatedUser } from './decorators/current-user.decorator'
import { JwtAuthGuard } from './guards/jwt-auth.guard'
import { LoginDto } from './dto/login.dto'
import { RegisterDto } from './dto/register.dto'

const REFRESH_COOKIE = 'zqh_refresh'

@ApiTags('auth')
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Post('register')
  @HttpCode(201)
  @ApiOperation({ summary: '注册账号' })
  async register(@Body() dto: RegisterDto): Promise<AuthUser> {
    return this.auth.register(dto)
  }

  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: '登录并返回访问令牌，刷新令牌写入 HttpOnly Cookie' })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<TokenPair> {
    const tokens = await this.auth.login(dto)
    this.setRefreshCookie(response, tokens.refreshToken)
    return {
      accessToken: tokens.accessToken,
      expiresIn: tokens.expiresIn,
      refreshToken: tokens.refreshToken,
    }
  }

  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: '使用 HttpOnly Cookie 中的刷新令牌换取新令牌' })
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<TokenPair> {
    const token = request.cookies?.[REFRESH_COOKIE]
    if (!token) {
      throw new UnauthorizedException('缺少刷新令牌')
    }
    const tokens = await this.auth.refresh(token)
    this.setRefreshCookie(response, tokens.refreshToken)
    return tokens
  }

  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ summary: '登出并清除刷新令牌 Cookie' })
  logout(@Res({ passthrough: true }) response: Response): { success: boolean } {
    response.clearCookie(REFRESH_COOKIE, this.cookieOptions())
    return { success: true }
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '获取当前登录用户（需 Bearer Token）' })
  async me(@CurrentUser() user: AuthenticatedUser): Promise<AuthUser> {
    return this.auth.me(user.id)
  }

  private cookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.config.get<string>('app.env') === 'production',
      path: '/api/v1/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    }
  }

  private setRefreshCookie(response: Response, token: string): void {
    response.cookie(REFRESH_COOKIE, token, this.cookieOptions())
  }
}
