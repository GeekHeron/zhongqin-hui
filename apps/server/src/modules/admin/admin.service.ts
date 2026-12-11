import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'

export interface DashboardData {
  metrics: {
    users: number
    verifiedMembers: number
    posts: number
    clans: number
    organizations: number
    enterprises: number
    events: number
    articles: number
    charityProjects: number
  }
  todos: {
    pendingVerifications: number
    pendingOrganizations: number
    pendingEnterprises: number
    pendingPosts: number
    pendingReports: number
  }
  userTrend: Array<{ date: string; count: number }>
  contentDistribution: Array<{ name: string; value: number }>
  regionDistribution: Array<{ name: string; value: number }>
  auditTrail: Array<{
    id: string
    action: string
    module: string
    actorName: string | null
    createdAt: string
    result: string
  }>
}

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async dashboard(): Promise<DashboardData> {
    const prisma = this.prisma
    const [
      users,
      verifiedMembers,
      posts,
      clans,
      organizations,
      enterprises,
      events,
      articles,
      charityProjects,
      pendingVerifications,
      pendingOrganizations,
      pendingEnterprises,
      pendingPosts,
      pendingReports,
      recentUsers,
      contentCounts,
      regionRows,
      auditRows,
    ] = await Promise.all([
      prisma.user.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      prisma.userRole.count({
        where: { role: { code: 'VERIFIED_MEMBER' } },
      }),
      prisma.post.count({ where: { deletedAt: null, status: 'PUBLISHED' } }),
      prisma.clan.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      prisma.organization.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      prisma.enterprise.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      prisma.event.count({ where: { deletedAt: null, status: 'PUBLISHED' } }),
      prisma.article.count({ where: { deletedAt: null, status: 'PUBLISHED' } }),
      prisma.charityProject.count({ where: { deletedAt: null, status: 'PUBLISHED' } }),
      prisma.memberVerification.count({ where: { deletedAt: null, reviewStatus: 'PENDING' } }),
      prisma.organizationApplication.count({ where: { deletedAt: null, reviewStatus: 'PENDING' } }),
      prisma.enterpriseApplication.count({ where: { deletedAt: null, reviewStatus: 'PENDING' } }),
      prisma.post.count({ where: { deletedAt: null, status: 'PENDING' } }),
      prisma.report.count({ where: { status: 'PENDING' } }),
      prisma.user.findMany({
        where: { deletedAt: null },
        select: { createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 500,
      }),
      Promise.all([
        prisma.post.count({ where: { deletedAt: null, status: 'PUBLISHED' } }),
        prisma.article.count({ where: { deletedAt: null, status: 'PUBLISHED' } }),
        prisma.event.count({ where: { deletedAt: null, status: 'PUBLISHED' } }),
        prisma.charityProject.count({ where: { deletedAt: null, status: 'PUBLISHED' } }),
      ]),
      prisma.$queryRaw<Array<{ province: string; count: bigint }>>`
        SELECT province, COUNT(*)::bigint AS count
        FROM organizations
        WHERE deleted_at IS NULL AND status = 'ACTIVE' AND province IS NOT NULL
        GROUP BY province
        ORDER BY count DESC
        LIMIT 8
      `,
      prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: {
          id: true,
          action: true,
          module: true,
          actorName: true,
          createdAt: true,
          result: true,
        },
      }),
    ])

    // 近 30 天注册趋势：按天聚合真实用户创建时间
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const days: Array<{ date: string; count: number }> = []
    for (let i = 29; i >= 0; i -= 1) {
      const day = new Date(today)
      day.setDate(today.getDate() - i)
      const next = new Date(day)
      next.setDate(day.getDate() + 1)
      const dateKey = day.toISOString().slice(0, 10)
      const count = recentUsers.filter(
        (item) => item.createdAt >= day && item.createdAt < next,
      ).length
      days.push({ date: dateKey, count })
    }

    const [postCount, articleCount, eventCount, charityCount] = contentCounts

    return {
      metrics: {
        users,
        verifiedMembers,
        posts,
        clans,
        organizations,
        enterprises,
        events,
        articles,
        charityProjects,
      },
      todos: {
        pendingVerifications,
        pendingOrganizations,
        pendingEnterprises,
        pendingPosts,
        pendingReports,
      },
      userTrend: days,
      contentDistribution: [
        { name: '社区动态', value: postCount },
        { name: '文化文章', value: articleCount },
        { name: '宗亲活动', value: eventCount },
        { name: '公益项目', value: charityCount },
      ],
      regionDistribution: regionRows.map((row) => ({
        name: row.province,
        value: Number(row.count),
      })),
      auditTrail: auditRows.map((row) => ({
        id: row.id,
        action: row.action,
        module: row.module,
        actorName: row.actorName,
        createdAt: row.createdAt.toISOString(),
        result: String(row.result),
      })),
    }
  }
}
