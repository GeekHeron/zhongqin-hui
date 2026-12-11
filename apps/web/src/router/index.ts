import { createRouter, createWebHistory } from 'vue-router'
import { useHead } from '../composables/useHead'
import type { RouteRecordRaw } from 'vue-router'

const buildingModules: ReadonlyArray<{ path: string; name: string; title: string }> = []

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: () => import('../pages/HomePage.vue'),
    meta: { title: '首页', description: '连接天下宗亲，传承中华家风，共享宗亲资源' },
  },
  {
    path: '/community',
    name: 'community',
    component: () => import('../pages/community/CommunityPage.vue'),
    meta: { title: '宗亲社区', description: '发布动态，联络宗亲，分享家族故事' },
  },
  {
    path: '/community/post/:id',
    name: 'post-detail',
    component: () => import('../pages/community/PostDetailPage.vue'),
    meta: { title: '动态详情', description: '宗亲动态详情与评论' },
  },
  {
    path: '/community/new',
    name: 'post-new',
    component: () => import('../pages/community/PostEditPage.vue'),
    meta: { title: '发布动态', description: '发布图文动态' },
  },
  {
    path: '/surnames',
    name: 'surnames',
    component: () => import('../pages/surnames/SurnamesPage.vue'),
    meta: { title: '姓氏大全', description: '探索百家姓氏文化，所有史料标注来源或待核实' },
  },
  {
    path: '/surnames/:id',
    name: 'surname-detail',
    component: () => import('../pages/surnames/SurnameDetailPage.vue'),
    meta: { title: '姓氏详情', description: '姓氏起源、堂号、郡望与字辈' },
  },
  {
    path: '/genealogy',
    name: 'genealogy',
    component: () => import('../pages/genealogy/ClansPage.vue'),
    meta: { title: '百家族谱', description: '家族族谱数字化，寻根问祖' },
  },
  {
    path: '/genealogy/:id',
    name: 'clan-detail',
    component: () => import('../pages/genealogy/ClanDetailPage.vue'),
    meta: { title: '家族主页', description: '家族介绍、族谱人物与世系树' },
  },
  {
    path: '/organizations',
    name: 'organizations',
    component: () => import('../pages/organizations/OrganizationsPage.vue'),
    meta: { title: '宗亲组织', description: '全国宗亲组织门户，按层级与地区联络宗亲' },
  },
  {
    path: '/organizations/:id',
    name: 'organization-detail',
    component: () => import('../pages/organizations/OrganizationDetailPage.vue'),
    meta: { title: '组织门户', description: '组织介绍、负责人、公告与成员' },
  },
  {
    path: '/enterprises',
    name: 'enterprises',
    component: () => import('../pages/enterprises/EnterprisesPage.vue'),
    meta: { title: '宗亲企业', description: '宗亲企业资源展示与合作，商业推广属性明确标注' },
  },
  {
    path: '/enterprises/:id',
    name: 'enterprise-detail',
    component: () => import('../pages/enterprises/EnterpriseDetailPage.vue'),
    meta: { title: '企业详情', description: '企业介绍、招聘与商务合作' },
  },
  {
    path: '/charity',
    name: 'charity',
    component: () => import('../pages/civic/CharityPage.vue'),
    meta: { title: '公益互助', description: '助学、敬老与困难帮扶信息；不开展公开募捐' },
  },
  {
    path: '/charity/:id',
    name: 'charity-detail',
    component: () => import('../pages/civic/CharityDetailPage.vue'),
    meta: { title: '公益项目详情', description: '公益项目进展与合作机构' },
  },
  {
    path: '/events',
    name: 'events',
    component: () => import('../pages/civic/EventsPage.vue'),
    meta: { title: '宗亲活动', description: '宗亲聚会、文化活动与报名' },
  },
  {
    path: '/events/:id',
    name: 'event-detail',
    component: () => import('../pages/civic/EventDetailPage.vue'),
    meta: { title: '活动详情', description: '活动报名与签到' },
  },
  {
    path: '/culture',
    name: 'culture',
    component: () => import('../pages/culture/CulturePage.vue'),
    meta: { title: '宗亲文化', description: '家风家训、祖训文化与家族历史，所有内容标注来源' },
  },
  {
    path: '/culture/:id',
    name: 'article-detail',
    component: () => import('../pages/culture/ArticleDetailPage.vue'),
    meta: { title: '文化文章', description: '宗亲文化文章详情' },
  },
  ...buildingModules.map(
    (item) =>
      ({
        path: `/${item.path}`,
        name: item.name,
        component: () => import('../pages/BuildingPage.vue'),
        meta: {
          title: item.title,
          description: `${item.title} - 中华宗亲汇`,
          building: item.title,
        },
      }) as RouteRecordRaw,
  ),
  {
    path: '/login',
    name: 'login',
    component: () => import('../pages/LoginPage.vue'),
    meta: { title: '登录', description: '登录中华宗亲汇', public: true },
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('../pages/RegisterPage.vue'),
    meta: { title: '注册', description: '注册中华宗亲汇账号', public: true },
  },
  {
    path: '/member',
    name: 'member',
    component: () => import('../pages/MemberPage.vue'),
    meta: { title: '用户中心', description: '我的宗亲账号与个人资料' },
  },
  ...[
    { path: 'privacy', title: '隐私政策', description: '中华宗亲汇隐私政策说明' },
    { path: 'terms', title: '用户协议', description: '中华宗亲汇用户协议说明' },
    { path: 'disclaimer', title: '免责声明', description: '中华宗亲汇免责声明与合规说明' },
  ].map(
    (item) =>
      ({
        path: `/legal/${item.path}`,
        name: `legal-${item.path}`,
        component: () => import('../pages/BuildingPage.vue'),
        meta: {
          title: item.title,
          description: item.description,
          building: item.title,
        },
      }) as RouteRecordRaw,
  ),
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('../pages/NotFoundPage.vue'),
    meta: { title: '页面不存在', description: '您访问的页面不存在' },
  },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

router.afterEach((to) => {
  const title = to.meta.title as string | undefined
  const description = to.meta.description as string | undefined
  const pageTitle = title ? `${title} - 中华宗亲汇` : '中华宗亲汇'
  const pageDescription = description ?? '连接天下宗亲，传承中华家风'
  useHead({
    title: pageTitle,
    description: pageDescription,
    canonical: window.location.origin + to.fullPath,
    robots: to.path.startsWith('/member') ? 'noindex,nofollow' : 'index,follow',
    ogType: 'website',
    ogTitle: pageTitle,
    ogDescription: pageDescription,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: pageTitle,
      description: pageDescription,
      url: window.location.origin + to.fullPath,
      publisher: { '@type': 'Organization', name: '中华宗亲汇', slogan: '天下宗亲一家亲' },
    },
  })
})
