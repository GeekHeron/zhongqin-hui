import { createParamDecorator, type ExecutionContext } from '@nestjs/common'

export interface AuthenticatedUser {
  id: string
  username: string
}

/** 兼容 JwtAuthGuard（{id}）与 PermissionsGuard（{userId, roles...}）挂载的用户对象。 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const request = context.switchToHttp().getRequest<{ user: Record<string, unknown> }>()
    const user = request.user ?? {}
    return {
      id: (user.userId ?? user.id) as string,
      username: user.username as string,
    }
  },
)
