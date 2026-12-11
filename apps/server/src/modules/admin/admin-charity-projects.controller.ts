import {
  BadRequestException,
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
  AdminCharityProjectDetail,
  AdminCharityProjectView,
  PagedResult,
} from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminCharityProjectsService } from './admin-charity-projects.service'
import {
  AdminCharityProjectQueryDto,
  CreateAdminCharityProjectDto,
  CreateAdminCharityUpdateDto,
  ReviewCharityProjectDto,
  UpdateAdminCharityProjectDto,
} from './dto/admin-charity-projects.dto'

@ApiTags('admin-charity-projects')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminCharityProjectsController {
  constructor(private readonly projects: AdminCharityProjectsService) {}

  @Get('charity-projects')
  @Permissions('charity:view')
  @ApiOperation({ summary: '后台公益项目列表（需 charity:view，按组织/地区范围过滤）' })
  async list(
    @Query() query: AdminCharityProjectQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminCharityProjectView>> {
    return this.projects.list(query, auth)
  }

  @Get('charity-projects/:id')
  @Permissions('charity:view')
  @ApiOperation({ summary: '后台公益项目详情（需 charity:view）' })
  async detail(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminCharityProjectDetail> {
    return this.projects.detail(id, auth)
  }

  @Post('charity-projects')
  @Permissions('charity:manage')
  @ApiOperation({
    summary: '后台新建公益项目（需 charity:manage；不提供任何募捐/支付字段）',
  })
  async create(
    @Body() dto: CreateAdminCharityProjectDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminCharityProjectDetail> {
    return this.projects.create(dto, auth)
  }

  @Put('charity-projects/:id')
  @Permissions('charity:manage')
  @ApiOperation({ summary: '后台编辑公益项目（需 charity:manage）' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateAdminCharityProjectDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminCharityProjectDetail> {
    return this.projects.update(id, dto, auth)
  }

  @Post('charity-projects/:id/approve')
  @HttpCode(200)
  @Permissions('charity:review')
  @ApiOperation({ summary: '审核通过公益项目（需 charity:review）' })
  async approve(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminCharityProjectDetail> {
    return this.projects.approve(id, auth)
  }

  @Post('charity-projects/:id/reject')
  @HttpCode(200)
  @Permissions('charity:review')
  @ApiOperation({ summary: '驳回公益项目并退回草稿（需 charity:review，原因必填）' })
  async reject(
    @Param('id') id: string,
    @Body() dto: ReviewCharityProjectDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminCharityProjectDetail> {
    if (!dto.note?.trim()) throw new BadRequestException('驳回时必须填写原因')
    return this.projects.reject(id, { note: dto.note.trim() }, auth)
  }

  @Post('charity-projects/:id/close')
  @HttpCode(200)
  @Permissions('charity:review')
  @ApiOperation({ summary: '关闭已发布公益项目（需 charity:review）' })
  async close(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminCharityProjectDetail> {
    return this.projects.close(id, auth)
  }

  @Post('charity-projects/:id/updates')
  @HttpCode(200)
  @Permissions('charity:manage')
  @ApiOperation({ summary: '记录公益服务进展（需 charity:manage，仅记录服务成果）' })
  async addUpdate(
    @Param('id') id: string,
    @Body() dto: CreateAdminCharityUpdateDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminCharityProjectDetail> {
    return this.projects.addUpdate(id, dto, auth)
  }

  @Delete('charity-projects/:id')
  @HttpCode(200)
  @Permissions('charity:manage')
  @ApiOperation({ summary: '软删除公益项目（需 charity:manage，已发布须先关闭）' })
  async remove(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<{ id: string }> {
    return this.projects.remove(id, auth)
  }
}
