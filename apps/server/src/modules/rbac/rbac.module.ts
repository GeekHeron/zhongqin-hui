import { Global, Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { DataScopeService } from './services/data-scope.service'
import { PermissionService } from './services/permission.service'
import { PermissionsGuard } from './guards/permissions.guard'

@Global()
@Module({
  imports: [JwtModule],
  providers: [PermissionService, DataScopeService, PermissionsGuard],
  exports: [PermissionService, DataScopeService, PermissionsGuard],
})
export class RbacModule {}
