import { ApiPropertyOptional } from '@nestjs/swagger'
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator'
import { PaginationDto } from '../../../common/dto/pagination.dto'

const COMMENT_STATUSES = ['PENDING', 'PUBLISHED', 'HIDDEN', 'DELETED'] as const

export class AdminCommentQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: COMMENT_STATUSES })
  @IsOptional()
  @IsIn(COMMENT_STATUSES)
  status?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  postId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  userId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  topicId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  province?: string
}
