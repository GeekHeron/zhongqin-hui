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
import type { PagedResult, VerificationRecordsView } from '@zqh/shared-types'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { Auth } from '../rbac/decorators/auth.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import { DataScopeService } from '../rbac/services/data-scope.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { QueryVerificationsDto } from './dto/query-verifications.dto'
import { VerificationsService, type VerificationView } from './verifications.service'
import { ApplyVerificationDto } from './dto/apply-verification.dto'
import { ReviewVerificationDto } from './dto/review-verification.dto'

@ApiTags('verifications')
@Controller({ path: 'member-verifications', version: '1' })
export class VerificationsController {
  constructor(
    private readonly verifications: VerificationsService,
    private readonly dataScope: DataScopeService,
  ) {}
  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '提交宗亲认证申请' })
  async apply(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ApplyVerificationDto,
  ): Promise<VerificationView> {
    return this.verifications.apply(user.id, dto)
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '查看我的认证申请状态' })
  async mine(@CurrentUser() user: AuthenticatedUser): Promise<VerificationView | null> {
    return this.verifications.mine(user.id)
  }

  @Get()
  @UseGuards(PermissionsGuard)
  @Permissions('verification:review')
  @ApiOperation({ summary: '认证申请列表（需审核权限，按数据范围过滤）' })
  async list(
    @Query() query: QueryVerificationsDto,
    @Auth() user: UserAuthorization,
  ): Promise<PagedResult<VerificationView>> {
    const scope = this.dataScope.resolve(user, {
      region: { province: 'province', city: 'city', county: 'county' },
      userId: 'userId',
    })
    return this.verifications.list(
      {
        page: query.page ?? 1,
        pageSize: query.pageSize ?? 20,
        keyword: query.keyword,
        reviewStatus: query.reviewStatus,
      },
      scope.where,
    )
  }

  @Get(':id/records')
  @UseGuards(PermissionsGuard)
  @Permissions('verification:review')
  @ApiOperation({ summary: '认证审核轨迹与审计日志（需审核权限，按数据范围过滤）' })
  async records(
    @Param('id') id: string,
    @Auth() user: UserAuthorization,
  ): Promise<VerificationRecordsView> {
    const scope = this.dataScope.resolve(user, {
      region: { province: 'province', city: 'city', county: 'county' },
      userId: 'userId',
    })
    return this.verifications.records(id, scope.where)
  }

  @Post(':id/approve')
  @HttpCode(200)
  @UseGuards(PermissionsGuard)
  @Permissions('verification:review')
  @ApiOperation({ summary: '通过认证申请（仅可操作范围内的申请）' })
  async approve(
    @Param('id') id: string,
    @Auth() user: UserAuthorization,
  ): Promise<VerificationView> {
    const scope = this.dataScope.resolve(user, {
      region: { province: 'province', city: 'city', county: 'county' },
      userId: 'userId',
    })
    return this.verifications.review(id, user.userId, true, undefined, scope.where)
  }

  @Post(':id/reject')
  @HttpCode(200)
  @UseGuards(PermissionsGuard)
  @Permissions('verification:review')
  @ApiOperation({ summary: '驳回认证申请（仅可操作范围内的申请）' })
  async reject(
    @Param('id') id: string,
    @Auth() user: UserAuthorization,
    @Body() dto: ReviewVerificationDto,
  ): Promise<VerificationView> {
    if (!dto.note) throw new BadRequestException('驳回时必须填写原因')
    const scope = this.dataScope.resolve(user, {
      region: { province: 'province', city: 'city', county: 'county' },
      userId: 'userId',
    })
    return this.verifications.review(id, user.userId, false, dto.note, scope.where)
  }
}
