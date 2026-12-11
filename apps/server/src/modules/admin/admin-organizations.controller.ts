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
  AdminOrganizationDetail,
  AdminOrganizationTreeNode,
  AdminOrganizationView,
  PagedResult,
} from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminOrganizationsService } from './admin-organizations.service'
import {
  AdminOrganizationQueryDto,
  CreateAdminOrganizationDto,
  UpdateAdminOrganizationDto,
} from './dto/admin-organizations.dto'

@ApiTags('admin-organizations')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminOrganizationsController {
  constructor(private readonly organizations: AdminOrganizationsService) {}

  @Get('organizations')
  @Permissions('organization:view')
  @ApiOperation({ summary: '后台组织列表（需 organization:view，按数据范围过滤）' })
  async list(
    @Query() query: AdminOrganizationQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminOrganizationView>> {
    return this.organizations.list(query, auth)
  }

  @Get('organizations/tree')
  @Permissions('organization:view')
  @ApiOperation({ summary: '后台组织层级树（需 organization:view）' })
  async tree(@Auth() auth: UserAuthorization): Promise<AdminOrganizationTreeNode[]> {
    return this.organizations.tree(auth)
  }

  @Get('organizations/:id')
  @Permissions('organization:view')
  @ApiOperation({ summary: '后台组织详情（需 organization:view）' })
  async detail(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminOrganizationDetail> {
    return this.organizations.detail(id, auth)
  }

  @Post('organizations')
  @Permissions('organization:manage')
  @ApiOperation({ summary: '后台新建组织（需 organization:manage）' })
  async create(
    @Body() dto: CreateAdminOrganizationDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminOrganizationDetail> {
    return this.organizations.create(dto, auth)
  }

  @Put('organizations/:id')
  @Permissions('organization:manage')
  @ApiOperation({ summary: '后台编辑组织（需 organization:manage）' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateAdminOrganizationDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminOrganizationDetail> {
    return this.organizations.update(id, dto, auth)
  }

  @Delete('organizations/:id')
  @HttpCode(200)
  @Permissions('organization:manage')
  @ApiOperation({ summary: '后台软删除组织（需 organization:manage）' })
  async remove(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<{ id: string }> {
    return this.organizations.remove(id, auth)
  }
}
