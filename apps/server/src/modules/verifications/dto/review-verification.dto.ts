import { ApiPropertyOptional } from '@nestjs/swagger'
import { IsOptional, IsString, MaxLength } from 'class-validator'

export class ReviewVerificationDto {
  @ApiPropertyOptional({ description: '审核备注（驳回时必填）' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string
}
