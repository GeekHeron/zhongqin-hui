import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator'
import { EventCategory, RegistrationStatus } from '@zqh/shared-types'

export class CreateEventDto {
  @ApiProperty()
  @IsString()
  @MaxLength(256)
  title!: string

  @ApiProperty({ enum: EventCategory })
  @IsEnum(EventCategory)
  category!: EventCategory

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  organizerId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  clanId?: string

  @ApiProperty({ description: '开始时间 ISO' })
  @IsDateString()
  startAt!: string

  @ApiProperty({ description: '结束时间 ISO' })
  @IsDateString()
  endAt!: string

  @ApiProperty()
  @IsString()
  @MaxLength(256)
  location!: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  province?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  city?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  maxAttendees?: number

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  registrationDeadline?: string
}

export class QueryEventDto {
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

  @ApiPropertyOptional({ enum: EventCategory })
  @IsOptional()
  @IsEnum(EventCategory)
  category?: EventCategory

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  province?: string
}

export class RegistrationDecisionDto {
  @ApiProperty({ enum: RegistrationStatus })
  @IsEnum(RegistrationStatus)
  status!: RegistrationStatus
}

export class CheckinDto {
  @ApiPropertyOptional({ description: '报名 ID；不传则按当前用户查找' })
  @IsOptional()
  @IsUUID()
  registrationId?: string
}
