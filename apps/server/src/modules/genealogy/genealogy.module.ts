import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { OptionalJwtGuard } from '../auth/guards/optional-jwt.guard'
import { GenealogyController } from './genealogy.controller'
import { ClansService } from './clans.service'
import { PersonsService } from './persons.service'

@Module({
  imports: [JwtModule],
  controllers: [GenealogyController],
  providers: [ClansService, PersonsService, OptionalJwtGuard],
  exports: [ClansService, PersonsService],
})
export class GenealogyModule {}
