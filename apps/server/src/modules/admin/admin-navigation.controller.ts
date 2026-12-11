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
import { CommonStatus } from '@prisma/client'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import type {
  AdminNavigationDetail,
  AdminNavigationTreeNode,
  AdminNavigationView,
  PagedResult,
} from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminNavigationService } from './admin-navigation.service'
import {
  AdminNavigationQueryDto,
  CreateAdminNavigationDto,
  UpdateAdminNavigationDto,
} from './dto/admin-navigation.dto'

@ApiTags('admin-navigation')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminNavigationController {
  constructor(private readonly navigation: AdminNavigationService) {}

  @Get('navigation')
  @Permissions('navigation:admin')
  @ApiOperation({ summary: '后台导航列表（需 navigation:admin）' })
  async list(
    @Query() query: AdminNavigationQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminNavigationView>> {
    return this.navigation.list(query, auth)
  }

  @Get('navigation/tree')
  @Permissions('navigation:admin')
  @ApiOperation({ summary: '后台导航树（可按位置过滤，需 navigation:admin）' })
  async tree(
    @Query('position') position: string | undefined,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminNavigationTreeNode[]> {
    return this.navigation.tree(position, auth)
  }

  @Get('navigation/:id')
  @Permissions('navigation:admin')
  @ApiOperation({ summary: '后台导航详情（需 navigation:admin）' })
  async detail(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminNavigationDetail> {
    return this.navigation.detail(id, auth)
  }

  @Post('navigation')
  @Permissions('navigation:manage')
  @ApiOperation({ summary: '后台新建导航（需 navigation:manage，校验层级与链接）' })
  async create(
    @Body() dto: CreateAdminNavigationDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminNavigationDetail> {
    return this.navigation.create(dto, auth)
  }

  @Put('navigation/:id')
  @Permissions('navigation:manage')
  @ApiOperation({ summary: '后台编辑导航（需 navigation:manage，禁止自挂与循环）' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateAdminNavigationDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminNavigationDetail> {
    return this.navigation.update(id, dto, auth)
  }

  @Post('navigation/:id/activate')
  @HttpCode(200)
  @Permissions('navigation:manage')
  @ApiOperation({ summary: '启用导航（需 navigation:manage）' })
  async activate(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminNavigationDetail> {
    return this.navigation.setStatus(id, CommonStatus.ACTIVE, auth)
  }

  @Post('navigation/:id/deactivate')
  @HttpCode(200)
  @Permissions('navigation:manage')
  @ApiOperation({ summary: '停用导航（需 navigation:manage）' })
  async deactivate(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminNavigationDetail> {
    return this.navigation.setStatus(id, CommonStatus.INACTIVE, auth)
  }

  @Delete('navigation/:id')
  @HttpCode(200)
  @Permissions('navigation:manage')
  @ApiOperation({ summary: '删除导航（需 navigation:manage，有子项时禁止）' })
  async remove(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<{ id: string }> {
    return this.navigation.remove(id, auth)
  }
}
