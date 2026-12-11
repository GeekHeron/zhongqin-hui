import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import type { AdminEnterpriseApplicationDetail, PagedResult } from '@zqh/shared-types'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { OptionalJwtGuard } from '../auth/guards/optional-jwt.guard'
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import { Auth } from '../rbac/decorators/auth.decorator'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { DataScopeService } from '../rbac/services/data-scope.service'
import {
  EnterprisesService,
  type ApplicationView,
  type EnterpriseDetail,
  type EnterpriseView,
} from './enterprises.service'
import {
  ApplyEnterpriseDto,
  ApproveEnterpriseDto,
  CreateJobDto,
  CreateProjectDto,
  QueryApplicationDto,
  QueryEnterpriseDto,
  ReviewEnterpriseDto,
} from './dto/enterprise.dto'

@ApiTags('enterprises')
@Controller({ path: 'enterprises', version: '1' })
@UseGuards(OptionalJwtGuard)
export class EnterprisesController {
  constructor(
    private readonly enterprises: EnterprisesService,
    private readonly dataScope: DataScopeService,
  ) {}

  @Get('categories')
  @ApiOperation({ summary: '企业分类列表' })
  async categories(): Promise<Array<{ id: string; name: string }>> {
    return this.enterprises.categories()
  }

  @Get()
  @ApiOperation({ summary: '企业列表（分类/地区/关键词筛选）' })
  async list(@Query() query: QueryEnterpriseDto): Promise<PagedResult<EnterpriseView>> {
    return this.enterprises.list(query)
  }

  @Get(':id')
  @ApiOperation({ summary: '企业详情（招聘、合作项目、商业属性）' })
  async detail(
    @Param('id') id: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<EnterpriseDetail> {
    return this.enterprises.detail(id, user?.id)
  }

  @Post('applications')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '提交企业入驻申请' })
  async apply(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ApplyEnterpriseDto,
  ): Promise<ApplicationView> {
    return this.enterprises.apply(user.id, dto)
  }

  @Get('applications/me')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '我的企业入驻申请' })
  async myApplications(@CurrentUser() user: AuthenticatedUser): Promise<ApplicationView[]> {
    return this.enterprises.myApplications(user.id)
  }

  @Get('admin/applications')
  @UseGuards(PermissionsGuard)
  @Permissions('enterprise:review')
  @ApiOperation({ summary: '企业入驻审核列表（地区数据范围）' })
  async listApplications(
    @Query() query: QueryApplicationDto,
    @Auth() user: UserAuthorization,
  ): Promise<PagedResult<ApplicationView>> {
    const scope = this.dataScope.resolve(user, {
      region: { province: 'province', city: 'city' },
    })
    return this.enterprises.listApplications(query, scope.where)
  }

  @Get('admin/applications/:id')
  @UseGuards(PermissionsGuard)
  @Permissions('enterprise:review')
  @ApiOperation({ summary: '企业入驻申请详情（含审核轨迹与审计日志）' })
  async applicationDetail(
    @Param('id') id: string,
    @Auth() user: UserAuthorization,
  ): Promise<AdminEnterpriseApplicationDetail> {
    const scope = this.dataScope.resolve(user, {
      region: { province: 'province', city: 'city' },
    })
    return this.enterprises.applicationDetail(id, scope.where)
  }

  @Post('admin/applications/:id/approve')
  @UseGuards(PermissionsGuard)
  @Permissions('enterprise:review')
  @HttpCode(200)
  @ApiOperation({ summary: '通过企业入驻申请（isCommercial 强制标注）' })
  async approve(
    @Param('id') id: string,
    @Auth() user: UserAuthorization,
    @Body() dto: ApproveEnterpriseDto,
  ): Promise<ApplicationView> {
    const scope = this.dataScope.resolve(user, {
      region: { province: 'province', city: 'city' },
    })
    return this.enterprises.review(
      id,
      user.userId,
      true,
      { ...dto, isCommercial: dto.isCommercial !== false },
      {},
      scope.where,
    )
  }

  @Post('admin/applications/:id/reject')
  @UseGuards(PermissionsGuard)
  @Permissions('enterprise:review')
  @HttpCode(200)
  @ApiOperation({ summary: '驳回企业入驻申请' })
  async reject(
    @Param('id') id: string,
    @Auth() user: UserAuthorization,
    @Body() dto: ReviewEnterpriseDto,
  ): Promise<ApplicationView> {
    if (!dto.note?.trim()) throw new BadRequestException('驳回时必须填写原因')
    const scope = this.dataScope.resolve(user, {
      region: { province: 'province', city: 'city' },
    })
    return this.enterprises.review(
      id,
      user.userId,
      false,
      { isCommercial: true },
      { ...dto, note: dto.note.trim() },
      scope.where,
    )
  }

  @Post(':id/jobs')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '发布招聘信息（仅企业负责人）' })
  async createJob(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateJobDto,
  ): Promise<{ id: string }> {
    return this.enterprises.createJob(id, user.id, dto)
  }

  @Post(':id/projects')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '发布商务合作项目（仅企业负责人，强制商业属性）' })
  async createProject(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateProjectDto,
  ): Promise<{ id: string }> {
    return this.enterprises.createProject(id, user.id, dto)
  }
}
