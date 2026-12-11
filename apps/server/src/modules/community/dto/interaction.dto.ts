import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator'
import {
  FavoriteTargetType,
  LikeTargetType,
  ReportReason,
  ReportTargetType,
} from '@zqh/shared-types'

export class LikeDto {
  @ApiProperty({ enum: LikeTargetType })
  @IsEnum(LikeTargetType)
  targetType!: LikeTargetType

  @ApiProperty()
  @IsUUID()
  targetId!: string
}

export class FavoriteDto {
  @ApiProperty({ enum: FavoriteTargetType })
  @IsEnum(FavoriteTargetType)
  targetType!: FavoriteTargetType

  @ApiProperty()
  @IsUUID()
  targetId!: string
}

export class CommentDto {
  @ApiProperty()
  @IsString()
  @MaxLength(5000)
  content!: string

  @ApiPropertyOptional({ description: '回复的评论 ID' })
  @IsOptional()
  @IsUUID()
  parentId?: string
}

export class ReportDto {
  @ApiProperty({ enum: ReportTargetType })
  @IsEnum(ReportTargetType)
  targetType!: ReportTargetType

  @ApiProperty()
  @IsUUID()
  targetId!: string

  @ApiProperty({ enum: ReportReason })
  @IsEnum(ReportReason)
  reason!: ReportReason

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string
}
