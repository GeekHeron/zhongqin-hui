import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { CommunityController } from './community.controller'
import { PostsService } from './posts.service'
import { InteractionsService } from './interactions.service'

@Module({
  imports: [JwtModule],
  controllers: [CommunityController],
  providers: [PostsService, InteractionsService],
  exports: [PostsService, InteractionsService],
})
export class CommunityModule {}
