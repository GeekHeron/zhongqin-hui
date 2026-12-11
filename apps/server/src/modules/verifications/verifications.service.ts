import { createHash } from 'node:crypto'
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import type {
  PagedResult,
  VerificationRecordsView,
  VerificationReviewRecordView,
} from '@zqh/shared-types'
import { FieldCipher } from '../../common/crypto.util'
import { PrismaService } from '../../prisma/prisma.service'
import type { ApplyVerificationDto } from './dto/apply-verification.dto'

export interface VerificationView {
  id: string
  userId: string
  username: string
  realName: string
  surnameName: string | null
  region: string
  applyNote: string | null
  reviewStatus: string
  reviewNote: string | null
  reviewedAt: string | null
  createdAt: string
}

@Injectable()
export class VerificationsService {
  private readonly cipher: FieldCipher

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.cipher = new FieldCipher(config)
  }

  async apply(userId: string, dto: ApplyVerificationDto): Promise<VerificationView> {
    const surname = await this.prisma.surname.findUnique({ where: { id: dto.surnameId } })
    if (!surname) throw new NotFoundException('姓氏不存在')

    const existing = await this.prisma.memberVerification.findFirst({
      where: { userId, deletedAt: null, reviewStatus: 'PENDING' },
    })
    if (existing) throw new BadRequestException('已有待审核的认证申请，请勿重复提交')

    const record = await this.prisma.memberVerification.create({
      data: {
        userId,
        surnameId: dto.surnameId,
        realName: this.cipher.encrypt(dto.realName),
        idCardHash: dto.idCard ? createHash('sha256').update(dto.idCard).digest('hex') : null,
        province: dto.province,
        city: dto.city,
        county: dto.county,
        applyNote: dto.note,
        reviewStatus: 'PENDING',
      },
    })

    await this.prisma.reviewRecord.create({
      data: {
        targetType: 'MEMBER_VERIFICATION',
        targetId: record.id,
        action: 'SUBMIT',
        fromStatus: null,
        toStatus: 'PENDING',
        reviewerId: userId,
        note: '提交宗亲认证申请',
      },
    })

    return this.toView(record.id)
  }

  async mine(userId: string): Promise<VerificationView | null> {
    const record = await this.prisma.memberVerification.findFirst({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    })
    return record ? this.toView(record.id) : null
  }

  async list(
    query: {
      page: number
      pageSize: number
      keyword?: string
      reviewStatus?: string
    },
    scopeWhere: Record<string, unknown> = {},
  ): Promise<PagedResult<VerificationView>> {
    const page = Number(query.page) || 1
    const pageSize = Number(query.pageSize) || 20
    const where = {
      deletedAt: null,
      ...scopeWhere,
      ...(query.reviewStatus
        ? { reviewStatus: query.reviewStatus as 'PENDING' | 'APPROVED' | 'REJECTED' }
        : {}),
      ...(query.keyword ? { user: { username: { contains: query.keyword } } } : {}),
    }
    const [records, total] = await Promise.all([
      this.prisma.memberVerification.findMany({
        where,
        include: {
          user: { select: { username: true } },
          surname: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.memberVerification.count({ where }),
    ])
    return {
      items: records.map((record) => ({
        id: record.id,
        userId: record.userId,
        username: record.user.username,
        realName: this.cipher.decrypt(record.realName ?? ''),
        surnameName: record.surname?.name ?? null,
        region: [record.province, record.city, record.county].filter(Boolean).join(' / '),
        applyNote: record.applyNote,
        reviewStatus: String(record.reviewStatus),
        reviewNote: record.reviewNote,
        reviewedAt: record.reviewedAt ? record.reviewedAt.toISOString() : null,
        createdAt: record.createdAt.toISOString(),
      })),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }
  }

  /** 审核：通过后把认证宗亲角色授予用户；驳回则记录原因。 */
  async review(
    id: string,
    reviewerId: string,
    approve: boolean,
    note?: string,
    scopeWhere?: Record<string, unknown>,
  ): Promise<VerificationView> {
    const record = await this.prisma.memberVerification.findFirst({
      where: { id, deletedAt: null, ...(scopeWhere ?? {}) },
    })
    if (!record) throw new NotFoundException('认证申请不存在或不在您的管理范围内')
    if (record.reviewStatus !== 'PENDING') throw new BadRequestException('该申请已处理')

    const toStatus = approve ? 'APPROVED' : 'REJECTED'
    await this.prisma.$transaction(async (tx) => {
      await tx.memberVerification.update({
        where: { id },
        data: {
          reviewStatus: toStatus,
          reviewerId,
          reviewedAt: new Date(),
          reviewNote: note ?? null,
        },
      })
      await tx.reviewRecord.create({
        data: {
          targetType: 'MEMBER_VERIFICATION',
          targetId: id,
          action: approve ? 'APPROVE' : 'REJECT',
          fromStatus: String(record.reviewStatus),
          toStatus,
          reviewerId,
          note: note ?? null,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: reviewerId,
          module: 'verification',
          action: approve ? 'verification:approve' : 'verification:reject',
          targetType: 'MEMBER_VERIFICATION',
          targetId: id,
          result: 'SUCCESS',
          reason: note ?? null,
        },
      })
      if (approve) {
        const verifiedRole = await tx.role.findUnique({ where: { code: 'VERIFIED_MEMBER' } })
        if (verifiedRole) {
          const exists = await tx.userRole.findFirst({
            where: {
              userId: record.userId,
              roleId: verifiedRole.id,
              scopeType: 'SELF',
            },
          })
          if (!exists) {
            await tx.userRole.create({
              data: {
                userId: record.userId,
                roleId: verifiedRole.id,
                scopeType: 'SELF',
              },
            })
          }
        }
      }
    })

    return this.toView(id)
  }

  /** 审核轨迹与审计日志：用于后台认证详情页，仍受数据范围约束。 */
  async records(
    id: string,
    scopeWhere: Record<string, unknown> = {},
  ): Promise<VerificationRecordsView> {
    const record = await this.prisma.memberVerification.findFirst({
      where: { id, deletedAt: null, ...scopeWhere },
      select: { id: true },
    })
    if (!record) throw new NotFoundException('认证申请不存在或不在您的管理范围内')

    const [reviews, audits] = await Promise.all([
      this.prisma.reviewRecord.findMany({
        where: { targetType: 'MEMBER_VERIFICATION', targetId: id },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.auditLog.findMany({
        where: { targetType: 'MEMBER_VERIFICATION', targetId: id },
        orderBy: { createdAt: 'desc' },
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
    ])

    const reviewerIds = [...new Set(reviews.map((item) => item.reviewerId))]
    const reviewers = reviewerIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: reviewerIds } },
          select: { id: true, username: true },
        })
      : []
    const reviewerNames = new Map(reviewers.map((item) => [item.id, item.username]))

    return {
      reviewRecords: reviews.map((item): VerificationReviewRecordView => ({
        id: item.id,
        action: String(item.action),
        fromStatus: item.fromStatus,
        toStatus: item.toStatus,
        reviewerName: reviewerNames.get(item.reviewerId) ?? null,
        note: item.note,
        createdAt: item.createdAt.toISOString(),
      })),
      auditLogs: audits.map((item) => ({
        id: item.id,
        action: item.action,
        module: item.module,
        actorName: item.actorName,
        result: String(item.result),
        reason: item.reason,
        createdAt: item.createdAt.toISOString(),
      })),
    }
  }

  private async toView(id: string): Promise<VerificationView> {
    const record = await this.prisma.memberVerification.findUniqueOrThrow({
      where: { id },
      include: {
        user: { select: { username: true } },
        surname: { select: { name: true } },
      },
    })
    return {
      id: record.id,
      userId: record.userId,
      username: record.user.username,
      realName: this.cipher.decrypt(record.realName ?? ''),
      surnameName: record.surname?.name ?? null,
      region: [record.province, record.city, record.county].filter(Boolean).join(' / '),
      applyNote: record.applyNote,
      reviewStatus: String(record.reviewStatus),
      reviewNote: record.reviewNote,
      reviewedAt: record.reviewedAt ? record.reviewedAt.toISOString() : null,
      createdAt: record.createdAt.toISOString(),
    }
  }
}
