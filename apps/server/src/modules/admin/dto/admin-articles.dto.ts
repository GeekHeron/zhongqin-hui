import { ApiPropertyOptional } from '@nestjs/swagger'
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator'
import { PaginationDto } from '../../../common/dto/pagination.dto'

const ARTICLE_STATUSES = ['DRAFT', 'PENDING', 'PUBLISHED', 'HIDDEN', 'REJECTED'] as const
const VERIFICATION_STATUSES = ['UNVERIFIED', 'VERIFIED'] as const

export class AdminArticleQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: ARTICLE_STATUSES })
  @IsOptional()
  @IsIn(ARTICLE_STATUSES)
  status?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  categoryId?: string

  @ApiPropertyOptional({ description: '分类 slug，如 culture / news' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  categorySlug?: string

  @ApiPropertyOptional({ enum: VERIFICATION_STATUSES })
  @IsOptional()
  @IsIn(VERIFICATION_STATUSES)
  verificationStatus?: string
}

export class CreateAdminArticleDto {
  @IsString()
  @MaxLength(256)
  title!: string

  @IsString()
  @MaxLength(50000)
  content!: string

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  summary?: string

  @IsOptional()
  @IsUUID()
  categoryId?: string

  @IsOptional()
  @IsUUID()
  authorId?: string

  @IsOptional()
  @IsString()
  @MaxLength(512)
  source?: string

  @IsOptional()
  @IsIn(VERIFICATION_STATUSES)
  verificationStatus?: string

  @IsOptional()
  @IsIn(['DRAFT', 'PENDING'])
  status?: string
}

export class UpdateAdminArticleDto {
  @IsOptional()
  @IsString()
  @MaxLength(256)
  title?: string

  @IsOptional()
  @IsString()
  @MaxLength(50000)
  content?: string

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  summary?: string

  @IsOptional()
  @IsString()
  @MaxLength(512)
  source?: string

  @IsOptional()
  @IsIn(VERIFICATION_STATUSES)
  verificationStatus?: string
}

export class ReviewAdminArticleDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string
}
