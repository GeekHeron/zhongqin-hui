import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator'
import { Gender } from '@zqh/shared-types'

export class ApplyVerificationDto {
  @ApiProperty({ description: '真实姓名' })
  @IsString()
  @MinLength(2)
  @MaxLength(128)
  realName!: string

  @ApiProperty({ description: '姓氏 ID' })
  @IsUUID()
  surnameId!: string

  @ApiPropertyOptional({ enum: Gender })
  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender

  @ApiPropertyOptional({ description: '身份证号（哈希存储，用于核验，不明文保存）' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  idCard?: string

  @ApiPropertyOptional({ description: '省' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  province?: string

  @ApiPropertyOptional({ description: '市' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  city?: string

  @ApiPropertyOptional({ description: '县/区' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  county?: string

  @ApiPropertyOptional({ description: '证明材料说明' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string
}
