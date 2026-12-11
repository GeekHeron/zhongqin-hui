import { ApiPropertyOptional } from '@nestjs/swagger'
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator'
import { PaginationDto } from '../../../common/dto/pagination.dto'

const CHARITY_STATUSES = ['DRAFT', 'PENDING', 'PUBLISHED', 'CLOSED'] as const
const CHARITY_CATEGORIES = ['EDUCATION', 'ELDERLY', 'POOR_RELIEF', 'OTHER'] as const

export class AdminCharityProjectQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: CHARITY_STATUSES })
  @IsOptional()
  @IsIn(CHARITY_STATUSES)
  status?: string

  @ApiPropertyOptional({ enum: CHARITY_CATEGORIES })
  @IsOptional()
  @IsIn(CHARITY_CATEGORIES)
  category?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  partnerOrgId?: string
}

export class CreateAdminCharityProjectDto {
  @IsString()
  @MaxLength(256)
  title!: string

  @IsIn(CHARITY_CATEGORIES)
  category!: string

  @IsString()
  @MaxLength(128)
  organizer!: string

  @IsOptional()
  @IsUUID()
  partnerOrgId?: string

  @IsOptional()
  @IsString()
  @MaxLength(256)
  targetGroup?: string

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  goalDescription?: string

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  progressDescription?: string

  @IsOptional()
  @IsIn(['DRAFT', 'PENDING'])
  status?: string
}

export class UpdateAdminCharityProjectDto {
  @IsOptional()
  @IsString()
  @MaxLength(256)
  title?: string

  @IsOptional()
  @IsIn(CHARITY_CATEGORIES)
  category?: string

  @IsOptional()
  @IsString()
  @MaxLength(128)
  organizer?: string

  @IsOptional()
  @IsUUID()
  partnerOrgId?: string

  @IsOptional()
  @IsString()
  @MaxLength(256)
  targetGroup?: string

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  goalDescription?: string

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  progressDescription?: string
}

export class ReviewCharityProjectDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string
}

export class CreateAdminCharityUpdateDto {
  @IsString()
  @MaxLength(256)
  title!: string

  @IsString()
  @MaxLength(4000)
  content!: string

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  progressPercent?: number
}
