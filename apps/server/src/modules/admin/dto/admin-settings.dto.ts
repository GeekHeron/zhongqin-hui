import { ApiPropertyOptional } from '@nestjs/swagger'
import { IsDefined, IsOptional, IsString, Matches, MaxLength } from 'class-validator'
import { PaginationDto } from '../../../common/dto/pagination.dto'

export class AdminSystemSettingQueryDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  category?: string
}

export class CreateAdminSystemSettingDto {
  @IsString()
  @MaxLength(128)
  @Matches(/^[a-z0-9_.-]+$/, {
    message: '配置键只能包含小写字母、数字、下划线、点与连字符',
  })
  key!: string

  @IsDefined()
  value!: unknown

  @IsString()
  @MaxLength(64)
  category!: string

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string
}

export class UpdateAdminSystemSettingDto {
  @IsOptional()
  @IsDefined()
  value?: unknown

  @IsOptional()
  @IsString()
  @MaxLength(64)
  category?: string

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string
}
