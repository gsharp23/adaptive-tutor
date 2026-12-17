import { useEffect, useRef, useState } from 'react'
import Bar from '../components/Bar'
import QuestionCard from '../components/QuestionCard'
import { BankPicker, SetSizePicker } from '../components/SetPickers'
import { SECTIONS, TOPICS } from '../data/exam'
import { BANK_CHOICES, SET_SIZES } from '../lib/sets'
import { clockText, pickQuizQuestions, topicsNeedingSupport } from '../lib/stats'
import { statusFor } from '../lib/status'
import { useStopwatch } from '../lib/useStopwatch'
import { useStore } from '../store'
import type { Question, QuizBank } from '../types'

/** At most this many weak topics get new supporting questions after one quiz. */
const SUPPORT_TOPICS_PER_QUIZ = 2

const topicName = (id: string) => TOPICS.find((t) => t.id === id)?.name ?? id

export default function Quiz() {
  const { questions, state, update, go, quizInProgress, hasApiKey, writeSupport, screen, stats, openStepDown, startStepDown } =
    useStore()
  const quizLength = SET_SIZES.includes(state.quizLength) ? state.quizLength : SET_SIZES[0]
  // The questions are chosen once, when the quiz starts.
  const quizBank: QuizBank = BANK_CHOICES.some((c) => c.id === state.quizBank) ? state.quizBank : 'both'
  const [picked, setPicked] = useState<Question[]>(() => pickQuizQuestions(questions, state, quizLength, quizBank))
  const [support, setSupport] = useState<{ busy: boolean; notes: { ok: boolean; text: string }[] }>({
    busy: false,
    notes: [],
  })
  const supportChecked = useRef(false)
  const [index, setIndex] = useState(0)
  const [answered, setAnswered] = useState(false)
  const [log, setLog] = useState<{ sectionId: string; topicId: string; correct: boolean }[]>([])

  // The clock runs while you are on the Quiz screen with questions left, and pauses when you leave it.
  const [seconds, resetClock] = useStopwatch(screen === 'quiz' && picked.length > 0 && log.length < picked.length)

  // Tell the app whether a quiz is under way, so it is not replaced when you come back to it.
  useEffect(() => {
    quizInProgress.current = (index > 0 || answered) && log.length < picked.length
    return () => {
      quizInProgress.current = false
    }
  }, [index, answered, log.length, picked.length, quizInProgress])

  const restart = (length = quizLength, bank = quizBank) => {
    setPicked(pickQuizQuestions(questions, state, length, bank))
    setIndex(0)
    setAnswered(false)
    setLog([])
    resetClock()
    setSupport({ busy: false, notes: [] })
    supportChecked.current = false
  }

  /** Saves the chosen set size. Before the first answer it also redraws the set at the new size. */
  const changeLength = (length: number, redraw: boolean) => {
    update((current) => ({ ...current, quizLength: length }))
    if (redraw) restart(length)
  }

  /** Saves which bank to draw from. Before the first answer it also redraws the set from that bank. */
  const changeBank = (bank: QuizBank, redraw: boolean) => {
    update((current) => ({ ...current, quizBank: bank }))
    if (redraw) restart(quizLength, bank)
  }

  // When a quiz ends, topics under 70% get new exam-level questions written for them.
  const finished = picked.length > 0 && log.length === picked.length
  useEffect(() => {
    if (!finished || supportChecked.current) return
    supportChecked.current = true
    const topicIds = topicsNeedingSupport(questions, state).slice(0, SUPPORT_TOPICS_PER_QUIZ)
    // Step-downs are prepared now, at the end, so they never interrupt a quiz. Their easier
    // questions are saved in the AI-generated bank, ready for the Step-down and Repetition screens.
    const missedTopics = new Set(log.filter((entry) => !entry.correct).map((entry) => entry.topicId))
    const toPrepare = stats.focus
      .filter((topic) => missedTopics.has(topic.id) && !topic.stepdown)
      .slice(0, SUPPORT_TOPICS_PER_QUIZ)
    if (topicIds.length === 0 && toPrepare.length === 0) return
    if (!hasApiKey) {
      if (topicIds.length === 0) return
      setSupport({
        busy: false,
        notes: [
          {
            ok: false,
            text: `You are under 70% on ${topicIds.map(topicName).join(' and ')}. Add your Claude API key to get new practice questions written for weak topics.`,
          },
        ],
      })
      return
    }
    setSupport({ busy: true, notes: [] })
    void (async () => {
      const notes: { ok: boolean; text: string }[] = []
      for (const topicId of topicIds) {
        try {
          const added = await writeSupport(topicId)
          notes.push({
            ok: true,
            text: `Added ${added.length} new practice ${added.length === 1 ? 'question' : 'questions'} on ${topicName(topicId)}. They will show up in your next sets.`,
          })
        } catch (e) {
          notes.push({ ok: false, text: `Could not write new questions on ${topicName(topicId)}. ${(e as Error).message}` })
        }
      }
      for (const topic of toPrepare) {
        try {
          await startStepDown(topic.id)
          notes.push({ ok: true, text: `A step-down on ${topic.name} is ready, with easier questions saved to your AI-generated bank.` })
        } catch (e) {
          notes.push({ ok: false, text: `Could not prepare the step-down on ${topic.name}. ${(e as Error).message}` })
        }
      }
      setSupport({ busy: false, notes })
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, questions, state, hasApiKey, writeSupport])

  if (picked.length === 0) {
    return (
      <div className="card center-card">
        <div className="eyebrow">Quiz</div>
        <h1 className="page-title small">No questions to quiz on yet</h1>
        {quizBank === 'both' ? (
          <p>Import questions in the Question bank, or restore retired ones, then come back.</p>
        ) : (
          <>
            <p>
              There are no active exam-level questions in {quizBank === 'mine' ? 'My questions' : 'AI-generated'}.
              Choose another source, or add questions in the Question bank.
            </p>
            <BankPicker value={quizBank} onChange={(bank) => changeBank(bank, true)} />
          </>
        )}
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
    const missedTopicIds = new Set(log.filter((entry) => !entry.correct).map((entry) => entry.topicId))
    const stepDownTopics = stats.focus.filter((topic) => missedTopicIds.has(topic.id))

    return (
      <div className="stack narrow">
        <div className="eyebrow">Quiz results</div>
        <div className="card score-card">
          <div>
            <div className="score">{score}%</div>
            <div className="score-label" style={{ color: status.fg }}>
              {status.label} · {right} of {total} correct
            </div>
            <div className="score-time">
              Time {clockText(seconds)} · about {clockText(seconds / total)} per question
            </div>
          </div>
          <div className="score-note">
            Missed questions join your review queue for tomorrow. Topics under 70% after 5 or more answers,
            and topics you marked &quot;Need to study this&quot;, are added to Step-down and get new practice
            questions written for them.
          </div>
        </div>
        {support.busy && (
          <div className="notice">Claude is writing new practice questions for your weak topics. This can take a minute.</div>
        )}
        {support.notes.map((note) => (
          <div key={note.text} className={note.ok ? 'notice' : 'notice error'}>
            {note.text}
          </div>
        ))}
        {stepDownTopics.length > 0 && (
          <div className="card pad">
            <h2>Step-downs from this quiz</h2>
            <p className="footnote gap">
              These topics you missed need a step-down. Nothing was interrupted during the quiz, so start them
              when you are ready.
            </p>
            {stepDownTopics.map((topic) => (
              <div key={topic.id} className="focus-row">
                <div className="focus-main">
                  <div className="focus-name">
                    {topic.name}{' '}
                    {topic.percent !== null && <span style={{ color: statusFor(topic.percent).fg }}>{topic.percent}%</span>}
                    {topic.flagged && <span className="flag-tag">Marked by you</span>}
                  </div>
                </div>
                <button type="button" className="btn" disabled={support.busy} onClick={() => openStepDown(topic.id)}>
                  Start step-down
                </button>
              </div>
            ))}
          </div>
        )}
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
          <button type="button" className="btn-primary" disabled={support.busy} onClick={() => restart()}>
            Start another quiz
          </button>
          <SetSizePicker value={quizLength} onChange={(size) => changeLength(size, false)} />
          <BankPicker value={quizBank} onChange={(bank) => changeBank(bank, false)} />
          <button type="button" className="btn" onClick={() => go('dashboard')}>
            Back to dashboard
          </button>
        </div>
      </div>
    )
  }

  /** Leaves the quiz part-way. Answers already given stay in your history; the rest of the set is dropped. */
  const cancel = () => {
    const given = log.length + (answered ? 1 : 0)
    if (given > 0 && !window.confirm('Cancel this quiz? The answers you already gave are kept.')) return
    restart()
    go('dashboard')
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
        <div className="button-row">
          {index === 0 && !answered && (
            <>
              <BankPicker value={quizBank} onChange={(bank) => changeBank(bank, true)} />
              <SetSizePicker value={quizLength} onChange={(size) => changeLength(size, true)} />
            </>
          )}
          <div className="exam-timer" role="timer" aria-label="Time on this set">
            <span className="muted small">Time</span>
            <span className="timer">{clockText(seconds)}</span>
          </div>
          <button type="button" className="btn" onClick={cancel}>
            Cancel quiz
          </button>
        </div>
      </div>
      <div className="progress" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
        <div className="progress-fill" style={{ width: `${progress}%` }} />
      </div>
      {total < quizLength && (
        <p className="footnote gap">
          {quizBank === 'both' ? 'Your bank has' : quizBank === 'mine' ? 'My questions has' : 'AI-generated has'}{' '}
          {total} active exam-level {total === 1 ? 'question' : 'questions'}, so this quiz is {total} long.
          {quizBank === 'both' ? ' Import more' : ' Add more or choose Both'} to get full {quizLength}-question
          quizzes.
        </p>
      )}
      <QuestionCard
        key={question.id + index}
        question={question}
        mode="quiz"
        nextLabel={index === total - 1 ? 'See results' : 'Next question'}
        onSubmitted={() => setAnswered(true)}
        onNext={(correct) => {
          setLog([...log, { sectionId: question.sectionId, topicId: question.topicId, correct }])
          setIndex(Math.min(index + 1, total - 1))
          setAnswered(false)
        }}
      />
    </div>
  )
}
