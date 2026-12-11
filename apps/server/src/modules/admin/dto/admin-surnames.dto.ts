import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator'
import { PaginationDto } from '../../../common/dto/pagination.dto'

const VERIFICATION_STATUSES = ['VERIFIED', 'PENDING', 'UNVERIFIED'] as const
const COMMON_STATUSES = ['ACTIVE', 'INACTIVE'] as const

export class AdminSurnameQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: VERIFICATION_STATUSES })
  @IsOptional()
  @IsIn(VERIFICATION_STATUSES)
  verificationStatus?: string

  @ApiPropertyOptional({ enum: COMMON_STATUSES })
  @IsOptional()
  @IsIn(COMMON_STATUSES)
  status?: string

  @ApiPropertyOptional({ description: '只显示有来源的姓氏' })
  @IsOptional()
  @IsIn(['true', 'false'])
  hasSource?: 'true' | 'false'
}

export class CreateSurnameDto {
  @ApiProperty({ description: '姓氏汉字（1-4 字）', example: '张' })
  @IsString()
  @Matches(/^[\u4e00-\u9fa5]{1,4}$/)
  name: string

  @ApiPropertyOptional({ description: '拼音首字母，例如 ZHANG' })
  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z]+$/)
  @MaxLength(64)
  pinyin?: string

  @ApiPropertyOptional({ description: '起源；填写时必须提供 source' })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  origin?: string

  @ApiPropertyOptional({ description: '历史；填写时必须提供 source' })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  history?: string

  @ApiPropertyOptional({ description: '堂号；填写时必须提供 source' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(128, { each: true })
  hallNames?: string[]

  @ApiPropertyOptional({ description: '郡望；填写时必须提供 source' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(128, { each: true })
  ancestralSeats?: string[]

  @ApiPropertyOptional({ description: '字辈；填写时必须提供 source' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(256, { each: true })
  generationPoems?: string[]

  @ApiPropertyOptional({ description: '资料来源；录入史料或标记已核实时必填' })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  source?: string

  @ApiPropertyOptional({ enum: VERIFICATION_STATUSES, default: 'UNVERIFIED' })
  @IsOptional()
  @IsIn(VERIFICATION_STATUSES)
  verificationStatus?: string

  @ApiPropertyOptional({ enum: COMMON_STATUSES, default: 'ACTIVE' })
  @IsOptional()
  @IsIn(COMMON_STATUSES)
  status?: string

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9999)
  sortOrder?: number
}

export class UpdateSurnameDto {
  @ApiPropertyOptional({ description: '拼音首字母，例如 ZHANG' })
  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z]+$/)
  @MaxLength(64)
  pinyin?: string

  @ApiPropertyOptional({ description: '起源；填写时必须提供 source' })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  origin?: string

  @ApiPropertyOptional({ description: '历史；填写时必须提供 source' })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  history?: string

  @ApiPropertyOptional({ description: '堂号；填写时必须提供 source' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(128, { each: true })
  hallNames?: string[]

  @ApiPropertyOptional({ description: '郡望；填写时必须提供 source' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(128, { each: true })
  ancestralSeats?: string[]

  @ApiPropertyOptional({ description: '字辈；填写时必须提供 source' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(256, { each: true })
  generationPoems?: string[]

  @ApiPropertyOptional({ description: '资料来源；录入史料或标记已核实时必填' })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  source?: string

  @ApiPropertyOptional({ enum: VERIFICATION_STATUSES })
  @IsOptional()
  @IsIn(VERIFICATION_STATUSES)
  verificationStatus?: string

  @ApiPropertyOptional({ enum: COMMON_STATUSES })
  @IsOptional()
  @IsIn(COMMON_STATUSES)
  status?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9999)
  sortOrder?: number
}
