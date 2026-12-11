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
import type {
  AdminSurnameDetail,
  AdminSurnameView,
  CreateSurnameRequest,
  PagedResult,
  UpdateSurnameRequest,
} from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminSurnamesService } from './admin-surnames.service'
import { AdminSurnameQueryDto, CreateSurnameDto, UpdateSurnameDto } from './dto/admin-surnames.dto'

@ApiTags('admin-surnames')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminSurnamesController {
  constructor(private readonly surnames: AdminSurnamesService) {}

  @Get('surnames')
  @Permissions('surname:admin')
  @ApiOperation({ summary: '后台姓氏列表（需 surname:admin）' })
  async list(@Query() query: AdminSurnameQueryDto): Promise<PagedResult<AdminSurnameView>> {
    return this.surnames.list(query)
  }

  @Get('surnames/:id')
  @Permissions('surname:admin')
  @ApiOperation({ summary: '后台姓氏详情（需 surname:admin）' })
  async detail(@Param('id') id: string): Promise<AdminSurnameDetail> {
    return this.surnames.detail(id)
  }

  @Post('surnames')
  @Permissions('surname:manage')
  @ApiOperation({ summary: '新建姓氏（需 surname:manage，史料必须标注来源）' })
  async create(
    @Body() dto: CreateSurnameDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminSurnameDetail> {
    return this.surnames.create(dto as CreateSurnameRequest, auth)
  }

  @Put('surnames/:id')
  @Permissions('surname:manage')
  @ApiOperation({ summary: '编辑姓氏（需 surname:manage，史料必须标注来源）' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateSurnameDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminSurnameDetail> {
    return this.surnames.update(id, dto as UpdateSurnameRequest, auth)
  }

  @Delete('surnames/:id')
  @HttpCode(200)
  @Permissions('surname:manage')
  @ApiOperation({ summary: '软删除姓氏（需 surname:manage，已关联家族/组织不可删除）' })
  async remove(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<{ id: string }> {
    return this.surnames.remove(id, auth)
  }
}
