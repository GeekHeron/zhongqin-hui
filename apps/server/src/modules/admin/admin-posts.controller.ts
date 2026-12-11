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
import type { AdminPostDetail, AdminPostView, PagedResult } from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminPostsService } from './admin-posts.service'
import { AdminPostQueryDto, ReviewAdminPostDto, UpdateAdminPostDto } from './dto/admin-posts.dto'

@ApiTags('admin-posts')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminPostsController {
  constructor(private readonly posts: AdminPostsService) {}

  @Get('posts')
  @Permissions('post:admin')
  @ApiOperation({ summary: '后台动态列表（需 post:admin，按地区/组织/家族过滤）' })
  async list(
    @Query() query: AdminPostQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminPostView>> {
    return this.posts.list(query, auth)
  }

  @Get('posts/:id')
  @Permissions('post:admin')
  @ApiOperation({ summary: '后台动态详情（需 post:admin）' })
  async detail(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<AdminPostDetail> {
    return this.posts.detail(id, auth)
  }

  @Put('posts/:id')
  @Permissions('post:update')
  @ApiOperation({ summary: '后台编辑动态（需 post:update，不直接发布）' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateAdminPostDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminPostDetail> {
    return this.posts.update(id, dto, auth)
  }

  @Post('posts/:id/approve')
  @HttpCode(200)
  @Permissions('post:review')
  @ApiOperation({ summary: '审核通过动态（需 post:review）' })
  async approve(
    @Param('id') id: string,
    @Body() dto: ReviewAdminPostDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminPostDetail> {
    return this.posts.approve(id, dto, auth)
  }

  @Post('posts/:id/reject')
  @HttpCode(200)
  @Permissions('post:review')
  @ApiOperation({ summary: '驳回动态（需 post:review，原因必填）' })
  async reject(
    @Param('id') id: string,
    @Body() dto: ReviewAdminPostDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminPostDetail> {
    if (!dto.note?.trim()) throw new BadRequestException('驳回时必须填写原因')
    return this.posts.reject(id, { note: dto.note.trim() }, auth)
  }

  @Post('posts/:id/hide')
  @HttpCode(200)
  @Permissions('post:review')
  @ApiOperation({ summary: '隐藏已发布动态（需 post:review）' })
  async hide(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<AdminPostDetail> {
    return this.posts.hide(id, auth)
  }

  @Post('posts/:id/restore')
  @HttpCode(200)
  @Permissions('post:review')
  @ApiOperation({ summary: '恢复已隐藏或已驳回动态（需 post:review）' })
  async restore(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminPostDetail> {
    return this.posts.restore(id, auth)
  }

  @Delete('posts/:id')
  @HttpCode(200)
  @Permissions('post:delete')
  @ApiOperation({ summary: '软删除动态（需 post:delete）' })
  async remove(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<{ id: string }> {
    return this.posts.remove(id, auth)
  }
}
