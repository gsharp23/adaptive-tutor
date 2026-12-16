import { EXAM } from '../data/exam'
import { dayString, daysBetween } from '../lib/dates'
import { useStore } from '../store'

export default function TopBar() {
  const { state, update } = useStore()
  const daysLeft = state.examDate ? daysBetween(dayString(), state.examDate) : null

  return (
    <header className="topbar">
      <label className="exam-picker">
        <span>Exam</span>
        <select defaultValue={EXAM.id}>
          <option value={EXAM.id}>{EXAM.name}</option>
          <option value="soon" disabled>
            More exams coming soon
          </option>
        </select>
      </label>
      <label className="exam-date">
        <span>Exam date</span>
        <input
          type="date"
          value={state.examDate ?? ''}
          onChange={(e) => update((s) => ({ ...s, examDate: e.target.value || null }))}
        />
        {daysLeft !== null && (
          <span>{daysLeft > 0 ? `${daysLeft} days left` : daysLeft === 0 ? 'Today' : 'Date has passed'}</span>
        )}
      </label>
    </header>
  )
}
