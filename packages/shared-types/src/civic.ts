export interface CharityProjectView {
  id: string
  title: string
  category: string
  organizer: string
  partnerOrgId: string | null
  targetGroup: string | null
  goalDescription: string | null
  progressDescription: string | null
  disclaimer: string
  status: string
  createdAt: string
}

export interface CharityProjectDetail extends CharityProjectView {
  updates: Array<{
    id: string
    title: string
    content: string
    progressPercent: number | null
    createdAt: string
  }>
}

export interface EventView {
  id: string
  title: string
  category: string
  organizerId: string | null
  startAt: string
  endAt: string
  location: string
  province: string | null
  city: string | null
  status: string
  maxAttendees: number | null
  registrationDeadline: string | null
  registrationCount: number
  checkinCount: number
  createdAt: string
}

export interface EventDetail extends EventView {
  description: string | null
  summary: string | null
  photos: string[]
  myRegistration: { id: string; status: string; attendeeCount: number } | null
  canManage: boolean
}
