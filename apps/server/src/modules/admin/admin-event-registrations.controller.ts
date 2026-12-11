import { Body, Controller, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import type {
  AdminEventRegistrationDetail,
  AdminEventRegistrationView,
  PagedResult,
} from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminEventRegistrationsService } from './admin-event-registrations.service'
import {
  AdminEventRegistrationQueryDto,
  DecideAdminEventRegistrationDto,
} from './dto/admin-event-registrations.dto'

@ApiTags('admin-event-registrations')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminEventRegistrationsController {
  constructor(private readonly registrations: AdminEventRegistrationsService) {}

  @Get('event-registrations')
  @Permissions('event:view')
  @ApiOperation({ summary: '后台活动报名列表（需 event:view，按活动范围过滤）' })
  async list(
    @Query() query: AdminEventRegistrationQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminEventRegistrationView>> {
    return this.registrations.list(query, auth)
  }

  @Get('event-registrations/:id')
  @Permissions('event:view')
  @ApiOperation({ summary: '后台报名详情（需 event:view，手机号不明文展示）' })
  async detail(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminEventRegistrationDetail> {
    return this.registrations.detail(id, auth)
  }

  @Post('event-registrations/:id/decide')
  @HttpCode(200)
  @Permissions('event:manage')
  @ApiOperation({ summary: '确认或取消报名（需 event:manage，人数上限校验）' })
  async decide(
    @Param('id') id: string,
    @Body() dto: DecideAdminEventRegistrationDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminEventRegistrationDetail> {
    return this.registrations.decide(id, dto, auth)
  }

  @Post('event-registrations/:id/checkin')
  @HttpCode(200)
  @Permissions('event:manage')
  @ApiOperation({ summary: '报名签到（需 event:manage，仅已确认报名）' })
  async checkin(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminEventRegistrationDetail> {
    return this.registrations.checkin(id, auth)
  }
}
