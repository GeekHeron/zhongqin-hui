import { ApiPropertyOptional } from '@nestjs/swagger'
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator'
import { PaginationDto } from '../../../common/dto/pagination.dto'

export class AdminBackupQueryDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(['COMPLETED', 'FAILED'])
  status?: string
}

export class CreateAdminBackupDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string
}
