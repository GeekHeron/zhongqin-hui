export interface SurnameView {
  id: string
  name: string
  pinyin: string | null
  verificationStatus: string
}

export interface SurnameDetail extends SurnameView {
  origin: string | null
  history: string | null
  hallNames: string[]
  ancestralSeats: string[]
  generationPoems: string[]
  source: string | null
  verified: boolean
  relatedClans: Array<{ id: string; name: string; hallName: string | null }>
  relatedOrganizations: Array<{
    id: string
    name: string
    orgType: string
    province: string | null
  }>
  viewCount: number
}

export interface SurnameCategory {
  letter: string
  count: number
}
