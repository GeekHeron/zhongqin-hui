import { ApiPropertyOptional } from '@nestjs/swagger'
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator'
import { PaginationDto } from '../../../common/dto/pagination.dto'

const JOB_STATUSES = ['DRAFT', 'PENDING', 'PUBLISHED', 'CLOSED', 'REJECTED'] as const
const JOB_TYPES = ['FULL_TIME', 'PART_TIME', 'INTERN', 'OTHER'] as const

export class AdminJobQueryDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  enterpriseId?: string

  @ApiPropertyOptional({ enum: JOB_STATUSES })
  @IsOptional()
  @IsIn(JOB_STATUSES)
  status?: string

  @ApiPropertyOptional({ enum: JOB_TYPES })
  @IsOptional()
  @IsIn(JOB_TYPES)
  jobType?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  province?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  city?: string
}

export class ReviewJobDto {
  @ApiPropertyOptional({ description: '审核意见（驳回时必填）' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string
}
