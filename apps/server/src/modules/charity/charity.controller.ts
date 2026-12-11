import { Controller, Get, Param, Query } from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import type { PagedResult } from '@zqh/shared-types'
import {
  CHARITY_DISCLAIMER,
  CharityService,
  type CharityProjectDetail,
  type CharityProjectView,
} from './charity.service'
import { QueryCharityDto } from './dto/charity.dto'

@ApiTags('charity')
@Controller({ path: 'charity', version: '1' })
export class CharityController {
  constructor(private readonly charity: CharityService) {}

  @Get('disclaimer')
  @ApiOperation({ summary: '公益合规声明（常驻展示，不提供募捐入口）' })
  disclaimer(): { disclaimer: string; donationEnabled: false } {
    return { disclaimer: CHARITY_DISCLAIMER, donationEnabled: false }
  }

  @Get()
  @ApiOperation({ summary: '公益项目列表（助学/敬老/困难帮扶）' })
  async list(@Query() query: QueryCharityDto): Promise<PagedResult<CharityProjectView>> {
    return this.charity.list(query)
  }

  @Get(':id')
  @ApiOperation({ summary: '公益项目详情与进展' })
  async detail(@Param('id') id: string): Promise<CharityProjectDetail> {
    return this.charity.detail(id)
  }
}
