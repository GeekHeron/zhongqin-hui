import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator'
import { PaginationDto } from '../../../common/dto/pagination.dto'

const USER_STATUSES = ['ACTIVE', 'DISABLED', 'PENDING'] as const
const DATA_SCOPES = ['ALL', 'REGION', 'CLAN', 'ORGANIZATION', 'SELF'] as const

export class AdminUserQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: USER_STATUSES, description: '按账号状态筛选' })
  @IsOptional()
  @IsIn(USER_STATUSES)
  status?: string

  @ApiPropertyOptional({ description: '按角色编码筛选' })
  @IsOptional()
  @IsString()
  @Matches(/^[A-Z][A-Z0-9_]*$/)
  @MaxLength(64)
  roleCode?: string
}

export class UpdateUserStatusDto {
  @ApiProperty({ enum: USER_STATUSES })
  @IsIn(USER_STATUSES)
  status: string
}

export class UserRoleAssignmentDto {
  @ApiProperty({ description: '角色编码' })
  @IsString()
  @Matches(/^[A-Z][A-Z0-9_]*$/)
  @MaxLength(64)
  roleCode: string

  @ApiPropertyOptional({ enum: DATA_SCOPES, default: 'SELF' })
  @IsOptional()
  @IsIn(DATA_SCOPES)
  scopeType?: string

  @ApiPropertyOptional({ description: 'CLAN/ORGANIZATION 范围的目标 ID' })
  @IsOptional()
  @IsUUID()
  scopeId?: string

  @ApiPropertyOptional({ description: 'REGION 范围值，例如“广东省/深圳市”' })
  @IsOptional()
  @IsString()
  @MaxLength(256)
  scopeValue?: string
}

export class AssignUserRolesDto {
  @ApiProperty({ type: [UserRoleAssignmentDto], description: '完整替换用户角色，最多 20 个' })
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => UserRoleAssignmentDto)
  roles: UserRoleAssignmentDto[]
}
