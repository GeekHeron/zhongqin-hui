import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { OptionalJwtGuard } from '../auth/guards/optional-jwt.guard'
import { EnterprisesController } from './enterprises.controller'
import { EnterprisesService } from './enterprises.service'

@Module({
  imports: [JwtModule],
  controllers: [EnterprisesController],
  providers: [EnterprisesService, OptionalJwtGuard],
  exports: [EnterprisesService],
})
export class EnterprisesModule {}
