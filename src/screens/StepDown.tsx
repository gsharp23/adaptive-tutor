import { useEffect, useRef, useState } from 'react'
import { TOPICS } from '../data/exam'
import { STEPDOWN_PASS, stepDownStatus } from '../lib/stats'
import { GREEN, RED, statusFor } from '../lib/status'
import { useStore } from '../store'

export default function StepDown() {
  const { stepDownTopic, stats, state, openStepDown, go, update } = useStore()

  if (stepDownTopic) return <StepDownFlow key={stepDownTopic} topicId={stepDownTopic} />

  // No topic chosen yet: list the topics that need one.
  const inProgress = Object.values(state.stepdowns)
    .filter((s) => s.step < 3 && !stats.focus.some((f) => f.id === s.topicId))
    // Step-downs for another exam's topics stay hidden until you switch back to that exam.
    .filter((s) => stats.topics.some((t) => t.id === s.topicId))
    .map((s) => ({ ...stats.topics.find((t) => t.id === s.topicId)!, flagged: false, stepdown: s }))
  const list = [...stats.focus, ...inProgress]

  if (list.length === 0) {
    return (
      <div className="card center-card">
        <div className="eyebrow">Step-down</div>
        <h1 className="page-title small">No topics need a step-down</h1>
        <p>
          A topic lands here when its accuracy is under 70% after 5 or more answers, or as soon as you mark a
          missed question &quot;Need to study this&quot;. It then gets a short explanation and 3 easier
          questions before you step back up.
        </p>
        <button type="button" className="btn-primary" onClick={() => go('quiz')}>
          Start 10-question quiz
        </button>
      </div>
    )
  }

  return (
    <div className="stack narrow">
      <div>
        <div className="eyebrow">Step-down</div>
        <h1 className="page-title small">Topics that need a step-down</h1>
      </div>
      <div className="card pad">
        {list.map((topic) => {
          const status = stepDownStatus(topic.stepdown)
          return (
            <div key={topic.id} className="focus-row">
              <div className="focus-main">
                <div className="focus-name">
                  {topic.name}{' '}
                  {topic.percent !== null && <span style={{ color: statusFor(topic.percent).fg }}>{topic.percent}%</span>}
                  {topic.flagged && <span className="flag-tag">Marked by you</span>}
                </div>
                <div className="focus-detail">
                  <b>{status.label}</b> · {status.detail}
                </div>
              </div>
              {topic.flagged && (
                <button
                  type="button"
                  className="btn-quiet"
                  onClick={() =>
                    update((s) => {
                      const studyFlags = { ...s.studyFlags }
                      delete studyFlags[topic.id]
                      return { ...s, studyFlags }
                    })
                  }
                >
                  Remove my mark
                </button>
              )}
              <button type="button" className="btn" onClick={() => openStepDown(topic.id)}>
                {status.cta}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function StepDownFlow({ topicId }: { topicId: string }) {
  const { state, stats, question, startStepDown, recordAttempt, update, go, hasApiKey } = useStore()
  const saved = state.stepdowns[topicId]
  // If the saved easier questions are no longer in the bank, start over with a new set.
  const stepdown = saved && saved.questionIds.every((id) => question(id)) ? saved : undefined
  const topic = TOPICS.find((t) => t.id === topicId)!
  const topicStats = stats.topics.find((t) => t.id === topicId)!
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [checked, setChecked] = useState<boolean | null>(null)
  const [rereading, setRereading] = useState(false)
  const started = useRef(false)

  const begin = (fresh: boolean) => {
    setLoading(true)
    setError(null)
    startStepDown(topicId, fresh)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
  }

  // Open a new step-down the first time this topic is visited.
  useEffect(() => {
    if (!stepdown && !started.current) {
      started.current = true
      begin(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const patch = (change: Partial<NonNullable<typeof stepdown>>) =>
    update((s) => ({ ...s, stepdowns: { ...s.stepdowns, [topicId]: { ...s.stepdowns[topicId], ...change } } }))

  const header = (
    <div>
      <div className="eyebrow">
        Step-down
        {stepdown?.fromQuestionId ? ` · opened after a miss on ${stepdown.fromQuestionId}` : ''}
      </div>
      <h1 className="page-title small">
        {topic.name}{' '}
        {topicStats.percent !== null && (
          <span style={{ color: statusFor(topicStats.percent).fg }}>
            {topicStats.percent}% · {statusFor(topicStats.percent).label}
          </span>
        )}
      </h1>
    </div>
  )

  if (!stepdown) {
    return (
      <div className="stack narrow">
        {header}
        <div className="card pad">
          {loading && (
            <p className="lead">
              Claude is writing an explanation and 3 easier questions from the questions you missed. This
              takes about a minute.
            </p>
          )}
          {error && (
            <>
              <div className="notice error">{error}</div>
              {!hasApiKey && (
                <p className="footnote gap">
                  Step-downs are written by Claude from your missed questions, so they need the API key.
                </p>
              )}
              <div className="button-row gap">
                <button type="button" className="btn-primary" onClick={() => begin(false)}>
                  Try again
                </button>
                <button type="button" className="btn" onClick={() => go('dashboard')}>
                  Back to dashboard
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    )
  }

  const total = stepdown.questionIds.length
  const steps = [
    { n: 1, label: 'Explanation' },
    { n: 2, label: 'Easier questions' },
    { n: 3, label: 'Stepping back up' },
  ].map((s) => {
    const on = stepdown.step === s.n
    const done = stepdown.step > s.n
    return {
      ...s,
      tag: done ? 'Done' : `Step ${s.n}`,
      style: on
        ? { background: 'var(--accent)', color: 'var(--on-accent)' }
        : done
          ? { background: GREEN.bg, color: GREEN.fg }
          : { background: 'var(--track)', color: 'var(--muted)' },
    }
  })

  const explanationCard = (button: React.ReactNode) => (
    <div className="card sd-card">
      <h2 className="sd-heading">The idea in plain language</h2>
      {stepdown.explanation.map((paragraph, i) => (
        <p key={i} className="sd-paragraph">
          {paragraph}
        </p>
      ))}
      <div>{button}</div>
    </div>
  )

  const q = stepdown.step === 2 ? question(stepdown.questionIds[stepdown.index]) : undefined
  const passedSet = stepdown.passed >= STEPDOWN_PASS

  return (
    <div className="stack narrow">
      {header}
      <div className="steps">
        {steps.map((s) => (
          <div key={s.n} className="step" style={s.style}>
            <div className="step-tag">{s.tag}</div>
            <div className="step-label">{s.label}</div>
          </div>
        ))}
      </div>

      {stepdown.step === 1 &&
        explanationCard(
          <button type="button" className="btn-primary big" onClick={() => patch({ step: 2 })}>
            Try {total} easier questions
          </button>,
        )}

      {stepdown.step === 2 && q && (
        <div className="card sd-card">
          <div className="muted small">
            Easier question {stepdown.index + 1} of {total} · {stepdown.passed} passed so far
          </div>
          <p className="q-text flush">{q.text}</p>
          <div className="sd-options">
            {q.options.map((option, index) => {
              const picked = selected === index
              let style: React.CSSProperties = picked
                ? { borderColor: 'var(--accent)', background: 'var(--accent-tint)' }
                : {}
              if (checked !== null) {
                if (q.correct.includes(index)) style = { borderColor: GREEN.bar, background: GREEN.bg }
                else if (picked) style = { borderColor: RED.bar, background: RED.bg }
              }
              return (
                <button
                  key={index}
                  type="button"
                  className="option plain"
                  style={style}
                  aria-pressed={picked}
                  onClick={() => checked === null && setSelected(index)}
                >
                  {option.text}
                </button>
              )
            })}
          </div>
          {checked !== null && (
            <div className="result-row">
              <span
                className="result-pill"
                style={{ background: checked ? GREEN.bg : RED.bg, color: checked ? GREEN.fg : RED.fg }}
              >
                {checked ? 'Correct' : 'Not quite'}
              </span>
              <span className="sd-why">{q.options[q.correct[0]].why}</span>
            </div>
          )}
          <div className="button-row">
            {checked === null ? (
              <button
                type="button"
                className="btn-primary big"
                disabled={selected === null}
                onClick={() => {
                  const ok = q.correct.includes(selected!)
                  recordAttempt({ question: q, selected: [selected!], confidence: null, correct: ok, mode: 'stepdown' })
                  setChecked(ok)
                }}
              >
                Check answer
              </button>
            ) : (
              <button
                type="button"
                className="btn-dark big"
                onClick={() => {
                  const passed = stepdown.passed + (checked ? 1 : 0)
                  const last = stepdown.index >= total - 1
                  patch(last ? { step: 3, passed } : { index: stepdown.index + 1, passed })
                  setSelected(null)
                  setChecked(null)
                }}
              >
                {stepdown.index >= total - 1 ? 'See how you did' : 'Next easier question'}
              </button>
            )}
          </div>
        </div>
      )}

      {stepdown.step === 3 &&
        (rereading ? (
          explanationCard(
            <button type="button" className="btn" onClick={() => setRereading(false)}>
              Back
            </button>,
          )
        ) : (
          <div className="card sd-card">
            <h2 className="sd-title">{passedSet ? 'Stepping back up' : 'One more easier set'}</h2>
            <p className="sd-paragraph">
              You passed {stepdown.passed} of {total} easier questions.{' '}
              {passedSet
                ? `${topic.name} moves back to exam-level questions.`
                : `Passing ${STEPDOWN_PASS} of ${total} steps you back up, so another short set comes next.`}
            </p>
            <p className="footnote">
              {passedSet
                ? 'Next: exam-level questions on this topic, mixed into your next quiz. '
                : 'The new set is written from the same missed questions, with different easier questions. '}
              {stepdown.fromQuestionId
                ? `The original question, ${stepdown.fromQuestionId}, returns in review.`
                : ''}
            </p>
            {error && <div className="notice error">{error}</div>}
            {loading && <p className="lead">Claude is writing a new easier set. This takes about a minute.</p>}
            <div className="button-row">
              {passedSet ? (
                <button type="button" className="btn-primary big" onClick={() => go('quiz')}>
                  Start exam-level questions
                </button>
              ) : (
                <button type="button" className="btn-primary big" disabled={loading} onClick={() => begin(true)}>
                  Try another easier set
                </button>
              )}
              <button type="button" className="btn" onClick={() => setRereading(true)}>
                Read the explanation again
              </button>
              {passedSet && (
                <button type="button" className="btn-quiet" disabled={loading} onClick={() => begin(true)}>
                  Start a new step-down
                </button>
              )}
            </div>
          </div>
        ))}
    </div>
  )
}
