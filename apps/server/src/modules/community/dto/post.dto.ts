import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator'
import { PostStatus, PostVisibility } from '@zqh/shared-types'

export class CreatePostDto {
  @ApiPropertyOptional({ description: '标题' })
  @IsOptional()
  @IsString()
  @MaxLength(256)
  title?: string

  @ApiProperty({ description: '正文内容' })
  @IsString()
  @MaxLength(20000)
  content!: string

  @ApiPropertyOptional({ description: '发布状态，默认草稿' })
  @IsOptional()
  @IsEnum(PostStatus)
  status?: PostStatus

  @ApiPropertyOptional({ description: '可见范围' })
  @IsOptional()
  @IsEnum(PostVisibility)
  visibility?: PostVisibility

  @ApiPropertyOptional({ description: '话题 ID' })
  @IsOptional()
  @IsUUID()
  topicId?: string

  @ApiPropertyOptional({ description: '地区省份' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  regionProvince?: string

  @ApiPropertyOptional({ description: '地区城市' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  regionCity?: string

  @ApiPropertyOptional({ description: '图片文件 ID 列表', type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  imageIds?: string[]
}

export class UpdatePostDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(256)
  title?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20000)
  content?: string

  @ApiPropertyOptional({ enum: PostStatus })
  @IsOptional()
  @IsEnum(PostStatus)
  status?: PostStatus

  @ApiPropertyOptional({ enum: PostVisibility })
  @IsOptional()
  @IsEnum(PostVisibility)
  visibility?: PostVisibility
}

export class QueryPostDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20

  @ApiPropertyOptional({ description: '筛选：latest/following/region/topic' })
  @IsOptional()
  @IsString()
  filter?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  keyword?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  topicId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  province?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  city?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  authorId?: string
}
