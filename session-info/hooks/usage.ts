/** One rate-limit window as `$.session.usage()` reports it. */
export type Limit = { kind: string; percentUsed: number; resetsAt?: string }

const ORDER = ['five_hour', 'seven_day']

const titleCase = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1)

/** The label `/usage` gives a window; a per-model weekly window reads `Current week (<Model>)`. */
export function labelOf(kind: string): string {
  if (kind === 'five_hour') return 'Current session'
  if (kind === 'seven_day') return 'Current week (all models)'
  if (kind === 'spend_limit') return 'Spend limit'
  const model = /^seven_day_(.+)$/.exec(kind)?.[1]
  if (model !== undefined) return `Current week (${model.split('_').map(titleCase).join(' ')})`

  return titleCase(kind.replace(/_/g, ' '))
}

/** Session first, then the week, then any other window in the order reported. */
export function ordered(limits: readonly Limit[]): Limit[] {
  const rank = (kind: string): number => (ORDER.includes(kind) ? ORDER.indexOf(kind) : ORDER.length)

  return [...limits].sort((a, b) => rank(a.kind) - rank(b.kind))
}

/** Fraction of the current quota period already elapsed. Spend limits have no known duration. */
export function elapsedFraction(limit: Limit, now: number): number | undefined {
  if (!limit.resetsAt) return undefined
  const hours = limit.kind === 'five_hour' ? 5 : /^seven_day(?:_.+)?$/.test(limit.kind) ? 7 * 24 : undefined
  if (hours === undefined) return undefined
  const period = hours * 3_600_000
  const left = Date.parse(limit.resetsAt) - now

  return left > 0 && left <= period ? 1 - left / period : undefined
}

export function resetIn(resetsAt: string | undefined, now: number): string | undefined {
  if (resetsAt === undefined) return undefined
  const left = Date.parse(resetsAt) - now
  if (Number.isNaN(left)) return undefined
  if (left <= 0) return 'reset; updates on next reply'

  const minutes = Math.ceil(left / 60_000)
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  if (days > 0) return `resets in ${days}d ${hours}h`
  if (hours > 0) return `resets in ${hours}h ${minutes % 60}m`

  return `resets in ${minutes}m`
}

type Run = { kind: 'filled' | 'empty' | 'tick'; size: number }

/** Reserve a cell for the tick. On desktop, the remaining sizes are flex weights. */
export function bar(percent: number, width: number, elapsed?: number): Run[] {
  const marked = elapsed !== undefined && width > 1
  const cells = Math.max(1, marked ? width - 1 : width)
  const share = Math.min(100, Math.max(0, percent)) / 100
  const full = percent > 0 ? Math.min(cells, Math.max(1, Math.round(share * cells))) : 0
  const tick = marked ? Math.round(elapsed * cells) : cells
  const runs: Run[] = []

  const add = (kind: Run['kind'], size: number) => {
    if (size > 0) runs.push({ kind, size })
  }
  add('filled', Math.min(full, tick))
  add('empty', tick - full)
  if (marked) add('tick', 1)
  add('filled', full - tick)
  add('empty', cells - Math.max(full, tick))

  return runs
}

/** Between the theme's warning and error colors; no theme key holds an orange. */
const ORANGE = '#ff8700'

/** Green while there is room, then yellow, orange and red as the window nears its limit; the alerts fire at 80% and 90%. */
export function colorOf(percent: number): string {
  if (percent >= 90) return 'error'
  if (percent >= 70) return ORANGE
  if (percent >= 50) return 'warning'

  return 'success'
}

export const percentText = (percent: number): string => `${Math.round(percent)}%`
