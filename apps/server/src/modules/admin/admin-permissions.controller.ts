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
  AdminPermissionDetail,
  AdminPermissionModule,
  AdminPermissionView,
  CreatePermissionRequest,
  PagedResult,
  UpdatePermissionRequest,
} from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminPermissionsService } from './admin-permissions.service'
import {
  AdminPermissionQueryDto,
  CreatePermissionDto,
  UpdatePermissionDto,
} from './dto/admin-permissions.dto'

@ApiTags('admin-permissions')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminPermissionsController {
  constructor(private readonly permissions: AdminPermissionsService) {}

  @Get('permissions')
  @Permissions('permission:view')
  @ApiOperation({ summary: '后台权限列表（需 permission:view）' })
  async list(@Query() query: AdminPermissionQueryDto): Promise<PagedResult<AdminPermissionView>> {
    return this.permissions.list(query)
  }

  @Get('permissions/modules')
  @Permissions('permission:view')
  @ApiOperation({ summary: '权限模块分组统计（需 permission:view）' })
  async modules(): Promise<AdminPermissionModule[]> {
    return this.permissions.modules()
  }

  @Get('permissions/:id')
  @Permissions('permission:view')
  @ApiOperation({ summary: '权限详情与审计（需 permission:view）' })
  async detail(@Param('id') id: string): Promise<AdminPermissionDetail> {
    return this.permissions.detail(id)
  }

  @Post('permissions')
  @Permissions('permission:manage')
  @ApiOperation({ summary: '新建权限（需 permission:manage）' })
  async create(
    @Body() dto: CreatePermissionDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminPermissionDetail> {
    return this.permissions.create(dto as CreatePermissionRequest, auth)
  }

  @Put('permissions/:id')
  @Permissions('permission:manage')
  @ApiOperation({ summary: '编辑权限，权限码不可修改（需 permission:manage）' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdatePermissionDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminPermissionDetail> {
    return this.permissions.update(id, dto as UpdatePermissionRequest, auth)
  }

  @Delete('permissions/:id')
  @HttpCode(200)
  @Permissions('permission:manage')
  @ApiOperation({ summary: '删除未分配权限（需 permission:manage）' })
  async remove(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<{ id: string }> {
    return this.permissions.remove(id, auth)
  }
}
