import { useEffect, useState } from 'react'
import Bar from '../components/Bar'
import QuestionCard from '../components/QuestionCard'
import { SECTIONS } from '../data/exam'
import { pickQuizQuestions } from '../lib/stats'
import { statusFor } from '../lib/status'
import { useStore } from '../store'
import type { Question } from '../types'

const QUIZ_LENGTH = 10

export default function Quiz() {
  const { questions, state, go, quizInProgress } = useStore()
  // The questions are chosen once, when the quiz starts.
  const [picked, setPicked] = useState<Question[]>(() => pickQuizQuestions(questions, state, QUIZ_LENGTH))
  const [index, setIndex] = useState(0)
  const [answered, setAnswered] = useState(false)
  const [log, setLog] = useState<{ sectionId: string; correct: boolean }[]>([])

  // Tell the app whether a quiz is under way, so it is not replaced when you come back to it.
  useEffect(() => {
    quizInProgress.current = (index > 0 || answered) && log.length < picked.length
    return () => {
      quizInProgress.current = false
    }
  }, [index, answered, log.length, picked.length, quizInProgress])

  const restart = () => {
    setPicked(pickQuizQuestions(questions, state, QUIZ_LENGTH))
    setIndex(0)
    setAnswered(false)
    setLog([])
  }

  if (picked.length === 0) {
    return (
      <div className="card center-card">
        <div className="eyebrow">Quiz</div>
        <h1 className="page-title small">No questions to quiz on yet</h1>
        <p>Import questions in the Question bank, or restore retired ones, then come back.</p>
        <button type="button" className="btn-primary" onClick={() => go('bank')}>
          Open Question bank
        </button>
      </div>
    )
  }

  const total = picked.length
  const done = log.length === total

  if (done) {
    const right = log.filter((entry) => entry.correct).length
    const score = Math.round((right / total) * 100)
    const status = statusFor(score)
    const bySection = SECTIONS.map((section) => {
      const rows = log.filter((entry) => entry.sectionId === section.id)
      if (rows.length === 0) return null
      const correct = rows.filter((entry) => entry.correct).length
      return { section, correct, count: rows.length, percent: Math.round((correct / rows.length) * 100) }
    }).filter((row) => row !== null)

    return (
      <div className="stack narrow">
        <div className="eyebrow">Quiz results</div>
        <div className="card score-card">
          <div>
            <div className="score">{score}%</div>
            <div className="score-label" style={{ color: status.fg }}>
              {status.label} · {right} of {total} correct
            </div>
          </div>
          <div className="score-note">
            Missed questions join your review queue for tomorrow. Topics under 70% after 5 or more answers
            are added to Step-down.
          </div>
        </div>
        <div className="card pad">
          <h2>Score by section</h2>
          <div className="bars">
            {bySection.map((row) => (
              <Bar
                key={row.section.id}
                name={
                  <>
                    {row.section.name}{' '}
                    <span className="muted">
                      · {row.correct} of {row.count}
                    </span>
                  </>
                }
                percent={row.percent}
              />
            ))}
          </div>
        </div>
        <div className="button-row">
          <button type="button" className="btn-primary" onClick={restart}>
            Start another quiz
          </button>
          <button type="button" className="btn" onClick={() => go('dashboard')}>
            Back to dashboard
          </button>
        </div>
      </div>
    )
  }

  const question = picked[index]
  const progress = ((index + (answered ? 1 : 0)) / total) * 100

  return (
    <div>
      <div className="q-head">
        <div>
          <div className="eyebrow">Quiz</div>
          <h1 className="q-title">
            Question {index + 1} of {total}
          </h1>
        </div>
      </div>
      <div className="progress" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
        <div className="progress-fill" style={{ width: `${progress}%` }} />
      </div>
      {total < QUIZ_LENGTH && (
        <p className="footnote gap">
          Your bank has {total} active exam-level questions, so this quiz is {total} long. Import more to get
          full 10-question quizzes.
        </p>
      )}
      <QuestionCard
        key={question.id + index}
        question={question}
        mode="quiz"
        nextLabel={index === total - 1 ? 'See results' : 'Next question'}
        onSubmitted={() => setAnswered(true)}
        onNext={(correct) => {
          setLog([...log, { sectionId: question.sectionId, correct }])
          setIndex(Math.min(index + 1, total - 1))
          setAnswered(false)
        }}
      />
    </div>
  )
}
