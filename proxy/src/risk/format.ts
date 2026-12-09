export function toNumber(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

export function formatUsd(value: number): string {
  return `$${Math.round(value).toLocaleString('en-US')}`
}

export function formatPct(value: number, signed = false): string {
  const rounded = Math.round(value * 10) / 10
  const sign = signed && rounded > 0 ? '+' : ''
  return `${sign}${rounded}%`
}

export function formatAge(hours: number): string {
  if (hours < 1) return 'less than 1 hour'
  if (hours < 48) return `${Math.floor(hours)} hours`
  const days = Math.floor(hours / 24)
  if (days < 60) return `${days} days`
  const months = Math.floor(days / 30)
  if (months < 24) return `${months} months`
  return `${Math.floor(days / 365)} years`
}
