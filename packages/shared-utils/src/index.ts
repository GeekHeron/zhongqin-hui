/** 通用纯函数工具。禁止在此放置业务状态或网络请求。 */

/** 手机号脱敏：138****1234 */
export function maskPhone(value?: string | null): string {
  if (!value) return ''
  const s = value.replace(/\s/g, '')
  if (s.length < 7) return '*'.repeat(s.length)
  return `${s.slice(0, 3)}****${s.slice(-4)}`
}

/** 身份证脱敏：保留前 6 后 4 */
export function maskIdCard(value?: string | null): string {
  if (!value) return ''
  const s = value.trim()
  if (s.length < 10) return '*'.repeat(s.length)
  return `${s.slice(0, 6)}${'*'.repeat(Math.max(4, s.length - 10))}${s.slice(-4)}`
}

/** 姓名脱敏：张*、欧阳** */
export function maskName(value?: string | null): string {
  if (!value) return ''
  const s = value.trim()
  if (s.length <= 1) return s
  if (s.length === 2) return `${s[0]}*`
  return `${s.slice(0, 1)}${'*'.repeat(s.length - 2)}${s.slice(-1)}`
}

/** 邮箱脱敏 */
export function maskEmail(value?: string | null): string {
  if (!value) return ''
  const [name, domain] = value.split('@')
  if (!domain) return '*'.repeat(name.length)
  const visible = name.slice(0, Math.min(2, name.length))
  return `${visible}${'*'.repeat(Math.max(1, name.length - visible.length))}@${domain}`
}

/** 中文姓名基础校验（允许·与常见少数民族姓名字符） */
export function isChineseName(value: string): boolean {
  return /^[\u4e00-\u9fa5·]{2,20}$/.test(value.trim())
}

export function isBlank(value?: string | null): boolean {
  return value == null || value.trim().length === 0
}

export function normalizePagination(page?: number, pageSize?: number) {
  const p = Number.isFinite(page) && (page as number) > 0 ? Math.floor(page as number) : 1
  const size =
    Number.isFinite(pageSize) && (pageSize as number) > 0 ? Math.floor(pageSize as number) : 20
  return { page: p, pageSize: Math.min(size, 100), skip: (p - 1) * Math.min(size, 100) }
}

export function buildQueryString(params: Record<string, unknown>): string {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  })
  const result = search.toString()
  return result ? `?${result}` : ''
}

export function formatDate(value: string | Date | null | undefined, withTime = false): string {
  if (!value) return '—'
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return '—'
  const pad = (n: number) => String(n).padStart(2, '0')
  const base = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  return withTime ? `${base} ${pad(date.getHours())}:${pad(date.getMinutes())}` : base
}

export function truncate(value: string, max = 120): string {
  return value.length > max ? `${value.slice(0, max)}…` : value
}
