import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator'
import { PaginationDto } from '../../../common/dto/pagination.dto'

export class AdminPermissionQueryDto extends PaginationDto {
  @ApiPropertyOptional({ description: '按模块筛选，例如 user' })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z][a-z0-9_]*$/)
  @MaxLength(64)
  module?: string
}

export class CreatePermissionDto {
  @ApiProperty({ description: '权限码', example: 'user:audit' })
  @IsString()
  @Matches(/^[a-z][a-z0-9_]*(:[a-z][a-z0-9_]*)?$/)
  @MaxLength(128)
  code: string

  @ApiProperty({ description: '权限名称', example: '审计用户' })
  @IsString()
  @MaxLength(64)
  name: string

  @ApiProperty({ description: '所属模块', example: 'user' })
  @IsString()
  @Matches(/^[a-z][a-z0-9_]*$/)
  @MaxLength(64)
  module: string

  @ApiProperty({ description: '动作', example: 'audit' })
  @IsString()
  @Matches(/^[a-z][a-z0-9_]*$/)
  @MaxLength(64)
  action: string

  @ApiPropertyOptional({ description: '权限说明' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string
}

export class UpdatePermissionDto {
  @ApiProperty({ description: '权限名称' })
  @IsString()
  @MaxLength(64)
  name: string

  @ApiProperty({ description: '所属模块' })
  @IsString()
  @Matches(/^[a-z][a-z0-9_]*$/)
  @MaxLength(64)
  module: string

  @ApiProperty({ description: '动作' })
  @IsString()
  @Matches(/^[a-z][a-z0-9_]*$/)
  @MaxLength(64)
  action: string

  @ApiPropertyOptional({ description: '权限说明' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string
}

export class PermissionCountQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  page = 1

  @ApiPropertyOptional({ default: 200 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  pageSize = 200
}
