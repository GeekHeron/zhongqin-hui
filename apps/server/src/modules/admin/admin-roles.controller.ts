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
import type {
  AdminRoleDetail,
  AdminRoleView,
  AssignRolePermissionsRequest,
  CreateRoleRequest,
  PagedResult,
  UpdateRoleRequest,
} from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminRolesService } from './admin-roles.service'
import {
  AdminRoleQueryDto,
  AssignRolePermissionsDto,
  CreateRoleDto,
  UpdateRoleDto,
} from './dto/admin-roles.dto'

@ApiTags('admin-roles')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminRolesController {
  constructor(private readonly roles: AdminRolesService) {}

  @Get('roles')
  @Permissions('role:view')
  @ApiOperation({ summary: '后台角色列表（需 role:view）' })
  async list(@Query() query: AdminRoleQueryDto): Promise<PagedResult<AdminRoleView>> {
    return this.roles.list(query)
  }

  @Get('roles/:id')
  @Permissions('role:view')
  @ApiOperation({ summary: '后台角色详情与权限列表（需 role:view）' })
  async detail(@Param('id') id: string): Promise<AdminRoleDetail> {
    return this.roles.detail(id)
  }

  @Post('roles')
  @Permissions('role:manage')
  @ApiOperation({ summary: '新建自定义角色（需 role:manage）' })
  async create(
    @Body() dto: CreateRoleDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminRoleDetail> {
    return this.roles.create(dto as CreateRoleRequest, auth)
  }

  @Put('roles/:id')
  @Permissions('role:manage')
  @ApiOperation({ summary: '编辑角色（需 role:manage，超级管理员角色不可修改）' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateRoleDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminRoleDetail> {
    return this.roles.update(id, dto as UpdateRoleRequest, auth)
  }

  @Delete('roles/:id')
  @HttpCode(200)
  @Permissions('role:manage')
  @ApiOperation({ summary: '删除自定义角色（需 role:manage，已分配角色不可删除）' })
  async remove(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<{ id: string }> {
    return this.roles.remove(id, auth)
  }

  @Put('roles/:id/permissions')
  @Permissions('role:manage')
  @ApiOperation({ summary: '完整替换角色权限（需 role:manage，写审计日志）' })
  async assignPermissions(
    @Param('id') id: string,
    @Body() dto: AssignRolePermissionsDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminRoleDetail> {
    return this.roles.assignPermissions(id, dto as AssignRolePermissionsRequest, auth)
  }
}
