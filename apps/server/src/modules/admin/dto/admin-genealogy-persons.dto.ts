import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform, Type } from 'class-transformer'
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator'
import { Gender, VerificationStatus, Visibility } from '@zqh/shared-types'
import { PaginationDto } from '../../../common/dto/pagination.dto'

function toBoolean({ value }: { value: unknown }): unknown {
  if (value === 'true') return true
  if (value === 'false') return false
  return value
}

export class AdminPersonQueryDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  clanId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  branchId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  isLiving?: boolean

  @ApiPropertyOptional({ enum: Visibility })
  @IsOptional()
  @IsString()
  @IsIn(['PUBLIC', 'MEMBERS_ONLY', 'PRIVATE'])
  privacyLevel?: string

  @ApiPropertyOptional({ enum: VerificationStatus })
  @IsOptional()
  @IsString()
  @IsIn(['VERIFIED', 'PENDING', 'UNVERIFIED'])
  verificationStatus?: string

  @ApiPropertyOptional({ enum: Gender })
  @IsOptional()
  @IsString()
  @IsIn(['MALE', 'FEMALE', 'UNKNOWN'])
  gender?: string

  @ApiPropertyOptional({ description: '只显示有来源的人物' })
  @IsOptional()
  @IsIn(['true', 'false'])
  hasSource?: 'true' | 'false'
}

export class CreateAdminPersonDto {
  @ApiProperty({ description: '所属家族 ID' })
  @IsUUID()
  clanId: string

  @ApiProperty({ description: '姓名' })
  @IsString()
  @MaxLength(128)
  name: string

  @ApiPropertyOptional({ enum: Gender })
  @IsOptional()
  @IsIn(['MALE', 'FEMALE', 'UNKNOWN'])
  gender?: string

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1000)
  @Max(2100)
  birthYear?: number

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1000)
  @Max(2100)
  deathYear?: number

  @ApiPropertyOptional({ description: '是否在世，默认否' })
  @IsOptional()
  @IsBoolean()
  isLiving?: boolean

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  generationNo?: number

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  biography?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(256)
  nativePlace?: string

  @ApiPropertyOptional({ description: '在世人物禁止 PUBLIC' })
  @IsOptional()
  @IsIn(['PUBLIC', 'MEMBERS_ONLY', 'PRIVATE'])
  privacyLevel?: string

  @ApiPropertyOptional({ description: '资料来源；标记已核实时必填' })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  source?: string

  @ApiPropertyOptional({ enum: VerificationStatus })
  @IsOptional()
  @IsIn(['VERIFIED', 'PENDING', 'UNVERIFIED'])
  verificationStatus?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  branchId?: string
}

export class UpdateAdminPersonDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  name?: string

  @ApiPropertyOptional({ enum: Gender })
  @IsOptional()
  @IsIn(['MALE', 'FEMALE', 'UNKNOWN'])
  gender?: string

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1000)
  @Max(2100)
  birthYear?: number

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1000)
  @Max(2100)
  deathYear?: number

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isLiving?: boolean

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  generationNo?: number

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  biography?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(256)
  nativePlace?: string

  @ApiPropertyOptional({ description: '在世人物禁止 PUBLIC' })
  @IsOptional()
  @IsIn(['PUBLIC', 'MEMBERS_ONLY', 'PRIVATE'])
  privacyLevel?: string

  @ApiPropertyOptional({ description: '资料来源；标记已核实时必填' })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  source?: string

  @ApiPropertyOptional({ enum: VerificationStatus })
  @IsOptional()
  @IsIn(['VERIFIED', 'PENDING', 'UNVERIFIED'])
  verificationStatus?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  branchId?: string
}
