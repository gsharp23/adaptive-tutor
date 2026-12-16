// Status colors used everywhere. The actual color values live at the top of src/index.css.
// Green is 80% or higher, yellow is 70 to 79%, red is under 70%.

export interface Status {
  fg: string
  bg: string
  bar: string
  label: string
}

export const GREEN: Status = {
  fg: 'var(--green-fg)',
  bg: 'var(--green-bg)',
  bar: 'var(--green-bar)',
  label: 'On track',
}

export const YELLOW: Status = {
  fg: 'var(--yellow-fg)',
  bg: 'var(--yellow-bg)',
  bar: 'var(--yellow-bar)',
  label: 'Close',
}

export const RED: Status = {
  fg: 'var(--red-fg)',
  bg: 'var(--red-bg)',
  bar: 'var(--red-bar)',
  label: 'Needs work',
}

/** Shown when there are no answers yet. */
export const NEUTRAL: Status = {
  fg: 'var(--muted)',
  bg: 'var(--neutral-bg)',
  bar: 'var(--neutral-bar)',
  label: 'No answers yet',
}

export function statusFor(percent: number | null): Status {
  if (percent === null) return NEUTRAL
  if (percent >= 80) return GREEN
  if (percent >= 70) return YELLOW
  return RED
}
