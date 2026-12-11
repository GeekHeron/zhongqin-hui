import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import type {
  AdminAuditLogView,
  AdminSystemSettingDetail,
  AdminSystemSettingView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type {
  AdminSystemSettingQueryDto,
  CreateAdminSystemSettingDto,
  UpdateAdminSystemSettingDto,
} from './dto/admin-settings.dto'

const MASK = '******'
const SENSITIVE_KEY = /(secret|token|api[_-]?key|private[_-]?key|access[_-]?key)/i

interface AuditRow {
  id: string
  action: string
  module: string
  actorName: string | null
  result: string
  reason: string | null
  createdAt: Date
}

@Injectable()
export class AdminSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: AdminSystemSettingQueryDto,
    _auth: UserAuthorization,
  ): Promise<PagedResult<AdminSystemSettingView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const where: Prisma.SystemSettingWhereInput = {
      ...(keyword
        ? { OR: [{ key: { contains: keyword } }, { description: { contains: keyword } }] }
        : {}),
      ...(query.category ? { category: query.category } : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.systemSetting.findMany({
        where,
        orderBy: [{ category: 'asc' }, { key: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.systemSetting.count({ where }),
    ])
    const userNames = await this.loadUserNames(rows.map((row) => row.updatedBy))
    return {
      items: rows.map((row) => this.toView(row, userNames)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string, _auth: UserAuthorization): Promise<AdminSystemSettingDetail> {
    const setting = await this.findSetting(id)
    const [auditRows, userNames] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: { targetType: 'SYSTEM_SETTING', targetId: id },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: {
          id: true,
          action: true,
          module: true,
          actorName: true,
          result: true,
          reason: true,
          createdAt: true,
        },
      }),
      this.loadUserNames([setting.updatedBy]),
    ])
    return {
      ...this.toView(setting, userNames),
      auditLogs: auditRows.map((row) => this.toAuditView(row)),
    }
  }

  async create(
    dto: CreateAdminSystemSettingDto,
    auth: UserAuthorization,
  ): Promise<AdminSystemSettingDetail> {
    const existing = await this.prisma.systemSetting.findUnique({
      where: { key: dto.key },
      select: { id: true },
    })
    if (existing) throw new BadRequestException('配置键已存在')
    const sensitive = this.isSensitive(dto.key)

    const setting = await this.prisma.$transaction(async (tx) => {
      const created = await tx.systemSetting.create({
        data: {
          key: dto.key,
          value: dto.value as Prisma.InputJsonValue,
          category: dto.category.trim(),
          description: this.text(dto.description),
          updatedBy: auth.userId,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'setting',
          action: 'setting:create',
          targetType: 'SYSTEM_SETTING',
          targetId: created.id,
          afterData: {
            key: created.key,
            category: created.category,
            value: sensitive ? MASK : created.value,
          },
          result: 'SUCCESS',
        },
      })
      return created
    })
    return this.detail(setting.id, auth)
  }

  async update(
    id: string,
    dto: UpdateAdminSystemSettingDto,
    auth: UserAuthorization,
  ): Promise<AdminSystemSettingDetail> {
    const setting = await this.findSetting(id)
    const sensitive = this.isSensitive(setting.key)
    const nextValue = dto.value === undefined ? setting.value : dto.value

    const data: Prisma.SystemSettingUncheckedUpdateInput = {
      updatedBy: auth.userId,
    }
    if (dto.value !== undefined) data.value = dto.value as Prisma.InputJsonValue
    if (dto.category !== undefined) {
      if (!dto.category.trim()) throw new BadRequestException('配置分类不能为空')
      data.category = dto.category.trim()
    }
    if (dto.description !== undefined) data.description = this.text(dto.description)

    await this.prisma.$transaction(async (tx) => {
      await tx.systemSetting.update({ where: { id }, data })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'setting',
          action: 'setting:update',
          targetType: 'SYSTEM_SETTING',
          targetId: id,
          beforeData: {
            key: setting.key,
            category: setting.category,
            value: sensitive ? MASK : setting.value,
          },
          afterData: {
            key: setting.key,
            category: dto.category?.trim() ?? setting.category,
            value: sensitive ? MASK : nextValue,
          },
          result: 'SUCCESS',
        },
      })
    })
    return this.detail(id, auth)
  }

  private isSensitive(key: string): boolean {
    return SENSITIVE_KEY.test(key)
  }

  private async findSetting(id: string) {
    const setting = await this.prisma.systemSetting.findUnique({ where: { id } })
    if (!setting) throw new NotFoundException('系统配置不存在')
    return setting
  }

  private async loadUserNames(ids: Array<string | null>): Promise<Map<string, string>> {
    const uniqueIds = [...new Set(ids.filter((id): id is string => Boolean(id)))]
    if (uniqueIds.length === 0) return new Map()
    const users = await this.prisma.user.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true, username: true },
    })
    return new Map(users.map((item) => [item.id, item.username]))
  }

  private text(value: string | undefined | null): string | null {
    const trimmed = value?.trim()
    return trimmed ? trimmed : null
  }

  private toView(
    setting: {
      id: string
      key: string
      value: Prisma.JsonValue
      category: string
      description: string | null
      updatedBy: string | null
      createdAt: Date
      updatedAt: Date
    },
    userNames: Map<string, string>,
  ): AdminSystemSettingView {
    const sensitive = this.isSensitive(setting.key)
    return {
      id: setting.id,
      key: setting.key,
      value: sensitive ? MASK : setting.value,
      category: setting.category,
      description: setting.description,
      sensitive,
      updatedByName: setting.updatedBy ? (userNames.get(setting.updatedBy) ?? null) : null,
      createdAt: setting.createdAt.toISOString(),
      updatedAt: setting.updatedAt.toISOString(),
    }
  }

  private toAuditView(row: AuditRow): AdminAuditLogView {
    return {
      id: row.id,
      action: row.action,
      module: row.module,
      actorName: row.actorName,
      result: String(row.result),
      reason: row.reason,
      createdAt: row.createdAt.toISOString(),
    }
  }
}
