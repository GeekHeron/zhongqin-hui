import { defineAsyncComponent, type Component } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'

/** 已接入真实 API 的管理页面，未列出的菜单继续走占位页。 */
const SPECIAL_VIEWS: Record<string, Component> = {
  用户管理: defineAsyncComponent(() => import('../views/AdminUsersView.vue')),
  宗亲认证管理: defineAsyncComponent(() => import('../views/AdminVerificationsView.vue')),
  角色管理: defineAsyncComponent(() => import('../views/AdminRolesView.vue')),
  权限管理: defineAsyncComponent(() => import('../views/AdminPermissionsView.vue')),
  姓氏管理: defineAsyncComponent(() => import('../views/AdminSurnamesView.vue')),
  家族管理: defineAsyncComponent(() => import('../views/AdminClansView.vue')),
  族谱管理: defineAsyncComponent(() => import('../views/AdminGenealogyPersonsView.vue')),
  支系管理: defineAsyncComponent(() => import('../views/AdminClanBranchesView.vue')),
  宗亲组织管理: defineAsyncComponent(() => import('../views/AdminOrganizationsView.vue')),
  组织入驻审核: defineAsyncComponent(
    () => import('../views/AdminOrganizationApplicationsView.vue'),
  ),
  企业管理: defineAsyncComponent(() => import('../views/AdminEnterprisesView.vue')),
  企业入驻审核: defineAsyncComponent(() => import('../views/AdminEnterpriseApplicationsView.vue')),
  招聘管理: defineAsyncComponent(() => import('../views/AdminJobsView.vue')),
  商务合作管理: defineAsyncComponent(() => import('../views/AdminBusinessProjectsView.vue')),
  公益项目管理: defineAsyncComponent(() => import('../views/AdminCharityProjectsView.vue')),
  活动管理: defineAsyncComponent(() => import('../views/AdminEventsView.vue')),
  活动报名管理: defineAsyncComponent(() => import('../views/AdminEventRegistrationsView.vue')),
  社区动态管理: defineAsyncComponent(() => import('../views/AdminPostsView.vue')),
  评论管理: defineAsyncComponent(() => import('../views/AdminCommentsView.vue')),
  举报管理: defineAsyncComponent(() => import('../views/AdminReportsView.vue')),
  文章管理: defineAsyncComponent(() => import('../views/AdminArticlesView.vue')),
  新闻管理: defineAsyncComponent(() => import('../views/AdminNewsView.vue')),
  Banner管理: defineAsyncComponent(() => import('../views/AdminBannersView.vue')),
  网站导航管理: defineAsyncComponent(() => import('../views/AdminNavigationView.vue')),
  友情链接管理: defineAsyncComponent(() => import('../views/AdminFriendLinksView.vue')),
  消息通知管理: defineAsyncComponent(() => import('../views/AdminNotificationsView.vue')),
  操作日志: defineAsyncComponent(() => import('../views/AdminAuditLogsView.vue')),
  系统配置: defineAsyncComponent(() => import('../views/AdminSettingsView.vue')),
  数据备份管理: defineAsyncComponent(() => import('../views/AdminBackupsView.vue')),
}

const modules = [
  { group: '用户与权限', items: ['用户管理', '宗亲认证管理', '角色管理', '权限管理'] },
  {
    group: '宗亲体系',
    items: ['姓氏管理', '家族管理', '族谱管理', '支系管理', '宗亲组织管理', '组织入驻审核'],
  },
  { group: '社区运营', items: ['社区动态管理', '评论管理', '举报管理', '消息通知管理'] },
  {
    group: '商务与公益',
    items: ['企业管理', '企业入驻审核', '招聘管理', '商务合作管理', '公益项目管理'],
  },
  {
    group: '活动与内容',
    items: [
      '活动管理',
      '活动报名管理',
      '文章管理',
      '新闻管理',
      'Banner管理',
      '网站导航管理',
      '友情链接管理',
    ],
  },
  { group: '系统', items: ['操作日志', '系统配置', '数据备份管理'] },
] as const

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'admin-login',
    component: () => import('../views/auth/LoginView.vue'),
    meta: { title: '后台登录', public: true },
  },
  {
    path: '/',
    name: 'dashboard',
    component: () => import('../views/DashboardView.vue'),
    meta: { title: '数据驾驶舱' },
  },
  ...modules.flatMap((group) =>
    group.items.map(
      (item, index) =>
        ({
          path: `/${group.group}-${index}-${item}`,
          name: `${group.group}-${item}`,
          component: SPECIAL_VIEWS[item] ?? (() => import('../views/BuildingView.vue')),
          meta: { title: item, group: group.group },
        }) as RouteRecordRaw,
    ),
  ),
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('../views/BuildingView.vue'),
    meta: { title: '页面不存在' },
  },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.afterEach((to) => {
  document.title = `${(to.meta.title as string) ?? '管理后台'} - 中华宗亲汇`
})
