import { ApiPropertyOptional } from '@nestjs/swagger'
import { Transform } from 'class-transformer'
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator'
import { PaginationDto } from '../../../common/dto/pagination.dto'

const REGISTRATION_STATUSES = ['PENDING', 'CONFIRMED', 'CANCELLED'] as const
const EVENT_CATEGORIES = ['REUNION', 'CULTURE', 'CHARITY', 'BUSINESS', 'OTHER'] as const

export class AdminEventRegistrationQueryDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  eventId?: string

  @ApiPropertyOptional({ enum: REGISTRATION_STATUSES })
  @IsOptional()
  @IsIn(REGISTRATION_STATUSES)
  status?: string

  @ApiPropertyOptional({ enum: EVENT_CATEGORIES })
  @IsOptional()
  @IsIn(EVENT_CATEGORIES)
  eventCategory?: string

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

  @ApiPropertyOptional({ description: 'true=仅已签到，false=仅未签到' })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true
    if (value === 'false' || value === false) return false
    return undefined
  })
  @IsIn([true, false])
  checkedIn?: boolean
}

export class DecideAdminEventRegistrationDto {
  @IsIn(['CONFIRMED', 'CANCELLED'])
  status!: string

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string
}
