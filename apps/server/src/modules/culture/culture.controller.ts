import { Controller, Get, Param, Query } from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import type { PagedResult } from '@zqh/shared-types'
import {
  CultureService,
  type ArticleCategoryView,
  type ArticleDetail,
  type ArticleView,
} from './culture.service'
import { QueryArticleDto } from './dto/article.dto'

@ApiTags('culture')
@Controller({ path: 'culture', version: '1' })
export class CultureController {
  constructor(private readonly culture: CultureService) {}

  @Get('categories')
  @ApiOperation({ summary: '文化文章分类' })
  async categories(): Promise<ArticleCategoryView[]> {
    return this.culture.categories()
  }

  @Get()
  @ApiOperation({ summary: '文化文章列表（分类/关键词筛选）' })
  async list(@Query() query: QueryArticleDto): Promise<PagedResult<ArticleView>> {
    return this.culture.list(query)
  }

  @Get(':id')
  @ApiOperation({ summary: '文章详情（来源标注、待核实状态）' })
  async detail(@Param('id') id: string): Promise<ArticleDetail> {
    return this.culture.detail(id)
  }
}
