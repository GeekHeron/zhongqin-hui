/**
 * 全局业务枚举。与 apps/server/prisma/schema.prisma 中的 enum 保持一一对应。
 * 前端禁止另写字符串字面量，统一引用此处。
 */

export enum UserStatus {
  ACTIVE = 'ACTIVE',
  DISABLED = 'DISABLED',
  PENDING = 'PENDING',
  DELETED = 'DELETED',
}

export enum Gender {
  MALE = 'MALE',
  FEMALE = 'FEMALE',
  UNKNOWN = 'UNKNOWN',
}

export enum DataScope {
  ALL = 'ALL',
  REGION = 'REGION',
  CLAN = 'CLAN',
  ORGANIZATION = 'ORGANIZATION',
  SELF = 'SELF',
}

export enum VerificationStatus {
  VERIFIED = 'VERIFIED',
  PENDING = 'PENDING',
  UNVERIFIED = 'UNVERIFIED',
}

export enum ReviewStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum Visibility {
  PUBLIC = 'PUBLIC',
  MEMBERS_ONLY = 'MEMBERS_ONLY',
  PRIVATE = 'PRIVATE',
}

export enum ClanStatus {
  ACTIVE = 'ACTIVE',
  PENDING = 'PENDING',
  HIDDEN = 'HIDDEN',
}

export enum RelationType {
  FATHER = 'FATHER',
  MOTHER = 'MOTHER',
  SPOUSE = 'SPOUSE',
  SON = 'SON',
  DAUGHTER = 'DAUGHTER',
  ADOPTED = 'ADOPTED',
  OTHER = 'OTHER',
}

export enum DocumentType {
  PDF = 'PDF',
  IMAGE = 'IMAGE',
  TEXT = 'TEXT',
  OTHER = 'OTHER',
}

export enum OrgType {
  NATIONAL = 'NATIONAL',
  PROVINCIAL = 'PROVINCIAL',
  CITY = 'CITY',
  COUNTY = 'COUNTY',
  BRANCH = 'BRANCH',
}

export enum OrgStatus {
  ACTIVE = 'ACTIVE',
  PENDING = 'PENDING',
  HIDDEN = 'HIDDEN',
}

export enum ClanMemberRole {
  FOUNDER = 'FOUNDER',
  ADMIN = 'ADMIN',
  MEMBER = 'MEMBER',
}

export enum OrgMemberRole {
  LEADER = 'LEADER',
  DEPUTY = 'DEPUTY',
  SECRETARY = 'SECRETARY',
  MEMBER = 'MEMBER',
}

export enum JoinStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum PostStatus {
  DRAFT = 'DRAFT',
  PENDING = 'PENDING',
  PUBLISHED = 'PUBLISHED',
  REJECTED = 'REJECTED',
  HIDDEN = 'HIDDEN',
  DELETED = 'DELETED',
}

/** 动态可见范围（与 Prisma PostVisibility 保持一致） */
export enum PostVisibility {
  PUBLIC = 'PUBLIC',
  MEMBERS = 'MEMBERS',
  PRIVATE = 'PRIVATE',
}

export enum CommentStatus {
  PENDING = 'PENDING',
  PUBLISHED = 'PUBLISHED',
  HIDDEN = 'HIDDEN',
  DELETED = 'DELETED',
}

export enum LikeTargetType {
  POST = 'POST',
  COMMENT = 'COMMENT',
}

export enum FavoriteTargetType {
  POST = 'POST',
  ARTICLE = 'ARTICLE',
}

export enum ReportTargetType {
  POST = 'POST',
  COMMENT = 'COMMENT',
  USER = 'USER',
  ENTERPRISE = 'ENTERPRISE',
  ARTICLE = 'ARTICLE',
}

export enum ReportReason {
  SPAM = 'SPAM',
  PORNOGRAPHY = 'PORNOGRAPHY',
  VIOLENCE = 'VIOLENCE',
  PRIVACY = 'PRIVACY',
  FRAUD = 'FRAUD',
  OTHER = 'OTHER',
}

export enum ReportStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  RESOLVED = 'RESOLVED',
  REJECTED = 'REJECTED',
}

export enum JobType {
  FULL_TIME = 'FULL_TIME',
  PART_TIME = 'PART_TIME',
  INTERN = 'INTERN',
  OTHER = 'OTHER',
}

export enum JobStatus {
  DRAFT = 'DRAFT',
  PENDING = 'PENDING',
  PUBLISHED = 'PUBLISHED',
  CLOSED = 'CLOSED',
  REJECTED = 'REJECTED',
}

export enum SalaryUnit {
  MONTH = 'MONTH',
  YEAR = 'YEAR',
  DAY = 'DAY',
}

export enum BusinessProjectType {
  COOPERATION = 'COOPERATION',
  INVESTMENT = 'INVESTMENT',
  SUPPLY = 'SUPPLY',
  OTHER = 'OTHER',
}

export enum BusinessStatus {
  DRAFT = 'DRAFT',
  PENDING = 'PENDING',
  PUBLISHED = 'PUBLISHED',
  CLOSED = 'CLOSED',
  REJECTED = 'REJECTED',
}

export enum CharityCategory {
  EDUCATION = 'EDUCATION',
  ELDERLY = 'ELDERLY',
  POOR_RELIEF = 'POOR_RELIEF',
  OTHER = 'OTHER',
}

export enum CharityStatus {
  DRAFT = 'DRAFT',
  PENDING = 'PENDING',
  PUBLISHED = 'PUBLISHED',
  CLOSED = 'CLOSED',
}

export enum EventCategory {
  REUNION = 'REUNION',
  CULTURE = 'CULTURE',
  CHARITY = 'CHARITY',
  BUSINESS = 'BUSINESS',
  OTHER = 'OTHER',
}

export enum EventStatus {
  DRAFT = 'DRAFT',
  PENDING = 'PENDING',
  PUBLISHED = 'PUBLISHED',
  ONGOING = 'ONGOING',
  FINISHED = 'FINISHED',
  CANCELLED = 'CANCELLED',
  REJECTED = 'REJECTED',
}

export enum RegistrationStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
}

export enum ArticleStatus {
  DRAFT = 'DRAFT',
  PENDING = 'PENDING',
  PUBLISHED = 'PUBLISHED',
  HIDDEN = 'HIDDEN',
  REJECTED = 'REJECTED',
}

export enum BannerPosition {
  HOME_HERO = 'HOME_HERO',
  HOME_SIDE = 'HOME_SIDE',
  OTHER = 'OTHER',
}

export enum BannerStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
}

export enum NavPosition {
  HEADER = 'HEADER',
  FOOTER = 'FOOTER',
}

export enum CommonStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
}

export enum StorageDriver {
  LOCAL = 'LOCAL',
  COS = 'COS',
}

export enum NotificationType {
  SYSTEM = 'SYSTEM',
  COMMENT = 'COMMENT',
  LIKE = 'LIKE',
  AUDIT = 'AUDIT',
  EVENT = 'EVENT',
  ORGANIZATION = 'ORGANIZATION',
}

export enum AuditResult {
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
}

export enum ReviewAction {
  SUBMIT = 'SUBMIT',
  APPROVE = 'APPROVE',
  REJECT = 'REJECT',
  HIDE = 'HIDE',
  RESTORE = 'RESTORE',
}
