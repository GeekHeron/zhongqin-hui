import { ApiPropertyOptional } from '@nestjs/swagger'
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator'
import { PaginationDto } from '../../../common/dto/pagination.dto'

const STATUSES = ['ACTIVE', 'INACTIVE'] as const

export class AdminFriendLinkQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: STATUSES })
  @IsOptional()
  @IsIn(STATUSES)
  status?: string
}

export class CreateAdminFriendLinkDto {
  @IsString()
  @MaxLength(128)
  name!: string

  @IsString()
  @MaxLength(256)
  url!: string

  @IsOptional()
  @IsUUID()
  logoFileId?: string

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9999)
  sortOrder?: number

  @IsOptional()
  @IsIn(STATUSES)
  status?: string
}

export class UpdateAdminFriendLinkDto {
  @IsOptional()
  @IsString()
  @MaxLength(128)
  name?: string

  @IsOptional()
  @IsString()
  @MaxLength(256)
  url?: string

  @IsOptional()
  @IsUUID()
  logoFileId?: string | null

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9999)
  sortOrder?: number

  @IsOptional()
  @IsIn(STATUSES)
  status?: string
}
