// The list of screens in the app, in sidebar order.

export type ScreenId = 'home' | 'dashboard' | 'quiz' | 'review' | 'stepdown' | 'repeat' | 'drill' | 'exam' | 'bank'

export const SCREENS: { id: ScreenId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'quiz', label: 'Quiz' },
  { id: 'review', label: 'Review' },
  { id: 'stepdown', label: 'Step-down' },
  { id: 'repeat', label: 'Repetition' },
  { id: 'drill', label: 'Product drill' },
  { id: 'exam', label: 'Practice exam' },
  { id: 'bank', label: 'Question bank' },
]
