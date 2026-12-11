import { ApiPropertyOptional } from '@nestjs/swagger'
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator'
import { PaginationDto } from '../../../common/dto/pagination.dto'

const REPORT_STATUSES = ['PENDING', 'PROCESSING', 'RESOLVED', 'REJECTED'] as const
const TARGET_TYPES = ['POST', 'COMMENT', 'USER', 'ENTERPRISE', 'ARTICLE'] as const
const REASONS = ['SPAM', 'PORNOGRAPHY', 'VIOLENCE', 'PRIVACY', 'FRAUD', 'OTHER'] as const

export class AdminReportQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: REPORT_STATUSES })
  @IsOptional()
  @IsIn(REPORT_STATUSES)
  status?: string

  @ApiPropertyOptional({ enum: TARGET_TYPES })
  @IsOptional()
  @IsIn(TARGET_TYPES)
  targetType?: string

  @ApiPropertyOptional({ enum: REASONS })
  @IsOptional()
  @IsIn(REASONS)
  reason?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  reporterId?: string
}

export class HandleAdminReportDto {
  @IsIn(['PROCESSING', 'RESOLVED', 'REJECTED'])
  status!: string

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string
}
