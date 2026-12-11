export interface ClanView {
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
  branchCount: number
  memberCount: number
  personCount: number
  createdAt: string
  canManage?: boolean
}

export interface BranchView {
  id: string
  clanId: string
  parentId: string | null
  name: string
  description: string | null
  children: BranchView[]
}

export interface PersonView {
  id: string
  clanId: string
  branchId: string | null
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
}

export interface TreeView {
  persons: PersonView[]
  relations: Array<{ id: string; from: string; to: string; type: string }>
}
