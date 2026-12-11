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

/**
 * 新闻管理不另建数据表：新闻是 category.slug='news' 的文章子集。
 * 所有写操作强制归类到 news，防止新闻被写入其他栏目。
 */
@ApiTags('admin-news')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminNewsController {
  constructor(private readonly articles: AdminArticlesService) {}

  @Get('news')
  @Permissions('article:admin')
  @ApiOperation({ summary: '后台新闻列表（仅 category.slug=news）' })
  async list(
    @Query() query: AdminArticleQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminArticleView>> {
    return this.articles.list(query, auth, true)
  }

  @Get('news/:id')
  @Permissions('article:admin')
  @ApiOperation({ summary: '后台新闻详情（非新闻分类返回 404）' })
  async detail(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminArticleDetail> {
    return this.articles.detail(id, auth, true)
  }

  @Post('news')
  @Permissions('article:manage')
  @ApiOperation({ summary: '后台新建新闻（强制归入 news 分类）' })
  async create(
    @Body() dto: CreateAdminArticleDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminArticleDetail> {
    return this.articles.create(dto, auth, true)
  }

  @Put('news/:id')
  @Permissions('article:manage')
  @ApiOperation({ summary: '后台编辑新闻（需 article:manage）' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateAdminArticleDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminArticleDetail> {
    return this.articles.update(id, dto, auth, true)
  }

  @Post('news/:id/approve')
  @HttpCode(200)
  @Permissions('article:review')
  @ApiOperation({ summary: '审核通过新闻（需 article:review）' })
  async approve(
    @Param('id') id: string,
    @Body() dto: ReviewAdminArticleDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminArticleDetail> {
    return this.articles.approve(id, dto, auth, true)
  }

  @Post('news/:id/reject')
  @HttpCode(200)
  @Permissions('article:review')
  @ApiOperation({ summary: '驳回新闻（需 article:review，原因必填）' })
  async reject(
    @Param('id') id: string,
    @Body() dto: ReviewAdminArticleDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminArticleDetail> {
    if (!dto.note?.trim()) throw new BadRequestException('驳回时必须填写原因')
    return this.articles.reject(id, { note: dto.note.trim() }, auth, true)
  }

  @Post('news/:id/hide')
  @HttpCode(200)
  @Permissions('article:review')
  @ApiOperation({ summary: '下线已发布新闻（需 article:review）' })
  async hide(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminArticleDetail> {
    return this.articles.hide(id, auth, true)
  }

  @Post('news/:id/restore')
  @HttpCode(200)
  @Permissions('article:review')
  @ApiOperation({ summary: '恢复已下线或已驳回新闻（需 article:review）' })
  async restore(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminArticleDetail> {
    return this.articles.restore(id, auth, true)
  }

  @Delete('news/:id')
  @HttpCode(200)
  @Permissions('article:manage')
  @ApiOperation({ summary: '软删除新闻（需 article:manage）' })
  async remove(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<{ id: string }> {
    return this.articles.remove(id, auth, true)
  }
}
