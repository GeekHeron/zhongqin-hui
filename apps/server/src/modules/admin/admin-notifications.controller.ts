import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import type { AdminNotificationDetail, AdminNotificationView, PagedResult } from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminNotificationsService } from './admin-notifications.service'
import {
  AdminNotificationQueryDto,
  CreateAdminNotificationDto,
  MarkAdminNotificationsReadDto,
  UpdateAdminNotificationDto,
} from './dto/admin-notifications.dto'

@ApiTags('admin-notifications')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminNotificationsController {
  constructor(private readonly notifications: AdminNotificationsService) {}

  @Get('notifications')
  @Permissions('notification:admin')
  @ApiOperation({ summary: '后台通知列表（需 notification:admin，按用户/类型/已读筛选）' })
  async list(
    @Query() query: AdminNotificationQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminNotificationView>> {
    return this.notifications.list(query, auth)
  }

  @Get('notifications/:id')
  @Permissions('notification:admin')
  @ApiOperation({ summary: '后台通知详情（需 notification:admin）' })
  async detail(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminNotificationDetail> {
    return this.notifications.detail(id, auth)
  }

  @Post('notifications')
  @Permissions('notification:manage')
  @ApiOperation({ summary: '后台发送通知（需 notification:manage）' })
  async create(
    @Body() dto: CreateAdminNotificationDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminNotificationDetail> {
    return this.notifications.create(dto, auth)
  }

  @Put('notifications/:id')
  @Permissions('notification:manage')
  @ApiOperation({ summary: '后台编辑通知（需 notification:manage）' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateAdminNotificationDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminNotificationDetail> {
    return this.notifications.update(id, dto, auth)
  }

  @Post('notifications/mark-read')
  @HttpCode(200)
  @Permissions('notification:manage')
  @ApiOperation({ summary: '批量标记已读/未读（需 notification:manage，最多 100 条）' })
  async markRead(
    @Body() dto: MarkAdminNotificationsReadDto,
    @Auth() auth: UserAuthorization,
  ): Promise<{ updated: number }> {
    return this.notifications.markRead(dto, auth)
  }

  @Delete('notifications/:id')
  @HttpCode(200)
  @Permissions('notification:manage')
  @ApiOperation({ summary: '删除通知（需 notification:manage，物理删除并写审计）' })
  async remove(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<{ id: string }> {
    return this.notifications.remove(id, auth)
  }
}
