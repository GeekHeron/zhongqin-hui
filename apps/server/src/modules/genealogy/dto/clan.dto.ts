import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator'
import { ClanStatus, Visibility } from '@zqh/shared-types'

export class CreateClanDto {
  @ApiProperty({ description: '家族名称' })
  @IsString()
  @MaxLength(128)
  name!: string

  @ApiProperty({ description: '姓氏 ID' })
  @IsUUID()
  surnameId!: string

  @ApiPropertyOptional({ description: '始祖' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  ancestor?: string

  @ApiPropertyOptional({ description: '祖籍' })
  @IsOptional()
  @IsString()
  @MaxLength(256)
  nativePlace?: string

  @ApiPropertyOptional({ description: '堂号' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  hallName?: string

  @ApiPropertyOptional({ description: '字辈' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  generationPoem?: string

  @ApiPropertyOptional({ description: '家族介绍' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  introduction?: string

  @ApiPropertyOptional({ enum: Visibility })
  @IsOptional()
  @IsEnum(Visibility)
  visibility?: Visibility
}

export class UpdateClanDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  name?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  ancestor?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(256)
  nativePlace?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  hallName?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  generationPoem?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  introduction?: string

  @ApiPropertyOptional({ enum: Visibility })
  @IsOptional()
  @IsEnum(Visibility)
  visibility?: Visibility

  @ApiPropertyOptional({ enum: ClanStatus })
  @IsOptional()
  @IsEnum(ClanStatus)
  status?: ClanStatus
}

export class CreateBranchDto {
  @ApiProperty({ description: '支系名称' })
  @IsString()
  @MaxLength(128)
  name!: string

  @ApiPropertyOptional({ description: '上级支系 ID' })
  @IsOptional()
  @IsUUID()
  parentId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string
}

export class QueryClanDto {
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
  surnameId?: string
}
