export interface EnterpriseView {
  id: string
  name: string
  categoryId: string
  categoryName: string | null
  industry: string | null
  province: string | null
  city: string | null
  introduction: string | null
  website: string | null
  isCommercial: boolean
  status: string
  jobCount: number
  projectCount: number
  createdAt: string
}

export interface EnterpriseDetail extends EnterpriseView {
  jobs: Array<{
    id: string
    title: string
    jobType: string
    location: string | null
    salaryMin: number | null
    salaryMax: number | null
  }>
  projects: Array<{
    id: string
    title: string
    projectType: string
    region: string | null
    budget: string | null
  }>
  canManage: boolean
}

export interface EnterpriseApplicationView {
  id: string
  userId: string
  applicantName: string
  companyName: string
  categoryName: string | null
  region: string
  reviewStatus: string
  reviewNote: string | null
  createdAt: string
}
