import { Controller, Get, Param, Query } from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import type { PagedResult } from '@zqh/shared-types'
import { QuerySurnamesDto } from './dto/query-surnames.dto'
import {
  SurnamesService,
  type SurnameCategory,
  type SurnameDetail,
  type SurnameView,
} from './surnames.service'

@ApiTags('surnames')
@Controller({ path: 'surnames', version: '1' })
export class SurnamesController {
  constructor(private readonly surnames: SurnamesService) {}

  @Get()
  @ApiOperation({ summary: '姓氏列表（搜索、字母筛选、分页；仅基础信息）' })
  async list(@Query() query: QuerySurnamesDto): Promise<PagedResult<SurnameView>> {
    return this.surnames.list({
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 20,
      keyword: query.keyword,
      letter: query.letter,
    })
  }

  @Get('categories')
  @ApiOperation({ summary: '姓氏拼音首字母分类统计' })
  async categories(): Promise<SurnameCategory[]> {
    return this.surnames.categories()
  }

  @Get(':id')
  @ApiOperation({ summary: '姓氏详情（无来源的史料标注待核实；含相关家族与组织）' })
  async detail(@Param('id') id: string): Promise<SurnameDetail> {
    return this.surnames.detail(id)
  }
}
