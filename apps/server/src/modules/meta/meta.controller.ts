import { Controller, Get } from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import type { PublicStats } from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'

@ApiTags('stats')
@Controller({ path: 'meta', version: '1' })
export class MetaController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('stats')
  @ApiOperation({ summary: '平台公开统计（全部来自数据库真实聚合，不含任何写死数字）' })
  async stats(): Promise<PublicStats> {
    const [users, posts, clans, organizations, enterprises, events] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      this.prisma.post.count({ where: { deletedAt: null, status: 'PUBLISHED' } }),
      this.prisma.clan.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      this.prisma.organization.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      this.prisma.enterprise.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      this.prisma.event.count({ where: { deletedAt: null, status: 'PUBLISHED' } }),
    ])
    return { users, posts, clans, organizations, enterprises, events }
  }

  @Get('config')
  @ApiOperation({ summary: '公开站点配置（仅展示信息，不含任何密钥）' })
  async publicConfig(): Promise<{ name: string; slogan: string; disclaimer: string }> {
    const [name, slogan, disclaimer] = await Promise.all([
      this.prisma.systemSetting.findUnique({ where: { key: 'site.name' } }),
      this.prisma.systemSetting.findUnique({ where: { key: 'site.slogan' } }),
      this.prisma.systemSetting.findUnique({ where: { key: 'charity.disclaimer' } }),
    ])
    const readValue = (setting: { value: unknown } | null): string => {
      if (!setting || typeof setting.value !== 'object' || setting.value === null) return ''
      const record = setting.value as Record<string, unknown>
      return typeof record.value === 'string' ? record.value : ''
    }
    return {
      name: readValue(name),
      slogan: readValue(slogan),
      disclaimer: readValue(disclaimer),
    }
  }
}
