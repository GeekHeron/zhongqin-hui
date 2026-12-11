/** 认证相关契约，前后端共用。 */

export interface AuthUser {
  id: string
  username: string
  email: string | null
  profile: { realName: string | null; surnameId: string | null } | null
  roles: string[]
}

export interface TokenPair {
  accessToken: string
  refreshToken: string
  expiresIn: string
}

export interface LoginRequest {
  account: string
  password: string
}

export interface RegisterRequest {
  username: string
  password: string
  email?: string
  phone?: string
}

export interface ProfileView {
  userId: string
  username: string
  email: string | null
  realName: string | null
  avatarUrl: string | null
  gender: string
  birthday: string | null
  surnameId: string | null
  surnameName: string | null
  nativePlace: string | null
  bio: string | null
  verificationStatus: string | null
  roles: string[]
}

export interface UpdateProfileRequest {
  realName?: string
  gender?: string
  birthday?: string
  surnameId?: string
  nativePlace?: string
  bio?: string
}

export interface SurnameItem {
  id: string
  name: string
  pinyin: string | null
  verificationStatus: string
}

export interface VerificationView {
  id: string
  userId: string
  username: string
  realName: string
  surnameName: string | null
  region: string
  applyNote?: string | null
  reviewStatus: string
  reviewNote: string | null
  reviewedAt?: string | null
  createdAt: string
}

export interface ApplyVerificationRequest {
  realName: string
  surnameId: string
  gender?: string
  province?: string
  city?: string
  county?: string
  note?: string
}
