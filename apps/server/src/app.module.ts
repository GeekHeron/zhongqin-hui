import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { resolve } from 'node:path'
import configuration from './config/configuration'
import { envValidationSchema } from './config/env.validation'
import { AdminModule } from './modules/admin/admin.module'
import { AuthModule } from './modules/auth/auth.module'
import { CommunityModule } from './modules/community/community.module'
import { CultureModule } from './modules/culture/culture.module'
import { CharityModule } from './modules/charity/charity.module'
import { EnterprisesModule } from './modules/enterprises/enterprises.module'
import { EventsModule } from './modules/events/events.module'
import { FilesModule } from './modules/files/files.module'
import { GenealogyModule } from './modules/genealogy/genealogy.module'
import { HealthModule } from './modules/health/health.module'
import { MetaModule } from './modules/meta/meta.module'
import { OrganizationsModule } from './modules/organizations/organizations.module'
import { RbacModule } from './modules/rbac/rbac.module'
import { SurnamesModule } from './modules/surnames/surnames.module'
import { UsersModule } from './modules/users/users.module'
import { VerificationsModule } from './modules/verifications/verifications.module'
import { PrismaModule } from './prisma/prisma.module'

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validationSchema: envValidationSchema,
      envFilePath: ['.env', resolve(process.cwd(), '../../.env')],
    }),
    PrismaModule,
    RbacModule,
    AdminModule,
    AuthModule,
    FilesModule,
    GenealogyModule,
    OrganizationsModule,
    EnterprisesModule,
    CharityModule,
    EventsModule,
    CommunityModule,
    CultureModule,
    UsersModule,
    VerificationsModule,
    SurnamesModule,
    HealthModule,
    MetaModule,
  ],
})
export class AppModule {}
