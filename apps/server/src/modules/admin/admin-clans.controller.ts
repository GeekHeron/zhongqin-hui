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
import type { AdminClanDetail, AdminClanView, PagedResult } from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminClansService } from './admin-clans.service'
import {
  AdminClanQueryDto,
  CreateAdminClanDto,
  ReviewClanDto,
  UpdateAdminClanDto,
} from './dto/admin-clans.dto'

@ApiTags('admin-clans')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminClansController {
  constructor(private readonly clans: AdminClansService) {}

  @Get('clans')
  @Permissions('clan:view')
  @ApiOperation({ summary: '后台家族列表（需 clan:view，按数据范围过滤）' })
  async list(
    @Query() query: AdminClanQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminClanView>> {
    return this.clans.list(query, auth)
  }

  @Get('clans/:id')
  @Permissions('clan:view')
  @ApiOperation({ summary: '后台家族详情与审核轨迹（需 clan:view）' })
  async detail(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<AdminClanDetail> {
    return this.clans.detail(id, auth)
  }

  @Post('clans')
  @Permissions('clan:manage')
  @ApiOperation({ summary: '后台新建家族（需 clan:manage）' })
  async create(
    @Body() dto: CreateAdminClanDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminClanDetail> {
    return this.clans.create(dto, auth)
  }

  @Put('clans/:id')
  @Permissions('clan:manage')
  @ApiOperation({ summary: '后台编辑家族（需 clan:manage）' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateAdminClanDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminClanDetail> {
    return this.clans.update(id, dto, auth)
  }

  @Delete('clans/:id')
  @HttpCode(200)
  @Permissions('clan:manage')
  @ApiOperation({ summary: '后台软删除家族（需 clan:manage）' })
  async remove(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<{ id: string }> {
    return this.clans.remove(id, auth)
  }

  @Post('clans/:id/approve')
  @HttpCode(200)
  @Permissions('clan:review')
  @ApiOperation({ summary: '审核通过家族（需 clan:review）' })
  async approve(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminClanDetail> {
    return this.clans.review(id, true, {}, auth)
  }

  @Post('clans/:id/reject')
  @HttpCode(200)
  @Permissions('clan:review')
  @ApiOperation({ summary: '驳回/隐藏家族（需 clan:review）' })
  async reject(
    @Param('id') id: string,
    @Body() dto: ReviewClanDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminClanDetail> {
    return this.clans.review(id, false, dto, auth)
  }
}
