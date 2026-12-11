import { Body, Controller, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import type { PagedResult } from '@zqh/shared-types'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { OptionalJwtGuard } from '../auth/guards/optional-jwt.guard'
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator'
import { EventsService, type EventDetail, type EventView } from './events.service'
import { CheckinDto, CreateEventDto, QueryEventDto, RegistrationDecisionDto } from './dto/event.dto'

@ApiTags('events')
@Controller({ path: 'events', version: '1' })
@UseGuards(OptionalJwtGuard)
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Get()
  @ApiOperation({ summary: '活动列表（分类/地区筛选）' })
  async list(@Query() query: QueryEventDto): Promise<PagedResult<EventView>> {
    return this.events.list(query)
  }

  @Get(':id')
  @ApiOperation({ summary: '活动详情（报名状态、照片、总结）' })
  async detail(
    @Param('id') id: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<EventDetail> {
    return this.events.detail(id, user?.id)
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '发布活动（提交后需审核）' })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateEventDto,
  ): Promise<EventView> {
    return this.events.create(user.id, dto)
  }

  @Post(':id/register')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '活动报名（手机号哈希存储）' })
  async register(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { name: string; phone: string },
  ): Promise<{ id: string; status: string }> {
    return this.events.register(id, user.id, body.name, body.phone)
  }

  @Post(':id/cancel')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @ApiOperation({ summary: '取消报名（活动开始前）' })
  async cancel(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ success: boolean }> {
    return this.events.cancelRegistration(id, user.id)
  }

  @Get(':id/registrations')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '活动报名名单（仅发布者）' })
  async registrations(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Array<{ id: string; name: string; status: string; attendeeCount: number }>> {
    return this.events.registrations(id, user.id)
  }

  @Post('registrations/:id/decide')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @ApiOperation({ summary: '审核报名（仅发布者）' })
  async decide(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RegistrationDecisionDto,
  ): Promise<{ id: string; status: string }> {
    return this.events.decideRegistration(id, user.id, dto)
  }

  @Post(':id/checkin')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @ApiOperation({ summary: '活动签到（仅发布者）' })
  async checkin(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CheckinDto,
  ): Promise<{ id: string; checkedInAt: string }> {
    return this.events.checkin(id, user.id, dto)
  }

  @Post(':id/photos')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '上传活动照片（仅发布者）' })
  async addPhoto(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { fileId: string; caption?: string },
  ): Promise<{ id: string }> {
    return this.events.addPhoto(id, user.id, body.fileId, body.caption)
  }
}
