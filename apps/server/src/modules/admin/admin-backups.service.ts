import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { access, mkdir, unlink, writeFile } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
import { promisify } from 'node:util'
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common'
import { AuditResult, Prisma } from '@prisma/client'
import { ConfigService } from '@nestjs/config'
import type {
  AdminAuditLogView,
  AdminBackupDetail,
  AdminBackupView,
  PagedResult,
} from '@zqh/shared-types'
import { PrismaService } from '../../prisma/prisma.service'
import type { UserAuthorization } from '../rbac/services/permission.service'
import type { AdminBackupQueryDto, CreateAdminBackupDto } from './dto/admin-backups.dto'

const execFileAsync = promisify(execFile)
const MAX_BACKUP_BYTES = 100 * 1024 * 1024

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
export class AdminBackupsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async list(
    query: AdminBackupQueryDto,
    _auth: UserAuthorization,
  ): Promise<PagedResult<AdminBackupView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const keyword = query.keyword?.trim()
    const where = {
      ...(keyword
        ? { OR: [{ fileName: { contains: keyword } }, { note: { contains: keyword } }] }
        : {}),
      ...(query.status ? { status: query.status } : {}),
    }

    const [rows, total] = await Promise.all([
      this.prisma.backupRecord.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.backupRecord.count({ where }),
    ])
    const userNames = await this.loadUserNames(rows.map((row) => row.createdBy))
    return {
      items: rows.map((row) => this.toView(row, userNames)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  async detail(id: string, _auth: UserAuthorization): Promise<AdminBackupDetail> {
    const record = await this.findRecord(id)
    const [auditRows, userNames] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: { targetType: 'BACKUP', targetId: id },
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
      this.loadUserNames([record.createdBy]),
    ])
    return {
      ...this.toView(record, userNames),
      auditLogs: auditRows.map((row) => this.toAuditView(row)),
    }
  }

  /** 使用 pg_dump 生成真实 SQL 备份，落盘并计算 SHA-256；任何失败都写 FAILED 审计。 */
  async create(dto: CreateAdminBackupDto, auth: UserAuthorization): Promise<AdminBackupDetail> {
    const backupDir = this.backupDir()
    const fileName = `zqh-backup-${Date.now()}-${randomUUID().slice(0, 8)}.sql`
    const filePath = join(backupDir, fileName)

    let sql: Buffer
    try {
      await mkdir(backupDir, { recursive: true })
      sql = await this.dumpSql()
      await writeFile(filePath, sql)
    } catch (error) {
      await this.writeAudit(auth, 'backup:create', null, 'BACKUP', {
        fileName,
        result: 'FAILED',
        reason: error instanceof Error ? error.message : String(error),
      })
      throw new InternalServerErrorException(
        `备份失败：${error instanceof Error ? error.message : '未知错误'}`,
      )
    }

    const checksum = createHash('sha256').update(sql).digest('hex')
    const record = await this.prisma.$transaction(async (tx) => {
      const created = await tx.backupRecord.create({
        data: {
          fileName,
          filePath,
          sizeBytes: sql.length,
          checksum,
          status: 'COMPLETED',
          createdBy: auth.userId,
          completedAt: new Date(),
          note: this.text(dto.note),
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'backup',
          action: 'backup:create',
          targetType: 'BACKUP',
          targetId: created.id,
          afterData: {
            fileName: created.fileName,
            sizeBytes: created.sizeBytes,
            checksum: created.checksum,
            status: created.status,
          },
          result: 'SUCCESS',
        },
      })
      return created
    })
    return this.detail(record.id, auth)
  }

  async download(
    id: string,
    auth: UserAuthorization,
  ): Promise<{ filePath: string; fileName: string }> {
    const record = await this.findRecord(id)
    const backupDir = this.backupDir()
    const resolvedPath = resolve(record.filePath)
    if (!resolvedPath.startsWith(`${backupDir}${sep}`)) {
      throw new BadRequestException('备份文件路径不合法')
    }
    try {
      await access(resolvedPath)
    } catch {
      throw new NotFoundException('备份文件不存在或已被清理')
    }
    await this.writeAudit(auth, 'backup:download', id, 'BACKUP', { fileName: record.fileName })
    return { filePath: resolvedPath, fileName: record.fileName }
  }

  async remove(id: string, auth: UserAuthorization): Promise<{ id: string }> {
    const record = await this.findRecord(id)
    await this.prisma.$transaction(async (tx) => {
      await tx.backupRecord.delete({ where: { id } })
      await tx.auditLog.create({
        data: {
          actorId: auth.userId,
          actorName: auth.username,
          module: 'backup',
          action: 'backup:delete',
          targetType: 'BACKUP',
          targetId: id,
          beforeData: { fileName: record.fileName, sizeBytes: record.sizeBytes },
          result: 'SUCCESS',
        },
      })
    })
    try {
      await unlink(resolve(record.filePath))
    } catch {
      // 文件已不存在时视为清理成功，数据库记录与审计已处理
    }
    return { id }
  }

  private backupDir(): string {
    return resolve(process.cwd(), this.config.get<string>('BACKUP_DIR') ?? './backups')
  }

  /**
   * 生成备份 SQL。
   * - 默认 docker 模式：宿主机开发用，通过 docker exec 调用数据库容器内 pg_dump。
   * - pg_dump 模式：生产容器内用，镜像已内置 postgresql-client，经 Docker 网络直连 postgres 服务，
   *   无需挂载 docker.sock（避免把宿主 Docker 控制权暴露给 API 容器）。
   */
  private async dumpSql(): Promise<Buffer> {
    const mode = this.config.get<string>('backup.mode') ?? 'docker'
    const { user, database, host, port, password } = this.databaseInfo()
    const commonArgs = ['--no-owner', '--clean', '--if-exists', '--format=plain']

    let result: { stdout: Buffer | string }
    if (mode === 'pg_dump') {
      const args = ['-h', host, '-p', String(port), '-U', user, '-d', database, ...commonArgs]
      result = await execFileAsync('pg_dump', args, {
        encoding: 'buffer',
        maxBuffer: MAX_BACKUP_BYTES,
        env: { ...process.env, PGPASSWORD: password },
      })
    } else {
      const container = this.config.get<string>('BACKUP_CONTAINER') ?? 'zqh-postgres'
      const args = ['exec', '-i', container, 'pg_dump', '-U', user, '-d', database, ...commonArgs]
      result = await execFileAsync('docker', args, {
        encoding: 'buffer',
        maxBuffer: MAX_BACKUP_BYTES,
      })
    }

    const sql = Buffer.isBuffer(result.stdout) ? result.stdout : Buffer.from(String(result.stdout))
    if (sql.length === 0) throw new Error('pg_dump 输出为空')
    return sql
  }

  private databaseInfo(): {
    user: string
    database: string
    host: string
    port: number
    password: string
  } {
    const url = this.config.get<string>('DATABASE_URL') ?? ''
    let user = this.config.get<string>('POSTGRES_USER') ?? ''
    let database = this.config.get<string>('POSTGRES_DB') ?? ''
    let host = 'localhost'
    let port = 5432
    let password = ''
    try {
      const parsed = new URL(url)
      if (!user) user = decodeURIComponent(parsed.username)
      if (!database) database = parsed.pathname.replace(/^\//, '')
      if (parsed.hostname) host = parsed.hostname
      if (parsed.port) port = Number(parsed.port)
      password = decodeURIComponent(parsed.password)
    } catch {
      // DATABASE_URL 格式异常时回退到环境变量
    }
    if (!user || !database) {
      throw new BadRequestException('数据库配置不完整，无法创建备份')
    }
    return { user, database, host, port, password }
  }

  private async writeAudit(
    auth: UserAuthorization,
    action: string,
    targetId: string | null,
    targetType: string,
    data: Record<string, unknown>,
  ): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        actorId: auth.userId,
        actorName: auth.username,
        module: 'backup',
        action,
        targetType,
        targetId,
        afterData: data as Prisma.InputJsonValue,
        result: String(data.result ?? 'SUCCESS') as AuditResult,
        reason: typeof data.reason === 'string' ? data.reason : null,
      },
    })
  }

  private async findRecord(id: string) {
    const record = await this.prisma.backupRecord.findUnique({ where: { id } })
    if (!record) throw new NotFoundException('备份记录不存在')
    return record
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
    record: {
      id: string
      fileName: string
      sizeBytes: number
      checksum: string
      status: string
      createdBy: string | null
      createdAt: Date
      completedAt: Date | null
      note: string | null
    },
    userNames: Map<string, string>,
  ): AdminBackupView {
    return {
      id: record.id,
      fileName: record.fileName,
      sizeBytes: record.sizeBytes,
      checksum: record.checksum,
      status: record.status,
      createdBy: record.createdBy,
      createdByName: record.createdBy ? (userNames.get(record.createdBy) ?? null) : null,
      createdAt: record.createdAt.toISOString(),
      completedAt: record.completedAt ? record.completedAt.toISOString() : null,
      note: record.note,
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
