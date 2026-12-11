import { createParamDecorator, type ExecutionContext } from '@nestjs/common'
import type { UserAuthorization } from '../services/permission.service'

/** 取出 PermissionsGuard 挂载的完整授权信息（角色、权限、数据范围）。 */
export const Auth = createParamDecorator(
  (_data: unknown, context: ExecutionContext): UserAuthorization => {
    const request = context.switchToHttp().getRequest<{ user: UserAuthorization }>()
    return request.user
  },
)
