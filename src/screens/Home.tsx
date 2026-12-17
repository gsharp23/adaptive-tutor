import { EXAM } from '../data/exam'
import { dayString, daysBetween } from '../lib/dates'
import { examDateOf } from '../lib/perExam'
import { PLAN_MINUTES } from '../lib/plan'
import { useStore } from '../store'

export default function Home() {
  const { stats, state, go, plan, startPlan } = useStore()
  const examDate = examDateOf(state)
  const daysLeft = examDate ? daysBetween(dayString(), examDate) : null

  return (
    <div className="stack wide-gap">
      <div className="card hero">
        <div className="hero-text">
          <div className="eyebrow">Welcome back</div>
          <h1 className="hero-title">Learn each exam topic one simple question at a time.</h1>
          <p className="hero-sub">
            Your tutor takes topics from the test and breaks them into simpler questions until each one makes
            sense.
          </p>
          <div className="button-row">
            <button type="button" className="btn-primary" disabled={!!plan} onClick={startPlan}>
              {plan ? "Today's plan is running" : `Start today's ${PLAN_MINUTES}-minute plan`}
            </button>
            <button type="button" className="btn tall" onClick={() => go('dashboard')}>
              Continue {EXAM.name}
            </button>
            <button type="button" className="btn tall" disabled title="More certifications are coming soon">
              Browse certifications
            </button>
          </div>
        </div>
        <img className="hero-image" src="/hero.jpeg" alt="" />
      </div>

      <div className="two-col">
        <div className="card pad">
          <div className="eyebrow">Studying now</div>
          <h2 className="tight">{EXAM.name}</h2>
          <div className="home-stats">
            <div>
              <div className="fact">{stats.readiness === null ? '0%' : `${stats.readiness}%`}</div>
              <div className="muted small">Readiness · goal 80%</div>
            </div>
            <div>
              <div className="fact">
                {stats.sectionsOnTrack} of {stats.sections.length}
              </div>
              <div className="muted small">Sections on track</div>
            </div>
            <div>
              <div className="fact">{stats.dueToday.length}</div>
              <div className="muted small">Reviews due today</div>
            </div>
          </div>
          <button type="button" className="btn" onClick={() => go('dashboard')}>
            Open course
          </button>
        </div>
        <div className="card pad">
          <h2 className="tight">My certifications</h2>
          <div className="cert-row">
            <span className="cert-code">CDL</span>
            <div className="focus-main">
              <div className="focus-name">{EXAM.name}</div>
              <div className="focus-detail">
                {stats.readiness === null ? 'Not started' : `${stats.readiness}%`}
                {daysLeft !== null && daysLeft >= 0 ? ` · exam in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}` : ''}
              </div>
            </div>
          </div>
          <button type="button" className="btn-quiet left" disabled title="More certifications are coming soon">
            + Add a certification (coming soon)
          </button>
        </div>
      </div>
    </div>
  )
}
