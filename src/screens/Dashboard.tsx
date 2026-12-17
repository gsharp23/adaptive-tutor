import Bar from '../components/Bar'
import { EXAM, TOPICS } from '../data/exam'
import { stepDownStatus } from '../lib/stats'
import { statusFor } from '../lib/status'
import { PLAN_MINUTES } from '../lib/plan'
import { useStore } from '../store'

export default function Dashboard() {
  const { stats, go, openStepDown, plan, startPlan } = useStore()
  const ready = statusFor(stats.readiness)
  const due = stats.dueToday.length
  const missTotal = Object.values(stats.missReasons).reduce((sum, n) => sum + n, 0)
  const reasons = [
    { label: 'Did not know', triggers: true },
    { label: 'Guess', triggers: true },
    { label: 'Need to study this', triggers: true },
  ] as const

  return (
    <div className="stack wide-gap dash">
      <div className="page-head">
        <div>
          <div className="eyebrow">Dashboard</div>
          <h1 className="page-title">{EXAM.name}</h1>
        </div>
        <div className="button-row">
          <button type="button" className="btn-primary" disabled={!!plan} onClick={startPlan}>
            {plan ? "Today's plan is running" : `Start today's ${PLAN_MINUTES}-minute plan`}
          </button>
          <button type="button" className="btn tall" onClick={() => go('quiz')}>
            Start 10-question quiz
          </button>
          <button type="button" className="btn tall" disabled={due === 0} onClick={() => go('review')}>
            {due === 0 ? 'No reviews due' : `Review ${due} due ${due === 1 ? 'question' : 'questions'}`}
          </button>
          <button type="button" className="btn tall" onClick={() => go('exam')}>
            Start practice exam
          </button>
        </div>
      </div>

      <div className="stat-grid">
        <div className="card">
          <div className="stat-label">Readiness score</div>
          <div className="stat-value">{stats.readiness === null ? '0%' : `${stats.readiness}%`}</div>
          <div className="stat-sub strong" style={{ color: ready.fg }}>
            {ready.label} · goal 80%
          </div>
          <div className="stat-note">
            Accuracy weighted by each section's share of the exam
            {stats.sectionsStarted > 0 && stats.sectionsStarted < stats.sections.length
              ? `. Based on ${stats.sectionsStarted} of ${stats.sections.length} sections so far.`
              : ''}
          </div>
        </div>
        <div className="card">
          <div className="stat-label">Questions answered</div>
          <div className="stat-value">{stats.answered}</div>
          <div className="stat-sub">
            Across {stats.topicsTouched} of {TOPICS.length} topics
          </div>
        </div>
        <div className="card">
          <div className="stat-label">Due for review today</div>
          <div className="stat-value">{due}</div>
          <div className="stat-sub">Spaced repetition queue</div>
        </div>
        <div className="card">
          <div className="stat-label">Sections on track</div>
          <div className="stat-value">
            {stats.sectionsOnTrack} of {stats.sections.length}
          </div>
          <div className="stat-sub">At 80% or higher</div>
        </div>
      </div>

      <div className="dash-body">
      <div className="dash-main">
      <div className="two-col">
        <div className="card pad">
          <div className="card-head">
            <h2>Accuracy by section</h2>
            <span className="hint">Marker: 70% step-down line</span>
          </div>
          <div className="bars">
            {stats.sections.map((section) => (
              <Bar key={section.id} name={section.name} percent={section.percent} marker />
            ))}
          </div>
        </div>
        <div className="card pad">
          <h2 className="tight">Focus now</h2>
          <p className="card-sub">
            Topics under 70% after 5 or more answers, and topics you marked &quot;Need to study this&quot;, get a
            short explanation and easier questions before stepping back up.
          </p>
          {stats.focus.length === 0 && <div className="focus-empty">No topics need a step-down right now.</div>}
          {stats.focus.map((topic) => {
            const status = stepDownStatus(topic.stepdown)
            return (
              <div key={topic.id} className="focus-row">
                <div className="focus-main">
                  <div className="focus-name">
                    {topic.name}{' '}
                    {topic.percent !== null && (
                      <span style={{ color: statusFor(topic.percent).fg }}>{topic.percent}%</span>
                    )}
                    {topic.flagged && <span className="flag-tag">Marked by you</span>}
                  </div>
                  <div className="focus-detail">
                    <b>{status.label}</b> · {status.detail}
                  </div>
                </div>
                <button type="button" className="btn" onClick={() => openStepDown(topic.id)}>
                  {status.cta}
                </button>
              </div>
            )
          })}
        </div>
      </div>

      <div className="card pad">
        <div className="card-head">
          <h2>Topic map</h2>
          <span className="hint">Green: 80% or higher · Yellow: 70 to 79% · Red: under 70%</span>
        </div>
        <div className="topic-grid">
          {stats.topics.map((topic) => {
            const status = statusFor(topic.percent)
            return (
              <div key={topic.id} className="topic-tile" style={{ background: status.bg }}>
                <div className="topic-name">{topic.name}</div>
                <div className="topic-foot" style={{ color: status.fg }}>
                  <span className="topic-pct">{topic.percent === null ? '' : `${topic.percent}%`}</span>
                  <span className="topic-label">{status.label}</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      </div>

      <div className="two-col narrow-cols dash-rail">
        <div className="card pad">
          <h2 className="tight">Review schedule</h2>
          <p className="card-sub">Missed questions come back after 1, 3, then 7 days.</p>
          <div className="schedule">
            <div className="schedule-cell accent">
              <div className="schedule-num">{due}</div>
              <div>Due today</div>
            </div>
            <div className="schedule-cell">
              <div className="schedule-num">{stats.dueIn3}</div>
              <div>In 3 days</div>
            </div>
            <div className="schedule-cell">
              <div className="schedule-num">{stats.dueIn7}</div>
              <div>In 7 days</div>
            </div>
          </div>
        </div>
        <div className="card pad">
          <h2 className="tight">Why I miss questions</h2>
          <p className="card-sub">
            {missTotal} {missTotal === 1 ? 'miss' : 'misses'} tagged so far.
          </p>
          <div className="bars tight-bars">
            {reasons.map((reason) => {
              const count = stats.missReasons[reason.label]
              return (
                <div key={reason.label}>
                  <div className="bar-head">
                    <span>
                      <b>{reason.label}</b>{' '}
                      <span className="hint">
                        · {reason.label === 'Need to study this' ? 'Makes the topic a focus topic right away' : 'Can trigger step-down'}
                      </span>
                    </span>
                    <span>{count}</span>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${missTotal ? (count / missTotal) * 100 : 0}%`,
                        background: reason.triggers ? 'var(--text-soft)' : 'var(--neutral-bar)',
                      }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
      </div>
    </div>
  )
}
