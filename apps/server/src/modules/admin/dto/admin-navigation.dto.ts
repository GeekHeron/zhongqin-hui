import { ApiPropertyOptional } from '@nestjs/swagger'
import {
  IsBoolean,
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

const POSITIONS = ['HEADER', 'FOOTER'] as const
const STATUSES = ['ACTIVE', 'INACTIVE'] as const

export class AdminNavigationQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: POSITIONS })
  @IsOptional()
  @IsIn(POSITIONS)
  position?: string

  @ApiPropertyOptional({ enum: STATUSES })
  @IsOptional()
  @IsIn(STATUSES)
  status?: string
}

export class CreateAdminNavigationDto {
  @IsString()
  @MaxLength(64)
  title!: string

  @IsString()
  @MaxLength(256)
  url!: string

  @IsOptional()
  @IsUUID()
  parentId?: string

  @IsIn(POSITIONS)
  position!: string

  @IsOptional()
  @IsBoolean()
  isExternal?: boolean

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9999)
  sortOrder?: number

  @IsOptional()
  @IsIn(STATUSES)
  status?: string
}

export class UpdateAdminNavigationDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  title?: string

  @IsOptional()
  @IsString()
  @MaxLength(256)
  url?: string

  @IsOptional()
  @IsUUID()
  parentId?: string | null

  @IsOptional()
  @IsIn(POSITIONS)
  position?: string

  @IsOptional()
  @IsBoolean()
  isExternal?: boolean

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9999)
  sortOrder?: number

  @IsOptional()
  @IsIn(STATUSES)
  status?: string
}
