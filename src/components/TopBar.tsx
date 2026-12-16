import { EXAM, EXAMS, switchExam } from '../data/exam'
import { dayString, daysBetween } from '../lib/dates'
import { examDateOf, withExamDate } from '../lib/perExam'
import { useStore } from '../store'

export default function TopBar() {
  const { state, update } = useStore()
  const examDate = examDateOf(state)
  const daysLeft = examDate ? daysBetween(dayString(), examDate) : null

  return (
    <header className="topbar">
      <label className="exam-picker">
        <span>Exam</span>
        {/* Choosing another exam reloads the app on that exam, with its own questions, scores and drills. */}
        <select aria-label="Exam" value={EXAM.id} onChange={(e) => switchExam(e.target.value)}>
          {EXAMS.map(({ exam }) => (
            <option key={exam.id} value={exam.id}>
              {exam.name}
            </option>
          ))}
        </select>
      </label>
      <label className="exam-date">
        <span>Exam date</span>
        <input
          type="date"
          value={examDate ?? ''}
          onChange={(e) => update((s) => withExamDate(s, e.target.value || null))}
        />
        {daysLeft !== null && (
          <span>{daysLeft > 0 ? `${daysLeft} days left` : daysLeft === 0 ? 'Today' : 'Date has passed'}</span>
        )}
      </label>
    </header>
  )
}
