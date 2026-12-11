import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { OptionalJwtGuard } from '../auth/guards/optional-jwt.guard'
import { EventsController } from './events.controller'
import { EventsService } from './events.service'

@Module({
  imports: [JwtModule],
  controllers: [EventsController],
  providers: [EventsService, OptionalJwtGuard],
  exports: [EventsService],
})
export class EventsModule {}
