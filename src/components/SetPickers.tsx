import { BANK_CHOICES, SET_SIZES } from '../lib/sets'
import type { QuizBank } from '../types'

/** Lets you choose how many questions are in a set. */
export function SetSizePicker({
  value,
  onChange,
  label = 'Questions per set',
}: {
  value: number
  onChange: (size: number) => void
  label?: string
}) {
  return (
    <label className="set-size">
      {label}
      <select aria-label={label} value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {SET_SIZES.map((size) => (
          <option key={size} value={size}>
            {size}
          </option>
        ))}
      </select>
    </label>
  )
}

/** Lets you choose which question bank a set draws from. */
export function BankPicker({ value, onChange }: { value: QuizBank; onChange: (bank: QuizBank) => void }) {
  return (
    <label className="set-size">
      Questions from
      <select aria-label="Questions from" value={value} onChange={(e) => onChange(e.target.value as QuizBank)}>
        {BANK_CHOICES.map((choice) => (
          <option key={choice.id} value={choice.id}>
            {choice.label}
          </option>
        ))}
      </select>
    </label>
  )
}
