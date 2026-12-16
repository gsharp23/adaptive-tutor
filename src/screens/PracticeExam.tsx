import { useEffect, useState } from 'react'
import Bar from '../components/Bar'
import { BankPicker, SetSizePicker } from '../components/SetPickers'
import { EXAM, SECTIONS, TOPICS } from '../data/exam'
import { addDays, dayString, shortDate } from '../lib/dates'
import { lastExamOf, withLastExam } from '../lib/perExam'
import { BANK_CHOICES, SET_SIZES } from '../lib/sets'
import { examPool, isCorrect, pickExamQuestions, questionOrigin } from '../lib/stats'
import { GREEN, RED, YELLOW } from '../lib/status'
import { useStore } from '../store'
import type { Attempt, QuizBank } from '../types'

/** A full-length exam, and the default size. */
const EXAM_QUESTIONS = 50
const EXAM_MINUTES = 90
/** Shorter exams get the same time per question as the full one. */
const minutesFor = (count: number) => Math.max(1, Math.round((count * EXAM_MINUTES) / EXAM_QUESTIONS))

const clock = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

export default function PracticeExam() {
  const { questions, question, state, update, exam, setExam, go } = useStore()
  const [showResults, setShowResults] = useState(false)
  const [now, setNow] = useState(Date.now())

  // Tick once a second while an exam is running.
  useEffect(() => {
    if (!exam) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [exam])

  const submit = () => {
    if (!exam) return
    const at = new Date().toISOString()
    const today = dayString()
    const attempts: Attempt[] = []
    const correctIds: string[] = []
    const missedIds: string[] = []
    exam.questionIds.forEach((id, i) => {
      const q = question(id)!
      const selected = exam.answers[i] ?? []
      const correct = isCorrect(q, selected)
      ;(correct ? correctIds : missedIds).push(id)
      attempts.push({
        id: `${Date.now()}-${i}`,
        questionId: id,
        selected,
        confidence: null,
        correct,
        missReason: null,
        at,
        mode: 'exam',
      })
    })
    update((s) => {
      const reviews = { ...s.reviews }
      // Every missed question goes to review tomorrow.
      for (const id of missedIds) reviews[id] = { interval: 1, due: addDays(today, 1), lastMissed: today }
      return withLastExam(
        { ...s, attempts: [...s.attempts, ...attempts], reviews },
        {
          at,
          questionIds: exam.questionIds,
          correctIds,
          minutesUsed: Math.max(1, Math.round((Date.now() - exam.startedAt) / 60000)),
        },
      )
    })
    setExam(null)
    setShowResults(true)
  }

  const secondsLeft = exam ? Math.max(0, Math.round((exam.endsAt - now) / 1000)) : 0

  // Time is up: submit automatically.
  useEffect(() => {
    if (exam && exam.endsAt <= now) submit()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now])

  // ---- Running ----
  if (exam) {
    const q = question(exam.questionIds[exam.current])!
    const total = exam.questionIds.length
    const picked = exam.answers[exam.current] ?? []
    const need = q.correct.length
    const flagged = !!exam.flags[exam.current]
    const answered = Object.values(exam.answers).filter((a) => a.length > 0).length
    const flagCount = Object.values(exam.flags).filter(Boolean).length

    const pick = (index: number) => {
      const next = picked.includes(index)
        ? picked.filter((i) => i !== index)
        : need === 1
          ? [index]
          : picked.length < need
            ? [...picked, index]
            : picked
      setExam({ ...exam, answers: { ...exam.answers, [exam.current]: next } })
    }
    const moveTo = (index: number) => setExam({ ...exam, current: Math.max(0, Math.min(total - 1, index)) })
    const trySubmit = () => {
      const open = total - answered
      if (open === 0 || window.confirm(`${open} ${open === 1 ? 'question is' : 'questions are'} unanswered. Submit anyway?`)) {
        submit()
      }
    }

    /** Leaves the exam without scoring it. Nothing is saved. */
    const cancel = () => {
      if (answered === 0 || window.confirm('Cancel this practice exam? It will not be scored and your answers will not be saved.')) {
        setExam(null)
        setShowResults(false)
      }
    }

    return (
      <div>
        <div className="card exam-bar">
          <div className="exam-count">
            Question {exam.current + 1} of {total}
          </div>
          <div className="exam-timer">
            <span className="muted small">Time left</span>
            <span className="timer" style={{ color: secondsLeft < 600 ? RED.fg : 'var(--text)' }}>
              {clock(secondsLeft)}
            </span>
          </div>
          <div className="button-row">
            <button type="button" className="btn" onClick={cancel}>
              Cancel exam
            </button>
            <button type="button" className="btn-dark" onClick={trySubmit}>
              Submit exam
            </button>
          </div>
        </div>
        <div className="q-layout">
          <div className="card q-card exam-q">
            <div className="q-meta flush">
              <span className="q-type">{need === 1 ? 'Choose one' : `Choose ${need === 2 ? 'two' : need}`}</span>
              <button
                type="button"
                className="btn flag"
                aria-pressed={flagged}
                style={flagged ? { borderColor: YELLOW.bar, background: YELLOW.bg } : {}}
                onClick={() => setExam({ ...exam, flags: { ...exam.flags, [exam.current]: !flagged } })}
              >
                {flagged ? 'Flagged for review' : 'Flag for review'}
              </button>
            </div>
            <p className="q-text flush">{q.text}</p>
            <div className="options">
              {q.options.map((option, index) => (
                <button
                  key={index}
                  type="button"
                  className="option"
                  aria-pressed={picked.includes(index)}
                  style={
                    picked.includes(index) ? { borderColor: 'var(--accent)', background: 'var(--accent-tint)' } : {}
                  }
                  onClick={() => pick(index)}
                >
                  <span className="option-row">
                    <span className="option-key">{'ABCDEF'[index]}</span>
                    <span className="option-text">{option.text}</span>
                  </span>
                </button>
              ))}
            </div>
            <div className="exam-nav">
              <button type="button" className="btn tall" disabled={exam.current === 0} onClick={() => moveTo(exam.current - 1)}>
                Previous
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={exam.current === total - 1}
                onClick={() => moveTo(exam.current + 1)}
              >
                Next
              </button>
            </div>
          </div>
          <div className="card tutor">
            <div className="grid-title">Questions</div>
            <div className="muted small">
              {answered} answered · {flagCount} flagged
            </div>
            <div className="cell-grid">
              {exam.questionIds.map((_, i) => {
                const isCurrent = i === exam.current
                const isAnswered = (exam.answers[i] ?? []).length > 0
                const isFlagged = !!exam.flags[i]
                return (
                  <button
                    key={i}
                    type="button"
                    className="cell"
                    aria-label={`Question ${i + 1}${isAnswered ? ', answered' : ''}${isFlagged ? ', flagged' : ''}`}
                    aria-current={isCurrent ? 'true' : undefined}
                    style={{
                      background: isCurrent ? 'var(--strong)' : isAnswered ? 'var(--accent-tint)' : 'var(--surface)',
                      color: isCurrent ? 'var(--on-strong)' : isAnswered ? 'var(--accent)' : 'var(--text-soft)',
                      border: `${isFlagged ? 2 : 1}px solid ${isFlagged ? YELLOW.bar : isCurrent ? 'var(--strong)' : 'var(--border)'}`,
                    }}
                    onClick={() => moveTo(i)}
                  >
                    {i + 1}
                    {isFlagged && <span className="cell-flag">F</span>}
                  </button>
                )
              })}
            </div>
            <div className="legend">
              <span>Green: answered</span>
              <span>F with yellow border: flagged</span>
              <span>White: current</span>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ---- Results ----
  const last = lastExamOf(state)
  if (showResults && last) {
    const total = last.questionIds.length
    const right = last.correctIds.length
    const score = Math.round((right / total) * 100)
    const estimate =
      score >= 80
        ? { label: 'Likely pass', color: GREEN }
        : score >= 70
          ? { label: 'Borderline', color: YELLOW }
          : { label: 'Not ready yet', color: RED }
    const correct = new Set(last.correctIds)
    const known = last.questionIds.map((id) => question(id)).filter((q) => q !== undefined)
    const missed = known.filter((q) => !correct.has(q.id))

    return (
      <div className="stack narrow">
        <div className="eyebrow">Practice exam results · {shortDate(last.at)}</div>
        <div className="card score-card">
          <div>
            <div className="score">{score}%</div>
            <div className="muted small gap-top">
              {right} of {total} correct · {last.minutesUsed} min used
            </div>
          </div>
          <div className="score-note">
            <span className="result-pill" style={{ background: estimate.color.bg, color: estimate.color.fg }}>
              Pass estimate: {estimate.label}
            </span>
            <p>{EXAM.passNote ?? 'This estimate treats 80% as a safe target.'}</p>
          </div>
        </div>
        <div className="card pad">
          <h2>Score by section</h2>
          <div className="bars">
            {SECTIONS.map((section) => {
              const rows = known.filter((q) => q.sectionId === section.id)
              const percent = rows.length
                ? Math.round((rows.filter((q) => correct.has(q.id)).length / rows.length) * 100)
                : null
              return <Bar key={section.id} name={section.name} percent={percent} marker />
            })}
          </div>
        </div>
        <div className="card pad">
          <h2>Missed questions</h2>
          <p className="footnote gap">
            {missed.length === 0
              ? 'None. Nothing was added to review.'
              : `All ${missed.length} are added to review for tomorrow.`}
          </p>
          {missed.map((q) => (
            <div key={q.id} className="missed-row">
              <span className="mono">{q.id}</span>
              <span className="missed-topic">{TOPICS.find((t) => t.id === q.topicId)?.name}</span>
              <span className="muted small">{SECTIONS.find((s) => s.id === q.sectionId)?.name}</span>
            </div>
          ))}
        </div>
        <div className="button-row">
          <button type="button" className="btn-primary" onClick={() => go('review')}>
            Review missed questions
          </button>
          <button type="button" className="btn" onClick={() => go('dashboard')}>
            Back to dashboard
          </button>
        </div>
      </div>
    )
  }

  // ---- Start ----
  const length = SET_SIZES.includes(state.examLength ?? 0) ? state.examLength! : EXAM_QUESTIONS
  const bank: QuizBank = BANK_CHOICES.some((c) => c.id === state.examBank) ? state.examBank! : 'both'
  const bankName = bank === 'both' ? 'Your bank' : bank === 'mine' ? 'My questions' : 'AI-generated'
  const available = examPool(questions, state).filter((q) => bank === 'both' || questionOrigin(q) === bank).length
  const count = Math.min(length, available)
  const minutes = minutesFor(count)
  const start = () => {
    const picked = pickExamQuestions(questions, state, length, bank)
    setExam({
      questionIds: picked.map((q) => q.id),
      answers: {},
      flags: {},
      current: 0,
      startedAt: Date.now(),
      endsAt: Date.now() + minutesFor(picked.length) * 60_000,
    })
    setNow(Date.now())
    setShowResults(false)
  }

  return (
    <div className="stack narrow">
      <div>
        <div className="eyebrow">Practice exam</div>
        <h1 className="page-title">{length === EXAM_QUESTIONS ? 'Full-length practice exam' : 'Practice exam'}</h1>
      </div>
      <div className="card sd-card roomy">
        <div className="facts">
          <div>
            <div className="fact">{count}</div>
            <div className="muted">Questions</div>
          </div>
          <div>
            <div className="fact">{minutes} min</div>
            <div className="muted">Time limit</div>
          </div>
          <div>
            <div className="fact">None</div>
            <div className="muted">Feedback until you submit</div>
          </div>
        </div>
        <div className="button-row">
          <SetSizePicker
            label="Number of questions"
            value={length}
            onChange={(size) => update((current) => ({ ...current, examLength: size }))}
          />
          <BankPicker value={bank} onChange={(next) => update((current) => ({ ...current, examBank: next }))} />
        </div>
        {available < length && (
          <div className="notice">
            {bankName} has {available} active exam-level {available === 1 ? 'question' : 'questions'}, so this
            practice exam will use {available === 0 ? 'none' : available === 1 ? 'that one' : `all ${available}`}.{' '}
            {bank === 'both' ? 'Import more in the Question bank.' : 'Choose Both, or add more in the Question bank.'}
          </div>
        )}
        <div>
          <div className="weights-title">Section weights</div>
          {SECTIONS.map((section) => (
            <div key={section.id} className="weight-row">
              <span>{section.name}</span>
              <span className="strong">{section.weight}%</span>
            </div>
          ))}
        </div>
        <div className="button-row">
          <button type="button" className="btn-primary big" disabled={count === 0} onClick={start}>
            Start practice exam
          </button>
          {last && (
            <button type="button" className="btn" onClick={() => setShowResults(true)}>
              View last results
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
