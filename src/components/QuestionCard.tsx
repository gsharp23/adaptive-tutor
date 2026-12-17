import { useState } from 'react'
import { EXAM, SECTIONS, TOPICS } from '../data/exam'
import { findProduct } from '../lib/products'
import { isCorrect, needsStepDown } from '../lib/stats'
import { GREEN, RED } from '../lib/status'
import { useStore } from '../store'
import type { Confidence, MissReason, Question } from '../types'
import TutorPanel from './TutorPanel'

const CONFIDENCE: Confidence[] = ['Confident', 'Educated guess', 'Guess']
const REASONS: MissReason[] = ['Did not know', 'Guess', 'Need to study this']

interface Props {
  question: Question
  mode: 'quiz' | 'review'
  nextLabel: string
  /** Called when the answer is submitted, so the screen can show progress. */
  onSubmitted?: () => void
  /** Called when you move on, with whether you got it right. */
  onNext: (correct: boolean) => void
}

/**
 * One exam-level question: pick an answer, say how sure you are, submit,
 * then see why each option is right or wrong in the panel on the right. Used by Quiz and Review.
 */
export default function QuestionCard({ question, mode, nextLabel, onSubmitted, onNext }: Props) {
  const { recordAttempt, setMissReason, stats, openStepDown } = useStore()
  const [selected, setSelected] = useState<number[]>([])
  const [confidence, setConfidence] = useState<Confidence | null>(null)
  const [attemptId, setAttemptId] = useState<string | null>(null)
  const [reason, setReason] = useState<MissReason | null>(null)

  const need = question.correct.length
  const submitted = attemptId !== null
  const correct = submitted && isCorrect(question, selected)
  const missed = submitted && !correct
  const section = SECTIONS.find((s) => s.id === question.sectionId)
  const topic = TOPICS.find((t) => t.id === question.topicId)
  const topicStats = stats.topics.find((t) => t.id === question.topicId)

  const pick = (index: number) => {
    if (submitted) return
    if (selected.includes(index)) setSelected(selected.filter((i) => i !== index))
    else if (need === 1) setSelected([index])
    else if (selected.length < need) setSelected([...selected, index])
  }

  const canSubmit = selected.length === need && confidence !== null
  const submitHint =
    selected.length < need
      ? need === 1
        ? 'Pick an answer'
        : `Pick ${need === 2 ? 'two' : need} answers`
      : !confidence
        ? 'Choose how confident you are'
        : ''

  const submit = () => {
    if (!canSubmit) return
    setAttemptId(
      recordAttempt({ question, selected, confidence, correct: isCorrect(question, selected), mode }),
    )
    onSubmitted?.()
  }

  const chooseReason = (value: MissReason) => {
    setReason(value)
    if (attemptId) setMissReason(attemptId, value)
  }

  // A step-down is due when the miss fits a pattern (the topic is under 70% after at least 5 answers)
  // or when you say you need to study the topic. In a quiz it never interrupts: it waits for the results.
  const stepDownDue = (!!topicStats && needsStepDown(topicStats)) || reason === 'Need to study this'
  const offerStepDown = missed && reason !== null && stepDownDue && mode === 'review'
  const reasonNote = (label: MissReason) => {
    if (label === 'Need to study this') return `Makes ${topic?.name ?? 'this topic'} a focus topic now`
    if (!topicStats || !needsStepDown(topicStats)) return 'Back in review tomorrow'
    return mode === 'quiz' ? 'Step-down waits at the end of the quiz' : 'Step-down is ready'
  }
  const canNext = submitted && (!missed || reason !== null)

  return (
    <div className="q-layout answer-layout">
      <div className="card q-card">
        <div className="q-meta">
          <span>{submitted ? `${section?.name} · ${topic?.name}` : 'Topic hidden until you answer'}</span>
          <span className="q-type">{need === 1 ? 'Choose one' : `Choose ${need === 2 ? 'two' : need}`}</span>
        </div>
        <p className="q-text">{question.text}</p>

        <div className="options">
          {question.options.map((option, index) => {
            const picked = selected.includes(index)
            const right = question.correct.includes(index)
            let style: React.CSSProperties = {}
            let tag = ''
            let tagColor = 'var(--muted)'
            if (!submitted && picked) {
              style = { borderColor: 'var(--accent)', background: 'var(--accent-tint)' }
              tag = 'Selected'
              tagColor = 'var(--accent)'
            } else if (submitted && right) {
              style = { borderColor: GREEN.bar, background: GREEN.bg }
              tag = picked ? 'Your answer, correct' : 'Correct answer'
              tagColor = GREEN.fg
            } else if (submitted && picked) {
              style = { borderColor: RED.bar, background: RED.bg }
              tag = 'Your answer'
              tagColor = RED.fg
            }
            return (
              <button
                key={index}
                type="button"
                className="option"
                style={style}
                aria-pressed={picked}
                onClick={() => pick(index)}
              >
                <span className="option-row">
                  <span className="option-key">{'ABCDEF'[index]}</span>
                  <span className="option-text">{option.text}</span>
                  <span className="option-tag" style={{ color: tagColor }}>
                    {tag}
                  </span>
                </span>
              </button>
            )
          })}
        </div>

        {!submitted && (
          <div className="q-section">
            <div className="q-label">How sure are you?</div>
            <div className="choice-row">
              {CONFIDENCE.map((level) => (
                <button
                  key={level}
                  type="button"
                  className={confidence === level ? 'choice picked' : 'choice'}
                  aria-pressed={confidence === level}
                  onClick={() => setConfidence(level)}
                >
                  {level}
                </button>
              ))}
            </div>
            <div className="submit-row">
              <button type="button" className="btn-primary big" disabled={!canSubmit} onClick={submit}>
                Submit answer
              </button>
              <span className="muted">{submitHint}</span>
            </div>
          </div>
        )}

        {submitted && (
          <div className="q-section after">
            <div className="result-row">
              <span
                className="result-pill"
                style={{ background: correct ? GREEN.bg : RED.bg, color: correct ? GREEN.fg : RED.fg }}
              >
                {correct ? 'Correct' : 'Not quite'}
              </span>
            </div>

            {missed && (
              <div>
                <div className="q-label">Why did you miss it?</div>
                <div className="reason-grid">
                  {REASONS.map((label) => (
                    <button
                      key={label}
                      type="button"
                      className={reason === label ? 'reason picked' : 'reason'}
                      aria-pressed={reason === label}
                      onClick={() => chooseReason(label)}
                    >
                      <div className="reason-label">{label}</div>
                      <div className="reason-desc">{reasonNote(label)}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {offerStepDown && (
              <div className="offer">
                <div className="offer-text">
                  <b>{topic?.name}</b>
                  {topicStats?.percent != null ? ` is at ${topicStats.percent}%` : ' is marked for study'}. A step-down
                  starts with a short explanation and easier questions.
                </div>
                <button type="button" className="btn-primary" onClick={() => openStepDown(question.topicId)}>
                  Start step-down
                </button>
              </div>
            )}

            <div>
              <button type="button" className="btn-dark big" disabled={!canNext} onClick={() => onNext(correct)}>
                {nextLabel}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="q-side">
        <div className="card explain" aria-live="polite">
          <h2 className="tight">Explanation</h2>
          {!submitted && (
            <p className="tutor-note">Why each option is right or wrong shows here after you submit your answer.</p>
          )}
          {submitted && (
            <div className="explain-list">
              {question.options.map((option, index) => {
                const picked = selected.includes(index)
                const right = question.correct.includes(index)
                const tone = right ? GREEN : picked ? RED : null
                // When an answer choice is a product from the catalog, also say what that product is.
                const product = findProduct(EXAM.vendor, option.text)
                return (
                  <div
                    key={index}
                    className="explain-item"
                    style={tone ? { borderColor: tone.bar, background: tone.bg } : undefined}
                  >
                    <div className="explain-head">
                      <span className="option-key">{'ABCDEF'[index]}</span>
                      <span className="explain-option">{option.text}</span>
                      {(right || picked) && (
                        <span className="option-tag" style={{ color: tone?.fg }}>
                          {right ? (picked ? 'Your answer, correct' : 'Correct answer') : 'Your answer'}
                        </span>
                      )}
                    </div>
                    {product && (
                      <div className="explain-why">
                        <b>What it is:</b> {product.purpose}
                        {product.name.toLowerCase() !== option.text.trim().toLowerCase() && (
                          <span className="muted"> Now listed as {product.name}.</span>
                        )}
                      </div>
                    )}
                    {option.why && <div className="explain-why">{option.why}</div>}
                  </div>
                )
              })}
              {question.source && (
                <div className="muted explain-source">
                  Source:{' '}
                  <a href={question.source.url} target="_blank" rel="noopener">
                    {question.source.title}
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
        <TutorPanel question={question} submitted={submitted} selected={selected} />
      </div>
    </div>
  )
}
