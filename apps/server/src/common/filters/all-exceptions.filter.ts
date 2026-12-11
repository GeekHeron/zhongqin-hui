import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import type { Request, Response } from 'express'
import { ApiError, ERROR_MESSAGES, ErrorCode, type ApiResponse } from '@zqh/shared-types'

const STATUS_TO_CODE: Record<number, number> = {
  400: ErrorCode.BAD_REQUEST,
  401: ErrorCode.UNAUTHORIZED,
  403: ErrorCode.FORBIDDEN,
  404: ErrorCode.NOT_FOUND,
  409: ErrorCode.CONFLICT,
  422: ErrorCode.VALIDATION,
  429: ErrorCode.RATE_LIMIT,
}

/** 统一异常响应。日志只记录非敏感元信息，禁止记录请求体中的隐私数据。 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name)

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp()
    const response = http.getResponse<Response>()
    const request = http.getRequest<Request>()

    let status = 500
    let code = ErrorCode.INTERNAL
    let message = ERROR_MESSAGES[ErrorCode.INTERNAL]

    if (exception instanceof ApiError) {
      code = exception.code
      message = exception.message
      status = STATUS_TO_CODE[code] ?? 500
    } else if (exception instanceof HttpException) {
      status = exception.getStatus()
      code = STATUS_TO_CODE[status] ?? ErrorCode.INTERNAL
      const payload = exception.getResponse()
      if (typeof payload === 'string') {
        message = payload
      } else if (payload && typeof payload === 'object' && 'message' in payload) {
        const raw = (payload as { message: unknown }).message
        message = Array.isArray(raw) ? raw.join('；') : String(raw)
      } else {
        message = ERROR_MESSAGES[code]
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2023') {
        status = 400
        code = ErrorCode.BAD_REQUEST
        message = '参数格式无效'
      } else if (exception.code === 'P2002') {
        status = 409
        code = ErrorCode.CONFLICT
        message = '数据已存在或重复提交'
      } else if (exception.code === 'P2025') {
        status = 404
        code = ErrorCode.NOT_FOUND
        message = '资源不存在'
      }
    }

    this.logger.warn(`${request.method} ${request.url} -> ${status} (${message})`)
    if (process.env.NODE_ENV !== 'production' && exception instanceof Error) {
      this.logger.error(exception.stack ?? exception.message)
    }

    const body: ApiResponse<null> = { code, message, data: null }
    response.status(status).json(body)
  }
}
