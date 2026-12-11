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
import type { AdminFriendLinkDetail, AdminFriendLinkView, PagedResult } from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminFriendLinksService } from './admin-friend-links.service'
import {
  AdminFriendLinkQueryDto,
  CreateAdminFriendLinkDto,
  UpdateAdminFriendLinkDto,
} from './dto/admin-friend-links.dto'

@ApiTags('admin-friend-links')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminFriendLinksController {
  constructor(private readonly links: AdminFriendLinksService) {}

  @Get('friend-links')
  @Permissions('friendlink:admin')
  @ApiOperation({ summary: '后台友情链接列表（需 friendlink:admin）' })
  async list(
    @Query() query: AdminFriendLinkQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminFriendLinkView>> {
    return this.links.list(query, auth)
  }

  @Get('friend-links/:id')
  @Permissions('friendlink:admin')
  @ApiOperation({ summary: '后台友情链接详情（需 friendlink:admin）' })
  async detail(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminFriendLinkDetail> {
    return this.links.detail(id, auth)
  }

  @Post('friend-links')
  @Permissions('friendlink:manage')
  @ApiOperation({ summary: '后台新建友情链接（需 friendlink:manage，强制站外 http(s) 链接）' })
  async create(
    @Body() dto: CreateAdminFriendLinkDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminFriendLinkDetail> {
    return this.links.create(dto, auth)
  }

  @Put('friend-links/:id')
  @Permissions('friendlink:manage')
  @ApiOperation({ summary: '后台编辑友情链接（需 friendlink:manage）' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateAdminFriendLinkDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminFriendLinkDetail> {
    return this.links.update(id, dto, auth)
  }

  @Post('friend-links/:id/activate')
  @HttpCode(200)
  @Permissions('friendlink:manage')
  @ApiOperation({ summary: '启用友情链接（需 friendlink:manage）' })
  async activate(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminFriendLinkDetail> {
    return this.links.setStatus(id, CommonStatus.ACTIVE, auth)
  }

  @Post('friend-links/:id/deactivate')
  @HttpCode(200)
  @Permissions('friendlink:manage')
  @ApiOperation({ summary: '停用友情链接（需 friendlink:manage）' })
  async deactivate(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminFriendLinkDetail> {
    return this.links.setStatus(id, CommonStatus.INACTIVE, auth)
  }

  @Delete('friend-links/:id')
  @HttpCode(200)
  @Permissions('friendlink:manage')
  @ApiOperation({ summary: '删除友情链接（需 friendlink:manage，物理删除并写审计）' })
  async remove(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<{ id: string }> {
    return this.links.remove(id, auth)
  }
}
