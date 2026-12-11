/**
 * 初始化数据脚本。
 * 纪律：不写死管理员密码；姓氏只录汉字，不编造历史；管理员账号存在时不覆盖。
 */
import { PrismaClient } from '@prisma/client'
import * as bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

const ROLES = [
  { code: 'SUPER_ADMIN', name: '超级管理员', level: 100, isSystem: true },
  { code: 'PLATFORM_ADMIN', name: '平台运营管理员', level: 90, isSystem: true },
  { code: 'CONTENT_REVIEWER', name: '内容审核员', level: 70, isSystem: true },
  { code: 'ORG_LEADER', name: '分会负责人', level: 60, isSystem: true },
  { code: 'REGION_ADMIN', name: '地区管理员', level: 55, isSystem: true },
  { code: 'CLAN_ADMIN', name: '家族管理员', level: 50, isSystem: true },
  { code: 'VERIFIED_MEMBER', name: '认证宗亲', level: 20, isSystem: true },
  { code: 'USER', name: '普通注册用户', level: 10, isSystem: true },
]

const PERMISSIONS = [
  ['user:view', '查看用户', 'user', 'view'],
  ['user:create', '创建用户', 'user', 'create'],
  ['user:update', '编辑用户', 'user', 'update'],
  ['user:delete', '删除用户', 'user', 'delete'],
  ['user:export', '导出用户', 'user', 'export'],
  ['role:view', '查看角色', 'role', 'view'],
  ['role:manage', '管理角色', 'role', 'manage'],
  ['permission:view', '查看权限', 'permission', 'view'],
  ['permission:manage', '管理权限', 'permission', 'manage'],
  ['verification:review', '审核宗亲认证', 'verification', 'review'],
  ['surname:view', '查看姓氏', 'surname', 'view'],
  ['surname:admin', '后台查看姓氏', 'surname', 'admin'],
  ['surname:manage', '管理姓氏', 'surname', 'manage'],
  ['clan:view', '查看家族', 'clan', 'view'],
  ['clan:manage', '管理家族', 'clan', 'manage'],
  ['clan:review', '审核家族资料', 'clan', 'review'],
  ['genealogy:view', '查看族谱', 'genealogy', 'view'],
  ['genealogy:manage', '管理族谱', 'genealogy', 'manage'],
  ['genealogy:review', '审核族谱资料', 'genealogy', 'review'],
  ['organization:view', '查看组织', 'organization', 'view'],
  ['organization:manage', '管理组织', 'organization', 'manage'],
  ['organization:review', '审核组织入驻', 'organization', 'review'],
  ['post:view', '查看动态', 'post', 'view'],
  ['post:admin', '后台查看动态', 'post', 'admin'],
  ['post:create', '发布动态', 'post', 'create'],
  ['post:update', '编辑动态', 'post', 'update'],
  ['post:delete', '删除动态', 'post', 'delete'],
  ['post:review', '审核动态', 'post', 'review'],
  ['comment:view', '查看评论', 'comment', 'view'],
  ['comment:admin', '后台查看评论', 'comment', 'admin'],
  ['comment:delete', '删除评论', 'comment', 'delete'],
  ['comment:review', '审核评论', 'comment', 'review'],
  ['report:view', '查看举报', 'report', 'view'],
  ['report:admin', '后台查看举报', 'report', 'admin'],
  ['report:handle', '处理举报', 'report', 'handle'],
  ['enterprise:view', '查看企业', 'enterprise', 'view'],
  ['enterprise:manage', '管理企业', 'enterprise', 'manage'],
  ['enterprise:review', '审核企业入驻', 'enterprise', 'review'],
  ['job:view', '查看招聘', 'job', 'view'],
  ['job:review', '审核招聘', 'job', 'review'],
  ['business:view', '查看商务合作', 'business', 'view'],
  ['business:manage', '管理商务合作', 'business', 'manage'],
  ['business:review', '审核商务合作', 'business', 'review'],
  ['charity:view', '查看公益', 'charity', 'view'],
  ['charity:manage', '管理公益', 'charity', 'manage'],
  ['charity:review', '审核公益项目', 'charity', 'review'],
  ['event:view', '查看活动', 'event', 'view'],
  ['event:manage', '管理活动', 'event', 'manage'],
  ['event:review', '审核活动', 'event', 'review'],
  ['article:view', '查看文章', 'article', 'view'],
  ['article:admin', '后台查看文章', 'article', 'admin'],
  ['article:manage', '管理文章', 'article', 'manage'],
  ['article:review', '审核文章', 'article', 'review'],
  ['banner:admin', '后台查看Banner', 'banner', 'admin'],
  ['banner:manage', '管理Banner', 'banner', 'manage'],
  ['navigation:admin', '后台查看导航', 'navigation', 'admin'],
  ['navigation:manage', '管理导航', 'navigation', 'manage'],
  ['friendlink:admin', '后台查看友链', 'friendlink', 'admin'],
  ['friendlink:manage', '管理友链', 'friendlink', 'manage'],
  ['notification:view', '查看通知', 'notification', 'view'],
  ['notification:admin', '后台查看通知', 'notification', 'admin'],
  ['notification:manage', '管理通知', 'notification', 'manage'],
  ['audit:view', '查看审计日志', 'audit', 'view'],
  ['audit:admin', '后台查看操作日志', 'audit', 'admin'],
  ['setting:view', '查看系统配置', 'setting', 'view'],
  ['setting:manage', '管理系统配置', 'setting', 'manage'],
  ['backup:admin', '后台查看备份', 'backup', 'admin'],
  ['backup:manage', '管理备份', 'backup', 'manage'],
  ['stats:view', '查看统计', 'stats', 'view'],
] as const

const SETTINGS = [
  { key: 'site.name', value: { value: '中华宗亲汇' }, category: 'site', description: '站点名称' },
  {
    key: 'site.slogan',
    value: { value: '天下宗亲一家亲' },
    category: 'site',
    description: '品牌口号',
  },
  {
    key: 'charity.disclaimer',
    value: { value: '本平台不具备公开募捐资格，不开展资金募集' },
    category: 'compliance',
    description: '公益页面合规声明',
  },
  {
    key: 'security.password_min_length',
    value: { value: 12 },
    category: 'security',
    description: '密码最小长度',
  },
]

const ARTICLE_CATEGORIES = [
  { name: '新闻动态', slug: 'news' },
  { name: '家族文化', slug: 'culture' },
  { name: '族谱研究', slug: 'genealogy-research' },
  { name: '宗祠文化', slug: 'hall-culture' },
  { name: '家风家训', slug: 'family-values' },
  { name: '家族人物', slug: 'person' },
]

const ENTERPRISE_CATEGORIES = ['宗亲企业', '文化服务', '族谱服务', '公益活动', '其他']

const NAVIGATION = [
  { title: '首页', url: '/' },
  { title: '宗亲社区', url: '/community' },
  { title: '姓氏大全', url: '/surnames' },
  { title: '百家族谱', url: '/genealogy' },
  { title: '宗亲组织', url: '/organizations' },
  { title: '宗亲企业', url: '/enterprises' },
  { title: '公益互助', url: '/charity' },
  { title: '宗亲活动', url: '/events' },
  { title: '宗亲文化', url: '/culture' },
  { title: '用户中心', url: '/member' },
]

// 传统《百家姓》前 100 姓，仅录汉字；拼音、起源留空并标记待核实，杜绝编造史料。
const SURNAMES = [
  '赵',
  '钱',
  '孙',
  '李',
  '周',
  '吴',
  '郑',
  '王',
  '冯',
  '陈',
  '褚',
  '卫',
  '蒋',
  '沈',
  '韩',
  '杨',
  '朱',
  '秦',
  '尤',
  '许',
  '何',
  '吕',
  '施',
  '张',
  '孔',
  '曹',
  '严',
  '华',
  '金',
  '魏',
  '陶',
  '姜',
  '戚',
  '谢',
  '邹',
  '喻',
  '柏',
  '水',
  '窦',
  '章',
  '云',
  '苏',
  '潘',
  '葛',
  '奚',
  '范',
  '彭',
  '郎',
  '鲁',
  '韦',
  '昌',
  '马',
  '苗',
  '凤',
  '花',
  '方',
  '俞',
  '任',
  '袁',
  '柳',
  '酆',
  '鲍',
  '史',
  '唐',
  '费',
  '廉',
  '岑',
  '薛',
  '雷',
  '贺',
  '倪',
  '汤',
  '滕',
  '殷',
  '罗',
  '毕',
  '郝',
  '邬',
  '安',
  '常',
  '乐',
  '于',
  '时',
  '傅',
  '皮',
  '卞',
  '齐',
  '康',
  '伍',
  '余',
  '元',
  '卜',
  '顾',
  '孟',
  '平',
  '黄',
  '和',
  '穆',
  '萧',
  '尹',
]

async function main() {
  for (const role of ROLES) {
    await prisma.role.upsert({
      where: { code: role.code },
      update: { name: role.name, level: role.level },
      create: role,
    })
  }

  for (const [code, name, module, action] of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code },
      update: { name, module, action },
      create: { code, name, module, action },
    })
  }

  const allPermissions = await prisma.permission.findMany()
  const permissionByCode = new Map(allPermissions.map((item) => [item.code, item]))

  // 角色权限矩阵：超级管理员全量；其余按职责最小授权
  const ROLE_PERMISSIONS: Record<string, string[]> = {
    SUPER_ADMIN: allPermissions.map((item) => item.code),
    PLATFORM_ADMIN: allPermissions
      .filter((item) => item.code !== 'role:manage' && item.code !== 'permission:manage')
      .map((item) => item.code),
    CONTENT_REVIEWER: [
      'post:view',
      'post:admin',
      'post:review',
      'comment:view',
      'comment:admin',
      'comment:review',
      'report:view',
      'report:admin',
      'report:handle',
      'article:view',
      'article:admin',
      'article:review',
      'banner:admin',
      'navigation:admin',
      'friendlink:admin',
      'charity:view',
      'charity:review',
      'event:view',
      'event:review',
      'verification:review',
    ],
    REGION_ADMIN: [
      'user:view',
      'verification:review',
      'organization:view',
      'organization:manage',
      'organization:review',
      'enterprise:view',
      'enterprise:review',
      'business:view',
      'business:review',
      'post:view',
      'post:admin',
      'post:review',
      'comment:view',
      'comment:admin',
      'comment:review',
      'report:view',
      'report:admin',
      'report:handle',
      'event:view',
      'stats:view',
    ],
    CLAN_ADMIN: [
      'clan:view',
      'clan:manage',
      'genealogy:view',
      'genealogy:manage',
      'verification:review',
    ],
    ORG_LEADER: [
      'organization:view',
      'organization:manage',
      'event:view',
      'event:manage',
      'verification:review',
    ],
    VERIFIED_MEMBER: ['post:create', 'comment:view', 'surname:view'],
    USER: ['surname:view', 'post:view'],
  }

  for (const [roleCode, codes] of Object.entries(ROLE_PERMISSIONS)) {
    const role = await prisma.role.findUnique({ where: { code: roleCode } })
    if (!role) continue
    for (const code of codes) {
      const permission = permissionByCode.get(code)
      if (!permission) continue
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      })
    }
  }

  for (const setting of SETTINGS) {
    await prisma.systemSetting.upsert({ where: { key: setting.key }, update: {}, create: setting })
  }

  for (const category of ARTICLE_CATEGORIES) {
    await prisma.articleCategory.upsert({
      where: { slug: category.slug },
      update: {},
      create: category,
    })
  }

  for (const name of ENTERPRISE_CATEGORIES) {
    await prisma.enterpriseCategory.upsert({ where: { name }, update: {}, create: { name } })
  }

  for (const [index, item] of NAVIGATION.entries()) {
    const existing = await prisma.navigationItem.findFirst({
      where: { title: item.title, position: 'HEADER' },
    })
    if (!existing) {
      await prisma.navigationItem.create({
        data: { ...item, position: 'HEADER', sortOrder: index * 10 },
      })
    }
  }

  for (const [index, name] of SURNAMES.entries()) {
    await prisma.surname.upsert({
      where: { name },
      update: {},
      create: {
        name,
        sortOrder: index + 1,
        verificationStatus: 'UNVERIFIED',
        status: 'ACTIVE',
      },
    })
  }

  // 超级管理员角色：角色 upsert 之后取回，用于给初始管理员绑定全量权限角色。
  const superRole = await prisma.role.findUnique({
    where: { code: 'SUPER_ADMIN' },
  })
  if (!superRole) throw new Error('种子数据异常：SUPER_ADMIN 角色未创建')

  const adminUsername = process.env.SEED_ADMIN_USERNAME ?? 'admin'
  const adminPassword = process.env.SEED_ADMIN_PASSWORD
  if (!adminPassword || adminPassword.startsWith('replace_') || adminPassword.length < 12) {
    throw new Error('必须通过 SEED_ADMIN_PASSWORD 环境变量提供至少 12 位的强密码，禁止使用默认密码')
  }

  const existingAdmin = await prisma.user.findUnique({ where: { username: adminUsername } })
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 12)
    const admin = await prisma.user.create({
      data: {
        username: adminUsername,
        email: process.env.SEED_ADMIN_EMAIL ?? 'admin@example.com',
        passwordHash,
        status: 'ACTIVE',
        profile: { create: {} },
      },
    })
    await prisma.auditLog.create({
      data: {
        actorId: admin.id,
        actorName: adminUsername,
        module: 'system',
        action: 'system:seed_admin_created',
        result: 'SUCCESS',
      },
    })
    console.log(`管理员账号 ${adminUsername} 已创建（密码来自环境变量，未写入源码）`)
  } else {
    console.log(`管理员账号 ${adminUsername} 已存在，跳过创建（seed 不覆盖已有密码）`)
  }

  // 角色绑定幂等：即便管理员已存在（例如旧版本 seed 失败留下的半初始化账号），
  // 也确保 SUPER_ADMIN 角色存在，避免生产首次部署后管理员无任何权限。
  const boundAdmin = await prisma.user.findUnique({ where: { username: adminUsername } })
  if (boundAdmin) {
    const existingBinding = await prisma.userRole.findFirst({
      where: { userId: boundAdmin.id, roleId: superRole.id, scopeType: 'ALL' },
    })
    if (!existingBinding) {
      await prisma.userRole.create({
        data: { userId: boundAdmin.id, roleId: superRole.id, scopeType: 'ALL' },
      })
      console.log(`管理员账号 ${adminUsername} 已补绑 SUPER_ADMIN 角色`)
    }
  }

  console.log(
    `Seed 完成：${ROLES.length} 个角色、${PERMISSIONS.length} 个权限、${SURNAMES.length} 个姓氏、${ARTICLE_CATEGORIES.length} 个文章分类`,
  )
}

main()
  .catch((error) => {
    console.error('Seed 失败：', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
