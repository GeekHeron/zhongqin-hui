import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator'
import { Gender, RelationType, VerificationStatus, Visibility } from '@zqh/shared-types'

export class CreatePersonDto {
  @ApiProperty({ description: '姓名' })
  @IsString()
  @MaxLength(128)
  name!: string

  @ApiPropertyOptional({ enum: Gender })
  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1000)
  @Max(2100)
  birthYear?: number

  @ApiPropertyOptional()
  @IsOptional()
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

  @ApiPropertyOptional({ enum: Visibility, description: '在世人物强制 PRIVATE 或 MEMBERS_ONLY' })
  @IsOptional()
  @IsEnum(Visibility)
  privacyLevel?: Visibility

  @ApiPropertyOptional({ description: '资料来源' })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  source?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  branchId?: string
}

export class UpdatePersonDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  name?: string

  @ApiPropertyOptional({ enum: Gender })
  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  birthYear?: number

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  deathYear?: number

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isLiving?: boolean

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  generationNo?: number

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  biography?: string

  @ApiPropertyOptional({ enum: Visibility })
  @IsOptional()
  @IsEnum(Visibility)
  privacyLevel?: Visibility

  @ApiPropertyOptional({ enum: VerificationStatus })
  @IsOptional()
  @IsEnum(VerificationStatus)
  verificationStatus?: VerificationStatus

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(512)
  source?: string
}

export class CreateRelationDto {
  @ApiProperty({ enum: RelationType })
  @IsEnum(RelationType)
  relationType!: RelationType

  @ApiProperty({ description: '从人物 ID' })
  @IsUUID()
  fromPersonId!: string

  @ApiProperty({ description: '到人物 ID' })
  @IsUUID()
  toPersonId!: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(512)
  source?: string
}

export class QueryPersonDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  keyword?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  isLiving?: boolean
}
