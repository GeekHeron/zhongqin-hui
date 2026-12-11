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
import type { AdminReportDetail, AdminReportView, PagedResult } from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminReportsService } from './admin-reports.service'
import { AdminReportQueryDto, HandleAdminReportDto } from './dto/admin-reports.dto'

@ApiTags('admin-reports')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminReportsController {
  constructor(private readonly reports: AdminReportsService) {}

  @Get('reports')
  @Permissions('report:admin')
  @ApiOperation({ summary: '后台举报列表（需 report:admin，按目标范围/本人过滤）' })
  async list(
    @Query() query: AdminReportQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminReportView>> {
    return this.reports.list(query, auth)
  }

  @Get('reports/:id')
  @Permissions('report:admin')
  @ApiOperation({ summary: '后台举报详情（需 report:admin）' })
  async detail(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminReportDetail> {
    return this.reports.detail(id, auth)
  }

  @Post('reports/:id/handle')
  @HttpCode(200)
  @Permissions('report:handle')
  @ApiOperation({ summary: '受理/办结/驳回举报（需 report:handle，结论必填说明）' })
  async handle(
    @Param('id') id: string,
    @Body() dto: HandleAdminReportDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminReportDetail> {
    if (dto.status !== 'PROCESSING' && !dto.note?.trim()) {
      throw new BadRequestException('办结或驳回举报必须填写处理说明')
    }
    return this.reports.handle(id, dto, auth)
  }
}
