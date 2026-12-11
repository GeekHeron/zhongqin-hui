import { ApiPropertyOptional } from '@nestjs/swagger'
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator'
import { PaginationDto } from '../../../common/dto/pagination.dto'

const EVENT_CATEGORIES = ['REUNION', 'CULTURE', 'CHARITY', 'BUSINESS', 'OTHER'] as const
const EVENT_STATUSES = [
  'DRAFT',
  'PENDING',
  'PUBLISHED',
  'ONGOING',
  'FINISHED',
  'CANCELLED',
  'REJECTED',
] as const

export class AdminEventQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: EVENT_STATUSES })
  @IsOptional()
  @IsIn(EVENT_STATUSES)
  status?: string

  @ApiPropertyOptional({ enum: EVENT_CATEGORIES })
  @IsOptional()
  @IsIn(EVENT_CATEGORIES)
  category?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  organizerId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  clanId?: string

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

export class CreateAdminEventDto {
  @IsString()
  @MaxLength(256)
  title!: string

  @IsIn(EVENT_CATEGORIES)
  category!: string

  @IsOptional()
  @IsUUID()
  organizerId?: string

  @IsOptional()
  @IsUUID()
  clanId?: string

  @IsDateString()
  startAt!: string

  @IsDateString()
  endAt!: string

  @IsString()
  @MaxLength(256)
  location!: string

  @IsOptional()
  @IsString()
  @MaxLength(64)
  province?: string

  @IsOptional()
  @IsString()
  @MaxLength(64)
  city?: string

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100000)
  maxAttendees?: number

  @IsOptional()
  @IsDateString()
  registrationDeadline?: string

  @IsOptional()
  @IsIn(['DRAFT', 'PENDING'])
  status?: string
}

export class UpdateAdminEventDto {
  @IsOptional()
  @IsString()
  @MaxLength(256)
  title?: string

  @IsOptional()
  @IsIn(EVENT_CATEGORIES)
  category?: string

  @IsOptional()
  @IsUUID()
  organizerId?: string

  @IsOptional()
  @IsUUID()
  clanId?: string

  @IsOptional()
  @IsDateString()
  startAt?: string

  @IsOptional()
  @IsDateString()
  endAt?: string

  @IsOptional()
  @IsString()
  @MaxLength(256)
  location?: string

  @IsOptional()
  @IsString()
  @MaxLength(64)
  province?: string

  @IsOptional()
  @IsString()
  @MaxLength(64)
  city?: string

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100000)
  maxAttendees?: number

  @IsOptional()
  @IsDateString()
  registrationDeadline?: string
}

export class ReviewAdminEventDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string
}
