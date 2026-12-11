import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsEnum, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator'
import { ClanStatus } from '@prisma/client'
import { Visibility } from '@zqh/shared-types'
import { PaginationDto } from '../../../common/dto/pagination.dto'

export class AdminClanQueryDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  surnameId?: string

  @ApiPropertyOptional({ enum: ClanStatus })
  @IsOptional()
  @IsEnum(ClanStatus)
  status?: ClanStatus

  @ApiPropertyOptional({ enum: Visibility })
  @IsOptional()
  @IsEnum(Visibility)
  visibility?: Visibility

  @ApiPropertyOptional({ description: '只显示有祖籍的家族' })
  @IsOptional()
  @IsIn(['true', 'false'])
  hasNativePlace?: 'true' | 'false'
}

export class CreateAdminClanDto {
  @ApiProperty({ description: '家族名称' })
  @IsString()
  @MaxLength(128)
  name: string

  @ApiProperty({ description: '姓氏 ID' })
  @IsUUID()
  surnameId: string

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

  @ApiPropertyOptional({ enum: Visibility, default: Visibility.PUBLIC })
  @IsOptional()
  @IsEnum(Visibility)
  visibility?: Visibility

  @ApiPropertyOptional({ enum: ClanStatus, default: ClanStatus.PENDING })
  @IsOptional()
  @IsEnum(ClanStatus)
  status?: ClanStatus
}

export class UpdateAdminClanDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  name?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  surnameId?: string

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

export class ReviewClanDto {
  @ApiPropertyOptional({ description: '审核意见（驳回时建议填写）' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string
}
