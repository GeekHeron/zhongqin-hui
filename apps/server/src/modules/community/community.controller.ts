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
import { LikeTargetType, FavoriteTargetType, type PagedResult } from '@zqh/shared-types'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import { Auth } from '../rbac/decorators/auth.decorator'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { DataScopeService } from '../rbac/services/data-scope.service'
import { PostsService, type PostView } from './posts.service'
import { InteractionsService, type CommentView } from './interactions.service'
import { CreatePostDto, QueryPostDto, UpdatePostDto } from './dto/post.dto'
import { CommentDto, ReportDto } from './dto/interaction.dto'

@ApiTags('community')
@Controller({ path: 'community', version: '1' })
export class CommunityController {
  constructor(
    private readonly posts: PostsService,
    private readonly interactions: InteractionsService,
    private readonly dataScope: DataScopeService,
  ) {}

  @Get('posts')
  @ApiOperation({ summary: '动态列表（最新/关注/地区/话题筛选，分页）' })
  async listPosts(
    @Query() query: QueryPostDto,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<PagedResult<PostView>> {
    // 公开列表只展示 PUBLIC 可见范围的已发布动态，不套管理员数据范围
    return this.posts.list(query, user?.id, { visibility: 'PUBLIC' })
  }

  @Get('posts/:id')
  @ApiOperation({ summary: '动态详情' })
  async getPost(@Param('id') id: string): Promise<PostView> {
    return this.posts.findOne(id)
  }

  @Post('posts')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '发布动态（草稿/待审核/发布）' })
  async createPost(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreatePostDto,
  ): Promise<PostView> {
    return this.posts.create(user.id, dto)
  }

  @Put('posts/:id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '编辑自己的动态' })
  async updatePost(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdatePostDto,
  ): Promise<PostView> {
    return this.posts.update(id, user.id, dto)
  }

  @Delete('posts/:id')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @ApiOperation({ summary: '软删除自己的动态' })
  async deletePost(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ success: boolean }> {
    await this.posts.softDelete(id, user.id)
    return { success: true }
  }

  @Post('posts/:id/like')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @ApiOperation({ summary: '点赞/取消点赞' })
  async toggleLike(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.interactions.toggleLike(user.id, { targetType: LikeTargetType.POST, targetId: id })
  }

  @Post('posts/:id/favorite')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @ApiOperation({ summary: '收藏/取消收藏' })
  async toggleFavorite(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.interactions.toggleFavorite(user.id, {
      targetType: FavoriteTargetType.POST,
      targetId: id,
    })
  }

  @Get('posts/:id/comments')
  @ApiOperation({ summary: '评论列表' })
  async listComments(@Param('id') id: string): Promise<CommentView[]> {
    return this.interactions.listComments(id)
  }

  @Post('posts/:id/comments')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '发表评论' })
  async addComment(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CommentDto,
  ): Promise<CommentView> {
    return this.interactions.addComment(id, user.id, dto)
  }

  @Delete('comments/:id')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @ApiOperation({ summary: '删除自己的评论' })
  async deleteComment(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ success: boolean }> {
    await this.interactions.deleteComment(id, user.id)
    return { success: true }
  }

  @Post('reports')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '举报内容' })
  async report(@CurrentUser() user: AuthenticatedUser, @Body() dto: ReportDto) {
    return this.interactions.report(user.id, dto)
  }

  // ============ 管理端（需权限 + 数据范围） ============

  @Get('admin/posts')
  @UseGuards(PermissionsGuard)
  @Permissions('post:review')
  @ApiOperation({ summary: '管理端动态列表（含待审核，按地区数据范围过滤）' })
  async adminListPosts(
    @Query() query: QueryPostDto,
    @Auth() user: UserAuthorization,
  ): Promise<PagedResult<PostView>> {
    const scope = this.dataScope.resolve(user, {
      region: { province: 'regionProvince', city: 'regionCity' },
      userId: 'authorId',
    })
    return this.posts.list({ ...query, authorId: undefined }, user.userId, scope.where, true)
  }

  @Post('admin/posts/:id/approve')
  @UseGuards(PermissionsGuard)
  @Permissions('post:review')
  @HttpCode(200)
  @ApiOperation({ summary: '审核通过动态' })
  async approvePost(@Param('id') id: string, @Auth() user: UserAuthorization): Promise<PostView> {
    return this.posts.review(id, user.userId, true)
  }

  @Post('admin/posts/:id/reject')
  @UseGuards(PermissionsGuard)
  @Permissions('post:review')
  @HttpCode(200)
  @ApiOperation({ summary: '驳回动态' })
  async rejectPost(
    @Param('id') id: string,
    @Auth() user: UserAuthorization,
    @Body() body: { note?: string },
  ): Promise<PostView> {
    return this.posts.review(id, user.userId, false, body.note)
  }
}
