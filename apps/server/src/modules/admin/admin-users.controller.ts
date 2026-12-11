import { Body, Controller, Get, Param, Put, Query, UseGuards } from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import type {
  AdminRoleOption,
  AdminUserDetail,
  AdminUserView,
  AssignUserRolesRequest,
  PagedResult,
  UpdateUserStatusRequest,
} from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminUsersService } from './admin-users.service'
import { AdminUserQueryDto, AssignUserRolesDto, UpdateUserStatusDto } from './dto/admin-users.dto'

@ApiTags('admin-users')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminUsersController {
  constructor(private readonly users: AdminUsersService) {}

  @Get('users')
  @Permissions('user:view')
  @ApiOperation({ summary: '后台用户列表（需 user:view，按数据范围过滤）' })
  async list(
    @Query() query: AdminUserQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminUserView>> {
    return this.users.list(query, auth)
  }

  @Get('user-role-options')
  @Permissions('user:view')
  @ApiOperation({ summary: '用户角色分配选项（需 user:view）' })
  async roles(@Auth() auth: UserAuthorization): Promise<AdminRoleOption[]> {
    return this.users.roleOptions(auth)
  }

  @Get('users/:id')
  @Permissions('user:view')
  @ApiOperation({ summary: '后台用户详情与近期审计（需 user:view）' })
  async detail(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<AdminUserDetail> {
    return this.users.detail(id, auth)
  }

  @Put('users/:id/status')
  @Permissions('user:update')
  @ApiOperation({ summary: '修改用户状态（需 user:update，写审计日志）' })
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminUserDetail> {
    return this.users.updateStatus(id, dto as UpdateUserStatusRequest, auth)
  }

  @Put('users/:id/roles')
  @Permissions('user:update')
  @ApiOperation({ summary: '完整替换用户角色（需 user:update，写审计日志）' })
  async assignRoles(
    @Param('id') id: string,
    @Body() dto: AssignUserRolesDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminUserDetail> {
    return this.users.assignRoles(id, dto as AssignUserRolesRequest, auth)
  }
}
