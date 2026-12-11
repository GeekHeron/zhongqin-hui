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
import type { AdminArticleDetail, AdminArticleView, PagedResult } from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminArticlesService } from './admin-articles.service'
import {
  AdminArticleQueryDto,
  CreateAdminArticleDto,
  ReviewAdminArticleDto,
  UpdateAdminArticleDto,
} from './dto/admin-articles.dto'

@ApiTags('admin-articles')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminArticlesController {
  constructor(private readonly articles: AdminArticlesService) {}

  @Get('articles')
  @Permissions('article:admin')
  @ApiOperation({ summary: '后台文章列表（需 article:admin，含来源与核实状态）' })
  async list(
    @Query() query: AdminArticleQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminArticleView>> {
    return this.articles.list(query, auth)
  }

  @Get('articles/:id')
  @Permissions('article:admin')
  @ApiOperation({ summary: '后台文章详情（需 article:admin）' })
  async detail(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminArticleDetail> {
    return this.articles.detail(id, auth)
  }

  @Post('articles')
  @Permissions('article:manage')
  @ApiOperation({ summary: '后台新建文章（需 article:manage，标记已核实必须填来源）' })
  async create(
    @Body() dto: CreateAdminArticleDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminArticleDetail> {
    return this.articles.create(dto, auth)
  }

  @Put('articles/:id')
  @Permissions('article:manage')
  @ApiOperation({ summary: '后台编辑文章（需 article:manage）' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateAdminArticleDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminArticleDetail> {
    return this.articles.update(id, dto, auth)
  }

  @Post('articles/:id/approve')
  @HttpCode(200)
  @Permissions('article:review')
  @ApiOperation({ summary: '审核通过文章（需 article:review）' })
  async approve(
    @Param('id') id: string,
    @Body() dto: ReviewAdminArticleDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminArticleDetail> {
    return this.articles.approve(id, dto, auth)
  }

  @Post('articles/:id/reject')
  @HttpCode(200)
  @Permissions('article:review')
  @ApiOperation({ summary: '驳回文章（需 article:review，原因必填）' })
  async reject(
    @Param('id') id: string,
    @Body() dto: ReviewAdminArticleDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminArticleDetail> {
    if (!dto.note?.trim()) throw new BadRequestException('驳回时必须填写原因')
    return this.articles.reject(id, { note: dto.note.trim() }, auth)
  }

  @Post('articles/:id/hide')
  @HttpCode(200)
  @Permissions('article:review')
  @ApiOperation({ summary: '下线已发布文章（需 article:review）' })
  async hide(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminArticleDetail> {
    return this.articles.hide(id, auth)
  }

  @Post('articles/:id/restore')
  @HttpCode(200)
  @Permissions('article:review')
  @ApiOperation({ summary: '恢复已下线或已驳回文章（需 article:review）' })
  async restore(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminArticleDetail> {
    return this.articles.restore(id, auth)
  }

  @Delete('articles/:id')
  @HttpCode(200)
  @Permissions('article:manage')
  @ApiOperation({ summary: '软删除文章（需 article:manage）' })
  async remove(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<{ id: string }> {
    return this.articles.remove(id, auth)
  }
}
