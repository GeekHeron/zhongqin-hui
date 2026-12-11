import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator'
import { OrgType, ReviewStatus } from '@zqh/shared-types'

export class ApplyOrganizationDto {
  @ApiProperty({ description: '拟入驻名称' })
  @IsString()
  @MaxLength(128)
  desiredName!: string

  @ApiProperty({ enum: OrgType })
  @IsEnum(OrgType)
  orgType!: OrgType

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  parentId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  surnameId?: string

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

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  county?: string

  @ApiPropertyOptional({ description: '负责人姓名' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  leaderName?: string

  @ApiPropertyOptional({ description: '联系电话（哈希存储）' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  contactPhone?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string
}

export class ReviewOrganizationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string
}

export class CreateAnnouncementDto {
  @ApiProperty()
  @IsString()
  @MaxLength(256)
  title!: string

  @ApiProperty()
  @IsString()
  @MaxLength(10000)
  content!: string
}

export class QueryOrganizationDto {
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

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  keyword?: string

  @ApiPropertyOptional({ enum: OrgType })
  @IsOptional()
  @IsEnum(OrgType)
  orgType?: OrgType

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  province?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  surnameId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  parentId?: string
}

export class QueryApplicationDto {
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

  @ApiPropertyOptional({ enum: ReviewStatus })
  @IsOptional()
  @IsEnum(ReviewStatus)
  reviewStatus?: ReviewStatus

  @ApiPropertyOptional({ description: '关键词：拟入驻名称 / 申请人 / 负责人' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  keyword?: string
}
