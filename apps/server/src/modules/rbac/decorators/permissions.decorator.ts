import { SetMetadata } from '@nestjs/common'
import type { PermissionKey } from '@zqh/shared-types'

export const PERMISSIONS_KEY = 'required_permissions'

/** 声明访问该接口所需的权限码（全部满足才放行）。 */
export function Permissions(...permissions: PermissionKey[]): MethodDecorator & ClassDecorator {
  return SetMetadata(PERMISSIONS_KEY, permissions)
}
