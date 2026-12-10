import type { RiskLevel, SignalStatus } from '@/features/barkley/data-access/barkley-api'

// The price formatter is pure text work and lives with the other formatters, so it can be unit tested.
export { formatPrice } from '@/features/barkley/util/format'

export const RISK_STYLE: Record<
  RiskLevel,
  { color: string; label: string; icon: 'alert-circle' | 'warning' | 'shield-checkmark' }
> = {
  high: { color: '#DC2626', icon: 'alert-circle', label: 'High risk' },
  medium: { color: '#D97706', icon: 'warning', label: 'Medium risk' },
  low: { color: '#16A34A', icon: 'shield-checkmark', label: 'Low risk' },
}

export const STATUS_COLOR: Record<SignalStatus, string> = {
  bad: '#DC2626',
  good: '#16A34A',
  unknown: '#9CA3AF',
  warn: '#D97706',
}

export const STATUS_ICON: Record<SignalStatus, 'close-circle' | 'checkmark-circle' | 'help-circle' | 'alert-circle'> = {
  bad: 'close-circle',
  good: 'checkmark-circle',
  unknown: 'help-circle',
  warn: 'alert-circle',
}

export function formatUsdCompact(value: number | null): string {
  if (value === null) return '–'
  if (value >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`
  return `$${value.toFixed(2)}`
}

export function formatChange(value: number | null): string {
  if (value === null) return '–'
  return `${value > 0 ? '+' : ''}${value.toFixed(1)}%`
}

export function shortAddress(address: string): string {
  return `${address.slice(0, 4)}…${address.slice(-4)}`
}
