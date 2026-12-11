export interface OrganizationView {
  id: string
  name: string
  orgType: string
  parentId: string | null
  surnameId: string | null
  province: string | null
  city: string | null
  county: string | null
  leaderName: string | null
  introduction: string | null
  status: string
  memberCount: number
  childCount: number
  createdAt: string
}

export interface OrganizationDetail extends OrganizationView {
  children: OrganizationView[]
  announcements: Array<{ id: string; title: string; content: string; publishedAt: string | null }>
  canManage: boolean
  isMember: boolean
}

export interface ApplicationView {
  id: string
  userId: string
  applicantName: string
  desiredName: string
  orgType: string
  region: string
  reviewStatus: string
  reviewNote: string | null
  createdAt: string
}

export interface ApplyOrganizationRequest {
  desiredName: string
  orgType: string
  parentId?: string
  surnameId?: string
  province?: string
  city?: string
  county?: string
  leaderName?: string
  contactPhone?: string
  description?: string
}
