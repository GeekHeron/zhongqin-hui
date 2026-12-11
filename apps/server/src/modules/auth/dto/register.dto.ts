import { ApiProperty } from '@nestjs/swagger'
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator'

export class RegisterDto {
  @ApiProperty({ description: '登录名', example: 'zhangsan' })
  @IsString()
  @MinLength(3, { message: '登录名至少 3 个字符' })
  @MaxLength(64)
  username!: string

  @ApiProperty({ description: '密码', example: 'StrongPass2026!' })
  @IsString()
  @MinLength(12, { message: '密码至少 12 位' })
  @MaxLength(128)
  password!: string

  @ApiProperty({ description: '邮箱', required: false })
  @IsOptional()
  @IsEmail({}, { message: '邮箱格式不正确' })
  email?: string

  @ApiProperty({ description: '手机号', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  phone?: string
}
