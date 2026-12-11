import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator'
import { UsersService, type ProfileView } from './users.service'
import { UpdateProfileDto } from './dto/update-profile.dto'

@ApiTags('users')
@Controller({ path: 'users', version: '1' })
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: '获取当前用户完整资料（真实姓名脱敏）' })
  async me(@CurrentUser() user: AuthenticatedUser): Promise<ProfileView> {
    return this.users.getProfile(user.id)
  }

  @Put('me/profile')
  @ApiOperation({ summary: '更新当前用户资料' })
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<ProfileView> {
    return this.users.updateProfile(user.id, dto)
  }
}
