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
  AdminGenealogyPersonDetail,
  AdminGenealogyPersonView,
  PagedResult,
} from '@zqh/shared-types'
import { Auth } from '../rbac/decorators/auth.decorator'
import { Permissions } from '../rbac/decorators/permissions.decorator'
import { PermissionsGuard } from '../rbac/guards/permissions.guard'
import type { UserAuthorization } from '../rbac/services/permission.service'
import { AdminGenealogyPersonsService } from './admin-genealogy-persons.service'
import {
  AdminPersonQueryDto,
  CreateAdminPersonDto,
  UpdateAdminPersonDto,
} from './dto/admin-genealogy-persons.dto'

@ApiTags('admin-genealogy-persons')
@Controller({ path: 'admin', version: '1' })
@UseGuards(PermissionsGuard)
export class AdminGenealogyPersonsController {
  constructor(private readonly persons: AdminGenealogyPersonsService) {}

  @Get('genealogy-persons')
  @Permissions('genealogy:view')
  @ApiOperation({ summary: '后台族谱人物列表（需 genealogy:view，按数据范围过滤）' })
  async list(
    @Query() query: AdminPersonQueryDto,
    @Auth() auth: UserAuthorization,
  ): Promise<PagedResult<AdminGenealogyPersonView>> {
    return this.persons.list(query, auth)
  }

  @Get('genealogy-persons/:id')
  @Permissions('genealogy:view')
  @ApiOperation({ summary: '后台族谱人物详情（需 genealogy:view）' })
  async detail(
    @Param('id') id: string,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminGenealogyPersonDetail> {
    return this.persons.detail(id, auth)
  }

  @Post('genealogy-persons')
  @Permissions('genealogy:manage')
  @ApiOperation({ summary: '后台新建族谱人物（需 genealogy:manage）' })
  async create(
    @Body() dto: CreateAdminPersonDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminGenealogyPersonDetail> {
    return this.persons.create(dto, auth)
  }

  @Put('genealogy-persons/:id')
  @Permissions('genealogy:manage')
  @ApiOperation({ summary: '后台编辑族谱人物（需 genealogy:manage）' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateAdminPersonDto,
    @Auth() auth: UserAuthorization,
  ): Promise<AdminGenealogyPersonDetail> {
    return this.persons.update(id, dto, auth)
  }

  @Delete('genealogy-persons/:id')
  @HttpCode(200)
  @Permissions('genealogy:manage')
  @ApiOperation({ summary: '后台软删除族谱人物（需 genealogy:manage）' })
  async remove(@Param('id') id: string, @Auth() auth: UserAuthorization): Promise<{ id: string }> {
    return this.persons.remove(id, auth)
  }
}
