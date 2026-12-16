// Status colors used everywhere, copied from the ST() function in the design file.
// Green is 80% or higher, yellow is 70 to 79%, red is under 70%.

export interface Status {
  fg: string
  bg: string
  bar: string
  label: string
}

export const GREEN: Status = {
  fg: 'oklch(0.42 0.11 155)',
  bg: 'oklch(0.95 0.035 155)',
  bar: 'oklch(0.63 0.13 155)',
  label: 'On track',
}

export const YELLOW: Status = {
  fg: 'oklch(0.45 0.09 75)',
  bg: 'oklch(0.95 0.05 90)',
  bar: 'oklch(0.8 0.14 85)',
  label: 'Close',
}

export const RED: Status = {
  fg: 'oklch(0.48 0.16 28)',
  bg: 'oklch(0.95 0.03 28)',
  bar: 'oklch(0.62 0.17 28)',
  label: 'Needs work',
}

/** Shown when there are no answers yet. */
export const NEUTRAL: Status = {
  fg: '#6d6a62',
  bg: '#f6f5f1',
  bar: '#bdb9af',
  label: 'No answers yet',
}

export function statusFor(percent: number | null): Status {
  if (percent === null) return NEUTRAL
  if (percent >= 80) return GREEN
  if (percent >= 70) return YELLOW
  return RED
}
