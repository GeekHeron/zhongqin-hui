import { ApiPropertyOptional } from '@nestjs/swagger'
import { IsDateString, IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator'
import { Gender } from '@zqh/shared-types'

export class UpdateProfileDto {
  @ApiPropertyOptional({ description: '真实姓名' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  realName?: string

  @ApiPropertyOptional({ enum: Gender })
  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender

  @ApiPropertyOptional({ description: '生日 YYYY-MM-DD' })
  @IsOptional()
  @IsDateString()
  birthday?: string

  @ApiPropertyOptional({ description: '姓氏 ID' })
  @IsOptional()
  @IsUUID()
  surnameId?: string

  @ApiPropertyOptional({ description: '祖籍' })
  @IsOptional()
  @IsString()
  @MaxLength(256)
  nativePlace?: string

  @ApiPropertyOptional({ description: '个人简介' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  bio?: string
}
