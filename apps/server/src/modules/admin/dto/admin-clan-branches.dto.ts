import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform, Type } from 'class-transformer'
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator'
import { PaginationDto } from '../../../common/dto/pagination.dto'

export class AdminBranchQueryDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  clanId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  parentId?: string

  @ApiPropertyOptional({ description: '只显示根支系或子支系' })
  @IsOptional()
  @IsIn(['true', 'false'])
  hasParent?: 'true' | 'false'
}

export class CreateAdminBranchDto {
  @ApiProperty({ description: '所属家族 ID' })
  @IsUUID()
  clanId: string

  @ApiProperty({ description: '支系名称' })
  @IsString()
  @MaxLength(128)
  name: string

  @ApiPropertyOptional({ description: '上级支系 ID' })
  @IsOptional()
  @IsUUID()
  parentId?: string

  @ApiPropertyOptional({ description: '起始世代' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  generationStart?: number

  @ApiPropertyOptional({ description: '支系说明' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(9999)
  sortOrder?: number
}

export class UpdateAdminBranchDto {
  @ApiPropertyOptional({ description: '上级支系 ID，传 null 可设为根支系' })
  @IsOptional()
  @IsUUID()
  parentId?: string | null

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  name?: string

  @ApiPropertyOptional({ description: '起始世代，传 null 可清空' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  generationStart?: number | null

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(9999)
  sortOrder?: number
}

export class AdminBranchTreeQueryDto {
  @ApiProperty({ description: '家族 ID' })
  @IsUUID()
  clanId: string

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  includeInactive?: boolean
}
