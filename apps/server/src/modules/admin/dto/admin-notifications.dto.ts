import { ApiPropertyOptional } from '@nestjs/swagger'
import { Transform } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator'
import { PaginationDto } from '../../../common/dto/pagination.dto'

const TYPES = ['SYSTEM', 'COMMENT', 'LIKE', 'AUDIT', 'EVENT', 'ORGANIZATION'] as const

export class AdminNotificationQueryDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  userId?: string

  @ApiPropertyOptional({ enum: TYPES })
  @IsOptional()
  @IsIn(TYPES)
  type?: string

  @ApiPropertyOptional({ description: 'true=已读，false=未读' })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true
    if (value === 'false' || value === false) return false
    return undefined
  })
  @IsBoolean()
  isRead?: boolean

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  relatedType?: string
}

export class CreateAdminNotificationDto {
  @IsUUID()
  userId!: string

  @IsIn(TYPES)
  type!: string

  @IsString()
  @MaxLength(256)
  title!: string

  @IsString()
  @MaxLength(10000)
  content!: string

  @IsOptional()
  @IsString()
  @MaxLength(64)
  relatedType?: string

  @IsOptional()
  @IsUUID()
  relatedId?: string
}

export class UpdateAdminNotificationDto {
  @IsOptional()
  @IsString()
  @MaxLength(256)
  title?: string

  @IsOptional()
  @IsString()
  @MaxLength(10000)
  content?: string
}

export class MarkAdminNotificationsReadDto {
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  ids!: string[]

  @IsBoolean()
  isRead!: boolean
}
