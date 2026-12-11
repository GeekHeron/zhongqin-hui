import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator'
import { PaginationDto } from '../../../common/dto/pagination.dto'

export class AdminRoleQueryDto extends PaginationDto {}

export class CreateRoleDto {
  @ApiProperty({ description: '角色编码，例如 CLAN_EDITOR', example: 'CLAN_EDITOR' })
  @IsString()
  @Matches(/^[A-Z][A-Z0-9_]*$/)
  @MaxLength(64)
  code: string

  @ApiProperty({ description: '角色名称', example: '家族编辑' })
  @IsString()
  @MaxLength(64)
  name: string

  @ApiPropertyOptional({ description: '角色说明' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string

  @ApiPropertyOptional({ description: '角色层级，0-100', default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  level?: number
}

export class UpdateRoleDto {
  @ApiProperty({ description: '角色名称' })
  @IsString()
  @MaxLength(64)
  name: string

  @ApiPropertyOptional({ description: '角色说明' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string

  @ApiPropertyOptional({ description: '角色层级，0-100' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  level?: number
}

export class AssignRolePermissionsDto {
  @ApiProperty({
    description: '完整替换角色权限，最多 200 个权限码',
    type: [String],
    example: ['user:view', 'user:update'],
  })
  @IsArray()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  @Matches(/^[a-z][a-z0-9_]*(:[a-z][a-z0-9_]*)?$/, { each: true })
  permissionCodes: string[]
}
