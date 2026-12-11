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
import type { AdminOrganizationApplicationDetail, PagedResult } from '@zqh/shared-types'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { OptionalJwtGuard } from '../auth/guards/optional-jwt.guard'
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import { Auth } from '../rbac/decorators/auth.decorator'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { DataScopeService } from '../rbac/services/data-scope.service'
import {
  OrganizationsService,
  type ApplicationView,
  type OrganizationDetail,
  type OrganizationView,
} from './organizations.service'
import {
  ApplyOrganizationDto,
  CreateAnnouncementDto,
  QueryApplicationDto,
  QueryOrganizationDto,
  ReviewOrganizationDto,
} from './dto/organization.dto'

@ApiTags('organizations')
@Controller({ path: 'organizations', version: '1' })
@UseGuards(OptionalJwtGuard)
export class OrganizationsController {
  constructor(
    private readonly organizations: OrganizationsService,
    private readonly dataScope: DataScopeService,
  ) {}

  @Get()
  @ApiOperation({ summary: '组织列表（层级/地区/姓氏筛选）' })
  async list(@Query() query: QueryOrganizationDto): Promise<PagedResult<OrganizationView>> {
    return this.organizations.list(query)
  }

  @Get('tree')
  @ApiOperation({ summary: '组织层级树' })
  async tree(): Promise<OrganizationView[]> {
    return this.organizations.tree()
  }

  @Get(':id')
  @ApiOperation({ summary: '组织门户详情（成员、公告、下级组织）' })
  async detail(
    @Param('id') id: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<OrganizationDetail> {
    return this.organizations.detail(id, user?.id)
  }

  @Post('applications')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '提交组织入驻申请' })
  async apply(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ApplyOrganizationDto,
  ): Promise<ApplicationView> {
    return this.organizations.apply(user.id, dto)
  }

  @Get('applications/me')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '我的入驻申请' })
  async myApplications(@CurrentUser() user: AuthenticatedUser): Promise<ApplicationView[]> {
    return this.organizations.myApplications(user.id)
  }

  @Get('admin/applications')
  @UseGuards(PermissionsGuard)
  @Permissions('organization:review')
  @ApiOperation({ summary: '入驻申请审核列表（按地区数据范围过滤）' })
  async listApplications(
    @Query() query: QueryApplicationDto,
    @Auth() user: UserAuthorization,
  ): Promise<PagedResult<ApplicationView>> {
    const scope = this.dataScope.resolve(user, {
      region: { province: 'province', city: 'city', county: 'county' },
    })
    return this.organizations.listApplications(query, scope.where)
  }

  @Get('admin/applications/:id')
  @UseGuards(PermissionsGuard)
  @Permissions('organization:review')
  @ApiOperation({ summary: '入驻申请详情（含审核轨迹与审计日志）' })
  async applicationDetail(
    @Param('id') id: string,
    @Auth() user: UserAuthorization,
  ): Promise<AdminOrganizationApplicationDetail> {
    const scope = this.dataScope.resolve(user, {
      region: { province: 'province', city: 'city', county: 'county' },
    })
    return this.organizations.applicationDetail(id, scope.where)
  }

  @Post('admin/applications/:id/approve')
  @UseGuards(PermissionsGuard)
  @Permissions('organization:review')
  @HttpCode(200)
  @ApiOperation({ summary: '通过入驻申请（自动创建组织与负责人）' })
  async approve(
    @Param('id') id: string,
    @Auth() user: UserAuthorization,
  ): Promise<ApplicationView> {
    const scope = this.dataScope.resolve(user, {
      region: { province: 'province', city: 'city', county: 'county' },
    })
    return this.organizations.review(id, user.userId, true, undefined, scope.where)
  }

  @Post('admin/applications/:id/reject')
  @UseGuards(PermissionsGuard)
  @Permissions('organization:review')
  @HttpCode(200)
  @ApiOperation({ summary: '驳回入驻申请' })
  async reject(
    @Param('id') id: string,
    @Auth() user: UserAuthorization,
    @Body() dto: ReviewOrganizationDto,
  ): Promise<ApplicationView> {
    if (!dto.note?.trim()) throw new BadRequestException('驳回时必须填写原因')
    const scope = this.dataScope.resolve(user, {
      region: { province: 'province', city: 'city', county: 'county' },
    })
    return this.organizations.review(id, user.userId, false, dto.note.trim(), scope.where)
  }

  @Post(':id/announcements')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '发布组织公告（仅负责人）' })
  async createAnnouncement(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateAnnouncementDto,
  ): Promise<{ id: string }> {
    return this.organizations.createAnnouncement(id, user.id, dto)
  }

  @Post(':id/join')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '申请加入组织' })
  async join(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ id: string; status: string }> {
    return this.organizations.join(id, user.id)
  }
}
