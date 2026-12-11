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
import type { AdminEnterpriseDetail, AdminEnterpriseView, PagedResult } from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminEnterprisesService } from './admin-enterprises.service'
import {
  AdminEnterpriseQueryDto,
  CreateAdminEnterpriseDto,
  UpdateAdminEnterpriseDto,
} from './dto/admin-enterprises.dto'

@ApiTags('admin-enterprises')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminEnterprisesController {
  constructor(private readonly enterprises: AdminEnterprisesService) {}

  @Get('enterprises')
  @Permissions('enterprise:view')
  @ApiOperation({ summary: '后台企业列表（需 enterprise:view，按地区数据范围过滤）' })
  async list(
    @Query() query: AdminEnterpriseQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminEnterpriseView>> {
    return this.enterprises.list(query, auth)
  }

  @Get('enterprises/:id')
  @Permissions('enterprise:view')
  @ApiOperation({ summary: '后台企业详情（需 enterprise:view）' })
  async detail(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminEnterpriseDetail> {
    return this.enterprises.detail(id, auth)
  }

  @Post('enterprises')
  @Permissions('enterprise:manage')
  @ApiOperation({ summary: '后台新建企业（需 enterprise:manage，强制商业属性）' })
  async create(
    @Body() dto: CreateAdminEnterpriseDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminEnterpriseDetail> {
    return this.enterprises.create(dto, auth)
  }

  @Put('enterprises/:id')
  @Permissions('enterprise:manage')
  @ApiOperation({ summary: '后台编辑企业（需 enterprise:manage）' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateAdminEnterpriseDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminEnterpriseDetail> {
    return this.enterprises.update(id, dto, auth)
  }

  @Delete('enterprises/:id')
  @HttpCode(200)
  @Permissions('enterprise:manage')
  @ApiOperation({ summary: '后台软删除企业（需 enterprise:manage）' })
  async remove(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<{ id: string }> {
    return this.enterprises.remove(id, auth)
  }
}
