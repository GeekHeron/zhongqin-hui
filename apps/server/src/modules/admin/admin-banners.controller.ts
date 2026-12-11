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
import { BannerStatus } from '@prisma/client'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import type { AdminBannerDetail, AdminBannerView, PagedResult } from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminBannersService } from './admin-banners.service'
import {
  AdminBannerQueryDto,
  CreateAdminBannerDto,
  UpdateAdminBannerDto,
} from './dto/admin-banners.dto'

@ApiTags('admin-banners')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminBannersController {
  constructor(private readonly banners: AdminBannersService) {}

  @Get('banners')
  @Permissions('banner:admin')
  @ApiOperation({ summary: '后台 Banner 列表（需 banner:admin，按位置/状态/关键词筛选）' })
  async list(
    @Query() query: AdminBannerQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminBannerView>> {
    return this.banners.list(query, auth)
  }

  @Get('banners/:id')
  @Permissions('banner:admin')
  @ApiOperation({ summary: '后台 Banner 详情（需 banner:admin）' })
  async detail(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminBannerDetail> {
    return this.banners.detail(id, auth)
  }

  @Post('banners')
  @Permissions('banner:manage')
  @ApiOperation({ summary: '后台新建 Banner（需 banner:manage，强制校验图片文件）' })
  async create(
    @Body() dto: CreateAdminBannerDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminBannerDetail> {
    return this.banners.create(dto, auth)
  }

  @Put('banners/:id')
  @Permissions('banner:manage')
  @ApiOperation({ summary: '后台编辑 Banner（需 banner:manage，含排序与展示时间）' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateAdminBannerDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminBannerDetail> {
    return this.banners.update(id, dto, auth)
  }

  @Post('banners/:id/activate')
  @HttpCode(200)
  @Permissions('banner:manage')
  @ApiOperation({ summary: '启用 Banner（需 banner:manage）' })
  async activate(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminBannerDetail> {
    return this.banners.setStatus(id, BannerStatus.ACTIVE, auth)
  }

  @Post('banners/:id/deactivate')
  @HttpCode(200)
  @Permissions('banner:manage')
  @ApiOperation({ summary: '停用 Banner（需 banner:manage）' })
  async deactivate(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminBannerDetail> {
    return this.banners.setStatus(id, BannerStatus.INACTIVE, auth)
  }

  @Delete('banners/:id')
  @HttpCode(200)
  @Permissions('banner:manage')
  @ApiOperation({ summary: '删除 Banner（需 banner:manage，物理删除并写审计）' })
  async remove(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<{ id: string }> {
    return this.banners.remove(id, auth)
  }
}
