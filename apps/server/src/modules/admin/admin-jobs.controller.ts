import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import type { AdminJobDetail, AdminJobView, PagedResult } from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminJobsService } from './admin-jobs.service'
import { AdminJobQueryDto, ReviewJobDto } from './dto/admin-jobs.dto'

@ApiTags('admin-jobs')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminJobsController {
  constructor(private readonly jobs: AdminJobsService) {}

  @Get('jobs')
  @Permissions('job:view')
  @ApiOperation({ summary: '后台招聘列表（需 job:view，按企业地区过滤）' })
  async list(
    @Query() query: AdminJobQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminJobView>> {
    return this.jobs.list(query, auth)
  }

  @Get('jobs/:id')
  @Permissions('job:view')
  @ApiOperation({ summary: '后台招聘详情（需 job:view）' })
  async detail(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<AdminJobDetail> {
    return this.jobs.detail(id, auth)
  }

  @Post('jobs/:id/approve')
  @HttpCode(200)
  @Permissions('job:review')
  @ApiOperation({ summary: '审核通过招聘（需 job:review）' })
  async approve(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<AdminJobDetail> {
    return this.jobs.approve(id, auth)
  }

  @Post('jobs/:id/reject')
  @HttpCode(200)
  @Permissions('job:review')
  @ApiOperation({ summary: '驳回招聘（需 job:review，原因必填）' })
  async reject(
    @Param('id') id: string,
    @Body() dto: ReviewJobDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminJobDetail> {
    if (!dto.note?.trim()) throw new BadRequestException('驳回时必须填写原因')
    return this.jobs.reject(id, { note: dto.note.trim() }, auth)
  }

  @Post('jobs/:id/close')
  @HttpCode(200)
  @Permissions('job:review')
  @ApiOperation({ summary: '关闭已发布招聘（需 job:review）' })
  async close(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<AdminJobDetail> {
    return this.jobs.close(id, auth)
  }

  @Delete('jobs/:id')
  @HttpCode(200)
  @Permissions('job:review')
  @ApiOperation({ summary: '软删除招聘（需 job:review）' })
  async remove(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<{ id: string }> {
    return this.jobs.remove(id, auth)
  }
}
