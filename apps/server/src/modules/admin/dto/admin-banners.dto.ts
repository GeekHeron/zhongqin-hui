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

const POSITIONS = ['HOME_HERO', 'HOME_SIDE', 'OTHER'] as const
const STATUSES = ['ACTIVE', 'INACTIVE'] as const

export class AdminBannerQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: POSITIONS })
  @IsOptional()
  @IsIn(POSITIONS)
  position?: string

  @ApiPropertyOptional({ enum: STATUSES })
  @IsOptional()
  @IsIn(STATUSES)
  status?: string
}

export class CreateAdminBannerDto {
  @IsString()
  @MaxLength(128)
  title!: string

  @IsUUID()
  imageFileId!: string

  @IsOptional()
  @IsString()
  @MaxLength(512)
  linkUrl?: string

  @IsIn(POSITIONS)
  position!: string

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9999)
  sortOrder?: number

  @IsOptional()
  @IsDateString()
  startAt?: string

  @IsOptional()
  @IsDateString()
  endAt?: string

  @IsOptional()
  @IsIn(STATUSES)
  status?: string
}

export class UpdateAdminBannerDto {
  @IsOptional()
  @IsString()
  @MaxLength(128)
  title?: string

  @IsOptional()
  @IsUUID()
  imageFileId?: string

  @IsOptional()
  @IsString()
  @MaxLength(512)
  linkUrl?: string

  @IsOptional()
  @IsIn(POSITIONS)
  position?: string

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9999)
  sortOrder?: number

  @IsOptional()
  @IsDateString()
  startAt?: string

  @IsOptional()
  @IsDateString()
  endAt?: string

  @IsOptional()
  @IsIn(STATUSES)
  status?: string
}
