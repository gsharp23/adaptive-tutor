// Small date helpers. Days are stored as YYYY-MM-DD in your local time zone.

export function dayString(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDays(day: string, count: number): string {
  const date = new Date(`${day}T12:00:00`)
  date.setDate(date.getDate() + count)
  return dayString(date)
}

/** "Dec 16" style label for a YYYY-MM-DD day or an ISO timestamp. */
export function shortDate(value: string): string {
  const date = value.length === 10 ? new Date(`${value}T12:00:00`) : new Date(value)
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/** "Jan 30, 2027" style label. */
export function longDate(day: string): string {
  return new Date(`${day}T12:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function daysBetween(fromDay: string, toDay: string): number {
  const from = new Date(`${fromDay}T12:00:00`).getTime()
  const to = new Date(`${toDay}T12:00:00`).getTime()
  return Math.round((to - from) / 86_400_000)
}
