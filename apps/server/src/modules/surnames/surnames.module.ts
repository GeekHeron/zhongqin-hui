import { Module } from '@nestjs/common'
import { SurnamesController } from './surnames.controller'
import { SurnamesService } from './surnames.service'

@Module({
  controllers: [SurnamesController],
  providers: [SurnamesService],
  exports: [SurnamesService],
})
export class SurnamesModule {}
