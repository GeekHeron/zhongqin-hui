import { ApiPropertyOptional } from '@nestjs/swagger'
import { IsOptional, IsString, Matches } from 'class-validator'
import { PaginationDto } from '../../../common/dto/pagination.dto'

export class QuerySurnamesDto extends PaginationDto {
  @ApiPropertyOptional({ description: '拼音首字母' })
  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z]?$/, { message: '字母筛选必须是单个字母' })
  letter?: string
}
