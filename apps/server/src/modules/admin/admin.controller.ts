import { Controller, Get, UseGuards } from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import { AdminService, type DashboardData } from './admin.service'

@ApiTags('admin')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('dashboard')
  @Permissions('stats:view')
  @ApiOperation({ summary: '数据驾驶舱聚合数据（需 stats:view 权限，全部来自真实数据库）' })
  async dashboard(): Promise<DashboardData> {
    return this.admin.dashboard()
  }
}
