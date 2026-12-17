import { useEffect, useState } from 'react'
import { PLAN_MINUTES, PLAN_STEPS } from '../lib/plan'
import { clockText } from '../lib/stats'
import { useStore } from '../store'

/**
 * The strip across the top while Today's plan is under way: the steps in order, a countdown
 * for the current step, and the time spent overall. It never cuts a step short by itself.
 * When a step's time is up it says so, and you move on when you are ready.
 */
export default function PlanBar() {
  const { plan, nextPlanStep, endPlan, go, screen } = useStore()
  const [now, setNow] = useState(Date.now())

  const running = plan !== null
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [running])

  if (!plan) return null

  // The clock ticks once a second. A step that just started may be newer than the last tick.
  const at = Math.max(now, plan.stepStartedAt)
  const total = Math.max(0, Math.round((at - plan.startedAt) / 1000))
  if (plan.step >= PLAN_STEPS.length) {
    return (
      <div className="plan-bar done" role="status">
        <div className="plan-now">
          <b>Today&apos;s plan is done.</b> You studied for {clockText(total)}.
        </div>
        <button type="button" className="btn" onClick={endPlan}>
          Close
        </button>
      </div>
    )
  }

  const step = PLAN_STEPS[plan.step]
  const spent = Math.max(0, Math.round((at - plan.stepStartedAt) / 1000))
  const left = step.minutes * 60 - spent
  const last = plan.step === PLAN_STEPS.length - 1

  return (
    <div className="plan-bar" role="region" aria-label="Today's plan">
      <div className="plan-steps">
        {PLAN_STEPS.map((item, i) => (
          <span key={item.screen} className={i === plan.step ? 'plan-step on' : i < plan.step ? 'plan-step past' : 'plan-step'}>
            {i + 1}. {item.label} <span className="plan-min">{item.minutes} min</span>
          </span>
        ))}
      </div>
      <div className="plan-row">
        <div className="plan-now">
          <b>
            Step {plan.step + 1} of {PLAN_STEPS.length}: {step.label}.
          </b>{' '}
          {step.about}
          {screen !== step.screen && (
            <button type="button" className="plan-link" onClick={() => go(step.screen)}>
              Go back to {step.label}
            </button>
          )}
        </div>
        <div className="plan-clock" role="timer" aria-label="Time left in this step">
          <span className={left <= 0 ? 'timer over' : 'timer'}>{left > 0 ? clockText(left) : `+${clockText(-left)}`}</span>
          <span className="muted small">
            {left > 0 ? 'left in this step' : 'over, move on when ready'} · {clockText(total)} of {PLAN_MINUTES}:00
          </span>
        </div>
        <div className="button-row">
          <button type="button" className="btn-primary" onClick={nextPlanStep}>
            {last ? 'Finish plan' : `Next: ${PLAN_STEPS[plan.step + 1].label}`}
          </button>
          <button type="button" className="btn-quiet" onClick={endPlan}>
            End plan
          </button>
        </div>
      </div>
    </div>
  )
}
