import { useState } from 'react'
import QuestionCard from '../components/QuestionCard'
import { addDays, dayString, shortDate } from '../lib/dates'
import { useStore } from '../store'
import type { ReviewItem } from '../types'

const NEXT: Record<number, number> = { 1: 3, 3: 7, 7: 7 }

export default function Review() {
  const { stats, state, question, go } = useStore()
  // The queue is fixed when the screen opens, so answering does not reshuffle it.
  const [queue] = useState<{ id: string; item: ReviewItem }[]>(() =>
    stats.dueToday.map((id) => ({ id, item: state.reviews[id] })),
  )
  const [index, setIndex] = useState(0)

  if (queue.length === 0 || index >= queue.length) {
    return (
      <div className="card center-card">
        <div className="eyebrow">Review</div>
        <h1 className="page-title small">Nothing due today</h1>
        <p>
          {stats.nextDue
            ? `Next review: ${stats.nextDueCount} ${stats.nextDueCount === 1 ? 'question' : 'questions'} on ${shortDate(stats.nextDue)}. `
            : 'No reviews are scheduled. '}
          Missed questions come back after 1, 3, then 7 days.
        </p>
        <div className="button-row center">
          <button type="button" className="btn-primary" onClick={() => go('quiz')}>
            Start 10-question quiz
          </button>
          <button type="button" className="btn" onClick={() => go('dashboard')}>
            Back to dashboard
          </button>
        </div>
      </div>
    )
  }

  const current = queue[index]
  const q = question(current.id)!
  const nextInterval = NEXT[current.item.interval]
  const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`
  const nextIfRight =
    nextInterval === current.item.interval
      ? `${shortDate(addDays(dayString(), nextInterval))}, stays at ${days(nextInterval)}`
      : `${shortDate(addDays(dayString(), nextInterval))}, interval moves to ${days(nextInterval)}`

  return (
    <div>
      <div className="q-head">
        <div>
          <div className="eyebrow">Review</div>
          <h1 className="q-title">
            Due today · {index + 1} of {queue.length} in this session
          </h1>
        </div>
      </div>
      <div className="chips">
        {queue.map((entry, i) => (
          <div key={entry.id} className={i === index ? 'chip current' : 'chip'}>
            <span className="mono">{entry.id}</span>
            <span className="muted">
              {days(entry.item.interval)} · {i < index ? 'Done' : i === index ? 'Now' : 'Up next'}
            </span>
          </div>
        ))}
      </div>
      <div className="card info-row">
        <span>
          <span className="muted">Interval</span> <b>{days(current.item.interval)}</b>
        </span>
        <span>
          <span className="muted">Last missed</span> <b>{shortDate(current.item.lastMissed)}</b>
        </span>
        <span>
          <span className="muted">Next review if correct</span> <b>{nextIfRight}</b>
        </span>
        <span className="muted">If missed again: back to 1 day</span>
      </div>
      <QuestionCard
        key={current.id}
        question={q}
        mode="review"
        nextLabel={index === queue.length - 1 ? 'Finish review' : 'Next question'}
        onNext={() => setIndex(index + 1)}
      />
    </div>
  )
}
