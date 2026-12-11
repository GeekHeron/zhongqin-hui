import { Controller, Delete, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import type { AdminCommentDetail, AdminCommentView, PagedResult } from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminCommentsService } from './admin-comments.service'
import { AdminCommentQueryDto } from './dto/admin-comments.dto'

@ApiTags('admin-comments')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminCommentsController {
  constructor(private readonly comments: AdminCommentsService) {}

  @Get('comments')
  @Permissions('comment:admin')
  @ApiOperation({ summary: '后台评论列表（需 comment:admin，按关联动态范围过滤）' })
  async list(
    @Query() query: AdminCommentQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminCommentView>> {
    return this.comments.list(query, auth)
  }

  @Get('comments/:id')
  @Permissions('comment:admin')
  @ApiOperation({ summary: '后台评论详情（需 comment:admin）' })
  async detail(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminCommentDetail> {
    return this.comments.detail(id, auth)
  }

  @Post('comments/:id/approve')
  @HttpCode(200)
  @Permissions('comment:review')
  @ApiOperation({ summary: '通过待审核评论（需 comment:review）' })
  async approve(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminCommentDetail> {
    return this.comments.approve(id, auth)
  }

  @Post('comments/:id/hide')
  @HttpCode(200)
  @Permissions('comment:review')
  @ApiOperation({ summary: '隐藏已发布评论（需 comment:review）' })
  async hide(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminCommentDetail> {
    return this.comments.hide(id, auth)
  }

  @Post('comments/:id/restore')
  @HttpCode(200)
  @Permissions('comment:review')
  @ApiOperation({ summary: '恢复已隐藏评论（需 comment:review）' })
  async restore(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminCommentDetail> {
    return this.comments.restore(id, auth)
  }

  @Delete('comments/:id')
  @HttpCode(200)
  @Permissions('comment:delete')
  @ApiOperation({ summary: '软删除评论（需 comment:delete，同步递减动态评论数）' })
  async remove(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<{ id: string }> {
    return this.comments.remove(id, auth)
  }
}
