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
import type { AdminEventDetail, AdminEventView, PagedResult } from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminEventsService } from './admin-events.service'
import {
  AdminEventQueryDto,
  CreateAdminEventDto,
  ReviewAdminEventDto,
  UpdateAdminEventDto,
} from './dto/admin-events.dto'

@ApiTags('admin-events')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminEventsController {
  constructor(private readonly events: AdminEventsService) {}

  @Get('events')
  @Permissions('event:view')
  @ApiOperation({ summary: '后台活动列表（需 event:view，按组织/地区/家族范围过滤）' })
  async list(
    @Query() query: AdminEventQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminEventView>> {
    return this.events.list(query, auth)
  }

  @Get('events/:id')
  @Permissions('event:view')
  @ApiOperation({ summary: '后台活动详情（需 event:view）' })
  async detail(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminEventDetail> {
    return this.events.detail(id, auth)
  }

  @Post('events')
  @Permissions('event:manage')
  @ApiOperation({ summary: '后台新建活动（需 event:manage，提交后待审核）' })
  async create(
    @Body() dto: CreateAdminEventDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminEventDetail> {
    return this.events.create(dto, auth)
  }

  @Put('events/:id')
  @Permissions('event:manage')
  @ApiOperation({ summary: '后台编辑活动（需 event:manage，时间/人数服务端校验）' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateAdminEventDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminEventDetail> {
    return this.events.update(id, dto, auth)
  }

  @Post('events/:id/approve')
  @HttpCode(200)
  @Permissions('event:review')
  @ApiOperation({ summary: '审核通过活动（需 event:review）' })
  async approve(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminEventDetail> {
    return this.events.approve(id, auth)
  }

  @Post('events/:id/reject')
  @HttpCode(200)
  @Permissions('event:review')
  @ApiOperation({ summary: '驳回活动（需 event:review，原因必填）' })
  async reject(
    @Param('id') id: string,
    @Body() dto: ReviewAdminEventDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminEventDetail> {
    if (!dto.note?.trim()) throw new BadRequestException('驳回时必须填写原因')
    return this.events.reject(id, { note: dto.note.trim() }, auth)
  }

  @Post('events/:id/cancel')
  @HttpCode(200)
  @Permissions('event:review')
  @ApiOperation({ summary: '取消活动（需 event:review）' })
  async cancel(
    @Param('id') id: string,
    @Body() dto: ReviewAdminEventDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminEventDetail> {
    return this.events.cancel(id, dto, auth)
  }

  @Post('events/:id/finish')
  @HttpCode(200)
  @Permissions('event:review')
  @ApiOperation({ summary: '结束活动（需 event:review）' })
  async finish(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminEventDetail> {
    return this.events.finish(id, auth)
  }

  @Delete('events/:id')
  @HttpCode(200)
  @Permissions('event:manage')
  @ApiOperation({ summary: '软删除活动（需 event:manage，已发布须先取消或结束）' })
  async remove(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<{ id: string }> {
    return this.events.remove(id, auth)
  }
}
