import { Controller, Get } from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import { PrismaService } from '../../prisma/prisma.service'

@ApiTags('system')
@Controller({ path: 'health', version: '1' })
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: '服务健康检查（含数据库连通性）' })
  async check(): Promise<{ status: string; database: string; timestamp: string }> {
    const healthy = await this.prisma.isHealthy()
    return {
      status: healthy ? 'ok' : 'degraded',
      database: healthy ? 'up' : 'down',
      timestamp: new Date().toISOString(),
    }
  }
}
