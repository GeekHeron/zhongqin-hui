import { ApiProperty } from '@nestjs/swagger'
import { IsString, MaxLength, MinLength } from 'class-validator'

export class LoginDto {
  @ApiProperty({ description: '登录名或邮箱', example: 'zhangsan' })
  @IsString()
  @MinLength(3)
  @MaxLength(128)
  account!: string

  @ApiProperty({ description: '密码' })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string
}
