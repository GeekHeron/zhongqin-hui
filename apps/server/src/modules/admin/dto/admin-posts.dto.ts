import { ApiPropertyOptional } from '@nestjs/swagger'
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator'
import { PaginationDto } from '../../../common/dto/pagination.dto'

const POST_STATUSES = ['DRAFT', 'PENDING', 'PUBLISHED', 'REJECTED', 'HIDDEN', 'DELETED'] as const
const VISIBILITIES = ['PUBLIC', 'MEMBERS', 'PRIVATE'] as const

export class AdminPostQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: POST_STATUSES })
  @IsOptional()
  @IsIn(POST_STATUSES)
  status?: string

  @ApiPropertyOptional({ enum: VISIBILITIES })
  @IsOptional()
  @IsIn(VISIBILITIES)
  visibility?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  topicId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  clanId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  organizationId?: string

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

export class UpdateAdminPostDto {
  @IsOptional()
  @IsString()
  @MaxLength(256)
  title?: string

  @IsOptional()
  @IsString()
  @MaxLength(20000)
  content?: string

  @IsOptional()
  @IsIn(VISIBILITIES)
  visibility?: string

  @IsOptional()
  @IsUUID()
  topicId?: string

  @IsOptional()
  @IsString()
  @MaxLength(64)
  regionProvince?: string

  @IsOptional()
  @IsString()
  @MaxLength(64)
  regionCity?: string
}

export class ReviewAdminPostDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string
}
