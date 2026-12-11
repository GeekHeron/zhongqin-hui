import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator'
import { BusinessProjectType, JobType, ReviewStatus } from '@zqh/shared-types'

export class ApplyEnterpriseDto {
  @ApiProperty({ description: '企业名称' })
  @IsString()
  @MaxLength(128)
  companyName!: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  categoryId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(256)
  licenseNo?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(32)
  contactPhone?: string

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
  @MaxLength(5000)
  description?: string
}

/** 审核通过时把申请资料转为正式企业；isCommercial 强制为 true。 */
export class ApproveEnterpriseDto {
  @ApiPropertyOptional({ description: '企业简介' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  introduction?: string

  @ApiPropertyOptional({ description: '联系人' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  contactName?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(256)
  website?: string

  @ApiProperty({ description: '商业推广属性，默认 true', default: true })
  @IsBoolean()
  isCommercial = true
}

export class ReviewEnterpriseDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string
}

export class CreateJobDto {
  @ApiProperty()
  @IsString()
  @MaxLength(128)
  title!: string

  @ApiProperty({ enum: JobType })
  @IsEnum(JobType)
  jobType!: JobType

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(256)
  location?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  salaryMin?: number

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  salaryMax?: number

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  requirement?: string
}

export class CreateProjectDto {
  @ApiProperty()
  @IsString()
  @MaxLength(256)
  title!: string

  @ApiProperty({ enum: BusinessProjectType })
  @IsEnum(BusinessProjectType)
  projectType!: BusinessProjectType

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(256)
  region?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  budget?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string
}

export class QueryEnterpriseDto {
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

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  categoryId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  province?: string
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

  @ApiPropertyOptional({ description: '关键词：企业名称 / 申请人' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  keyword?: string
}
