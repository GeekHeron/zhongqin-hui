import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import type { AdminAuditLogView, PagedResult } from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminAuditLogsService } from './admin-audit-logs.service'
import { AdminAuditLogQueryDto } from './dto/admin-audit-logs.dto'

/** 审计日志只读取证：不提供新增、编辑、删除接口。 */
@ApiTags('admin-audit-logs')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminAuditLogsController {
  constructor(private readonly logs: AdminAuditLogsService) {}

  @Get('audit-logs')
  @Permissions('audit:admin')
  @ApiOperation({ summary: '后台操作日志列表（只读，需 audit:admin）' })
  async list(
    @Query() query: AdminAuditLogQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminAuditLogView>> {
    return this.logs.list(query, auth)
  }

  @Get('audit-logs/:id')
  @Permissions('audit:admin')
  @ApiOperation({ summary: '后台操作日志详情（含变更前后数据）' })
  async detail(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminAuditLogView> {
    return this.logs.detail(id, auth)
  }
}
