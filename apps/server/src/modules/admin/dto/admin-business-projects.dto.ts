import { ApiPropertyOptional } from '@nestjs/swagger'
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator'
import { PaginationDto } from '../../../common/dto/pagination.dto'

const BUSINESS_STATUSES = ['DRAFT', 'PENDING', 'PUBLISHED', 'CLOSED', 'REJECTED'] as const
const PROJECT_TYPES = ['COOPERATION', 'INVESTMENT', 'SUPPLY', 'OTHER'] as const
const EDITABLE_STATUSES = ['DRAFT', 'PENDING', 'CLOSED', 'REJECTED'] as const

export class AdminBusinessProjectQueryDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  enterpriseId?: string

  @ApiPropertyOptional({ enum: BUSINESS_STATUSES })
  @IsOptional()
  @IsIn(BUSINESS_STATUSES)
  status?: string

  @ApiPropertyOptional({ enum: PROJECT_TYPES })
  @IsOptional()
  @IsIn(PROJECT_TYPES)
  projectType?: string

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

export class CreateAdminBusinessProjectDto {
  @IsUUID()
  enterpriseId!: string

  @IsString()
  @MaxLength(256)
  title!: string

  @IsIn(PROJECT_TYPES)
  projectType!: string

  @IsOptional()
  @IsString()
  @MaxLength(256)
  region?: string

  @IsOptional()
  @IsString()
  @MaxLength(128)
  budget?: string

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string

  @IsOptional()
  @IsIn(['DRAFT', 'PENDING'])
  status?: string
}

export class UpdateAdminBusinessProjectDto {
  @IsOptional()
  @IsString()
  @MaxLength(256)
  title?: string

  @IsOptional()
  @IsIn(PROJECT_TYPES)
  projectType?: string

  @IsOptional()
  @IsString()
  @MaxLength(256)
  region?: string

  @IsOptional()
  @IsString()
  @MaxLength(128)
  budget?: string

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string

  @IsOptional()
  @IsIn(EDITABLE_STATUSES)
  status?: string
}

export class ReviewBusinessProjectDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string
}
