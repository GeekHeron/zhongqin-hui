import { ApiPropertyOptional } from '@nestjs/swagger'
import { IsIn, IsOptional } from 'class-validator'
import { PaginationDto } from '../../../common/dto/pagination.dto'

export class QueryVerificationsDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(['PENDING', 'APPROVED', 'REJECTED'])
  reviewStatus?: string
}
