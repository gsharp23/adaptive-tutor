// The list of screens in the app, in sidebar order.
// "comingIn" says which build step fills in each screen.

export type ScreenId =
  | 'home'
  | 'dashboard'
  | 'quiz'
  | 'review'
  | 'stepdown'
  | 'exam'
  | 'bank'

export interface ScreenInfo {
  id: ScreenId
  label: string
  summary: string
  comingIn: string
}

export const SCREENS: ScreenInfo[] = [
  {
    id: 'home',
    label: 'Home',
    summary: 'Landing page with your certifications.',
    comingIn: 'a later step',
  },
  {
    id: 'dashboard',
    label: 'Dashboard',
    summary:
      'Readiness score, accuracy by section, focus topics, topic map, review schedule, and miss reasons.',
    comingIn: 'step 4',
  },
  {
    id: 'quiz',
    label: 'Quiz',
    summary:
      'A 10-question quiz with a confidence rating, explanations for every option, and miss reasons.',
    comingIn: 'step 3',
  },
  {
    id: 'review',
    label: 'Review',
    summary: 'Missed questions that are due today, on a 1, 3, then 7 day schedule.',
    comingIn: 'step 5',
  },
  {
    id: 'stepdown',
    label: 'Step-down',
    summary:
      'A plain-language explanation and easier questions for topics under 70%.',
    comingIn: 'step 6',
  },
  {
    id: 'exam',
    label: 'Practice exam',
    summary: '50 questions in 90 minutes, weighted by section, with no feedback until you submit.',
    comingIn: 'step 7',
  },
  {
    id: 'bank',
    label: 'Question bank',
    summary: 'Search, filter, view, and retire questions.',
    comingIn: 'step 2',
  },
]
