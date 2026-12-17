// Today's plan: a fixed order of study steps, each with a share of the session's minutes.
import type { ScreenId } from '../screens'

export interface PlanStep {
  screen: ScreenId
  label: string
  minutes: number
  /** One line on what to do in this step. */
  about: string
}

/** A 40-minute session, in the order to work through it. */
export const PLAN_STEPS: PlanStep[] = [
  { screen: 'review', label: 'Review', minutes: 5, about: 'Clear the questions that are due today.' },
  { screen: 'drill', label: 'Product drill', minutes: 3, about: 'One quick set to lock in product names.' },
  { screen: 'repeat', label: 'Repetition', minutes: 10, about: 'Run a stack of missed cards until each one sticks.' },
  { screen: 'quiz', label: 'Quiz', minutes: 15, about: 'One set weighted to your weak topics. Mark "Need to study this" where it fits.' },
  { screen: 'stepdown', label: 'Step-downs', minutes: 7, about: 'Work through the step-downs from that quiz.' },
]

export const PLAN_MINUTES = PLAN_STEPS.reduce((sum, step) => sum + step.minutes, 0)

/** A plan that is under way. Kept in memory only, so it ends when the app is closed. */
export interface PlanRun {
  /** Which step you are on, counting from 0. Equal to the number of steps when the plan is finished. */
  step: number
  startedAt: number
  stepStartedAt: number
}
