import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import type {
  AdminSystemSettingDetail,
  AdminSystemSettingView,
  PagedResult,
} from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminSettingsService } from './admin-settings.service'
import {
  AdminSystemSettingQueryDto,
  CreateAdminSystemSettingDto,
  UpdateAdminSystemSettingDto,
} from './dto/admin-settings.dto'

@ApiTags('admin-settings')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminSettingsController {
  constructor(private readonly settings: AdminSettingsService) {}

  @Get('settings')
  @Permissions('setting:view')
  @ApiOperation({ summary: '后台系统配置列表（需 setting:view，敏感值掩码）' })
  async list(
    @Query() query: AdminSystemSettingQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminSystemSettingView>> {
    return this.settings.list(query, auth)
  }

  @Get('settings/:id')
  @Permissions('setting:view')
  @ApiOperation({ summary: '后台系统配置详情（需 setting:view）' })
  async detail(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminSystemSettingDetail> {
    return this.settings.detail(id, auth)
  }

  @Post('settings')
  @Permissions('setting:manage')
  @ApiOperation({ summary: '后台新建系统配置（需 setting:manage）' })
  async create(
    @Body() dto: CreateAdminSystemSettingDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminSystemSettingDetail> {
    return this.settings.create(dto, auth)
  }

  @Put('settings/:id')
  @Permissions('setting:manage')
  @ApiOperation({ summary: '后台更新系统配置（需 setting:manage，变更写审计）' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateAdminSystemSettingDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminSystemSettingDetail> {
    return this.settings.update(id, dto, auth)
  }
}
