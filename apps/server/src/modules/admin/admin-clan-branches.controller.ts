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
  AdminClanBranchDetail,
  AdminClanBranchTreeNode,
  AdminClanBranchView,
  PagedResult,
} from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminClanBranchesService } from './admin-clan-branches.service'
import {
  AdminBranchQueryDto,
  AdminBranchTreeQueryDto,
  CreateAdminBranchDto,
  UpdateAdminBranchDto,
} from './dto/admin-clan-branches.dto'

@ApiTags('admin-clan-branches')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminClanBranchesController {
  constructor(private readonly branches: AdminClanBranchesService) {}

  @Get('clan-branches')
  @Permissions('genealogy:view')
  @ApiOperation({ summary: '后台支系列表（需 genealogy:view，按家族数据范围过滤）' })
  async list(
    @Query() query: AdminBranchQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminClanBranchView>> {
    return this.branches.list(query, auth)
  }

  @Get('clan-branches/tree')
  @Permissions('genealogy:view')
  @ApiOperation({ summary: '指定家族的支系树（需 genealogy:view）' })
  async tree(
    @Query() query: AdminBranchTreeQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminClanBranchTreeNode[]> {
    return this.branches.tree(query, auth)
  }

  @Get('clan-branches/:id')
  @Permissions('genealogy:view')
  @ApiOperation({ summary: '后台支系详情（需 genealogy:view）' })
  async detail(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminClanBranchDetail> {
    return this.branches.detail(id, auth)
  }

  @Post('clan-branches')
  @Permissions('genealogy:manage')
  @ApiOperation({ summary: '后台新建支系（需 genealogy:manage）' })
  async create(
    @Body() dto: CreateAdminBranchDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminClanBranchDetail> {
    return this.branches.create(dto, auth)
  }

  @Put('clan-branches/:id')
  @Permissions('genealogy:manage')
  @ApiOperation({ summary: '后台编辑支系（需 genealogy:manage）' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateAdminBranchDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminClanBranchDetail> {
    return this.branches.update(id, dto, auth)
  }

  @Delete('clan-branches/:id')
  @HttpCode(200)
  @Permissions('genealogy:manage')
  @ApiOperation({ summary: '后台软删除支系（需 genealogy:manage）' })
  async remove(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<{ id: string }> {
    return this.branches.remove(id, auth)
  }
}
