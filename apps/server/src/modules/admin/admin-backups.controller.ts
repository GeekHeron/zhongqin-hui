import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common'
import type { Response } from 'express'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import type { AdminBackupDetail, AdminBackupView, PagedResult } from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminBackupsService } from './admin-backups.service'
import { AdminBackupQueryDto, CreateAdminBackupDto } from './dto/admin-backups.dto'

@ApiTags('admin-backups')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminBackupsController {
  constructor(private readonly backups: AdminBackupsService) {}

  @Get('backups')
  @Permissions('backup:admin')
  @ApiOperation({ summary: '后台备份记录列表（需 backup:admin）' })
  async list(
    @Query() query: AdminBackupQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminBackupView>> {
    return this.backups.list(query, auth)
  }

  @Get('backups/:id')
  @Permissions('backup:admin')
  @ApiOperation({ summary: '后台备份记录详情（需 backup:admin）' })
  async detail(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminBackupDetail> {
    return this.backups.detail(id, auth)
  }

  @Post('backups')
  @Permissions('backup:manage')
  @ApiOperation({ summary: '创建真实数据库备份（需 backup:manage，pg_dump 落盘并计算校验和）' })
  async create(
    @Body() dto: CreateAdminBackupDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminBackupDetail> {
    return this.backups.create(dto, auth)
  }

  @Get('backups/:id/download')
  @Permissions('backup:manage')
  @ApiOperation({ summary: '下载备份 SQL 文件（需 backup:manage）' })
  async download(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
    @Res() response: Response,
  ): Promise<void> {
    const file = await this.backups.download(id, auth)
    response.download(file.filePath, file.fileName)
  }

  @Delete('backups/:id')
  @HttpCode(200)
  @Permissions('backup:manage')
  @ApiOperation({ summary: '删除备份记录与文件（需 backup:manage）' })
  async remove(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<{ id: string }> {
    return this.backups.remove(id, auth)
  }
}
