import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { OptionalJwtGuard } from '../auth/guards/optional-jwt.guard'
import { OrganizationsController } from './organizations.controller'
import { OrganizationsService } from './organizations.service'

@Module({
  imports: [JwtModule],
  controllers: [OrganizationsController],
  providers: [OrganizationsService, OptionalJwtGuard],
  exports: [OrganizationsService],
})
export class OrganizationsModule {}
