import { Body, Controller, Get, HttpCode, Param, Post, Put, Query, UseGuards } from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import type { PagedResult } from '@zqh/shared-types'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { OptionalJwtGuard } from '../auth/guards/optional-jwt.guard'
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator'
import { ClansService, type BranchView, type ClanView } from './clans.service'
import { PersonsService, type PersonView, type TreeView } from './persons.service'
import { CreateBranchDto, CreateClanDto, QueryClanDto, UpdateClanDto } from './dto/clan.dto'
import {
  CreatePersonDto,
  CreateRelationDto,
  QueryPersonDto,
  UpdatePersonDto,
} from './dto/person.dto'

@ApiTags('genealogy')
@Controller({ path: 'genealogy', version: '1' })
@UseGuards(OptionalJwtGuard)
export class GenealogyController {
  constructor(
    private readonly clans: ClansService,
    private readonly persons: PersonsService,
  ) {}

  @Get('clans')
  @ApiOperation({ summary: '家族列表（未登录只见公开家族）' })
  async listClans(
    @Query() query: QueryClanDto,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<PagedResult<ClanView>> {
    return this.clans.list(query, user?.id)
  }

  @Get('clans/:id')
  @ApiOperation({ summary: '家族详情（私密家族仅成员可见）' })
  async clanDetail(
    @Param('id') id: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<ClanView & { canManage: boolean }> {
    return this.clans.detail(id, user?.id)
  }

  @Post('clans')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '创建家族（创建者自动成为家族管理员）' })
  async createClan(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateClanDto,
  ): Promise<ClanView> {
    return this.clans.create(user.id, dto)
  }

  @Put('clans/:id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '编辑家族（仅家族管理员）' })
  async updateClan(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateClanDto,
  ): Promise<ClanView> {
    return this.clans.update(id, user.id, dto)
  }

  @Get('clans/:id/branches')
  @ApiOperation({ summary: '家族支系树' })
  async branches(
    @Param('id') id: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<BranchView[]> {
    return this.clans.branches(id, user?.id)
  }

  @Post('clans/:id/branches')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '创建支系（仅家族管理员）' })
  async createBranch(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateBranchDto,
  ): Promise<BranchView> {
    return this.clans.createBranch(id, user.id, dto)
  }

  @Post('clans/:id/membership')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '申请加入家族' })
  async applyMembership(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { note?: string },
  ): Promise<{ id: string; status: string }> {
    return this.clans.applyMembership(id, user.id, body.note)
  }

  @Post('membership/:id/review')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @ApiOperation({ summary: '审核家族成员申请（仅家族管理员）' })
  async reviewMembership(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { approve: boolean },
  ): Promise<{ id: string; status: string }> {
    return this.clans.reviewMembership(id, user.id, body.approve)
  }

  @Get('clans/:id/persons')
  @ApiOperation({ summary: '族谱人物列表（隐私过滤）' })
  async listPersons(
    @Param('id') id: string,
    @Query() query: QueryPersonDto,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<PagedResult<PersonView>> {
    return this.persons.list(id, query, user?.id)
  }

  @Get('persons/:id')
  @ApiOperation({ summary: '族谱人物详情（私密人物需授权）' })
  async personDetail(
    @Param('id') id: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<PersonView> {
    return this.persons.findOne(id, user?.id)
  }

  @Post('clans/:id/persons')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '新增族谱人物（仅家族管理员；在世人物默认私密）' })
  async createPerson(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreatePersonDto,
  ): Promise<PersonView> {
    return this.persons.create(id, user.id, dto)
  }

  @Put('persons/:id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '编辑族谱人物（仅家族管理员）' })
  async updatePerson(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdatePersonDto,
  ): Promise<PersonView> {
    return this.persons.update(id, user.id, dto)
  }

  @Post('persons/:id/claim')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @ApiOperation({ summary: '认领在世族谱人物（需家族成员身份）' })
  async claimPerson(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PersonView> {
    return this.persons.claim(id, user.id)
  }

  @Post('clans/:id/relations')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '建立人物关系（仅家族管理员）' })
  async addRelation(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateRelationDto,
  ): Promise<{ id: string }> {
    return this.persons.addRelation(id, user.id, dto)
  }

  @Get('clans/:id/tree')
  @ApiOperation({ summary: '世系树数据（仅返回可见人物与关系）' })
  async tree(@Param('id') id: string, @CurrentUser() user?: AuthenticatedUser): Promise<TreeView> {
    return this.persons.tree(id, user?.id)
  }
}
