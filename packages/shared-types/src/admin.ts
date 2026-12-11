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

/** 后台用户管理：只返回运营必需的字段，敏感字段一律脱敏。 */
export interface AdminUserRoleView {
  roleCode: string
  roleName: string
  scopeType: string
  scopeId: string | null
  scopeValue: string | null
}

export interface AdminUserView {
  id: string
  username: string
  email: string | null
  status: string
  realName: string | null
  surnameName: string | null
  nativePlace: string | null
  verificationStatus: string | null
  roles: AdminUserRoleView[]
  lastLoginAt: string | null
  createdAt: string
}

export interface AdminAuditLogView {
  id: string
  action: string
  module: string
  actorName: string | null
  result: string
  reason: string | null
  createdAt: string
  // 以下字段仅操作日志专用页返回；其他模块的详情内嵌审计摘要不包含这些字段
  actorId?: string | null
  targetType?: string | null
  targetId?: string | null
  beforeData?: unknown
  afterData?: unknown
  ip?: string | null
  userAgent?: string | null
}

export interface AdminUserDetail extends AdminUserView {
  auditLogs: AdminAuditLogView[]
}

export interface AdminRoleOption {
  code: string
  name: string
  level: number
  isSystem: boolean
  description: string | null
}

export interface UpdateUserStatusRequest {
  status: 'ACTIVE' | 'DISABLED' | 'PENDING'
}

export interface UserRoleAssignmentRequest {
  roleCode: string
  scopeType?: 'ALL' | 'REGION' | 'CLAN' | 'ORGANIZATION' | 'SELF'
  scopeId?: string
  scopeValue?: string
}

export interface AssignUserRolesRequest {
  roles: UserRoleAssignmentRequest[]
}

export interface VerificationReviewRecordView {
  id: string
  action: string
  fromStatus: string | null
  toStatus: string | null
  reviewerName: string | null
  note: string | null
  createdAt: string
}

export interface VerificationRecordsView {
  reviewRecords: VerificationReviewRecordView[]
  auditLogs: AdminAuditLogView[]
}

/** 后台角色与权限管理。 */
export interface AdminRoleView {
  id: string
  code: string
  name: string
  description: string | null
  level: number
  isSystem: boolean
  userCount: number
  permissionCodes: string[]
  createdAt: string
  updatedAt: string
}

export interface AdminRoleDetail extends AdminRoleView {
  auditLogs: AdminAuditLogView[]
}

export interface CreateRoleRequest {
  code: string
  name: string
  description?: string
  level?: number
}

export interface UpdateRoleRequest {
  name: string
  description?: string
  level?: number
}

export interface AssignRolePermissionsRequest {
  permissionCodes: string[]
}

export interface AdminPermissionView {
  id: string
  code: string
  name: string
  module: string
  action: string
  description: string | null
  roleCount: number
  createdAt: string
}

export interface AdminPermissionDetail extends AdminPermissionView {
  auditLogs: AdminAuditLogView[]
}

export interface AdminPermissionModule {
  module: string
  count: number
}

export interface CreatePermissionRequest {
  code: string
  name: string
  module: string
  action: string
  description?: string
}

export interface UpdatePermissionRequest {
  name: string
  module: string
  action: string
  description?: string
}

/** 后台姓氏管理：史料字段必须带来源，未核实内容不得对外展示为事实。 */
export interface AdminSurnameView {
  id: string
  name: string
  pinyin: string | null
  origin: string | null
  history: string | null
  hallNames: string[]
  ancestralSeats: string[]
  generationPoems: string[]
  source: string | null
  verificationStatus: string
  status: string
  sortOrder: number
  viewCount: number
  clanCount: number
  organizationCount: number
  createdAt: string
  updatedAt: string
}

export interface AdminSurnameDetail extends AdminSurnameView {
  auditLogs: AdminAuditLogView[]
}

export interface CreateSurnameRequest {
  name: string
  pinyin?: string
  origin?: string
  history?: string
  hallNames?: string[]
  ancestralSeats?: string[]
  generationPoems?: string[]
  source?: string
  verificationStatus?: string
  status?: string
  sortOrder?: number
}

export interface UpdateSurnameRequest {
  pinyin?: string
  origin?: string
  history?: string
  hallNames?: string[]
  ancestralSeats?: string[]
  generationPoems?: string[]
  source?: string
  verificationStatus?: string
  status?: string
  sortOrder?: number
}

/** 后台家族管理。 */
export interface AdminReviewRecordView {
  id: string
  action: string
  fromStatus: string | null
  toStatus: string | null
  reviewerName: string | null
  note: string | null
  createdAt: string
}

export interface AdminClanView {
  id: string
  name: string
  surnameId: string
  surnameName: string | null
  ancestor: string | null
  nativePlace: string | null
  hallName: string | null
  generationPoem: string | null
  introduction: string | null
  visibility: string
  status: string
  createdBy: string | null
  branchCount: number
  memberCount: number
  personCount: number
  createdAt: string
  updatedAt: string
}

export interface AdminClanDetail extends AdminClanView {
  reviewRecords: AdminReviewRecordView[]
  auditLogs: AdminAuditLogView[]
}

export interface CreateAdminClanRequest {
  name: string
  surnameId: string
  ancestor?: string
  nativePlace?: string
  hallName?: string
  generationPoem?: string
  introduction?: string
  visibility?: string
  status?: string
}

export interface UpdateAdminClanRequest {
  name?: string
  surnameId?: string
  ancestor?: string
  nativePlace?: string
  hallName?: string
  generationPoem?: string
  introduction?: string
  visibility?: string
  status?: string
}

/** 后台族谱人物管理。 */
export interface AdminGenealogyPersonView {
  id: string
  clanId: string
  clanName: string | null
  branchId: string | null
  branchName: string | null
  name: string
  gender: string
  birthYear: number | null
  deathYear: number | null
  isLiving: boolean
  generationNo: number | null
  biography: string | null
  nativePlace: string | null
  privacyLevel: string
  source: string | null
  verificationStatus: string
  linkedUserId: string | null
  createdBy: string | null
  relationCount: number
  createdAt: string
  updatedAt: string
}

export interface AdminGenealogyPersonDetail extends AdminGenealogyPersonView {
  auditLogs: AdminAuditLogView[]
}

export interface CreateAdminGenealogyPersonRequest {
  clanId: string
  name: string
  gender?: string
  birthYear?: number
  deathYear?: number
  isLiving?: boolean
  generationNo?: number
  biography?: string
  nativePlace?: string
  privacyLevel?: string
  source?: string
  verificationStatus?: string
  branchId?: string
}

export interface UpdateAdminGenealogyPersonRequest {
  name?: string
  gender?: string
  birthYear?: number
  deathYear?: number
  isLiving?: boolean
  generationNo?: number
  biography?: string
  nativePlace?: string
  privacyLevel?: string
  source?: string
  verificationStatus?: string
  branchId?: string
}

/** 后台支系管理。 */
export interface AdminClanBranchView {
  id: string
  clanId: string
  clanName: string | null
  parentId: string | null
  parentName: string | null
  name: string
  generationStart: number | null
  description: string | null
  sortOrder: number
  childCount: number
  memberCount: number
  personCount: number
  createdAt: string
  updatedAt: string
}

export interface AdminClanBranchTreeNode extends AdminClanBranchView {
  children: AdminClanBranchTreeNode[]
}

export interface AdminClanBranchDetail extends AdminClanBranchView {
  auditLogs: AdminAuditLogView[]
}

export interface CreateAdminClanBranchRequest {
  clanId: string
  name: string
  parentId?: string
  generationStart?: number
  description?: string
  sortOrder?: number
}

export interface UpdateAdminClanBranchRequest {
  parentId?: string | null
  name?: string
  generationStart?: number | null
  description?: string | null
  sortOrder?: number
}

/** 后台宗亲组织管理。 */
export interface AdminOrganizationView {
  id: string
  name: string
  orgType: string
  parentId: string | null
  parentName: string | null
  surnameId: string | null
  surnameName: string | null
  province: string | null
  city: string | null
  county: string | null
  leaderName: string | null
  leaderUsername: string | null
  introduction: string | null
  status: string
  memberCount: number
  childCount: number
  announcementCount: number
  createdBy: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminOrganizationTreeNode extends AdminOrganizationView {
  children: AdminOrganizationTreeNode[]
}

export interface AdminOrganizationDetail extends AdminOrganizationView {
  auditLogs: AdminAuditLogView[]
}

export interface CreateAdminOrganizationRequest {
  name: string
  orgType: string
  parentId?: string
  surnameId?: string
  province?: string
  city?: string
  county?: string
  leaderName?: string
  leaderUserId?: string
  contactPhone?: string
  introduction?: string
  status?: string
}

export interface UpdateAdminOrganizationRequest {
  name?: string
  orgType?: string
  parentId?: string | null
  surnameId?: string
  province?: string
  city?: string
  county?: string
  leaderName?: string
  leaderUserId?: string
  contactPhone?: string
  introduction?: string
  status?: string
}

/** 后台组织入驻审核详情。 */
export interface AdminOrganizationApplicationDetail {
  id: string
  userId: string
  applicantName: string
  desiredName: string
  orgType: string
  region: string
  leaderName: string | null
  description: string | null
  reviewStatus: string
  reviewNote: string | null
  reviewerName: string | null
  reviewedAt: string | null
  createdAt: string
  reviewRecords: AdminReviewRecordView[]
  auditLogs: AdminAuditLogView[]
}

/** 后台企业管理与入驻审核。 */
export interface AdminEnterpriseView {
  id: string
  name: string
  categoryId: string
  categoryName: string | null
  industry: string | null
  province: string | null
  city: string | null
  introduction: string | null
  contactName: string | null
  website: string | null
  isCommercial: boolean
  status: string
  ownerUserId: string
  ownerName: string | null
  jobCount: number
  projectCount: number
  createdBy: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminEnterpriseDetail extends AdminEnterpriseView {
  auditLogs: AdminAuditLogView[]
}

export interface CreateAdminEnterpriseRequest {
  name: string
  categoryId: string
  industry?: string
  province?: string
  city?: string
  introduction?: string
  contactName?: string
  contactPhone?: string
  website?: string
  ownerUserId: string
  status?: string
}

export interface UpdateAdminEnterpriseRequest {
  name?: string
  categoryId?: string
  industry?: string
  province?: string
  city?: string
  introduction?: string
  contactName?: string
  contactPhone?: string
  website?: string
  status?: string
}

export interface AdminEnterpriseApplicationDetail {
  id: string
  userId: string
  applicantName: string
  companyName: string
  categoryName: string | null
  region: string
  description: string | null
  reviewStatus: string
  reviewNote: string | null
  reviewerName: string | null
  reviewedAt: string | null
  createdAt: string
  reviewRecords: AdminReviewRecordView[]
  auditLogs: AdminAuditLogView[]
}

/** 后台招聘管理。 */
export interface AdminJobView {
  id: string
  enterpriseId: string
  enterpriseName: string | null
  title: string
  jobType: string
  location: string | null
  salaryMin: number | null
  salaryMax: number | null
  salaryUnit: string | null
  requirement: string | null
  description: string | null
  status: string
  expiresAt: string | null
  province: string | null
  city: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminJobDetail extends AdminJobView {
  reviewRecords: AdminReviewRecordView[]
  auditLogs: AdminAuditLogView[]
}

/** 后台商务合作项目管理。商业项目必须明确标注商业属性，禁止混入公益栏目。 */
export interface AdminBusinessProjectView {
  id: string
  enterpriseId: string
  enterpriseName: string | null
  title: string
  projectType: string
  region: string | null
  budget: string | null
  description: string | null
  isCommercial: boolean
  status: string
  province: string | null
  city: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminBusinessProjectDetail extends AdminBusinessProjectView {
  reviewRecords: AdminReviewRecordView[]
  auditLogs: AdminAuditLogView[]
}

export interface CreateAdminBusinessProjectRequest {
  enterpriseId: string
  title: string
  projectType: 'COOPERATION' | 'INVESTMENT' | 'SUPPLY' | 'OTHER'
  region?: string
  budget?: string
  description?: string
  status?: 'DRAFT' | 'PENDING' | 'PUBLISHED'
}

export interface UpdateAdminBusinessProjectRequest {
  title?: string
  projectType?: 'COOPERATION' | 'INVESTMENT' | 'SUPPLY' | 'OTHER'
  region?: string
  budget?: string
  description?: string
  status?: 'DRAFT' | 'PENDING' | 'CLOSED' | 'REJECTED'
}

/** 后台公益项目管理。合规红线：不设置任何募捐、支付、资金募集字段或接口。 */
export interface AdminCharityUpdateView {
  id: string
  title: string
  content: string
  progressPercent: number | null
  createdByName: string | null
  createdAt: string
}

export interface AdminCharityProjectView {
  id: string
  title: string
  category: string
  organizer: string
  partnerOrgId: string | null
  partnerOrgName: string | null
  targetGroup: string | null
  goalDescription: string | null
  progressDescription: string | null
  disclaimer: string
  status: string
  updateCount: number
  reviewerName: string | null
  reviewedAt: string | null
  reviewNote: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminCharityProjectDetail extends AdminCharityProjectView {
  updates: AdminCharityUpdateView[]
  reviewRecords: AdminReviewRecordView[]
  auditLogs: AdminAuditLogView[]
}

export interface CreateAdminCharityProjectRequest {
  title: string
  category: 'EDUCATION' | 'ELDERLY' | 'POOR_RELIEF' | 'OTHER'
  organizer: string
  partnerOrgId?: string
  targetGroup?: string
  goalDescription?: string
  progressDescription?: string
  status?: 'DRAFT' | 'PENDING'
}

export interface UpdateAdminCharityProjectRequest {
  title?: string
  category?: 'EDUCATION' | 'ELDERLY' | 'POOR_RELIEF' | 'OTHER'
  organizer?: string
  partnerOrgId?: string
  targetGroup?: string
  goalDescription?: string
  progressDescription?: string
}

export interface CreateAdminCharityUpdateRequest {
  title: string
  content: string
  progressPercent?: number
}

/** 后台活动管理。时间、人数与状态流转均由服务端校验。 */
export interface AdminEventView {
  id: string
  title: string
  category: string
  organizerId: string | null
  organizerName: string | null
  clanId: string | null
  clanName: string | null
  startAt: string
  endAt: string
  location: string
  province: string | null
  city: string | null
  status: string
  maxAttendees: number | null
  registrationDeadline: string | null
  registrationCount: number
  confirmedCount: number
  checkinCount: number
  createdByName: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminEventDetail extends AdminEventView {
  description: string | null
  summary: string | null
  reviewRecords: AdminReviewRecordView[]
  auditLogs: AdminAuditLogView[]
}

export interface CreateAdminEventRequest {
  title: string
  category: 'REUNION' | 'CULTURE' | 'CHARITY' | 'BUSINESS' | 'OTHER'
  organizerId?: string
  clanId?: string
  startAt: string
  endAt: string
  location: string
  province?: string
  city?: string
  description?: string
  maxAttendees?: number
  registrationDeadline?: string
  status?: 'DRAFT' | 'PENDING'
}

export interface UpdateAdminEventRequest {
  title?: string
  category?: 'REUNION' | 'CULTURE' | 'CHARITY' | 'BUSINESS' | 'OTHER'
  organizerId?: string
  clanId?: string
  startAt?: string
  endAt?: string
  location?: string
  province?: string
  city?: string
  description?: string
  maxAttendees?: number
  registrationDeadline?: string
}

/** 后台活动报名管理。手机号仅以哈希存储，后台不展示明文。 */
export interface AdminEventRegistrationView {
  id: string
  eventId: string
  eventTitle: string
  eventStartAt: string
  eventStatus: string
  userId: string
  username: string | null
  name: string
  phoneOnFile: boolean
  attendeeCount: number
  status: string
  note: string | null
  checkedInAt: string | null
  registeredAt: string
  createdAt: string
}

export interface AdminEventRegistrationDetail extends AdminEventRegistrationView {
  checkinBy: string | null
  auditLogs: AdminAuditLogView[]
}

export interface DecideAdminEventRegistrationRequest {
  status: 'CONFIRMED' | 'CANCELLED'
  note?: string
}

/** 后台社区动态管理。状态变更走审核动作，编辑接口不直接发布。 */
export interface AdminPostView {
  id: string
  authorId: string
  authorName: string
  title: string | null
  content: string
  status: string
  visibility: string
  topicId: string | null
  topicName: string | null
  clanId: string | null
  organizationId: string | null
  regionProvince: string | null
  regionCity: string | null
  likeCount: number
  commentCount: number
  favoriteCount: number
  shareCount: number
  images: string[]
  reviewedByName: string | null
  reviewedAt: string | null
  reviewNote: string | null
  createdAt: string
  publishedAt: string | null
  updatedAt: string
}

export interface AdminPostDetail extends AdminPostView {
  reviewRecords: AdminReviewRecordView[]
  auditLogs: AdminAuditLogView[]
}

export interface UpdateAdminPostRequest {
  title?: string
  content?: string
  visibility?: 'PUBLIC' | 'MEMBERS' | 'PRIVATE'
  topicId?: string
  regionProvince?: string
  regionCity?: string
}

/** 后台评论管理。 */
export interface AdminCommentView {
  id: string
  postId: string
  postTitle: string | null
  userId: string
  userName: string
  parentId: string | null
  parentContent: string | null
  content: string
  status: string
  likeCount: number
  createdAt: string
  updatedAt: string
}

export interface AdminCommentDetail extends AdminCommentView {
  auditLogs: AdminAuditLogView[]
}

/** 后台举报管理。处理结论必填，处理轨迹写入审计日志。 */
export interface AdminReportView {
  id: string
  reporterId: string
  reporterName: string | null
  targetType: string
  targetId: string
  targetSummary: string | null
  reason: string
  description: string | null
  status: string
  handlerName: string | null
  handledAt: string | null
  handleNote: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminReportDetail extends AdminReportView {
  auditLogs: AdminAuditLogView[]
}

export interface HandleAdminReportRequest {
  status: 'PROCESSING' | 'RESOLVED' | 'REJECTED'
  note?: string
}

/** 后台文章管理。新闻为 category.slug=news 的文章子集，共用同一数据结构。 */
export interface AdminArticleView {
  id: string
  title: string
  summary: string | null
  content: string
  categoryId: string
  categoryName: string | null
  categorySlug: string | null
  authorId: string | null
  authorName: string | null
  source: string | null
  verificationStatus: string
  status: string
  viewCount: number
  publishedAt: string | null
  reviewerName: string | null
  reviewedAt: string | null
  reviewNote: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminArticleDetail extends AdminArticleView {
  reviewRecords: AdminReviewRecordView[]
  auditLogs: AdminAuditLogView[]
}

export interface CreateAdminArticleRequest {
  title: string
  content: string
  summary?: string
  categoryId?: string
  authorId?: string
  source?: string
  verificationStatus?: 'UNVERIFIED' | 'VERIFIED'
  status?: 'DRAFT' | 'PENDING'
}

export interface UpdateAdminArticleRequest {
  title?: string
  content?: string
  summary?: string
  source?: string
  verificationStatus?: 'UNVERIFIED' | 'VERIFIED'
}

/** 后台 Banner 管理。Banner 表无软删除字段，删除为物理删除并写审计日志。 */
export interface AdminBannerView {
  id: string
  title: string
  imageFileId: string
  imageUrl: string | null
  imageOriginalName: string | null
  linkUrl: string | null
  position: string
  sortOrder: number
  startAt: string | null
  endAt: string | null
  status: string
  createdAt: string
  updatedAt: string
}

export interface AdminBannerDetail extends AdminBannerView {
  auditLogs: AdminAuditLogView[]
}

export interface CreateAdminBannerRequest {
  title: string
  imageFileId: string
  linkUrl?: string
  position: 'HOME_HERO' | 'HOME_SIDE' | 'OTHER'
  sortOrder?: number
  startAt?: string
  endAt?: string
  status?: 'ACTIVE' | 'INACTIVE'
}

export interface UpdateAdminBannerRequest {
  title?: string
  imageFileId?: string
  linkUrl?: string
  position?: 'HOME_HERO' | 'HOME_SIDE' | 'OTHER'
  sortOrder?: number
  startAt?: string
  endAt?: string
  status?: 'ACTIVE' | 'INACTIVE'
}

/** 后台网站导航管理。父子必须同位置，禁止自挂与循环引用。 */
export interface AdminNavigationView {
  id: string
  title: string
  url: string
  parentId: string | null
  parentTitle: string | null
  position: string
  isExternal: boolean
  sortOrder: number
  status: string
  childCount: number
  createdAt: string
  updatedAt: string
}

export interface AdminNavigationTreeNode extends AdminNavigationView {
  children: AdminNavigationTreeNode[]
}

export interface AdminNavigationDetail extends AdminNavigationView {
  auditLogs: AdminAuditLogView[]
}

export interface CreateAdminNavigationRequest {
  title: string
  url: string
  parentId?: string
  position: 'HEADER' | 'FOOTER'
  isExternal?: boolean
  sortOrder?: number
  status?: 'ACTIVE' | 'INACTIVE'
}

export interface UpdateAdminNavigationRequest {
  title?: string
  url?: string
  parentId?: string
  position?: 'HEADER' | 'FOOTER'
  isExternal?: boolean
  sortOrder?: number
  status?: 'ACTIVE' | 'INACTIVE'
}

/** 后台友情链接管理。Logo 为可选图片文件，URL 必须是 http(s) 站外链接。 */
export interface AdminFriendLinkView {
  id: string
  name: string
  url: string
  logoFileId: string | null
  logoUrl: string | null
  sortOrder: number
  status: string
  createdAt: string
  updatedAt: string
}

export interface AdminFriendLinkDetail extends AdminFriendLinkView {
  auditLogs: AdminAuditLogView[]
}

export interface CreateAdminFriendLinkRequest {
  name: string
  url: string
  logoFileId?: string
  sortOrder?: number
  status?: 'ACTIVE' | 'INACTIVE'
}

export interface UpdateAdminFriendLinkRequest {
  name?: string
  url?: string
  logoFileId?: string | null
  sortOrder?: number
  status?: 'ACTIVE' | 'INACTIVE'
}

/** 后台消息通知管理。通知按用户归属，后台仅平台管理员可查看。 */
export interface AdminNotificationView {
  id: string
  userId: string
  username: string | null
  type: string
  title: string
  content: string
  relatedType: string | null
  relatedId: string | null
  isRead: boolean
  createdAt: string
}

export interface AdminNotificationDetail extends AdminNotificationView {
  auditLogs: AdminAuditLogView[]
}

export interface CreateAdminNotificationRequest {
  userId: string
  type: 'SYSTEM' | 'COMMENT' | 'LIKE' | 'AUDIT' | 'EVENT' | 'ORGANIZATION'
  title: string
  content: string
  relatedType?: string
  relatedId?: string
}

export interface UpdateAdminNotificationRequest {
  title?: string
  content?: string
}

export interface MarkNotificationsReadRequest {
  ids: string[]
  isRead: boolean
}

/** 后台系统配置：敏感键值以掩码返回，明文不写入响应。 */
export interface AdminSystemSettingView {
  id: string
  key: string
  value: unknown
  category: string
  description: string | null
  sensitive: boolean
  updatedByName: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminSystemSettingDetail extends AdminSystemSettingView {
  auditLogs: AdminAuditLogView[]
}

export interface CreateAdminSystemSettingRequest {
  key: string
  value: unknown
  category: string
  description?: string
}

export interface UpdateAdminSystemSettingRequest {
  value?: unknown
  category?: string
  description?: string
}

/** 后台数据备份记录。备份由 pg_dump 真实生成，文件校验和落库。 */
export interface AdminBackupView {
  id: string
  fileName: string
  sizeBytes: number
  checksum: string
  status: string
  createdBy: string | null
  createdByName: string | null
  createdAt: string
  completedAt: string | null
  note: string | null
}

export interface AdminBackupDetail extends AdminBackupView {
  auditLogs: AdminAuditLogView[]
}

export interface CreateAdminBackupRequest {
  note?: string
}
