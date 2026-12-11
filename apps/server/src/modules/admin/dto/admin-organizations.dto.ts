import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator'
import { PaginationDto } from '../../../common/dto/pagination.dto'

const ORG_TYPES = ['NATIONAL', 'PROVINCIAL', 'CITY', 'COUNTY', 'BRANCH'] as const
const ORG_STATUSES = ['ACTIVE', 'PENDING', 'HIDDEN'] as const

export class AdminOrganizationQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: ORG_TYPES })
  @IsOptional()
  @IsIn(ORG_TYPES)
  orgType?: string

  @ApiPropertyOptional({ enum: ORG_STATUSES })
  @IsOptional()
  @IsIn(ORG_STATUSES)
  status?: string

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
  @IsUUID()
  surnameId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  parentId?: string

  @ApiPropertyOptional({ description: '只显示根组织或下属组织' })
  @IsOptional()
  @IsIn(['true', 'false'])
  hasParent?: 'true' | 'false'
}

export class CreateAdminOrganizationDto {
  @ApiProperty({ description: '组织名称' })
  @IsString()
  @MaxLength(128)
  name: string

  @ApiProperty({ enum: ORG_TYPES })
  @IsIn(ORG_TYPES)
  orgType: string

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

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  leaderName?: string

  @ApiPropertyOptional({ description: '负责人用户 ID；提供时自动设为 LEADER 成员' })
  @IsOptional()
  @IsUUID()
  leaderUserId?: string

  @ApiPropertyOptional({ description: '联系电话，哈希存储' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  contactPhone?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  introduction?: string

  @ApiPropertyOptional({ enum: ORG_STATUSES, default: 'ACTIVE' })
  @IsOptional()
  @IsIn(ORG_STATUSES)
  status?: string
}

export class UpdateAdminOrganizationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  name?: string

  @ApiPropertyOptional({ enum: ORG_TYPES })
  @IsOptional()
  @IsIn(ORG_TYPES)
  orgType?: string

  @ApiPropertyOptional({ description: '传 null 可设为根组织' })
  @IsOptional()
  @IsUUID()
  parentId?: string | null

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

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  leaderName?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  leaderUserId?: string

  @ApiPropertyOptional({ description: '联系电话，哈希存储' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  contactPhone?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  introduction?: string

  @ApiPropertyOptional({ enum: ORG_STATUSES })
  @IsOptional()
  @IsIn(ORG_STATUSES)
  status?: string
}
