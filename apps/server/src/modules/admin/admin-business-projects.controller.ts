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
  AdminBusinessProjectDetail,
  AdminBusinessProjectView,
  PagedResult,
} from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminBusinessProjectsService } from './admin-business-projects.service'
import {
  AdminBusinessProjectQueryDto,
  CreateAdminBusinessProjectDto,
  ReviewBusinessProjectDto,
  UpdateAdminBusinessProjectDto,
} from './dto/admin-business-projects.dto'

@ApiTags('admin-business-projects')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminBusinessProjectsController {
  constructor(private readonly projects: AdminBusinessProjectsService) {}

  @Get('business-projects')
  @Permissions('business:view')
  @ApiOperation({ summary: '后台商务合作列表（需 business:view，按企业地区过滤）' })
  async list(
    @Query() query: AdminBusinessProjectQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminBusinessProjectView>> {
    return this.projects.list(query, auth)
  }

  @Get('business-projects/:id')
  @Permissions('business:view')
  @ApiOperation({ summary: '后台商务合作详情（需 business:view）' })
  async detail(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminBusinessProjectDetail> {
    return this.projects.detail(id, auth)
  }

  @Post('business-projects')
  @Permissions('business:manage')
  @ApiOperation({ summary: '后台新建商务合作（需 business:manage，强制商业属性）' })
  async create(
    @Body() dto: CreateAdminBusinessProjectDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminBusinessProjectDetail> {
    return this.projects.create(dto, auth)
  }

  @Put('business-projects/:id')
  @Permissions('business:manage')
  @ApiOperation({ summary: '后台编辑商务合作（需 business:manage）' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateAdminBusinessProjectDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminBusinessProjectDetail> {
    return this.projects.update(id, dto, auth)
  }

  @Post('business-projects/:id/approve')
  @HttpCode(200)
  @Permissions('business:review')
  @ApiOperation({ summary: '审核通过商务合作（需 business:review）' })
  async approve(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminBusinessProjectDetail> {
    return this.projects.approve(id, auth)
  }

  @Post('business-projects/:id/reject')
  @HttpCode(200)
  @Permissions('business:review')
  @ApiOperation({ summary: '驳回商务合作（需 business:review，原因必填）' })
  async reject(
    @Param('id') id: string,
    @Body() dto: ReviewBusinessProjectDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminBusinessProjectDetail> {
    if (!dto.note?.trim()) throw new BadRequestException('驳回时必须填写原因')
    return this.projects.reject(id, { note: dto.note.trim() }, auth)
  }

  @Post('business-projects/:id/close')
  @HttpCode(200)
  @Permissions('business:review')
  @ApiOperation({ summary: '关闭已发布商务合作（需 business:review）' })
  async close(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminBusinessProjectDetail> {
    return this.projects.close(id, auth)
  }

  @Delete('business-projects/:id')
  @HttpCode(200)
  @Permissions('business:manage')
  @ApiOperation({ summary: '软删除商务合作（需 business:manage）' })
  async remove(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<{ id: string }> {
    return this.projects.remove(id, auth)
  }
}
